import { Router } from 'express';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma, enTantQue } from '../lib/prisma';
import { HttpError, asyncHandler } from '../lib/http';
import { supabaseAdmin } from '../lib/supabase';
import { ficheEtudiant, modifierEtudiant } from '../lib/personnes';
import { envoyerModele } from '../lib/mail';
import { creerCompte, definirRoles, envoyerLienMotDePasse, synchroniserActivation } from '../lib/comptes';

/**
 * Espace référent de formation — spécifications § 1.3, § 2.3 et § 3.2.3.4 à 3.2.3.6.
 * Le référent ne voit que les demandes et les étudiants des formations dont il est référent actif.
 */
export const referentRouter = Router();

/** Formations dont l'utilisateur est référent à la date du jour. */
async function formationsDuReferent(idEnseignant: string): Promise<number[]> {
  const aujourdhui = new Date(new Date().toISOString().slice(0, 10));
  const refs = await prisma.referentFormation.findMany({
    where: {
      idEnseignant,
      dateDebut: { lte: aujourdhui },
      OR: [{ dateFin: null }, { dateFin: { gte: aujourdhui } }],
    },
    select: { idFormation: true },
  });
  return refs.map((r) => r.idFormation);
}

const includeDemande = {
  niveau: { include: { formation: true } },
  valideur: { include: { utilisateur: { select: { prenom: true, nom: true } } } },
} as const;

type DemandeDetail = Prisma.DemandeInscriptionGetPayload<{ include: typeof includeDemande }>;

function versDto(d: DemandeDetail) {
  return {
    idDemande: d.idDemandeInscription,
    prenom: d.prenom,
    nom: d.nom,
    email: d.email,
    numeroEtudiant: d.numeroEtudiant,
    formation: d.niveau.formation.libelle,
    niveau: d.niveau.libelle,
    statut: d.statut,
    dateSoumission: d.dateSoumission,
    dateTraitement: d.dateTraitement,
    motifRefus: d.motifRefus,
    valideur: d.valideur ? `${d.valideur.utilisateur.prenom} ${d.valideur.utilisateur.nom}` : null,
  };
}

/** GET /api/referent/formations : formations dont l'utilisateur est référent */
referentRouter.get('/formations', asyncHandler(async (req, res) => {
  const ids = await formationsDuReferent(req.utilisateur!.id);
  res.json(await prisma.formation.findMany({ where: { idFormation: { in: ids } }, orderBy: { libelle: 'asc' } }));
}));

/** GET /api/referent/demandes?statut=0|1|2 (0 par défaut ; « traitees » = 1 et 2) */
referentRouter.get('/demandes', asyncHandler(async (req, res) => {
  const q = z.object({ statut: z.enum(['0', 'traitees']).default('0') }).parse(req.query);
  const ids = await formationsDuReferent(req.utilisateur!.id);
  const demandes = await prisma.demandeInscription.findMany({
    where: {
      niveau: { idFormation: { in: ids } },
      statut: q.statut === '0' ? 0 : { in: [1, 2] },
    },
    include: includeDemande,
    orderBy: q.statut === '0' ? { dateSoumission: 'asc' } : { dateTraitement: 'desc' },
  });
  res.json(demandes.map(versDto));
}));

/** Charge une demande en attente d'une formation du référent connecté. */
async function demandeATraiter(idDemande: number, idReferent: string) {
  const d = await prisma.demandeInscription.findUnique({ where: { idDemandeInscription: idDemande }, include: includeDemande });
  if (!d) throw new HttpError(404, 'Demande introuvable.');
  const ids = await formationsDuReferent(idReferent);
  if (!ids.includes(d.niveau.idFormation)) throw new HttpError(403, 'Vous n’êtes pas référent de cette formation.');
  if (d.statut !== 0) throw new HttpError(409, 'Cette demande a déjà été traitée.');
  return d;
}

/**
 * POST /api/referent/demandes/:id/accepter
 * Crée le compte Supabase Auth (invitation : l'étudiant définit son mot de passe), le profil étudiant
 * (formation du niveau demandé, dernier niveau vide), le rôle ÉTUDIANT, et clôt la demande.
 */
referentRouter.post('/demandes/:id/accepter', asyncHandler(async (req, res) => {
  const idReferent = req.utilisateur!.id;
  const d = await demandeATraiter(z.coerce.number().int().positive().parse(req.params.id), idReferent);

  if (await prisma.utilisateur.findFirst({ where: { email: { equals: d.email, mode: 'insensitive' } } })) {
    throw new HttpError(409, 'Un compte existe déjà avec cet e-mail : refusez la demande en indiquant ce motif.');
  }
  if (await prisma.etudiant.findUnique({ where: { numeroEtudiant: d.numeroEtudiant } })) {
    throw new HttpError(409, 'Ce numéro étudiant est déjà associé à un compte : refusez la demande en indiquant ce motif.');
  }

  const compte = await creerCompte(d.email, d.prenom, d.nom);
  const idUtilisateur = compte.id;
  try {
    await enTantQue(idReferent, async (tx) => {
      await tx.etudiant.create({
        data: { idEtudiant: idUtilisateur, numeroEtudiant: d.numeroEtudiant, idFormation: d.niveau.idFormation },
      });
      await definirRoles(tx, idUtilisateur, ['ETUDIANT']);
      const maj = await tx.demandeInscription.updateMany({
        where: { idDemandeInscription: d.idDemandeInscription, statut: 0 },
        data: { statut: 1, idEnseignantValideur: idReferent, dateTraitement: new Date(), idUtilisateurCree: idUtilisateur },
      });
      if (maj.count !== 1) throw new HttpError(409, 'Cette demande a déjà été traitée.');
    });
  } catch (e) {
    // Pas de compte orphelin : on annule la création du compte Auth
    await supabaseAdmin.auth.admin.deleteUser(idUtilisateur).catch(() => undefined);
    throw e;
  }
  if (compte.emailEnvoye) {
    res.json({ message: `Compte créé : invitation envoyée à ${d.email}.`, emailEnvoye: true });
  } else {
    res.json({
      message: `Compte créé, mais l'e-mail n'a pas pu être envoyé à ${d.email} (${compte.erreurEmail}). `
        + 'Renvoyez le lien plus tard depuis « Étudiants de ma formation ».',
      emailEnvoye: false,
    });
  }
}));

/** POST /api/referent/demandes/:id/refuser { motif } : le motif est obligatoire */
referentRouter.post('/demandes/:id/refuser', asyncHandler(async (req, res) => {
  const idReferent = req.utilisateur!.id;
  const { motif } = z.object({ motif: z.string().trim().min(3, 'Le motif est obligatoire.').max(500) }).parse(req.body);
  const d = await demandeATraiter(z.coerce.number().int().positive().parse(req.params.id), idReferent);
  await enTantQue(idReferent, async (tx) => {
    const maj = await tx.demandeInscription.updateMany({
      where: { idDemandeInscription: d.idDemandeInscription, statut: 0 },
      data: { statut: 2, motifRefus: motif, idEnseignantValideur: idReferent, dateTraitement: new Date() },
    });
    if (maj.count !== 1) throw new HttpError(409, 'Cette demande a déjà été traitée.');
  });
  // E-mail d'information à l'étudiant (si un serveur SMTP est actif) ; un échec ne bloque pas le refus
  let information = '';
  try {
    const envoye = await envoyerModele('REFUS_INSCRIPTION', d.email, {
      prenom: d.prenom, nom: d.nom, formation: d.niveau.formation?.libelle ?? d.niveau.libelle, motif,
    });
    information = envoye ? ` L'étudiant a été prévenu par e-mail (${d.email}).` : '';
  } catch (e) {
    information = ` L'e-mail d'information n'a pas pu être envoyé (${(e as Error).message}).`;
  }
  res.json({ message: `Demande refusée.${information}` });
}));

interface LigneEtudiant {
  id_etudiant: string;
  prenom: string;
  nom: string;
  email: string;
  est_actif: boolean;
  numero_etudiant: string;
  formation: string;
  dernier_niveau: string | null;
  sujet: string | null;
  statut_sujet: number | null;
}

/**
 * GET /api/referent/etudiants : étudiants des formations du référent, avec leur dernier niveau connu
 * (renseigné seulement après un premier sujet soumis) et leur sujet le plus récent.
 */
referentRouter.get('/etudiants', asyncHandler(async (req, res) => {
  const ids = await formationsDuReferent(req.utilisateur!.id);
  if (!ids.length) {
    res.json([]);
    return;
  }
  const lignes = await prisma.$queryRaw<LigneEtudiant[]>`
    select e.id_etudiant, u.prenom, u.nom, u.email, u.est_actif, e.numero_etudiant,
           f.libelle as formation, nf.libelle as dernier_niveau, s.titre as sujet, s.statut::int as statut_sujet
    from public.etudiant e
    join public.utilisateur u on u.id_utilisateur = e.id_etudiant
    join public.formation f on f.id_formation = e.id_formation
    left join public.niveau_formation nf on nf.id_niveau_formation = e.id_dernier_niveau_formation
    left join lateral (
      select st.titre, st.statut
      from public.sujet_etudiant se
      join public.sujet_stage st on st.id_sujet = se.id_sujet
      join public.campagne_stage c on c.id_campagne = st.id_campagne
      where se.id_etudiant = e.id_etudiant
      order by c.date_ouverture_soumission desc, c.id_campagne desc
      limit 1
    ) s on true
    where e.id_formation in (${Prisma.join(ids)})
    order by u.nom, u.prenom`;
  res.json(lignes.map((l) => ({
    id: l.id_etudiant,
    prenom: l.prenom,
    nom: l.nom,
    email: l.email,
    estActif: l.est_actif,
    numeroEtudiant: l.numero_etudiant,
    formation: l.formation,
    dernierNiveau: l.dernier_niveau,
    sujet: l.sujet,
    statutSujet: l.statut_sujet,
  })));
}));

/** GET /api/referent/etudiants/:id/fiche : données modifiables d'un étudiant de ses formations */
referentRouter.get('/etudiants/:id/fiche', asyncHandler(async (req, res) => {
  const id = z.string().uuid().parse(req.params.id);
  const fiche = await ficheEtudiant(id);
  if (!(await formationsDuReferent(req.utilisateur!.id)).includes(fiche.idFormation)) {
    throw new HttpError(403, 'Cet étudiant n’appartient pas à vos formations.');
  }
  res.json(fiche);
}));

/** PUT /api/referent/etudiants/:id : modifie les données d'un étudiant de ses formations */
referentRouter.put('/etudiants/:id', asyncHandler(async (req, res) => {
  const id = z.string().uuid().parse(req.params.id);
  res.json(await modifierEtudiant(req.utilisateur!.id, id, req.body, await formationsDuReferent(req.utilisateur!.id)));
}));

/** POST /api/referent/etudiants/:id/lien-mot-de-passe : renvoie à l'étudiant le lien pour définir son mot de passe */
referentRouter.post('/etudiants/:id/lien-mot-de-passe', asyncHandler(async (req, res) => {
  const id = z.string().uuid().parse(req.params.id);
  const etu = await prisma.etudiant.findUnique({ where: { idEtudiant: id }, include: { utilisateur: true } });
  if (!etu) throw new HttpError(404, 'Étudiant introuvable.');
  if (!(await formationsDuReferent(req.utilisateur!.id)).includes(etu.idFormation)) {
    throw new HttpError(403, 'Cet étudiant n’appartient pas à vos formations.');
  }
  if (!etu.utilisateur.estActif) throw new HttpError(400, 'Le compte est désactivé : réactivez-le avant d’envoyer un lien.');
  const type = await envoyerLienMotDePasse(id);
  res.json({
    message: type === 'invitation'
      ? `Nouvelle invitation envoyée à ${etu.utilisateur.email}.`
      : `Lien de réinitialisation du mot de passe envoyé à ${etu.utilisateur.email}.`,
  });
}));

/** PATCH /api/referent/etudiants/:id { estActif } : désactivation / réactivation du compte */
referentRouter.patch('/etudiants/:id', asyncHandler(async (req, res) => {
  const id = z.string().uuid().parse(req.params.id);
  const { estActif } = z.object({ estActif: z.boolean() }).parse(req.body);
  const etu = await prisma.etudiant.findUnique({ where: { idEtudiant: id } });
  if (!etu) throw new HttpError(404, 'Étudiant introuvable.');
  if (!(await formationsDuReferent(req.utilisateur!.id)).includes(etu.idFormation)) {
    throw new HttpError(403, 'Cet étudiant n’appartient pas à vos formations.');
  }
  await enTantQue(req.utilisateur!.id, (tx) => tx.utilisateur.update({ where: { idUtilisateur: id }, data: { estActif } }));
  await synchroniserActivation(id, estActif);
  res.json({ estActif });
}));
