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


/** Catégories de notifications que l'utilisateur peut choisir de ne pas recevoir en push (Mon compte). */
export const CATEGORIES_PUSH = [
  { code: 'ETAPES', libelle: 'Étapes des campagnes', description: 'Ouverture et clôture des phases, résultats, annulation, changement de dates.' },
  { code: 'SUJETS', libelle: 'Sujets et affectations', description: 'Statut de vos sujets, binôme, tuteur attribué ou modifié, capacité dépassée.' },
  { code: 'DEMANDES', libelle: 'Demandes', description: 'Demandes d’inscription, de changement de niveau et de modification, et leurs réponses.' },
  { code: 'RAPPELS', libelle: 'Rappels et récapitulatifs', description: 'Rappels d’échéance, récapitulatif quotidien, demandes en attente.' },
  { code: 'DELEGATIONS', libelle: 'Délégations', description: 'Délégations reçues, modifiées, retirées ou arrivant à échéance.' },
] as const;

/** Catégorie push d'un type de notification (null : toujours envoyée). */
export function categorieDe(type: string): string | null {
  if (type === 'TEST') return null;
  if (/^(STATUT_CAMPAGNE|SOUMISSION_|VALIDATION_|RESULTATS_|CAMPAGNE_|DATES_CAMPAGNE)/.test(type)) return 'ETAPES';
  if (/^(RAPPEL_|RECAP_|ALERTE_)/.test(type)) return 'RAPPELS';
  if (/^DELEGATION_/.test(type)) return 'DELEGATIONS';
  if (/^(DEMANDE_|CHANGEMENT_NIVEAU|INSCRIPTION_)/.test(type)) return 'DEMANDES';
  return 'SUJETS';
}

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

/** Envoie en push les notifications créées par une transaction validée (identifiée par son numéro). */
export async function pushDeLaTransaction(xid: string): Promise<void> {
  try {
    type N = { id_destinataire: string; type_notification: string; titre: string; message: string };
    const l = await prisma.$queryRaw<N[]>`select id_destinataire::text, type_notification, titre, message
      from public.notification where xmin = (${xid}::xid8)::xid`;
    if (!l.length) return;
    const groupes = new Map<string, EnvoiPush>();
    for (const n of l) {
      const cle = `${n.type_notification}|${n.titre}|${n.message}`;
      const g = groupes.get(cle) ?? { destinataires: [], titre: n.titre, message: n.message, type: n.type_notification };
      g.destinataires.push(n.id_destinataire);
      groupes.set(cle, g);
    }
    await envoyerPush([...groupes.values()]);
  } catch (err) {
    console.warn('Notifications push de la transaction non envoyées', err);
  }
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
    // Préférences : catégories que chaque destinataire ne veut pas recevoir en push
    const prefs = await prisma.$queryRaw<{ id_utilisateur: string; categories_desactivees: string[] }[]>`
      select id_utilisateur::text, categories_desactivees from public.preference_push where id_utilisateur = any(${ids}::uuid[])`;
    const refus = new Map(prefs.map((p) => [p.id_utilisateur, new Set(p.categories_desactivees)]));
    const k = await clesVapid();
    const options = { TTL: 24 * 3600, timeout: 5000, urgency: 'normal' as const,
      vapidDetails: { subject: sujetVapid(), publicKey: k.publique, privateKey: k.privee } };
    const expires: bigint[] = [];
    const reussis: bigint[] = [];
    await Promise.allSettled(envois.flatMap((e) => abonnements
      .filter((a) => e.destinataires.includes(a.id_utilisateur))
      .filter((a) => { const cat = categorieDe(e.type); return !cat || !refus.get(a.id_utilisateur)?.has(cat); })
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
