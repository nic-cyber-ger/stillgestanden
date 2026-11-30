// Stillgestanden! – Service Worker
// Immer zuerst aus dem Netz laden (damit Updates sofort ankommen),
// nur ohne Verbindung auf die gespeicherte Version zurückfallen.
const CACHE = 'stillgestanden-v5';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  // Nur eigene Dateien; Server-Anfragen an Supabase, Karten usw. laufen unverändert
  if(e.request.method !== 'GET' || u.origin !== self.location.origin) return;
  e.respondWith(
    // Seite selbst immer frisch vom Server holen, nicht aus dem Browser-Zwischenspeicher
    (e.request.mode === 'navigate' || u.pathname.endsWith('/index.html') ? fetch(e.request.url, {cache:'no-cache', credentials:'same-origin'}) : fetch(e.request)).then(r => {
      const copy = r.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy));
      return r;
    }).catch(() => caches.match(e.request).then(m => m || caches.match('./index.html')))
  );
});

// Push-Benachrichtigungen aufs Handy
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch(x) { d = {b: e.data ? e.data.text() : ''}; }
  e.waitUntil(self.registration.showNotification(d.t || 'Stillgestanden!', {
    body: d.b || '', icon: './icon-192.png', badge: './badge-96.png', lang: 'de',
    tag: d.tag || undefined, renotify: !!d.tag, data: {kat: d.kat || ''}
  }));
});
// Antippen öffnet das Spiel (oder holt es nach vorn)
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const ziel = new URL('./?von=push&kat=' + encodeURIComponent((e.notification.data || {}).kat || ''), self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({type: 'window', includeUncontrolled: true}).then(list => {
    for(const c of list){ if(c.url.startsWith(self.registration.scope) && 'focus' in c){ c.postMessage({push: (e.notification.data || {}).kat || ''}); return c.focus(); } }
    return self.clients.openWindow(ziel);
  }));
});
