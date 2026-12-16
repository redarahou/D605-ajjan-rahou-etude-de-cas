import { Router } from 'express';
import { z } from 'zod';
import { prisma, enTantQue } from '../../lib/prisma';
import { asyncHandler } from '../../lib/http';
import { supabaseAdmin } from '../../lib/supabase';
import { definirRoles, inviterCompte } from '../../lib/comptes';
import type { CodeRole } from '../../middleware/auth';

/**
 * Assistant d'import des enseignants (CSV) — écran 3.2.1.2 / 3.2.2.8 des spécifications.
 * Le fichier est lu et ses colonnes associées côté navigateur ; l'API reçoit des lignes déjà
 * structurées, les vérifie (étape 3) puis les importe (étape 4).
 * Les préférences des tuteurs ne sont jamais importées.
 */

const ligneSchema = z.object({
  numeroLigne: z.number().int().positive(),
  nom: z.string().trim().default(''),
  prenom: z.string().trim().default(''),
  email: z.string().trim().toLowerCase().default(''),
  departement: z.string().trim().max(150).optional().nullable(),
  bureau: z.string().trim().max(50).optional().nullable(),
});

const optionsSchema = z.object({
  attribuerRoleTuteur: z.boolean().default(true),
  envoyerInvitation: z.boolean().default(true),
  mettreAJourExistants: z.boolean().default(false),
});

const requeteSchema = z.object({
  lignes: z.array(ligneSchema).min(1).max(2000),
  options: optionsSchema.default({}),
});

type Ligne = z.infer<typeof ligneSchema>;
type Statut = 'A_CREER' | 'EXISTANT' | 'REJETEE';
interface LigneAnalysee extends Ligne { statut: Statut; motif?: string; idUtilisateur?: string }

const EMAIL = z.string().email();

async function analyser(lignes: Ligne[]): Promise<LigneAnalysee[]> {
  const existants = await prisma.utilisateur.findMany({
    where: { email: { in: lignes.map((l) => l.email).filter(Boolean) } },
    select: { idUtilisateur: true, email: true },
  });
  const parEmail = new Map(existants.map((e) => [e.email.toLowerCase(), e.idUtilisateur]));
  const vus = new Set<string>();

  return lignes.map((l) => {
    if (!l.nom || !l.prenom || !l.email) return { ...l, statut: 'REJETEE', motif: 'Nom, prénom et e-mail sont obligatoires.' };
    if (!EMAIL.safeParse(l.email).success) return { ...l, statut: 'REJETEE', motif: 'E-mail invalide.' };
    if (vus.has(l.email)) return { ...l, statut: 'REJETEE', motif: 'Doublon dans le fichier.' };
    vus.add(l.email);
    const id = parEmail.get(l.email);
    return id ? { ...l, statut: 'EXISTANT', idUtilisateur: id } : { ...l, statut: 'A_CREER' };
  });
}

function synthese(lignes: LigneAnalysee[]) {
  return {
    aCreer: lignes.filter((l) => l.statut === 'A_CREER').length,
    existants: lignes.filter((l) => l.statut === 'EXISTANT').length,
    rejetees: lignes.filter((l) => l.statut === 'REJETEE').length,
  };
}

export const importEnseignantsRouter = Router();

/** POST /api/admin/enseignants/import/verification : étape 3 (aucune écriture) */
importEnseignantsRouter.post('/enseignants/import/verification', asyncHandler(async (req, res) => {
  const { lignes } = requeteSchema.parse(req.body);
  const analyse = await analyser(lignes);
  res.json({ synthese: synthese(analyse), lignes: analyse });
}));

/** POST /api/admin/enseignants/import : étape 4 */
importEnseignantsRouter.post('/enseignants/import', asyncHandler(async (req, res) => {
  const { lignes, options } = requeteSchema.parse(req.body);
  const analyse = await analyser(lignes);
  const resultat = { crees: 0, misAJour: 0, ignores: 0, rejetees: [] as { numeroLigne: number; email: string; motif: string }[] };
  const auteur = req.utilisateur!.id;

  for (const l of analyse) {
    if (l.statut === 'REJETEE') {
      resultat.rejetees.push({ numeroLigne: l.numeroLigne, email: l.email, motif: l.motif! });
      continue;
    }
    try {
      if (l.statut === 'EXISTANT') {
        // Un compte existant n'est jamais dupliqué
        if (!options.mettreAJourExistants) { resultat.ignores++; continue; }
        await enTantQue(auteur, async (tx) => {
          await tx.enseignant.upsert({
            where: { idEnseignant: l.idUtilisateur! },
            create: { idEnseignant: l.idUtilisateur!, departement: l.departement ?? null, bureau: l.bureau ?? null, dateImport: new Date() },
            update: { departement: l.departement ?? null, bureau: l.bureau ?? null, dateImport: new Date() },
          });
          if (options.attribuerRoleTuteur) {
            const roles = await tx.utilisateurRole.findMany({ where: { idUtilisateur: l.idUtilisateur! }, include: { role: true } });
            const codes = roles.map((r) => r.role.code as CodeRole);
            if (!codes.includes('TUTEUR')) await definirRoles(tx, l.idUtilisateur!, [...codes, 'TUTEUR']);
          }
        });
        resultat.misAJour++;
        continue;
      }

      let id: string;
      if (options.envoyerInvitation) {
        id = await inviterCompte(l.email, l.prenom, l.nom);
      } else {
        const { data, error } = await supabaseAdmin.auth.admin.createUser({
          email: l.email, email_confirm: false, user_metadata: { prenom: l.prenom, nom: l.nom },
        });
        if (error || !data.user) throw new Error(error?.message ?? 'Création du compte impossible.');
        id = data.user.id;
      }
      await enTantQue(auteur, async (tx) => {
        await tx.enseignant.upsert({
          where: { idEnseignant: id },
          create: { idEnseignant: id, departement: l.departement ?? null, bureau: l.bureau ?? null, dateImport: new Date() },
          update: { departement: l.departement ?? null, bureau: l.bureau ?? null, dateImport: new Date() },
        });
        if (options.attribuerRoleTuteur) await definirRoles(tx, id, ['TUTEUR']);
      });
      resultat.crees++;
    } catch (e) {
      resultat.rejetees.push({ numeroLigne: l.numeroLigne, email: l.email, motif: e instanceof Error ? e.message : 'Erreur inconnue.' });
    }
  }
  res.json(resultat);
}));
