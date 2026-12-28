-- Migration 20261223192213 : 13_ajout_exceptionnel
-- Extraite de supabase_migrations.schema_migrations (projet D605)

alter table public.sujet_stage
  add column origine smallint not null default 1,
  add column est_ajout_exceptionnel boolean not null default false,
  add column motif_ajout varchar(500);
alter table public.sujet_stage
  add constraint ck_sujet_origine check (origine in (1, 2)),
  add constraint ck_sujet_ajout_motif check (not est_ajout_exceptionnel or motif_ajout is not null);
comment on column public.sujet_stage.origine is '1 = déposé par l''étudiant, 2 = saisi par le responsable de stage';
comment on column public.sujet_stage.est_ajout_exceptionnel is 'Sujet ajouté par le responsable après la clôture de la soumission (cas de force majeure)';
alter table public.affectation drop constraint ck_affectation_origine;
alter table public.affectation
  add constraint ck_affectation_origine check (origine in (1, 2, 3, 4)),
  add column motif_exceptionnel varchar(500);
alter table public.affectation
  add constraint ck_affectation_exceptionnelle check (origine <> 4 or motif_exceptionnel is not null);
comment on column public.affectation.origine is '1 = automatique, 2 = manuelle, 3 = suite à une demande, 4 = exceptionnelle (ajout ou changement de tuteur pour force majeure)';
