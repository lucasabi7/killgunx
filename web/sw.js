// Cache do app: depois de aberto uma vez com internet, abre mesmo sem sinal (treino solo funciona offline).
const C = 'mirareal-v0.1.0';
const FILES = ['./', 'index.html', 'style.css', 'manifest.webmanifest', 'icon.svg', 'vendor/peerjs.min.js',
  'js/main.js', 'js/weapons.js', 'js/detect.js', 'js/audio.js', 'js/net.js', 'js/host.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())));
// rede primeiro (para pegar versões novas de teste), cache se estiver sem sinal
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { const cp = r.clone(); caches.open(C).then(c => c.put(e.request, cp)); return r; }).catch(() => caches.match(e.request)));
});
