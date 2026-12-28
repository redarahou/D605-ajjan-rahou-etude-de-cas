-- Migration 20261224191608 : 20_retrait_tuteur_campagne
-- Extraite de supabase_migrations.schema_migrations (projet D605)

-- Retrait d'un tuteur d'une campagne par le responsable de stage (absence, indisponibilité)
alter table public.jeu_preferences_tuteur
  add column date_retrait timestamptz,
  add column motif_retrait varchar(500),
  add column id_utilisateur_retrait uuid references public.utilisateur(id_utilisateur);
alter table public.jeu_preferences_tuteur add constraint ck_jeu_retrait_motif check (date_retrait is null or motif_retrait is not null);
comment on column public.jeu_preferences_tuteur.date_retrait is 'Tuteur retiré de la campagne par le responsable (exclu du calcul et des réaffectations) ; null = actif';
