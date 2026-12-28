-- Migration 20261224101722 : 19_realtime_sujets_affectes
-- Extraite de supabase_migrations.schema_migrations (projet D605)

-- Synchronisation en temps réel de l'écran « Mes sujets affectés » (événements filtrés par les règles RLS de lecture)
alter publication supabase_realtime add table public.affectation, public.campagne_stage, public.demande_modification;
