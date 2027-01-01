/* 天星界・御劍者：離線快取。每次發新版本，把 CACHE 的版本號改掉即可。
   拆檔：圖片 base64 在 art-*.js 文字檔（github push-files 只支援 UTF-8，二進位推不了），
   build.py 產生、index 以 script 載入；art-*.js 列入 FILES 預快取，快取分兩份——
   CACHE（遊戲本體＋art-*.js，照版本換）、IMG_CACHE（舊 img/ 圖片快取，跨版本保留不刪）。
   art-*.js 走 stale-while-revalidate：先用快取立刻顯示，背景抓新版更新快取。 */
const CACHE = 'yujian-v1.9.11';
const IMG_CACHE = 'yujian-img-v1';
const FILES = ['./', './index.html', './art-1.js', './art-2.js', './art-3.js', './art-4.js', './art-5.js', './art-6.js', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-180.png', './icon-maskable-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

// 只清掉這個遊戲自己的舊本體快取，不碰圖片快取、不碰同網域其他 App 的東西
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('yujian-') && k !== CACHE && k !== IMG_CACHE).map(k => caches.delete(k))))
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
  } else if (/\/art-\d+\.js$/.test(url.pathname) || /\/img\//.test(url.pathname)) {
    // art-*.js（圖片 base64）與舊 img/：快取先行立刻顯示，背景更新（stale-while-revalidate）
    e.respondWith(caches.open(IMG_CACHE).then(cache => cache.match(req).then(hit => hit || caches.match(req)).then(hit => {
      const net = fetch(req).then(res => { if (res.ok) cache.put(req, res.clone()); return res; }).catch(() => hit);
      return hit || net;
    })));
  } else {
    // 圖示等其他檔案：先用存起來的；第一次拿到就存一份
    e.respondWith(caches.match(req).then(r => r || fetch(req).then(res => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); } return res; })));
  }
});
