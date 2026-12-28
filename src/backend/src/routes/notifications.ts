import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { asyncHandler, jsonSafe } from '../lib/http';
import { CATEGORIES_PUSH, clesVapid, envoyerPush } from '../lib/push';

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

// ---------- Notifications push (Web Push) de l'appareil ----------

/** Clé publique VAPID (abonnement de l'appareil côté navigateur). */
notificationsRouter.get('/push/cle', asyncHandler(async (_req, res) => {
  res.json({ clePublique: (await clesVapid()).publique });
}));

const abonnementSchema = z.object({
  endpoint: z.string().url().max(2000),
  keys: z.object({ p256dh: z.string().min(10).max(500), auth: z.string().min(4).max(200) }),
  appareil: z.string().max(200).optional(),
});

/** Enregistre (ou rattache à l'utilisateur connecté) l'abonnement push de l'appareil. */
notificationsRouter.post('/push/abonnement', asyncHandler(async (req, res) => {
  const a = abonnementSchema.parse(req.body);
  const id = req.utilisateur!.id;
  await prisma.$executeRaw`insert into public.abonnement_push (id_utilisateur, endpoint, cle_p256dh, cle_auth, appareil)
    values (${id}::uuid, ${a.endpoint}, ${a.keys.p256dh}, ${a.keys.auth}, ${a.appareil ?? null})
    on conflict (endpoint) do update set id_utilisateur = excluded.id_utilisateur, cle_p256dh = excluded.cle_p256dh,
      cle_auth = excluded.cle_auth, appareil = excluded.appareil`;
  res.status(201).json({ ok: true });
}));

/** Désabonne l'appareil (désactivation ou déconnexion). */
notificationsRouter.post('/push/desabonnement', asyncHandler(async (req, res) => {
  const { endpoint } = z.object({ endpoint: z.string().max(2000) }).parse(req.body);
  await prisma.$executeRaw`delete from public.abonnement_push where endpoint = ${endpoint} and id_utilisateur = ${req.utilisateur!.id}::uuid`;
  res.json({ ok: true });
}));

/** Nombre d'appareils abonnés de l'utilisateur. */
notificationsRouter.get('/push/appareils', asyncHandler(async (req, res) => {
  const l = await prisma.$queryRaw<{ n: number }[]>`select count(*)::int as n from public.abonnement_push where id_utilisateur = ${req.utilisateur!.id}::uuid`;
  res.json({ appareils: l[0]?.n ?? 0 });
}));

/** Notification push de test sur les appareils de l'utilisateur (non enregistrée dans la liste). */
notificationsRouter.post('/push/test', asyncHandler(async (req, res) => {
  await envoyerPush([{ destinataires: [req.utilisateur!.id], type: 'TEST', titre: 'Notifications activées',
    message: 'Vous recevrez ici les notifications de la plate-forme des tuteurs de stage.' }]);
  res.json({ ok: true });
}));

/** Catégories de notifications reçues en push par l'utilisateur (les notifications restent toutes dans l'application). */
notificationsRouter.get('/push/preferences', asyncHandler(async (req, res) => {
  const l = await prisma.$queryRaw<{ c: string[] }[]>`select categories_desactivees as c from public.preference_push where id_utilisateur = ${req.utilisateur!.id}::uuid`;
  res.json({ categories: CATEGORIES_PUSH, desactivees: l[0]?.c ?? [] });
}));

notificationsRouter.put('/push/preferences', asyncHandler(async (req, res) => {
  const codes = CATEGORIES_PUSH.map((c) => c.code as string);
  const { desactivees } = z.object({ desactivees: z.array(z.string().refine((c) => codes.includes(c), 'Catégorie inconnue')).max(10) }).parse(req.body);
  const liste = [...new Set(desactivees)];
  await prisma.$executeRaw`insert into public.preference_push (id_utilisateur, categories_desactivees)
    values (${req.utilisateur!.id}::uuid, ${liste}::text[])
    on conflict (id_utilisateur) do update set categories_desactivees = excluded.categories_desactivees, date_modification = now()`;
  res.json({ desactivees: liste });
}));
