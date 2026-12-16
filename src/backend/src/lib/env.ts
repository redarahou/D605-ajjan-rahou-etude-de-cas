import 'dotenv/config';

function requis(nom: string): string {
  const v = process.env[nom];
  if (!v) throw new Error(`Variable d'environnement manquante : ${nom}`);
  return v;
}

export const env = {
  supabaseUrl: requis('SUPABASE_URL'),
  supabaseServiceRoleKey: requis('SUPABASE_SERVICE_ROLE_KEY'),
  frontendUrl: process.env.FRONTEND_URL ?? 'http://localhost:4200',
  port: Number(process.env.PORT ?? 3000),
};
