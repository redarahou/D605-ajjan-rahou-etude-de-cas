import { existsSync } from 'node:fs';
import dotenv from 'dotenv';

// En local : .env.development (s'il existe) puis .env ; sur Vercel, aucun fichier, les variables du projet sont utilisées.
dotenv.config({ path: ['.env.development', '.env'].filter((f) => existsSync(f)), quiet: true } as dotenv.DotenvConfigOptions);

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
  /** Origines autorisées (CORS) ; vide = même domaine uniquement (déploiement Vercel unique). */
  frontendUrl: lire('FRONTEND_URL') ?? (urlVercel ? `https://${urlVercel}` : 'http://localhost:4200'),
  corsOrigines: lire('FRONTEND_URL')?.split(',') ?? ['http://localhost:4200'],
  port: Number(process.env.PORT ?? 3000),
};
