-- Migration 20261228003138 : 23_notifications_rappels_preferences
-- Extraite de supabase_migrations.schema_migrations (projet D605)

-- Préférences push par utilisateur : catégories de notifications non envoyées en push (la notification reste dans l'application)
create table public.preference_push (
  id_utilisateur uuid primary key references public.utilisateur(id_utilisateur) on delete cascade,
  categories_desactivees text[] not null default '{}',
  date_modification timestamptz not null default now()
);
alter table public.preference_push enable row level security;
revoke all on public.preference_push from anon, authenticated;
comment on table public.preference_push is 'Catégories de notifications que l''utilisateur ne reçoit pas en push ; géré par l''API';

-- Tuteur dont la capacité est dépassée par une dérogation
create or replace function public.tr_notifier_derogation_capacite() returns trigger
language plpgsql security definer set search_path = public as $$
declare s record;
begin
  select s2.titre, s2.id_campagne into s from public.sujet_stage s2 where s2.id_sujet = new.id_sujet;
  insert into public.notification (id_destinataire, type_notification, titre, message, id_campagne)
  values (new.id_enseignant, 'CAPACITE_DEPASSEE', 'Capacité dépassée par dérogation',
    left(format('Le sujet « %s » vous est confié au-delà de votre capacité%s.', s.titre,
      coalesce(' (motif : ' || nullif(new.motif_derogation, '') || ')', '')), 2000), s.id_campagne);
  return null;
end $$;
drop trigger if exists tr_notification_derogation on public.affectation;
create trigger tr_notification_derogation after insert on public.affectation
  for each row when (new.est_derogation_capacite and new.est_courante)
  execute function public.tr_notifier_derogation_capacite();

-- Dates de la campagne modifiées : étudiants (dates de soumission) et tuteurs positionnés (dates de validation)
create or replace function public.tr_notifier_dates_campagne() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  c record;
  etudiants uuid[] := '{}';
  tuteurs uuid[] := '{}';
  fmt constant text := 'DD/MM/YYYY';
begin
  select * into c from public.campagne_stage where id_campagne = new.id_campagne;
  if c.statut in (6, 7) then return null; end if;
  if (c.date_ouverture_soumission, c.date_cloture_soumission) is distinct from (old.date_ouverture_soumission, old.date_cloture_soumission) then
    select coalesce(array_agg(distinct x), '{}') into etudiants from (
      select e.id_etudiant as x from public.etudiant e join public.campagne_niveau cn on cn.id_niveau_formation = e.id_niveau_formation
        where cn.id_campagne = c.id_campagne
      union select se.id_etudiant from public.sujet_etudiant se where se.id_campagne = c.id_campagne) t;
    perform public.notifier_si_absent(etudiants, 'DATES_CAMPAGNE', 'Dates de la campagne modifiées',
      format('Campagne « %s » : soumission des sujets du %s au %s.', c.titre,
        to_char(c.date_ouverture_soumission at time zone 'Europe/Paris', fmt), to_char(c.date_cloture_soumission at time zone 'Europe/Paris', fmt)), c.id_campagne);
  end if;
  if (c.date_ouverture_validation_tuteurs, c.date_cloture_validation_tuteurs) is distinct from (old.date_ouverture_validation_tuteurs, old.date_cloture_validation_tuteurs)
     and c.date_cloture_validation_tuteurs is not null then
    select coalesce(array_agg(j.id_enseignant), '{}') into tuteurs from public.jeu_preferences_tuteur j
      where j.id_campagne = c.id_campagne and j.date_retrait is null;
    perform public.notifier_si_absent(tuteurs, 'DATES_CAMPAGNE', 'Dates de la campagne modifiées',
      format('Campagne « %s » : validation des tuteurs jusqu’au %s.', c.titre,
        to_char(c.date_cloture_validation_tuteurs at time zone 'Europe/Paris', fmt)), c.id_campagne);
  end if;
  return null;
end $$;
drop trigger if exists tr_notification_dates_campagne on public.campagne_stage;
create constraint trigger tr_notification_dates_campagne
  after update of date_ouverture_soumission, date_cloture_soumission, date_ouverture_validation_tuteurs, date_cloture_validation_tuteurs
  on public.campagne_stage deferrable initially deferred
  for each row execute function public.tr_notifier_dates_campagne();
