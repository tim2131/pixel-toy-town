// 輕量 PWA：靜態資源「先快取後更新」、頁面「網路優先、離線時給離線頁」；API 一律走網路（不快取個人資料與交易）
const V = 'ptt-v4'
const SHELL = ['/', '/offline.html', '/favicon.svg', '/icon-192.png', '/mode.js']
self.addEventListener('install', (e) => { e.waitUntil(caches.open(V).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())) })
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())) })
self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url)
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(V).then((c) => c.put('/', copy)); return r }).catch(() => caches.match('/offline.html')))
    return
  }
  // /assets/ 底下是打包後帶雜湊的檔名，內容永遠不變：有快取就直接用，不用每次再背景重抓
  if (url.pathname.startsWith('/assets/')) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((r) => { if (r.ok) { const copy = r.clone(); caches.open(V).then((c) => c.put(req, copy)) } return r })))
    return
  }
  if (/\.(js|css|png|svg|woff2?|webp|jpg)$/.test(url.pathname)) {
    e.respondWith(caches.match(req).then((hit) => {
      const net = fetch(req).then((r) => { if (r.ok) { const copy = r.clone(); caches.open(V).then((c) => c.put(req, copy)) } return r }).catch(() => hit)
      return hit || net
    }))
  }
})
