// Entre Ciel et Terre — fonctionnement hors ligne
const VERSION = 'ect-v26';
const FICHIERS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icones/icone-192.png',
  './icones/icone-512.png',
  './icones/icone-maskable-512.png',
  './icones/icone-180.png',
  './polices/lora.ttf',
  './polices/lora-italique.ttf'
];

// Version 26 : à chaque mise à jour, les fichiers sont repris sur le serveur, jamais dans le cache du navigateur
self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(VERSION)
      .then(c => Promise.all(FICHIERS.map(u => fetch(u, { cache: 'reload' }).then(rep => {
        if (!rep.ok) throw new Error(u);
        return c.put(u, rep);
      }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(cles => Promise.all(cles.filter(k => k !== VERSION && k !== 'ect-polices').map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Polices Google : gardées pour toujours après le premier chargement
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(
      caches.open('ect-polices').then(c => c.match(req).then(r => r || fetch(req).then(rep => {
        if (rep.ok || rep.type === 'opaque') c.put(req, rep.clone());
        return rep;
      }).catch(() => new Response('', { status: 503 }))))
    );
    return;
  }

  if (url.origin !== location.origin) return;

  // Appli : d'abord le cache, puis mise à jour en arrière-plan (version 26 : les fichiers sont vérifiés auprès du serveur)
  e.respondWith(
    caches.open(VERSION).then(c => c.match(req, { ignoreSearch: true }).then(enCache => {
      const reseau = (req.mode === 'navigate' ? fetch(req) : fetch(req, { cache: 'no-cache' })).then(rep => {
        if (rep.ok) c.put(req, rep.clone());
        return rep;
      }).catch(() => enCache || c.match('./index.html'));
      return enCache || reseau;
    }))
  );
});
