import { Router } from 'express';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { asyncHandler, jsonSafe } from '../../lib/http';

/** Journal d'audit en lecture seule (écran 3.2.1.4), alimenté uniquement par les triggers. */
export const auditRouter = Router();

auditRouter.get('/audit', asyncHandler(async (req, res) => {
  const q = z.object({
    idUtilisateur: z.string().uuid().optional(),
    entite: z.string().trim().optional(),
    action: z.enum(['INSERT', 'UPDATE', 'DELETE']).optional(),
    idCampagne: z.coerce.number().int().positive().optional(),
    du: z.coerce.date().optional(),
    au: z.coerce.date().optional(),
    page: z.coerce.number().int().min(0).default(0),
    taille: z.coerce.number().int().min(1).max(200).default(25),
  }).parse(req.query);

  const where: Prisma.JournalAuditWhereInput = {
    ...(q.idUtilisateur ? { idUtilisateur: q.idUtilisateur } : {}),
    ...(q.entite ? { nomEntite: q.entite } : {}),
    ...(q.action ? { codeAction: q.action } : {}),
    ...(q.idCampagne ? { idCampagne: q.idCampagne } : {}),
    ...(q.du || q.au ? { dateAction: { ...(q.du ? { gte: q.du } : {}), ...(q.au ? { lte: q.au } : {}) } } : {}),
  };

  const [total, lignes, entites] = await Promise.all([
    prisma.journalAudit.count({ where }),
    prisma.journalAudit.findMany({
      where,
      orderBy: { dateAction: 'desc' },
      skip: q.page * q.taille,
      take: q.taille,
      include: { utilisateur: { select: { prenom: true, nom: true, email: true } } },
    }),
    prisma.journalAudit.findMany({ distinct: ['nomEntite'], select: { nomEntite: true }, orderBy: { nomEntite: 'asc' } }),
  ]);

  res.json(jsonSafe({
    total,
    entites: entites.map((e) => e.nomEntite),
    lignes: lignes.map((l) => ({
      idJournal: l.idJournal,
      dateAction: l.dateAction,
      utilisateur: l.utilisateur ? `${l.utilisateur.prenom} ${l.utilisateur.nom}` : 'Système',
      codeAction: l.codeAction,
      nomEntite: l.nomEntite,
      idEntite: l.idEntite,
      idCampagne: l.idCampagne,
      anciennesValeurs: l.anciennesValeurs,
      nouvellesValeurs: l.nouvellesValeurs,
    })),
  }));
}));
