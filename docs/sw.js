// يعمل التطبيق بلا إنترنت بعد أول فتح. يتغيّر الإصدار تلقائيًا مع كل بناء.
const C = 'elab-ed68c4a81d', FILES = ["./", "index.html", "js/app.js", "js/book.js", "js/draw.js", "js/dsl.js", "js/engine.js", "js/icons.js", "js/instruments.js", "js/lessons1.js", "js/lessons2.js", "js/lessons3.js", "js/lessons4.js", "js/mcu.js", "js/partinfo.js", "js/parts.js", "js/stage.js", "js/widgets.js", "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png", "icons/icon.svg", "manifest.webmanifest"];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (u.origin === location.origin) e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request)));
  else if (/fonts\.(googleapis|gstatic)\.com/.test(u.host)) e.respondWith(caches.open(C + '-f').then(c => c.match(e.request).then(r => r || fetch(e.request).then(n => { c.put(e.request, n.clone()); return n; }))));
});
