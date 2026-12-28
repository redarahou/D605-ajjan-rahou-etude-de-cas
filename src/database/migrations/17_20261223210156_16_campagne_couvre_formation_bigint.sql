-- Migration 20261223210156 : 16_campagne_couvre_formation_bigint
-- Extraite de supabase_migrations.schema_migrations (projet D605)

-- Prisma transmet les nombres JavaScript en bigint : variantes acceptant bigint
create or replace function public.campagne_couvre_formation(p_id_campagne bigint, p_id_formation bigint) returns boolean language sql stable as $f$
  select public.campagne_couvre_formation(p_id_campagne::integer, p_id_formation::integer)
$f$;
create or replace function public.campagne_couvre_formation(p_id_campagne integer, p_id_formation bigint) returns boolean language sql stable as $f$
  select public.campagne_couvre_formation(p_id_campagne, p_id_formation::integer)
$f$;
create or replace function public.libelle_niveaux_campagne(p_id_campagne bigint) returns text language sql stable as $f$
  select public.libelle_niveaux_campagne(p_id_campagne::integer)
$f$;
