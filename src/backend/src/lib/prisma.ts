import './env';
import { Prisma, PrismaClient } from '@prisma/client';
import { contexte } from './contexte';
import { pushDeLaTransaction } from './push';

export const prisma = new PrismaClient();

/**
 * Exécute des requêtes dans une transaction « au nom » de l'utilisateur connecté.
 * Prisma se connecte avec un rôle qui contourne la RLS : on renseigne donc les claims JWT
 * de la transaction pour que auth.uid() fonctionne dans les triggers (journal d'audit,
 * auteur des modifications, attributions de rôles).
 */
export async function enTantQue<T>(idUtilisateur: string, fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  return transactionAvecPush(async (tx) => {
    const claims = JSON.stringify({ sub: idUtilisateur, role: 'authenticated' });
    await tx.$executeRaw`select set_config('request.jwt.claims', ${claims}, true)`;
    // Action réalisée au titre d'une délégation : renseignée dans le journal d'audit (trigger journaliser)
    const idDelegation = contexte.getStore()?.idDelegation;
    await tx.$executeRaw`select set_config('app.id_delegation', ${idDelegation ? String(idDelegation) : ''}, true)`;
    return fn(tx);
  });
}

/**
 * Transaction dont les notifications créées (par l'API ou par les déclencheurs de changement de statut)
 * sont envoyées en push une fois la transaction validée.
 */
export async function transactionAvecPush<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  let xid: string | null = null;
  const r = await prisma.$transaction(async (tx) => {
    const v = await fn(tx);
    const l = await tx.$queryRaw<{ x: string | null }[]>`select pg_current_xact_id_if_assigned()::text as x`;
    xid = l[0]?.x ?? null;
    return v;
  }, { maxWait: 10_000, timeout: 60_000 });
  if (xid) await pushDeLaTransaction(xid);
  return r;
}
