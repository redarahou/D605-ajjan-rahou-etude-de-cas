-- Migration 20261217064107 : 06_criteres_champs_eligibles
-- Extraite de supabase_migrations.schema_migrations (projet D605)

-- Champ éligible sur lequel repose chaque critère (liste fermée, maintenue par l'équipe technique)
alter table public.critere_preference add column champ varchar(40);
update public.critere_preference set champ = code;
alter table public.critere_preference alter column champ set not null;
alter table public.critere_preference add constraint ck_critere_champ check (champ in (
  'TYPE_STAGE','DOMAINE','SECTEUR','LIEU','DUREE','NOMBRE_STAGIAIRES','ENTREPRISE','VILLE_ENTREPRISE',
  'PERIODE','NIVEAU','FORMATION','DERNIER_NIVEAU'));
alter table public.critere_preference drop constraint ck_critere_referentiel;
alter table public.critere_preference add constraint ck_critere_referentiel check (
  (type_valeur = 'REFERENTIEL' and referentiel in ('type_stage','domaine_sujet','secteur_activite','niveau_formation','formation','periode_academique'))
  or (type_valeur <> 'REFERENTIEL' and referentiel is null));

-- Indifférence déclarée explicitement par le tuteur, critère par critère
alter table public.jeu_preferences_tuteur add column criteres_indifferents integer[] not null default '{}';

-- Valeur comparée de chaque critère actif pour chaque sujet (jointure sur le champ éligible)
create or replace view public.v_sujet_critere with (security_invoker = true) as
with valeurs as (
  select s.id_sujet, s.id_campagne, x.champ, x.valeur_ref, x.valeur_texte, x.valeur_num, x.pays, x.departement, x.code_postal, x.libelle
  from public.sujet_stage s
  join public.campagne_stage cp on cp.id_campagne = s.id_campagne
  join public.niveau_formation nf on nf.id_niveau_formation = cp.id_niveau_formation
  cross join lateral (values
    ('TYPE_STAGE', s.id_type_stage, null::text, null::numeric, null::text, null::text, null::text, null::text),
    ('DOMAINE',    coalesce(s.id_sous_domaine, s.id_domaine), null, null, null, null, null, null),
    ('SECTEUR',    s.id_secteur_activite, null, null, null, null, null, null),
    ('LIEU',       null, null, null, s.lieu_code_pays::text,
                   coalesce(s.lieu_departement, case when s.lieu_code_pays = 'FR' then
                     case when s.lieu_code_postal like '97%' then left(s.lieu_code_postal, 3) else left(s.lieu_code_postal, 2) end end),
                   s.lieu_code_postal, s.lieu_ville),
    ('DUREE',      null, null, round(((s.date_fin_stage - s.date_debut_stage) / 30.44)::numeric, 1), null, null, null, null),
    ('NOMBRE_STAGIAIRES', null, null, s.nombre_stagiaires::numeric, null, null, null, null),
    ('ENTREPRISE', null, public.normaliser_nom(s.nom_entreprise), null, null, null, null, s.nom_entreprise),
    ('VILLE_ENTREPRISE', null, nullif(public.normaliser_nom(s.ville_entreprise), ''), null, null, null, null, s.ville_entreprise),
    ('PERIODE',    cp.id_periode_academique, null, null, null, null, null, null),
    ('NIVEAU',     cp.id_niveau_formation, null, null, null, null, null, null),
    ('FORMATION',  nf.id_formation, null, null, null, null, null, null)
  ) as x(champ, valeur_ref, valeur_texte, valeur_num, pays, departement, code_postal, libelle)
  union all
  -- Source « Étudiant » : une ligne par stagiaire (binôme : le sujet correspond si l'un des deux a la valeur)
  select s.id_sujet, s.id_campagne, 'DERNIER_NIVEAU', e.id_dernier_niveau_formation, null, null, null, null, null, null
  from public.sujet_stage s
  join public.sujet_etudiant se on se.id_sujet = s.id_sujet
  join public.etudiant e on e.id_etudiant = se.id_etudiant
  where e.id_dernier_niveau_formation is not null
)
select v.id_sujet, v.id_campagne, c.id_critere, c.code,
       v.valeur_ref, v.valeur_texte, v.valeur_num, v.pays, v.departement, v.code_postal, v.libelle
from valeurs v
join public.critere_preference c on c.champ = v.champ and c.est_actif;

-- Critère « Stage en binôme » (exemple de la spécification, § 4.2.3.4), créé inactif
insert into public.critere_preference (code, libelle, source, type_valeur, referentiel, mode_comparaison,
  autorise_inclusion, autorise_exclusion, autorise_rang, nombre_max_choix, poids_par_defaut, est_actif, champ)
values ('BINOME', 'Stage en binôme', 'SUJET', 'NOMBRE', null, 'INTERVALLE', true, true, false, null, 0, false, 'NOMBRE_STAGIAIRES')
on conflict (code) do nothing;
