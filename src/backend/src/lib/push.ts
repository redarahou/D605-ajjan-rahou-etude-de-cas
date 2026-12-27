import { AsyncLocalStorage } from 'node:async_hooks';
import webpush from 'web-push';
import { prisma } from './prisma';
import { chiffrer, dechiffrer } from './mail';
import { env } from './env';

/**
 * Notifications push (Web Push, PWA installée ou navigateur) envoyées en plus des notifications in-app.
 * Les clés VAPID sont créées par l'API au premier besoin et gardées en base (clé privée chiffrée) :
 * aucune variable d'environnement à renseigner.
 */
export interface EnvoiPush { destinataires: string[]; titre: string; message: string; type: string }

/** Envois en attente de la transaction en cours : partis seulement après sa validation (voir enTantQue). */
export const envoisEnAttente = new AsyncLocalStorage<EnvoiPush[]>();

let vapid: Promise<{ publique: string; privee: string }> | null = null;

/** Clés VAPID de l'application (créées une seule fois). */
export function clesVapid(): Promise<{ publique: string; privee: string }> {
  vapid ??= (async () => {
    type L = { cle_publique: string; cle_privee_chiffree: string };
    let l = await prisma.$queryRaw<L[]>`select cle_publique, cle_privee_chiffree from public.configuration_push where id = 1`;
    if (!l.length) {
      const k = webpush.generateVAPIDKeys();
      await prisma.$executeRaw`insert into public.configuration_push (id, cle_publique, cle_privee_chiffree)
        values (1, ${k.publicKey}, ${chiffrer(k.privateKey)}) on conflict (id) do nothing`;
      l = await prisma.$queryRaw<L[]>`select cle_publique, cle_privee_chiffree from public.configuration_push where id = 1`;
    }
    return { publique: l[0].cle_publique, privee: dechiffrer(l[0].cle_privee_chiffree) };
  })().catch((e) => { vapid = null; throw e; });
  return vapid;
}

function sujetVapid(): string {
  const u = env.frontendUrl;
  return u && u.startsWith('https://') ? u : 'mailto:noreply@tuteurs-stage.example.org';
}

/** Met un envoi en file (transaction en cours) ou l'envoie tout de suite. Ne lève jamais d'erreur. */
export async function planifierPush(envoi: EnvoiPush): Promise<void> {
  const file = envoisEnAttente.getStore();
  if (file) { file.push(envoi); return; }
  await envoyerPush([envoi]);
}

/** Envoie les notifications push aux appareils abonnés des destinataires (abonnements expirés supprimés). */
export async function envoyerPush(envois: EnvoiPush[]): Promise<void> {
  const ids = [...new Set(envois.flatMap((e) => e.destinataires).filter(Boolean))];
  if (!ids.length) return;
  try {
    type A = { id_abonnement: bigint; id_utilisateur: string; endpoint: string; cle_p256dh: string; cle_auth: string };
    const abonnements = await prisma.$queryRaw<A[]>`select id_abonnement, id_utilisateur::text, endpoint, cle_p256dh, cle_auth
      from public.abonnement_push where id_utilisateur = any(${ids}::uuid[])`;
    if (!abonnements.length) return;
    const k = await clesVapid();
    const options = { TTL: 24 * 3600, timeout: 5000, urgency: 'normal' as const,
      vapidDetails: { subject: sujetVapid(), publicKey: k.publique, privateKey: k.privee } };
    const expires: bigint[] = [];
    const reussis: bigint[] = [];
    await Promise.allSettled(envois.flatMap((e) => abonnements
      .filter((a) => e.destinataires.includes(a.id_utilisateur))
      .map(async (a) => {
        const charge = JSON.stringify({ titre: e.titre, message: e.message.slice(0, 300), type: e.type, lien: '/notifications' });
        try {
          await webpush.sendNotification({ endpoint: a.endpoint, keys: { p256dh: a.cle_p256dh, auth: a.cle_auth } }, charge, options);
          reussis.push(a.id_abonnement);
        } catch (err) {
          const code = (err as { statusCode?: number }).statusCode;
          if (code === 404 || code === 410) expires.push(a.id_abonnement);
          else console.warn('Envoi push échoué', code ?? err);
        }
      })));
    if (expires.length) await prisma.$executeRaw`delete from public.abonnement_push where id_abonnement = any(${expires}::bigint[])`;
    if (reussis.length) await prisma.$executeRaw`update public.abonnement_push set date_dernier_envoi = now() where id_abonnement = any(${reussis}::bigint[])`;
  } catch (err) {
    console.warn('Notifications push non envoyées', err);
  }
}
