import { environment } from '../../environments/environment';

/**
 * Configuration du front, externalisée dans « config.json » à côté de index.html (dist/browser).
 * Source dans le projet : src/frontend/config/config.json (copié tel quel à la compilation).
 * En production, le fichier est lu au démarrage, avant Angular : on peut donc changer l'adresse de l'API
 * ou du projet Supabase sur le serveur (Tomcat, Vercel…) sans recompiler. Les valeurs compilées
 * (environment.ts) servent de repli si le fichier est absent ; en développement (ng serve), seules
 * les valeurs de environment.development.ts sont utilisées.
 * Ne contient que des valeurs publiques : jamais la clé service_role ni un mot de passe.
 */
export interface ConfigApp {
  /** Adresse de l'API, absolue (https://serveur/api) ou relative au front (/api). */
  apiUrl: string;
  supabaseUrl: string;
  /** Clé « publishable » (publique) de Supabase. */
  supabasePublishableKey: string;
}

let courante: ConfigApp = {
  apiUrl: environment.apiUrl,
  supabaseUrl: environment.supabaseUrl,
  supabasePublishableKey: environment.supabasePublishableKey,
};

/** Configuration en vigueur (après chargerConfig). */
export function config(): ConfigApp {
  return courante;
}

/** Lit config.json (jamais depuis le cache) ; à appeler avant le démarrage d'Angular. */
export async function chargerConfig(): Promise<void> {
  if (!environment.production) return;
  try {
    const r = await fetch(new URL('config.json', document.baseURI).href, { cache: 'no-store' });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const lu = (await r.json()) as Partial<ConfigApp>;
    const propre = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim().replace(/\/+$/, '') : undefined);
    courante = {
      apiUrl: propre(lu.apiUrl) ?? courante.apiUrl,
      supabaseUrl: propre(lu.supabaseUrl) ?? courante.supabaseUrl,
      supabasePublishableKey: propre(lu.supabasePublishableKey) ?? courante.supabasePublishableKey,
    };
  } catch (err) {
    console.warn('config.json illisible : configuration compilée utilisée', err);
  }
}
