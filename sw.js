/* 天星界・御劍者：離線快取。每次發新版本，把 CACHE 的版本號改掉即可 */
const CACHE = 'yujian-v0.71.0';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-180.png', './icon-maskable-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

// 只清掉這個遊戲自己的舊快取，不碰同網域其他 App 的東西
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('yujian-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (/\.(m4a|mp3|ogg|mp4)$/.test(url.pathname)) return; // 音樂直接走網路（播放器會分段要檔案，不經過離線快取）
  if (req.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname.endsWith('/')) {
    // 遊戲本體：有網路就拿最新版，沒網路才用存在手機裡的那份
    e.respondWith(fetch(req)
      .then(res => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); } return res; })
      .catch(() => caches.match(req).then(r => r || caches.match('./index.html'))));
  } else {
    // 圖示、開場圖：先用存起來的；第一次拿到就存一份（v0.32）
    e.respondWith(caches.match(req).then(r => r || fetch(req).then(res => { if (res.ok && /\/img\//.test(url.pathname)) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); } return res; })));
  }
});
