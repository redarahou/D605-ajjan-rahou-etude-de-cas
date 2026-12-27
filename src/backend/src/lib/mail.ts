import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import nodemailer from 'nodemailer';
import { env } from './env';
import { prisma } from './prisma';
import { supabaseAdmin } from './supabase';
import { HttpError } from './http';

/**
 * Envoi des e-mails de l'application par le serveur SMTP configuré par l'administrateur
 * (Paramètres → Serveur d'envoi des e-mails). Sans configuration active, l'application
 * se rabat sur l'envoi intégré de Supabase Auth (limité, réservé aux tests).
 */

// ---------- Chiffrement du mot de passe SMTP (AES-256-GCM) ----------
function cle(): Buffer {
  const secret = process.env.SMTP_SECRET ?? `${env.supabaseServiceRoleKey}:smtp`;
  return createHash('sha256').update(secret).digest();
}

export function chiffrer(texte: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', cle(), iv);
  const donnees = Buffer.concat([c.update(texte, 'utf8'), c.final()]);
  return [iv, c.getAuthTag(), donnees].map((b) => b.toString('base64')).join(':');
}

export function dechiffrer(valeur: string): string {
  const [iv, tag, donnees] = valeur.split(':').map((x) => Buffer.from(x, 'base64'));
  const d = createDecipheriv('aes-256-gcm', cle(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(donnees), d.final()]).toString('utf8');
}

// ---------- Transport ----------
export interface ParametresSmtp {
  hote: string;
  port: number;
  securite: string;
  utilisateur: string | null;
  motDePasse: string | null;
  expediteurEmail: string;
  expediteurNom: string | null;
  repondreA: string | null;
}

/** Configuration SMTP active, ou null (envoi par Supabase Auth). */
export async function configurationActive(): Promise<ParametresSmtp | null> {
  const c = await prisma.configurationSmtp.findUnique({ where: { idConfiguration: 1 } });
  if (!c || !c.estActif) return null;
  let motDePasse: string | null = null;
  if (c.motDePasseChiffre) {
    try {
      motDePasse = dechiffrer(c.motDePasseChiffre);
    } catch {
      throw new HttpError(500, 'Le mot de passe SMTP enregistré ne peut plus être lu : ressaisissez-le dans Paramètres.');
    }
  }
  return { ...c, motDePasse };
}

function transport(p: ParametresSmtp) {
  return nodemailer.createTransport({
    host: p.hote,
    port: p.port,
    secure: p.securite === 'SSL',
    requireTLS: p.securite === 'STARTTLS',
    ignoreTLS: p.securite === 'AUCUNE',
    auth: p.utilisateur ? { user: p.utilisateur, pass: p.motDePasse ?? '' } : undefined,
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 20000,
  });
}

export async function envoyer(p: ParametresSmtp, a: string, sujet: string, html: string, texte: string): Promise<void> {
  await transport(p).sendMail({
    from: p.expediteurNom ? { name: p.expediteurNom, address: p.expediteurEmail } : p.expediteurEmail,
    replyTo: p.repondreA ?? undefined,
    to: a,
    subject: sujet,
    html,
    text: texte,
  });
}

// ---------- Modèles (modifiables dans Paramètres → Modèles d'e-mails) ----------
const NOM_APPLI = "Plate-forme d'attribution des tuteurs de stage";

export type CodeModele = 'INVITATION' | 'REINITIALISATION' | 'REFUS_INSCRIPTION' | 'CHANGEMENT_NIVEAU_ACCEPTE' | 'CHANGEMENT_NIVEAU_REFUSE';

export interface Modele { sujet: string; titre: string; corps: string; libelleBouton: string | null }

export const MODELES_DEFAUT: Record<CodeModele, Modele & { libelle: string; variables: string[]; avecLien: boolean }> = {
  INVITATION: {
    libelle: 'Invitation : création du compte (définir son mot de passe)',
    variables: ['prenom', 'nom', 'lien'],
    avecLien: true,
    sujet: 'Votre compte sur la plate-forme des tuteurs de stage',
    titre: 'Votre compte a été créé',
    corps: [
      'Bonjour {{prenom}},',
      'Un compte a été créé pour vous sur la plate-forme d’attribution des tuteurs de stage.',
      'Cliquez sur le bouton ci-dessous pour choisir votre mot de passe. Le lien est valable pour une durée limitée ; s’il a expiré, demandez-en un nouveau depuis la page de connexion (« Mot de passe oublié »).',
    ].join('\n\n'),
    libelleBouton: 'Définir mon mot de passe',
  },
  REINITIALISATION: {
    libelle: 'Lien pour (re)définir le mot de passe',
    variables: ['prenom', 'nom', 'lien'],
    avecLien: true,
    sujet: 'Définir votre mot de passe',
    titre: 'Choisir un nouveau mot de passe',
    corps: [
      'Bonjour {{prenom}},',
      'Une demande de définition du mot de passe a été faite pour votre compte. Si vous n’en êtes pas à l’origine, ignorez ce message.',
      'Le lien est valable pour une durée limitée.',
    ].join('\n\n'),
    libelleBouton: 'Choisir mon mot de passe',
  },
  REFUS_INSCRIPTION: {
    libelle: "Refus d'une demande d'inscription",
    variables: ['prenom', 'nom', 'formation', 'motif'],
    avecLien: false,
    sujet: 'Votre demande d’inscription n’a pas été acceptée',
    titre: 'Demande d’inscription refusée',
    corps: [
      'Bonjour {{prenom}},',
      'Votre demande d’inscription pour la formation {{formation}} n’a pas été acceptée par le référent de la formation.',
      'Motif : {{motif}}',
      'Si vous pensez qu’il s’agit d’une erreur, contactez le référent de votre formation ou déposez une nouvelle demande.',
    ].join('\n\n'),
    libelleBouton: null,
  },
  CHANGEMENT_NIVEAU_ACCEPTE: {
    libelle: 'Changement de niveau accepté',
    variables: ['prenom', 'nom', 'formation', 'niveau'],
    avecLien: false,
    sujet: 'Votre changement de niveau est accepté',
    titre: 'Changement de niveau accepté',
    corps: [
      'Bonjour {{prenom}},',
      'Le référent de la formation a accepté votre demande : votre niveau est désormais {{niveau}}.',
      'Vous voyez maintenant les campagnes de stage de ce niveau dans « Ma campagne de stage ». Vos sujets des années précédentes restent consultables.',
    ].join('\n\n'),
    libelleBouton: null,
  },
  CHANGEMENT_NIVEAU_REFUSE: {
    libelle: 'Changement de niveau refusé',
    variables: ['prenom', 'nom', 'formation', 'niveau', 'motif'],
    avecLien: false,
    sujet: 'Votre demande de changement de niveau n’a pas été acceptée',
    titre: 'Changement de niveau refusé',
    corps: [
      'Bonjour {{prenom}},',
      'Votre demande de passage en {{niveau}} n’a pas été acceptée par le référent de la formation.',
      'Motif : {{motif}}',
      'Votre niveau actuel est inchangé. Si vous pensez qu’il s’agit d’une erreur, contactez le référent de la formation.',
    ].join('\n\n'),
    libelleBouton: null,
  },
};

export function estCodeModele(c: string): c is CodeModele {
  return c in MODELES_DEFAUT;
}

/** Modèle en vigueur : version personnalisée en base, sinon modèle par défaut. */
export async function modeleEnVigueur(code: CodeModele): Promise<Modele & { personnalise: boolean }> {
  const m = await prisma.modeleEmail.findUnique({ where: { code } });
  const d = MODELES_DEFAUT[code];
  return m
    ? { sujet: m.sujet, titre: m.titre, corps: m.corps, libelleBouton: m.libelleBouton, personnalise: true }
    : { sujet: d.sujet, titre: d.titre, corps: d.corps, libelleBouton: d.libelleBouton, personnalise: false };
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const remplir = (t: string, v: Record<string, string>) => t.replace(/\{\{\s*(\w+)\s*\}\}/g, (_x, k: string) => v[k] ?? '');

/** Produit sujet, HTML et texte d'un modèle avec ses variables ({{prenom}}, {{lien}}, …). */
export function rendre(m: Modele, variables: Record<string, string>): { sujet: string; html: string; texte: string } {
  const sujet = remplir(m.sujet, variables);
  const titre = remplir(m.titre, variables);
  const paragraphes = remplir(m.corps, variables).split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  const url = variables['lien'];
  const bouton = url && m.libelleBouton ? { libelle: remplir(m.libelleBouton, variables), url } : undefined;
  const html = `<!doctype html><html lang="fr"><body style="margin:0;background:#f4f5f7;font-family:Arial,Helvetica,sans-serif;color:#1f2937">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:8px;padding:28px">
<tr><td style="font-size:13px;color:#6b7280;padding-bottom:8px">${esc(NOM_APPLI)}</td></tr>
<tr><td style="font-size:20px;font-weight:bold;padding-bottom:16px">${esc(titre)}</td></tr>
${paragraphes.map((p) => `<tr><td style="font-size:15px;line-height:1.55;padding-bottom:12px">${esc(p).replace(/\n/g, '<br>')}</td></tr>`).join('')}
${bouton ? `<tr><td style="padding:12px 0 18px"><a href="${esc(bouton.url)}" style="background:#4f46e5;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:6px;font-weight:bold;display:inline-block">${esc(bouton.libelle)}</a></td></tr>
<tr><td style="font-size:12px;color:#6b7280;line-height:1.5">Si le bouton ne fonctionne pas, copiez ce lien dans votre navigateur :<br><span style="word-break:break-all">${esc(bouton.url)}</span></td></tr>` : ''}
<tr><td style="font-size:12px;color:#9ca3af;padding-top:20px">Message automatique, merci de ne pas y répondre directement.</td></tr>
</table></td></tr></table></body></html>`;
  const texte = [NOM_APPLI, '', titre, '', ...paragraphes, ...(bouton ? ['', `${bouton.libelle} : ${bouton.url}`] : [])].join('\n');
  return { sujet, html, texte };
}

/** Variables d'exemple pour l'aperçu et l'e-mail de test d'un modèle. */
export function variablesExemple(): Record<string, string> {
  return {
    prenom: 'Camille', nom: 'MARTIN', formation: 'Master MIAGE', niveau: 'Master MIAGE – M2', motif: 'Numéro étudiant inconnu de la scolarité.',
    lien: `${env.frontendUrl}/definir-mot-de-passe?token_hash=exemple&type=invite`,
  };
}

// ---------- Liens d'accès (générés par Supabase, envoyés par l'application) ----------
type TypeLien = 'invite' | 'recovery';

async function genererLien(type: TypeLien, email: string, meta?: Record<string, string>): Promise<{ url: string; idUtilisateur: string }> {
  const redirectTo = `${env.frontendUrl}/definir-mot-de-passe`;
  const r = type === 'invite'
    ? await supabaseAdmin.auth.admin.generateLink({ type: 'invite', email, options: { data: meta, redirectTo } })
    : await supabaseAdmin.auth.admin.generateLink({ type: 'recovery', email, options: { redirectTo } });
  if (r.error || !r.data.user || !r.data.properties?.hashed_token) {
    throw new HttpError(422, `Supabase Auth : ${r.error?.message ?? 'lien non généré'}`);
  }
  const url = `${env.frontendUrl}/definir-mot-de-passe?token_hash=${encodeURIComponent(r.data.properties.hashed_token)}&type=${type}`;
  return { url, idUtilisateur: r.data.user.id };
}

async function messageAcces(type: TypeLien, prenom: string | null, nom: string | null, url: string) {
  const m = await modeleEnVigueur(type === 'invite' ? 'INVITATION' : 'REINITIALISATION');
  return rendre(m, { prenom: prenom ?? '', nom: nom ?? '', lien: url });
}

/**
 * Crée le compte (lien d'invitation généré par Supabase) et envoie l'e-mail par le SMTP de l'application.
 * Renvoie null si aucun SMTP n'est configuré (l'appelant utilise alors l'envoi Supabase).
 */
export async function inviterParSmtp(email: string, prenom: string, nom: string):
  Promise<{ id: string; emailEnvoye: boolean; erreurEmail?: string } | null> {
  const smtp = await configurationActive();
  if (!smtp) return null;
  const lien = await genererLien('invite', email, { prenom, nom });
  const m = await messageAcces('invite', prenom, nom, lien.url);
  try {
    await envoyer(smtp, email, m.sujet, m.html, m.texte);
    return { id: lien.idUtilisateur, emailEnvoye: true };
  } catch (e) {
    return { id: lien.idUtilisateur, emailEnvoye: false, erreurEmail: (e as Error).message };
  }
}

/**
 * Renvoie un lien pour définir le mot de passe par le SMTP de l'application :
 * invitation si le compte n'a jamais été confirmé, réinitialisation sinon.
 * Renvoie null si aucun SMTP n'est configuré.
 */
export async function envoyerLienParSmtp(email: string, prenom: string | null, confirme: boolean):
  Promise<'invitation' | 'reinitialisation' | null> {
  const smtp = await configurationActive();
  if (!smtp) return null;
  let type: TypeLien = confirme ? 'recovery' : 'invite';
  let lien: { url: string };
  try {
    lien = await genererLien(type, email);
  } catch {
    // Compte existant non confirmé refusé en « invite » : le lien de réinitialisation confirme aussi l'adresse
    type = 'recovery';
    lien = await genererLien(type, email);
  }
  const m = await messageAcces(type, prenom, null, lien.url);
  try {
    await envoyer(smtp, email, m.sujet, m.html, m.texte);
  } catch (e) {
    throw new HttpError(502, `Envoi impossible par le serveur SMTP : ${(e as Error).message}`);
  }
  return type === 'invite' ? 'invitation' : 'reinitialisation';
}

/** E-mail de test de la configuration SMTP (écran Paramètres). */
export async function envoyerTest(p: ParametresSmtp, a: string): Promise<void> {
  const m = rendre({
    sujet: 'Test de la configuration SMTP',
    titre: 'E-mail de test',
    corps: `Bonjour,\n\nCet e-mail confirme que le serveur SMTP ${p.hote}:${p.port} est correctement configuré pour la plate-forme.`,
    libelleBouton: null,
  }, {});
  await envoyer(p, a, m.sujet, m.html, m.texte);
}

/** Envoie un modèle avec des variables par le SMTP actif ; renvoie false si aucun SMTP n'est configuré. */
export async function envoyerModele(code: CodeModele, a: string, variables: Record<string, string>, modele?: Modele): Promise<boolean> {
  const smtp = await configurationActive();
  if (!smtp) return false;
  const m = rendre(modele ?? (await modeleEnVigueur(code)), variables);
  await envoyer(smtp, a, m.sujet, m.html, m.texte);
  return true;
}
