import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { HttpError, asyncHandler } from '../../lib/http';
import { CodeModele, MODELES_DEFAUT, envoyerModele, estCodeModele, modeleEnVigueur, rendre, variablesExemple } from '../../lib/mail';

/** Modèles d'e-mails modifiables par l'administrateur (Paramètres). */
export const modelesEmailRouter = Router();

const saisie = z.object({
  sujet: z.string().trim().min(1).max(200),
  titre: z.string().trim().min(1).max(200),
  corps: z.string().trim().min(1).max(5000),
  libelleBouton: z.string().trim().max(80).optional().nullable().transform((v) => v || null),
});

function code(req: { params: Record<string, string> }): CodeModele {
  const c = String(req.params['code'] ?? '').toUpperCase();
  if (!estCodeModele(c)) throw new HttpError(404, 'Modèle inconnu.');
  return c;
}

/** GET /api/admin/modeles-email : modèles en vigueur (personnalisés ou par défaut) */
modelesEmailRouter.get('/modeles-email', asyncHandler(async (_req, res) => {
  const liste = await Promise.all((Object.keys(MODELES_DEFAUT) as CodeModele[]).map(async (c) => {
    const d = MODELES_DEFAUT[c];
    const m = await modeleEnVigueur(c);
    return { code: c, libelle: d.libelle, variables: d.variables, avecLien: d.avecLien, ...m };
  }));
  res.json(liste);
}));

/** PUT /api/admin/modeles-email/:code : enregistre la version personnalisée */
modelesEmailRouter.put('/modeles-email/:code', asyncHandler(async (req, res) => {
  const c = code(req);
  const d = saisie.parse(req.body);
  if (MODELES_DEFAUT[c].avecLien && !d.libelleBouton) throw new HttpError(400, 'Le libellé du bouton est obligatoire : il porte le lien.');
  const donnees = { ...d, dateDerniereModification: new Date(), idUtilisateurModification: req.utilisateur!.id };
  await prisma.modeleEmail.upsert({ where: { code: c }, create: { code: c, ...donnees }, update: donnees });
  res.json({ code: c, ...(await modeleEnVigueur(c)) });
}));

/** DELETE /api/admin/modeles-email/:code : revient au modèle par défaut */
modelesEmailRouter.delete('/modeles-email/:code', asyncHandler(async (req, res) => {
  const c = code(req);
  await prisma.modeleEmail.deleteMany({ where: { code: c } });
  res.json({ code: c, ...(await modeleEnVigueur(c)) });
}));

/** POST /api/admin/modeles-email/:code/apercu { sujet, titre, corps, libelleBouton } : HTML d'aperçu avec des valeurs d'exemple */
modelesEmailRouter.post('/modeles-email/:code/apercu', asyncHandler(async (req, res) => {
  code(req);
  res.json(rendre(saisie.parse(req.body), variablesExemple()));
}));

/** POST /api/admin/modeles-email/:code/test { destinataire, modele } : envoie la version saisie avec des valeurs d'exemple */
modelesEmailRouter.post('/modeles-email/:code/test', asyncHandler(async (req, res) => {
  const c = code(req);
  const { destinataire, modele } = z.object({ destinataire: z.string().trim().toLowerCase().email(), modele: saisie }).parse(req.body);
  let envoye: boolean;
  try {
    envoye = await envoyerModele(c, destinataire, variablesExemple(), modele);
  } catch (e) {
    throw new HttpError(502, `Envoi impossible par le serveur SMTP : ${(e as Error).message}`);
  }
  if (!envoye) throw new HttpError(400, 'Aucun serveur SMTP actif : configurez-le d’abord dans Paramètres.');
  res.json({ message: `Exemple envoyé à ${destinataire}.` });
}));
