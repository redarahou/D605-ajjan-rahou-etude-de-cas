-- Migration 20261223215944 : 17_passage_de_niveau
-- Extraite de supabase_migrations.schema_migrations (projet D605)


-- Niveau d'études courant de l'étudiant (distinct du « dernier niveau » déduit des sujets)
alter table public.etudiant add column id_niveau_formation integer references public.niveau_formation(id_niveau_formation);
comment on column public.etudiant.id_niveau_formation is 'Niveau d''études courant (renseigné à l''inscription, modifié par une demande de changement de niveau validée par le référent de la formation cible).';
update public.etudiant e set id_niveau_formation = coalesce(
  (select d.id_niveau_formation from public.demande_inscription d join public.niveau_formation n using (id_niveau_formation)
    where d.id_utilisateur_cree = e.id_etudiant and d.statut = 1 and n.id_formation = e.id_formation
    order by d.date_traitement desc nulls last limit 1),
  (select n.id_niveau_formation from public.niveau_formation n where n.id_niveau_formation = e.id_dernier_niveau_formation and n.id_formation = e.id_formation));

create or replace function public.controler_niveau_etudiant() returns trigger language plpgsql set search_path to '' as $$
begin
  if new.id_niveau_formation is not null and not exists (
       select 1 from public.niveau_formation n where n.id_niveau_formation = new.id_niveau_formation and n.id_formation = new.id_formation) then
    raise exception 'Le niveau de l''étudiant doit appartenir à sa formation.' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger tr_etudiant_niveau before insert or update of id_formation, id_niveau_formation on public.etudiant
  for each row execute function public.controler_niveau_etudiant();

-- Demandes : 1 inscription, 2 changement de niveau ; statut 3 = annulée par l'étudiant
alter table public.demande_inscription
  add column type_demande smallint not null default 1,
  add column id_etudiant uuid references public.etudiant(id_etudiant),
  add column id_niveau_origine integer references public.niveau_formation(id_niveau_formation),
  add column commentaire varchar(500);
alter table public.demande_inscription add constraint ck_inscription_type check (type_demande in (1, 2));
alter table public.demande_inscription add constraint ck_inscription_changement check (type_demande = 1 or id_etudiant is not null);
alter table public.demande_inscription drop constraint ck_inscription_statut;
alter table public.demande_inscription add constraint ck_inscription_statut check (statut in (0, 1, 2, 3));
create unique index uq_demande_niveau_en_attente on public.demande_inscription (id_etudiant) where type_demande = 2 and statut = 0;
comment on column public.demande_inscription.type_demande is '1 inscription (formulaire public), 2 changement de niveau (étudiant inscrit)';

-- Visibilité d'une campagne pour un étudiant : son niveau courant (ou, à défaut, sa formation),
-- et toujours les campagnes où il a déjà un sujet (historique).
create or replace function public.campagne_ouverte_a_etudiant(p_id_campagne integer, p_id_etudiant uuid) returns boolean
language sql stable set search_path to '' as $$
  select exists (select 1 from public.sujet_etudiant se where se.id_campagne = p_id_campagne and se.id_etudiant = p_id_etudiant)
      or exists (select 1 from public.etudiant e
                 join public.campagne_niveau cn on cn.id_campagne = p_id_campagne
                 join public.niveau_formation n on n.id_niveau_formation = cn.id_niveau_formation
                 where e.id_etudiant = p_id_etudiant
                   and (cn.id_niveau_formation = e.id_niveau_formation
                        or (e.id_niveau_formation is null and n.id_formation = e.id_formation)))
$$;
create or replace function public.est_campagne_de_ma_formation(p_id_campagne integer) returns boolean
language sql stable security definer set search_path to 'public' as $$
  select public.campagne_ouverte_a_etudiant(p_id_campagne, (select auth.uid()))
$$;
