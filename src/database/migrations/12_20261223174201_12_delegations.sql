-- Migration 20261223174201 : 12_delegations
-- Extraite de supabase_migrations.schema_migrations (projet D605)

create table if not exists public.delegation (
  id_delegation integer generated always as identity primary key,
  id_delegant uuid not null references public.utilisateur(id_utilisateur),
  id_delegataire uuid not null references public.utilisateur(id_utilisateur),
  date_debut date not null,
  date_fin date not null,
  droits text[] not null default array['CONSULTER']::text[],
  statut varchar(10) not null default 'ACTIVE' check (statut in ('ACTIVE','SUSPENDUE','REVOQUEE')),
  motif varchar(500),
  date_creation timestamptz not null default now(),
  date_modification timestamptz not null default now(),
  date_revocation timestamptz,
  constraint ck_delegation_periode check (date_fin >= date_debut),
  constraint ck_delegation_soi check (id_delegant <> id_delegataire),
  constraint ck_delegation_droits check (droits <@ array['CONSULTER','GERER_CAMPAGNE','GERER_SUJETS','AFFECTATION','DEMANDES','VALIDATION_FINALE']::text[])
);
create index if not exists ix_delegation_delegataire on public.delegation (id_delegataire, statut, date_debut, date_fin);
create index if not exists ix_delegation_delegant on public.delegation (id_delegant);

create table if not exists public.delegation_campagne (
  id_delegation integer not null references public.delegation(id_delegation) on delete cascade,
  id_campagne integer not null references public.campagne_stage(id_campagne) on delete cascade,
  primary key (id_delegation, id_campagne)
);
create index if not exists ix_delegation_campagne_campagne on public.delegation_campagne (id_campagne);

comment on table public.delegation is 'Délégation temporaire de la gestion de campagnes de stage par un responsable de stage à un autre responsable, un référent ou un tuteur.';
comment on column public.delegation.droits is 'CONSULTER (toujours), GERER_CAMPAGNE (modifier, changer de phase), GERER_SUJETS, AFFECTATION (poids, calcul, ajustements), DEMANDES (contestations), VALIDATION_FINALE';

alter table public.delegation enable row level security;
alter table public.delegation_campagne enable row level security;
create policy lecture on public.delegation for select using (id_delegant = (select auth.uid()) or id_delegataire = (select auth.uid()) or public.est_admin());
create policy lecture on public.delegation_campagne for select using (exists (select 1 from public.delegation d where d.id_delegation = delegation_campagne.id_delegation and (d.id_delegant = (select auth.uid()) or d.id_delegataire = (select auth.uid()) or public.est_admin())));

create trigger tr_audit_delegation after insert or delete or update on public.delegation for each row execute function public.journaliser('id_delegation');

-- Traçabilité : colonne indiquant qu'une action a été faite au titre d'une délégation
alter table public.journal_audit add column if not exists id_delegation integer references public.delegation(id_delegation) on delete set null;

create or replace function public.journaliser()
 returns trigger
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_old jsonb := case when tg_op in ('UPDATE','DELETE') then to_jsonb(old) end;
  v_new jsonb := case when tg_op in ('INSERT','UPDATE') then to_jsonb(new) end;
  v_row jsonb := coalesce(v_new, v_old);
  v_deleg integer := nullif(current_setting('app.id_delegation', true), '')::integer;
begin
  insert into public.journal_audit (id_utilisateur, code_action, nom_entite, id_entite, id_campagne, anciennes_valeurs, nouvelles_valeurs, id_delegation)
  values (auth.uid(), tg_op, tg_table_name, v_row ->> tg_argv[0],
          case
            when tg_op = 'DELETE' and tg_table_name = 'campagne_stage' then null
            when tg_table_name = 'campagne_stage' or v_row ? 'id_campagne' then (v_row ->> 'id_campagne')::integer
          end,
          v_old, v_new, v_deleg);
  return coalesce(new, old);
end;
$function$;
