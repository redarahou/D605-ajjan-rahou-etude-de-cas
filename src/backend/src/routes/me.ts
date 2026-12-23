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
  res.json({ ...(await profil(moi.id, moi.roles)), delegationsRecues: await delegationsRecues(moi.id) });
}));

/** Délégations en vigueur reçues par l'utilisateur (accès au pilotage des campagnes déléguées). */
async function delegationsRecues(id: string) {
  const l = await prisma.$queryRaw<{ idDelegation: number; delegant: string; dateFin: Date; droits: string[]; campagnes: string[] }[]>`
    select d.id_delegation as "idDelegation", u.prenom || ' ' || u.nom as delegant, d.date_fin as "dateFin", d.droits,
           array_agg(c.titre order by c.titre) as campagnes
    from public.delegation d
    join public.utilisateur u on u.id_utilisateur = d.id_delegant
    join public.delegation_campagne dc on dc.id_delegation = d.id_delegation
    join public.campagne_stage c on c.id_campagne = dc.id_campagne
    where d.id_delegataire = ${id}::uuid and d.statut = 'ACTIVE'
      and d.date_debut <= (now() at time zone 'Europe/Paris')::date and d.date_fin >= (now() at time zone 'Europe/Paris')::date
    group by d.id_delegation, u.prenom, u.nom
    order by d.date_fin`;
  return l;
}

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
