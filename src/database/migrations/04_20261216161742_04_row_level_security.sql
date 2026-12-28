-- Migration 20261216161742 : 04_row_level_security
-- Extraite de supabase_migrations.schema_migrations (projet D605)

do $$
declare t text;
begin
  foreach t in array array['role','utilisateur','utilisateur_role','enseignant','etudiant','demande_inscription',
    'formation','referent_formation','niveau_formation','periode_academique','secteur_activite',
    'campagne_stage','sujet_stage','sujet_etudiant','jeu_preferences_tuteur','preference_tuteur',
    'critere_preference','type_stage','domaine_sujet','regle_affectation','execution_affectation',
    'affectation','demande_modification','notification','journal_audit']
  loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

create policy lecture_publique on public.formation          for select to anon, authenticated using (true);
create policy lecture_publique on public.niveau_formation   for select to anon, authenticated using (true);
create policy lecture           on public.role               for select to authenticated using (true);
create policy lecture           on public.periode_academique for select to authenticated using (true);
create policy lecture           on public.secteur_activite   for select to authenticated using (true);
create policy lecture           on public.referent_formation for select to authenticated using (true);
create policy lecture           on public.enseignant         for select to authenticated using (true);

create policy gestion_admin on public.role               for all to authenticated using (public.est_admin()) with check (public.est_admin());
create policy gestion_admin on public.formation          for all to authenticated using (public.est_admin()) with check (public.est_admin());
create policy gestion_admin on public.niveau_formation   for all to authenticated using (public.est_admin()) with check (public.est_admin());
create policy gestion_admin on public.referent_formation for all to authenticated using (public.est_admin()) with check (public.est_admin());
create policy gestion       on public.periode_academique for all to authenticated
  using (public.est_admin() or public.a_role('RESPONSABLE_STAGE')) with check (public.est_admin() or public.a_role('RESPONSABLE_STAGE'));
create policy gestion       on public.secteur_activite   for all to authenticated
  using (public.est_admin() or public.a_role('RESPONSABLE_STAGE')) with check (public.est_admin() or public.a_role('RESPONSABLE_STAGE'));
create policy gestion       on public.enseignant         for all to authenticated
  using (public.est_admin() or public.a_role('RESPONSABLE_STAGE')) with check (public.est_admin() or public.a_role('RESPONSABLE_STAGE'));

create policy lecture on public.utilisateur for select to authenticated
  using (id_utilisateur = (select auth.uid()) or public.est_admin() or public.a_role('RESPONSABLE_STAGE')
         or public.a_role('REFERENT_FORMATION') or public.a_role('TUTEUR')
         or exists (select 1 from public.enseignant e where e.id_enseignant = utilisateur.id_utilisateur));
create policy modification_soi on public.utilisateur for update to authenticated
  using (id_utilisateur = (select auth.uid()) or public.est_admin())
  with check (id_utilisateur = (select auth.uid()) or public.est_admin());
create policy lecture on public.utilisateur_role for select to authenticated
  using (id_utilisateur = (select auth.uid()) or public.est_admin());
create policy gestion_admin on public.utilisateur_role for all to authenticated
  using (public.est_admin()) with check (public.est_admin());

create policy lecture on public.etudiant for select to authenticated
  using (id_etudiant = (select auth.uid()) or public.est_admin() or public.a_role('RESPONSABLE_STAGE')
         or public.est_referent_formation(id_formation));
create policy gestion on public.etudiant for update to authenticated
  using (public.est_admin() or public.est_referent_formation(id_formation));

create policy depot_public on public.demande_inscription for insert to anon, authenticated
  with check (statut = 0 and id_enseignant_valideur is null and id_utilisateur_cree is null);
create policy lecture_referent on public.demande_inscription for select to authenticated
  using (public.est_admin() or public.est_referent_niveau(id_niveau_formation));
create policy traitement_referent on public.demande_inscription for update to authenticated
  using (statut = 0 and (public.est_admin() or public.est_referent_niveau(id_niveau_formation)))
  with check (id_enseignant_valideur = (select auth.uid()) or public.est_admin());

create policy lecture on public.campagne_stage for select to authenticated
  using (public.est_admin() or id_responsable = (select auth.uid()) or public.a_role('TUTEUR')
         or public.est_campagne_de_ma_formation(id_campagne));
create policy creation on public.campagne_stage for insert to authenticated
  with check (public.a_role('RESPONSABLE_STAGE') and id_responsable = (select auth.uid()));
create policy gestion_responsable on public.campagne_stage for update to authenticated
  using (id_responsable = (select auth.uid()) or public.est_admin());
create policy suppression on public.campagne_stage for delete to authenticated
  using ((id_responsable = (select auth.uid()) or public.est_admin()) and statut = 0);

create policy lecture on public.sujet_stage for select to authenticated
  using (public.est_admin() or public.est_responsable_campagne(id_campagne) or public.est_etudiant_du_sujet(id_sujet)
         or (public.est_tuteur_positionne(id_campagne) and public.statut_campagne(id_campagne) >= 3));
create policy depot_etudiant on public.sujet_stage for insert to authenticated
  with check (public.a_role('ETUDIANT') and public.statut_campagne(id_campagne) = 1 and statut = 0
              and public.est_campagne_de_ma_formation(id_campagne)
              and id_utilisateur_creation = (select auth.uid()));
create policy modification_etudiant on public.sujet_stage for update to authenticated
  using (public.est_etudiant_du_sujet(id_sujet) and public.statut_campagne(id_campagne) = 1)
  with check (statut in (0, 1));
create policy gestion_responsable on public.sujet_stage for update to authenticated
  using (public.est_responsable_campagne(id_campagne) or public.est_admin());
create policy suppression_etudiant on public.sujet_stage for delete to authenticated
  using (public.est_etudiant_du_sujet(id_sujet) and public.statut_campagne(id_campagne) = 1);

create policy lecture on public.sujet_etudiant for select to authenticated
  using (id_etudiant = (select auth.uid()) or public.est_etudiant_du_sujet(id_sujet)
         or public.est_responsable_campagne(id_campagne) or public.est_admin());
create policy retrait_binome on public.sujet_etudiant for delete to authenticated
  using (numero_stagiaire = 2 and public.statut_campagne(id_campagne) = 1
         and (id_etudiant = (select auth.uid()) or public.est_etudiant_du_sujet(id_sujet)));

create policy lecture on public.jeu_preferences_tuteur for select to authenticated
  using (id_enseignant = (select auth.uid()) or public.est_admin()
         or public.est_responsable_campagne(id_campagne));
create policy gestion_tuteur on public.jeu_preferences_tuteur for all to authenticated
  using (id_enseignant = (select auth.uid()) and date_figeage is null)
  with check (id_enseignant = (select auth.uid()) and date_figeage is null
              and public.statut_campagne(id_campagne) < 3);

create policy via_jeu on public.preference_tuteur for all to authenticated
  using (exists (select 1 from public.jeu_preferences_tuteur j where j.id_jeu_preferences = preference_tuteur.id_jeu_preferences
                 and (j.id_enseignant = (select auth.uid()) or public.est_responsable_campagne(j.id_campagne))))
  with check (exists (select 1 from public.jeu_preferences_tuteur j where j.id_jeu_preferences = preference_tuteur.id_jeu_preferences
                 and j.id_enseignant = (select auth.uid()) and j.date_figeage is null));

create policy lecture on public.critere_preference for select to authenticated using (true);
create policy gestion on public.critere_preference for all to authenticated
  using (public.est_admin() or public.a_role('RESPONSABLE_STAGE')) with check (public.est_admin() or public.a_role('RESPONSABLE_STAGE'));

create policy lecture on public.type_stage    for select to authenticated using (true);
create policy lecture on public.domaine_sujet for select to authenticated using (true);
create policy gestion on public.type_stage for all to authenticated
  using (public.est_admin() or public.a_role('RESPONSABLE_STAGE')) with check (public.est_admin() or public.a_role('RESPONSABLE_STAGE'));
create policy gestion on public.domaine_sujet for all to authenticated
  using (public.est_admin() or public.a_role('RESPONSABLE_STAGE')) with check (public.est_admin() or public.a_role('RESPONSABLE_STAGE'));

create policy gestion_responsable on public.regle_affectation for all to authenticated
  using (public.est_responsable_campagne(id_campagne) or public.est_admin())
  with check (public.est_responsable_campagne(id_campagne));
create policy lecture on public.execution_affectation for select to authenticated
  using (public.est_responsable_campagne(id_campagne) or public.est_admin());

create policy lecture on public.affectation for select to authenticated
  using (public.est_admin()
         or id_enseignant = (select auth.uid())
         or public.est_responsable_campagne(public.campagne_du_sujet(id_sujet))
         or (est_courante and public.est_etudiant_du_sujet(id_sujet)
             and public.statut_campagne(public.campagne_du_sujet(id_sujet)) = 6));
create policy gestion_responsable on public.affectation for all to authenticated
  using (public.est_responsable_campagne(public.campagne_du_sujet(id_sujet)))
  with check (public.est_responsable_campagne(public.campagne_du_sujet(id_sujet))
              and public.statut_campagne(public.campagne_du_sujet(id_sujet)) between 3 and 5);

create policy lecture on public.demande_modification for select to authenticated
  using (id_enseignant_demandeur = (select auth.uid()) or public.est_admin()
         or public.est_responsable_campagne(public.campagne_de_affectation(id_affectation)));
create policy depot_tuteur on public.demande_modification for insert to authenticated
  with check (id_enseignant_demandeur = (select auth.uid()) and statut = 0
              and exists (select 1 from public.affectation a where a.id_affectation = demande_modification.id_affectation
                          and a.id_enseignant = (select auth.uid()) and a.est_courante)
              and public.statut_campagne(public.campagne_de_affectation(id_affectation)) = 4);
create policy traitement_responsable on public.demande_modification for update to authenticated
  using (statut = 0 and public.est_responsable_campagne(public.campagne_de_affectation(id_affectation)))
  with check (public.est_responsable_campagne(public.campagne_de_affectation(id_affectation)));

create policy lecture on public.notification for select to authenticated using (id_destinataire = (select auth.uid()));
create policy marquer_lue on public.notification for update to authenticated
  using (id_destinataire = (select auth.uid())) with check (id_destinataire = (select auth.uid()));

create policy lecture on public.journal_audit for select to authenticated
  using (public.est_admin() or (id_campagne is not null and public.est_responsable_campagne(id_campagne)));
