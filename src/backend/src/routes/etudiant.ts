import { Router } from 'express';
import { z } from 'zod';
import { prisma, enTantQue } from '../lib/prisma';
import { HttpError, asyncHandler } from '../lib/http';
import { notifier } from '../lib/notifications';
import { donneesSujet, resoudreSecteur, sujetSchema } from '../lib/sujets';
import { niveauDuSujet, niveauxDeCampagne } from '../lib/campagnes';

/**
 * Espace étudiant (spécifications § 4.5, § 1.2 et § 3.2.4) : ma campagne, mon sujet (seul ou en binôme),
 * suivi du dossier, mon tuteur (après validation finale uniquement), aide et contacts.
 * Un étudiant ne voit jamais les sujets ni les affectations des autres étudiants.
 */
export const etudiantRouter = Router();

const idParam = z.coerce.number().int().positive();
const moi = (req: { utilisateur?: { id: string } }) => req.utilisateur!.id;

async function monProfil(id: string) {
  const e = await prisma.etudiant.findUnique({ where: { idEtudiant: id } });
  if (!e) throw new HttpError(403, 'Profil étudiant introuvable.');
  return e;
}

/** Campagne ouverte (statut ≥ 1) d'un niveau de la formation de l'étudiant. */
async function maCampagne(idCampagne: number, idFormation: number) {
  const c = await prisma.campagneStage.findUnique({ where: { idCampagne } });
  if (!c || c.statut < 1) throw new HttpError(404, 'Campagne introuvable.');
  if (!(await niveauxDeCampagne(idCampagne)).some((n) => n.idFormation === idFormation)) {
    throw new HttpError(403, 'Cette campagne ne concerne pas votre formation.');
  }
  return c;
}

function exigerSoumissionOuverte(statut: number): void {
  if (statut === 7) throw new HttpError(409, 'Cette campagne a été annulée : il n’est plus possible de déposer ou de modifier un sujet.');
}

etudiantRouter.get('/campagnes', asyncHandler(async (req, res) => {
  const e = await monProfil(moi(req));
  res.json(await prisma.$queryRaw`
    select c.id_campagne as "idCampagne", c.titre, c.statut, c.motif_annulation as "motifAnnulation", c.statut_avant_annulation as "statutAvantAnnulation", c.date_annulation as "dateAnnulation",
           (select string_agg(n.libelle, ', ' order by n.code) from public.campagne_niveau cn join public.niveau_formation n using (id_niveau_formation)
              where cn.id_campagne = c.id_campagne and n.id_formation = ${e.idFormation}) as niveau, p.libelle as periode,
           c.date_ouverture_soumission as "dateOuvertureSoumission", c.date_cloture_soumission as "dateClotureSoumission",
           c.date_lancement_affectation as "dateLancementAffectation",
           c.date_ouverture_validation_tuteurs as "dateOuvertureValidationTuteurs",
           c.date_cloture_validation_tuteurs as "dateClotureValidationTuteurs",
           c.date_validation_finale as "dateValidationFinale",
           s.id_sujet as "idSujet", s.titre as "titreSujet", s.statut as "statutSujet"
    from public.campagne_stage c
    join public.periode_academique p on p.id_periode_academique = c.id_periode_academique
    left join public.sujet_etudiant se on se.id_campagne = c.id_campagne and se.id_etudiant = ${e.idEtudiant}::uuid
    left join public.sujet_stage s on s.id_sujet = se.id_sujet
    where c.statut >= 1 and public.campagne_couvre_formation(c.id_campagne, ${e.idFormation}::int)
    order by (c.statut >= 6), c.date_ouverture_soumission desc`);
}));

/** Référentiels actifs proposés dans le formulaire « Mon sujet de stage ». */
etudiantRouter.get('/referentiels', asyncHandler(async (_req, res) => {
  const [types, domaines, secteurs] = await Promise.all([
    prisma.typeStage.findMany({ where: { estActif: true }, orderBy: { libelle: 'asc' } }),
    prisma.domaineSujet.findMany({ where: { estActif: true }, orderBy: { libelle: 'asc' } }),
    prisma.secteurActivite.findMany({ where: { estActif: true }, orderBy: { libelle: 'asc' } }),
  ]);
  res.json({ types, domaines, secteurs });
}));

async function sujetDetail(idSujet: number, idEtudiant: string) {
  const s = await prisma.sujetStage.findUnique({ where: { idSujet } });
  if (!s) throw new HttpError(404, 'Sujet introuvable.');
  const stagiaires = await prisma.$queryRaw<{ id_etudiant: string; numero: number; nom: string; email: string; confirme: boolean }[]>`
    select se.id_etudiant, se.numero_stagiaire as numero, u.prenom || ' ' || u.nom as nom, u.email, se.date_confirmation is not null as confirme
    from public.sujet_etudiant se join public.utilisateur u on u.id_utilisateur = se.id_etudiant
    where se.id_sujet = ${idSujet} order by se.numero_stagiaire`;
  const moiStagiaire = stagiaires.find((x) => x.id_etudiant === idEtudiant);
  if (!moiStagiaire) throw new HttpError(403, 'Vous n’êtes pas rattaché à ce sujet.');
  return {
    ...s,
    monNumero: moiStagiaire.numero,
    jeSuisConfirme: moiStagiaire.confirme,
    stagiaires: stagiaires.map((x) => ({ numero: x.numero, nom: x.nom, email: x.email, confirme: x.confirme })),
  };
}

etudiantRouter.get('/campagnes/:id/sujet', asyncHandler(async (req, res) => {
  const e = await monProfil(moi(req));
  const c = await maCampagne(idParam.parse(req.params.id), e.idFormation);
  const lien = await prisma.sujetEtudiant.findFirst({ where: { idCampagne: c.idCampagne, idEtudiant: e.idEtudiant } });
  // Niveaux proposés à l'étudiant : ceux de la campagne pour sa formation (choix demandé s'il y en a plusieurs)
  const niveaux = (await niveauxDeCampagne(c.idCampagne)).filter((n) => n.idFormation === e.idFormation)
    .map((n) => ({ idNiveauFormation: n.idNiveauFormation, libelle: n.libelle }));
  res.json({
    campagne: { idCampagne: c.idCampagne, titre: c.titre, statut: c.statut, niveaux },
    sujet: lien ? await sujetDetail(lien.idSujet, e.idEtudiant) : null,
  });
}));


/** Dépôt du sujet : l'étudiant est rattaché automatiquement comme stagiaire 1 (trigger). */
etudiantRouter.post('/campagnes/:id/sujet', asyncHandler(async (req, res) => {
  const e = await monProfil(moi(req));
  const c = await maCampagne(idParam.parse(req.params.id), e.idFormation);
  exigerSoumissionOuverte(c.statut);
  if (c.statut !== 1) throw new HttpError(409, 'La soumission des sujets est fermée pour cette campagne.');
  if (await prisma.sujetEtudiant.findFirst({ where: { idCampagne: c.idCampagne, idEtudiant: e.idEtudiant } })) {
    throw new HttpError(409, 'Vous avez déjà un sujet dans cette campagne.');
  }
  const d = sujetSchema.parse(req.body);
  const idNiveau = await niveauDuSujet(c.idCampagne, e.idFormation, z.number().int().positive().nullable().optional().parse(req.body?.idNiveauFormation));
  const s = await enTantQue(moi(req), async (tx) => {
    const idSecteur = await resoudreSecteur(tx, d, moi(req));
    return tx.sujetStage.create({
      data: { ...donneesSujet(d, idSecteur), idCampagne: c.idCampagne, statut: 0, idNiveauFormation: idNiveau, idUtilisateurCreation: moi(req) },
    });
  });
  res.status(201).json(await sujetDetail(s.idSujet, e.idEtudiant));
}));

/** Modification pendant la soumission ouverte : les confirmations sont annulées (le sujet repasse en brouillon). */
etudiantRouter.put('/sujets/:id', asyncHandler(async (req, res) => {
  const e = await monProfil(moi(req));
  const actuel = await sujetDetail(idParam.parse(req.params.id), e.idEtudiant);
  const c = await maCampagne(actuel.idCampagne, e.idFormation);
  exigerSoumissionOuverte(c.statut);
  if (c.statut !== 1) throw new HttpError(409, 'Le sujet n’est plus modifiable : la soumission est clôturée.');
  const d = sujetSchema.parse(req.body);
  if (d.nombreStagiaires === 1 && actuel.stagiaires.length === 2) {
    throw new HttpError(409, 'Retirez d’abord le stagiaire 2 avant de passer le sujet à un seul stagiaire.');
  }
  const choisi = z.number().int().positive().nullable().optional().parse(req.body?.idNiveauFormation);
  const idNiveau = actuel.monNumero === 1 && choisi ? await niveauDuSujet(c.idCampagne, e.idFormation, choisi) : undefined;
  await enTantQue(moi(req), async (tx) => {
    const idSecteur = await resoudreSecteur(tx, d, moi(req));
    await tx.sujetStage.update({ where: { idSujet: actuel.idSujet }, data: { ...donneesSujet(d, idSecteur), statut: 0, idUtilisateurModification: moi(req), ...(idNiveau ? { idNiveauFormation: idNiveau } : {}) } });
    await tx.sujetEtudiant.updateMany({ where: { idSujet: actuel.idSujet }, data: { dateConfirmation: null } });
  });
  res.json(await sujetDetail(actuel.idSujet, e.idEtudiant));
}));

/** Confirmation / soumission par l'étudiant : le sujet passe à « Soumis » quand tous les stagiaires ont confirmé. */
etudiantRouter.post('/sujets/:id/soumettre', asyncHandler(async (req, res) => {
  const e = await monProfil(moi(req));
  const actuel = await sujetDetail(idParam.parse(req.params.id), e.idEtudiant);
  const c = await maCampagne(actuel.idCampagne, e.idFormation);
  exigerSoumissionOuverte(c.statut);
  if (actuel.statut >= 1) throw new HttpError(409, 'Ce sujet est déjà soumis.');
  if (actuel.jeSuisConfirme) throw new HttpError(409, 'Vous avez déjà confirmé ce sujet : il sera soumis dès que votre binôme aura confirmé à son tour.');
  await enTantQue(moi(req), async (tx) => {
    const r = await tx.$queryRaw<{ statut: number }[]>`select public.soumettre_sujet(${actuel.idSujet}::int)::int as statut`;
    const autres = await tx.sujetEtudiant.findMany({ where: { idSujet: actuel.idSujet, NOT: { idEtudiant: e.idEtudiant } } });
    await notifier(tx, autres.map((x) => x.idEtudiant), 'SUJET_CONFIRME',
      r[0].statut === 1 ? 'Sujet soumis' : 'Votre binôme a confirmé',
      r[0].statut === 1 ? `Le sujet « ${actuel.titre} » est soumis.` : `Votre binôme a confirmé le sujet « ${actuel.titre} » : confirmez à votre tour.`,
      c.idCampagne);
    if (r[0].statut === 1) {
      await notifier(tx, [e.idEtudiant], 'SUJET_SOUMIS', 'Sujet soumis', `Le sujet « ${actuel.titre} » est soumis.`, c.idCampagne);
    }
  });
  res.json(await sujetDetail(actuel.idSujet, e.idEtudiant));
}));

/** Rattachement du stagiaire 2 à partir du numéro du sujet communiqué par le stagiaire 1. */
etudiantRouter.post('/campagnes/:id/rattacher', asyncHandler(async (req, res) => {
  const e = await monProfil(moi(req));
  const c = await maCampagne(idParam.parse(req.params.id), e.idFormation);
  exigerSoumissionOuverte(c.statut);
  const { code } = z.object({ code: z.string().trim().min(4).max(20) }).parse(req.body);
  const sujet = await prisma.sujetStage.findUnique({ where: { codeSujet: code.toUpperCase() } });
  if (!sujet || sujet.idCampagne !== c.idCampagne) throw new HttpError(404, 'Aucun sujet de cette campagne ne correspond à ce numéro.');
  await enTantQue(moi(req), async (tx) => {
    await tx.$queryRaw`select public.rattacher_sujet(${code}::text)`;
    const s1 = await tx.sujetEtudiant.findMany({ where: { idSujet: sujet.idSujet, numeroStagiaire: 1 } });
    await notifier(tx, s1.map((x) => x.idEtudiant), 'BINOME_RATTACHE', 'Votre binôme s’est rattaché',
      `Votre binôme s’est rattaché au sujet « ${sujet.titre} ».`, c.idCampagne);
  });
  res.status(201).json(await sujetDetail(sujet.idSujet, e.idEtudiant));
}));

/**
 * Stagiaire 1 : supprime le sujet (ou retire le stagiaire 2 avec ?binome=1).
 * Stagiaire 2 : se retire du sujet. Uniquement pendant la soumission ouverte.
 */
etudiantRouter.delete('/sujets/:id', asyncHandler(async (req, res) => {
  const e = await monProfil(moi(req));
  const actuel = await sujetDetail(idParam.parse(req.params.id), e.idEtudiant);
  const c = await maCampagne(actuel.idCampagne, e.idFormation);
  exigerSoumissionOuverte(c.statut);
  if (c.statut !== 1) throw new HttpError(409, 'La soumission est clôturée.');
  const retirerBinome = req.query['binome'] === '1';
  await enTantQue(moi(req), async (tx) => {
    if (actuel.monNumero === 2) {
      await tx.sujetEtudiant.delete({ where: { idSujet_idEtudiant: { idSujet: actuel.idSujet, idEtudiant: e.idEtudiant } } });
    } else if (retirerBinome) {
      await tx.sujetEtudiant.deleteMany({ where: { idSujet: actuel.idSujet, numeroStagiaire: 2 } });
    } else {
      await tx.sujetStage.delete({ where: { idSujet: actuel.idSujet } });
    }
  });
  res.json({ ok: true });
}));

/** Mon tuteur : uniquement après la validation finale de la campagne (§ 1.2). */
etudiantRouter.get('/campagnes/:id/tuteur', asyncHandler(async (req, res) => {
  const e = await monProfil(moi(req));
  const c = await maCampagne(idParam.parse(req.params.id), e.idFormation);
  if (c.statut !== 6) {
    res.json({ publie: false, tuteur: null });
    return;
  }
  const t = await prisma.$queryRaw<Record<string, unknown>[]>`
    select u.prenom, u.nom, u.email, u.telephone, en.departement, en.bureau, s.titre as sujet, a.date_validation as "dateValidation"
    from public.sujet_etudiant se
    join public.sujet_stage s on s.id_sujet = se.id_sujet
    join public.affectation a on a.id_sujet = s.id_sujet and a.est_courante and a.statut = 2
    join public.utilisateur u on u.id_utilisateur = a.id_enseignant
    left join public.enseignant en on en.id_enseignant = a.id_enseignant
    where se.id_campagne = ${c.idCampagne} and se.id_etudiant = ${e.idEtudiant}::uuid`;
  res.json({ publie: true, tuteur: t[0] ?? null });
}));

/** Aide et contacts : responsables de mes campagnes et référents de ma formation. */
etudiantRouter.get('/aide', asyncHandler(async (req, res) => {
  const e = await monProfil(moi(req));
  const [responsables, referents] = await Promise.all([
    prisma.$queryRaw`
      select distinct c.titre as campagne, u.prenom || ' ' || u.nom as nom, u.email, u.telephone
      from public.campagne_stage c
      join public.utilisateur u on u.id_utilisateur = c.id_responsable
      where c.statut >= 1 and public.campagne_couvre_formation(c.id_campagne, ${e.idFormation}::int)`,
    prisma.$queryRaw`
      select u.prenom || ' ' || u.nom as nom, u.email, u.telephone, f.libelle as formation
      from public.referent_formation r
      join public.utilisateur u on u.id_utilisateur = r.id_enseignant
      join public.formation f on f.id_formation = r.id_formation
      where r.id_formation = ${e.idFormation} and r.date_debut <= current_date and (r.date_fin is null or r.date_fin >= current_date)`,
  ]);
  res.json({ responsables, referents });
}));
