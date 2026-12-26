/* Limpieza DGRFISS – service worker
   Busca siempre la versión nueva en internet; si no hay conexión, muestra la última guardada.
   No guarda nada de los datos (los pedidos a Google pasan directo).
   v2: muestra las notificaciones push (Firebase) y abre la app al tocarlas. */
const CACHE = 'limpieza-v4';
const ARCHIVOS = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARCHIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(req)
      .then(res => {
        const copia = res.clone();
        caches.open(CACHE).then(c => c.put(req, copia));
        return res;
      })
      .catch(() => caches.match(req).then(r => r || caches.match('./index.html')))
  );
});

/* ---------- Notificaciones push ---------- */
self.addEventListener('push', e => {
  let p = {};
  try { p = e.data ? e.data.json() : {}; } catch (err) { p = { data: { title: 'Limpieza DGRFISS', body: e.data ? e.data.text() : '' } }; }
  const d = p.data || p.notification || p;
  const titulo = d.title || 'Limpieza DGRFISS';
  e.waitUntil(Promise.all([
    self.registration.showNotification(titulo, {
      body: d.body || '', icon: 'icon-192.png', badge: 'icon-192.png',
      tag: d.tag || undefined, renotify: !!d.tag, vibrate: [200, 100, 200],
      data: { id: d.id || '' }   // la app se abre siempre desde donde está instalada
    }),
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => cs.forEach(c => c.postMessage({ tipo: 'push', tag: d.tag || '' })))
  ]));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const id = (e.notification.data && e.notification.data.id) || '';
  const url = self.registration.scope + (id ? '?id=' + encodeURIComponent(id) : '');
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    const abierta = cs.find(c => c.url.startsWith(self.registration.scope));
    if (abierta) { abierta.postMessage({ tipo: id ? 'abrir' : 'push', id }); return abierta.focus(); }
    return self.clients.openWindow(url);
  }));
});
