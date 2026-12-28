-- Migration 20261216161753 : 05_donnees_reference
-- Extraite de supabase_migrations.schema_migrations (projet D605)

insert into public.role (id_role, code, libelle) values
  (1, 'ADMIN',              'Administrateur'),
  (2, 'RESPONSABLE_STAGE',  'Responsable de stage'),
  (3, 'TUTEUR',             'Enseignant tuteur'),
  (4, 'REFERENT_FORMATION', 'Enseignant référent de formation'),
  (5, 'ETUDIANT',           'Étudiant / Stagiaire');

insert into public.type_stage (code, libelle, est_actif) values
  ('INITIATION',    'Stage d’initiation', true),
  ('APPLICATION',   'Stage d’application', true),
  ('PROFESSIONNEL', 'Stage professionnel', true),
  ('PFE',           'Projet de fin d’études', true),
  ('PRE_EMBAUCHE',  'Stage de pré-embauche', true),
  ('ALTERNANCE',    'Alternance', true);

insert into public.critere_preference (code, libelle, source, type_valeur, referentiel, mode_comparaison,
                                       autorise_inclusion, autorise_exclusion, autorise_rang, nombre_max_choix, poids_par_defaut) values
  ('TYPE_STAGE', 'Type de stage',           'SUJET',    'REFERENTIEL', 'type_stage',       'EGAL',            true,  true,  false, null, 15),
  ('DOMAINE',    'Domaine / sous-domaine',  'SUJET',    'REFERENTIEL', 'domaine_sujet',    'HIERARCHIE',      true,  true,  true,  null, 35),
  ('SECTEUR',    'Secteur d’activité',      'SUJET',    'REFERENTIEL', 'secteur_activite', 'EGAL',            true,  true,  true,  null, 20),
  ('LIEU',       'Lieu du stage',           'SUJET',    'ZONE',        null,               'ZONE',            true,  false, true,  null, 15),
  ('NIVEAU',     'Niveau de formation',     'CAMPAGNE', 'REFERENTIEL', 'niveau_formation', 'EGAL',            true,  true,  false, null, 5),
  ('FORMATION',  'Formation (spécialité)',  'CAMPAGNE', 'REFERENTIEL', 'formation',        'EGAL',            true,  true,  false, null, 5),
  ('ENTREPRISE', 'Entreprise d’accueil',    'SUJET',    'TEXTE',       null,               'TEXTE_NORMALISE', true,  true,  false, null, 0),
  ('DUREE',      'Durée du stage (mois)',   'SUJET',    'NOMBRE',      null,               'INTERVALLE',      true,  false, false, 1,    0);

insert into public.domaine_sujet (code, libelle, est_actif) values
  ('DEV',    'Développement informatique', true),
  ('IA',     'Intelligence artificielle', true),
  ('CYBER',  'Cybersécurité', true),
  ('SYSRES', 'Systèmes et réseaux', true),
  ('SI',     'Systèmes d’information', true);
insert into public.domaine_sujet (id_domaine_parent, code, libelle, est_actif)
select d.id_domaine_sujet, s.code, s.libelle, true
from public.domaine_sujet d join (values
  ('DEV','DEV_WEB','Web'), ('DEV','DEV_MOBILE','Mobile'), ('DEV','DEV_BACKEND','Backend'),
  ('IA','IA_ML','Machine Learning'), ('IA','IA_DATA','Data Science'),
  ('CYBER','CYBER_AUDIT','Audit de sécurité'), ('CYBER','CYBER_RESEAU','Sécurité des réseaux'),
  ('SYSRES','SYSRES_ADMIN','Administration systèmes'), ('SYSRES','SYSRES_CLOUD','Cloud et DevOps'),
  ('SI','SI_ERP','ERP et intégration'), ('SI','SI_BI','Business Intelligence')
) as s(parent, code, libelle) on s.parent = d.code;
