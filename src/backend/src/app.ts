import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './lib/env';
import { gestionErreurs } from './lib/http';
import { authentifier, exigerRole } from './middleware/auth';
import { meRouter } from './routes/me';
import { adminRouter } from './routes/admin';
import { publicRouter } from './routes/public';
import { referentRouter } from './routes/referent';
import { referentielsRouter } from './routes/pilotage/referentiels';
import { campagnesRouter } from './routes/pilotage/campagnes';
import { tuteurRouter } from './routes/tuteur';
import { etudiantRouter } from './routes/etudiant';
import { notificationsRouter } from './routes/notifications';
import { delegationsRouter } from './routes/pilotage/delegations';
import { contexte } from './lib/contexte';
import { executerRappels } from './lib/rappels';
import { synchroniserCalendrier, synchroniserSiNecessaire } from './lib/calendrier';
import { aDelegationEnVigueur } from './lib/campagnes';
import { asyncHandler, HttpError } from './lib/http';
import type { NextFunction, Request, Response } from 'express';

export const app = express();

app.use(helmet());
app.use(cors({ origin: env.corsOrigines, credentials: false }));
app.use(express.json({ limit: '2mb' }));
// Contexte de requête (délégation éventuelle, pour la traçabilité dans le journal d'audit)
app.use((_req, _res, next) => contexte.run({ idDelegation: null }, next));

/** Pilotage : responsables de stage, ou délégataires ayant une délégation en vigueur. */
const pilotageAutorise = asyncHandler(async (req: Request, _res: Response, next: NextFunction) => {
  const u = req.utilisateur!;
  if (u.roles.includes('RESPONSABLE_STAGE') || (await aDelegationEnVigueur(u.id))) return next();
  throw new HttpError(403, 'Accès réservé aux responsables de stage et aux délégataires.');
});

app.get('/api/sante', (_req, res) => {
  res.json({ statut: 'ok' });
});

// Accès public (sans authentification) : formulaire d'inscription
// Calendrier dynamique : les échéances dépassées font avancer les campagnes (au plus une fois par minute)
app.use('/api', (_req, _res, next) => { synchroniserSiNecessaire().then(() => next(), next); });
// Tâche planifiée Vercel (production) : même traitement, idempotent
app.get('/api/cron/calendrier', asyncHandler(async (req, res) => {
  const secret = process.env['CRON_SECRET'];
  if (secret && req.headers.authorization !== `Bearer ${secret}`) throw new HttpError(401, 'Non autorisé.');
  res.json({ transitions: await synchroniserCalendrier() });
}));
// Tâche planifiée du matin : rappels d'échéance, récapitulatif du responsable, alertes (sans doublon dans la journée)
app.get('/api/cron/rappels', asyncHandler(async (req, res) => {
  const secret = process.env['CRON_SECRET'];
  if (secret && req.headers.authorization !== `Bearer ${secret}`) throw new HttpError(401, 'Non autorisé.');
  res.json({ notifications: await executerRappels() });
}));
app.use('/api/public', publicRouter);

app.use('/api/referent', authentifier, exigerRole('REFERENT_FORMATION'), referentRouter);
app.use('/api/admin', authentifier, adminRouter);
// Référentiels : lecture aussi pour les délégataires (modification de sujets), écriture réservée
const lectureDelegataire = (req: Request, res: Response, next: NextFunction) =>
  req.method === 'GET' && !req.utilisateur!.roles.some((r) => r === 'RESPONSABLE_STAGE' || r === 'ADMIN')
    ? pilotageAutorise(req, res, next)
    : exigerRole('RESPONSABLE_STAGE', 'ADMIN')(req, res, next);
app.use('/api/referentiels', authentifier, lectureDelegataire, referentielsRouter);
app.use('/api/delegations', authentifier, exigerRole('RESPONSABLE_STAGE'), delegationsRouter);
app.use('/api/pilotage', authentifier, pilotageAutorise, campagnesRouter);
app.use('/api/tuteur', authentifier, exigerRole('TUTEUR'), tuteurRouter);
app.use('/api/etudiant', authentifier, exigerRole('ETUDIANT'), etudiantRouter);
app.use('/api/notifications', authentifier, notificationsRouter);
app.use('/api', authentifier, meRouter);

app.use(gestionErreurs);
