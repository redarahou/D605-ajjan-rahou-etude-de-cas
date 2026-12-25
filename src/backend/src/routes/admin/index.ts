import { Router } from 'express';
import { exigerRole } from '../../middleware/auth';
import { utilisateursRouter } from './utilisateurs';
import { importEnseignantsRouter } from './import-enseignants';
import { formationsRouter } from './formations';
import { auditRouter } from './audit';
import { smtpRouter } from './smtp';
import { modelesEmailRouter } from './modeles-email';

export const adminRouter = Router();

// L'import des enseignants est ouvert à l'administrateur et au responsable de stage
adminRouter.use(exigerRole('ADMIN', 'RESPONSABLE_STAGE'), importEnseignantsRouter);
// Le reste du menu Administration est réservé à l'administrateur
adminRouter.use(exigerRole('ADMIN'), utilisateursRouter, formationsRouter, auditRouter, smtpRouter, modelesEmailRouter);
