import type { Prisma } from '@prisma/client';

/** Crée une notification in-app pour chacun des destinataires (doublons ignorés) (envoyée en push après validation de la transaction, voir transactionAvecPush). */
export async function notifier(
  tx: Prisma.TransactionClient,
  destinataires: string[],
  type: string,
  titre: string,
  message: string,
  idCampagne?: number | null,
): Promise<void> {
  const ids = [...new Set(destinataires.filter(Boolean))];
  if (!ids.length) return;
  await tx.notification.createMany({
    data: ids.map((idDestinataire) => ({ idDestinataire, typeNotification: type, titre, message, idCampagne: idCampagne ?? null })),
  });
}
