/* Service worker Doorprize: menyimpan semua file aplikasi supaya jalan tanpa internet.
   Dibuat otomatis oleh scripts/gen-sw.mjs setelah build. */
const VERSION = "__VERSION__";
const FILES = __FILES__;
const NS = "__NS__"; // kosong = versi utama, "staging" = versi uji
const CACHE = NS ? `doorprize-${NS}-${VERSION}` : `doorprize-${VERSION}`;
// Salinan milik versi ini saja (versi utama tidak menghapus salinan staging, dan sebaliknya).
const MINE = NS ? new RegExp(`^doorprize-${NS}-[0-9a-f]{12}$`) : /^doorprize-[0-9a-f]{12}$/;
const scopeUrl = (p) => new URL(p, self.registration.scope).toString();

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(FILES.map((f) => new Request(scopeUrl(f), { cache: "reload" }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    (async () => {
      await self.clients.claim();
      // Versi lama dihapus hanya kalau tidak ada jendela lain yang terbuka,
      // supaya show yang sedang berjalan tetap bisa memuat file versinya sendiri.
      const open = await self.clients.matchAll({ includeUncontrolled: true });
      if (open.length <= 1) {
        const keys = await caches.keys();
        await Promise.all(keys.filter((k) => MINE.test(k) && k !== CACHE).map((k) => caches.delete(k)));
      }
    })(),
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // Versi utama tidak mengurus halaman versi staging (staging punya service worker sendiri).
  if (!NS && url.pathname.startsWith(new URL("staging/", self.registration.scope).pathname)) return;

  if (req.mode === "navigate") {
    // Halaman: LANGSUNG dari salinan versi ini (tidak menunggu internet), jadi selalu cepat terbuka.
    // Versi baru tetap terdeteksi: browser memeriksa sw.js di belakang layar, dan operator diberi tahu
    // "Versi baru siap" (halaman salinan selalu cocok dengan file kode versinya sendiri).
    e.respondWith(
      (async () => {
        const hit = await caches.match(req, { ignoreSearch: true, cacheName: CACHE });
        if (hit) return hit;
        try {
          return await fetch(req);
        } catch {
          return (await caches.match(req, { ignoreSearch: true })) || (await caches.match(scopeUrl("./")));
        }
      })(),
    );
    return;
  }

  // File lain (kode, font, gambar): pakai salinan dulu, internet hanya kalau belum ada.
  e.respondWith(
    (async () => {
      const hit = await caches.match(req, { ignoreSearch: req.url.includes("/fonts/") });
      if (hit) return hit;
      const net = await fetch(req);
      if (net.ok) {
        const copy = net.clone();
        caches.open(CACHE).then((c) => c.put(req, copy));
      }
      return net;
    })(),
  );
});

self.addEventListener("message", (e) => {
  if (e.data === "version") e.source?.postMessage({ t: "sw-version", version: VERSION, files: FILES.length });
});
