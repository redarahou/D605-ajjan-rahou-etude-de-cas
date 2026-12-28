-- Migration 20261224092056 : 18_proposition_sujet_libre
-- Extraite de supabase_migrations.schema_migrations (projet D605)


-- Type 3 : le tuteur propose d'encadrer un sujet resté sans tuteur après le calcul (pas d'affectation de départ)
alter table public.demande_modification alter column id_affectation drop not null;
alter table public.demande_modification drop constraint ck_demande_modif_type;
alter table public.demande_modification add constraint ck_demande_modif_type check (type_demande in (1, 2, 3));
alter table public.demande_modification add constraint ck_demande_modif_affectation check (
  (type_demande in (1, 2) and id_affectation is not null) or (type_demande = 3 and id_affectation is null and id_sujet_demande is not null));
create unique index uq_demande_proposition_en_attente on public.demande_modification (id_enseignant_demandeur, id_sujet_demande)
  where type_demande = 3 and statut = 0;
comment on column public.demande_modification.type_demande is '1 retrait, 2 autre sujet, 3 proposition d''encadrer un sujet sans tuteur';

create or replace function public.campagne_de_demande(p_id_affectation integer, p_id_sujet integer) returns integer
language sql stable security definer set search_path to '' as $$
  select coalesce(public.campagne_de_affectation(p_id_affectation),
                  (select s.id_campagne from public.sujet_stage s where s.id_sujet = p_id_sujet))
$$;
drop policy lecture on public.demande_modification;
create policy lecture on public.demande_modification for select using (
  id_enseignant_demandeur = (select auth.uid()) or public.est_admin()
  or public.est_responsable_campagne(public.campagne_de_demande(id_affectation, id_sujet_demande)));
drop policy traitement_responsable on public.demande_modification;
create policy traitement_responsable on public.demande_modification for update
  using (statut = 0 and public.est_responsable_campagne(public.campagne_de_demande(id_affectation, id_sujet_demande)))
  with check (public.est_responsable_campagne(public.campagne_de_demande(id_affectation, id_sujet_demande)));
