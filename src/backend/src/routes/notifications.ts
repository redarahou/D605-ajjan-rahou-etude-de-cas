import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { asyncHandler, jsonSafe } from '../lib/http';

/** Notifications in-app de l'utilisateur connecté. */
export const notificationsRouter = Router();

notificationsRouter.get('/', asyncHandler(async (req, res) => {
  const id = req.utilisateur!.id;
  const [liste, nonLues] = await Promise.all([
    prisma.notification.findMany({ where: { idDestinataire: id }, orderBy: { dateCreation: 'desc' }, take: 50 }),
    prisma.notification.count({ where: { idDestinataire: id, dateLecture: null } }),
  ]);
  res.json(jsonSafe({ nonLues, notifications: liste }));
}));

notificationsRouter.post('/lues', asyncHandler(async (req, res) => {
  const r = await prisma.notification.updateMany({ where: { idDestinataire: req.utilisateur!.id, dateLecture: null }, data: { dateLecture: new Date() } });
  res.json({ marquees: r.count });
}));

notificationsRouter.post('/:id/lue', asyncHandler(async (req, res) => {
  const id = BigInt(z.string().regex(/^\d+$/).parse(req.params.id));
  await prisma.notification.updateMany({ where: { idNotification: id, idDestinataire: req.utilisateur!.id }, data: { dateLecture: new Date() } });
  res.json({ ok: true });
}));
