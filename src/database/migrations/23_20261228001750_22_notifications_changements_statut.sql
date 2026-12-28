-- Migration 20261228001750 : 22_notifications_changements_statut
-- Extraite de supabase_migrations.schema_migrations (projet D605)

-- Notification de chaque changement de statut d'une campagne ou d'un sujet à tous les profils concernés.
-- Déclencheurs différés (exécutés à la validation de la transaction) : un destinataire déjà notifié pour la
-- même campagne dans la transaction (message plus précis de l'API) ne reçoit pas de doublon ; l'auteur du
-- changement n'est pas notifié. L'API envoie ensuite en push toutes les notifications créées par la transaction.

create or replace function public.libelle_statut_campagne(s smallint) returns text language sql immutable as $$
  select (array['Initialisée','Soumission des sujets ouverte','Soumission des sujets clôturée','Affectation calculée',
    'Validation des tuteurs ouverte','Validation des tuteurs clôturée','Affectations validées','Annulée'])[s + 1]
$$;

create or replace function public.libelle_statut_sujet(s smallint) returns text language sql immutable as $$
  select (array['Brouillon','Soumis','Figé','Affecté à un tuteur','Validé'])[s + 1]
$$;

/** Insère une notification pour chaque destinataire non encore notifié pour cette campagne dans la transaction. */
create or replace function public.notifier_si_absent(destinataires uuid[], p_type varchar, p_titre varchar, p_message varchar, p_campagne int)
returns void language sql security definer set search_path = public as $$
  insert into public.notification (id_destinataire, type_notification, titre, message, id_campagne)
  select distinct d, p_type, left(p_titre, 200), left(p_message, 2000), p_campagne
  from unnest(destinataires) d
  where d is not null
    and d is distinct from auth.uid()
    and not exists (select 1 from public.notification n
      where n.id_destinataire = d and n.id_campagne is not distinct from p_campagne
        and n.xmin = pg_current_xact_id()::xid)
$$;

create or replace function public.tr_notifier_statut_campagne() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  c record;
  etudiants uuid[] := '{}';
  tuteurs uuid[] := '{}';
  pilotes uuid[];
  libelle text;
begin
  select * into c from public.campagne_stage where id_campagne = new.id_campagne;
  -- Statut revenu à sa valeur de départ dans la même transaction : rien à notifier
  if c.statut = old.statut or c.statut <> new.statut then return null; end if;
  libelle := public.libelle_statut_campagne(c.statut);

  -- Responsable et délégataires actifs de la campagne
  select array_agg(x) into pilotes from (
    select c.id_responsable as x
    union select d.id_delegataire from public.delegation d join public.delegation_campagne dc using (id_delegation)
      where dc.id_campagne = c.id_campagne and d.statut = 'ACTIVE' and current_date between d.date_debut and d.date_fin) p;

  -- Tuteurs positionnés (non retirés)
  if c.statut in (1, 2, 4, 5, 6, 7) or old.statut = 7 then
    select coalesce(array_agg(j.id_enseignant), '{}') into tuteurs from public.jeu_preferences_tuteur j
      where j.id_campagne = c.id_campagne and j.date_retrait is null;
  end if;

  -- Étudiants : du niveau de la campagne et ceux qui y ont un sujet
  if c.statut in (1, 2, 6, 7) or old.statut = 7 then
    select coalesce(array_agg(distinct x), '{}') into etudiants from (
      select e.id_etudiant as x from public.etudiant e join public.campagne_niveau cn on cn.id_niveau_formation = e.id_niveau_formation
        where cn.id_campagne = c.id_campagne
      union select se.id_etudiant from public.sujet_etudiant se where se.id_campagne = c.id_campagne) t;
  end if;

  perform public.notifier_si_absent(pilotes || tuteurs || etudiants, 'STATUT_CAMPAGNE',
    case when old.statut = 7 then 'Campagne rétablie' else 'Campagne : ' || libelle end,
    format('La campagne « %s » passe à l’étape « %s ».', c.titre, libelle), c.id_campagne);
  return null;
end $$;

create or replace function public.tr_notifier_statut_sujet() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  s record;
  etudiants uuid[];
  tuteur uuid;
  libelle text;
begin
  select * into s from public.sujet_stage where id_sujet = new.id_sujet;
  if not found or s.statut = old.statut or s.statut <> new.statut then return null; end if;
  libelle := public.libelle_statut_sujet(s.statut);
  select coalesce(array_agg(se.id_etudiant), '{}') into etudiants from public.sujet_etudiant se where se.id_sujet = s.id_sujet;
  perform public.notifier_si_absent(etudiants, 'STATUT_SUJET', 'Sujet : ' || libelle,
    format('Votre sujet « %s » est maintenant « %s ».', s.titre, libelle), s.id_campagne);
  if s.statut in (3, 4) then
    select a.id_enseignant into tuteur from public.affectation a where a.id_sujet = s.id_sujet and a.est_courante limit 1;
    perform public.notifier_si_absent(array[tuteur], 'STATUT_SUJET', 'Sujet : ' || libelle,
      format('Le sujet « %s » que vous encadrez est maintenant « %s ».', s.titre, libelle), s.id_campagne);
  end if;
  return null;
end $$;

drop trigger if exists tr_notification_statut_campagne on public.campagne_stage;
create constraint trigger tr_notification_statut_campagne
  after update of statut on public.campagne_stage deferrable initially deferred
  for each row when (old.statut is distinct from new.statut)
  execute function public.tr_notifier_statut_campagne();

drop trigger if exists tr_notification_statut_sujet on public.sujet_stage;
create constraint trigger tr_notification_statut_sujet
  after update of statut on public.sujet_stage deferrable initially deferred
  for each row when (old.statut is distinct from new.statut)
  execute function public.tr_notifier_statut_sujet();

revoke execute on function public.notifier_si_absent(uuid[], varchar, varchar, varchar, int) from public, anon, authenticated;
