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

export const app = express();

app.use(helmet());
app.use(cors({ origin: env.corsOrigines, credentials: false }));
app.use(express.json({ limit: '2mb' }));

app.get('/api/sante', (_req, res) => {
  res.json({ statut: 'ok' });
});

// Accès public (sans authentification) : formulaire d'inscription
app.use('/api/public', publicRouter);

app.use('/api/referent', authentifier, exigerRole('REFERENT_FORMATION'), referentRouter);
app.use('/api/admin', authentifier, adminRouter);
app.use('/api/referentiels', authentifier, exigerRole('RESPONSABLE_STAGE', 'ADMIN'), referentielsRouter);
app.use('/api/pilotage', authentifier, exigerRole('RESPONSABLE_STAGE'), campagnesRouter);
app.use('/api/tuteur', authentifier, exigerRole('TUTEUR'), tuteurRouter);
app.use('/api/etudiant', authentifier, exigerRole('ETUDIANT'), etudiantRouter);
app.use('/api/notifications', authentifier, notificationsRouter);
app.use('/api', authentifier, meRouter);

app.use(gestionErreurs);
