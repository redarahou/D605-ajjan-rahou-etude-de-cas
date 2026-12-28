-- =====================================================================
-- Premier administrateur de la plateforme
-- 1. Supabase > Authentication > Users > « Add user » (ou « Invite user ») avec l'e-mail ci-dessous :
--    le déclencheur tr_auth_creer_profil crée la ligne public.utilisateur.
-- 2. Remplacer l'e-mail, puis exécuter ce script (SQL Editor de Supabase ou psql).
-- =====================================================================
update public.utilisateur set prenom = 'Prénom', nom = 'NOM'
 where email = 'admin@exemple.fr' and (prenom = '' or nom = '');

insert into public.utilisateur_role (id_utilisateur, id_role)
select u.id_utilisateur, r.id_role
  from public.utilisateur u join public.role r on r.code = 'ADMIN'
 where u.email = 'admin@exemple.fr'
on conflict do nothing;

select u.email, string_agg(r.code, ', ') as roles
  from public.utilisateur u
  join public.utilisateur_role ur using (id_utilisateur)
  join public.role r using (id_role)
 where u.email = 'admin@exemple.fr'
 group by u.email;
