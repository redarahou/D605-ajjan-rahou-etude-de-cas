-- Migration 20261223202108 : 14_campagne_multi_niveaux
-- Extraite de supabase_migrations.schema_migrations (projet D605)

-- Une campagne couvre un ou plusieurs couples (formation, niveau). campagne_stage.id_niveau_formation reste le niveau principal (premier choisi).
create table public.campagne_niveau (
  id_campagne integer not null references public.campagne_stage(id_campagne) on delete cascade,
  id_niveau_formation integer not null references public.niveau_formation(id_niveau_formation),
  primary key (id_campagne, id_niveau_formation)
);
create index ix_campagne_niveau_niveau on public.campagne_niveau(id_niveau_formation);
insert into public.campagne_niveau (id_campagne, id_niveau_formation) select id_campagne, id_niveau_formation from public.campagne_stage;
alter table public.campagne_niveau enable row level security;
create policy lecture_authentifie on public.campagne_niveau for select to authenticated using (true);

-- Le niveau principal fait toujours partie des niveaux de la campagne
create or replace function public.tr_campagne_niveau_principal() returns trigger language plpgsql as $f$
begin
  insert into public.campagne_niveau (id_campagne, id_niveau_formation) values (new.id_campagne, new.id_niveau_formation)
  on conflict do nothing;
  return new;
end $f$;
create trigger tr_campagne_niveau_principal after insert or update of id_niveau_formation on public.campagne_stage
  for each row execute function public.tr_campagne_niveau_principal();

-- Niveau du sujet (niveau du ou des stagiaires parmi ceux de la campagne)
alter table public.sujet_stage add column id_niveau_formation integer references public.niveau_formation(id_niveau_formation);
update public.sujet_stage s set id_niveau_formation = c.id_niveau_formation from public.campagne_stage c where c.id_campagne = s.id_campagne;
create index ix_sujet_stage_niveau on public.sujet_stage(id_niveau_formation);

create or replace function public.libelle_niveaux_campagne(p_id_campagne integer) returns text language sql stable as $f$
  select string_agg(n.libelle, ', ' order by f.libelle, n.code)
  from public.campagne_niveau cn join public.niveau_formation n using (id_niveau_formation) join public.formation f on f.id_formation = n.id_formation
  where cn.id_campagne = p_id_campagne
$f$;

create or replace function public.campagne_couvre_formation(p_id_campagne integer, p_id_formation integer) returns boolean language sql stable as $f$
  select exists (select 1 from public.campagne_niveau cn join public.niveau_formation n using (id_niveau_formation)
                 where cn.id_campagne = p_id_campagne and n.id_formation = p_id_formation)
$f$;

create or replace function public.est_campagne_de_ma_formation(p_id_campagne integer) returns boolean language sql stable security definer set search_path = public as $f$
  select exists (
    select 1 from public.campagne_niveau cn
    join public.niveau_formation n on n.id_niveau_formation = cn.id_niveau_formation
    join public.etudiant e on e.id_formation = n.id_formation
    where cn.id_campagne = p_id_campagne and e.id_etudiant = (select auth.uid())
  )
$f$;

create or replace function public.rafraichir_dernier_niveau(p_id_etudiant uuid) returns void language sql as $f$
  update public.etudiant e
     set id_dernier_niveau_formation = (
           select coalesce(s.id_niveau_formation, c.id_niveau_formation)
           from public.sujet_etudiant se
           join public.sujet_stage s on s.id_sujet = se.id_sujet
           join public.campagne_stage c on c.id_campagne = s.id_campagne
           where se.id_etudiant = e.id_etudiant and s.statut >= 1
           order by c.date_ouverture_soumission desc, c.id_campagne desc
           limit 1)
   where e.id_etudiant = p_id_etudiant;
$f$;
