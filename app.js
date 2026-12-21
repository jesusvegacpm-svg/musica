// Música: interfaz personal para Spotify, centrada en tu colección.
const CLIENT_ID = window.SPOTIFY_CLIENT_ID;
const REDIRECT_URI = location.origin + location.pathname;
const SCOPES = [
  "user-library-read", "playlist-read-private", "playlist-read-collaborative",
  "user-read-playback-state", "user-modify-playback-state", "user-read-currently-playing",
  "streaming", "user-read-email", "user-read-private",
].join(" ");
const API = "https://api.spotify.com/v1";
const $ = (id) => document.getElementById(id);
const isDesktop = () => matchMedia("(min-width: 1000px)").matches;
const isMobileDevice = /Android|iPhone|iPad/i.test(navigator.userAgent);

// ---------- Iconos ----------
const ICON = {
  play: '<svg width="32" height="32" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4l13 8-13 8z"/></svg>',
  pause: '<svg width="32" height="32" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>',
  prev: '<svg width="30" height="30" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18 5v14l-10-7zM6 5h2v14H6z"/></svg>',
  next: '<svg width="30" height="30" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 5v14l10-7zM16 5h2v14h-2z"/></svg>',
  shuffle: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h3l10 10h3M4 17h3l10-10h3M17 4l3 3-3 3M17 14l3 3-3 3"/></svg>',
  repeat: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 11V9a3 3 0 0 1 3-3h13M17 3l3 3-3 3M20 13v2a3 3 0 0 1-3 3H4M7 21l-3-3 3-3"/></svg>',
  down: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>',
  Smartphone: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="5" y="2" width="14" height="20" rx="2"/><path d="M12 18h.01"/></svg>',
  Computer: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 5h16v10H4zM2 19h20"/></svg>',
  Speaker: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="6" y="3" width="12" height="18" rx="2"/><circle cx="12" cy="14" r="3"/><path d="M12 7h.01"/></svg>',
};
const devIcon = (type) => ICON[type] || (type === "Smartphone" ? ICON.Smartphone : type === "Computer" ? ICON.Computer : ICON.Speaker);

// ---------- Autenticación (PKCE) ----------
function randomString(n) {
  const a = new Uint8Array(n); crypto.getRandomValues(a);
  return Array.from(a, (b) => "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"[b % 62]).join("");
}
async function challengeFrom(v) {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(v));
  return btoa(String.fromCharCode(...new Uint8Array(h))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
async function login() {
  const verifier = randomString(64);
  localStorage.setItem("pkce_verifier", verifier);
  location.href = "https://accounts.spotify.com/authorize?" + new URLSearchParams({
    client_id: CLIENT_ID, response_type: "code", redirect_uri: REDIRECT_URI, scope: SCOPES,
    code_challenge_method: "S256", code_challenge: await challengeFrom(verifier),
  });
}
function saveTokens(t) {
  localStorage.setItem("access_token", t.access_token);
  if (t.refresh_token) localStorage.setItem("refresh_token", t.refresh_token);
  localStorage.setItem("expires_at", String(Date.now() + (t.expires_in - 60) * 1000));
}
async function tokenRequest(body) {
  const r = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: CLIENT_ID, ...body }),
  });
  if (!r.ok) throw new Error("No se pudo iniciar sesión");
  saveTokens(await r.json());
}
async function handleRedirect() {
  const p = new URLSearchParams(location.search);
  if (!p.get("code")) return;
  await tokenRequest({ grant_type: "authorization_code", code: p.get("code"), redirect_uri: REDIRECT_URI, code_verifier: localStorage.getItem("pkce_verifier") });
  history.replaceState(null, "", REDIRECT_URI);
}
let refreshing = null;
async function getToken() {
  if (Date.now() > Number(localStorage.getItem("expires_at") || 0)) {
    const rt = localStorage.getItem("refresh_token");
    if (!rt) return null;
    refreshing = refreshing || tokenRequest({ grant_type: "refresh_token", refresh_token: rt }).finally(() => (refreshing = null));
    await refreshing;
  }
  return localStorage.getItem("access_token");
}
function logout() { localStorage.clear(); location.reload(); }

// ---------- API ----------
async function api(path, opts = {}) {
  const token = await getToken();
  const r = await fetch(path.startsWith("http") ? path : API + path, {
    ...opts, headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
  });
  if (r.status === 204 || r.status === 202) return null;
  const text = await r.text();
  const data = text ? JSON.parse(text) : null;
  if (!r.ok) throw new Error(translate((data && data.error && data.error.message) || r.statusText));
  return data;
}
function translate(msg) {
  if (/no active device/i.test(msg)) return "No hay ningún dispositivo activo. Abre Spotify en el móvil o elige un dispositivo.";
  if (/premium/i.test(msg)) return "Esta acción necesita Spotify Premium.";
  return msg;
}
async function all(path) {
  const items = [];
  let url = path;
  while (url) { const page = await api(url); items.push(...page.items); url = page.next; }
  return items;
}

// ---------- Utilidades de interfaz ----------
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const img = (images, big) => (images && images.length ? (big ? images[0] : images[Math.min(1, images.length - 1)]).url : "");
const names = (artists) => (artists || []).map((a) => a.name).join(", ");
const fmt = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
function status(msg) {
  const s = $("status"); s.textContent = msg; s.style.display = "block";
  clearTimeout(status.t); status.t = setTimeout(() => (s.style.display = "none"), 4000);
}
function row({ title, sub, image, num, dur, cls, onClick }) {
  const b = el("button", "row " + (cls || ""));
  if (image !== undefined) {
    if (image) { const i = el("img"); i.src = image; i.alt = ""; i.loading = "lazy"; i.crossOrigin = "anonymous"; b.append(i); }
    else b.append(el("span", "ph"));
  }
  if (num != null) b.append(el("span", "n", num));
  const t = el("span", "t"); t.append(el("div", "a", title)); if (sub) t.append(el("div", "b", sub)); b.append(t);
  if (dur) b.append(el("span", "d", dur));
  b.addEventListener("click", onClick);
  return b;
}

// ---------- Navegación ----------
const stack = [];
const view = $("view");
function go(title, render, root) {
  if (root) stack.length = 0;
  stack.push({ title, render });
  draw();
}
async function draw() {
  const top = stack[stack.length - 1];
  $("title").textContent = top.title;
  $("count").textContent = "";
  $("back").hidden = stack.length < 2;
  view.replaceChildren(el("div", "center", "Cargando…"));
  drawSide();
  try { await top.render(); } catch (e) { view.replaceChildren(el("div", "center", e.message)); }
  $("main").scrollTop = 0; if (!isDesktop()) window.scrollTo(0, 0);
}
$("back").addEventListener("click", () => { stack.pop(); draw(); });

const SECTIONS = [
  ["Álbumes", () => albums()],
  ["Artistas", () => artists()],
  ["Canciones", () => likedTracks()],
  ["Playlists", () => playlists()],
];
function menuEl(home) {
  const m = el("div", "menu" + (home ? " home" : ""));
  const current = stack[0] && stack[0].title;
  if (home) {
    const b = el("button", "", "Reproduciendo");
    b.addEventListener("click", openNowPlaying); m.append(b);
  }
  for (const [label, fn] of SECTIONS) {
    const b = el("button", !home && current === label ? "sel" : "", label);
    b.addEventListener("click", () => go(label, fn, !home || isDesktop()));
    m.append(b);
  }
  const sh = el("button", "", "Aleatorio"); sh.addEventListener("click", shuffleAll); m.append(sh);
  const out = el("button", "", "Cerrar sesión"); out.addEventListener("click", logout); m.append(out);
  return m;
}
function drawSide() { $("side-menu").replaceChildren(menuEl(false)); }
async function home() {
  if (isDesktop()) { stack.length = 0; return go("Álbumes", albums); }
  view.replaceChildren(menuEl(true));
}

// ---------- Biblioteca ----------
let albumCache = null;
async function savedAlbums() {
  if (!albumCache) albumCache = (await all("/me/albums?limit=50")).map((i) => i.album)
    .sort((a, b) => a.name.localeCompare(b.name, "es"));
  return albumCache;
}
async function albums() {
  const list = await savedAlbums();
  $("count").textContent = list.length;
  const box = el("div", "rows grid");
  for (const al of list) box.append(row({ title: al.name, sub: names(al.artists), image: img(al.images), onClick: () => go(al.name, () => albumView(al)) }));
  view.replaceChildren(box);
}
async function artists() {
  const map = new Map();
  for (const al of await savedAlbums()) for (const ar of al.artists) {
    if (!map.has(ar.id)) map.set(ar.id, { ...ar, albums: [] });
    map.get(ar.id).albums.push(al);
  }
  const arr = [...map.values()].sort((a, b) => a.name.localeCompare(b.name, "es"));
  $("count").textContent = arr.length;
  const box = el("div", "rows");
  for (const ar of arr) box.append(row({
    title: ar.name, sub: ar.albums.length + (ar.albums.length === 1 ? " álbum" : " álbumes"), image: img(ar.albums[0].images),
    onClick: () => openArtist(ar),
  }));
  view.replaceChildren(box);
}
function openArtist(ar) { go(ar.name, () => artistView(ar)); }
// Página de artista: primero lo que tienes guardado, luego el resto de su catálogo
async function artistView(ar) {
  const mine = (await savedAlbums()).filter((al) => al.artists.some((a) => a.id === ar.id))
    .sort((a, b) => (b.release_date || "").localeCompare(a.release_date || ""));
  const albumRow = (al) => row({ title: al.name, sub: [(al.release_date || "").slice(0, 4), tipoAlbum(al)].filter(Boolean).join(" · "), image: img(al.images), onClick: () => go(al.name, () => albumView(al)) });
  const section = (title, list) => {
    const wrap = el("div");
    wrap.append(el("h2", "section-title", title));
    const g = el("div", "rows grid"); list.forEach((al) => g.append(albumRow(al))); wrap.append(g);
    return wrap;
  };
  const parts = [];
  if (mine.length) parts.push(section("En tu biblioteca", mine));
  const loading = el("div", "center", "Cargando discografía…");
  view.replaceChildren(...parts, loading);
  let catalog = [];
  try { catalog = await all(`/artists/${ar.id}/albums?include_groups=album,single`); }
  catch (e) { loading.textContent = "No se pudo cargar la discografía: " + e.message; return; }
  const seen = new Set(mine.map((al) => al.id));
  const seenNames = new Set(mine.map((al) => al.name.toLowerCase()));
  const rest = [];
  for (const al of catalog) {
    const key = al.name.toLowerCase() + "|" + al.album_type;
    if (seen.has(al.id) || seenNames.has(al.name.toLowerCase()) || seen.has(key)) continue;
    seen.add(al.id); seen.add(key); rest.push(al);
  }
  rest.sort((a, b) => (b.release_date || "").localeCompare(a.release_date || ""));
  const albumsOnly = rest.filter((al) => al.album_type === "album");
  const singles = rest.filter((al) => al.album_type !== "album");
  loading.remove();
  if (albumsOnly.length) view.append(section("Álbumes", albumsOnly));
  if (singles.length) view.append(section("Sencillos y EP", singles));
  if (!mine.length && !rest.length) view.append(el("div", "center", "No hay publicaciones."));
}
const tipoAlbum = (al) => ({ single: "Sencillo", compilation: "Recopilatorio" }[al.album_type] || "");
function artistLinks(artists, cls = "by") {
  const box = el("div", cls);
  (artists || []).forEach((a, i) => {
    if (i) box.append(document.createTextNode(", "));
    const b = el("button", "link", a.name);
    b.addEventListener("click", (e) => { e.stopPropagation(); closeNowPlaying(); openArtist(a); });
    box.append(b);
  });
  return box;
}
async function albumView(al) {
  const tracks = al.tracks && al.tracks.items && al.tracks.total === al.tracks.items.length ? al.tracks.items : await all(`/albums/${al.id}/tracks?limit=50`);
  const total = tracks.reduce((s, t) => s + t.duration_ms, 0);
  const head = el("div", "album-head");
  const cover = el("img"); cover.src = img(al.images, true); cover.alt = ""; head.append(cover);
  const info = el("div"); info.append(el("h2", "", al.name), artistLinks(al.artists),
    el("div", "meta", `${(al.release_date || "").slice(0, 4)} · ${tracks.length} canciones · ${Math.round(total / 60000)} min`));
  head.append(info);
  const actions = el("div", "actions");
  const p = el("button", "pill primary"); p.innerHTML = ICON.play.replace(/32/g, "18") + "Reproducir";
  p.addEventListener("click", () => play({ context_uri: al.uri }, false));
  const s = el("button", "pill"); s.innerHTML = ICON.shuffle.replace(/22/g, "18") + "Aleatorio";
  s.addEventListener("click", () => play({ context_uri: al.uri }, true));
  actions.append(p, s);
  const box = el("div", "rows");
  tracks.forEach((t, i) => box.append(row({
    title: t.name, num: t.track_number, dur: fmt(t.duration_ms), cls: "track" + (nowUri === t.uri ? " playing" : ""),
    sub: names(t.artists) !== names(al.artists) ? names(t.artists) : "",
    onClick: () => play({ context_uri: al.uri, offset: { position: i } }),
  })));
  view.replaceChildren(head, actions, box);
}
async function likedTracks() {
  const items = await all("/me/tracks?limit=50");
  $("count").textContent = items.length;
  const box = el("div", "rows");
  items.forEach((i) => box.append(row({
    title: i.track.name, sub: names(i.track.artists), image: img(i.track.album.images),
    onClick: () => play({ context_uri: `spotify:user:${me.id}:collection`, offset: { uri: i.track.uri } }),
  })));
  view.replaceChildren(box);
}
async function playlists() {
  const pls = (await all("/me/playlists?limit=50")).filter(Boolean);
  $("count").textContent = pls.length;
  const box = el("div", "rows");
  for (const p of pls) box.append(row({ title: p.name, sub: p.owner && p.owner.display_name, image: img(p.images), onClick: () => go(p.name, () => playlistView(p)) }));
  view.replaceChildren(box);
}
async function playlistView(p) {
  const items = (await all(`/playlists/${p.id}/items?limit=50`)).map((i) => i.item || i.track).filter((t) => t && t.type === "track");
  const actions = el("div", "actions");
  const pb = el("button", "pill primary"); pb.innerHTML = ICON.play.replace(/32/g, "18") + "Reproducir";
  pb.addEventListener("click", () => play({ context_uri: p.uri }, false));
  const sb = el("button", "pill"); sb.innerHTML = ICON.shuffle.replace(/22/g, "18") + "Aleatorio";
  sb.addEventListener("click", () => play({ context_uri: p.uri }, true));
  actions.append(pb, sb);
  const box = el("div", "rows");
  items.forEach((t) => box.append(row({
    title: t.name, sub: names(t.artists), image: img(t.album && t.album.images),
    onClick: () => play({ context_uri: p.uri, offset: { uri: t.uri } }),
  })));
  view.replaceChildren(actions, box);
}

// ---------- Reproducción ----------
let me = null, sdkDeviceId = null, player = null, nowUri = null, lastArt = "";
const isAndroid = /Android/i.test(navigator.userAgent);
class NeedPhone extends Error {}
async function targetDevice() {
  const { devices } = await api("/me/player/devices");
  const active = devices.find((d) => d.is_active);
  if (active) return active.id;
  if (sdkDeviceId) return sdkDeviceId;
  const phone = devices.find((d) => d.type === "Smartphone");
  if (phone) return phone.id;
  // En Android, la app de Spotify solo aparece como dispositivo si está abierta: la despertamos
  if (isAndroid) throw new NeedPhone();
  if (devices[0]) return devices[0].id;
  throw new Error("No hay ningún dispositivo. Abre la app de Spotify y vuelve a intentarlo.");
}
async function play(body, shuffle) {
  const start = async (id) => {
    if (shuffle !== undefined) await api(`/me/player/shuffle?state=${shuffle}&device_id=${id}`, { method: "PUT" }).catch(() => {});
    await api("/me/player/play?device_id=" + encodeURIComponent(id), { method: "PUT", body: JSON.stringify(body) });
    setTimeout(refresh, 700);
  };
  try { await start(await targetDevice()); }
  catch (e) { if (e instanceof NeedPhone) wakePhone(start); else status(e.message); }
}

// Abre la app de Spotify en este móvil para que se registre como dispositivo.
// Al volver a esta app, esperamos a que aparezca y seguimos con lo que se pidió.
let pending = null;
function wakePhone(after) {
  pending = { after, until: Date.now() + 120000 };
  status("Abriendo Spotify… vuelve aquí cuando se abra.");
  location.href = "intent://open/#Intent;scheme=spotify;package=com.spotify.music;end";
}
async function resumePending() {
  if (!pending || Date.now() > pending.until) { pending = null; return; }
  const p = pending; pending = null;
  status("Conectando con Spotify en este móvil…");
  for (let i = 0; i < 12; i++) {
    try {
      const { devices } = await api("/me/player/devices");
      const phone = devices.find((d) => d.type === "Smartphone");
      if (phone) { await p.after(phone.id); status("Sonando en este móvil"); return; }
    } catch (e) { /* reintenta */ }
    await new Promise((r) => setTimeout(r, 1000));
  }
  status("No encuentro Spotify en el móvil. Ábrelo, espera unos segundos y vuelve a intentarlo.");
}
document.addEventListener("visibilitychange", () => { if (!document.hidden && pending) resumePending(); });
async function shuffleAll() { await play({ context_uri: `spotify:user:${me.id}:collection` }, true); openNowPlaying(); }
async function control(action) {
  try {
    if (action === "toggle") await api("/me/player/" + (state && state.is_playing ? "pause" : "play"), { method: "PUT" });
    else if (action === "shuffle") await api(`/me/player/shuffle?state=${!(state && state.shuffle_state)}`, { method: "PUT" });
    else if (action === "repeat") {
      const next = { off: "context", context: "track", track: "off" }[(state && state.repeat_state) || "off"];
      await api(`/me/player/repeat?state=${next}`, { method: "PUT" });
    } else await api("/me/player/" + action, { method: "POST" });
    setTimeout(refresh, 500);
  } catch (e) { status(e.message); }
}

// Estado del reproductor
let state = null, stateAt = 0;
async function refresh() {
  try { state = await api("/me/player"); stateAt = Date.now(); } catch (e) { return; }
  const t = state && state.item;
  nowUri = t ? t.uri : null;
  $("mini").hidden = !t || isDesktop();
  if (t) {
    $("mini-art").src = img(t.album.images);
    $("mini-track").textContent = t.name;
    $("mini-artist").textContent = names(t.artists);
    $("mini-toggle").innerHTML = (state.is_playing ? ICON.pause : ICON.play).replace(/32/g, "24");
    const art = img(t.album.images, true);
    if (art !== lastArt) { lastArt = art; coverColor(art).then((c) => document.documentElement.style.setProperty("--cover", c)); }
  }
  renderNowPlaying();
}
function progress() {
  if (!state || !state.item) return 0;
  return Math.min(state.item.duration_ms, state.progress_ms + (state.is_playing ? Date.now() - stateAt : 0));
}

// Color predominante de la carátula, oscurecido si hace falta para que el texto blanco se lea
async function coverColor(url) {
  try {
    const im = new Image(); im.crossOrigin = "anonymous"; im.src = url; await im.decode();
    const c = document.createElement("canvas"); c.width = c.height = 24;
    const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(im, 0, 0, 24, 24);
    const d = g.getImageData(0, 0, 24, 24).data;
    let r = 0, gg = 0, b = 0, w = 0;
    for (let i = 0; i < d.length; i += 4) {
      const max = Math.max(d[i], d[i + 1], d[i + 2]), min = Math.min(d[i], d[i + 1], d[i + 2]);
      const weight = 1 + (max - min) / 32; // favorece los colores saturados
      r += d[i] * weight; gg += d[i + 1] * weight; b += d[i + 2] * weight; w += weight;
    }
    r /= w; gg /= w; b /= w;
    const lum = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    let k = 1;
    while (k > 0.2 && 0.2126 * lum(r * k) + 0.7152 * lum(gg * k) + 0.0722 * lum(b * k) > 0.18) k -= 0.05;
    return `rgb(${Math.round(r * k)}, ${Math.round(gg * k)}, ${Math.round(b * k)})`;
  } catch (e) { return "#2C4A6E"; }
}

function renderNowPlaying() {
  const targets = [$("panel")];
  if (!$("np").hidden) targets.push($("np"));
  for (const box of targets) drawNowPlaying(box, box.id === "np");
}
function drawNowPlaying(box, full) {
  box.classList.add("np");
  const t = state && state.item;
  if (!t) {
    box.replaceChildren(el("div", "center", "No suena nada ahora mismo."));
    box.querySelector(".center").style.color = "rgba(255,255,255,.85)";
    if (full) { const c = el("button", "np-dev", "Cerrar"); c.addEventListener("click", closeNowPlaying); box.append(c); }
    return;
  }
  const frag = [];
  const top = el("div", "np-top");
  const close = el("button", "icon-btn"); close.innerHTML = ICON.down; close.setAttribute("aria-label", "Cerrar"); close.addEventListener("click", closeNowPlaying);
  top.append(close, el("span", "np-ctx", t.album.name), el("span", "icon-btn"));
  const art = el("img", "np-art"); art.src = img(t.album.images, true); art.alt = "";
  const title = el("h2", "np-title", t.name);
  const artist = artistLinks(t.artists, "np-artist");
  if (!full) artist.append(document.createTextNode(" · " + t.album.name));
  const bar = el("div", "np-bar"); const trk = el("div", "np-track"); const fill = el("div", "np-fill"); trk.append(fill); bar.append(trk);
  bar.addEventListener("click", (e) => {
    const r = trk.getBoundingClientRect(); const ms = Math.round(((e.clientX - r.left) / r.width) * t.duration_ms);
    api("/me/player/seek?position_ms=" + ms, { method: "PUT" }).then(() => setTimeout(refresh, 300)).catch((err) => status(err.message));
  });
  const times = el("div", "np-times"); const a = el("span"); const b = el("span"); times.append(a, b);
  const ctrl = el("div", "np-ctrl");
  const mk = (cls, html, label, action) => { const x = el("button", cls); x.innerHTML = html; x.setAttribute("aria-label", label); x.addEventListener("click", () => control(action)); return x; };
  ctrl.append(
    mk("small" + (state.shuffle_state ? " on" : ""), ICON.shuffle, "Aleatorio", "shuffle"),
    mk("", ICON.prev, "Anterior", "previous"),
    mk("play", state.is_playing ? ICON.pause : ICON.play, state.is_playing ? "Pausa" : "Reproducir", "toggle"),
    mk("", ICON.next, "Siguiente", "next"),
    mk("small" + (state.repeat_state !== "off" ? " on" : ""), ICON.repeat, "Repetir", "repeat"),
  );
  const dev = el("button", "np-dev");
  dev.innerHTML = devIcon(state.device && state.device.type).replace(/20/g, "18");
  dev.append(document.createTextNode((full ? "" : "Escuchando en: ") + ((state.device && state.device.name) || "Elegir dispositivo")));
  dev.addEventListener("click", openDevices);
  frag.push(top, art, title, artist, bar, times, ctrl, dev);
  box.replaceChildren(...frag);
  const tick = () => {
    const p = progress();
    fill.style.width = (100 * p / t.duration_ms) + "%";
    a.textContent = fmt(p); b.textContent = "-" + fmt(t.duration_ms - p);
  };
  tick(); box._tick = tick;
}
setInterval(() => { for (const id of ["panel", "np"]) { const b = $(id); if (b._tick && !(id === "np" && b.hidden)) b._tick(); } }, 1000);

function openNowPlaying() { if (isDesktop()) return; $("np").hidden = false; history.pushState({ np: 1 }, ""); renderNowPlaying(); }
function closeNowPlaying() { if (!$("np").hidden) { $("np").hidden = true; if (history.state && history.state.np) history.back(); } }
addEventListener("popstate", () => { $("np").hidden = true; closeDevices(); });
$("mini").addEventListener("click", (e) => { if (e.target.closest("#mini-toggle")) { control("toggle"); return; } openNowPlaying(); });

// ---------- Selector de dispositivo (Spotify Connect) ----------
async function openDevices() {
  const sheet = $("sheet");
  sheet.replaceChildren(el("div", "grab"), el("h3", "", "Escuchar en"), el("div", "center", "Buscando dispositivos…"));
  sheet.hidden = false; $("sheet-bg").hidden = false;
  try {
    const { devices } = await api("/me/player/devices");
    sheet.querySelector(".center").remove();
    const transfer = async (id, label) => {
      await api("/me/player", { method: "PUT", body: JSON.stringify({ device_ids: [id], play: true }) });
      status("Ahora suena en " + label); setTimeout(refresh, 1200);
    };
    if (isAndroid && !devices.some((d) => d.type === "Smartphone")) {
      const b = el("button", "dev");
      const ic = el("span", "ic"); ic.innerHTML = ICON.Smartphone;
      const t = el("span", "t"); t.append(el("span", "a", "Este móvil"), el("span", "b", "Toca para abrir Spotify y conectarlo"));
      b.append(ic, t);
      b.addEventListener("click", () => { closeDevices(); wakePhone((id) => transfer(id, "este móvil")); });
      sheet.append(b);
    } else if (!devices.length) sheet.append(el("div", "center", "No hay dispositivos. Abre Spotify en el móvil, el ordenador o un altavoz."));
    for (const d of devices) {
      const b = el("button", "dev" + (d.is_active ? " on" : ""));
      const ic = el("span", "ic"); ic.innerHTML = devIcon(d.type);
      const t = el("span", "t"); t.append(el("span", "a", d.id === sdkDeviceId ? "Este navegador" : isAndroid && d.type === "Smartphone" ? "Este móvil (" + d.name + ")" : d.name), el("span", "b", tipo(d.type) + (d.is_active ? " · sonando aquí" : "")));
      b.append(ic, t);
      b.addEventListener("click", async () => {
        closeDevices();
        try { await api("/me/player", { method: "PUT", body: JSON.stringify({ device_ids: [d.id], play: true }) }); status("Ahora suena en " + (d.id === sdkDeviceId ? "este navegador" : d.name)); setTimeout(refresh, 1200); }
        catch (e) { status(e.message); }
      });
      sheet.append(b);
    }
  } catch (e) { closeDevices(); status(e.message); }
}
const tipo = (t) => ({ Smartphone: "Móvil", Computer: "Ordenador", Speaker: "Altavoz", TV: "Televisión", Tablet: "Tableta", CastAudio: "Chromecast", CastVideo: "Chromecast" }[t] || t);
function closeDevices() { $("sheet").hidden = true; $("sheet-bg").hidden = true; }
$("sheet-bg").addEventListener("click", closeDevices);

// ---------- Reproductor en el navegador (solo escritorio) ----------
function loadSdk() {
  if (isMobileDevice) return;
  window.onSpotifyWebPlaybackSDKReady = () => {
    player = new Spotify.Player({ name: "Música (navegador)", getOAuthToken: (cb) => getToken().then(cb), volume: 0.8 });
    player.addListener("ready", ({ device_id }) => { sdkDeviceId = device_id; });
    player.addListener("not_ready", () => { sdkDeviceId = null; });
    player.addListener("player_state_changed", () => setTimeout(refresh, 300));
    for (const ev of ["initialization_error", "authentication_error", "account_error"]) player.addListener(ev, ({ message }) => status(message));
    player.connect();
  };
  const s = document.createElement("script"); s.src = "https://sdk.scdn.co/spotify-player.js"; document.body.append(s);
}

// ---------- Inicio ----------
(async function start() {
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
  try { await handleRedirect(); } catch (e) { status(e.message); }
  if (!(await getToken().catch(() => null))) {
    $("bar").hidden = true;
    const box = el("div", "login");
    box.append(el("h2", "", "Música"), el("p", "", "Tu colección, sin distracciones."));
    const b = el("button", "pill primary", "Entrar con Spotify"); b.style.maxWidth = "280px"; b.style.margin = "0 auto";
    b.addEventListener("click", login); box.append(b);
    view.replaceChildren(box);
    return;
  }
  try { me = await api("/me"); } catch (e) { status(e.message); }
  go("Música", home, true);
  loadSdk();
  refresh();
  setInterval(refresh, 5000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });
  matchMedia("(min-width: 1000px)").addEventListener("change", () => { go("Música", home, true); refresh(); });
})();
