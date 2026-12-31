// Prima la rete, poi la copia salvata: l'app si apre anche senza connessione.
const COPIA = 'dindy-11';
const FILE = ['./', 'index.html', 'stile.css', 'manifest.webmanifest', 'js/app.js', 'js/accesso.js', 'js/dati.js', 'js/icone.js', 'js/logica.js', 'js/analisi.js', 'js/report.js', 'js/coppia.js', 'script/paypal.txt', 'script/appsscript.txt', 'vendor/supabase.js', 'font/bricolage.woff2', 'font/instrument.woff2', 'icone/icona.svg'];
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(COPIA).then((c) => c.addAll(FILE.map((f) => new Request(f, { cache: 'reload' }))))); });
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith('dindy-') && x !== COPIA).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then((r) => { if (r.ok) { const c = r.clone(); caches.open(COPIA).then((x) => x.put(e.request, c)); } return r; }).catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || (e.request.mode === 'navigate' ? caches.match('index.html') : Response.error())));
});
