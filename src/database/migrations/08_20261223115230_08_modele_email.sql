-- Migration 20261223115230 : 08_modele_email
-- Extraite de supabase_migrations.schema_migrations (projet D605)

create table if not exists public.modele_email (
  code varchar(40) primary key,
  sujet varchar(200) not null,
  titre varchar(200) not null,
  corps text not null,
  libelle_bouton varchar(80),
  date_derniere_modification timestamptz not null default now(),
  id_utilisateur_modification uuid references public.utilisateur(id_utilisateur)
);
comment on table public.modele_email is 'Modèles d''e-mails personnalisés par l''administrateur (absence de ligne = modèle par défaut de l''application). Variables {{prenom}}, {{nom}}, {{formation}}, {{motif}}, {{lien}}.';
alter table public.modele_email enable row level security;
