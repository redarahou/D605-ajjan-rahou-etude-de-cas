/*
 * Service worker de la plate-forme (PWA) :
 * - interface (scripts, styles, polices, icônes) mise en cache pour un démarrage rapide ;
 * - pages : réseau d'abord, page « Hors ligne » si pas de connexion ;
 * - jamais de cache pour l'API ni pour Supabase (données toujours à jour, rien de personnel stocké).
 */
const VERSION = 'v3';
const CACHE = `tuteurs-${VERSION}`;
const PRECACHE = ['/offline.html', '/icons/icon-192.png', '/manifest.webmanifest'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((cles) => Promise.all(cles.filter((k) => k.startsWith('tuteurs-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Pages de l'application : réseau d'abord, page hors ligne en secours
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).catch(() => caches.match('/offline.html')));
    return;
  }
  // Données : jamais en cache
  // API et configuration externalisée (config.json) : toujours depuis le réseau, jamais mises en cache
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/') || url.pathname.endsWith('/config.json')) return;

  // Fichiers statiques (noms versionnés par la compilation) : cache d'abord, mis à jour en arrière-plan
  if (/\.(js|css|woff2?|ttf|png|svg|ico|webmanifest)$/.test(url.pathname)) {
    e.respondWith(
      caches.open(CACHE).then(async (c) => {
        const enCache = await c.match(req);
        const reseau = fetch(req).then((r) => { if (r.ok) c.put(req, r.clone()); return r; }).catch(() => enCache);
        return enCache || reseau;
      }),
    );
  }
});

// ---------- Notifications push (Web Push) ----------
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { message: e.data ? e.data.text() : '' }; }
  const titre = d.titre || 'Tuteurs de stage';
  e.waitUntil(self.registration.showNotification(titre, {
    body: d.message || 'Nouvelle notification',
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    tag: d.type || undefined,
    renotify: !!d.type,
    data: { lien: d.lien || '/notifications' },
  }));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const lien = (e.notification.data && e.notification.data.lien) || '/notifications';
  e.waitUntil((async () => {
    const fenetres = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of fenetres) {
      if (new URL(c.url).origin === self.location.origin) {
        await c.focus();
        if ('navigate' in c) await c.navigate(lien).catch(() => undefined);
        return;
      }
    }
    await self.clients.openWindow(lien);
  })());
});
