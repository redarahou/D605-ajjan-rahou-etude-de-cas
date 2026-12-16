import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { asyncHandler } from '../lib/http';

/** GET /api/me : profil et rôles de l'utilisateur connecté (construction du menu). */
export const meRouter = Router();

meRouter.get('/me', asyncHandler(async (req, res) => {
  const u = await prisma.utilisateur.findUniqueOrThrow({ where: { idUtilisateur: req.utilisateur!.id } });
  // Mise à jour de la date de dernière connexion (au plus une fois par heure)
  if (!u.dateDerniereConnexion || Date.now() - u.dateDerniereConnexion.getTime() > 3_600_000) {
    await prisma.utilisateur.update({ where: { idUtilisateur: u.idUtilisateur }, data: { dateDerniereConnexion: new Date() } });
  }
  res.json({ id: u.idUtilisateur, email: u.email, prenom: u.prenom, nom: u.nom, roles: req.utilisateur!.roles });
}));
