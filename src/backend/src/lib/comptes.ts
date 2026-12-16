import type { Prisma } from '@prisma/client';
import { env } from './env';
import { supabaseAdmin } from './supabase';
import { HttpError } from './http';
import type { CodeRole } from '../middleware/auth';

const ROLES_ENSEIGNANT: CodeRole[] = ['RESPONSABLE_STAGE', 'TUTEUR', 'REFERENT_FORMATION'];

/**
 * Crée le compte Supabase Auth et envoie l'e-mail d'invitation (définition du mot de passe).
 * Le trigger tr_auth_creer_profil crée la ligne public.utilisateur à partir des métadonnées.
 */
export async function inviterCompte(email: string, prenom: string, nom: string): Promise<string> {
  const { data, error } = await supabaseAdmin.auth.admin.inviteUserByEmail(email, {
    data: { prenom, nom },
    redirectTo: `${env.frontendUrl}/definir-mot-de-passe`,
  });
  if (error || !data.user) {
    throw new HttpError(422, `Impossible de créer le compte ${email} : ${error?.message ?? 'erreur inconnue'}`);
  }
  return data.user.id;
}

/**
 * Envoie à l'utilisateur un lien pour définir son mot de passe : nouvelle invitation si le compte
 * n'a jamais été confirmé, sinon e-mail de réinitialisation. Le lien ramène sur /definir-mot-de-passe.
 */
export async function envoyerLienMotDePasse(idUtilisateur: string): Promise<'invitation' | 'reinitialisation'> {
  const { data, error } = await supabaseAdmin.auth.admin.getUserById(idUtilisateur);
  if (error || !data.user?.email) throw new HttpError(404, 'Compte Supabase introuvable.');
  const redirectTo = `${env.frontendUrl}/definir-mot-de-passe`;
  if (!data.user.email_confirmed_at) {
    const r = await supabaseAdmin.auth.admin.inviteUserByEmail(data.user.email, { redirectTo });
    if (r.error) throw new HttpError(422, `Envoi impossible : ${r.error.message}`);
    return 'invitation';
  }
  const r = await supabaseAdmin.auth.resetPasswordForEmail(data.user.email, { redirectTo });
  if (r.error) throw new HttpError(422, `Envoi impossible : ${r.error.message}`);
  return 'reinitialisation';
}

/** Active ou bloque la connexion du compte Supabase Auth en cohérence avec est_actif. */
export async function synchroniserActivation(idUtilisateur: string, actif: boolean): Promise<void> {
  const { error } = await supabaseAdmin.auth.admin.updateUserById(idUtilisateur, {
    ban_duration: actif ? 'none' : '876000h',
  });
  if (error) throw new HttpError(502, `Supabase Auth : ${error.message}`);
}

/** Remplace les rôles d'un utilisateur ; crée le profil enseignant si un rôle enseignant est attribué. */
export async function definirRoles(
  tx: Prisma.TransactionClient,
  idUtilisateur: string,
  roles: CodeRole[],
  profil?: { departement?: string | null; bureau?: string | null },
): Promise<void> {
  const ref = await tx.role.findMany({ where: { code: { in: roles } } });
  if (ref.length !== new Set(roles).size) throw new HttpError(400, 'Rôle inconnu.');

  if (roles.some((r) => ROLES_ENSEIGNANT.includes(r)) || profil) {
    await tx.enseignant.upsert({
      where: { idEnseignant: idUtilisateur },
      create: { idEnseignant: idUtilisateur, departement: profil?.departement ?? null, bureau: profil?.bureau ?? null },
      update: profil ? { departement: profil.departement ?? null, bureau: profil.bureau ?? null } : {},
    });
  }

  const actuels = await tx.utilisateurRole.findMany({ where: { idUtilisateur } });
  const idsVoulus = new Set(ref.map((r) => r.idRole));
  const aRetirer = actuels.filter((a) => !idsVoulus.has(a.idRole)).map((a) => a.idRole);
  const aAjouter = ref.filter((r) => !actuels.some((a) => a.idRole === r.idRole));

  if (aRetirer.length) await tx.utilisateurRole.deleteMany({ where: { idUtilisateur, idRole: { in: aRetirer } } });
  // id_utilisateur_attribution est renseigné par défaut avec auth.uid() (claims de la transaction)
  for (const r of aAjouter) await tx.utilisateurRole.create({ data: { idUtilisateur, idRole: r.idRole } });
}
