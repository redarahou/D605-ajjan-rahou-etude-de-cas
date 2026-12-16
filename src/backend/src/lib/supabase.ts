import { createClient } from '@supabase/supabase-js';
import { env } from './env';

/** Client Supabase côté serveur (clé service_role) : vérification des jetons et gestion des comptes. */
export const supabaseAdmin = createClient(env.supabaseUrl, env.supabaseServiceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});
