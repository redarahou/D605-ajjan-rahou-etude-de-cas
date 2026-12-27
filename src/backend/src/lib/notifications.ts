import type { Prisma } from '@prisma/client';
import { planifierPush } from './push';

/** Crée une notification in-app pour chacun des destinataires (doublons ignorés) et l'envoie en push sur leurs appareils abonnés. */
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
  await planifierPush({ destinataires: ids, titre, message, type });
}
