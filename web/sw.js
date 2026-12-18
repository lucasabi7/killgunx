// Cache do app: depois de aberto uma vez com internet, abre mesmo sem sinal (treino solo funciona offline).
const C = 'killgunx-v0.3.0';
const FILES = ['./', 'index.html', 'style.css', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'img/scene.jpg', 'img/logo.png',
  'vendor/peerjs.min.js', 'vendor/three/three.module.js', 'vendor/three/three.core.js',
  'vendor/three/addons/RoomEnvironment.js', 'vendor/three/addons/RoundedBoxGeometry.js', 'vendor/three/addons/BufferGeometryUtils.js',
  'js/main.js', 'js/catalog.js', 'js/vision.js', 'js/audio.js', 'js/net.js', 'js/host.js', 'js/gfx/engine.js', 'js/gfx/models.js'];
// arquivos grandes que nunca mudam dentro de uma versão: cache primeiro (a IA ~20 MB baixa só uma vez)
const HEAVY = /\/(vendor|models)\//;
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())));
const save = (req, r) => { if (r.ok) { const cp = r.clone(); caches.open(C).then(c => c.put(req, cp)); } return r; };
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/dev/')) return;
  if (HEAVY.test(u.pathname)) e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(r => save(e.request, r))));
  // o resto: rede primeiro (para pegar versões novas de teste), cache se estiver sem sinal
  else e.respondWith(fetch(e.request).then(r => save(e.request, r)).catch(() => caches.match(e.request)));
});
