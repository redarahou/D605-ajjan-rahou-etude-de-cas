import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { HttpError, asyncHandler } from '../../lib/http';
import { chiffrer, configurationActive, envoyerTest, type ParametresSmtp } from '../../lib/mail';

/** Serveur d'envoi des e-mails (SMTP) de l'application — écran Paramètres, administrateur. */
export const smtpRouter = Router();

const saisieSchema = z.object({
  hote: z.string().trim().min(3).max(255),
  port: z.coerce.number().int().min(1).max(65535),
  securite: z.enum(['STARTTLS', 'SSL', 'AUCUNE']),
  utilisateur: z.string().trim().max(255).optional().nullable(),
  /** absent ou vide : on conserve le mot de passe enregistré */
  motDePasse: z.string().max(500).optional().nullable(),
  expediteurEmail: z.string().trim().toLowerCase().email().max(255),
  expediteurNom: z.string().trim().max(150).optional().nullable(),
  repondreA: z.string().trim().toLowerCase().email().max(255).optional().nullable().or(z.literal('')),
  estActif: z.boolean(),
});

function versDto(c: Awaited<ReturnType<typeof prisma.configurationSmtp.findUnique>>) {
  if (!c) return null;
  return {
    hote: c.hote,
    port: c.port,
    securite: c.securite,
    utilisateur: c.utilisateur,
    motDePasseEnregistre: !!c.motDePasseChiffre,
    expediteurEmail: c.expediteurEmail,
    expediteurNom: c.expediteurNom,
    repondreA: c.repondreA,
    estActif: c.estActif,
    dateDerniereModification: c.dateDerniereModification,
    dateDernierTest: c.dateDernierTest,
    resultatDernierTest: c.resultatDernierTest,
  };
}

/** GET /api/admin/smtp : configuration (le mot de passe n'est jamais renvoyé) */
smtpRouter.get('/smtp', asyncHandler(async (_req, res) => {
  res.json(versDto(await prisma.configurationSmtp.findUnique({ where: { idConfiguration: 1 } })));
}));

/** PUT /api/admin/smtp : enregistre la configuration */
smtpRouter.put('/smtp', asyncHandler(async (req, res) => {
  const d = saisieSchema.parse(req.body);
  const existant = await prisma.configurationSmtp.findUnique({ where: { idConfiguration: 1 } });
  const motDePasseChiffre = d.motDePasse ? chiffrer(d.motDePasse) : d.utilisateur ? existant?.motDePasseChiffre ?? null : null;
  if (d.utilisateur && !motDePasseChiffre) throw new HttpError(400, 'Le mot de passe (ou la clé SMTP) est obligatoire avec un identifiant.');
  const donnees = {
    hote: d.hote,
    port: d.port,
    securite: d.securite,
    utilisateur: d.utilisateur || null,
    motDePasseChiffre,
    expediteurEmail: d.expediteurEmail,
    expediteurNom: d.expediteurNom || null,
    repondreA: d.repondreA || null,
    estActif: d.estActif,
    dateDerniereModification: new Date(),
    idUtilisateurModification: req.utilisateur!.id,
  };
  const c = await prisma.configurationSmtp.upsert({ where: { idConfiguration: 1 }, create: { idConfiguration: 1, ...donnees }, update: donnees });
  res.json(versDto(c));
}));

/**
 * POST /api/admin/smtp/test { destinataire, configuration? } : envoie un e-mail de test.
 * Avec « configuration », teste les valeurs saisies avant enregistrement (mot de passe vide = celui enregistré).
 */
smtpRouter.post('/smtp/test', asyncHandler(async (req, res) => {
  const { destinataire, configuration } = z.object({
    destinataire: z.string().trim().toLowerCase().email(),
    configuration: saisieSchema.optional(),
  }).parse(req.body);

  let p: ParametresSmtp | null;
  if (configuration) {
    const enregistre = await prisma.configurationSmtp.findUnique({ where: { idConfiguration: 1 } });
    let motDePasse = configuration.motDePasse || null;
    if (!motDePasse && configuration.utilisateur && enregistre?.motDePasseChiffre) {
      motDePasse = (await configurationActive().catch(() => null))?.motDePasse ?? null;
      if (!motDePasse) throw new HttpError(400, 'Saisissez le mot de passe pour tester (configuration enregistrée inactive).');
    }
    p = {
      hote: configuration.hote, port: configuration.port, securite: configuration.securite,
      utilisateur: configuration.utilisateur || null, motDePasse,
      expediteurEmail: configuration.expediteurEmail, expediteurNom: configuration.expediteurNom || null,
      repondreA: configuration.repondreA || null,
    };
  } else {
    p = await configurationActive();
    if (!p) throw new HttpError(400, 'Aucune configuration SMTP active.');
  }

  let resultat: string;
  try {
    await envoyerTest(p, destinataire);
    resultat = `OK : e-mail de test envoyé à ${destinataire}`;
  } catch (e) {
    resultat = `Échec : ${(e as Error).message}`.slice(0, 500);
  }
  await prisma.configurationSmtp.updateMany({ where: { idConfiguration: 1 }, data: { dateDernierTest: new Date(), resultatDernierTest: resultat } });
  if (resultat.startsWith('Échec')) throw new HttpError(502, resultat);
  res.json({ message: resultat });
}));
