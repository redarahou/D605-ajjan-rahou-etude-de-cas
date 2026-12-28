import { SupabaseClient, createClient } from '@supabase/supabase-js';
import { config } from './config';

let client: SupabaseClient | null = null;

/** Crée le client au premier usage, une fois config.json lu (voir chargerConfig dans main.ts). */
function obtenir(): SupabaseClient {
  if (!client) {
    const c = config();
    client = createClient(c.supabaseUrl, c.supabasePublishableKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    });
  }
  return client;
}

/** Client Supabase du navigateur : authentification et temps réel (les données passent par l'API). */
export const supabase: SupabaseClient = new Proxy({} as SupabaseClient, {
  get(_cible, prop) {
    const c = obtenir();
    const v = Reflect.get(c, prop, c);
    return typeof v === 'function' ? v.bind(c) : v;
  },
});
