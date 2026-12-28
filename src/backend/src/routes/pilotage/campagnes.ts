import { ficheEnseignant, ficheEtudiant, modifierEnseignant, modifierEtudiant } from '../../lib/personnes';
import { Router } from 'express';
import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { prisma, enTantQue } from '../../lib/prisma';
import { HttpError, asyncHandler, jsonSafe } from '../../lib/http';
import { notifier } from '../../lib/notifications';
import { cloturerSoumission, cloturerValidation, echeanceDepassee, frParis, jourParis, rouvrirSoumission, rouvrirValidation, synchroniserCalendrier } from '../../lib/calendrier';
import { donneesSujet, resoudreSecteur, sujetSchema } from '../../lib/sujets';
import { STATUTS_CAMPAGNE, STATUT_ANNULEE, campagneDuResponsable, etudiantsDeLaCampagne, exigerResponsableStage, exigerNonAnnulee, exigerStatut, niveauDuSujet, niveauxDeCampagne, synchroniserRegles } from '../../lib/campagnes';
import { Contexte, calculer, chargerContexte, evaluer } from '../../lib/affectation';
import { ficheEntreprise } from '../../lib/entreprise';

/**
 * Pilotage des campagnes par le responsable de stage (spécifications § 3.2.2.1 à 3.2.2.7 et § 3.2.2.11).
 * Toutes les routes vérifient que la campagne appartient au responsable connecté.
 */
export const campagnesRouter = Router();

const idParam = z.coerce.number().int().positive();
const moi = (req: { utilisateur?: { id: string } }) => req.utilisateur!.id;

// ---------------------------------------------------------------- Options
campagnesRouter.get('/options', asyncHandler(async (_req, res) => {
  const [niveaux, periodes] = await Promise.all([
    prisma.$queryRaw`
      select n.id_niveau_formation as "idNiveauFormation", n.libelle, f.libelle as formation
      from public.niveau_formation n join public.formation f using (id_formation) order by f.libelle, n.code`,
    prisma.periodeAcademique.findMany({ orderBy: [{ dateDebut: 'desc' }, { libelle: 'asc' }] }),
  ]);
  res.json({ niveaux, periodes });
}));

// ---------------------------------------------------------------- Campagnes
campagnesRouter.get('/campagnes', asyncHandler(async (req, res) => {
  res.json(await prisma.$queryRaw`
    select c.id_campagne as "idCampagne", c.titre, c.statut, c.id_niveau_formation as "idNiveauFormation",
           (select array_agg(cn.id_niveau_formation order by (cn.id_niveau_formation <> c.id_niveau_formation), cn.id_niveau_formation)
              from public.campagne_niveau cn where cn.id_campagne = c.id_campagne) as "idsNiveauxFormation",
           public.libelle_niveaux_campagne(c.id_campagne) as niveau, p.libelle as periode, c.id_periode_academique as "idPeriodeAcademique", p.date_debut as "periodeDebut", p.date_fin as "periodeFin",
           c.date_debut as "dateDebut", c.date_fin as "dateFin",
           c.date_ouverture_soumission as "dateOuvertureSoumission", c.date_cloture_soumission as "dateClotureSoumission",
           c.date_lancement_affectation as "dateLancementAffectation",
           c.date_ouverture_validation_tuteurs as "dateOuvertureValidationTuteurs",
           c.date_cloture_validation_tuteurs as "dateClotureValidationTuteurs",
           c.date_validation_finale as "dateValidationFinale",
           c.date_annulation as "dateAnnulation", c.motif_annulation as "motifAnnulation", c.statut_avant_annulation as "statutAvantAnnulation",
           (c.id_responsable <> ${moi(req)}::uuid) as "deleguee",
           ur.prenom || ' ' || ur.nom as "responsable",
           dl.id_delegation as "idDelegation", dl.droits as "droitsDelegues", dl.date_fin as "finDelegation",
           (select count(*)::int from public.sujet_stage s where s.id_campagne = c.id_campagne and s.statut >= 1) as "nbSujets",
           (select count(*)::int from public.sujet_stage s where s.id_campagne = c.id_campagne and s.statut = 0) as "nbBrouillons",
           (select count(*)::int from public.jeu_preferences_tuteur j where j.id_campagne = c.id_campagne and j.date_validation is not null) as "nbTuteursValides",
           (select count(*)::int from public.affectation a join public.sujet_stage s using (id_sujet)
              where s.id_campagne = c.id_campagne and a.est_courante) as "nbAffectes"
    from public.campagne_stage c
    join public.periode_academique p on p.id_periode_academique = c.id_periode_academique
    join public.utilisateur ur on ur.id_utilisateur = c.id_responsable
    left join lateral (
      select d.id_delegation, d.droits, d.date_fin from public.delegation d
      join public.delegation_campagne dc on dc.id_delegation = d.id_delegation and dc.id_campagne = c.id_campagne
      where d.id_delegataire = ${moi(req)}::uuid and d.statut = 'ACTIVE'
        and d.date_debut <= (now() at time zone 'Europe/Paris')::date and d.date_fin >= (now() at time zone 'Europe/Paris')::date
      order by d.date_fin desc limit 1
    ) dl on true
    where c.id_responsable = ${moi(req)}::uuid or dl.id_delegation is not null
    order by (c.id_responsable <> ${moi(req)}::uuid), c.date_creation desc`);
}));

const campagneSchema = z.object({
  titre: z.string().trim().min(3).max(200),
  idNiveauFormation: z.number().int().positive().optional(),
  /** Couples (formation, niveau) couverts par la campagne ; le premier est le niveau principal. */
  idsNiveauxFormation: z.array(z.number().int().positive()).min(1, 'Choisissez au moins un niveau de formation.').max(20).optional(),
  idPeriodeAcademique: z.number().int().positive(),
  dateDebut: z.coerce.date(),
  dateFin: z.coerce.date().nullable().optional(),
  dateOuvertureSoumission: z.coerce.date(),
  dateClotureSoumission: z.coerce.date(),
  dateOuvertureValidationTuteurs: z.coerce.date().nullable().optional(),
  dateClotureValidationTuteurs: z.coerce.date().nullable().optional(),
});

/** Cohérence du calendrier d'une campagne (dates comparées au jour près, heure de Paris). */
interface Calendrier {
  dateDebut: Date; dateFin?: Date | null; dateOuvertureSoumission: Date; dateClotureSoumission: Date;
  dateOuvertureValidationTuteurs?: Date | null; dateClotureValidationTuteurs?: Date | null;
}
/**
 * Contrôle du calendrier. Lors d'une modification, seules les règles portant sur une date modifiée sont
 * vérifiées : les dates réelles déjà enregistrées par les actions (clôture anticipée…) ne bloquent pas l'enregistrement.
 */
function controlerCalendrier(c: Calendrier, modifiees?: Set<string>): void {
  const jour = jourParis;
  const fr = frParis;
  const touche = (...k: string[]) => !modifiees || k.some((x) => modifiees.has(x));
  if (touche('dateDebut', 'dateFin') && c.dateFin && jour(c.dateFin) < jour(c.dateDebut)) throw new HttpError(400, 'La fin de la campagne ne peut pas précéder son début.');
  if (touche('dateOuvertureSoumission', 'dateClotureSoumission') && jour(c.dateClotureSoumission) <= jour(c.dateOuvertureSoumission)) {
    throw new HttpError(400, 'La clôture de la soumission doit être postérieure à son ouverture.');
  }
  if (touche('dateOuvertureValidationTuteurs', 'dateClotureSoumission') && c.dateOuvertureValidationTuteurs && jour(c.dateOuvertureValidationTuteurs) < jour(c.dateClotureSoumission)) {
    throw new HttpError(400, `L'ouverture de la validation des tuteurs ne peut pas être avant la clôture de la soumission (${fr(c.dateClotureSoumission)}).`);
  }
  if (c.dateClotureValidationTuteurs) {
    if (touche('dateOuvertureValidationTuteurs', 'dateClotureValidationTuteurs') && c.dateOuvertureValidationTuteurs && jour(c.dateClotureValidationTuteurs) <= jour(c.dateOuvertureValidationTuteurs)) {
      throw new HttpError(400, `La clôture de la validation des tuteurs doit être postérieure à son ouverture (${fr(c.dateOuvertureValidationTuteurs)}).`);
    }
    if (touche('dateClotureValidationTuteurs', 'dateClotureSoumission') && jour(c.dateClotureValidationTuteurs) < jour(c.dateClotureSoumission)) {
      throw new HttpError(400, `La clôture de la validation des tuteurs ne peut pas être avant la clôture de la soumission (${fr(c.dateClotureSoumission)}).`);
    }
  }
}

campagnesRouter.post('/campagnes', asyncHandler(async (req, res) => {
  exigerResponsableStage(req);
  const { idsNiveauxFormation, ...d } = campagneSchema.parse(req.body);
  const niveaux = [...new Set(idsNiveauxFormation ?? (d.idNiveauFormation ? [d.idNiveauFormation] : []))];
  if (!niveaux.length) throw new HttpError(400, 'Choisissez au moins un niveau de formation.');
  controlerCalendrier(d);
  const c = await enTantQue(moi(req), async (tx) => {
    const cree = await tx.campagneStage.create({ data: { ...d, idNiveauFormation: niveaux[0], idResponsable: moi(req), statut: 0 } });
    await tx.campagneNiveau.createMany({ data: niveaux.map((n) => ({ idCampagne: cree.idCampagne, idNiveauFormation: n })), skipDuplicates: true });
    // Règles fixes (capacité, disponibilité) : toujours appliquées par l'algorithme
    await tx.regleAffectation.createMany({
      data: [
        { idCampagne: cree.idCampagne, codeRegle: 'CAPACITE', poids: 0 },
        { idCampagne: cree.idCampagne, codeRegle: 'DISPONIBILITE', poids: 0 },
      ],
    });
    return cree;
  });
  await synchroniserRegles(c.idCampagne);
  res.status(201).json(c);
}));

campagnesRouter.patch('/campagnes/:id', asyncHandler(async (req, res) => {
  const c = await campagneDuResponsable(idParam.parse(req.params.id), moi(req), 'GERER_CAMPAGNE');
  exigerNonAnnulee(c.statut);
  if (c.statut === 6) throw new HttpError(409, 'Campagne validée : elle n’est plus modifiable.');
  const { idsNiveauxFormation, ...d } = campagneSchema.partial().parse(req.body);
  let nouveauxNiveaux: number[] | null = null;
  if (idsNiveauxFormation) {
    const actuels = (await niveauxDeCampagne(c.idCampagne)).map((n) => n.idNiveauFormation);
    const demandes = [...new Set(idsNiveauxFormation)];
    const identiques = actuels.length === demandes.length && actuels[0] === demandes[0] && demandes.every((x) => actuels.includes(x));
    if (!identiques) {
      if (c.statut >= 1) throw new HttpError(409, 'La soumission est ouverte : les niveaux de formation ne sont plus modifiables.');
      nouveauxNiveaux = demandes;
      d.idNiveauFormation = demandes[0];
    }
  }
  const change = (k: keyof typeof d, actuel: Date | number | null | undefined): boolean => {
    if (!(k in d)) return false;
    const v = d[k] as Date | number | null | undefined;
    if (v instanceof Date || actuel instanceof Date) {
      return !(v instanceof Date && actuel instanceof Date && jourParis(v) === jourParis(actuel)) && !(v == null && actuel == null);
    }
    return v !== actuel;
  };
  // Les dates déjà « réalisées » (ouvertures effectives) et les dates des phases dépassées sont figées.
  // Les dates de clôture restent modifiables tant que la phase peut encore être rouverte.
  const verrous: [keyof typeof d, number, string][] = [
    ['idNiveauFormation', 1, 'La soumission est ouverte : le niveau n’est plus modifiable.'],
    ['idPeriodeAcademique', 1, 'La soumission est ouverte : la période n’est plus modifiable.'],
    ['dateOuvertureSoumission', 1, 'La soumission est ouverte : sa date d’ouverture n’est plus modifiable.'],
    ['dateClotureSoumission', 3, 'Le calcul de l’affectation est lancé : la phase de soumission ne peut plus être rouverte ni sa date de clôture modifiée.'],
    ['dateOuvertureValidationTuteurs', 4, 'La validation des tuteurs est ouverte : sa date d’ouverture n’est plus modifiable.'],
  ];
  for (const [k, statutMin, message] of verrous) {
    if (c.statut >= statutMin && change(k, c[k as keyof typeof c] as Date | number | null)) throw new HttpError(409, message);
    if (c.statut >= statutMin) delete d[k];
  }
  const modifiees = new Set(Object.keys(d).filter((k) => change(k as keyof typeof d, c[k as keyof typeof c] as Date | number | null)));
  const cal = {
    dateDebut: d.dateDebut ?? c.dateDebut,
    dateFin: 'dateFin' in d ? d.dateFin : c.dateFin,
    dateOuvertureSoumission: d.dateOuvertureSoumission ?? c.dateOuvertureSoumission,
    dateClotureSoumission: d.dateClotureSoumission ?? c.dateClotureSoumission,
    dateOuvertureValidationTuteurs: 'dateOuvertureValidationTuteurs' in d ? d.dateOuvertureValidationTuteurs : c.dateOuvertureValidationTuteurs,
    dateClotureValidationTuteurs: 'dateClotureValidationTuteurs' in d ? d.dateClotureValidationTuteurs : c.dateClotureValidationTuteurs,
  };
  controlerCalendrier(cal, modifiees);
  if (c.statut >= 4 && modifiees.has('dateClotureValidationTuteurs') && !cal.dateClotureValidationTuteurs) {
    throw new HttpError(400, 'La validation des tuteurs est ouverte : sa date de clôture est obligatoire.');
  }

  const aujourdhuiParis = jourParis(new Date());
  const prolonge = (nouvelle: Date | null | undefined, ancienne: Date | null | undefined) =>
    !!nouvelle && jourParis(nouvelle) >= aujourdhuiParis && (!ancienne || jourParis(nouvelle) > jourParis(ancienne));
  const messages: string[] = [];
  const maj = await enTantQue(moi(req), async (tx) => {
    const r = await tx.campagneStage.update({ where: { idCampagne: c.idCampagne }, data: d });
    if (nouveauxNiveaux) {
      await tx.campagneNiveau.deleteMany({ where: { idCampagne: c.idCampagne, idNiveauFormation: { notIn: nouveauxNiveaux } } });
      await tx.campagneNiveau.createMany({ data: nouveauxNiveaux.map((n) => ({ idCampagne: c.idCampagne, idNiveauFormation: n })), skipDuplicates: true });
      await tx.$executeRaw`update public.sujet_stage set id_niveau_formation = ${nouveauxNiveaux[0]} where id_campagne = ${c.idCampagne}
        and (id_niveau_formation is null or not (id_niveau_formation = any(${nouveauxNiveaux}::int[])))`;
    }
    if (c.statut === 2 && modifiees.has('dateClotureSoumission') && prolonge(cal.dateClotureSoumission, c.dateClotureSoumission)) {
      if (await rouvrirSoumission(tx, c, cal.dateClotureSoumission)) {
        messages.push(`Soumission prolongée jusqu’au ${frParis(cal.dateClotureSoumission)} : la phase « Soumission ouverte » est rouverte et les étudiants sont notifiés.`);
      }
    }
    if (c.statut === 5 && modifiees.has('dateClotureValidationTuteurs') && prolonge(cal.dateClotureValidationTuteurs, c.dateClotureValidationTuteurs)) {
      if (await rouvrirValidation(tx, c, cal.dateClotureValidationTuteurs!)) {
        messages.push(`Validation prolongée jusqu’au ${frParis(cal.dateClotureValidationTuteurs!)} : la phase « Validation des tuteurs ouverte » est rouverte et les tuteurs sont notifiés.`);
      }
    }
    return r;
  });
  // Échéance avancée dans le passé : la phase en cours se clôture immédiatement
  if (await synchroniserCalendrier(c.idCampagne)) messages.push('L’échéance est déjà passée : la phase en cours a été clôturée automatiquement.');
  const apres = await prisma.campagneStage.findUniqueOrThrow({ where: { idCampagne: c.idCampagne } });
  res.json(jsonSafe({ ...maj, statut: apres.statut, libelleStatut: STATUTS_CAMPAGNE[apres.statut], message: messages.join(' ') || null }));
}));

/**
 * DELETE /api/pilotage/campagnes/:id : suppression d'une campagne dont la soumission n'est pas encore ouverte.
 * Les positionnements déjà saisis par des tuteurs et les notifications liées sont supprimés ; le journal d'audit est conservé.
 */
campagnesRouter.delete('/campagnes/:id', asyncHandler(async (req, res) => {
  const c = await campagneDuResponsable(idParam.parse(req.params.id), moi(req), 'PROPRIETAIRE');
  if (c.statut !== 0) {
    throw new HttpError(409, c.statut === STATUT_ANNULEE
      ? 'Une campagne annulée est conservée pour l’historique : elle ne peut pas être supprimée.'
      : 'La soumission est déjà ouverte : la campagne ne peut plus être supprimée, mais elle peut être annulée.');
  }
  await enTantQue(moi(req), async (tx) => {
    const jeux = await tx.jeuPreferencesTuteur.findMany({ where: { idCampagne: c.idCampagne }, select: { idJeuPreferences: true } });
    const idsJeux = jeux.map((j) => j.idJeuPreferences);
    if (idsJeux.length) {
      await tx.preferenceTuteur.deleteMany({ where: { idJeuPreferences: { in: idsJeux } } });
      await tx.jeuPreferencesTuteur.deleteMany({ where: { idJeuPreferences: { in: idsJeux } } });
    }
    await tx.notification.deleteMany({ where: { idCampagne: c.idCampagne } });
    await tx.regleAffectation.deleteMany({ where: { idCampagne: c.idCampagne } });
    await tx.$executeRaw`update public.journal_audit set id_campagne = null where id_campagne = ${c.idCampagne}`;
    await tx.campagneStage.delete({ where: { idCampagne: c.idCampagne } });
  });
  res.json({ supprime: true });
}));

/**
 * POST /api/pilotage/campagnes/:id/annuler { motif } : annulation d'une campagne dont la soumission est ouverte
 * (statuts 1 à 5). Statut « Annulée » (7) définitif : plus de dépôt de sujet, plus de positionnement, plus de calcul.
 * Les données sont conservées ; étudiants de la formation et tuteurs positionnés sont notifiés.
 */
campagnesRouter.post('/campagnes/:id/annuler', asyncHandler(async (req, res) => {
  const c = await campagneDuResponsable(idParam.parse(req.params.id), moi(req), 'PROPRIETAIRE');
  const { motif } = z.object({ motif: z.string().trim().min(5, 'Indiquez le motif de l’annulation (5 caractères minimum).').max(500) }).parse(req.body);
  if (c.statut === 0) throw new HttpError(409, 'La soumission n’est pas encore ouverte : supprimez plutôt la campagne.');
  if (c.statut === 6) throw new HttpError(409, 'La campagne est validée : elle ne peut plus être annulée.');
  exigerNonAnnulee(c.statut);
  await enTantQue(moi(req), async (tx) => {
    await tx.campagneStage.update({
      where: { idCampagne: c.idCampagne },
      data: { statut: STATUT_ANNULEE, statutAvantAnnulation: c.statut, dateAnnulation: new Date(), motifAnnulation: motif },
    });
    const etudiants = await etudiantsDeLaCampagne(tx, c.idCampagne);
    const tuteurs = (await tx.jeuPreferencesTuteur.findMany({ where: { idCampagne: c.idCampagne }, select: { idEnseignant: true } })).map((j) => j.idEnseignant);
    await notifier(tx, [...new Set([...etudiants, ...tuteurs])], 'CAMPAGNE_ANNULEE', 'Campagne de stage annulée',
      `La campagne « ${c.titre} » a été annulée par le responsable de stage. Motif : ${motif}`, c.idCampagne);
  });
  res.json({ message: `Campagne « ${c.titre} » annulée.` });
}));


async function tuteursAffectes(tx: Prisma.TransactionClient, idCampagne: number): Promise<string[]> {
  const l = await tx.$queryRaw<{ id_enseignant: string }[]>`
    select distinct a.id_enseignant from public.affectation a join public.sujet_stage s using (id_sujet)
    where s.id_campagne = ${idCampagne} and a.est_courante`;
  return l.map((x) => x.id_enseignant);
}

/**
 * Passage à la phase suivante (cycle de vie § 4.4.3). Le lancement du calcul (2 → 3) et la validation
 * finale (5 → 6) ont leurs propres routes, car ils exigent des contrôles et des traitements dédiés.
 */
/**
 * POST /campagnes/:id/rouvrir-validation { dateClotureValidationTuteurs }
 * Prolongation : tant que la validation finale n'est pas exécutée (statut 5), le responsable rouvre la validation
 * des tuteurs jusqu'à une nouvelle date de clôture (aujourd'hui ou plus tard) ; les tuteurs affectés sont notifiés.
 */
campagnesRouter.post('/campagnes/:id/rouvrir-validation', asyncHandler(async (req, res) => {
  const c = await campagneDuResponsable(idParam.parse(req.params.id), moi(req), 'GERER_CAMPAGNE');
  exigerNonAnnulee(c.statut);
  if (c.statut === 4) throw new HttpError(409, 'La validation des tuteurs est déjà ouverte : modifiez sa date de clôture pour la prolonger.');
  if (c.statut !== 5) throw new HttpError(409, c.statut === 6
    ? 'La validation finale est exécutée : la validation des tuteurs ne peut plus être rouverte.'
    : 'La validation des tuteurs n’a pas encore été ouverte.');
  const { dateClotureValidationTuteurs: date } = z.object({ dateClotureValidationTuteurs: z.coerce.date() }).parse(req.body);
  if (jourParis(date) < jourParis(new Date())) throw new HttpError(400, 'La nouvelle date de clôture doit être aujourd’hui ou plus tard.');
  await enTantQue(moi(req), async (tx) => {
    await tx.campagneStage.update({ where: { idCampagne: c.idCampagne }, data: { dateClotureValidationTuteurs: date } });
    if (!await rouvrirValidation(tx, c, date)) throw new HttpError(409, 'La campagne a changé de phase : actualisez la page.');
  });
  res.json({ message: `Validation des tuteurs rouverte jusqu’au ${frParis(date)} inclus : les tuteurs affectés sont notifiés.` });
}));

campagnesRouter.post('/campagnes/:id/phase-suivante', asyncHandler(async (req, res) => {
  const c = await campagneDuResponsable(idParam.parse(req.params.id), moi(req), 'GERER_CAMPAGNE');
  const maintenant = new Date();
  exigerNonAnnulee(c.statut);
  if (c.statut === 2) throw new HttpError(409, 'Lancez le calcul de l’affectation pour passer à la phase suivante.');
  if (c.statut === 5) throw new HttpError(409, 'Utilisez l’écran « Validation finale » pour publier les résultats.');
  if (c.statut === 6) throw new HttpError(409, 'La campagne est déjà validée.');

  await enTantQue(moi(req), async (tx) => {
    switch (c.statut) {
      case 0: {
        if (echeanceDepassee(c.dateClotureSoumission, maintenant)) {
          throw new HttpError(409, `La clôture prévue de la soumission (${frParis(c.dateClotureSoumission)}) est passée : prolongez-la avant d’ouvrir la soumission.`);
        }
        // Ouverture anticipée : la date d'ouverture devient la date réelle
        await tx.campagneStage.update({
          where: { idCampagne: c.idCampagne },
          data: { statut: 1, ...(c.dateOuvertureSoumission > maintenant ? { dateOuvertureSoumission: maintenant } : {}) },
        });
        await notifier(tx, await etudiantsDeLaCampagne(tx, c.idCampagne), 'SOUMISSION_OUVERTE',
          'Soumission des sujets ouverte', `Vous pouvez déposer votre sujet de stage pour « ${c.titre} ».`, c.idCampagne);
        break;
      }
      case 1: {
        // Clôture manuelle : la date de clôture prévisionnelle est remplacée par la date réelle de l'action
        if (c.dateOuvertureSoumission > maintenant) {
          await tx.campagneStage.update({ where: { idCampagne: c.idCampagne }, data: { dateOuvertureSoumission: maintenant } });
        }
        await cloturerSoumission(tx, c, maintenant, false);
        break;
      }
      case 3: {
        if (echeanceDepassee(c.dateClotureValidationTuteurs, maintenant)) {
          throw new HttpError(409, `La clôture prévue de la validation (${frParis(c.dateClotureValidationTuteurs!)}) est passée : prolongez-la avant d’ouvrir la validation.`);
        }
        await tx.campagneStage.update({
          where: { idCampagne: c.idCampagne },
          data: { statut: 4, dateOuvertureValidationTuteurs: maintenant },
        });
        await notifier(tx, await tuteursAffectes(tx, c.idCampagne), 'VALIDATION_OUVERTE', 'Affectations proposées',
          `Consultez vos sujets affectés pour « ${c.titre} ». Sans contestation, la proposition fait foi.`, c.idCampagne);
        await notifierSujetsSansTuteur(tx, c.idCampagne, c.titre);
        break;
      }
      case 4: {
        await cloturerValidation(tx, c, maintenant, false);
        break;
      }
    }
  });
  const apres = await prisma.campagneStage.findUniqueOrThrow({ where: { idCampagne: c.idCampagne } });
  res.json({ statut: apres.statut, libelle: STATUTS_CAMPAGNE[apres.statut] });
}));

// ---------------------------------------------------------------- Sujets de la campagne
campagnesRouter.get('/campagnes/:id/sujets', asyncHandler(async (req, res) => {
  const c = await campagneDuResponsable(idParam.parse(req.params.id), moi(req));
  res.json(await prisma.$queryRaw`
    select s.id_sujet as "idSujet", s.code_sujet as "codeSujet", s.titre, s.statut, s.nombre_stagiaires as "nombreStagiaires",
           s.origine, s.est_ajout_exceptionnel as "ajoutExceptionnel", s.motif_ajout as "motifAjout",
           (select nf.libelle from public.niveau_formation nf where nf.id_niveau_formation = s.id_niveau_formation) as niveau,
           s.nom_entreprise as "nomEntreprise", t.libelle as "typeStage",
           d.libelle || coalesce(' › ' || sd.libelle, '') as domaine, sa.libelle as secteur,
           s.lieu_ville || ' (' || s.lieu_code_postal || ', ' || s.lieu_code_pays || ')' as lieu,
           s.date_debut_stage as "dateDebutStage", s.date_fin_stage as "dateFinStage",
           (select string_agg(u.prenom || ' ' || u.nom || case when se.date_confirmation is null then ' (non confirmé)' else '' end, ', ' order by se.numero_stagiaire)
              from public.sujet_etudiant se join public.utilisateur u on u.id_utilisateur = se.id_etudiant where se.id_sujet = s.id_sujet) as stagiaires,
           (select ut.prenom || ' ' || ut.nom from public.affectation a join public.utilisateur ut on ut.id_utilisateur = a.id_enseignant
              where a.id_sujet = s.id_sujet and a.est_courante) as tuteur
    from public.sujet_stage s
    join public.type_stage t on t.id_type_stage = s.id_type_stage
    join public.domaine_sujet d on d.id_domaine_sujet = s.id_domaine
    left join public.domaine_sujet sd on sd.id_domaine_sujet = s.id_sous_domaine
    join public.secteur_activite sa on sa.id_secteur_activite = s.id_secteur_activite
    where s.id_campagne = ${c.idCampagne}
    order by s.statut desc, s.titre`);
}));

campagnesRouter.get('/campagnes/:id/sujets/:idSujet', asyncHandler(async (req, res) => {
  const c = await campagneDuResponsable(idParam.parse(req.params.id), moi(req));
  const s = await prisma.sujetStage.findFirst({ where: { idSujet: idParam.parse(req.params.idSujet), idCampagne: c.idCampagne } });
  if (!s) throw new HttpError(404, 'Sujet introuvable.');
  res.json(s);
}));

/**
 * Ajout exceptionnel d'un sujet par le responsable (cas de force majeure, § 4.3.1) : possible de la clôture de la soumission
 * à la validation finale incluse (statuts 2 à 6). Le sujet est figé d'emblée, sans confirmation des stagiaires.
 *  - statut 2 : le sujet entre dans le calcul automatique ;
 *  - statuts 3 à 5 : le tuteur peut être choisi tout de suite (sinon via l'ajustement manuel) ;
 *  - statut 6 : le tuteur est obligatoire et l'affectation est validée immédiatement, sans rouvrir la campagne.
 */
/** GET /campagnes/:id/sujets/:idSujet/entreprise : coordonnées de l'entreprise et du référent (consultation). */
campagnesRouter.get('/campagnes/:id/sujets/:idSujet/entreprise', asyncHandler(async (req, res) => {
  const c = await campagneDuResponsable(idParam.parse(req.params.id), moi(req));
  const f = await ficheEntreprise(idParam.parse(req.params.idSujet));
  const s = await prisma.sujetStage.findUniqueOrThrow({ where: { idSujet: f.idSujet } });
  if (s.idCampagne !== c.idCampagne) throw new HttpError(404, 'Sujet introuvable dans cette campagne.');
  res.json(jsonSafe(f));
}));

campagnesRouter.post('/campagnes/:id/sujets', asyncHandler(async (req, res) => {
  const idCampagne = idParam.parse(req.params.id);
  const c = await campagneDuResponsable(idCampagne, moi(req), 'GERER_SUJETS');
  if (c.statut <= 1) throw new HttpError(409, 'La soumission n’est pas clôturée : l’étudiant dépose lui-même son sujet (prolongez la soumission si besoin).');
  exigerStatut(c.statut, [2, 3, 4, 5, 6], 'Ajout exceptionnel d’un sujet');
  const x = z.object({
    idsEtudiants: z.array(z.string().uuid()).min(1, 'Choisissez le ou les stagiaires.').max(2),
    motif: z.string().trim().min(5, 'Indiquez le motif de l’ajout exceptionnel (5 caractères minimum).').max(500),
    idEnseignant: z.string().uuid().nullable().optional(),
    motifDerogation: z.string().max(500).nullable().optional(),
  }).parse(req.body);
  const ids = [...new Set(x.idsEtudiants)];
  const d = sujetSchema.parse({ ...req.body, nombreStagiaires: ids.length });
  const idEnseignant = c.statut >= 3 ? (x.idEnseignant ?? null) : null;
  if (c.statut === 6 && !idEnseignant) throw new HttpError(400, 'La validation finale est prononcée : choisissez le tuteur du sujet.');
  if (idEnseignant) await campagneDuResponsable(idCampagne, moi(req), 'AFFECTATION');

  const formations = new Set((await niveauxDeCampagne(c.idCampagne)).map((n) => n.idFormation));
  const etus = await prisma.etudiant.findMany({ where: { idEtudiant: { in: ids }, idFormation: { in: [...formations] } } });
  if (etus.length !== ids.length) throw new HttpError(400, 'Les stagiaires doivent être des étudiants d’une formation de la campagne.');
  const premier = etus.find((e) => e.idEtudiant === ids[0])!;
  const idNiveauSujet = await niveauDuSujet(c.idCampagne, premier.idFormation, z.number().int().positive().nullable().optional().parse(req.body?.idNiveauFormation), prisma, premier.idNiveauFormation);
  const liens = await prisma.$queryRaw<{ id_etudiant: string; code_sujet: string; statut: number }[]>`
    select se.id_etudiant, s.code_sujet, s.statut from public.sujet_etudiant se join public.sujet_stage s using (id_sujet)
    where se.id_campagne = ${c.idCampagne} and se.id_etudiant = any(${ids}::uuid[])`;
  const actif = liens.find((l) => l.statut >= 1);
  if (actif) throw new HttpError(409, `Un des étudiants a déjà un sujet soumis dans cette campagne (N° ${actif.code_sujet}) : modifiez plutôt ce sujet.`);

  const r = await enTantQue(moi(req), async (tx) => {
    // Brouillons restés non soumis à la clôture : les étudiants en sont détachés (un brouillon vide est supprimé)
    for (const l of liens) {
      await tx.$executeRaw`delete from public.sujet_etudiant where id_campagne = ${c.idCampagne} and id_etudiant = ${l.id_etudiant}::uuid`;
    }
    await tx.$executeRaw`
      delete from public.sujet_stage s where s.id_campagne = ${c.idCampagne} and s.statut = 0
        and not exists (select 1 from public.sujet_etudiant se where se.id_sujet = s.id_sujet)`;
    const idSecteur = await resoudreSecteur(tx, d, moi(req));
    const sujet = await tx.sujetStage.create({
      data: {
        ...donneesSujet(d, idSecteur), idCampagne: c.idCampagne, statut: 2, origine: 2, idNiveauFormation: idNiveauSujet,
        estAjoutExceptionnel: true, motifAjout: x.motif, idUtilisateurCreation: moi(req),
      },
    });
    const maintenant = new Date();
    for (const [k, id] of ids.entries()) {
      await tx.sujetEtudiant.create({ data: { idSujet: sujet.idSujet, idEtudiant: id, idCampagne: c.idCampagne, numeroStagiaire: k + 1, dateConfirmation: maintenant } });
    }
    let tuteur: string | null = null;
    if (idEnseignant) {
      const ctx = await chargerContexte(c.idCampagne, [2, 3, 4]);
      await reaffecter(tx, ctx, c.idCampagne, sujet.idSujet, idEnseignant, 4, moi(req), x.motifDerogation ?? null, null,
        { motifExceptionnel: x.motif, valider: c.statut === 6 });
      tuteur = idEnseignant;
      await notifier(tx, [idEnseignant], 'AFFECTATION_MODIFIEE', 'Nouveau sujet affecté',
        `Le responsable vous a affecté le sujet « ${sujet.titre} » (ajout exceptionnel)${c.statut === 6 ? ' : l’affectation est définitive' : ''}.`, c.idCampagne);
    }
    if (!idEnseignant && (c.statut === 4 || c.statut === 5)) {
      await notifier(tx, await tuteursPositionnes(tx, c.idCampagne), 'SUJET_SANS_TUTEUR', 'Nouveau sujet sans tuteur',
        `Le sujet « ${sujet.titre} » (« ${c.titre} ») n’a pas de tuteur : proposez-vous pour l’encadrer depuis « Mes sujets affectés ».`, c.idCampagne);
    }
    await notifier(tx, ids, 'SUJET_AJOUTE_RESPONSABLE', 'Sujet de stage enregistré par le responsable',
      `Le responsable de stage a enregistré votre sujet « ${sujet.titre} » pour « ${c.titre} »${c.statut === 6 && tuteur ? ' et vous a attribué un tuteur : consultez « Mon tuteur »' : ''}.`, c.idCampagne);
    return sujet;
  });
  const message = c.statut === 2
    ? 'Sujet ajouté : il sera pris en compte par le calcul de l’affectation.'
    : c.statut === 6
      ? 'Sujet ajouté, affecté et validé : l’étudiant et le tuteur sont notifiés.'
      : idEnseignant
        ? 'Sujet ajouté et affecté au tuteur choisi.'
        : 'Sujet ajouté : affectez-lui un tuteur depuis « Affectation et calcul ».';
  res.status(201).json({ sujet: r, message });
}));

/** Étudiants de la formation de la campagne sans sujet soumis (candidats à un ajout exceptionnel). */
campagnesRouter.get('/campagnes/:id/etudiants-sans-sujet', asyncHandler(async (req, res) => {
  const c = await campagneDuResponsable(idParam.parse(req.params.id), moi(req));
  res.json(await prisma.$queryRaw`
    select e.id_etudiant as "idEtudiant", u.prenom || ' ' || u.nom as nom, u.email, e.numero_etudiant as "numeroEtudiant", e.id_formation as "idFormation",
           exists (select 1 from public.sujet_etudiant se where se.id_campagne = ${c.idCampagne} and se.id_etudiant = e.id_etudiant) as "brouillon"
    from public.etudiant e
    join public.utilisateur u on u.id_utilisateur = e.id_etudiant
    where u.est_actif and public.campagne_ouverte_a_etudiant(${c.idCampagne}::int, e.id_etudiant) and not exists (
      select 1 from public.sujet_etudiant se join public.sujet_stage s using (id_sujet)
      where se.id_campagne = ${c.idCampagne} and se.id_etudiant = e.id_etudiant and s.statut >= 1)
    order by u.nom, u.prenom`);
}));

/** Tuteurs proposables hors calcul : positionnés (charge / capacité) puis autres enseignants actifs. */
campagnesRouter.get('/campagnes/:id/tuteurs-disponibles', asyncHandler(async (req, res) => {
  const c = await campagneDuResponsable(idParam.parse(req.params.id), moi(req));
  res.json(await enseignantsDisponibles(c.idCampagne));
}));

async function enseignantsDisponibles(idCampagne: number) {
  return prisma.$queryRaw<{ idEnseignant: string; nom: string; positionne: boolean; capacite: number | null; charge: number }[]>`
    select e.id_enseignant as "idEnseignant", u.prenom || ' ' || u.nom as nom,
           (j.id_jeu_preferences is not null) as positionne, j.nombre_max_sujets as capacite,
           (select count(*)::int from public.affectation a join public.sujet_stage s using (id_sujet)
              where s.id_campagne = ${idCampagne} and a.est_courante and a.id_enseignant = e.id_enseignant) as charge
    from public.enseignant e
    join public.utilisateur u on u.id_utilisateur = e.id_enseignant
    left join public.jeu_preferences_tuteur j on j.id_enseignant = e.id_enseignant and j.id_campagne = ${idCampagne} and j.date_validation is not null
    where u.est_actif
      and not exists (select 1 from public.jeu_preferences_tuteur jr where jr.id_enseignant = e.id_enseignant and jr.id_campagne = ${idCampagne} and jr.date_retrait is not null)
    order by (j.id_jeu_preferences is null), u.nom, u.prenom`;
}

/**
 * PUT /api/pilotage/campagnes/:id/sujets/:idSujet : le responsable de stage corrige un sujet déposé.
 * Possible jusqu'au calcul de l'affectation inclus (statuts 1 à 3) ; le statut du sujet et les confirmations
 * des stagiaires sont conservés, ainsi que le nombre de stagiaires. Les stagiaires sont notifiés.
 */
campagnesRouter.put('/campagnes/:id/sujets/:idSujet', asyncHandler(async (req, res) => {
  const c = await campagneDuResponsable(idParam.parse(req.params.id), moi(req), 'GERER_SUJETS');
  if (c.statut < 1 || c.statut > 3) {
    throw new HttpError(409, 'Un sujet n’est modifiable par le responsable que de l’ouverture de la soumission jusqu’au calcul de l’affectation (avant la validation des tuteurs).');
  }
  const s = await prisma.sujetStage.findFirst({ where: { idSujet: idParam.parse(req.params.idSujet), idCampagne: c.idCampagne } });
  if (!s) throw new HttpError(404, 'Sujet introuvable.');
  const d = sujetSchema.parse({ ...req.body, nombreStagiaires: s.nombreStagiaires });
  const maj = await enTantQue(moi(req), async (tx) => {
    const idSecteur = await resoudreSecteur(tx, d, moi(req));
    const { nombreStagiaires: _n, ...donnees } = donneesSujet(d, idSecteur) as ReturnType<typeof donneesSujet> & { nombreStagiaires?: number };
    const r = await tx.sujetStage.update({ where: { idSujet: s.idSujet }, data: { ...donnees, idUtilisateurModification: moi(req) } });
    const stagiaires = await tx.sujetEtudiant.findMany({ where: { idSujet: s.idSujet } });
    await notifier(tx, stagiaires.map((x) => x.idEtudiant), 'SUJET_MODIFIE_RESPONSABLE', 'Sujet modifié par le responsable de stage',
      `Le responsable de stage a modifié votre sujet « ${r.titre} ».`, c.idCampagne);
    return r;
  });
  res.json({
    sujet: maj,
    message: c.statut === 3
      ? 'Sujet modifié. L’affectation a déjà été calculée : relancez le calcul pour en tenir compte.'
      : 'Sujet modifié.',
  });
}));

// ---------------------------------------------------------------- Tuteurs positionnés
campagnesRouter.get('/campagnes/:id/tuteurs', asyncHandler(async (req, res) => {
  const c = await campagneDuResponsable(idParam.parse(req.params.id), moi(req));
  res.json(await prisma.$queryRaw`
    select j.id_jeu_preferences as "idJeu", j.id_enseignant as "idEnseignant", u.prenom || ' ' || u.nom as nom, u.email,
           e.departement, j.nombre_max_sujets as capacite, j.date_debut_disponibilite as "debutDispo", j.date_fin_disponibilite as "finDispo",
           j.date_validation as "dateValidation", j.date_figeage as "dateFigeage",
           case when j.date_retrait is not null then 'RETIRE' when j.date_figeage is not null then 'FIGE' when j.date_validation is not null then 'VALIDE' else 'BROUILLON' end as etat,
           j.date_retrait as "dateRetrait", j.motif_retrait as "motifRetrait",
           (select count(distinct x.id_critere)::int from (
               select p.id_critere from public.preference_tuteur p where p.id_jeu_preferences = j.id_jeu_preferences
               union select unnest(j.criteres_indifferents)) x
             join public.regle_affectation r on r.id_critere = x.id_critere and r.id_campagne = j.id_campagne and r.est_actif
             join public.critere_preference cp on cp.id_critere = x.id_critere and cp.est_actif) as "criteresTraites",
           (select count(*)::int from public.regle_affectation r join public.critere_preference cp using (id_critere)
              where r.id_campagne = j.id_campagne and r.est_actif and cp.est_actif) as "criteresTotal",
           (select count(*)::int from public.affectation a join public.sujet_stage s using (id_sujet)
              where s.id_campagne = j.id_campagne and a.est_courante and a.id_enseignant = j.id_enseignant) as charge
    from public.jeu_preferences_tuteur j
    join public.utilisateur u on u.id_utilisateur = j.id_enseignant
    left join public.enseignant e on e.id_enseignant = j.id_enseignant
    where j.id_campagne = ${c.idCampagne}
    order by u.nom, u.prenom`);
}));

/**
 * POST /campagnes/:id/tuteurs/:idJeu/retirer { motif, idRemplacant?, motifDerogation? }
 * Absence d'un tuteur : le responsable le retire de la campagne (jusqu'à la clôture de la validation, statuts 0 à 5).
 * Il est exclu du calcul ; ses sujets courants sont confiés en une fois au remplaçant choisi (dérogation motivée si
 * la capacité est dépassée) ou laissés sans tuteur ; ses demandes en attente sont refusées. Tracé et notifié.
 */
campagnesRouter.post('/campagnes/:id/tuteurs/:idJeu/retirer', asyncHandler(async (req, res) => {
  const c = await campagneDuResponsable(idParam.parse(req.params.id), moi(req), 'AFFECTATION');
  exigerNonAnnulee(c.statut);
  if (c.statut >= 6) throw new HttpError(409, 'La validation finale est exécutée : changez le tuteur sujet par sujet (force majeure) dans « Affectation et calcul ».');
  const d = z.object({
    motif: z.string().trim().min(5, 'Le motif est obligatoire (5 caractères minimum).').max(500),
    idRemplacant: z.string().uuid().nullable().optional(),
    motifDerogation: z.string().trim().max(500).nullable().optional(),
  }).parse(req.body);
  const j = await prisma.jeuPreferencesTuteur.findUnique({ where: { idJeuPreferences: idParam.parse(req.params.idJeu) } });
  if (!j || j.idCampagne !== c.idCampagne) throw new HttpError(404, 'Tuteur introuvable sur cette campagne.');
  if (j.dateRetrait) throw new HttpError(409, 'Ce tuteur est déjà retiré de la campagne.');
  if (d.idRemplacant === j.idEnseignant) throw new HttpError(400, 'Le remplaçant doit être un autre enseignant.');
  const ctx = await chargerContexte(c.idCampagne, [2, 3, 4]);
  const sujets = await prisma.$queryRaw<{ id_sujet: number; titre: string }[]>`
    select s.id_sujet, s.titre from public.affectation a join public.sujet_stage s using (id_sujet)
    where s.id_campagne = ${c.idCampagne} and a.est_courante and a.id_enseignant = ${j.idEnseignant}::uuid order by s.titre`;
  const nomRetire = await prisma.utilisateur.findUniqueOrThrow({ where: { idUtilisateur: j.idEnseignant } }).then((u) => `${u.prenom} ${u.nom}`);
  const r = await enTantQue(moi(req), async (tx) => {
    await tx.jeuPreferencesTuteur.update({
      where: { idJeuPreferences: j.idJeuPreferences },
      data: { dateRetrait: new Date(), motifRetrait: d.motif, idUtilisateurRetrait: moi(req) },
    });
    // Demandes en attente du tuteur retiré : refusées
    const enAttente = await tx.$queryRaw<{ id: number }[]>`
      select dm.id_demande_modification as id from public.demande_modification dm
      left join public.affectation a on a.id_affectation = dm.id_affectation
      join public.sujet_stage s on s.id_sujet = coalesce(a.id_sujet, dm.id_sujet_demande)
      where s.id_campagne = ${c.idCampagne} and dm.id_enseignant_demandeur = ${j.idEnseignant}::uuid and dm.statut = 0`;
    if (enAttente.length) {
      await tx.demandeModification.updateMany({
        where: { idDemandeModification: { in: enAttente.map((x) => x.id) } },
        data: { statut: 2, idUtilisateurValideur: moi(req), dateTraitement: new Date(), commentaireTraitement: 'Tuteur retiré de la campagne.' },
      });
      await tx.$executeRaw`update public.affectation set statut = 0 where id_enseignant = ${j.idEnseignant}::uuid and est_courante and statut = 1`;
    }
    for (const s of sujets) {
      if (d.idRemplacant) {
        await reaffecter(tx, ctx, c.idCampagne, s.id_sujet, d.idRemplacant, 2, moi(req),
          d.motifDerogation?.trim() || null);
      } else {
        await tx.affectation.updateMany({ where: { idSujet: s.id_sujet, estCourante: true }, data: { estCourante: false, statut: 3 } });
      }
    }
    await notifier(tx, [j.idEnseignant], 'RETRAIT_CAMPAGNE', 'Retrait de la campagne',
      `Le responsable de stage vous a retiré de « ${c.titre} » : ${d.motif}`, c.idCampagne);
    if (sujets.length && d.idRemplacant) {
      await notifier(tx, [d.idRemplacant], 'AFFECTATION_MANUELLE', 'Nouveaux sujets affectés',
        `${sujets.length} sujet(s) de ${nomRetire} vous sont confiés sur « ${c.titre} ».`, c.idCampagne);
    } else if (sujets.length) {
      const autres = ctx.tuteurs.map((t) => t.idEnseignant).filter((x) => x !== j.idEnseignant);
      await notifier(tx, autres, 'SUJET_SANS_TUTEUR', 'Sujets sans tuteur',
        `${sujets.length} sujet(s) de « ${c.titre} » n’ont plus de tuteur : vous pouvez proposer de les encadrer depuis « Mes sujets affectés ».`, c.idCampagne);
    }
    return { refusees: enAttente.length };
  });
  res.json({
    message: `${nomRetire} est retiré(e) de la campagne. `
      + (sujets.length ? (d.idRemplacant ? `${sujets.length} sujet(s) confié(s) au remplaçant.` : `${sujets.length} sujet(s) laissé(s) sans tuteur.`) : 'Aucun sujet à réaffecter.')
      + (r.refusees ? ` ${r.refusees} demande(s) en attente refusée(s).` : ''),
  });
}));

/** POST /campagnes/:id/tuteurs/:idJeu/reintegrer : annule le retrait (les sujets réaffectés ne reviennent pas). */
campagnesRouter.post('/campagnes/:id/tuteurs/:idJeu/reintegrer', asyncHandler(async (req, res) => {
  const c = await campagneDuResponsable(idParam.parse(req.params.id), moi(req), 'AFFECTATION');
  exigerNonAnnulee(c.statut);
  if (c.statut >= 6) throw new HttpError(409, 'La validation finale est exécutée.');
  const j = await prisma.jeuPreferencesTuteur.findUnique({ where: { idJeuPreferences: idParam.parse(req.params.idJeu) } });
  if (!j || j.idCampagne !== c.idCampagne || !j.dateRetrait) throw new HttpError(404, 'Aucun retrait à annuler pour ce tuteur.');
  await enTantQue(moi(req), async (tx) => {
    await tx.jeuPreferencesTuteur.update({ where: { idJeuPreferences: j.idJeuPreferences }, data: { dateRetrait: null, motifRetrait: null, idUtilisateurRetrait: null } });
    await notifier(tx, [j.idEnseignant], 'RETRAIT_CAMPAGNE', 'Réintégration dans la campagne',
      `Vous êtes de nouveau positionné(e) sur « ${c.titre} ».`, c.idCampagne);
  });
  res.json({ message: 'Tuteur réintégré : il sera pris en compte au prochain calcul ou dans les ajustements.' });
}));

/** Préférences d'un tuteur positionné, en consultation (responsable de stage ou délégataire). */
campagnesRouter.get('/campagnes/:id/tuteurs/:idJeu/preferences', asyncHandler(async (req, res) => {
  const c = await campagneDuResponsable(idParam.parse(req.params.id), moi(req));
  const j = await prisma.jeuPreferencesTuteur.findFirst({ where: { idJeuPreferences: idParam.parse(req.params.idJeu), idCampagne: c.idCampagne } });
  if (!j) throw new HttpError(404, 'Positionnement introuvable.');
  const [u, criteres, prefs] = await Promise.all([
    prisma.utilisateur.findUnique({ where: { idUtilisateur: j.idEnseignant }, select: { prenom: true, nom: true, email: true } }),
    prisma.$queryRaw<{ idCritere: number; libelle: string; typeValeur: string; autoriseRang: boolean; poids: number }[]>`
      select cp.id_critere as "idCritere", cp.libelle, cp.type_valeur as "typeValeur", cp.autorise_rang as "autoriseRang", r.poids::float as poids
      from public.regle_affectation r join public.critere_preference cp using (id_critere)
      where r.id_campagne = ${c.idCampagne} and r.est_actif and cp.est_actif
      order by r.poids desc, cp.libelle`,
    prisma.preferenceTuteur.findMany({ where: { idJeuPreferences: j.idJeuPreferences }, orderBy: [{ rangPreference: 'asc' }, { idPreference: 'asc' }] }),
  ]);
  const libelles = await Promise.all(criteres.map((cr) => prisma.$queryRaw<{ valeur_ref: number | null; valeur_texte: string | null; niveau_zone: string | null; libelle: string }[]>`
    select valeur_ref, valeur_texte, niveau_zone, libelle from public.valeurs_critere(${cr.idCritere}::int)`));
  const cle = (r: number | null, t: string | null, z: string | null) => `${r ?? ''}|${t ?? ''}|${z ?? ''}`;
  res.json(jsonSafe({
    tuteur: u ? `${u.prenom} ${u.nom}` : '', email: u?.email ?? null,
    capacite: j.nombreMaxSujets, debutDispo: j.dateDebutDisponibilite, finDispo: j.dateFinDisponibilite,
    dateValidation: j.dateValidation, dateFigeage: j.dateFigeage,
    criteres: criteres.map((cr, i) => {
      const noms = new Map(libelles[i].map((v) => [cle(v.valeur_ref, v.valeur_texte, v.niveau_zone), v.libelle]));
      const p = prefs.filter((x) => x.idCritere === cr.idCritere).map((x) => ({
        type: x.typePreference, rang: x.rangPreference,
        libelle: cr.typeValeur === 'NOMBRE'
          ? `entre ${x.valeurMin ?? '…'} et ${x.valeurMax ?? '…'}`
          : noms.get(cle(x.valeurRef, x.valeurTexte, x.niveauZone)) ?? x.valeurTexte ?? String(x.valeurRef ?? ''),
      }));
      return { ...cr, indifferent: j.criteresIndifferents.includes(cr.idCritere), preferences: p };
    }),
  }));
}));

// ---------------------------------------------------------------- Règles (poids des critères)
campagnesRouter.get('/campagnes/:id/regles', asyncHandler(async (req, res) => {
  const c = await campagneDuResponsable(idParam.parse(req.params.id), moi(req));
  if (c.statut <= 1) await synchroniserRegles(c.idCampagne);
  res.json(await prisma.$queryRaw`
    select r.id_regle as "idRegle", r.id_critere as "idCritere", c.code, c.libelle, r.poids::float as poids,
           c.poids_par_defaut::float as "poidsParDefaut", r.est_actif as "estActif", c.est_actif as "critereActif"
    from public.regle_affectation r join public.critere_preference c using (id_critere)
    where r.id_campagne = ${c.idCampagne}
    order by r.poids desc, c.libelle`);
}));

campagnesRouter.put('/campagnes/:id/regles', asyncHandler(async (req, res) => {
  const c = await campagneDuResponsable(idParam.parse(req.params.id), moi(req), 'AFFECTATION');
  exigerStatut(c.statut, [0, 1, 2, 3], 'Modification des poids');
  const d = z.array(z.object({ idRegle: z.number().int(), poids: z.number().min(0).max(100), estActif: z.boolean() })).parse(req.body);
  await enTantQue(moi(req), async (tx) => {
    for (const r of d) {
      await tx.regleAffectation.updateMany({ where: { idRegle: r.idRegle, idCampagne: c.idCampagne }, data: { poids: r.poids, estActif: r.estActif } });
    }
  });
  res.json({ enregistre: d.length });
}));

// ---------------------------------------------------------------- Calcul de l'affectation
campagnesRouter.post('/campagnes/:id/calcul', asyncHandler(async (req, res) => {
  const c = await campagneDuResponsable(idParam.parse(req.params.id), moi(req), 'AFFECTATION');
  exigerStatut(c.statut, [2, 3], 'Lancement du calcul');
  const debut = Date.now();

  // Les positionnements validés sont figés ; les brouillons ne sont pas pris en compte
  await enTantQue(moi(req), (tx) => tx.jeuPreferencesTuteur.updateMany({
    where: { idCampagne: c.idCampagne, dateValidation: { not: null }, dateFigeage: null },
    data: { dateFigeage: new Date() },
  }));

  const ctx = await chargerContexte(c.idCampagne);
  if (!ctx.sujets.length) throw new HttpError(409, 'Aucun sujet figé dans cette campagne.');
  if (!ctx.tuteurs.length) throw new HttpError(409, 'Aucun tuteur n’a validé son positionnement sur cette campagne.');
  const r = calculer(ctx);

  const execution = await enTantQue(moi(req), async (tx) => {
    const ex = await tx.executionAffectation.create({
      data: {
        idCampagne: c.idCampagne,
        idUtilisateurLancement: moi(req),
        statut: 1,
        ...r.indicateurs,
        dureeMs: Date.now() - debut,
        parametresUtilises: ctx.criteres.map((x) => ({ code: x.code, poids: x.poids })),
      },
    });
    // Nouveau calcul : les propositions précédentes sont conservées dans l'historique (remplacées)
    await tx.$executeRaw`
      update public.affectation a set est_courante = false, statut = 3
      from public.sujet_stage s where s.id_sujet = a.id_sujet and s.id_campagne = ${c.idCampagne} and a.est_courante`;
    await tx.affectation.createMany({
      data: r.propositions.map((p) => ({
        idSujet: p.idSujet,
        idEnseignant: p.idEnseignant,
        idExecution: ex.idExecution,
        origine: 1,
        rangPreferenceSatisfaite: p.rang,
        score: p.score,
        statut: 0,
        idUtilisateurCreation: moi(req),
      })),
    });
    await tx.sujetStage.updateMany({ where: { idCampagne: c.idCampagne, statut: 3 }, data: { statut: 2 } });
    if (r.propositions.length) {
      await tx.sujetStage.updateMany({ where: { idSujet: { in: r.propositions.map((p) => p.idSujet) } }, data: { statut: 3 } });
    }
    await tx.campagneStage.update({ where: { idCampagne: c.idCampagne }, data: { statut: 3, dateLancementAffectation: new Date() } });
    return ex;
  });
  res.json({ execution: jsonSafe(execution), nonAffectes: r.nonAffectes });
}));

/** Charge courante (nombre de sujets) et capacité de chaque tuteur de la campagne. */
async function charges(idCampagne: number) {
  const l = await prisma.$queryRaw<{ id_enseignant: string; nom: string; capacite: number; charge: number }[]>`
    select j.id_enseignant, u.prenom || ' ' || u.nom as nom, j.nombre_max_sujets as capacite,
           (select count(*)::int from public.affectation a join public.sujet_stage s using (id_sujet)
              where s.id_campagne = j.id_campagne and a.est_courante and a.id_enseignant = j.id_enseignant) as charge
    from public.jeu_preferences_tuteur j join public.utilisateur u on u.id_utilisateur = j.id_enseignant
    where j.id_campagne = ${idCampagne} and j.date_validation is not null`;
  return new Map(l.map((x) => [x.id_enseignant, x]));
}

campagnesRouter.get('/campagnes/:id/affectations', asyncHandler(async (req, res) => {
  const c = await campagneDuResponsable(idParam.parse(req.params.id), moi(req));
  const [lignes, execution, nonAffectes, tuteurs] = await Promise.all([
    prisma.$queryRaw`
      select a.id_affectation as "idAffectation", s.id_sujet as "idSujet", s.code_sujet as "codeSujet", s.titre,
             s.nom_entreprise as "nomEntreprise", a.id_enseignant as "idEnseignant", u.prenom || ' ' || u.nom as tuteur,
             a.origine, a.statut, a.rang_preference_satisfaite as rang, a.score::float as score,
             a.est_derogation_capacite as derogation, a.motif_derogation as "motifDerogation",
             a.motif_exceptionnel as "motifExceptionnel", s.est_ajout_exceptionnel as "ajoutExceptionnel",
             (select string_agg(us.prenom || ' ' || us.nom, ', ' order by se.numero_stagiaire)
                from public.sujet_etudiant se join public.utilisateur us on us.id_utilisateur = se.id_etudiant where se.id_sujet = s.id_sujet) as stagiaires
      from public.affectation a
      join public.sujet_stage s using (id_sujet)
      join public.utilisateur u on u.id_utilisateur = a.id_enseignant
      where s.id_campagne = ${c.idCampagne} and a.est_courante
      order by s.titre`,
    prisma.executionAffectation.findFirst({ where: { idCampagne: c.idCampagne }, orderBy: { dateLancement: 'desc' } }),
    prisma.$queryRaw`
      select s.id_sujet as "idSujet", s.code_sujet as "codeSujet", s.titre, s.nom_entreprise as "nomEntreprise"
      from public.sujet_stage s
      where s.id_campagne = ${c.idCampagne} and s.statut in (2, 3, 4)
        and not exists (select 1 from public.affectation a where a.id_sujet = s.id_sujet and a.est_courante)
      order by s.titre`,
    charges(c.idCampagne),
  ]);
  res.json(jsonSafe({
    statut: c.statut,
    execution,
    affectations: lignes,
    nonAffectes,
    tuteurs: [...tuteurs.values()].map((t) => ({ idEnseignant: t.id_enseignant, nom: t.nom, capacite: t.capacite, charge: t.charge })),
  }));
}));

/** Tuteurs candidats pour un sujet (ajustement manuel) : éligibilité, score, charge et capacité. */
campagnesRouter.get('/campagnes/:id/sujets/:idSujet/candidats', asyncHandler(async (req, res) => {
  const c = await campagneDuResponsable(idParam.parse(req.params.id), moi(req));
  const idSujet = idParam.parse(req.params.idSujet);
  const ctx = await chargerContexte(c.idCampagne, [2, 3, 4]);
  const s = ctx.sujets.find((x) => x.idSujet === idSujet);
  if (!s) throw new HttpError(404, 'Sujet introuvable ou non figé.');
  const ch = await charges(c.idCampagne);
  const positionnes = ctx.tuteurs.map((t) => {
    const ev = evaluer(ctx, s, t);
    const x = ch.get(t.idEnseignant);
    return { idEnseignant: t.idEnseignant, nom: t.nom, positionne: true, eligible: ev.eligible, motif: ev.motif ?? null, score: ev.score, rang: ev.rang, charge: x?.charge ?? 0, capacite: t.capacite as number | null };
  }).sort((a, b) => Number(b.eligible) - Number(a.eligible) || b.score - a.score);
  // Hors calcul (ajustement, force majeure) : tout enseignant actif peut être choisi
  const autres = (await enseignantsDisponibles(c.idCampagne)).filter((e) => !e.positionne)
    .map((e) => ({ idEnseignant: e.idEnseignant, nom: e.nom, positionne: false, eligible: false, motif: 'Non positionné sur la campagne', score: 0, rang: null, charge: e.charge, capacite: null }));
  res.json([...positionnes, ...autres]);
}));

/** Remplace l'affectation courante d'un sujet par une nouvelle (historique conservé). */
async function reaffecter(
  tx: Prisma.TransactionClient,
  ctx: Contexte,
  idCampagne: number,
  idSujet: number,
  idEnseignant: string,
  origine: 2 | 3 | 4,
  auteur: string,
  motifDerogation: string | null,
  derogationImposee: boolean | null = null,
  options: { motifExceptionnel?: string | null; valider?: boolean } = {},
): Promise<number> {
  const s = ctx.sujets.find((x) => x.idSujet === idSujet);
  if (!s) throw new HttpError(400, 'Sujet non valide pour cette campagne.');
  const t = ctx.tuteurs.find((x) => x.idEnseignant === idEnseignant);
  if (!t) {
    // Enseignant non positionné sur la campagne : possible hors calcul (ajustement manuel ou force majeure)
    const ok = await tx.$queryRaw<{ n: number }[]>`
      select count(*)::int as n from public.enseignant e join public.utilisateur u on u.id_utilisateur = e.id_enseignant
      where e.id_enseignant = ${idEnseignant}::uuid and u.est_actif`;
    if (!ok[0].n) throw new HttpError(400, 'Tuteur non valide : enseignant introuvable ou inactif.');
  }
  const ev = t ? evaluer(ctx, s, t) : { eligible: false, score: 0, rang: null };
  const charge = await tx.$queryRaw<{ n: number }[]>`
    select count(*)::int as n from public.affectation a join public.sujet_stage x using (id_sujet)
    where x.id_campagne = ${idCampagne} and a.est_courante and a.id_enseignant = ${idEnseignant}::uuid and a.id_sujet <> ${idSujet}`;
  // derogationImposee : solution simulée sur l'état final (échange), sinon calcul sur la charge actuelle (capacité inconnue hors positionnement)
  const derogation = derogationImposee ?? (t ? charge[0].n + 1 > t.capacite : false);
  if (derogation && !motifDerogation?.trim()) {
    throw new HttpError(422, `Capacité de ${t?.nom ?? 'ce tuteur'} dépassée (${charge[0].n}/${t?.capacite ?? '?'}) : un motif de dérogation est obligatoire.`);
  }
  await tx.affectation.updateMany({ where: { idSujet, estCourante: true }, data: { estCourante: false, statut: 3 } });
  const a = await tx.affectation.create({
    data: {
      idSujet,
      idEnseignant,
      origine,
      rangPreferenceSatisfaite: ev.eligible ? ev.rang : null,
      score: ev.eligible ? ev.score : 0,
      statut: options.valider ? 2 : 0,
      estDerogationCapacite: derogation,
      motifDerogation: derogation ? motifDerogation!.trim() : null,
      motifExceptionnel: origine === 4 ? (options.motifExceptionnel ?? '').trim() || null : null,
      idUtilisateurCreation: auteur,
      ...(options.valider ? { dateValidation: new Date(), idUtilisateurValidation: auteur } : {}),
    },
  });
  await tx.sujetStage.update({ where: { idSujet }, data: { statut: options.valider ? 4 : 3 } });
  return a.idAffectation;
}

/** Ajustement manuel du tuteur d'un sujet, avec motif de dérogation si la capacité est dépassée. */
campagnesRouter.post('/campagnes/:id/affectations', asyncHandler(async (req, res) => {
  const c = await campagneDuResponsable(idParam.parse(req.params.id), moi(req), 'AFFECTATION');
  exigerStatut(c.statut, [3, 4, 5, 6], 'Ajustement manuel');
  const d = z.object({
    idSujet: z.number().int(), idEnseignant: z.string().uuid(),
    motifDerogation: z.string().max(500).nullable().optional(),
    motifExceptionnel: z.string().trim().max(500).nullable().optional(),
  }).parse(req.body);
  const apresValidation = c.statut === 6;
  if (apresValidation && (d.motifExceptionnel ?? '').length < 5) {
    throw new HttpError(400, 'La validation finale est prononcée : indiquez le motif de force majeure du changement de tuteur (5 caractères minimum).');
  }
  const sujet = await prisma.sujetStage.findFirst({ where: { idSujet: d.idSujet, idCampagne: c.idCampagne } });
  if (!sujet) throw new HttpError(404, 'Sujet introuvable.');
  const ancienne = await prisma.affectation.findFirst({ where: { idSujet: d.idSujet, estCourante: true } });
  if (ancienne?.idEnseignant === d.idEnseignant) throw new HttpError(409, 'Ce tuteur est déjà celui du sujet.');
  const enAttente = await prisma.$queryRaw<{ n: number }[]>`
    select count(*)::int as n from public.demande_modification dm left join public.affectation a using (id_affectation)
    where coalesce(a.id_sujet, dm.id_sujet_demande) = ${d.idSujet} and dm.statut = 0
      and (dm.type_demande = 3 or a.id_sujet = ${d.idSujet})`;
  if (enAttente[0].n) throw new HttpError(409, 'Une demande de modification est en attente sur ce sujet : traitez-la d’abord.');
  const ctx = await chargerContexte(c.idCampagne, [2, 3, 4]);
  const exceptionnelle = apresValidation || sujet.estAjoutExceptionnel;
  const motifExc = apresValidation ? d.motifExceptionnel! : sujet.motifAjout;
  const id = await enTantQue(moi(req), async (tx) => {
    const r = await reaffecter(tx, ctx, c.idCampagne, d.idSujet, d.idEnseignant, exceptionnelle ? 4 : 2, moi(req), d.motifDerogation ?? null, null,
      { motifExceptionnel: motifExc, valider: apresValidation });
    if (c.statut >= 4) {
      await notifier(tx, [d.idEnseignant], 'AFFECTATION_MODIFIEE', 'Nouveau sujet affecté',
        `Le responsable vous a affecté le sujet « ${sujet.titre} »${apresValidation ? ' : l’affectation est définitive' : ''}.`, c.idCampagne);
      if (ancienne && ancienne.idEnseignant !== d.idEnseignant) {
        await notifier(tx, [ancienne.idEnseignant], 'AFFECTATION_MODIFIEE', 'Sujet retiré',
          `Le sujet « ${sujet.titre} » a été confié à un autre tuteur${apresValidation ? ` (force majeure : ${d.motifExceptionnel})` : ''}.`, c.idCampagne);
      }
    }
    if (apresValidation) {
      const stagiaires = await tx.sujetEtudiant.findMany({ where: { idSujet: d.idSujet } });
      await notifier(tx, stagiaires.map((x) => x.idEtudiant), 'AFFECTATION_MODIFIEE', 'Changement de tuteur',
        `Votre tuteur pour « ${sujet.titre} » a changé : consultez « Mon tuteur ».`, c.idCampagne);
    }
    return r;
  });
  res.status(201).json({ idAffectation: id });
}));

// ---------------------------------------------------------------- Demandes de modification
campagnesRouter.get('/campagnes/:id/demandes', asyncHandler(async (req, res) => {
  const c = await campagneDuResponsable(idParam.parse(req.params.id), moi(req));
  res.json(await prisma.$queryRaw`
    select dm.id_demande_modification as "idDemande", dm.type_demande as "typeDemande", dm.motif, dm.statut,
           dm.date_demande as "dateDemande", dm.date_traitement as "dateTraitement", dm.commentaire_traitement as commentaire,
           u.prenom || ' ' || u.nom as tuteur, dm.id_enseignant_demandeur as "idEnseignant",
           s.id_sujet as "idSujet", s.code_sujet as "codeSujet", s.titre,
           sd.id_sujet as "idSujetDemande", sd.titre as "titreSujetDemande"
    from public.demande_modification dm
    left join public.affectation a using (id_affectation)
    join public.sujet_stage s on s.id_sujet = coalesce(a.id_sujet, dm.id_sujet_demande)
    join public.utilisateur u on u.id_utilisateur = dm.id_enseignant_demandeur
    left join public.sujet_stage sd on sd.id_sujet = dm.id_sujet_demande
    where s.id_campagne = ${c.idCampagne}
    order by dm.statut, dm.date_demande`);
}));

interface Changement { idSujet: number; idEnseignant: string; titre: string; tuteur: string; score: number; derogation: boolean }
interface Solution {
  id: string; type: 'REAFFECTATION' | 'ECHANGE' | 'DEROGATION' | 'LIBERATION'; description: string; changements: Changement[]; deltaScore: number; depassements: number;
  /** RECOMMANDEE : meilleures solutions ; AUTRE : reste des tuteurs positionnés ; LIBERATION : laisser le sujet sans tuteur */
  groupe?: 'RECOMMANDEE' | 'AUTRE' | 'LIBERATION';
}

/** Solutions simulées pour une demande (échange direct, réaffectation, dérogation) et leur impact. */
async function simulerSolutions(idCampagne: number, idDemande: number) {
  const dm = await prisma.demandeModification.findUnique({ where: { idDemandeModification: idDemande } });
  if (!dm) throw new HttpError(404, 'Demande introuvable.');
  const ctx = await chargerContexte(idCampagne);
  const ch = await charges(idCampagne);
  const nomDe = async (id: string) => ctx.tuteurs.find((t) => t.idEnseignant === id)?.nom
    ?? (await prisma.utilisateur.findUnique({ where: { idUtilisateur: id } }).then((u) => (u ? `${u.prenom} ${u.nom}` : '—')));
  if (dm.typeDemande === 3) {
    // Proposition d'encadrer un sujet sans tuteur : une seule solution, le demandeur prend le sujet
    const sujet = ctx.sujets.find((s) => s.idSujet === dm.idSujetDemande);
    if (!sujet) throw new HttpError(409, 'Sujet non valide pour cette campagne.');
    const t = ctx.tuteurs.find((x) => x.idEnseignant === dm.idEnseignantDemandeur);
    const ev = t ? evaluer(ctx, sujet, t) : { eligible: false, score: 0 };
    const charge = ch.get(dm.idEnseignantDemandeur)?.charge ?? 0;
    const depasse = t ? charge + 1 > t.capacite : false;
    const nom = (await nomDe(dm.idEnseignantDemandeur)) ?? "";
    const solutions: Solution[] = [{
      id: `P-${dm.idEnseignantDemandeur}`,
      type: depasse ? 'DEROGATION' : 'REAFFECTATION',
      description: `${nom} encadre « ${sujet.titre} »` + (t ? (depasse ? ` (capacité ${charge}/${t.capacite} dépassée)` : ` (${charge}/${t.capacite})`) : ' (non positionné sur la campagne)')
        + (ev.eligible ? '' : ' – hors de ses préférences'),
      changements: [{ idSujet: sujet.idSujet, idEnseignant: dm.idEnseignantDemandeur, titre: sujet.titre, tuteur: nom, score: ev.eligible ? ev.score : 0, derogation: depasse }],
      deltaScore: ev.eligible ? Math.round(ev.score * 100) / 100 : 0,
      depassements: depasse ? 1 : 0,
    }];
    return { dm, ctx, solutions };
  }
  const aff = await prisma.affectation.findUniqueOrThrow({ where: { idAffectation: dm.idAffectation! } });
  const courantes = await prisma.$queryRaw<{ id_sujet: number; id_enseignant: string; score: number }[]>`
    select a.id_sujet, a.id_enseignant, coalesce(a.score, 0)::float as score
    from public.affectation a join public.sujet_stage s using (id_sujet) where s.id_campagne = ${idCampagne} and a.est_courante`;
  const tuteurDe = new Map(courantes.map((x) => [x.id_sujet, x]));
  const sujet = ctx.sujets.find((s) => s.idSujet === aff.idSujet)!;
  const nomTuteur = (id: string) => ctx.tuteurs.find((t) => t.idEnseignant === id)?.nom ?? '—';
  const solutions: Solution[] = [];
  const scoreActuel = Number(aff.score ?? 0);

  if (dm.typeDemande === 1) {
    // Retrait : un autre tuteur prend le sujet
    for (const t of ctx.tuteurs) {
      if (t.idEnseignant === dm.idEnseignantDemandeur) continue;
      const ev = evaluer(ctx, sujet, t);
      if (!ev.eligible) continue;
      const charge = ch.get(t.idEnseignant)?.charge ?? 0;
      const depasse = charge + 1 > t.capacite;
      solutions.push({
        id: `R-${t.idEnseignant}`,
        type: depasse ? 'DEROGATION' : 'REAFFECTATION',
        description: `${t.nom} reprend « ${sujet.titre} »${depasse ? ` (capacité ${charge}/${t.capacite} dépassée)` : ` (${charge}/${t.capacite})`}`,
        changements: [{ idSujet: sujet.idSujet, idEnseignant: t.idEnseignant, titre: sujet.titre, tuteur: t.nom, score: ev.score, derogation: depasse }],
        deltaScore: Math.round((ev.score - scoreActuel) * 100) / 100,
        depassements: depasse ? 1 : 0,
      });
    }
  }
  // Échange direct avec un autre sujet (type 2 : le sujet demandé ; type 1 : tout sujet compatible)
  const demandeur = ctx.tuteurs.find((t) => t.idEnseignant === dm.idEnseignantDemandeur);
  const cibles = dm.typeDemande === 2 && dm.idSujetDemande ? [dm.idSujetDemande] : ctx.sujets.map((s) => s.idSujet).filter((x) => x !== sujet.idSujet);
  for (const idCible of cibles) {
    const cible = ctx.sujets.find((s) => s.idSujet === idCible);
    const autre = tuteurDe.get(idCible);
    if (!cible || !demandeur) continue;
    const evDemandeur = evaluer(ctx, cible, demandeur);
    if (!evDemandeur.eligible) continue;
    if (autre && autre.id_enseignant !== dm.idEnseignantDemandeur) {
      const tAutre = ctx.tuteurs.find((t) => t.idEnseignant === autre.id_enseignant);
      if (tAutre) {
        const evAutre = evaluer(ctx, sujet, tAutre);
        if (evAutre.eligible) {
          solutions.push({
            id: `E-${idCible}`,
            type: 'ECHANGE',
            description: `Échange : ${demandeur.nom} prend « ${cible.titre} », ${tAutre.nom} prend « ${sujet.titre} »`,
            changements: [
              { idSujet: cible.idSujet, idEnseignant: demandeur.idEnseignant, titre: cible.titre, tuteur: demandeur.nom, score: evDemandeur.score, derogation: false },
              { idSujet: sujet.idSujet, idEnseignant: tAutre.idEnseignant, titre: sujet.titre, tuteur: tAutre.nom, score: evAutre.score, derogation: false },
            ],
            deltaScore: Math.round((evDemandeur.score + evAutre.score - scoreActuel - autre.score) * 100) / 100,
            depassements: 0,
          });
        }
      }
    }
    if (dm.typeDemande === 2) {
      // Réaffectation : le demandeur prend le sujet demandé, son sujet va au meilleur tuteur disponible
      const meilleurs = ctx.tuteurs
        .filter((t) => t.idEnseignant !== dm.idEnseignantDemandeur)
        .map((t) => ({ t, ev: evaluer(ctx, sujet, t), charge: ch.get(t.idEnseignant)?.charge ?? 0 }))
        .filter((x) => x.ev.eligible && x.charge + 1 <= x.t.capacite)
        .sort((a, b) => b.ev.score - a.ev.score);
      const m = meilleurs[0];
      if (m) {
        const libere = autre && autre.id_enseignant !== dm.idEnseignantDemandeur ? ` (${nomTuteur(autre.id_enseignant)} perd ce sujet)` : '';
        solutions.push({
          id: `A-${idCible}-${m.t.idEnseignant}`,
          type: 'REAFFECTATION',
          description: `${demandeur.nom} prend « ${cible.titre} »${libere} ; ${m.t.nom} reprend « ${sujet.titre} »`,
          changements: [
            { idSujet: cible.idSujet, idEnseignant: demandeur.idEnseignant, titre: cible.titre, tuteur: demandeur.nom, score: evDemandeur.score, derogation: false },
            { idSujet: sujet.idSujet, idEnseignant: m.t.idEnseignant, titre: sujet.titre, tuteur: m.t.nom, score: m.ev.score, derogation: false },
          ],
          deltaScore: Math.round((evDemandeur.score + m.ev.score - scoreActuel - (autre?.score ?? 0)) * 100) / 100,
          depassements: 0,
        });
      }
    }
  }
  solutions.sort((a, b) => a.depassements - b.depassements || b.deltaScore - a.deltaScore);
  const recommandees = solutions.slice(0, 8).map((x) => ({ ...x, groupe: 'RECOMMANDEE' as const }));
  // Reste des tuteurs positionnés : l'un d'eux reprend le sujet contesté (hors préférences possible, dérogation si capacité dépassée)
  const dejaProposes = new Set(recommandees.flatMap((x) => x.changements.filter((c) => c.idSujet === sujet.idSujet && x.changements.length === 1).map((c) => c.idEnseignant)));
  const autres: Solution[] = ctx.tuteurs
    .filter((t) => t.idEnseignant !== dm.idEnseignantDemandeur && t.idEnseignant !== aff.idEnseignant && !dejaProposes.has(t.idEnseignant))
    .map((t) => {
      const ev = evaluer(ctx, sujet, t);
      const charge = ch.get(t.idEnseignant)?.charge ?? 0;
      const depasse = charge + 1 > t.capacite;
      const score = ev.eligible ? ev.score : 0;
      return {
        id: `R-${t.idEnseignant}`,
        type: depasse ? 'DEROGATION' as const : 'REAFFECTATION' as const,
        groupe: 'AUTRE' as const,
        description: `${t.nom} reprend « ${sujet.titre} » (${charge}/${t.capacite}${depasse ? ', capacité dépassée' : ''})${ev.eligible ? '' : ' – hors de ses préférences'}`,
        changements: [{ idSujet: sujet.idSujet, idEnseignant: t.idEnseignant, titre: sujet.titre, tuteur: t.nom, score, derogation: depasse }],
        deltaScore: Math.round((score - scoreActuel) * 100) / 100,
        depassements: depasse ? 1 : 0,
      };
    })
    .sort((a, b) => b.changements[0].score - a.changements[0].score || a.depassements - b.depassements);
  const liberation: Solution = {
    id: 'LIBERER',
    type: 'LIBERATION',
    groupe: 'LIBERATION',
    description: `Laisser « ${sujet.titre} » sans tuteur : il apparaît dans les sujets sans tuteur et les tuteurs peuvent se proposer pour l’encadrer`,
    changements: [],
    deltaScore: Math.round(-scoreActuel * 100) / 100,
    depassements: 0,
  };
  return { dm, ctx, solutions: [...recommandees, ...autres, liberation] };
}

campagnesRouter.get('/campagnes/:id/demandes/:idDemande/solutions', asyncHandler(async (req, res) => {
  const c = await campagneDuResponsable(idParam.parse(req.params.id), moi(req));
  const { solutions } = await simulerSolutions(c.idCampagne, idParam.parse(req.params.idDemande));
  res.json(solutions);
}));

campagnesRouter.post('/campagnes/:id/demandes/:idDemande/accepter', asyncHandler(async (req, res) => {
  const c = await campagneDuResponsable(idParam.parse(req.params.id), moi(req), 'DEMANDES');
  exigerStatut(c.statut, [4, 5], 'Traitement des demandes');
  const d = z.object({ idSolution: z.string(), commentaire: z.string().trim().max(1000).optional() }).parse(req.body);
  const { dm, ctx, solutions } = await simulerSolutions(c.idCampagne, idParam.parse(req.params.idDemande));
  if (dm.statut !== 0) throw new HttpError(409, 'Cette demande a déjà été traitée.');
  const sol = solutions.find((s) => s.id === d.idSolution);
  if (!sol) throw new HttpError(409, 'Cette solution n’est plus applicable : actualisez la liste.');
  const aff = dm.idAffectation ? await prisma.affectation.findUniqueOrThrow({ where: { idAffectation: dm.idAffectation } }) : null;
  if (dm.typeDemande === 3 && await prisma.affectation.findFirst({ where: { idSujet: dm.idSujetDemande!, estCourante: true } })) {
    throw new HttpError(409, 'Ce sujet a déjà un tuteur : refusez la proposition.');
  }

  if (sol.type === 'LIBERATION') {
    if (!aff) throw new HttpError(409, 'Solution non applicable.');
    const sujetLibere = await prisma.sujetStage.findUniqueOrThrow({ where: { idSujet: aff.idSujet } });
    await enTantQue(moi(req), async (tx) => {
      await tx.affectation.updateMany({ where: { idSujet: aff.idSujet, estCourante: true }, data: { estCourante: false, statut: 3 } });
      await tx.demandeModification.update({
        where: { idDemandeModification: dm.idDemandeModification },
        data: { statut: 1, idUtilisateurValideur: moi(req), dateTraitement: new Date(), commentaireTraitement: d.commentaire || sol.description },
      });
      await notifier(tx, [dm.idEnseignantDemandeur], 'DEMANDE_ACCEPTEE', 'Demande de modification acceptée',
        `Vous n’encadrez plus « ${sujetLibere.titre} ».`, c.idCampagne);
      const autresTuteurs = ctx.tuteurs.map((t) => t.idEnseignant).filter((x) => x !== dm.idEnseignantDemandeur);
      if (autresTuteurs.length) {
        await notifier(tx, autresTuteurs, 'SUJET_SANS_TUTEUR', 'Sujet sans tuteur',
          `Le sujet « ${sujetLibere.titre} » n’a plus de tuteur : vous pouvez proposer de l’encadrer depuis « Mes sujets affectés ».`, c.idCampagne);
      }
    });
    res.json({ message: 'Demande acceptée : le sujet est sans tuteur, les tuteurs peuvent se proposer.' });
    return;
  }

  await enTantQue(moi(req), async (tx) => {
    let resultante: number | null = null;
    for (const ch of sol.changements) {
      const id = await reaffecter(tx, ctx, c.idCampagne, ch.idSujet, ch.idEnseignant, 3, moi(req),
        ch.derogation ? `Demande de modification n° ${dm.idDemandeModification}${d.commentaire ? ` : ${d.commentaire}` : ''}` : null,
        ch.derogation);
      if (ch.idSujet === (dm.idSujetDemande ?? aff?.idSujet)) resultante = id;
      resultante ??= id;
    }
    await tx.demandeModification.update({
      where: { idDemandeModification: dm.idDemandeModification },
      data: { statut: 1, idUtilisateurValideur: moi(req), dateTraitement: new Date(), commentaireTraitement: d.commentaire || sol.description, idAffectationResultante: resultante },
    });
    const concernes = [dm.idEnseignantDemandeur, ...sol.changements.map((x) => x.idEnseignant)];
    await notifier(tx, concernes, 'DEMANDE_ACCEPTEE', 'Demande de modification acceptée', sol.description, c.idCampagne);
    if (dm.typeDemande === 3) {
      // Arbitrage : les autres propositions pour ce sujet sont refusées
      const autres = await tx.demandeModification.findMany({
        where: { typeDemande: 3, idSujetDemande: dm.idSujetDemande, statut: 0, NOT: { idDemandeModification: dm.idDemandeModification } },
      });
      if (autres.length) {
        await tx.demandeModification.updateMany({
          where: { idDemandeModification: { in: autres.map((x) => x.idDemandeModification) } },
          data: { statut: 2, idUtilisateurValideur: moi(req), dateTraitement: new Date(), commentaireTraitement: 'Sujet attribué à un autre tuteur.' },
        });
        await notifier(tx, autres.map((x) => x.idEnseignantDemandeur), 'DEMANDE_REFUSEE', 'Proposition d’encadrement non retenue',
          'Le sujet a été attribué à un autre tuteur.', c.idCampagne);
      }
    }
  });
  res.json({ message: 'Demande acceptée.' });
}));

campagnesRouter.post('/campagnes/:id/demandes/:idDemande/refuser', asyncHandler(async (req, res) => {
  const c = await campagneDuResponsable(idParam.parse(req.params.id), moi(req), 'DEMANDES');
  exigerStatut(c.statut, [4, 5], 'Traitement des demandes');
  const d = z.object({ commentaire: z.string().trim().min(3, 'Un commentaire est obligatoire.').max(1000) }).parse(req.body);
  const dm = await prisma.demandeModification.findUnique({ where: { idDemandeModification: idParam.parse(req.params.idDemande) } });
  if (!dm || dm.statut !== 0) throw new HttpError(409, 'Demande introuvable ou déjà traitée.');
  await enTantQue(moi(req), async (tx) => {
    await tx.demandeModification.update({
      where: { idDemandeModification: dm.idDemandeModification },
      data: { statut: 2, idUtilisateurValideur: moi(req), dateTraitement: new Date(), commentaireTraitement: d.commentaire },
    });
    if (dm.idAffectation) await tx.affectation.updateMany({ where: { idAffectation: dm.idAffectation, statut: 1 }, data: { statut: 0 } });
    await notifier(tx, [dm.idEnseignantDemandeur], 'DEMANDE_REFUSEE', 'Demande de modification refusée', d.commentaire, c.idCampagne);
  });
  res.json({ message: 'Demande refusée.' });
}));

// ---------------------------------------------------------------- Validation finale
async function controles(idCampagne: number) {
  const r = await prisma.$queryRaw<{ sans_tuteur: number; demandes: number; derogations: number; derogations_sans_motif: number; sujets: number }[]>`
    select
      (select count(*)::int from public.sujet_stage s where s.id_campagne = ${idCampagne} and s.statut in (2, 3)
         and not exists (select 1 from public.affectation a where a.id_sujet = s.id_sujet and a.est_courante)) as sans_tuteur,
      (select count(*)::int from public.demande_modification dm left join public.affectation a using (id_affectation)
         join public.sujet_stage s on s.id_sujet = coalesce(a.id_sujet, dm.id_sujet_demande) where s.id_campagne = ${idCampagne} and dm.statut = 0) as demandes,
      (select count(*)::int from public.affectation a join public.sujet_stage s using (id_sujet)
         where s.id_campagne = ${idCampagne} and a.est_courante and a.est_derogation_capacite) as derogations,
      (select count(*)::int from public.affectation a join public.sujet_stage s using (id_sujet)
         where s.id_campagne = ${idCampagne} and a.est_courante and a.est_derogation_capacite and coalesce(trim(a.motif_derogation), '') = '') as derogations_sans_motif,
      (select count(*)::int from public.sujet_stage s where s.id_campagne = ${idCampagne} and s.statut in (2, 3, 4)) as sujets`;
  const x = r[0];
  return {
    sujets: x.sujets,
    sujetsSansTuteur: x.sans_tuteur,
    demandesEnAttente: x.demandes,
    derogations: x.derogations,
    derogationsSansMotif: x.derogations_sans_motif,
    ok: x.sans_tuteur === 0 && x.demandes === 0 && x.derogations_sans_motif === 0 && x.sujets > 0,
  };
}

campagnesRouter.get('/campagnes/:id/validation', asyncHandler(async (req, res) => {
  const c = await campagneDuResponsable(idParam.parse(req.params.id), moi(req));
  res.json({ statut: c.statut, ...(await controles(c.idCampagne)) });
}));

campagnesRouter.post('/campagnes/:id/validation-finale', asyncHandler(async (req, res) => {
  const c = await campagneDuResponsable(idParam.parse(req.params.id), moi(req), 'VALIDATION_FINALE');
  exigerStatut(c.statut, [5], 'Validation finale');
  const k = await controles(c.idCampagne);
  if (!k.ok) throw new HttpError(409, 'Contrôle global non satisfait : chaque sujet doit avoir un tuteur et aucune demande ne doit être en attente.');
  await enTantQue(moi(req), async (tx) => {
    const maintenant = new Date();
    await tx.$executeRaw`
      update public.affectation a set statut = 2, date_validation = ${maintenant}, id_utilisateur_validation = ${moi(req)}::uuid
      from public.sujet_stage s where s.id_sujet = a.id_sujet and s.id_campagne = ${c.idCampagne} and a.est_courante`;
    await tx.sujetStage.updateMany({ where: { idCampagne: c.idCampagne, statut: { in: [2, 3] } }, data: { statut: 4 } });
    await tx.campagneStage.update({ where: { idCampagne: c.idCampagne }, data: { statut: 6, dateValidationFinale: maintenant } });
    const etudiants = await tx.$queryRaw<{ id_etudiant: string }[]>`
      select se.id_etudiant from public.sujet_etudiant se join public.sujet_stage s using (id_sujet)
      where s.id_campagne = ${c.idCampagne} and s.statut = 4`;
    await notifier(tx, etudiants.map((e) => e.id_etudiant), 'RESULTATS_PUBLIES', 'Votre tuteur est attribué',
      `Les résultats de « ${c.titre} » sont publiés : consultez « Mon tuteur ».`, c.idCampagne);
    await notifier(tx, await tuteursAffectes(tx, c.idCampagne), 'RESULTATS_PUBLIES', 'Affectations validées',
      `Les affectations de « ${c.titre} » sont définitives : vos stagiaires sont visibles dans « Mes sujets affectés ».`, c.idCampagne);
  });
  res.json({ message: 'Validation finale effectuée : résultats publiés.' });
}));

// ---------------------------------------------------------------- Bilans et indicateurs
campagnesRouter.get('/campagnes/:id/bilan', asyncHandler(async (req, res) => {
  const c = await campagneDuResponsable(idParam.parse(req.params.id), moi(req));
  const [ind, charge] = await Promise.all([
    prisma.$queryRaw<Record<string, number>[]>`
      select
        (select count(*)::int from public.sujet_stage s where s.id_campagne = ${c.idCampagne} and s.statut >= 1) as "sujets",
        (select count(*)::int from public.affectation a join public.sujet_stage s using (id_sujet) where s.id_campagne = ${c.idCampagne} and a.est_courante) as "affectes",
        (select count(*)::int from public.affectation a join public.sujet_stage s using (id_sujet) where s.id_campagne = ${c.idCampagne} and a.est_courante and a.origine <> 4 and a.rang_preference_satisfaite = 1) as "premiersChoix",
        (select count(*)::int from public.affectation a join public.sujet_stage s using (id_sujet) where s.id_campagne = ${c.idCampagne} and a.est_courante and a.origine <> 4 and a.rang_preference_satisfaite between 1 and 3) as "choix1a3",
        (select count(*)::int from public.sujet_stage s where s.id_campagne = ${c.idCampagne} and s.est_ajout_exceptionnel) as "ajoutsExceptionnels",
        (select count(*)::int from public.affectation a join public.sujet_stage s using (id_sujet) where s.id_campagne = ${c.idCampagne} and a.est_courante and a.origine = 4) as "affectationsExceptionnelles",
        (select count(*)::int from public.affectation a join public.sujet_stage s using (id_sujet) where s.id_campagne = ${c.idCampagne} and a.est_courante and a.est_derogation_capacite) as "derogations",
        (select count(*)::int from public.jeu_preferences_tuteur j where j.id_campagne = ${c.idCampagne}) as "tuteursPositionnes",
        (select count(*)::int from public.jeu_preferences_tuteur j where j.id_campagne = ${c.idCampagne} and j.date_validation is not null) as "tuteursValides",
        (select count(*)::int from public.demande_modification dm left join public.affectation a using (id_affectation) join public.sujet_stage s on s.id_sujet = coalesce(a.id_sujet, dm.id_sujet_demande) where s.id_campagne = ${c.idCampagne}) as "demandes",
        (select coalesce(avg(a.score), 0)::float from public.affectation a join public.sujet_stage s using (id_sujet) where s.id_campagne = ${c.idCampagne} and a.est_courante) as "scoreMoyen"`,
    prisma.$queryRaw`
      select u.prenom || ' ' || u.nom as tuteur, u.email, j.nombre_max_sujets as capacite,
             (select count(*)::int from public.affectation a join public.sujet_stage s using (id_sujet)
                where s.id_campagne = j.id_campagne and a.est_courante and a.id_enseignant = j.id_enseignant) as charge,
             (select count(*)::int from public.affectation a join public.sujet_stage s using (id_sujet)
                where s.id_campagne = j.id_campagne and a.est_courante and a.id_enseignant = j.id_enseignant and a.est_derogation_capacite) as derogations,
             case when j.date_validation is null then 'Brouillon' when j.date_figeage is null then 'Validé' else 'Figé' end as positionnement
      from public.jeu_preferences_tuteur j join public.utilisateur u on u.id_utilisateur = j.id_enseignant
      where j.id_campagne = ${c.idCampagne}
      order by u.nom`,
  ]);
  res.json({ campagne: { titre: c.titre, statut: c.statut }, indicateurs: ind[0], charges: charge });
}));

// ---------------------------------------------------------------- Étudiants et enseignants
/** Fiches modifiables : étudiants (toutes formations) et enseignants — responsable de stage */
campagnesRouter.get('/etudiants/:id', asyncHandler(async (req, res) => {
  exigerResponsableStage(req);
  res.json(await ficheEtudiant(z.string().uuid().parse(req.params.id)));
}));
campagnesRouter.put('/etudiants/:id', asyncHandler(async (req, res) => {
  exigerResponsableStage(req);
  res.json(await modifierEtudiant(req.utilisateur!.id, z.string().uuid().parse(req.params.id), req.body, null));
}));
campagnesRouter.get('/enseignants/:id', asyncHandler(async (req, res) => {
  exigerResponsableStage(req);
  res.json(await ficheEnseignant(z.string().uuid().parse(req.params.id)));
}));
campagnesRouter.put('/enseignants/:id', asyncHandler(async (req, res) => {
  exigerResponsableStage(req);
  res.json(await modifierEnseignant(req.utilisateur!.id, z.string().uuid().parse(req.params.id), req.body));
}));

campagnesRouter.get('/personnes', asyncHandler(async (req, res) => {
  exigerResponsableStage(req);
  const [enseignants, etudiants, periodes, formations] = await Promise.all([
    prisma.$queryRaw`
      select u.id_utilisateur as id, u.prenom, u.nom, u.email, u.est_actif as "estActif", e.departement, e.bureau,
             (select string_agg(r.libelle, ', ' order by r.id_role) from public.utilisateur_role ur join public.role r using (id_role)
                where ur.id_utilisateur = u.id_utilisateur) as roles,
             coalesce((select array_agg(distinct r.code) from public.utilisateur_role ur join public.role r using (id_role)
                where ur.id_utilisateur = u.id_utilisateur), '{}') as "codesRoles",
             coalesce((select json_agg(json_build_object('id', f.id_formation, 'libelle', f.libelle) order by f.libelle)
                from public.referent_formation rf join public.formation f on f.id_formation = rf.id_formation
                where rf.id_enseignant = e.id_enseignant and rf.date_debut <= current_date
                  and (rf.date_fin is null or rf.date_fin >= current_date)), '[]') as "formationsReferent",
             coalesce((select array_agg(distinct c.id_periode_academique) from public.jeu_preferences_tuteur j
                join public.campagne_stage c on c.id_campagne = j.id_campagne where j.id_enseignant = e.id_enseignant), '{}') as "periodesTuteur"
      from public.enseignant e join public.utilisateur u on u.id_utilisateur = e.id_enseignant
      order by u.nom, u.prenom`,
    prisma.$queryRaw`
      select u.id_utilisateur as id, u.prenom, u.nom, u.email, u.est_actif as "estActif", e.numero_etudiant as "numeroEtudiant",
             e.id_formation as "idFormation", f.libelle as formation, e.id_niveau_formation as "idNiveauFormation", nc.libelle as niveau,
             nf.libelle as "dernierNiveau",
             coalesce((select array_agg(rf.id_enseignant) from public.referent_formation rf where rf.id_formation = e.id_formation
                and rf.date_debut <= current_date and (rf.date_fin is null or rf.date_fin >= current_date)), '{}') as "idsReferents",
             coalesce((select json_agg(json_build_object('idPeriode', c.id_periode_academique, 'periode', p.libelle, 'campagne', c.titre,
                       'titre', st.titre, 'idTuteur', a.id_enseignant, 'tuteur', ut.prenom || ' ' || ut.nom)
                       order by c.date_ouverture_soumission desc)
                from public.sujet_etudiant se join public.sujet_stage st on st.id_sujet = se.id_sujet
                join public.campagne_stage c on c.id_campagne = st.id_campagne
                join public.periode_academique p on p.id_periode_academique = c.id_periode_academique
                left join public.affectation a on a.id_sujet = st.id_sujet and a.est_courante
                left join public.utilisateur ut on ut.id_utilisateur = a.id_enseignant
                where se.id_etudiant = e.id_etudiant), '[]') as sujets
      from public.etudiant e
      join public.utilisateur u on u.id_utilisateur = e.id_etudiant
      join public.formation f on f.id_formation = e.id_formation
      left join public.niveau_formation nf on nf.id_niveau_formation = e.id_dernier_niveau_formation
      left join public.niveau_formation nc on nc.id_niveau_formation = e.id_niveau_formation
      order by u.nom, u.prenom`,
    prisma.periodeAcademique.findMany({ orderBy: [{ dateDebut: 'desc' }, { libelle: 'asc' }] }),
    prisma.formation.findMany({ include: { niveaux: { orderBy: { code: 'asc' } } }, orderBy: { libelle: 'asc' } }),
  ]);
  res.json(jsonSafe({
    enseignants, etudiants,
    periodes: periodes.map((p) => ({ id: p.idPeriodeAcademique, libelle: p.libelle })),
    formations: formations.map((f) => ({ id: f.idFormation, libelle: f.libelle, niveaux: f.niveaux.map((n) => ({ id: n.idNiveauFormation, libelle: n.libelle })) })),
  }));
}));

/** Tuteurs positionnés (non retirés) d'une campagne. */
async function tuteursPositionnes(tx: Prisma.TransactionClient, idCampagne: number): Promise<string[]> {
  const l = await tx.jeuPreferencesTuteur.findMany({ where: { idCampagne, dateRetrait: null }, select: { idEnseignant: true } });
  return l.map((j) => j.idEnseignant);
}

/** À l'ouverture de la validation : les tuteurs positionnés sont prévenus des sujets restés sans tuteur. */
async function notifierSujetsSansTuteur(tx: Prisma.TransactionClient, idCampagne: number, titre: string): Promise<void> {
  const l = await tx.$queryRaw<{ n: number }[]>`select count(*)::int as n from public.sujet_stage s
    where s.id_campagne = ${idCampagne} and s.statut = 2
      and not exists (select 1 from public.affectation a where a.id_sujet = s.id_sujet and a.est_courante)`;
  const n = l[0]?.n ?? 0;
  if (!n) return;
  await notifier(tx, await tuteursPositionnes(tx, idCampagne), 'SUJET_SANS_TUTEUR', 'Sujets sans tuteur',
    `« ${titre} » : ${n} sujet(s) sans tuteur après le calcul. Proposez-vous pour l’encadrer depuis « Mes sujets affectés ».`, idCampagne);
}
