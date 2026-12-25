import { AsyncLocalStorage } from 'node:async_hooks';

/** Contexte de la requête en cours : délégation au titre de laquelle l'utilisateur agit (traçabilité). */
export interface ContexteRequete { idDelegation: number | null }

export const contexte = new AsyncLocalStorage<ContexteRequete>();

export function definirDelegation(idDelegation: number | null): void {
  const c = contexte.getStore();
  if (c) c.idDelegation = idDelegation;
}
