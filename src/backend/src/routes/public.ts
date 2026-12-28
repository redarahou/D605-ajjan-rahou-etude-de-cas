import { Router } from 'express';
import { envoyerLienMotDePasse } from '../lib/comptes';
import { z } from 'zod';
import { prisma, transactionAvecPush } from '../lib/prisma';
import { HttpError, asyncHandler } from '../lib/http';
import { notifier } from '../lib/notifications';

/**
 * Accès public (visiteur non inscrit) — spécifications § 1.3 et § 3.2.5.1.
 * Aucune authentification : seules les formations et le dépôt d'une demande sont exposés.
 */
export const publicRouter = Router();

/** GET /api/public/formations : formations et niveaux proposés dans le formulaire d'inscription. */
publicRouter.get('/formations', asyncHandler(async (_req, res) => {
  const formations = await prisma.formation.findMany({
    orderBy: { libelle: 'asc' },
    include: { niveaux: { orderBy: { code: 'asc' } } },
  });
  res.json(formations
    .filter((f) => f.niveaux.length)
    .map((f) => ({
      idFormation: f.idFormation,
      code: f.code,
      libelle: f.libelle,
      niveaux: f.niveaux.map((n) => ({ idNiveauFormation: n.idNiveauFormation, libelle: n.libelle })),
    })));
}));

const demandeSchema = z.object({
  prenom: z.string().trim().min(1).max(100),
  nom: z.string().trim().min(1).max(100),
  email: z.string().trim().toLowerCase().email().max(255),
  numeroEtudiant: z.string().trim().regex(/^[A-Za-z0-9-]{4,30}$/, 'Numéro étudiant invalide.'),
  idNiveauFormation: z.number().int().positive(),
  consentement: z.literal(true, { errorMap: () => ({ message: 'Le consentement est requis.' }) }),
  // Champ piège anti-robot : doit rester vide
  site: z.string().max(0).optional(),
});

/**
 * POST /api/public/inscriptions : dépôt d'une demande d'inscription.
 * Aucun compte n'est créé à ce stade (pas de mot de passe) : le compte est créé
 * lorsque le référent de la formation accepte la demande.
 */
publicRouter.post('/inscriptions', asyncHandler(async (req, res) => {
  const d = demandeSchema.parse(req.body);

  const niveau = await prisma.niveauFormation.findUnique({ where: { idNiveauFormation: d.idNiveauFormation } });
  if (!niveau) throw new HttpError(400, 'Niveau de formation inconnu.');

  if (await prisma.utilisateur.findFirst({ where: { email: { equals: d.email, mode: 'insensitive' } } })) {
    throw new HttpError(409, 'Un compte existe déjà avec cet e-mail : connectez-vous. Votre compte est conservé d’une année sur l’autre.');
  }
  if (await prisma.etudiant.findUnique({ where: { numeroEtudiant: d.numeroEtudiant } })) {
    throw new HttpError(409, 'Ce numéro étudiant est déjà associé à un compte.');
  }
  if (await prisma.demandeInscription.findFirst({ where: { email: { equals: d.email, mode: 'insensitive' }, statut: 0 } })) {
    throw new HttpError(409, 'Une demande est déjà en attente pour cet e-mail.');
  }

  await transactionAvecPush(async (tx) => {
    await tx.demandeInscription.create({
      data: {
        email: d.email,
        prenom: d.prenom,
        nom: d.nom,
        numeroEtudiant: d.numeroEtudiant,
        idNiveauFormation: d.idNiveauFormation,
      },
    });
    // Les référents actifs de la formation sont prévenus
    const referents = await tx.$queryRaw<{ id_enseignant: string }[]>`
      select r.id_enseignant from public.referent_formation r
      where r.id_formation = ${niveau.idFormation} and r.date_debut <= current_date and (r.date_fin is null or r.date_fin >= current_date)`;
    await notifier(tx, referents.map((r) => r.id_enseignant), 'DEMANDE_INSCRIPTION', 'Nouvelle demande d’inscription',
      `${d.prenom} ${d.nom} demande une inscription en ${niveau.libelle}.`);
  });
  res.status(201).json({ message: 'Demande envoyée.' });
}));

/**
 * POST /api/public/mot-de-passe-oublie { email } : envoie un lien pour (re)définir le mot de passe.
 * Réponse identique que le compte existe ou non (pas de divulgation des adresses enregistrées).
 */
const derniersEnvois = new Map<string, number>();
publicRouter.post('/mot-de-passe-oublie', asyncHandler(async (req, res) => {
  const { email } = z.object({ email: z.string().trim().toLowerCase().email().max(255) }).parse(req.body);
  const reponse = { message: 'Si un compte actif existe pour cette adresse, un e-mail vient de lui être envoyé.' };
  const maintenant = Date.now();
  if ((derniersEnvois.get(email) ?? 0) > maintenant - 60_000) {
    res.json(reponse);
    return;
  }
  derniersEnvois.set(email, maintenant);
  const u = await prisma.utilisateur.findFirst({ where: { email: { equals: email, mode: 'insensitive' } } });
  if (u?.estActif) {
    await envoyerLienMotDePasse(u.idUtilisateur).catch((e) => console.error('mot-de-passe-oublie', (e as Error).message));
  }
  res.json(reponse);
}));
