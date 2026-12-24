-- Suppression des données de test de la campagne « STAGE PFE 2026/2027 - E-MIAGE M2 » (23/12/2026) :
-- 12 étudiants (@etud.example.org) et 4 tuteurs (@univ.example.org), leurs inscriptions, positionnements,
-- sujets et affectations éventuels. Couvre aussi les ajouts du 24/12/2026 : Léa Fontaine (Master MIAGE M2),
-- 12 étudiants de Licence pro CDAWM, INSSET (26200001 à 26200012, campagne « Stage PFE License 2026/2027 »,
-- 11 sujets dont un binôme) et 2 enseignants (Nadia Bensalem, Thomas Giraud).
-- À exécuter dans l'éditeur SQL de Supabase.
begin;
delete from public.affectation a using public.sujet_etudiant se, public.utilisateur u
  where a.id_sujet = se.id_sujet and u.id_utilisateur = se.id_etudiant and u.email like '%@etud.example.org';
delete from public.affectation a using public.utilisateur u where u.id_utilisateur = a.id_enseignant and u.email like '%@univ.example.org';
delete from public.sujet_stage s where exists (select 1 from public.sujet_etudiant se join public.utilisateur u on u.id_utilisateur = se.id_etudiant
  where se.id_sujet = s.id_sujet and u.email like '%@etud.example.org');
delete from public.preference_tuteur p using public.jeu_preferences_tuteur j, public.utilisateur u
  where p.id_jeu_preferences = j.id_jeu_preferences and u.id_utilisateur = j.id_enseignant and u.email like '%@univ.example.org';
delete from public.jeu_preferences_tuteur j using public.utilisateur u where u.id_utilisateur = j.id_enseignant and u.email like '%@univ.example.org';
delete from public.demande_inscription where email like '%@etud.example.org';
delete from public.notification n using public.utilisateur u where u.id_utilisateur = n.id_utilisateur and (u.email like '%@etud.example.org' or u.email like '%@univ.example.org');
delete from public.utilisateur_role ur using public.utilisateur u where u.id_utilisateur = ur.id_utilisateur and (u.email like '%@etud.example.org' or u.email like '%@univ.example.org');
delete from public.etudiant e using public.utilisateur u where u.id_utilisateur = e.id_etudiant and u.email like '%@etud.example.org';
delete from public.enseignant e using public.utilisateur u where u.id_utilisateur = e.id_enseignant and u.email like '%@univ.example.org';
delete from public.utilisateur where email like '%@etud.example.org' or email like '%@univ.example.org';
delete from auth.users where email like '%@etud.example.org' or email like '%@univ.example.org';
commit;
