-- Migration 20261227234543 : 21_notifications_push
-- Extraite de supabase_migrations.schema_migrations (projet D605)

-- Notifications push (PWA) : abonnements des appareils et clés VAPID de l'application
create table public.abonnement_push (
  id_abonnement bigint generated always as identity primary key,
  id_utilisateur uuid not null references public.utilisateur(id_utilisateur) on delete cascade,
  endpoint text not null unique,
  cle_p256dh text not null,
  cle_auth text not null,
  appareil varchar(200),
  date_creation timestamptz not null default now(),
  date_dernier_envoi timestamptz
);
create index ix_abonnement_push_utilisateur on public.abonnement_push(id_utilisateur);
comment on table public.abonnement_push is 'Appareils abonnés aux notifications push (Web Push) ; géré uniquement par l''API';

create table public.configuration_push (
  id smallint primary key default 1 check (id = 1),
  cle_publique text not null,
  cle_privee_chiffree text not null,
  date_creation timestamptz not null default now()
);
comment on table public.configuration_push is 'Clés VAPID de l''application (une ligne) ; clé privée chiffrée par l''API, jamais exposée';

alter table public.abonnement_push enable row level security;
alter table public.configuration_push enable row level security;
revoke all on public.abonnement_push, public.configuration_push from anon, authenticated;
