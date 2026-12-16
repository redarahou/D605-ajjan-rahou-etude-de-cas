import { Router } from 'express';
import { z } from 'zod';
import { prisma, enTantQue } from '../lib/prisma';
import { asyncHandler } from '../lib/http';

/** Profil de l'utilisateur connecté (construction du menu, écran « Mon compte »). */
export const meRouter = Router();

async function profil(id: string, roles: string[]) {
  const u = await prisma.utilisateur.findUniqueOrThrow({
    where: { idUtilisateur: id },
    include: {
      enseignant: true,
      etudiant: { include: { formation: true, dernierNiveau: true } },
    },
  });
  return {
    id: u.idUtilisateur,
    email: u.email,
    prenom: u.prenom,
    nom: u.nom,
    telephone: u.telephone,
    roles,
    departement: u.enseignant?.departement ?? null,
    bureau: u.enseignant?.bureau ?? null,
    etudiant: u.etudiant
      ? {
          numeroEtudiant: u.etudiant.numeroEtudiant,
          formation: u.etudiant.formation.libelle,
          dernierNiveau: u.etudiant.dernierNiveau?.libelle ?? null,
        }
      : null,
  };
}

/** GET /api/me */
meRouter.get('/me', asyncHandler(async (req, res) => {
  const moi = req.utilisateur!;
  const u = await prisma.utilisateur.findUniqueOrThrow({ where: { idUtilisateur: moi.id } });
  // Date de dernière connexion (au plus une fois par heure)
  if (!u.dateDerniereConnexion || Date.now() - u.dateDerniereConnexion.getTime() > 3_600_000) {
    await prisma.utilisateur.update({ where: { idUtilisateur: u.idUtilisateur }, data: { dateDerniereConnexion: new Date() } });
  }
  res.json(await profil(moi.id, moi.roles));
}));

/** PATCH /api/me : prénom, nom, téléphone (l'e-mail sert d'identifiant et n'est pas modifiable ici) */
meRouter.patch('/me', asyncHandler(async (req, res) => {
  const d = z.object({
    prenom: z.string().trim().min(1).max(100),
    nom: z.string().trim().min(1).max(100),
    telephone: z.string().trim().max(20).nullable().optional(),
  }).parse(req.body);
  const moi = req.utilisateur!;
  await enTantQue(moi.id, (tx) => tx.utilisateur.update({
    where: { idUtilisateur: moi.id },
    data: { prenom: d.prenom, nom: d.nom, telephone: d.telephone || null },
  }));
  res.json(await profil(moi.id, moi.roles));
}));
