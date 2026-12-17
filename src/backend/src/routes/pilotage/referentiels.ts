import { Router } from 'express';
import { z } from 'zod';
import { prisma, enTantQue } from '../../lib/prisma';
import { HttpError, asyncHandler } from '../../lib/http';
import { notifier } from '../../lib/notifications';

/**
 * Référentiels et catalogue des critères de préférence (spécifications § 3.2.2.9 et § 3.2.2.10).
 * Une valeur utilisée n'est jamais supprimée : elle est désactivée et n'est plus proposée.
 */
export const referentielsRouter = Router();

const id = z.coerce.number().int().positive();
const libelle = z.string().trim().min(1).max(200);

// ---------- Secteurs d'activité ----------
referentielsRouter.get('/secteurs', asyncHandler(async (_req, res) => {
  res.json(await prisma.$queryRaw`
    select r.id_secteur_activite as id, r.libelle, r.est_actif as "estActif",
           (select count(*)::int from public.sujet_stage s where s.id_secteur_activite = r.id_secteur_activite) as "nbSujets"
    from public.secteur_activite r order by r.libelle`);
}));
referentielsRouter.post('/secteurs', asyncHandler(async (req, res) => {
  const d = z.object({ libelle }).parse(req.body);
  const existe = await prisma.secteurActivite.findFirst({ where: { libelle: { equals: d.libelle, mode: 'insensitive' } } });
  if (existe) throw new HttpError(409, 'Ce secteur existe déjà.');
  res.status(201).json(await enTantQue(req.utilisateur!.id, (tx) => tx.secteurActivite.create({ data: { libelle: d.libelle } })));
}));
referentielsRouter.patch('/secteurs/:id', asyncHandler(async (req, res) => {
  const d = z.object({ libelle: libelle.optional(), estActif: z.boolean().optional() }).parse(req.body);
  res.json(await enTantQue(req.utilisateur!.id, (tx) => tx.secteurActivite.update({ where: { idSecteurActivite: id.parse(req.params.id) }, data: d })));
}));

// ---------- Types de stage ----------
referentielsRouter.get('/types-stage', asyncHandler(async (_req, res) => {
  res.json(await prisma.$queryRaw`
    select r.id_type_stage as id, r.code, r.libelle, r.est_actif as "estActif",
           (select count(*)::int from public.sujet_stage s where s.id_type_stage = r.id_type_stage) as "nbSujets"
    from public.type_stage r order by r.libelle`);
}));
referentielsRouter.post('/types-stage', asyncHandler(async (req, res) => {
  const d = z.object({ code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_]{2,30}$/), libelle: libelle.max(100) }).parse(req.body);
  res.status(201).json(await enTantQue(req.utilisateur!.id, (tx) => tx.typeStage.create({ data: d })));
}));
referentielsRouter.patch('/types-stage/:id', asyncHandler(async (req, res) => {
  const d = z.object({ libelle: libelle.max(100).optional(), estActif: z.boolean().optional() }).parse(req.body);
  res.json(await enTantQue(req.utilisateur!.id, (tx) => tx.typeStage.update({ where: { idTypeStage: id.parse(req.params.id) }, data: d })));
}));

// ---------- Domaines et sous-domaines (deux niveaux) ----------
referentielsRouter.get('/domaines', asyncHandler(async (_req, res) => {
  res.json(await prisma.$queryRaw`
    select r.id_domaine_sujet as id, r.id_domaine_parent as "idParent", r.code, r.libelle, r.est_actif as "estActif",
           (select count(*)::int from public.sujet_stage s
             where s.id_domaine = r.id_domaine_sujet or s.id_sous_domaine = r.id_domaine_sujet) as "nbSujets"
    from public.domaine_sujet r
    order by coalesce((select p.libelle from public.domaine_sujet p where p.id_domaine_sujet = r.id_domaine_parent), r.libelle),
             r.id_domaine_parent nulls first, r.libelle`);
}));
referentielsRouter.post('/domaines', asyncHandler(async (req, res) => {
  const d = z.object({
    code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_]{2,30}$/),
    libelle: libelle.max(150),
    idParent: z.number().int().positive().nullable().optional(),
  }).parse(req.body);
  res.status(201).json(await enTantQue(req.utilisateur!.id, (tx) =>
    tx.domaineSujet.create({ data: { code: d.code, libelle: d.libelle, idDomaineParent: d.idParent ?? null } })));
}));
referentielsRouter.patch('/domaines/:id', asyncHandler(async (req, res) => {
  const d = z.object({ libelle: libelle.max(150).optional(), estActif: z.boolean().optional() }).parse(req.body);
  res.json(await enTantQue(req.utilisateur!.id, (tx) => tx.domaineSujet.update({ where: { idDomaineSujet: id.parse(req.params.id) }, data: d })));
}));

// ---------- Périodes académiques ----------
referentielsRouter.get('/periodes', asyncHandler(async (_req, res) => {
  res.json(await prisma.$queryRaw`
    select r.id_periode_academique as id, r.code, r.libelle, r.date_debut as "dateDebut", r.date_fin as "dateFin",
           (select count(*)::int from public.campagne_stage c where c.id_periode_academique = r.id_periode_academique) as "nbCampagnes"
    from public.periode_academique r order by r.date_debut desc nulls last, r.libelle`);
}));
const periodeSchema = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_/-]{2,30}$/),
  libelle: libelle.max(100),
  dateDebut: z.coerce.date().nullable().optional(),
  dateFin: z.coerce.date().nullable().optional(),
});
referentielsRouter.post('/periodes', asyncHandler(async (req, res) => {
  const d = periodeSchema.parse(req.body);
  res.status(201).json(await enTantQue(req.utilisateur!.id, (tx) => tx.periodeAcademique.create({ data: d })));
}));
referentielsRouter.patch('/periodes/:id', asyncHandler(async (req, res) => {
  const d = periodeSchema.partial().parse(req.body);
  res.json(await enTantQue(req.utilisateur!.id, (tx) => tx.periodeAcademique.update({ where: { idPeriodeAcademique: id.parse(req.params.id) }, data: d })));
}));

// ---------- Critères de préférence ----------

/** Champs éligibles : liste fermée maintenue par l'équipe technique (§ 4.2.3.3). */
export const CHAMPS_ELIGIBLES = [
  { champ: 'TYPE_STAGE', source: 'SUJET', libelle: 'Sujet · type de stage', typeValeur: 'REFERENTIEL', referentiel: 'type_stage', modes: ['EGAL'] },
  { champ: 'DOMAINE', source: 'SUJET', libelle: 'Sujet · domaine / sous-domaine', typeValeur: 'REFERENTIEL', referentiel: 'domaine_sujet', modes: ['HIERARCHIE', 'EGAL'] },
  { champ: 'SECTEUR', source: 'SUJET', libelle: "Sujet · secteur d'activité de l'entreprise", typeValeur: 'REFERENTIEL', referentiel: 'secteur_activite', modes: ['EGAL'] },
  { champ: 'LIEU', source: 'SUJET', libelle: 'Sujet · lieu du stage (pays, département, code postal)', typeValeur: 'ZONE', referentiel: null, modes: ['ZONE'] },
  { champ: 'DUREE', source: 'SUJET', libelle: 'Sujet · durée du stage en mois (calculée)', typeValeur: 'NOMBRE', referentiel: null, modes: ['INTERVALLE'] },
  { champ: 'NOMBRE_STAGIAIRES', source: 'SUJET', libelle: 'Sujet · nombre de stagiaires (1 ou 2)', typeValeur: 'NOMBRE', referentiel: null, modes: ['INTERVALLE', 'EGAL'] },
  { champ: 'ENTREPRISE', source: 'SUJET', libelle: "Sujet · nom de l'entreprise (normalisé)", typeValeur: 'TEXTE', referentiel: null, modes: ['TEXTE_NORMALISE'] },
  { champ: 'VILLE_ENTREPRISE', source: 'SUJET', libelle: "Sujet · ville de l'entreprise (normalisée)", typeValeur: 'TEXTE', referentiel: null, modes: ['TEXTE_NORMALISE'] },
  { champ: 'PERIODE', source: 'CAMPAGNE', libelle: 'Campagne · période académique', typeValeur: 'REFERENTIEL', referentiel: 'periode_academique', modes: ['EGAL'] },
  { champ: 'NIVEAU', source: 'CAMPAGNE', libelle: 'Campagne · niveau de formation', typeValeur: 'REFERENTIEL', referentiel: 'niveau_formation', modes: ['EGAL'] },
  { champ: 'FORMATION', source: 'CAMPAGNE', libelle: 'Campagne · formation (spécialité)', typeValeur: 'REFERENTIEL', referentiel: 'formation', modes: ['EGAL'] },
  { champ: 'DERNIER_NIVEAU', source: 'ETUDIANT', libelle: 'Étudiant · dernier niveau de formation connu', typeValeur: 'REFERENTIEL', referentiel: 'niveau_formation', modes: ['EGAL'] },
] as const;

referentielsRouter.get('/criteres/champs', (_req, res) => {
  res.json(CHAMPS_ELIGIBLES);
});

referentielsRouter.get('/criteres', asyncHandler(async (_req, res) => {
  const lignes = await prisma.$queryRaw<Record<string, unknown>[]>`
    select c.id_critere as id, c.code, c.libelle, c.source, c.champ, c.type_valeur as "typeValeur", c.referentiel,
           c.mode_comparaison as "modeComparaison", c.autorise_inclusion as "autoriseInclusion",
           c.autorise_exclusion as "autoriseExclusion", c.autorise_rang as "autoriseRang",
           c.nombre_max_choix as "nombreMaxChoix", c.poids_par_defaut::float as "poidsParDefaut", c.est_actif as "estActif",
           (select count(*)::int from public.preference_tuteur p where p.id_critere = c.id_critere) as "nbPreferences"
    from public.critere_preference c order by c.est_actif desc, c.poids_par_defaut desc, c.libelle`;
  res.json(lignes);
}));

/** Valeurs de préférence proposées au tuteur (aperçu), avec le nombre de sujets correspondants. */
referentielsRouter.get('/criteres/:id/valeurs', asyncHandler(async (req, res) => {
  res.json(await prisma.$queryRaw`
    select valeur_ref as "valeurRef", valeur_texte as "valeurTexte", niveau_zone as "niveauZone", libelle, nb_sujets::int as "nbSujets"
    from public.valeurs_critere(${id.parse(req.params.id)}::int)`);
}));

const critereSchema = z.object({
  libelle: z.string().trim().min(1).max(150),
  champ: z.enum(CHAMPS_ELIGIBLES.map((c) => c.champ) as [string, ...string[]]),
  modeComparaison: z.enum(['EGAL', 'HIERARCHIE', 'ZONE', 'INTERVALLE', 'TEXTE_NORMALISE']),
  autoriseInclusion: z.boolean(),
  autoriseExclusion: z.boolean(),
  autoriseRang: z.boolean(),
  nombreMaxChoix: z.number().int().positive().max(50).nullable(),
  poidsParDefaut: z.number().min(0).max(100),
  estActif: z.boolean(),
});

function deduire(champ: string, mode: string) {
  const def = CHAMPS_ELIGIBLES.find((c) => c.champ === champ)!;
  if (!(def.modes as readonly string[]).includes(mode)) throw new HttpError(400, 'Mode de comparaison incompatible avec ce champ.');
  return { source: def.source, typeValeur: def.typeValeur, referentiel: def.referentiel };
}

/** Ajoute un critère activé aux règles des campagnes non encore lancées et prévient les tuteurs déjà validés (§ 4.2.3.3). */
async function propagerActivation(idUtilisateur: string, idCritere: number, poids: number, libelleCritere: string, code: string) {
  await enTantQue(idUtilisateur, async (tx) => {
    const campagnes = await tx.campagneStage.findMany({ where: { statut: { in: [0, 1] } }, select: { idCampagne: true } });
    for (const c of campagnes) {
      const existe = await tx.regleAffectation.findFirst({ where: { idCampagne: c.idCampagne, idCritere } });
      if (!existe) {
        await tx.regleAffectation.create({ data: { idCampagne: c.idCampagne, idCritere, codeRegle: code, poids } });
      }
      const jeux = await tx.jeuPreferencesTuteur.findMany({ where: { idCampagne: c.idCampagne, dateValidation: { not: null } } });
      await notifier(tx, jeux.map((j) => j.idEnseignant), 'NOUVEAU_CRITERE', 'Nouveau critère de préférence',
        `Le critère « ${libelleCritere} » a été ajouté. Il est considéré comme indifférent ; vous pouvez le renseigner tant que la soumission est ouverte.`,
        c.idCampagne);
    }
  });
}

referentielsRouter.post('/criteres', asyncHandler(async (req, res) => {
  const d = critereSchema.parse(req.body);
  const code = z.string().trim().toUpperCase().regex(/^[A-Z][A-Z0-9_]{1,29}$/, 'Code : majuscules, chiffres et _ uniquement.')
    .parse((req.body as { code?: string }).code ?? '');
  const derive = deduire(d.champ, d.modeComparaison);
  const c = await enTantQue(req.utilisateur!.id, (tx) => tx.criterePreference.create({
    data: { code, ...d, ...derive },
  }));
  if (c.estActif) await propagerActivation(req.utilisateur!.id, c.idCritere, d.poidsParDefaut, d.libelle, c.code);
  res.status(201).json(c);
}));

referentielsRouter.patch('/criteres/:id', asyncHandler(async (req, res) => {
  const idCritere = id.parse(req.params.id);
  const avant = await prisma.criterePreference.findUnique({ where: { idCritere } });
  if (!avant) throw new HttpError(404, 'Critère introuvable.');
  const d = critereSchema.partial().parse(req.body);
  const champ = d.champ ?? avant.champ;
  const mode = d.modeComparaison ?? avant.modeComparaison;
  const nbPrefs = await prisma.preferenceTuteur.count({ where: { idCritere } });
  if (nbPrefs && (champ !== avant.champ)) throw new HttpError(409, 'Ce critère est déjà utilisé par des préférences : son champ ne peut plus changer.');
  const c = await enTantQue(req.utilisateur!.id, (tx) => tx.criterePreference.update({
    where: { idCritere },
    data: { ...d, ...deduire(champ, mode) },
  }));
  if (!avant.estActif && c.estActif) await propagerActivation(req.utilisateur!.id, idCritere, Number(c.poidsParDefaut), c.libelle, c.code);
  res.json(c);
}));

/** Un critère utilisé par des préférences ne peut pas être supprimé : il est désactivé. */
referentielsRouter.delete('/criteres/:id', asyncHandler(async (req, res) => {
  const idCritere = id.parse(req.params.id);
  const nbPrefs = await prisma.preferenceTuteur.count({ where: { idCritere } });
  await enTantQue(req.utilisateur!.id, async (tx) => {
    if (nbPrefs) {
      await tx.criterePreference.update({ where: { idCritere }, data: { estActif: false } });
    } else {
      await tx.regleAffectation.deleteMany({ where: { idCritere } });
      await tx.criterePreference.delete({ where: { idCritere } });
    }
  });
  res.json({ supprime: !nbPrefs, message: nbPrefs ? 'Critère utilisé : il a été désactivé.' : 'Critère supprimé.' });
}));
