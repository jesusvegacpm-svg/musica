// Guarda la app y el catálogo de obras para que abra rápido; los datos de Spotify siempre se piden en directo.
const CACHE = "clasica-v1";
const SHELL = ["./", "clasica.css", "nombres.js", "motor.js", "spotify.js", "app.js", "obras.json", "manifest.webmanifest", "icon.svg", "../style.css", "../config.js"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL))); self.skipWaiting(); });
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith("clasica-") && k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  const red = () => fetch(e.request).then((r) => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); } return r; });
  // El catálogo pesa más y casi no cambia: primero la copia guardada. Lo demás, primero la red.
  if (url.pathname.endsWith("/obras.json")) e.respondWith(caches.match(e.request).then((r) => r || red()));
  else e.respondWith(red().catch(() => caches.match(e.request, { ignoreSearch: true })));
});
