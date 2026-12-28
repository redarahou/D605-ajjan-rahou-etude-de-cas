import { existsSync } from 'node:fs';
import dotenv from 'dotenv';

// En local : config/.env.development (npm run dev) ou config/.env.main (npm run dev:main), s'il existe, puis config/.env.
// Sur Vercel, aucun de ces fichiers n'existe : les variables du projet sont utilisées.
// Configuration externalisée (serveur Tomcat/Windows…) : fichier donné par --config=<chemin> ou API_CONFIG ;
// il est alors le seul lu, et doit exister.
const explicite = process.argv.find((a) => a.startsWith('--config='))?.slice('--config='.length) ?? process.env['API_CONFIG'];
if (explicite && !existsSync(explicite)) throw new Error(`Fichier de configuration introuvable : ${explicite}`);
const fichier = process.argv.includes('--main') || process.env['APP_ENV'] === 'main' ? '.env.main' : '.env.development';
// Dossier config/ du backend ; l'ancien emplacement (racine du backend) reste lu en repli.
const candidats = [`config/${fichier}`, fichier, 'config/.env', '.env'];
dotenv.config({ path: explicite ? [explicite] : candidats.filter((f) => existsSync(f)), quiet: true } as dotenv.DotenvConfigOptions);

/**
 * Variables d'environnement. Sur Vercel, l'intégration Supabase fournit des variables préfixées
 * DB_CNX_D605_… : on les utilise si les noms « génériques » ne sont pas définis.
 */
function lire(...noms: string[]): string | undefined {
  for (const n of noms) {
    const v = process.env[n];
    if (v) return v;
  }
  return undefined;
}

function requis(...noms: string[]): string {
  const v = lire(...noms);
  if (!v) throw new Error(`Variable d'environnement manquante : ${noms.join(' ou ')}`);
  return v;
}

// Prisma lit DATABASE_URL / DIRECT_URL : on les renseigne avant la création du client
process.env.DATABASE_URL ??= lire('DB_CNX_D605_POSTGRES_PRISMA_URL');
process.env.DIRECT_URL ??= lire('DB_CNX_D605_POSTGRES_URL_NON_POOLING') ?? process.env.DATABASE_URL;

const urlVercel = lire('VERCEL_BRANCH_URL', 'VERCEL_URL');

export const env = {
  supabaseUrl: requis('SUPABASE_URL', 'DB_CNX_D605_SUPABASE_URL'),
  supabaseServiceRoleKey: requis('SUPABASE_SERVICE_ROLE_KEY', 'DB_CNX_D605_SUPABASE_SERVICE_ROLE_KEY'),
  /** Adresse des liens envoyés par e-mail : la première de FRONTEND_URL. */
  frontendUrl: lire('FRONTEND_URL')?.split(',')[0].trim() ?? (urlVercel ? `https://${urlVercel}` : 'http://localhost:4200'),
  /** Origines autorisées (CORS) : toutes celles de FRONTEND_URL, séparées par des virgules. */
  corsOrigines: lire('FRONTEND_URL')?.split(',').map((o) => o.trim()) ?? ['http://localhost:4200'],
  port: Number(process.env.PORT ?? 3000),
};
