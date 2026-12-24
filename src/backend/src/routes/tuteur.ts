import { Router } from 'express';
import { z } from 'zod';
import { prisma, enTantQue } from '../lib/prisma';
import { HttpError, asyncHandler, jsonSafe } from '../lib/http';
import { notifier } from '../lib/notifications';
import { ficheEntreprise } from '../lib/entreprise';
import { normaliser } from '../lib/affectation';
import { niveauxDeCampagne, synchroniserRegles } from '../lib/campagnes';

/**
 * Espace tuteur (spécifications § 4.2 et § 3.2.3.1 à 3.2.3.3) : positionnement sur les campagnes,
 * sujets affectés, contestations. Il n'y a pas de préférences par défaut : chaque positionnement part d'un formulaire vide.
 */
export const tuteurRouter = Router();

const idParam = z.coerce.number().int().positive();
const moi = (req: { utilisateur?: { id: string } }) => req.utilisateur!.id;

/** Campagnes visibles des tuteurs (soumission ouverte ou au-delà) avec l'état de mon positionnement. */
tuteurRouter.get('/campagnes', asyncHandler(async (req, res) => {
  res.json(await prisma.$queryRaw`
    select c.id_campagne as "idCampagne", c.titre, c.statut, c.motif_annulation as "motifAnnulation", c.statut_avant_annulation as "statutAvantAnnulation", c.date_annulation as "dateAnnulation", public.libelle_niveaux_campagne(c.id_campagne) as niveau, p.libelle as periode, c.id_periode_academique as "idPeriodeAcademique", p.date_debut as "periodeDebut", p.date_fin as "periodeFin",
           c.date_ouverture_soumission as "dateOuvertureSoumission", c.date_cloture_soumission as "dateClotureSoumission",
           u.prenom || ' ' || u.nom as responsable,
           j.id_jeu_preferences as "idJeu", j.nombre_max_sujets as capacite,
           case when j.id_jeu_preferences is null then 'NON_POSITIONNE' when j.date_retrait is not null then 'RETIRE' when j.date_figeage is not null then 'FIGE'
                when j.date_validation is not null then 'VALIDE' else 'BROUILLON' end as etat,
           (select count(*)::int from public.affectation a join public.sujet_stage s using (id_sujet)
              where s.id_campagne = c.id_campagne and a.est_courante and a.id_enseignant = ${moi(req)}::uuid) as "nbSujetsAffectes"
    from public.campagne_stage c
    join public.periode_academique p on p.id_periode_academique = c.id_periode_academique
    join public.utilisateur u on u.id_utilisateur = c.id_responsable
    left join public.jeu_preferences_tuteur j on j.id_campagne = c.id_campagne and j.id_enseignant = ${moi(req)}::uuid
    where c.statut >= 1
    order by (c.statut >= 6), c.date_cloture_soumission desc`);
}));

async function campagneVisible(idCampagne: number) {
  const c = await prisma.campagneStage.findUnique({ where: { idCampagne } });
  if (!c || c.statut < 1) throw new HttpError(404, 'Campagne introuvable.');
  return c;
}

function exigerCampagneActive(statut: number): void {
  if (statut === 7) throw new HttpError(409, 'Cette campagne a été annulée : le positionnement n’est plus possible.');
}

/**
 * Critères portés par la campagne (niveau, formation, période) : la valeur est identique pour tous les sujets,
 * seules les valeurs de la campagne sont proposées ; les autres sont présentées grisées.
 */
async function valeursDeLaCampagne(c: { idCampagne: number; idPeriodeAcademique: number }, source: string, referentiel: string | null): Promise<number[] | null> {
  if (source !== 'CAMPAGNE') return null;
  if (referentiel === 'periode_academique') return [c.idPeriodeAcademique];
  if (referentiel === 'niveau_formation' || referentiel === 'formation') {
    const n = await niveauxDeCampagne(c.idCampagne);
    return [...new Set(n.map((x) => (referentiel === 'formation' ? x.idFormation : x.idNiveauFormation)))];
  }
  return null;
}

async function monJeu(idCampagne: number, idEnseignant: string) {
  return prisma.jeuPreferencesTuteur.findUnique({ where: { idEnseignant_idCampagne: { idEnseignant, idCampagne } } });
}

/** Le positionnement est modifiable tant que l'affectation n'est pas lancée et qu'il n'est pas figé. */
async function jeuModifiable(idCampagne: number, idEnseignant: string) {
  const c = await campagneVisible(idCampagne);
  exigerCampagneActive(c.statut);
  if (c.statut >= 3) throw new HttpError(409, 'L’affectation est lancée : le positionnement est figé.');
  const j = await monJeu(idCampagne, idEnseignant);
  if (!j) throw new HttpError(404, 'Vous n’êtes pas encore positionné sur cette campagne.');
  if (j.dateRetrait) throw new HttpError(409, `Le responsable de stage vous a retiré de cette campagne (${j.motifRetrait ?? 'absence'}).`);
  if (j.dateFigeage) throw new HttpError(409, 'Votre positionnement est figé.');
  return { c, j };
}

const capaciteSchema = z.object({
  nombreMaxSujets: z.number().int().min(1).max(50),
  dateDebutDisponibilite: z.coerce.date().nullable().optional(),
  dateFinDisponibilite: z.coerce.date().nullable().optional(),
});

/** « Me positionner sur cette campagne » : crée un positionnement vide (brouillon). */
tuteurRouter.post('/campagnes/:id/positionnement', asyncHandler(async (req, res) => {
  const c = await campagneVisible(idParam.parse(req.params.id));
  exigerCampagneActive(c.statut);
  if (c.statut >= 3) throw new HttpError(409, 'L’affectation est lancée : il n’est plus possible de se positionner.');
  const d = capaciteSchema.parse(req.body);
  if (await monJeu(c.idCampagne, moi(req))) throw new HttpError(409, 'Vous êtes déjà positionné sur cette campagne.');
  if (!(await prisma.enseignant.findUnique({ where: { idEnseignant: moi(req) } }))) {
    throw new HttpError(403, 'Votre compte n’a pas de profil enseignant : contactez l’administrateur.');
  }
  const j = await enTantQue(moi(req), (tx) => tx.jeuPreferencesTuteur.create({
    data: { idCampagne: c.idCampagne, idEnseignant: moi(req), ...d },
  }));
  res.status(201).json(j);
}));

tuteurRouter.get('/campagnes/:id/positionnement', asyncHandler(async (req, res) => {
  const c = await campagneVisible(idParam.parse(req.params.id));
  if (c.statut <= 1) await synchroniserRegles(c.idCampagne);
  const j = await monJeu(c.idCampagne, moi(req));
  const criteres = await prisma.$queryRaw<Record<string, unknown>[]>`
    select cp.id_critere as "idCritere", cp.code, cp.libelle, cp.source, cp.type_valeur as "typeValeur", cp.referentiel,
           cp.mode_comparaison as "modeComparaison", cp.autorise_inclusion as "autoriseInclusion",
           cp.autorise_exclusion as "autoriseExclusion", cp.autorise_rang as "autoriseRang",
           cp.nombre_max_choix as "nombreMaxChoix", r.poids::float as poids
    from public.regle_affectation r join public.critere_preference cp using (id_critere)
    where r.id_campagne = ${c.idCampagne} and r.est_actif and cp.est_actif
    order by r.poids desc, cp.libelle`;
  const prefs = j ? await prisma.preferenceTuteur.findMany({ where: { idJeuPreferences: j.idJeuPreferences }, orderBy: { idPreference: 'asc' } }) : [];
  const valeurs = await Promise.all(criteres.map((cr) => prisma.$queryRaw<Record<string, unknown>[]>`
    select valeur_ref as "valeurRef", valeur_texte as "valeurTexte", niveau_zone as "niveauZone", libelle, nb_sujets::int as "nbSujets"
    from public.valeurs_critere(${cr['idCritere'] as number}::int)`));
  const campagneValeurs = await Promise.all(criteres.map((cr) => valeursDeLaCampagne(c, cr['source'] as string, (cr['referentiel'] as string | null) ?? null)));
  res.json(jsonSafe({
    campagne: { idCampagne: c.idCampagne, titre: c.titre, statut: c.statut },
    jeu: j,
    modifiable: !!j && !j.dateFigeage && c.statut < 3,
    criteres: criteres.map((cr, i) => ({
      ...cr,
      indifferent: !!j && j.criteresIndifferents.includes(cr['idCritere'] as number),
      preferences: prefs.filter((p) => p.idCritere === cr['idCritere']).map((p) => ({
        type: p.typePreference,
        rang: p.rangPreference,
        valeurRef: p.valeurRef,
        valeurTexte: p.valeurTexte,
        niveauZone: p.niveauZone,
        valeurMin: p.valeurMin === null ? null : Number(p.valeurMin),
        valeurMax: p.valeurMax === null ? null : Number(p.valeurMax),
      })),
      valeursProposees: valeurs[i],
      valeursCampagne: campagneValeurs[i],
    })),
  }));
}));

/** Capacité et disponibilité : toute modification repasse le positionnement en brouillon. */
tuteurRouter.put('/campagnes/:id/positionnement', asyncHandler(async (req, res) => {
  const { j } = await jeuModifiable(idParam.parse(req.params.id), moi(req));
  const d = capaciteSchema.parse(req.body);
  res.json(await enTantQue(moi(req), (tx) => tx.jeuPreferencesTuteur.update({
    where: { idJeuPreferences: j.idJeuPreferences },
    data: { ...d, dateValidation: null },
  })));
}));

const valeurSchema = z.object({
  type: z.enum(['S', 'I', 'N']),
  rang: z.number().int().min(1).max(3).nullable().optional(),
  valeurRef: z.number().int().nullable().optional(),
  valeurTexte: z.string().trim().max(200).nullable().optional(),
  niveauZone: z.enum(['PAYS', 'DEPARTEMENT', 'CODE_POSTAL']).nullable().optional(),
  valeurMin: z.number().nullable().optional(),
  valeurMax: z.number().nullable().optional(),
});

/** Remplace les choix du tuteur pour un critère (ou le déclare indifférent). */
tuteurRouter.put('/campagnes/:id/positionnement/criteres/:idCritere', asyncHandler(async (req, res) => {
  const { c, j } = await jeuModifiable(idParam.parse(req.params.id), moi(req));
  const idCritere = idParam.parse(req.params.idCritere);
  const d = z.object({ indifferent: z.boolean(), valeurs: z.array(valeurSchema).max(50) }).parse(req.body);
  const critere = await prisma.criterePreference.findUnique({ where: { idCritere } });
  if (!critere?.estActif) throw new HttpError(404, 'Critère inconnu ou inactif.');
  if (d.indifferent && d.valeurs.length) throw new HttpError(400, 'Choisissez des valeurs ou déclarez-vous indifférent, pas les deux.');
  const permises = await valeursDeLaCampagne(c, critere.source, critere.referentiel);
  if (permises && d.valeurs.some((v) => v.valeurRef == null || !permises.includes(v.valeurRef))) {
    throw new HttpError(400, `« ${critere.libelle} » : seules les valeurs de la campagne peuvent être choisies.`);
  }
  if (d.valeurs.some((v) => v.type === 'I') && d.valeurs.length > 1) {
    throw new HttpError(400, `« ${critere.libelle} » : une seule valeur « Uniquement » par critère, sans autre choix sur ce critère.`);
  }
  const rangs = d.valeurs.map((v) => v.rang).filter(Boolean);
  if (new Set(rangs).size !== rangs.length) throw new HttpError(400, 'Chaque rang ne peut être utilisé qu’une fois par critère.');

  await enTantQue(moi(req), async (tx) => {
    await tx.preferenceTuteur.deleteMany({ where: { idJeuPreferences: j.idJeuPreferences, idCritere } });
    for (const v of d.valeurs) {
      // Les valeurs de texte sont comparées normalisées (sans accents, majuscules ni ponctuation)
      const texte = critere.typeValeur === 'TEXTE' ? normaliser(v.valeurTexte) : v.valeurTexte ?? null;
      await tx.preferenceTuteur.create({
        data: {
          idJeuPreferences: j.idJeuPreferences,
          idCritere,
          typePreference: v.type,
          rangPreference: v.type === 'S' ? v.rang ?? null : null,
          valeurRef: v.valeurRef ?? null,
          valeurTexte: texte,
          niveauZone: v.niveauZone ?? null,
          valeurMin: v.valeurMin ?? null,
          valeurMax: v.valeurMax ?? null,
        },
      });
    }
    const indiff = new Set(j.criteresIndifferents.filter((x) => x !== idCritere));
    if (d.indifferent) indiff.add(idCritere);
    await tx.jeuPreferencesTuteur.update({
      where: { idJeuPreferences: j.idJeuPreferences },
      data: { criteresIndifferents: [...indiff], dateValidation: null },
    });
  });
  res.json({ enregistre: true });
}));

/** Validation : capacité renseignée et chaque critère actif traité (valeurs ou indifférence explicite). */
tuteurRouter.post('/campagnes/:id/positionnement/valider', asyncHandler(async (req, res) => {
  const { c, j } = await jeuModifiable(idParam.parse(req.params.id), moi(req));
  const nonTraites = await prisma.$queryRaw<{ libelle: string }[]>`
    select cp.libelle from public.regle_affectation r join public.critere_preference cp using (id_critere)
    where r.id_campagne = ${c.idCampagne} and r.est_actif and cp.est_actif
      and not exists (select 1 from public.preference_tuteur p where p.id_jeu_preferences = ${j.idJeuPreferences} and p.id_critere = cp.id_critere)
      and not (cp.id_critere = any (${j.criteresIndifferents}::int[]))`;
  if (nonTraites.length) {
    throw new HttpError(422, `Critères à traiter : ${nonTraites.map((x) => x.libelle).join(', ')}.`);
  }
  res.json(await enTantQue(moi(req), (tx) => tx.jeuPreferencesTuteur.update({
    where: { idJeuPreferences: j.idJeuPreferences },
    data: { dateValidation: new Date() },
  })));
}));

// ---------------------------------------------------------------- Sujets affectés et contestations
tuteurRouter.get('/campagnes/:id/sujets-affectes', asyncHandler(async (req, res) => {
  const c = await campagneVisible(idParam.parse(req.params.id));
  // Dates de la phase de validation des tuteurs (prévues tant que la phase n'est pas ouverte), pour le rappel à l'écran
  const campagne = {
    titre: c.titre, statut: c.statut,
    dateOuvertureValidationTuteurs: c.dateOuvertureValidationTuteurs, dateClotureValidationTuteurs: c.dateClotureValidationTuteurs,
  };
  if (c.statut < 3) {
    res.json({ campagne, mesSujets: [], toutes: [], libres: [] });
    return;
  }
  const [mesSujets, toutes, libres] = await Promise.all([
    prisma.$queryRaw`
      select a.id_affectation as "idAffectation", a.statut, a.rang_preference_satisfaite as rang, a.score::float as score,
             s.id_sujet as "idSujet", s.code_sujet as "codeSujet", s.titre, s.description, s.nom_entreprise as "nomEntreprise",
             sa.libelle as secteur, t.libelle as "typeStage", d.libelle || coalesce(' › ' || sd.libelle, '') as domaine,
             s.lieu_ville || ' (' || s.lieu_code_postal || ')' as lieu, s.date_debut_stage as "dateDebutStage", s.date_fin_stage as "dateFinStage",
             s.nom_referent_entreprise as "referentEntreprise", s.email_referent_entreprise as "emailReferentEntreprise",
             (select string_agg(u.prenom || ' ' || u.nom || ' <' || u.email || '>', ', ' order by se.numero_stagiaire)
                from public.sujet_etudiant se join public.utilisateur u on u.id_utilisateur = se.id_etudiant where se.id_sujet = s.id_sujet) as stagiaires,
             (select dm.statut from public.demande_modification dm where dm.id_affectation = a.id_affectation
                order by dm.date_demande desc limit 1) as "statutDemande"
      from public.affectation a
      join public.sujet_stage s using (id_sujet)
      join public.secteur_activite sa on sa.id_secteur_activite = s.id_secteur_activite
      join public.type_stage t on t.id_type_stage = s.id_type_stage
      join public.domaine_sujet d on d.id_domaine_sujet = s.id_domaine
      left join public.domaine_sujet sd on sd.id_domaine_sujet = s.id_sous_domaine
      where s.id_campagne = ${c.idCampagne} and a.est_courante and a.id_enseignant = ${moi(req)}::uuid
      order by s.titre`,
    // Ensemble des affectations proposées (§ 4.6), sans les données personnelles des stagiaires
    prisma.$queryRaw`
      select s.id_sujet as "idSujet", s.code_sujet as "codeSujet", s.titre, s.nom_entreprise as "nomEntreprise",
             t.libelle as "typeStage", u.prenom || ' ' || u.nom as tuteur, a.id_enseignant = ${moi(req)}::uuid as "estMoi"
      from public.affectation a join public.sujet_stage s using (id_sujet)
      join public.type_stage t on t.id_type_stage = s.id_type_stage
      join public.utilisateur u on u.id_utilisateur = a.id_enseignant
      where s.id_campagne = ${c.idCampagne} and a.est_courante
      order by s.titre`,
    // Sujets restés sans tuteur après le calcul : le tuteur peut proposer de les encadrer pendant la validation
    prisma.$queryRaw`
      select s.id_sujet as "idSujet", s.code_sujet as "codeSujet", s.titre, s.description, s.nom_entreprise as "nomEntreprise",
             t.libelle as "typeStage", d.libelle || coalesce(' › ' || sd.libelle, '') as domaine,
             s.lieu_ville || ' (' || s.lieu_code_postal || ')' as lieu, s.date_debut_stage as "dateDebutStage", s.date_fin_stage as "dateFinStage",
             (select dm.statut from public.demande_modification dm where dm.type_demande = 3 and dm.id_sujet_demande = s.id_sujet
                and dm.id_enseignant_demandeur = ${moi(req)}::uuid order by dm.date_demande desc limit 1) as "statutProposition",
             (select count(*)::int from public.demande_modification dm where dm.type_demande = 3 and dm.id_sujet_demande = s.id_sujet
                and dm.statut = 0) as "propositions"
      from public.sujet_stage s
      join public.type_stage t on t.id_type_stage = s.id_type_stage
      join public.domaine_sujet d on d.id_domaine_sujet = s.id_domaine
      left join public.domaine_sujet sd on sd.id_domaine_sujet = s.id_sous_domaine
      where s.id_campagne = ${c.idCampagne} and s.statut in (2, 3)
        and not exists (select 1 from public.affectation a where a.id_sujet = s.id_sujet and a.est_courante)
      order by s.titre`,
  ]);
  res.json({ campagne, mesSujets, toutes, libres });
}));

/** « Contester » : retrait ou préférence pour un autre sujet, motif obligatoire (validation des tuteurs ouverte). */
tuteurRouter.post('/affectations/:id/contester', asyncHandler(async (req, res) => {
  const idAffectation = idParam.parse(req.params.id);
  const d = z.object({
    typeDemande: z.union([z.literal(1), z.literal(2)]),
    idSujetDemande: z.number().int().positive().nullable().optional(),
    motif: z.string().trim().min(5, 'Le motif est obligatoire.').max(1000),
  }).parse(req.body);
  const a = await prisma.affectation.findUnique({ where: { idAffectation } });
  if (!a || a.idEnseignant !== moi(req) || !a.estCourante) throw new HttpError(404, 'Affectation introuvable.');
  const s = await prisma.sujetStage.findUniqueOrThrow({ where: { idSujet: a.idSujet } });
  const c = await prisma.campagneStage.findUniqueOrThrow({ where: { idCampagne: s.idCampagne } });
  if (c.statut !== 4) throw new HttpError(409, 'Les contestations ne sont possibles que pendant la validation des tuteurs.');
  if (d.typeDemande === 2) {
    if (!d.idSujetDemande) throw new HttpError(400, 'Choisissez le sujet souhaité.');
    const cible = await prisma.sujetStage.findUnique({ where: { idSujet: d.idSujetDemande } });
    if (!cible || cible.idCampagne !== c.idCampagne || cible.idSujet === s.idSujet) throw new HttpError(400, 'Sujet demandé invalide.');
  }
  if (await prisma.demandeModification.findFirst({ where: { idAffectation, statut: 0 } })) {
    throw new HttpError(409, 'Une demande est déjà en attente pour ce sujet.');
  }
  await enTantQue(moi(req), async (tx) => {
    await tx.demandeModification.create({
      data: {
        idAffectation,
        idEnseignantDemandeur: moi(req),
        typeDemande: d.typeDemande,
        idSujetDemande: d.typeDemande === 2 ? d.idSujetDemande! : null,
        motif: d.motif,
      },
    });
    await tx.affectation.update({ where: { idAffectation }, data: { statut: 1 } });
    await notifier(tx, [c.idResponsable], 'DEMANDE_MODIFICATION', 'Nouvelle demande de modification',
      `Un tuteur conteste l’affectation du sujet « ${s.titre} ».`, c.idCampagne);
  });
  res.status(201).json({ message: 'Demande envoyée au responsable de stage.' });
}));

/**
 * « Proposer d'encadrer » un sujet resté sans tuteur après le calcul (type 3, motif obligatoire), pendant la validation
 * des tuteurs. Le responsable de stage arbitre si plusieurs tuteurs se proposent ; la capacité est contrôlée à l'acceptation.
 */
tuteurRouter.post('/sujets/:id/proposer', asyncHandler(async (req, res) => {
  const idSujet = idParam.parse(req.params.id);
  const { motif } = z.object({ motif: z.string().trim().min(5, 'Le motif est obligatoire.').max(1000) }).parse(req.body);
  const s = await prisma.sujetStage.findUnique({ where: { idSujet } });
  if (!s) throw new HttpError(404, 'Sujet introuvable.');
  const c = await prisma.campagneStage.findUniqueOrThrow({ where: { idCampagne: s.idCampagne } });
  if (c.statut !== 4) throw new HttpError(409, 'Les propositions ne sont possibles que pendant la validation des tuteurs.');
  if (![2, 3].includes(s.statut) || await prisma.affectation.findFirst({ where: { idSujet, estCourante: true } })) {
    throw new HttpError(409, 'Ce sujet a déjà un tuteur.');
  }
  if (!await prisma.enseignant.findUnique({ where: { idEnseignant: moi(req) } })) throw new HttpError(403, 'Réservé aux enseignants.');
  if ((await monJeu(c.idCampagne, moi(req)))?.dateRetrait) throw new HttpError(409, 'Le responsable de stage vous a retiré de cette campagne.');
  if (await prisma.demandeModification.findFirst({ where: { typeDemande: 3, idSujetDemande: idSujet, idEnseignantDemandeur: moi(req), statut: 0 } })) {
    throw new HttpError(409, 'Vous avez déjà proposé d’encadrer ce sujet.');
  }
  await enTantQue(moi(req), async (tx) => {
    await tx.demandeModification.create({
      data: { idAffectation: null, idEnseignantDemandeur: moi(req), typeDemande: 3, idSujetDemande: idSujet, motif },
    });
    await notifier(tx, [c.idResponsable], 'DEMANDE_MODIFICATION', 'Proposition d’encadrement',
      `Un tuteur propose d’encadrer le sujet sans tuteur « ${s.titre} ».`, c.idCampagne);
  });
  res.status(201).json({ message: 'Proposition envoyée au responsable de stage.' });
}));

/** GET /api/tuteur/sujets/:id/entreprise : coordonnées de l'entreprise, réservées au tuteur courant du sujet. */
tuteurRouter.get('/sujets/:id/entreprise', asyncHandler(async (req, res) => {
  const idSujet = idParam.parse(req.params.id);
  if (!await prisma.affectation.findFirst({ where: { idSujet, estCourante: true, idEnseignant: moi(req) } })) {
    throw new HttpError(403, 'Ces informations sont réservées au tuteur du sujet.');
  }
  res.json(jsonSafe(await ficheEntreprise(idSujet)));
}));

tuteurRouter.get('/demandes', asyncHandler(async (req, res) => {
  res.json(await prisma.$queryRaw`
    select dm.id_demande_modification as "idDemande", dm.type_demande as "typeDemande", dm.motif, dm.statut,
           dm.date_demande as "dateDemande", dm.date_traitement as "dateTraitement", dm.commentaire_traitement as commentaire,
           s.titre, s.code_sujet as "codeSujet", sd.titre as "titreSujetDemande", c.titre as campagne, c.id_campagne as "idCampagne"
    from public.demande_modification dm
    left join public.affectation a using (id_affectation)
    join public.sujet_stage s on s.id_sujet = coalesce(a.id_sujet, dm.id_sujet_demande)
    join public.campagne_stage c on c.id_campagne = s.id_campagne
    left join public.sujet_stage sd on sd.id_sujet = dm.id_sujet_demande
    where dm.id_enseignant_demandeur = ${moi(req)}::uuid
    order by dm.date_demande desc`);
}));
