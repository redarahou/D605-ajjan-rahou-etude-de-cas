import type { NextFunction, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { supabaseAdmin } from '../lib/supabase';
import { HttpError, asyncHandler } from '../lib/http';

export type CodeRole = 'ADMIN' | 'RESPONSABLE_STAGE' | 'TUTEUR' | 'REFERENT_FORMATION' | 'ETUDIANT';

export interface UtilisateurConnecte {
  id: string;
  email: string;
  roles: CodeRole[];
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      utilisateur?: UtilisateurConnecte;
    }
  }
}

/** Vérifie le jeton Supabase (Authorization: Bearer) et charge les rôles applicatifs. */
export const authentifier = asyncHandler(async (req: Request, _res: Response, next: NextFunction) => {
  const entete = req.headers.authorization ?? '';
  const jeton = entete.startsWith('Bearer ') ? entete.slice(7) : null;
  if (!jeton) throw new HttpError(401, 'Authentification requise.');

  const { data, error } = await supabaseAdmin.auth.getUser(jeton);
  if (error || !data.user) throw new HttpError(401, 'Session invalide ou expirée.');

  const utilisateur = await prisma.utilisateur.findUnique({
    where: { idUtilisateur: data.user.id },
    include: { roles: { include: { role: true } } },
  });
  if (!utilisateur || !utilisateur.estActif) throw new HttpError(403, 'Compte inactif ou inconnu.');

  req.utilisateur = {
    id: utilisateur.idUtilisateur,
    email: utilisateur.email,
    roles: utilisateur.roles.map((r) => r.role.code as CodeRole),
  };
  next();
});

/** Autorise l'accès si l'utilisateur possède au moins un des rôles indiqués. */
export function exigerRole(...roles: CodeRole[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const u = req.utilisateur;
    if (!u) return next(new HttpError(401, 'Authentification requise.'));
    if (!roles.some((r) => u.roles.includes(r))) {
      return next(new HttpError(403, 'Accès réservé : ' + roles.join(', ') + '.'));
    }
    next();
  };
}
