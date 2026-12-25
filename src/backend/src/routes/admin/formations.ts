import { Router } from 'express';
import { z } from 'zod';
import { prisma, enTantQue } from '../../lib/prisma';
import { HttpError, asyncHandler } from '../../lib/http';
import { definirRoles } from '../../lib/comptes';
import type { CodeRole } from '../../middleware/auth';

/** Formations, niveaux et enseignants référents (écran 3.2.1.3). */
export const formationsRouter = Router();

const formationSchema = z.object({
  code: z.string().trim().toUpperCase().min(1).max(20),
  libelle: z.string().trim().min(1).max(150),
});
const niveauSchema = z.object({
  code: z.string().trim().toUpperCase().min(1).max(20),
  libelle: z.string().trim().min(1).max(150),
});
const referentSchema = z.object({
  idEnseignant: z.string().uuid(),
  dateDebut: z.coerce.date().optional(),
  dateFin: z.coerce.date().optional().nullable(),
});
const idParam = z.coerce.number().int().positive();

/** GET /api/admin/formations : formations avec niveaux et référents */
formationsRouter.get('/formations', asyncHandler(async (_req, res) => {
  const formations = await prisma.formation.findMany({
    orderBy: { libelle: 'asc' },
    include: {
      niveaux: { orderBy: { code: 'asc' } },
      referents: {
        orderBy: { dateDebut: 'desc' },
        include: { enseignant: { include: { utilisateur: true } } },
      },
    },
  });
  res.json(formations.map((f) => ({
    idFormation: f.idFormation,
    code: f.code,
    libelle: f.libelle,
    niveaux: f.niveaux.map((n) => ({ idNiveauFormation: n.idNiveauFormation, code: n.code, libelle: n.libelle })),
    referents: f.referents.map((r) => ({
      idEnseignant: r.idEnseignant,
      nom: `${r.enseignant.utilisateur.prenom} ${r.enseignant.utilisateur.nom}`,
      email: r.enseignant.utilisateur.email,
      dateDebut: r.dateDebut,
      dateFin: r.dateFin,
    })),
  })));
}));

formationsRouter.post('/formations', asyncHandler(async (req, res) => {
  const d = formationSchema.parse(req.body);
  res.status(201).json(await enTantQue(req.utilisateur!.id, (tx) => tx.formation.create({ data: d })));
}));

formationsRouter.patch('/formations/:id', asyncHandler(async (req, res) => {
  const id = idParam.parse(req.params.id);
  const d = formationSchema.partial().parse(req.body);
  res.json(await enTantQue(req.utilisateur!.id, (tx) => tx.formation.update({ where: { idFormation: id }, data: d })));
}));

formationsRouter.post('/formations/:id/niveaux', asyncHandler(async (req, res) => {
  const idFormation = idParam.parse(req.params.id);
  const d = niveauSchema.parse(req.body);
  res.status(201).json(await enTantQue(req.utilisateur!.id, (tx) => tx.niveauFormation.create({ data: { ...d, idFormation } })));
}));

formationsRouter.patch('/niveaux/:id', asyncHandler(async (req, res) => {
  const id = idParam.parse(req.params.id);
  const d = niveauSchema.partial().parse(req.body);
  res.json(await enTantQue(req.utilisateur!.id, (tx) => tx.niveauFormation.update({ where: { idNiveauFormation: id }, data: d })));
}));

/** DELETE /api/admin/niveaux/:id : retire un niveau jamais utilisé (ni campagne, ni étudiant, ni demande d'inscription) */
formationsRouter.delete('/niveaux/:id', asyncHandler(async (req, res) => {
  const id = idParam.parse(req.params.id);
  const niveau = await prisma.niveauFormation.findUnique({ where: { idNiveauFormation: id } });
  if (!niveau) throw new HttpError(404, 'Niveau introuvable.');
  const [campagnes, etudiants, demandes] = await Promise.all([
    prisma.campagneNiveau.count({ where: { idNiveauFormation: id } }),
    prisma.etudiant.count({ where: { idDernierNiveauFormation: id } }),
    prisma.demandeInscription.count({ where: { idNiveauFormation: id } }),
  ]);
  const usages = [
    campagnes && `${campagnes} campagne(s) de stage`,
    etudiants && `${etudiants} étudiant(s)`,
    demandes && `${demandes} demande(s) d'inscription`,
  ].filter(Boolean);
  if (usages.length) {
    throw new HttpError(409, `Le niveau « ${niveau.libelle} » est utilisé par ${usages.join(', ')} : il ne peut pas être retiré.`);
  }
  await enTantQue(req.utilisateur!.id, (tx) => tx.niveauFormation.delete({ where: { idNiveauFormation: id } }));
  res.status(204).end();
}));

/** GET /api/admin/enseignants : liste pour choisir un référent */
formationsRouter.get('/enseignants', asyncHandler(async (_req, res) => {
  const liste = await prisma.enseignant.findMany({
    include: { utilisateur: true },
    orderBy: { utilisateur: { nom: 'asc' } },
  });
  res.json(liste.map((e) => ({
    idEnseignant: e.idEnseignant,
    nom: `${e.utilisateur.prenom} ${e.utilisateur.nom}`,
    email: e.utilisateur.email,
    departement: e.departement,
  })));
}));

/** POST /api/admin/formations/:id/referents : nomme un référent (ajoute le rôle REFERENT_FORMATION) */
formationsRouter.post('/formations/:id/referents', asyncHandler(async (req, res) => {
  const idFormation = idParam.parse(req.params.id);
  const d = referentSchema.parse(req.body);
  const r = await enTantQue(req.utilisateur!.id, async (tx) => {
    const ref = await tx.referentFormation.upsert({
      where: { idFormation_idEnseignant: { idFormation, idEnseignant: d.idEnseignant } },
      create: { idFormation, idEnseignant: d.idEnseignant, ...(d.dateDebut ? { dateDebut: d.dateDebut } : {}), dateFin: d.dateFin ?? null },
      update: { ...(d.dateDebut ? { dateDebut: d.dateDebut } : {}), dateFin: d.dateFin ?? null },
    });
    const roles = await tx.utilisateurRole.findMany({ where: { idUtilisateur: d.idEnseignant }, include: { role: true } });
    const codes = roles.map((x) => x.role.code as CodeRole);
    if (!codes.includes('REFERENT_FORMATION')) await definirRoles(tx, d.idEnseignant, [...codes, 'REFERENT_FORMATION']);
    return ref;
  });
  res.status(201).json(r);
}));

/** PATCH /api/admin/formations/:id/referents/:idEnseignant : fin de période (historique conservé) */
formationsRouter.patch('/formations/:id/referents/:idEnseignant', asyncHandler(async (req, res) => {
  const idFormation = idParam.parse(req.params.id);
  const idEnseignant = z.string().uuid().parse(req.params.idEnseignant);
  const d = z.object({ dateFin: z.coerce.date().nullable() }).parse(req.body);
  const existant = await prisma.referentFormation.findUnique({ where: { idFormation_idEnseignant: { idFormation, idEnseignant } } });
  if (!existant) throw new HttpError(404, 'Référent introuvable pour cette formation.');
  if (d.dateFin && d.dateFin < existant.dateDebut) throw new HttpError(400, 'La date de fin précède la date de début.');
  res.json(await enTantQue(req.utilisateur!.id, (tx) =>
    tx.referentFormation.update({ where: { idFormation_idEnseignant: { idFormation, idEnseignant } }, data: { dateFin: d.dateFin } })));
}));
