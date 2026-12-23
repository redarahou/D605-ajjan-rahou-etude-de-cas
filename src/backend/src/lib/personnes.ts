import { z } from 'zod';
import { enTantQue, prisma } from './prisma';
import { supabaseAdmin } from './supabase';
import { HttpError } from './http';

/**
 * Modification des données personnelles d'un étudiant (référent de formation, responsable de stage)
 * ou d'un enseignant (responsable de stage). Le changement d'e-mail est répercuté sur le compte de connexion.
 */

const tel = z.string().trim().max(30).optional().nullable().transform((v) => v || null);

export const etudiantSchema = z.object({
  prenom: z.string().trim().min(1).max(100),
  nom: z.string().trim().min(1).max(100),
  email: z.string().trim().toLowerCase().email().max(255),
  telephone: tel,
  numeroEtudiant: z.string().trim().min(1).max(30),
  idFormation: z.coerce.number().int().positive(),
  idDernierNiveauFormation: z.coerce.number().int().positive().nullable(),
});

export const enseignantSchema = z.object({
  prenom: z.string().trim().min(1).max(100),
  nom: z.string().trim().min(1).max(100),
  email: z.string().trim().toLowerCase().email().max(255),
  telephone: tel,
  departement: z.string().trim().max(150).optional().nullable().transform((v) => v || null),
  bureau: z.string().trim().max(50).optional().nullable().transform((v) => v || null),
});

export async function ficheEtudiant(id: string) {
  const e = await prisma.etudiant.findUnique({ where: { idEtudiant: id }, include: { utilisateur: true } });
  if (!e) throw new HttpError(404, 'Étudiant introuvable.');
  return {
    id, prenom: e.utilisateur.prenom, nom: e.utilisateur.nom, email: e.utilisateur.email, telephone: e.utilisateur.telephone,
    numeroEtudiant: e.numeroEtudiant, idFormation: e.idFormation, idDernierNiveauFormation: e.idDernierNiveauFormation,
  };
}

export async function ficheEnseignant(id: string) {
  const e = await prisma.enseignant.findUnique({ where: { idEnseignant: id }, include: { utilisateur: true } });
  if (!e) throw new HttpError(404, 'Enseignant introuvable.');
  return {
    id, prenom: e.utilisateur.prenom, nom: e.utilisateur.nom, email: e.utilisateur.email, telephone: e.utilisateur.telephone,
    departement: e.departement, bureau: e.bureau,
  };
}

async function changerEmail(id: string, ancien: string, nouveau: string): Promise<void> {
  if (ancien.toLowerCase() === nouveau) return;
  const pris = await prisma.utilisateur.findFirst({ where: { email: { equals: nouveau, mode: 'insensitive' }, NOT: { idUtilisateur: id } } });
  if (pris) throw new HttpError(409, `L'adresse ${nouveau} est déjà utilisée par un autre compte.`);
  const { error } = await supabaseAdmin.auth.admin.updateUserById(id, { email: nouveau, email_confirm: true });
  if (error) throw new HttpError(422, `Changement d'e-mail refusé par Supabase Auth : ${error.message}`);
}

/** formationsAutorisees : null = toutes (responsable de stage), sinon formations du référent */
export async function modifierEtudiant(acteur: string, id: string, corps: unknown, formationsAutorisees: number[] | null) {
  const d = etudiantSchema.parse(corps);
  const actuel = await ficheEtudiant(id);
  if (formationsAutorisees) {
    if (!formationsAutorisees.includes(actuel.idFormation)) throw new HttpError(403, 'Cet étudiant n’appartient pas à vos formations.');
    if (!formationsAutorisees.includes(d.idFormation)) throw new HttpError(403, 'Vous ne pouvez rattacher l’étudiant qu’à l’une de vos formations.');
  }
  if (d.idDernierNiveauFormation) {
    const n = await prisma.niveauFormation.findUnique({ where: { idNiveauFormation: d.idDernierNiveauFormation } });
    if (!n || n.idFormation !== d.idFormation) throw new HttpError(400, 'Le niveau choisi n’appartient pas à la formation.');
  }
  const numero = await prisma.etudiant.findFirst({ where: { numeroEtudiant: d.numeroEtudiant, NOT: { idEtudiant: id } } });
  if (numero) throw new HttpError(409, `Le numéro étudiant ${d.numeroEtudiant} est déjà attribué à un autre étudiant.`);

  await changerEmail(id, actuel.email, d.email);
  await enTantQue(acteur, async (tx) => {
    await tx.utilisateur.update({ where: { idUtilisateur: id }, data: { prenom: d.prenom, nom: d.nom, email: d.email, telephone: d.telephone } });
    await tx.etudiant.update({
      where: { idEtudiant: id },
      data: {
        numeroEtudiant: d.numeroEtudiant, idFormation: d.idFormation, idDernierNiveauFormation: d.idDernierNiveauFormation,
        // Le niveau d'études courant appartient à la formation : il est remis à vide si la formation change
        ...(d.idFormation !== actuel.idFormation ? { idNiveauFormation: null } : {}),
      },
    });
  });
  return ficheEtudiant(id);
}

export async function modifierEnseignant(acteur: string, id: string, corps: unknown) {
  const d = enseignantSchema.parse(corps);
  const actuel = await ficheEnseignant(id);
  await changerEmail(id, actuel.email, d.email);
  await enTantQue(acteur, async (tx) => {
    await tx.utilisateur.update({ where: { idUtilisateur: id }, data: { prenom: d.prenom, nom: d.nom, email: d.email, telephone: d.telephone } });
    await tx.enseignant.update({ where: { idEnseignant: id }, data: { departement: d.departement, bureau: d.bureau } });
  });
  return ficheEnseignant(id);
}
