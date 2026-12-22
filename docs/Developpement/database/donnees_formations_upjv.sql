-- =====================================================================
-- Paramètres des formations : offre Informatique et MIAGE de l'UPJV
-- (Université de Picardie Jules Verne) — niveaux par année et parcours
-- Sources : catalogue des formations u-picardie.fr, plaquettes UFR des
-- Sciences (master MIAGE 2025-12, master Informatique 2026-08,
-- licence Informatique 2025-12), IUT d'Amiens (BUT Informatique, LP RGI),
-- INSSET Saint-Quentin (master Informatique CCM, LP CDTL).
-- La formation E-MIAGE (à distance, parcours INSI) existe déjà : inchangée.
-- Script idempotent : peut être rejoué sans créer de doublons.
-- =====================================================================

with f(code, libelle) as (values
  ('LIC-INFO',   'Licence Informatique (UFR des Sciences, Amiens)'),
  ('M-MIAGE',    'Master MIAGE – Méthodes informatiques appliquées à la gestion des entreprises (Amiens, en présence)'),
  ('M-INFO',     'Master Informatique (UFR des Sciences, Amiens)'),
  ('M-INFO-SQ',  'Master Informatique (INSSET, Saint-Quentin)'),
  ('BUT-INFO',   'BUT Informatique (IUT d''Amiens)'),
  ('LP-RGI',     'Licence professionnelle Métiers des réseaux informatiques et télécommunications (IUT d''Amiens)'),
  ('LP-CDTL',    'Licence professionnelle Métiers de l''informatique : conception, développement et test de logiciels (INSSET, Saint-Quentin)')
)
insert into formation (code, libelle)
select code, libelle from f
on conflict (code) do update set libelle = excluded.libelle;

with n(formation, code, libelle) as (values
  -- Licence Informatique : L1 et L2 communs, parcours en L3
  ('LIC-INFO', 'L1',            'Licence Informatique L1'),
  ('LIC-INFO', 'L2',            'Licence Informatique L2'),
  ('LIC-INFO', 'L3-INFO',       'Licence Informatique L3 – parcours Informatique'),
  ('LIC-INFO', 'L3-MIAGE',      'Licence Informatique L3 – parcours MIAGE'),
  ('LIC-INFO', 'L3-MIAGE-AD',   'Licence Informatique L3 – parcours MIAGE à distance (eMIAGE)'),
  -- Master MIAGE en présence : M1 tronc commun, spécialisation en M2
  ('M-MIAGE',  'M1',            'Master MIAGE M1 – tronc commun'),
  ('M-MIAGE',  'M2-OSIE',       'Master MIAGE M2 – OSIE (Organisation des systèmes d''information de l''entreprise)'),
  ('M-MIAGE',  'M2-ITD',        'Master MIAGE M2 – ITD (Ingénierie de la transformation digitale)'),
  ('M-MIAGE',  'M2-IDD',        'Master MIAGE M2 – IDD (Ingénierie des données et de la décision)'),
  -- Master Informatique Amiens : deux parcours dès le M1 (mutualisation partielle)
  ('M-INFO',   'M1-OASIS',      'Master Informatique M1 – OASIS (Optimisation et algorithmique des systèmes intelligents)'),
  ('M-INFO',   'M1-ISRI',       'Master Informatique M1 – ISRI (Ingénierie des systèmes et des réseaux informatiques)'),
  ('M-INFO',   'M2-OASIS',      'Master Informatique M2 – OASIS (Optimisation et algorithmique des systèmes intelligents)'),
  ('M-INFO',   'M2-ISRI',       'Master Informatique M2 – ISRI (Ingénierie des systèmes et des réseaux informatiques)'),
  -- Master Informatique Saint-Quentin
  ('M-INFO-SQ','M1-CCM',        'Master Informatique M1 – CCM (Cloud computing et mobilité)'),
  ('M-INFO-SQ','M2-CCM',        'Master Informatique M2 – CCM (Cloud computing et mobilité)'),
  -- BUT Informatique : BUT1 commun, parcours dès le BUT2
  ('BUT-INFO', 'BUT1',          'BUT Informatique 1re année (tronc commun)'),
  ('BUT-INFO', 'BUT2-RA',       'BUT Informatique 2e année – Réalisation d''applications : conception, développement, validation'),
  ('BUT-INFO', 'BUT2-DACS',     'BUT Informatique 2e année – Déploiement d''applications communicantes et sécurisées'),
  ('BUT-INFO', 'BUT2-AGED',     'BUT Informatique 2e année – Administration, gestion et exploitation des données'),
  ('BUT-INFO', 'BUT3-RA',       'BUT Informatique 3e année – Réalisation d''applications : conception, développement, validation'),
  ('BUT-INFO', 'BUT3-DACS',     'BUT Informatique 3e année – Déploiement d''applications communicantes et sécurisées'),
  ('BUT-INFO', 'BUT3-AGED',     'BUT Informatique 3e année – Administration, gestion et exploitation des données'),
  -- Licences professionnelles (une année)
  ('LP-RGI',   'LP-RGI',        'Licence pro – parcours Réseaux et génie informatique (RGI)'),
  ('LP-CDTL',  'LP-CDAWM',      'Licence pro – parcours Conception et développement d''applications web et mobile')
)
insert into niveau_formation (id_formation, code, libelle)
select fo.id_formation, n.code, n.libelle
from n join formation fo on fo.code = n.formation
where not exists (
  select 1 from niveau_formation x where x.id_formation = fo.id_formation and x.code = n.code
);
