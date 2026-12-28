import { Router } from 'express';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma, enTantQue } from '../lib/prisma';
import { HttpError, asyncHandler } from '../lib/http';
import { supabaseAdmin } from '../lib/supabase';
import { ficheEtudiant, modifierEtudiant } from '../lib/personnes';
import { envoyerModele } from '../lib/mail';
import { creerCompte, definirRoles, envoyerLienMotDePasse, synchroniserActivation } from '../lib/comptes';
import { notifier } from '../lib/notifications';
import { blocageChangementNiveau, referentsDuNiveau } from '../lib/niveaux';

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

function versDto(d: DemandeDetail, origines: Map<number, string> = new Map()) {
  return {
    idDemande: d.idDemandeInscription,
    prenom: d.prenom,
    nom: d.nom,
    email: d.email,
    numeroEtudiant: d.numeroEtudiant,
    formation: d.niveau.formation.libelle,
    niveau: d.niveau.libelle,
    idFormation: d.niveau.idFormation,
    idNiveauFormation: d.idNiveauFormation,
    statut: d.statut,
    dateSoumission: d.dateSoumission,
    dateTraitement: d.dateTraitement,
    motifRefus: d.motifRefus,
    valideur: d.valideur ? `${d.valideur.utilisateur.prenom} ${d.valideur.utilisateur.nom}` : null,
    typeDemande: d.typeDemande,
    origine: d.idNiveauOrigine ? origines.get(d.idNiveauOrigine) ?? null : null,
    commentaire: d.commentaire,
  };
}

/** GET /api/referent/formations : formations dont l'utilisateur est référent */
/** GET /api/referent/filtres : formations du référent (avec niveaux) et périodes académiques, pour les filtres des écrans. */
referentRouter.get('/filtres', asyncHandler(async (req, res) => {
  const ids = await formationsDuReferent(req.utilisateur!.id);
  const [formations, periodes] = await Promise.all([
    prisma.formation.findMany({ where: { idFormation: { in: ids } }, include: { niveaux: { orderBy: { code: 'asc' } } }, orderBy: { libelle: 'asc' } }),
    prisma.periodeAcademique.findMany({ orderBy: [{ dateDebut: 'desc' }, { libelle: 'asc' }] }),
  ]);
  res.json({
    formations: formations.map((f) => ({ id: f.idFormation, libelle: f.libelle, niveaux: f.niveaux.map((n) => ({ id: n.idNiveauFormation, libelle: n.libelle })) })),
    periodes: periodes.map((p) => ({ id: p.idPeriodeAcademique, libelle: p.libelle, debut: p.dateDebut, fin: p.dateFin })),
  });
}));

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
  const idsOrigine = [...new Set(demandes.map((d) => d.idNiveauOrigine).filter((x): x is number => !!x))];
  const niveaux = idsOrigine.length
    ? await prisma.niveauFormation.findMany({ where: { idNiveauFormation: { in: idsOrigine } }, include: { formation: true } })
    : [];
  const origines = new Map(niveaux.map((n) => [n.idNiveauFormation, `${n.formation.libelle} – ${n.libelle}`]));
  res.json(demandes.map((d) => versDto(d, origines)));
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
 * Accepte une demande en attente.
 * Inscription (type 1) : crée le compte Supabase Auth (invitation : l'étudiant définit son mot de passe), le profil étudiant
 * (formation et niveau demandés), le rôle ÉTUDIANT, et clôt la demande.
 * Changement de niveau (type 2) : met à jour la formation et le niveau courant de l'étudiant (sujets passés inchangés).
 */
async function accepterDemande(idDemande: number, idReferent: string): Promise<{ message: string; emailEnvoye?: boolean }> {
  const d = await demandeATraiter(idDemande, idReferent);
  if (d.typeDemande === 2) return accepterChangementNiveau(d, idReferent);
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
        data: { idEtudiant: idUtilisateur, numeroEtudiant: d.numeroEtudiant, idFormation: d.niveau.idFormation, idNiveauFormation: d.idNiveauFormation },
      });
      await definirRoles(tx, idUtilisateur, ['ETUDIANT']);
      const maj = await tx.demandeInscription.updateMany({
        where: { idDemandeInscription: d.idDemandeInscription, statut: 0 },
        data: { statut: 1, idEnseignantValideur: idReferent, dateTraitement: new Date(), idUtilisateurCree: idUtilisateur },
      });
      if (maj.count !== 1) throw new HttpError(409, 'Cette demande a déjà été traitée.');
      // Visible dès la première connexion (l'invitation part par e-mail : l'appareil n'est pas encore abonné au push)
      await notifier(tx, [idUtilisateur], 'INSCRIPTION_ACCEPTEE', 'Inscription acceptée',
        `Bienvenue : votre inscription en ${d.niveau.formation.libelle} – ${d.niveau.libelle} est acceptée. Activez les notifications dans Mon compte pour être prévenu sur votre téléphone.`);
    });
  } catch (e) {
    // Pas de compte orphelin : on annule la création du compte Auth
    await supabaseAdmin.auth.admin.deleteUser(idUtilisateur).catch(() => undefined);
    throw e;
  }
  if (compte.emailEnvoye) {
    return { message: `Compte créé : invitation envoyée à ${d.email}.`, emailEnvoye: true };
  } else {
    return {
      message: `Compte créé, mais l'e-mail n'a pas pu être envoyé à ${d.email} (${compte.erreurEmail}). `
        + 'Renvoyez le lien plus tard depuis « Étudiants de ma formation ».',
      emailEnvoye: false,
    };
  }
}

async function accepterChangementNiveau(d: DemandeDetail, idReferent: string): Promise<{ message: string }> {
  const idEtudiant = d.idEtudiant!;
  const blocage = await blocageChangementNiveau(idEtudiant);
  if (blocage) throw new HttpError(409, `${d.prenom} ${d.nom} : ${blocage.replace('Vous avez', 'l’étudiant a')}`);
  const cible = `${d.niveau.formation.libelle} – ${d.niveau.libelle}`;
  await enTantQue(idReferent, async (tx) => {
    const maj = await tx.demandeInscription.updateMany({
      where: { idDemandeInscription: d.idDemandeInscription, statut: 0 },
      data: { statut: 1, idEnseignantValideur: idReferent, dateTraitement: new Date() },
    });
    if (maj.count !== 1) throw new HttpError(409, 'Cette demande a déjà été traitée.');
    await tx.etudiant.update({ where: { idEtudiant }, data: { idFormation: d.niveau.idFormation, idNiveauFormation: d.idNiveauFormation } });
    await notifier(tx, [idEtudiant], 'CHANGEMENT_NIVEAU', 'Changement de niveau accepté', `Votre niveau est désormais ${cible}.`);
  });
  const info = await informer('CHANGEMENT_NIVEAU_ACCEPTE', d, { niveau: cible });
  return { message: `${d.prenom} ${d.nom} passe en ${cible}.${info}` };
}

/** E-mail d'information (si un serveur SMTP est actif) ; un échec ne bloque pas la décision. */
async function informer(code: 'REFUS_INSCRIPTION' | 'CHANGEMENT_NIVEAU_ACCEPTE' | 'CHANGEMENT_NIVEAU_REFUSE', d: DemandeDetail, v: Record<string, string>): Promise<string> {
  try {
    const envoye = await envoyerModele(code, d.email, { prenom: d.prenom, nom: d.nom, formation: d.niveau.formation?.libelle ?? d.niveau.libelle, ...v });
    return envoye ? ` L'étudiant a été prévenu par e-mail (${d.email}).` : '';
  } catch (e) {
    return ` L'e-mail d'information n'a pas pu être envoyé (${(e as Error).message}).`;
  }
}

/** POST /api/referent/demandes/:id/accepter */
referentRouter.post('/demandes/:id/accepter', asyncHandler(async (req, res) => {
  res.json(await accepterDemande(z.coerce.number().int().positive().parse(req.params.id), req.utilisateur!.id));
}));

/** POST /api/referent/demandes/accepter-lot { ids } : validation groupée, demande par demande (résultat de chacune). */
referentRouter.post('/demandes/accepter-lot', asyncHandler(async (req, res) => {
  const { ids } = z.object({ ids: z.array(z.number().int().positive()).min(1).max(200) }).parse(req.body);
  const resultats: { idDemande: number; ok: boolean; message: string }[] = [];
  for (const id of ids) {
    try {
      resultats.push({ idDemande: id, ok: true, ...(await accepterDemande(id, req.utilisateur!.id)) });
    } catch (e) {
      resultats.push({ idDemande: id, ok: false, message: (e as Error).message });
    }
  }
  const nb = resultats.filter((r) => r.ok).length;
  res.json({ message: `${nb} demande(s) acceptée(s) sur ${ids.length}.`, resultats });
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
  const information = d.typeDemande === 2
    ? await informer('CHANGEMENT_NIVEAU_REFUSE', d, { niveau: `${d.niveau.formation.libelle} – ${d.niveau.libelle}`, motif })
    : await informer('REFUS_INSCRIPTION', d, { motif });
  if (d.typeDemande === 2 && d.idEtudiant) {
    await enTantQue(idReferent, (tx) => notifier(tx, [d.idEtudiant!], 'CHANGEMENT_NIVEAU', 'Changement de niveau refusé', `Motif : ${motif}`));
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
  niveau: string | null;
  sujet: string | null;
  statut_sujet: number | null;
  id_formation: number;
  id_niveau_formation: number | null;
  date_creation: Date;
  periodes: number[];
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
           f.libelle as formation, nf.libelle as dernier_niveau, nc.libelle as niveau, s.titre as sujet, s.statut::int as statut_sujet,
           e.id_formation, e.id_niveau_formation, u.date_creation,
           coalesce((select array_agg(distinct c2.id_periode_academique) from public.sujet_etudiant se2
              join public.campagne_stage c2 on c2.id_campagne = se2.id_campagne where se2.id_etudiant = e.id_etudiant), '{}') as periodes
    from public.etudiant e
    join public.utilisateur u on u.id_utilisateur = e.id_etudiant
    join public.formation f on f.id_formation = e.id_formation
    left join public.niveau_formation nf on nf.id_niveau_formation = e.id_dernier_niveau_formation
    left join public.niveau_formation nc on nc.id_niveau_formation = e.id_niveau_formation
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
    niveau: l.niveau,
    sujet: l.sujet,
    statutSujet: l.statut_sujet,
    idFormation: l.id_formation,
    idNiveauFormation: l.id_niveau_formation,
    dateInscription: l.date_creation,
    periodes: l.periodes,
  })));
}));

/**
 * POST /api/referent/etudiants/changement-niveau { ids, idNiveauFormation, commentaire }
 * Changement de niveau groupé, décidé par le référent étudiant par étudiant (cases cochées, jamais automatique).
 * Le niveau cible peut appartenir à une autre formation (bascule de formation) :
 *  - si l'utilisateur est référent de la formation cible, le changement est appliqué (trace : demande validée) ;
 *  - sinon, une demande est créée pour le référent de la formation cible, qui la valide.
 * Chaque étudiant est contrôlé : formation du référent, pas de sujet dans une campagne en cours, pas de demande en attente.
 */
referentRouter.post('/etudiants/changement-niveau', asyncHandler(async (req, res) => {
  const idReferent = req.utilisateur!.id;
  const d = z.object({
    ids: z.array(z.string().uuid()).min(1).max(300),
    idNiveauFormation: z.number().int().positive(),
    commentaire: z.string().trim().max(500).optional().nullable().transform((v) => v || null),
  }).parse(req.body);
  const mesFormations = await formationsDuReferent(idReferent);
  const cible = await prisma.niveauFormation.findUnique({ where: { idNiveauFormation: d.idNiveauFormation }, include: { formation: true } });
  if (!cible) throw new HttpError(404, 'Niveau introuvable.');
  const libelleCible = `${cible.formation.libelle} – ${cible.libelle}`;
  const direct = mesFormations.includes(cible.idFormation);
  const referentsCible = direct ? [] : await referentsDuNiveau(cible.idNiveauFormation);
  if (!direct && !referentsCible.length) throw new HttpError(409, `La formation ${cible.formation.libelle} n’a pas de référent actif.`);
  const moiU = await prisma.utilisateur.findUniqueOrThrow({ where: { idUtilisateur: idReferent } });

  const resultats: { id: string; nom: string; ok: boolean; message: string }[] = [];
  for (const id of d.ids) {
    const e = await prisma.etudiant.findUnique({ where: { idEtudiant: id }, include: { utilisateur: true } });
    const nom = e ? `${e.utilisateur.prenom} ${e.utilisateur.nom}` : id;
    try {
      if (!e || !mesFormations.includes(e.idFormation)) throw new HttpError(403, 'n’appartient pas à vos formations');
      if (e.idNiveauFormation === cible.idNiveauFormation) throw new HttpError(409, 'est déjà à ce niveau');
      const blocage = await blocageChangementNiveau(id);
      if (blocage) throw new HttpError(409, blocage.replace('Vous avez', 'a').replace(/ : le changement.*$/, ''));
      if (await prisma.demandeInscription.findFirst({ where: { typeDemande: 2, idEtudiant: id, statut: 0 } })) {
        throw new HttpError(409, 'a déjà une demande en attente (à traiter dans « Demandes d’inscription »)');
      }
      const base = {
        typeDemande: 2, idEtudiant: id, idNiveauOrigine: e.idNiveauFormation, idNiveauFormation: cible.idNiveauFormation,
        email: e.utilisateur.email, prenom: e.utilisateur.prenom, nom: e.utilisateur.nom, numeroEtudiant: e.numeroEtudiant,
        commentaire: d.commentaire ?? `Changement groupé par ${moiU.prenom} ${moiU.nom}`,
      };
      await enTantQue(idReferent, async (tx) => {
        if (direct) {
          await tx.demandeInscription.create({ data: { ...base, statut: 1, idEnseignantValideur: idReferent, dateTraitement: new Date() } });
          await tx.etudiant.update({ where: { idEtudiant: id }, data: { idFormation: cible.idFormation, idNiveauFormation: cible.idNiveauFormation } });
          await notifier(tx, [id], 'CHANGEMENT_NIVEAU', 'Changement de niveau', `Votre niveau est désormais ${libelleCible}.`);
        } else {
          await tx.demandeInscription.create({ data: base });
          await notifier(tx, referentsCible, 'CHANGEMENT_NIVEAU', 'Demande de changement de niveau',
            `${moiU.prenom} ${moiU.nom} propose le passage de ${nom} en ${libelleCible}.`);
        }
      });
      let info = '';
      if (direct) {
        try {
          if (await envoyerModele('CHANGEMENT_NIVEAU_ACCEPTE', e.utilisateur.email, { prenom: e.utilisateur.prenom, nom: e.utilisateur.nom, formation: cible.formation.libelle, niveau: libelleCible })) info = ' (e-mail envoyé)';
        } catch { info = ' (e-mail non envoyé)'; }
      }
      resultats.push({ id, nom, ok: true, message: direct ? `passe en ${libelleCible}${info}` : `demande transmise au référent de ${cible.formation.libelle}` });
    } catch (err) {
      resultats.push({ id, nom, ok: false, message: (err as Error).message });
    }
  }
  const nb = resultats.filter((r) => r.ok).length;
  res.json({
    message: direct
      ? `${nb} étudiant(s) sur ${d.ids.length} passé(s) en ${libelleCible}.`
      : `${nb} demande(s) sur ${d.ids.length} transmise(s) au référent de la formation ${cible.formation.libelle}, qui doit les valider.`,
    direct,
    resultats,
  });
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
