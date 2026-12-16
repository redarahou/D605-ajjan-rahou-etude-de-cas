// Configuration de production (Vercel).
// La clé « publishable » Supabase est publique par conception : la sécurité repose sur la RLS
// et sur l'API (jeton vérifié côté serveur). Ne jamais mettre la clé service_role ici.
export const environment = {
  production: true,
  supabaseUrl: 'https://suhxudagxtdhltxywwqn.supabase.co',
  supabasePublishableKey: 'sb_publishable_IjfHyKZI2AmjX-KHN6ettQ_B8mWM1-G',
  // URL de l'API Express (projet Vercel du backend) ; '/api' si servie sur le même domaine
  apiUrl: '/api',
};
