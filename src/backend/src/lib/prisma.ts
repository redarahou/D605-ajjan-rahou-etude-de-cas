import './env';
import { Prisma, PrismaClient } from '@prisma/client';

export const prisma = new PrismaClient();

/**
 * Exécute des requêtes dans une transaction « au nom » de l'utilisateur connecté.
 * Prisma se connecte avec un rôle qui contourne la RLS : on renseigne donc les claims JWT
 * de la transaction pour que auth.uid() fonctionne dans les triggers (journal d'audit,
 * auteur des modifications, attributions de rôles).
 */
export async function enTantQue<T>(idUtilisateur: string, fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  return prisma.$transaction(async (tx) => {
    const claims = JSON.stringify({ sub: idUtilisateur, role: 'authenticated' });
    await tx.$executeRaw`select set_config('request.jwt.claims', ${claims}, true)`;
    return fn(tx);
  }, { maxWait: 10_000, timeout: 60_000 });
}
