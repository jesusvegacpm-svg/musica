// Prototipo: inicio de sesión con Spotify (PKCE), biblioteca y reproducción.
const CLIENT_ID = window.SPOTIFY_CLIENT_ID;
const REDIRECT_URI = location.origin + location.pathname;
const SCOPES = [
  "user-library-read", "playlist-read-private", "playlist-read-collaborative",
  "user-read-playback-state", "user-modify-playback-state", "user-read-currently-playing",
  "streaming", "user-read-email", "user-read-private",
].join(" ");
const API = "https://api.spotify.com/v1";

const $ = (id) => document.getElementById(id);
const view = $("view");
const stack = [];
let sdkDeviceId = null;
let sdkPlayer = null;

// ---------- Autenticación (Authorization Code + PKCE) ----------
function randomString(n) {
  const a = new Uint8Array(n);
  crypto.getRandomValues(a);
  return Array.from(a, (b) => "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"[b % 62]).join("");
}
async function challengeFrom(verifier) {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return btoa(String.fromCharCode(...new Uint8Array(hash))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
async function login() {
  const verifier = randomString(64);
  localStorage.setItem("pkce_verifier", verifier);
  const params = new URLSearchParams({
    client_id: CLIENT_ID, response_type: "code", redirect_uri: REDIRECT_URI,
    scope: SCOPES, code_challenge_method: "S256", code_challenge: await challengeFrom(verifier),
  });
  location.href = "https://accounts.spotify.com/authorize?" + params;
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
  if (!r.ok) throw new Error("Error de token: " + (await r.text()));
  saveTokens(await r.json());
}
async function handleRedirect() {
  const p = new URLSearchParams(location.search);
  if (!p.get("code")) return;
  await tokenRequest({
    grant_type: "authorization_code", code: p.get("code"), redirect_uri: REDIRECT_URI,
    code_verifier: localStorage.getItem("pkce_verifier"),
  });
  history.replaceState(null, "", REDIRECT_URI);
}
async function getToken() {
  if (Date.now() > Number(localStorage.getItem("expires_at") || 0)) {
    const rt = localStorage.getItem("refresh_token");
    if (!rt) return null;
    await tokenRequest({ grant_type: "refresh_token", refresh_token: rt });
  }
  return localStorage.getItem("access_token");
}
function logout() { localStorage.clear(); location.reload(); }

// ---------- API ----------
async function api(path, opts = {}) {
  const token = await getToken();
  const r = await fetch(path.startsWith("http") ? path : API + path, {
    ...opts, headers: { Authorization: "Bearer " + token, "Content-Type": "application/json", ...(opts.headers || {}) },
  });
  if (r.status === 204) return null;
  const text = await r.text();
  const data = text ? JSON.parse(text) : null;
  if (!r.ok) throw new Error((data && data.error && data.error.message) || r.statusText);
  return data;
}
async function all(path) {
  const items = [];
  let url = path;
  while (url) {
    const page = await api(url);
    items.push(...page.items);
    url = page.next;
  }
  return items;
}

// ---------- Interfaz ----------
function status(msg) {
  const s = $("status");
  s.textContent = msg; s.style.display = "block";
  clearTimeout(status.t); status.t = setTimeout(() => (s.style.display = "none"), 3500);
}
function show(title, render) {
  stack.push({ title, render });
  draw();
}
function draw() {
  const top = stack[stack.length - 1];
  $("title").textContent = top.title;
  $("back").hidden = stack.length < 2;
  view.innerHTML = '<div class="center">Cargando…</div>';
  top.render().catch((e) => { view.innerHTML = ""; status(e.message); });
}
$("back").addEventListener("click", () => { stack.pop(); draw(); });

function list(rows) {
  const ul = document.createElement("ul");
  for (const row of rows) {
    const li = document.createElement("li");
    li.tabIndex = 0;
    if (row.menu) li.className = "menu";
    if (row.img) { const img = document.createElement("img"); img.src = row.img; img.loading = "lazy"; img.alt = ""; li.append(img); }
    const t = document.createElement("div"); t.className = "t";
    const a = document.createElement("div"); a.textContent = row.title; t.append(a);
    if (row.sub) { const b = document.createElement("div"); b.className = "sub"; b.textContent = row.sub; t.append(b); }
    li.append(t);
    li.addEventListener("click", row.onClick);
    li.addEventListener("keydown", (e) => { if (e.key === "Enter") row.onClick(); });
    ul.append(li);
  }
  view.innerHTML = ""; view.append(ul);
}
const img = (images) => (images && images.length ? images[images.length > 1 ? 1 : 0].url : "");
const names = (artists) => artists.map((a) => a.name).join(", ");

// Menú principal estilo iPod
async function home() {
  list([
    { title: "Álbumes", menu: true, onClick: () => show("Álbumes", albums) },
    { title: "Artistas", menu: true, onClick: () => show("Artistas", artists) },
    { title: "Canciones", menu: true, onClick: () => show("Canciones", likedTracks) },
    { title: "Playlists", menu: true, onClick: () => show("Playlists", playlists) },
    { title: "Cerrar sesión", menu: true, onClick: logout },
  ]);
}
let albumCache = null;
async function savedAlbums() {
  if (!albumCache) albumCache = (await all("/me/albums?limit=50")).map((i) => i.album);
  return albumCache;
}
async function albums() {
  const a = (await savedAlbums()).sort((x, y) => x.name.localeCompare(y.name));
  list(a.map(albumRow));
}
function albumRow(al) {
  return { title: al.name, sub: names(al.artists), img: img(al.images), onClick: () => show(al.name, () => albumTracks(al)) };
}
async function albumTracks(al) {
  const tracks = al.tracks && al.tracks.items && al.tracks.total === al.tracks.items.length
    ? al.tracks.items : await all(`/albums/${al.id}/tracks?limit=50`);
  list(tracks.map((t, i) => ({
    title: `${t.track_number}. ${t.name}`, sub: names(t.artists),
    onClick: () => play({ context_uri: al.uri, offset: { position: i } }),
  })));
}
async function artists() {
  // Artistas sacados de tus álbumes guardados (tu colección, no recomendaciones)
  const map = new Map();
  for (const al of await savedAlbums()) for (const ar of al.artists) {
    if (!map.has(ar.id)) map.set(ar.id, { ...ar, albums: [] });
    map.get(ar.id).albums.push(al);
  }
  const arr = [...map.values()].sort((x, y) => x.name.localeCompare(y.name));
  list(arr.map((ar) => ({
    title: ar.name, sub: ar.albums.length + (ar.albums.length === 1 ? " álbum" : " álbumes"), menu: true,
    onClick: () => show(ar.name, async () => list(ar.albums.map(albumRow))),
  })));
}
async function likedTracks() {
  const items = await all("/me/tracks?limit=50");
  const uris = items.map((i) => i.track.uri);
  list(items.map((i, n) => ({
    title: i.track.name, sub: names(i.track.artists), img: img(i.track.album.images),
    // La API solo acepta hasta ~100 URIs por llamada: empezamos en la elegida
    onClick: () => play({ uris: uris.slice(n, n + 100) }),
  })));
}
async function playlists() {
  const pls = (await all("/me/playlists?limit=50")).filter(Boolean);
  list(pls.map((p) => ({
    title: p.name, sub: p.owner && p.owner.display_name, img: img(p.images),
    onClick: () => show(p.name, () => playlistTracks(p)),
  })));
}
async function playlistTracks(p) {
  const items = (await all(`/playlists/${p.id}/items?limit=50`))
    .map((i) => i.item || i.track).filter((t) => t && t.type === "track");
  list(items.map((t, n) => ({
    title: t.name, sub: names(t.artists), img: img(t.album && t.album.images),
    onClick: () => play({ context_uri: p.uri, offset: { uri: t.uri } }),
  })));
}

// ---------- Reproducción ----------
// En el escritorio suena en este navegador (Web Playback SDK).
// En el móvil, controla la app oficial de Spotify (Spotify Connect).
async function pickDevice() {
  if (sdkDeviceId) return sdkDeviceId;
  const { devices } = await api("/me/player/devices");
  const active = devices.find((d) => d.is_active) || devices.find((d) => d.type === "Smartphone") || devices[0];
  if (!active) throw new Error("No hay ningún dispositivo. Abre la app de Spotify en el móvil y vuelve a intentarlo.");
  return active.id;
}
async function play(body) {
  try {
    const id = await pickDevice();
    await api("/me/player/play?device_id=" + encodeURIComponent(id), { method: "PUT", body: JSON.stringify(body) });
    setTimeout(refreshMini, 800);
  } catch (e) { status(e.message); }
}
async function control(action) {
  try {
    if (action === "toggle") {
      const st = await api("/me/player");
      await api("/me/player/" + (st && st.is_playing ? "pause" : "play"), { method: "PUT" });
    } else {
      await api("/me/player/" + action, { method: "POST" });
    }
    setTimeout(refreshMini, 600);
  } catch (e) { status(e.message); }
}
$("mini-prev").addEventListener("click", () => control("previous"));
$("mini-next").addEventListener("click", () => control("next"));
$("mini-toggle").addEventListener("click", () => control("toggle"));
async function refreshMini() {
  try {
    const st = await api("/me/player/currently-playing");
    const t = st && st.item;
    $("mini").hidden = !t;
    if (!t) return;
    $("mini-track").textContent = t.name;
    $("mini-artist").textContent = names(t.artists || []);
    $("mini-art").src = img(t.album && t.album.images);
    $("mini-toggle").textContent = st.is_playing ? "⏸" : "▶";
  } catch (e) { /* silencioso */ }
}

function loadSdk() {
  // El SDK solo funciona en navegadores de escritorio
  if (/Android|iPhone|iPad/i.test(navigator.userAgent)) return;
  window.onSpotifyWebPlaybackSDKReady = () => {
    sdkPlayer = new Spotify.Player({ name: "Música (navegador)", getOAuthToken: (cb) => getToken().then(cb), volume: 0.8 });
    sdkPlayer.addListener("ready", ({ device_id }) => { sdkDeviceId = device_id; status("Listo para sonar en este ordenador"); });
    sdkPlayer.addListener("not_ready", () => { sdkDeviceId = null; });
    sdkPlayer.addListener("player_state_changed", () => refreshMini());
    for (const ev of ["initialization_error", "authentication_error", "account_error", "playback_error"])
      sdkPlayer.addListener(ev, ({ message }) => status(message));
    sdkPlayer.connect();
  };
  const s = document.createElement("script");
  s.src = "https://sdk.scdn.co/spotify-player.js";
  document.body.append(s);
}

// ---------- Inicio ----------
(async function start() {
  if (!CLIENT_ID || CLIENT_ID.startsWith("PEGA")) {
    view.innerHTML = '<div class="center">Falta el Client ID en config.js</div>';
    return;
  }
  try { await handleRedirect(); } catch (e) { status(e.message); }
  if (!(await getToken().catch(() => null))) {
    view.innerHTML = '<div class="center"><p>Tu música, sin distracciones.</p><button class="btn" id="login">Entrar con Spotify</button></div>';
    $("login").addEventListener("click", login);
    return;
  }
  show("Música", home);
  loadSdk();
  refreshMini();
  setInterval(refreshMini, 10000);
})();
