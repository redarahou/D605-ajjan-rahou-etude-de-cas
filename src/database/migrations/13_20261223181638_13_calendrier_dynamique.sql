-- Migration 20261223181638 : 13_calendrier_dynamique
-- Extraite de supabase_migrations.schema_migrations (projet D605)

-- Dates de clôture prévisionnelles : contrôles au jour calendaire (heure de Paris) afin de permettre
-- l'enregistrement des dates réelles d'action (ouverture puis clôture le même jour).
alter table public.campagne_stage drop constraint if exists ck_campagne_dates_soumission;
alter table public.campagne_stage add constraint ck_campagne_dates_soumission
  check ((date_cloture_soumission at time zone 'Europe/Paris')::date >= (date_ouverture_soumission at time zone 'Europe/Paris')::date);
alter table public.campagne_stage drop constraint if exists ck_campagne_dates_validation;
alter table public.campagne_stage add constraint ck_campagne_dates_validation
  check (date_cloture_validation_tuteurs is null or date_ouverture_validation_tuteurs is null
         or (date_cloture_validation_tuteurs at time zone 'Europe/Paris')::date >= (date_ouverture_validation_tuteurs at time zone 'Europe/Paris')::date);
comment on column public.campagne_stage.date_cloture_soumission is 'Prévisionnelle ; remplacée par la date réelle en cas de clôture manuelle. La phase se clôture automatiquement après ce jour (heure de Paris).';
comment on column public.campagne_stage.date_cloture_validation_tuteurs is 'Prévisionnelle ; remplacée par la date réelle en cas de clôture manuelle. La phase se clôture automatiquement après ce jour (heure de Paris).';
