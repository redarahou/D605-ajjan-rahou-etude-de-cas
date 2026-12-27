import './env';
import { Prisma, PrismaClient } from '@prisma/client';
import { contexte } from './contexte';
import { envoisEnAttente, envoyerPush, type EnvoiPush } from './push';

export const prisma = new PrismaClient();

/**
 * Exécute des requêtes dans une transaction « au nom » de l'utilisateur connecté.
 * Prisma se connecte avec un rôle qui contourne la RLS : on renseigne donc les claims JWT
 * de la transaction pour que auth.uid() fonctionne dans les triggers (journal d'audit,
 * auteur des modifications, attributions de rôles).
 */
export async function enTantQue<T>(idUtilisateur: string, fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  // Notifications push : envoyées seulement une fois la transaction validée
  const envois: EnvoiPush[] = [];
  const r = await envoisEnAttente.run(envois, () => transactionEnTantQue(idUtilisateur, fn));
  if (envois.length) await envoyerPush(envois);
  return r;
}

function transactionEnTantQue<T>(idUtilisateur: string, fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  return prisma.$transaction(async (tx) => {
    const claims = JSON.stringify({ sub: idUtilisateur, role: 'authenticated' });
    await tx.$executeRaw`select set_config('request.jwt.claims', ${claims}, true)`;
    // Action réalisée au titre d'une délégation : renseignée dans le journal d'audit (trigger journaliser)
    const idDelegation = contexte.getStore()?.idDelegation;
    await tx.$executeRaw`select set_config('app.id_delegation', ${idDelegation ? String(idDelegation) : ''}, true)`;
    return fn(tx);
  }, { maxWait: 10_000, timeout: 60_000 });
}
