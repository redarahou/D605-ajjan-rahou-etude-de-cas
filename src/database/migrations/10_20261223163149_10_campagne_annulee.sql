-- Migration 20261223163149 : 10_campagne_annulee
-- Extraite de supabase_migrations.schema_migrations (projet D605)

alter table public.campagne_stage drop constraint ck_campagne_statut;
alter table public.campagne_stage add constraint ck_campagne_statut check (statut between 0 and 7);
alter table public.campagne_stage add column if not exists date_annulation timestamptz;
alter table public.campagne_stage add column if not exists motif_annulation varchar(500);
alter table public.campagne_stage add column if not exists statut_avant_annulation smallint;
alter table public.campagne_stage add constraint ck_campagne_annulation check (statut <> 7 or (date_annulation is not null and motif_annulation is not null));
comment on column public.campagne_stage.statut is '0 Initialisation, 1 Soumission ouverte, 2 Soumission clôturée, 3 Affectation lancée, 4 Validation tuteurs ouverte, 5 Validation tuteurs clôturée, 6 Validation finale, 7 Annulée';
