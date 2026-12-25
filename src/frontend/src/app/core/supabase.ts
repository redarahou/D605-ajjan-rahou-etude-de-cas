import { createClient } from '@supabase/supabase-js';
import { environment } from '../../environments/environment';

/** Client Supabase du navigateur : authentification uniquement (les données passent par l'API). */
export const supabase = createClient(environment.supabaseUrl, environment.supabasePublishableKey, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});
