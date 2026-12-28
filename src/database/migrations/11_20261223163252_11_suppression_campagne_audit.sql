-- Migration 20261223163252 : 11_suppression_campagne_audit
-- Extraite de supabase_migrations.schema_migrations (projet D605)

-- Le journal d'audit survit à la suppression d'une campagne : la référence passe à NULL (l'identifiant reste dans id_entite / anciennes_valeurs)
do $$
declare v_fk text;
begin
  select conname into v_fk from pg_constraint
   where conrelid = 'public.journal_audit'::regclass and confrelid = 'public.campagne_stage'::regclass and contype = 'f';
  if v_fk is not null then
    execute format('alter table public.journal_audit drop constraint %I', v_fk);
  end if;
end $$;
alter table public.journal_audit add constraint fk_journal_audit_id_campagne
  foreign key (id_campagne) references public.campagne_stage(id_campagne) on delete set null;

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
begin
  insert into public.journal_audit (id_utilisateur, code_action, nom_entite, id_entite, id_campagne, anciennes_valeurs, nouvelles_valeurs)
  values (auth.uid(), tg_op, tg_table_name, v_row ->> tg_argv[0],
          case
            -- suppression de la campagne elle-même : plus de campagne à référencer
            when tg_op = 'DELETE' and tg_table_name = 'campagne_stage' then null
            when tg_table_name = 'campagne_stage' or v_row ? 'id_campagne' then (v_row ->> 'id_campagne')::integer
          end,
          v_old, v_new);
  return coalesce(new, old);
end;
$function$;
