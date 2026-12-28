-- Migration 20261222164642 : 07_configuration_smtp
-- Extraite de supabase_migrations.schema_migrations (projet D605)

create table if not exists public.configuration_smtp (
  id_configuration smallint primary key default 1 check (id_configuration = 1),
  hote varchar(255) not null,
  port integer not null check (port between 1 and 65535),
  securite varchar(10) not null default 'STARTTLS' check (securite in ('STARTTLS','SSL','AUCUNE')),
  utilisateur varchar(255),
  mot_de_passe_chiffre text,
  expediteur_email varchar(255) not null,
  expediteur_nom varchar(150),
  repondre_a varchar(255),
  est_actif boolean not null default true,
  date_derniere_modification timestamptz not null default now(),
  id_utilisateur_modification uuid references public.utilisateur(id_utilisateur),
  date_dernier_test timestamptz,
  resultat_dernier_test varchar(500)
);
comment on table public.configuration_smtp is 'Serveur SMTP utilisé par l''application pour les e-mails (invitation, mot de passe). Une seule ligne. Mot de passe chiffré AES-256-GCM côté API.';
alter table public.configuration_smtp enable row level security;
-- Aucune politique : table accessible uniquement par l'API (rôle propriétaire), jamais par le client Supabase.;
