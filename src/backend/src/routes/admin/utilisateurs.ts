import { Router } from 'express';
import { z } from 'zod';
import { prisma, enTantQue } from '../../lib/prisma';
import { HttpError, asyncHandler } from '../../lib/http';
import { creerCompte, definirRoles, envoyerLienMotDePasse, synchroniserActivation } from '../../lib/comptes';

const CODES_ROLES = ['ADMIN', 'RESPONSABLE_STAGE', 'TUTEUR', 'REFERENT_FORMATION', 'ETUDIANT'] as const;

const creationSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  prenom: z.string().trim().min(1).max(100),
  nom: z.string().trim().min(1).max(100),
  telephone: z.string().trim().max(20).optional().nullable(),
  roles: z.array(z.enum(CODES_ROLES)).min(1),
  departement: z.string().trim().max(150).optional().nullable(),
  bureau: z.string().trim().max(50).optional().nullable(),
});

const modificationSchema = z.object({
  prenom: z.string().trim().min(1).max(100).optional(),
  nom: z.string().trim().min(1).max(100).optional(),
  telephone: z.string().trim().max(20).optional().nullable(),
  estActif: z.boolean().optional(),
  roles: z.array(z.enum(CODES_ROLES)).min(1).optional(),
  departement: z.string().trim().max(150).optional().nullable(),
  bureau: z.string().trim().max(50).optional().nullable(),
});

const includeDetail = {
  roles: { include: { role: true } },
  enseignant: { include: { referents: { include: { formation: true } } } },
} as const;

type UtilisateurDetail = Awaited<ReturnType<typeof chargerUtilisateur>>;

async function chargerUtilisateur(id: string) {
  return prisma.utilisateur.findUnique({ where: { idUtilisateur: id }, include: includeDetail });
}

function versDto(u: NonNullable<UtilisateurDetail>) {
  return {
    id: u.idUtilisateur,
    email: u.email,
    prenom: u.prenom,
    nom: u.nom,
    telephone: u.telephone,
    estActif: u.estActif,
    dateCreation: u.dateCreation,
    dateDerniereConnexion: u.dateDerniereConnexion,
    roles: u.roles.map((r) => r.role.code),
    departement: u.enseignant?.departement ?? null,
    bureau: u.enseignant?.bureau ?? null,
    referentDe: (u.enseignant?.referents ?? []).map((r) => ({
      idFormation: r.idFormation,
      formation: r.formation.libelle,
      dateDebut: r.dateDebut,
      dateFin: r.dateFin,
    })),
  };
}

export const utilisateursRouter = Router();

/** GET /api/admin/roles */
utilisateursRouter.get('/roles', asyncHandler(async (_req, res) => {
  res.json(await prisma.role.findMany({ orderBy: { idRole: 'asc' } }));
}));

/** GET /api/admin/utilisateurs?recherche=&role=&statut=actif|inactif */
utilisateursRouter.get('/utilisateurs', asyncHandler(async (req, res) => {
  const q = z.object({
    recherche: z.string().trim().optional(),
    role: z.enum(CODES_ROLES).optional(),
    statut: z.enum(['actif', 'inactif']).optional(),
  }).parse(req.query);

  const liste = await prisma.utilisateur.findMany({
    where: {
      ...(q.recherche ? { OR: [
        { nom: { contains: q.recherche, mode: 'insensitive' } },
        { prenom: { contains: q.recherche, mode: 'insensitive' } },
        { email: { contains: q.recherche, mode: 'insensitive' } },
      ] } : {}),
      ...(q.role ? { roles: { some: { role: { code: q.role } } } } : {}),
      ...(q.statut ? { estActif: q.statut === 'actif' } : {}),
    },
    include: includeDetail,
    orderBy: [{ nom: 'asc' }, { prenom: 'asc' }],
  });
  res.json(liste.map(versDto));
}));

/** GET /api/admin/utilisateurs/:id */
utilisateursRouter.get('/utilisateurs/:id', asyncHandler(async (req, res) => {
  const u = await chargerUtilisateur(z.string().uuid().parse(req.params.id));
  if (!u) throw new HttpError(404, 'Utilisateur introuvable.');
  res.json(versDto(u));
}));

/** POST /api/admin/utilisateurs : création du compte + invitation par e-mail */
utilisateursRouter.post('/utilisateurs', asyncHandler(async (req, res) => {
  const d = creationSchema.parse(req.body);
  if (await prisma.utilisateur.findUnique({ where: { email: d.email } })) {
    throw new HttpError(409, 'Un compte existe déjà avec cet e-mail.');
  }
  const compte = await creerCompte(d.email, d.prenom, d.nom);
  const id = compte.id;
  await enTantQue(req.utilisateur!.id, async (tx) => {
    if (d.telephone) await tx.utilisateur.update({ where: { idUtilisateur: id }, data: { telephone: d.telephone } });
    const profil = d.departement || d.bureau ? { departement: d.departement, bureau: d.bureau } : undefined;
    await definirRoles(tx, id, d.roles, profil);
  });
  res.status(201).json({ ...versDto((await chargerUtilisateur(id))!), emailEnvoye: compte.emailEnvoye, erreurEmail: compte.erreurEmail ?? null });
}));

/** PATCH /api/admin/utilisateurs/:id : profil, rôles, activation/désactivation */
utilisateursRouter.patch('/utilisateurs/:id', asyncHandler(async (req, res) => {
  const id = z.string().uuid().parse(req.params.id);
  const d = modificationSchema.parse(req.body);
  const existant = await prisma.utilisateur.findUnique({ where: { idUtilisateur: id } });
  if (!existant) throw new HttpError(404, 'Utilisateur introuvable.');

  if (id === req.utilisateur!.id) {
    if (d.estActif === false) throw new HttpError(400, 'Vous ne pouvez pas désactiver votre propre compte.');
    if (d.roles && !d.roles.includes('ADMIN')) throw new HttpError(400, 'Vous ne pouvez pas retirer votre propre rôle administrateur.');
  }

  await enTantQue(req.utilisateur!.id, async (tx) => {
    await tx.utilisateur.update({
      where: { idUtilisateur: id },
      data: { prenom: d.prenom, nom: d.nom, telephone: d.telephone, estActif: d.estActif },
    });
    const profil = d.departement !== undefined || d.bureau !== undefined
      ? { departement: d.departement, bureau: d.bureau } : undefined;
    if (d.roles) await definirRoles(tx, id, d.roles, profil);
    else if (profil) {
      await tx.enseignant.upsert({
        where: { idEnseignant: id },
        create: { idEnseignant: id, departement: profil.departement ?? null, bureau: profil.bureau ?? null },
        update: { departement: profil.departement ?? null, bureau: profil.bureau ?? null },
      });
    }
  });
  if (d.estActif !== undefined && d.estActif !== existant.estActif) await synchroniserActivation(id, d.estActif);
  res.json(versDto((await chargerUtilisateur(id))!));
}));

/** POST /api/admin/utilisateurs/:id/lien-mot-de-passe : renvoie un lien pour définir le mot de passe */
utilisateursRouter.post('/utilisateurs/:id/lien-mot-de-passe', asyncHandler(async (req, res) => {
  const id = z.string().uuid().parse(req.params.id);
  const u = await prisma.utilisateur.findUnique({ where: { idUtilisateur: id } });
  if (!u) throw new HttpError(404, 'Utilisateur introuvable.');
  if (!u.estActif) throw new HttpError(400, 'Le compte est désactivé : réactivez-le avant d’envoyer un lien.');
  const type = await envoyerLienMotDePasse(id);
  res.json({
    type,
    message: type === 'invitation'
      ? `Nouvelle invitation envoyée à ${u.email}.`
      : `Lien de réinitialisation du mot de passe envoyé à ${u.email}.`,
  });
}));
