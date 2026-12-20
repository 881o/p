// ネットワークファースト：まず取得し、失敗・遅延時はキャッシュを使う
const CACHE = "masa-chat-v2";
const ASSETS = ["./", "index.html", "style.css", "app.js", "manifest.webmanifest", "image/banner.webp", "image/heiko.webp", "image/hikaru.webp", "image/icon.png", "image/icon-192.png", "image/icon-512.png", "image/icon-512-maskable.png", "image/apple-touch-icon.png", "image/masa-full.webp", "image/mirai.webp", "image/riko.webp", "image/school.webp", "image/sumire.webp"];
const HOSTS = [self.location.host, "fonts.googleapis.com", "fonts.gstatic.com"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith("masa-") && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || !HOSTS.includes(url.host)) return;
  const network = fetch(req, url.host === self.location.host ? { cache: "no-cache" } : undefined).then(async res => {
    if (res.ok || res.type === "opaque") {
      const cache = await caches.open(CACHE);
      await cache.put(req, res.clone());
    }
    return res;
  });
  const cached = () => caches.match(req, { ignoreSearch: req.mode === "navigate" })
    .then(r => r || (req.mode === "navigate" ? caches.match("index.html") : undefined));
  const slow = new Promise(resolve => setTimeout(resolve, 4000))
    .then(cached).then(r => r || network);
  e.respondWith(Promise.race([network, slow]).catch(() => cached().then(r => r || Response.error())));
  e.waitUntil(network.catch(() => {}));
});
