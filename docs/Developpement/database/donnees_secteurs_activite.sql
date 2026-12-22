-- =====================================================================
-- Référentiel des secteurs d'activité des entreprises d'accueil (30 valeurs)
-- Inspiré des grandes sections de la nomenclature NAF (INSEE), détaillé
-- pour les secteurs qui accueillent le plus de stagiaires en informatique.
-- Script idempotent : une valeur déjà présente (même libellé) n'est pas recréée.
-- =====================================================================
insert into secteur_activite (libelle)
select v.libelle
from (values
  ('Banque'),
  ('Assurance et mutuelles'),
  ('Finance, gestion d''actifs et fintech'),
  ('Conseil, audit et expertise comptable'),
  ('Entreprise de services du numérique (ESN)'),
  ('Édition de logiciels et SaaS'),
  ('Télécommunications et réseaux'),
  ('Cybersécurité'),
  ('Commerce et grande distribution'),
  ('E-commerce et vente en ligne'),
  ('Industrie manufacturière'),
  ('Industrie automobile'),
  ('Aéronautique, spatial et défense'),
  ('Chimie, plasturgie et matériaux'),
  ('Énergie, eau et services aux collectivités'),
  ('Industrie pharmaceutique et biotechnologies'),
  ('Santé, hôpitaux et médico-social'),
  ('Agroalimentaire'),
  ('Agriculture et agro-industrie'),
  ('Transport et logistique'),
  ('BTP, construction et immobilier'),
  ('Tourisme, hôtellerie et restauration'),
  ('Médias, communication et publicité'),
  ('Culture, loisirs et jeux vidéo'),
  ('Enseignement et formation'),
  ('Recherche et développement'),
  ('Administration publique et collectivités territoriales'),
  ('Associations et économie sociale et solidaire'),
  ('Ressources humaines, recrutement et intérim'),
  ('Environnement, recyclage et gestion des déchets')
) as v(libelle)
where not exists (select 1 from secteur_activite s where lower(s.libelle) = lower(v.libelle));
