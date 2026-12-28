-- Migration 20261223202144 : 15_v_sujet_critere_niveau_sujet
-- Extraite de supabase_migrations.schema_migrations (projet D605)

create or replace view public.v_sujet_critere with (security_invoker = true) as
 WITH valeurs AS (
         SELECT s.id_sujet,
            s.id_campagne,
            x.champ,
            x.valeur_ref,
            x.valeur_texte,
            x.valeur_num,
            x.pays,
            x.departement,
            x.code_postal,
            x.libelle
           FROM (((sujet_stage s
             JOIN campagne_stage cp ON ((cp.id_campagne = s.id_campagne)))
             JOIN niveau_formation nf ON ((nf.id_niveau_formation = COALESCE(s.id_niveau_formation, cp.id_niveau_formation))))
             CROSS JOIN LATERAL ( VALUES ('TYPE_STAGE'::text,s.id_type_stage,NULL::text,NULL::numeric,NULL::text,NULL::text,NULL::text,NULL::text), ('DOMAINE'::text,COALESCE(s.id_sous_domaine, s.id_domaine),NULL::text,NULL::numeric,NULL::text,NULL::text,NULL::text,NULL::text), ('SECTEUR'::text,s.id_secteur_activite,NULL::text,NULL::numeric,NULL::text,NULL::text,NULL::text,NULL::text), ('LIEU'::text,NULL::integer,NULL::text,NULL::numeric,(s.lieu_code_pays)::text,COALESCE(s.lieu_departement, (
                        CASE
                            WHEN (s.lieu_code_pays = 'FR'::bpchar) THEN
                            CASE
                                WHEN ((s.lieu_code_postal)::text ~~ '97%'::text) THEN "left"((s.lieu_code_postal)::text, 3)
                                ELSE "left"((s.lieu_code_postal)::text, 2)
                            END
                            ELSE NULL::text
                        END)::character varying),s.lieu_code_postal,s.lieu_ville), ('DUREE'::text,NULL::integer,NULL::text,round((((s.date_fin_stage - s.date_debut_stage))::numeric / 30.44), 1),NULL::text,NULL::text,NULL::text,NULL::text), ('NOMBRE_STAGIAIRES'::text,NULL::integer,NULL::text,(s.nombre_stagiaires)::numeric,NULL::text,NULL::text,NULL::text,NULL::text), ('ENTREPRISE'::text,NULL::integer,normaliser_nom((s.nom_entreprise)::text),NULL::numeric,NULL::text,NULL::text,NULL::text,s.nom_entreprise), ('VILLE_ENTREPRISE'::text,NULL::integer,NULLIF(normaliser_nom((s.ville_entreprise)::text), ''::text),NULL::numeric,NULL::text,NULL::text,NULL::text,s.ville_entreprise), ('PERIODE'::text,cp.id_periode_academique,NULL::text,NULL::numeric,NULL::text,NULL::text,NULL::text,NULL::text), ('NIVEAU'::text,nf.id_niveau_formation,NULL::text,NULL::numeric,NULL::text,NULL::text,NULL::text,NULL::text), ('FORMATION'::text,nf.id_formation,NULL::text,NULL::numeric,NULL::text,NULL::text,NULL::text,NULL::text)) x(champ, valeur_ref, valeur_texte, valeur_num, pays, departement, code_postal, libelle))
        UNION ALL
         SELECT s.id_sujet,
            s.id_campagne,
            'DERNIER_NIVEAU'::text,
            e.id_dernier_niveau_formation,
            NULL::text,
            NULL::numeric,
            NULL::text,
            NULL::text,
            NULL::text,
            NULL::text
           FROM ((sujet_stage s
             JOIN sujet_etudiant se ON ((se.id_sujet = s.id_sujet)))
             JOIN etudiant e ON ((e.id_etudiant = se.id_etudiant)))
          WHERE (e.id_dernier_niveau_formation IS NOT NULL)
        )
 SELECT v.id_sujet,
    v.id_campagne,
    c.id_critere,
    c.code,
    v.valeur_ref,
    v.valeur_texte,
    v.valeur_num,
    v.pays,
    v.departement,
    v.code_postal,
    v.libelle
   FROM (valeurs v
     JOIN critere_preference c ON ((((c.champ)::text = v.champ) AND c.est_actif)));
