// Service worker do Jogo ou Passo?: o app abre sem internet e se atualiza sozinho.
const VERSAO = 'jop-b0b7438f10';
const NUCLEO = ['./', './index.html', './manifest.webmanifest', './icones/icone-192.png', './icones/icone-512.png', './icones/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSAO).then(c => c.addAll(NUCLEO)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSAO).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
const guardar = (req, res) => { if (res && res.ok) { const c = res.clone(); caches.open(VERSAO).then(k => k.put(req, c)); } return res; };
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.origin === location.origin && u.pathname.includes('/dados/')) {
    // dados da CAIXA: sempre a versão mais nova; sem internet, a última guardada
    e.respondWith(fetch(req).then(r => guardar(req, r)).catch(() => caches.match(req)));
    return;
  }
  if (u.origin === location.origin) {
    // o app: abre na hora do que está guardado e busca a versão nova em segundo plano
    e.respondWith(caches.match(req, { ignoreSearch: true }).then(m => {
      const rede = fetch(req).then(r => guardar(req, r)).catch(() => m);
      return m || rede;
    }));
    return;
  }
  if (/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) {
    e.respondWith(caches.match(req).then(m => m || fetch(req).then(r => guardar(req, r))));
  }
});
