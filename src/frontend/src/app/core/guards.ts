import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';
import { CodeRole } from './models';

/** Accès réservé aux utilisateurs connectés et actifs. */
export const authGuard: CanActivateFn = async (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const moi = await auth.chargerMoi();
  return moi ? true : router.createUrlTree(['/connexion'], { queryParams: { retour: state.url } });
};

/**
 * Accès selon le rôle (contrôle d'affichage uniquement :
 * l'API et la RLS Supabase vérifient à nouveau chaque accès).
 */
export function roleGuard(...roles: CodeRole[]): CanActivateFn {
  return async () => {
    const auth = inject(AuthService);
    const router = inject(Router);
    await auth.chargerMoi();
    return auth.aRole(...roles) ? true : router.createUrlTree(['/accueil']);
  };
}

/** Pilotage des campagnes : responsables de stage et délégataires ayant une délégation en vigueur. */
export const pilotageGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const moi = await auth.chargerMoi();
  return auth.aRole('RESPONSABLE_STAGE') || (moi?.delegationsRecues?.length ?? 0) > 0 ? true : router.createUrlTree(['/accueil']);
};
