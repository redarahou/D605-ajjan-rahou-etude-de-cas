-- Migration 20261216161610 : 02_regles_de_gestion
-- Extraite de supabase_migrations.schema_migrations (projet D605)

alter table public.campagne_stage add constraint ck_campagne_statut check (statut between 0 and 6);
alter table public.campagne_stage add constraint ck_campagne_dates_soumission check (date_cloture_soumission > date_ouverture_soumission);
alter table public.campagne_stage add constraint ck_campagne_dates_validation
    check (date_cloture_validation_tuteurs is null or date_ouverture_validation_tuteurs is null
           or date_cloture_validation_tuteurs > date_ouverture_validation_tuteurs);

alter table public.sujet_stage add constraint ck_sujet_statut check (statut between 0 and 4);
alter table public.sujet_stage add constraint ck_sujet_nombre_stagiaires check (nombre_stagiaires in (1, 2));
alter table public.sujet_stage add constraint ck_sujet_dates check (date_fin_stage > date_debut_stage);

alter table public.sujet_stage add constraint uq_sujet_id_campagne unique (id_sujet, id_campagne);
alter table public.sujet_etudiant add constraint fk_sujet_etudiant_sujet_campagne
    foreign key (id_sujet, id_campagne) references public.sujet_stage (id_sujet, id_campagne) on delete cascade;
create unique index ux_sujet_etudiant_campagne_etudiant on public.sujet_etudiant (id_campagne, id_etudiant);

alter table public.jeu_preferences_tuteur add constraint uq_jeu_pref_campagne unique (id_enseignant, id_campagne);
alter table public.jeu_preferences_tuteur add constraint ck_jeu_pref_nombre_max_sujets check (nombre_max_sujets > 0);
alter table public.jeu_preferences_tuteur add constraint ck_jeu_pref_disponibilite
    check (date_fin_disponibilite is null or date_debut_disponibilite is null or date_fin_disponibilite >= date_debut_disponibilite);

alter table public.affectation add constraint ck_affectation_origine check (origine in (1, 2, 3));
alter table public.affectation add constraint ck_affectation_statut check (statut between 0 and 3);
alter table public.affectation add constraint ck_affectation_derogation check (not est_derogation_capacite or motif_derogation is not null);
create unique index ux_affectation_sujet_courant on public.affectation (id_sujet) where est_courante;

alter table public.demande_modification add constraint ck_demande_modif_type check (type_demande in (1, 2));
alter table public.demande_modification add constraint ck_demande_modif_statut check (statut in (0, 1, 2));
alter table public.demande_modification add constraint ck_demande_modif_cible check (type_demande <> 2 or id_sujet_demande is not null);
create unique index ux_demande_modif_en_attente on public.demande_modification (id_affectation) where statut = 0;

alter table public.demande_inscription add constraint ck_inscription_statut check (statut in (0, 1, 2));
alter table public.demande_inscription add constraint ck_inscription_motif check (statut <> 2 or motif_refus is not null);
create unique index ux_inscription_email_en_attente on public.demande_inscription (lower(email)) where statut = 0;

alter table public.referent_formation add constraint ck_referent_dates check (date_fin is null or date_fin >= date_debut);
alter table public.referent_formation alter column date_debut set default current_date;

alter table public.domaine_sujet add constraint ck_domaine_sujet_pas_soi_meme check (id_domaine_parent is distinct from id_domaine_sujet);
alter table public.domaine_sujet add constraint uq_domaine_sujet_parent unique (id_domaine_sujet, id_domaine_parent);
alter table public.sujet_stage add constraint fk_sujet_sous_domaine_du_domaine
    foreign key (id_sous_domaine, id_domaine) references public.domaine_sujet (id_domaine_sujet, id_domaine_parent);

alter table public.sujet_stage alter column code_sujet set default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
alter table public.sujet_etudiant add constraint ck_sujet_etudiant_numero check (numero_stagiaire in (1, 2));
alter table public.sujet_etudiant add constraint uq_sujet_etudiant_numero unique (id_sujet, numero_stagiaire);

alter table public.critere_preference add constraint ck_critere_source check (source in ('SUJET', 'CAMPAGNE', 'ETUDIANT'));
alter table public.critere_preference add constraint ck_critere_type_valeur check (type_valeur in ('REFERENTIEL', 'TEXTE', 'NOMBRE', 'ZONE'));
alter table public.critere_preference add constraint ck_critere_mode check (mode_comparaison in ('EGAL', 'HIERARCHIE', 'ZONE', 'INTERVALLE', 'TEXTE_NORMALISE'));
alter table public.critere_preference add constraint ck_critere_referentiel check (
  (type_valeur = 'REFERENTIEL' and referentiel in ('type_stage', 'domaine_sujet', 'secteur_activite', 'niveau_formation', 'formation'))
  or (type_valeur <> 'REFERENTIEL' and referentiel is null));
alter table public.preference_tuteur add constraint ck_pref_tuteur_type check (type_preference in ('S', 'I', 'N'));
alter table public.preference_tuteur add constraint ck_pref_tuteur_rang check (rang_preference is null or (type_preference in ('S', 'I') and rang_preference between 1 and 3));
alter table public.preference_tuteur add constraint ck_pref_tuteur_valeur check (num_nonnulls(valeur_ref, valeur_texte, valeur_min, valeur_max) >= 1);
alter table public.preference_tuteur add constraint ck_pref_tuteur_zone check (niveau_zone is null or niveau_zone in ('PAYS', 'DEPARTEMENT', 'CODE_POSTAL'));
create unique index ux_pref_tuteur_valeur on public.preference_tuteur (id_jeu_preferences, id_critere,
  coalesce(valeur_ref, -1), coalesce(lower(valeur_texte), ''), coalesce(niveau_zone, ''), coalesce(valeur_min, -1), coalesce(valeur_max, -1));
create unique index ux_pref_tuteur_rang on public.preference_tuteur (id_jeu_preferences, id_critere, rang_preference) where rang_preference is not null;
create unique index ux_regle_campagne_critere on public.regle_affectation (id_campagne, id_critere) where id_critere is not null;

create index ix_campagne_responsable_statut on public.campagne_stage (id_responsable, statut);
create index ix_sujet_campagne_statut on public.sujet_stage (id_campagne, statut);
create index ix_affectation_enseignant_courante on public.affectation (id_enseignant) where est_courante;
create index ix_journal_entite on public.journal_audit (nom_entite, id_entite, date_action);
create index ix_notification_non_lue on public.notification (id_destinataire) where date_lecture is null;
