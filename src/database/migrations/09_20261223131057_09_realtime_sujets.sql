-- Migration 20261223131057 : 09_realtime_sujets
-- Extraite de supabase_migrations.schema_migrations (projet D605)

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='sujet_stage') then
    alter publication supabase_realtime add table public.sujet_stage;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='sujet_etudiant') then
    alter publication supabase_realtime add table public.sujet_etudiant;
  end if;
end $$;
