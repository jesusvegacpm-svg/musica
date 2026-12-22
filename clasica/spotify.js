// Conexión con Spotify y reproductor. Es la misma base que la app Música (../app.js), con la que comparte la sesión.
const CLIENT_ID = window.SPOTIFY_CLIENT_ID;
// Spotify solo admite la dirección registrada, la de la app Música: ella termina el inicio de sesión y vuelve aquí
const REDIRECT_URI = new URL("../", location.href).href.split(/[?#]/)[0];
const SCOPES = [
  "user-library-read", "playlist-read-private", "playlist-read-collaborative",
  "user-read-playback-state", "user-modify-playback-state", "user-read-currently-playing",
  "streaming", "user-read-email", "user-read-private",
].join(" ");
const API = "https://api.spotify.com/v1";
const $ = (id) => document.getElementById(id);
const isDesktop = () => matchMedia("(min-width: 1000px)").matches;
const isMobileDevice = /Android|iPhone|iPad/i.test(navigator.userAgent);
class NeedPhone extends Error {}

// ---------- Iconos ----------
const ICON = {
  play: '<svg width="32" height="32" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4l13 8-13 8z"/></svg>',
  pause: '<svg width="32" height="32" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>',
  prev: '<svg width="30" height="30" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18 5v14l-10-7zM6 5h2v14H6z"/></svg>',
  next: '<svg width="30" height="30" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 5v14l10-7zM16 5h2v14h-2z"/></svg>',
  shuffle: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h3l10 10h3M4 17h3l10-10h3M17 4l3 3-3 3M17 14l3 3-3 3"/></svg>',
  repeat: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 11V9a3 3 0 0 1 3-3h13M17 3l3 3-3 3M20 13v2a3 3 0 0 1-3 3H4M7 21l-3-3 3-3"/></svg>',
  down: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>',
};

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
  localStorage.setItem("after_login", location.pathname);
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
  let r;
  for (let intento = 0; ; intento++) {
    const token = await getToken();
    r = await fetch(path.startsWith("http") ? path : API + path, {
      ...opts, headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    });
    // Demasiadas peticiones seguidas: Spotify indica cuántos segundos hay que esperar
    const espera = Number(r.headers.get("Retry-After")) || 2;
    if (r.status !== 429 || intento >= 2 || espera > 15) break;
    await new Promise((ok) => setTimeout(ok, espera * 1000));
  }
  if (r.status === 204 || r.status === 202) return null;
  const text = await r.text();
  // Las órdenes de reproducción pueden responder con un texto que no es JSON aunque hayan ido bien
  let data = null;
  try { data = text ? JSON.parse(text) : null; }
  catch (e) { if (r.ok && (opts.method || "GET") === "GET") throw new Error("Spotify ha enviado una respuesta inesperada. Vuelve a intentarlo."); }
  if (!r.ok) throw new Error(translate((data && data.error && data.error.message) || r.statusText || "Error de Spotify (" + r.status + ")"));
  return data;
}
function translate(msg) {
  if (/no active device/i.test(msg)) return "No hay ningún dispositivo activo. Abre Spotify en el móvil o elige un dispositivo.";
  if (/rate limit|too many/i.test(msg)) return "Spotify pide una pausa. Espera un minuto y vuelve a intentarlo.";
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

// ---------- Reproducción ----------
let me = null, sdkDeviceId = null, player = null, nowUri = null, lastArt = "";
// La música suena solo en este dispositivo:
// en el ordenador, en el propio navegador; en Android, en la app de Spotify de este móvil.
async function targetDevice() {
  if (!isMobileDevice) {
    if (sdkDeviceId) return sdkDeviceId;
    throw new Error("El reproductor se está preparando. Espera unos segundos y vuelve a intentarlo.");
  }
  const { devices } = await api("/me/player/devices");
  const phone = devices.find((d) => d.type === "Smartphone");
  if (phone) return phone.id;
  throw new NeedPhone();
}
async function onThisDevice(fn) {
  if (player && player.activateElement) player.activateElement();
  try { await fn(await targetDevice()); }
  catch (e) { if (e instanceof NeedPhone) wakePhone(fn); else status(e.message); }
}
function play(body, shuffle) {
  return onThisDevice(async (id) => {
    if (shuffle !== undefined) await api(`/me/player/shuffle?state=${shuffle}&device_id=${id}`, { method: "PUT" }).catch(() => {});
    await api("/me/player/play?device_id=" + encodeURIComponent(id), { method: "PUT", body: JSON.stringify(body) });
    setTimeout(refresh, 700);
  });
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
async function control(action) {
  try {
    if (action === "toggle") {
      if (state && state.is_playing) await api("/me/player/pause", { method: "PUT" });
      else return onThisDevice(async (id) => { await api("/me/player/play?device_id=" + encodeURIComponent(id), { method: "PUT" }); setTimeout(refresh, 600); });
    }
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
    $("mini-track").textContent = MOTOR.partirTitulo(t.name).movimiento;
    $("mini-artist").textContent = MOTOR.partirTitulo(t.name).obra || names(t.artists);
    $("mini-toggle").innerHTML = (state.is_playing ? ICON.pause : ICON.play).replace(/32/g, "24");
    const art = img(t.album.images, true);
    if (art !== lastArt) { lastArt = art; coverColor(art).then((c) => document.documentElement.style.setProperty("--cover", c)); }
  }
  renderNowPlaying();
  marcarSonando();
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
  const partes = MOTOR.partirTitulo(t.name);
  const title = el("div");
  if (partes.obra) title.append(el("div", "np-obra", partes.obra));
  title.append(el("h2", "np-title", partes.movimiento));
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
  frag.push(top, art, title, artist, bar, times, ctrl);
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
function closeNowPlaying() { if (!$("np").hidden) { if (history.state && history.state.np) history.back(); else $("np").hidden = true; } }
$("mini").addEventListener("click", (e) => { if (e.target.closest("#mini-toggle")) { control("toggle"); return; } openNowPlaying(); });

// ---------- Reproductor en el navegador (solo escritorio) ----------
function loadSdk() {
  if (isMobileDevice) return;
  window.onSpotifyWebPlaybackSDKReady = () => {
    player = new Spotify.Player({ name: "Música clásica", getOAuthToken: (cb) => getToken().then(cb), volume: 0.8 });
    player.addListener("ready", ({ device_id }) => { sdkDeviceId = device_id; });
    player.addListener("not_ready", () => { sdkDeviceId = null; });
    player.addListener("player_state_changed", () => setTimeout(refresh, 300));
    for (const ev of ["initialization_error", "authentication_error", "account_error"]) player.addListener(ev, ({ message }) => status(message));
    player.connect();
  };
  const s = document.createElement("script"); s.src = "https://sdk.scdn.co/spotify-player.js"; document.body.append(s);
}

