// Clásica: buscador de música clásica por compositor, obra y grabación, con la música de tu Spotify.
let cat = null; // catálogo de compositores y obras (ver motor.js)

const EPOCAS = [["Medieval", "Edad Media"], ["Renaissance", "Renacimiento"], ["Baroque", "Barroco"], ["Classical", "Clasicismo"], ["Early Romantic", "Primer Romanticismo"],
  ["Romantic", "Romanticismo"], ["Late Romantic", "Romanticismo tardío"], ["20th Century", "Siglo XX"], ["Post-War", "Posguerra"], ["21st Century", "Siglo XXI"]];
const GENERO = { O: "Orquestal", C: "Cámara", K: "Teclado", V: "Vocal", S: "Ópera y escena" };
const INSTRUMENTO = [["Piano", "piano"], ["Violín", "violin"], ["Viola", "viola"], ["Violonchelo", "cello"], ["Flauta", "flute"], ["Oboe", "oboe"], ["Clarinete", "clarinet"],
  ["Trompa", "horn"], ["Trompeta", "trumpet"], ["Guitarra", "guitar"], ["Arpa", "harp"], ["Órgano", "organ"], ["Clave", "harpsichord"]];
const SUBTITULO = { Opera: "Ópera", Ballet: "Ballet", Song: "Canción", "Song cycle": "Ciclo de canciones", Overture: "Obertura", Oratorio: "Oratorio", "Symphonic poem": "Poema sinfónico", Operetta: "Opereta" };

// ---------- Navegación (el botón Atrás del móvil también funciona) ----------
const stack = [];
const view = $("view");
const cajaScroll = () => (isDesktop() ? $("main") : document.scrollingElement);
let dibujo = 0; // cambia en cada pantalla: evita que una respuesta tardía pinte encima de otra
function go(title, render, root) {
  const top = stack[stack.length - 1];
  if (top) top.scroll = cajaScroll().scrollTop;
  if (root) stack.length = 1; else { stack.push({ title, render }); }
  if (root) stack[0] = { title, render };
  history[stack.length > 1 && !root ? "pushState" : "replaceState"]({ n: stack.length }, "");
  draw();
}
async function draw() {
  const top = stack[stack.length - 1], id = ++dibujo;
  $("title").textContent = top.title;
  $("count").textContent = "";
  $("back").hidden = stack.length < 2;
  view.replaceChildren(el("div", "center", "Cargando…"));
  $("side-menu").replaceChildren(menuEl());
  try { await top.render(); } catch (e) { if (id === dibujo) view.replaceChildren(el("div", "center", e.message)); }
  if (id === dibujo) cajaScroll().scrollTop = top.scroll || 0;
}
$("back").addEventListener("click", () => history.back());
addEventListener("popstate", (e) => {
  if (!$("np").hidden) { $("np").hidden = true; return; }
  const n = (e.state && e.state.n) || Math.max(1, stack.length - 1);
  if (n < stack.length) { stack.length = n; draw(); }
  else if (n === stack.length && n > 1) history.back(); // entrada repetida: queda al abrir un artista desde el reproductor
});

const SECCIONES = [["Buscar", () => inicio()], ["Compositores", () => compositores()], ["Épocas", () => epocas()], ["Géneros", () => generos()], ["Instrumentos", () => instrumentos()]];
function menuEl() {
  const m = el("div", "menu");
  for (const [label, fn] of SECCIONES) {
    const b = el("button", stack[0] && stack[0].title === label ? "sel" : "", label);
    b.addEventListener("click", () => go(label, fn, true)); m.append(b);
  }
  const vuelta = el("button", "", "Ir a Música"); vuelta.addEventListener("click", () => (location.href = "../")); m.append(vuelta);
  return m;
}

// ---------- Piezas ----------
function caja(placeholder, valor, alEscribir, cls) {
  const w = el("div", "buscador " + (cls || "")), i = el("input");
  i.type = "search"; i.placeholder = placeholder; i.value = valor; i.autocomplete = "off"; i.spellcheck = false;
  i.setAttribute("aria-label", placeholder); i.enterKeyHint = "search";
  i.addEventListener("input", () => alEscribir(i.value));
  i.addEventListener("keydown", (e) => { if (e.key === "Enter") i.blur(); });
  w.append(i); w.input = i;
  return w;
}
function chips(opciones, actual, alElegir) {
  const w = el("div", "chips");
  for (const [v, t] of opciones) {
    const b = el("button", "chip" + (v === actual ? " on" : ""), t);
    b.setAttribute("aria-pressed", String(v === actual));
    b.addEventListener("click", () => { [...w.children].forEach((x) => { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", String(x === b)); }); alElegir(v); });
    w.append(b);
  }
  return w;
}
const titulo2 = (t) => el("h2", "section-title", t);
const lista = (filas, cls) => { const g = el("div", "rows " + (cls || "")); g.append(...filas); return g; };
const vida = (c) => (c.nace ? (c.muere ? `${c.nace}–${c.muere}` : `n. ${c.nace}`) : "");
const nombreEpoca = (e) => (EPOCAS.find((x) => x[0] === e) || [, e])[1];
function filaCompositor(c) {
  const b = row({ title: c.nombre, sub: [vida(c), nombreEpoca(c.epoca)].filter(Boolean).join(" · "), onClick: () => go(c.nombre, () => compositor(c)) });
  b.prepend(el("span", "ini", c.apellido.replace(/^(d'|von |de )/i, "").slice(0, 2)));
  return b;
}
function filaObra(o, { sinAutor, interprete } = {}) {
  const sub = [sinAutor ? "" : o.c.nombre, SUBTITULO[o.sub] || (sinAutor ? "" : GENERO[o.genero]), interprete && `con «${interprete}»`].filter(Boolean).join(" · ");
  return row({ title: o.titulo_es, sub, cls: "obra", onClick: () => abrirObra(o, interprete) });
}
const abrirObra = (o, interprete) => go("Obra", () => obra(o, interprete || ""));
function filaAlbum(al) {
  return row({ title: al.name, sub: [names(al.artists), (al.release_date || "").slice(0, 4)].filter(Boolean).join(" · "), image: img(al.images), onClick: () => abrirAlbum(al) });
}
const abrirAlbum = (al) => go("Álbum", () => album(al));
function openArtist(a) {
  // En Spotify los compositores también son «artistas»: si es uno del catálogo, mejor su página
  const c = cat.compositores.find((x) => MOTOR.plano(x.nombre) === MOTOR.plano(a.name));
  if (c) go(c.nombre, () => compositor(c)); else go(a.name, () => interprete(a));
}

// ---------- Buscar ----------
let consulta = "", espera = 0;
const recientes = () => { try { return JSON.parse(localStorage.getItem("clasica_recientes")) || []; } catch (e) { return []; } };
function recordar(q) { if (q.trim().length > 2) localStorage.setItem("clasica_recientes", JSON.stringify([q.trim(), ...recientes().filter((x) => x !== q.trim())].slice(0, 6))); }
function inicio() {
  const res = el("div");
  const b = caja("Compositor, obra, op., apodo, intérprete…", consulta, (v) => { consulta = v; resultados(res); });
  view.replaceChildren(b, res);
  res.addEventListener("click", (e) => { if (e.target.closest(".row")) recordar(consulta); }, true);
  if (isDesktop()) b.input.focus({ preventScroll: true });
  resultados(res);
}
function resultados(res) {
  clearTimeout(espera);
  const q = consulta;
  if (q.trim().length < 2) return portada(res);
  const r = MOTOR.buscar(cat, q, 60), partes = [];
  const secComp = r.compositores.length ? [titulo2(r.compositores.length > 1 ? "Compositores" : "Compositor"), lista(r.compositores.slice(0, r.soloCompositor ? 6 : 2).map(filaCompositor))] : [];
  const secObras = [];
  if (r.obras.length) {
    const g = lista(r.obras.slice(0, 8).map((x) => filaObra(x.obra, { interprete: x.interprete })));
    secObras.push(titulo2(r.soloCompositor ? "Obras esenciales" : "Obras"), g);
    if (r.obras.length > 8) {
      const mas = el("button", "mas", "Ver más obras");
      mas.addEventListener("click", () => { g.append(...r.obras.slice(8).map((x) => filaObra(x.obra, { interprete: x.interprete }))); mas.remove(); });
      secObras.push(mas);
    }
  }
  partes.push(...(r.soloCompositor ? [...secComp, ...secObras] : [...secObras, ...secComp]));
  const deSpotify = el("div");
  res.replaceChildren(...partes, deSpotify);
  if (!partes.length) deSpotify.append(el("div", "center", "Buscando en Spotify…"));
  espera = setTimeout(async () => {
    try {
      const d = await pedir("/search?" + new URLSearchParams({ q: q.trim(), type: "artist,album", limit: 10 }));
      if (q !== consulta || !deSpotify.isConnected) return;
      const palabras = MOTOR.plano(q).split(/[^a-z0-9]+/).filter((w) => w.length > 2);
      const artistas = (d.artists ? d.artists.items : []).filter((a) => a && MOTOR.plano(a.name).split(/[^a-z0-9]+/).some((w) => palabras.some((p) => w.startsWith(p)))
        && !cat.compositores.some((c) => MOTOR.plano(c.nombre) === MOTOR.plano(a.name))).slice(0, r.obras.length ? 3 : 6);
      const albumes = (d.albums ? d.albums.items : []).filter(Boolean).slice(0, 8), fuera = [];
      if (artistas.length) fuera.push(titulo2("Intérpretes"), lista(artistas.map((a) => row({ title: a.name, sub: "Intérprete", image: img(a.images), onClick: () => openArtist(a) }))));
      if (albumes.length) fuera.push(titulo2("Álbumes"), lista(albumes.map(filaAlbum), "grid"));
      if (!fuera.length && !partes.length) fuera.push(el("div", "center", "No hay resultados. Prueba con el compositor o el número de opus."));
      deSpotify.replaceChildren(...fuera);
    } catch (e) { if (deSpotify.isConnected) deSpotify.replaceChildren(el("div", "center", e.message)); }
  }, 450);
}
function portada(res) {
  const partes = [];
  const poner = (q) => { consulta = q; view.querySelector("input").value = q; resultados(res); };
  const rec = recientes();
  const ejemplos = rec.length ? rec : ["Mahler 5 Abbado", "claro de luna", "K. 626", "cuarteto de cuerda en do menor"];
  partes.push(titulo2(rec.length ? "Búsquedas recientes" : "Prueba a buscar"), chips(ejemplos.map((x) => [x, x]), null, poner));
  if (!isDesktop()) {
    const m = el("div", "menu");
    for (const [label, fn] of SECCIONES.slice(1)) { const b = el("button", "", label); b.addEventListener("click", () => go(label, fn)); m.append(b); }
    partes.push(m);
  }
  const dia = Math.floor(Date.now() / 864e5), top = cat.obras.filter((o) => o.fama === 3 && o.c.fama >= 2);
  const hoy = Array.from({ length: 6 }, (_, i) => top[(dia * 6 + i * 53) % top.length]);
  partes.push(titulo2("Obras esenciales para hoy"), lista([...new Set(hoy)].map((o) => filaObra(o))));
  res.replaceChildren(...partes);
}

// ---------- Explorar ----------
const porNombre = (a, b) => a.apellido.localeCompare(b.apellido, "es", { sensitivity: "base" });
function compositores() {
  const g = el("div");
  const pinta = (q) => {
    const f = MOTOR.plano(q).trim(), l = cat.compositores.filter((c) => !f || [MOTOR.plano(c.nombre), ...c.nombres].some((n) => n.includes(f))).sort(porNombre);
    $("count").textContent = l.length;
    const partes = [];
    if (!f) partes.push(titulo2("Imprescindibles"), lista(l.filter((c) => c.fama === 3).map(filaCompositor)), titulo2("Todos"));
    g.replaceChildren(...partes, l.length ? lista(l.map(filaCompositor)) : el("div", "center", "Ningún compositor con ese nombre."));
  };
  view.replaceChildren(caja("Filtrar compositores", "", pinta, "filtro"), g); pinta("");
}
function menuDe(opciones) {
  const m = el("div", "menu");
  for (const [label, fn] of opciones) { const b = el("button", "", label); b.addEventListener("click", () => go(label, fn)); m.append(b); }
  view.replaceChildren(m);
}
const epocas = () => menuDe(EPOCAS.map(([e, t]) => [t, () => {
  const l = cat.compositores.filter((c) => c.epoca === e).sort((a, b) => (a.nace || 0) - (b.nace || 0));
  $("count").textContent = l.length; view.replaceChildren(lista(l.map(filaCompositor)));
}]));
const generos = () => menuDe(Object.entries(GENERO).map(([g, t]) => [t, () => esencialesDe((o) => o.genero === g)]));
const instrumentos = () => menuDe(INSTRUMENTO.map(([t, w]) => [t, () => esencialesDe((o) => MOTOR.analizar(o.titulo).palabras.includes(w))]));
function esencialesDe(filtro) {
  const l = cat.obras.filter((o) => o.fama && filtro(o)).sort((a, b) => b.fama + b.c.fama / 2 - a.fama - a.c.fama / 2 || porNombre(a.c, b.c));
  $("count").textContent = l.length;
  view.replaceChildren(el("div", "pista", "Las obras más destacadas. Para el resto, usa el buscador."), lista(l.slice(0, 150).map((o) => filaObra(o))));
}
function compositor(c) {
  let genero = "", texto = "";
  const g = el("div");
  const pinta = () => {
    const f = MOTOR.fichas(MOTOR.analizar(texto)), crudo = MOTOR.plano(texto).trim();
    let l = c.obras.filter((o) => !genero || o.genero === genero);
    if (crudo) {
      l = l.filter((o) => {
        const x = MOTOR.fichas(MOTOR.analizar([o.titulo, o.sub, ...o.alias].join(" , ")));
        return MOTOR.plano(o.titulo_es + " " + o.titulo).includes(crudo) || f.length && f.every((t) => x.includes(t) || (t.startsWith("#:") && x.some((y) => y.endsWith(":" + t.slice(2)))));
      });
    }
    $("count").textContent = l.length;
    const es = crudo ? [] : l.filter((o) => o.fama).sort((a, b) => b.fama - a.fama || a.id - b.id), partes = [];
    if (es.length) partes.push(titulo2("Esenciales"), lista(es.map((o) => filaObra(o, { sinAutor: true }))));
    if (l.length > es.length) {
      partes.push(titulo2(es.length ? "Todas las obras" : "Obras"));
      const orden = [...l].sort((a, b) => a.titulo_es.localeCompare(b.titulo_es, "es", { numeric: true, sensitivity: "base" }));
      partes.push(lista(orden.map((o) => filaObra(o, { sinAutor: true }))));
    }
    g.replaceChildren(...(partes.length ? partes : [el("div", "center", "Ninguna obra coincide.")]));
  };
  const hay = Object.entries(GENERO).filter(([k]) => c.obras.some((o) => o.genero === k));
  view.replaceChildren(el("div", "pista", [vida(c), nombreEpoca(c.epoca)].filter(Boolean).join(" · ")),
    caja("Filtrar sus obras: sinfonía, op. 27, en re menor…", "", (v) => { texto = v; pinta(); }, "filtro"),
    chips([["", "Todo"], ...hay], "", (v) => { genero = v; pinta(); }), g);
  pinta();
}

// ---------- Peticiones a Spotify con memoria ----------
const memoria = new Map();
function pedir(path) {
  if (!memoria.has(path)) {
    if (memoria.size > 300) memoria.delete(memoria.keys().next().value);
    const p = api(path); memoria.set(path, p); p.catch(() => memoria.delete(path));
  }
  return memoria.get(path);
}
async function pistasDe(id) {
  const items = [];
  let url = `/albums/${id}/tracks?limit=50`;
  while (url) { const p = await pedir(url); items.push(...p.items); url = p.next; }
  return items;
}
let misAlbumes = null;
function guardados() {
  if (!misAlbumes) misAlbumes = all("/me/albums?limit=50").then((l) => new Set(l.map((i) => i.album.id))).catch(() => new Set());
  return misAlbumes;
}

// ---------- Obra: todas sus grabaciones ----------
const cacheGrabaciones = new Map(); // obra → grabaciones ya encontradas
class Grabaciones {
  constructor(o) { this.o = o; this.lista = new Map(); this.hechas = new Set(); this.descartados = new Set(); this.sinDetalles = false; }
  // Lanza las consultas a Spotify y se queda solo con lo que de verdad es esta obra.
  // Va avisando según encuentra; devuelve false si Spotify cortó alguna petición.
  async buscar(interprete, pagina, avisar = () => {}) {
    const errores = [];
    const lanza = (consultas, tipo, recoger) => Promise.all(consultas.flatMap((q, i) => [0, 1].map(async (mitad) => {
      const salto = pagina * 2 + mitad, clave = tipo + q + "|" + salto; if (this.hechas.has(clave)) return; this.hechas.add(clave);
      try { recoger(await pedir("/search?" + new URLSearchParams({ q, type: tipo, limit: 10, offset: salto * 10 })), i * 2 + salto * 10); }
      catch (e) { this.hechas.delete(clave); errores.push(e); }
    })));
    const deAutor = (artistas, textos) => MOTOR.esDelCompositor(this.o.c, (artistas || []).map((a) => a.name), textos);
    await lanza(MOTOR.consultas(this.o, interprete), "track,album", (d, orden) => {
      (d.tracks ? d.tracks.items : []).forEach((t, n) => {
        if (t && t.album && MOTOR.corresponde(this.o, t.name) && deAutor(t.artists, [t.name, t.album.name])) this.agregar(t.album, t, n + orden);
      });
      (d.albums ? d.albums.items : []).forEach((al, n) => {
        if (al && MOTOR.corresponde(this.o, al.name) && deAutor(al.artists, [al.name])) this.agregar(al, null, n + orden);
      });
    });
    await this.detallar(); avisar();
    // Integrales: hay que abrirlas para ver si llevan la obra
    await lanza(MOTOR.consultasColeccion(this.o, interprete), "album", (d, orden) => {
      (d.albums ? d.albums.items : []).forEach((al, n) => {
        if (al && !this.lista.has(al.id) && !this.descartados.has(al.id) && MOTOR.puedeContener(this.o, al.name) && deAutor(al.artists, [al.name])) {
          this.agregar(al, null, n + orden + 4); this.lista.get(al.id).candidata = true;
        }
      });
    });
    await this.detallar(); avisar();
    // Los álbumes de más de 50 pistas llegan incompletos: se piden las que faltan, de dos en dos
    const cola = [...this.lista.values()].filter((g) => !g.entera && (g.candidata || g.pistas.length)).sort((a, b) => a.orden - b.orden).slice(0, 30);
    const trabajador = async () => {
      for (let g; (g = cola.shift()); ) {
        try { this.completar(g, await pistasDe(g.album.id)); avisar(); } catch (e) { errores.push(e); cola.length = 0; }
      }
    };
    await Promise.all([trabajador(), trabajador()]);
    if (errores.length && !this.visibles().length) throw errores[0];
    return !errores.length;
  }
  agregar(al, pista, orden) {
    let g = this.lista.get(al.id);
    if (!g) this.lista.set(al.id, (g = { album: al, pistas: [], orden, detallada: false }));
    g.orden = Math.min(g.orden, orden);
    if (pista && !g.pistas.some((p) => p.id === pista.id)) g.pistas.push(pista);
  }
  completar(g, pistas) {
    const si = MOTOR.pistasDeObra(this.o, pistas, g.album.name);
    if (si.length) g.pistas = si;
    if (g.pistas.length) g.entera = true; else { this.lista.delete(g.album.id); this.descartados.add(g.album.id); }
  }
  visibles() { return [...this.lista.values()].filter((g) => !g.candidata || g.pistas.length); }
  // Pide los álbumes de 20 en 20 para saber sello, movimientos y duración
  async detallar() {
    const faltan = [...this.lista.values()].filter((g) => !g.detallada);
    if (this.sinDetalles) return;
    for (let i = 0; i < faltan.length; i += 20) {
      const tanda = faltan.slice(i, i + 20);
      let d; try { d = await pedir("/albums?ids=" + tanda.map((g) => g.album.id).join(",")); }
      catch (e) { this.sinDetalles = true; return; }
      tanda.forEach((g, n) => {
        const al = d.albums[n]; if (!al) return;
        g.detallada = true; g.album = al;
        if (al.tracks.total <= al.tracks.items.length) return this.completar(g, al.tracks.items);
        const si = MOTOR.pistasDeObra(this.o, al.tracks.items, al.name);
        if (si.length > g.pistas.length) g.pistas = si;
      });
    }
  }
  resultado(mios) {
    const l = this.visibles();
    const cuentas = l.filter((g) => g.entera && g.pistas.length > 1).map((g) => g.pistas.length).sort((a, b) => a - b);
    const normal = cuentas.length > 2 ? cuentas[cuentas.length >> 1] : 0;
    for (const g of l) {
      const arts = new Map(); for (const p of g.pistas) for (const a of p.artists || []) if (!arts.has(a.name)) arts.set(a.name, a);
      if (!arts.size) for (const a of g.album.artists || []) arts.set(a.name, a);
      g.interpretes = MOTOR.interpretes(this.o, [...arts.keys()]).map((x) => ({ ...x, artista: arts.get(x.nombre) }));
      const extracto = g.pistas.length && g.pistas.every((p) => /\b(excerpt|extract|extracto|edit)\b/i.test(p.name));
      g.fragmento = !!extracto || (!!g.entera && normal > 1 && g.pistas.length < normal * 0.6);
      g.mia = mios.has(g.album.id);
      g.nota = Math.min(2, MOTOR.conocidos(g.interpretes.map((x) => x.nombre))) * 6 + (g.mia ? 20 : 0) - g.orden * 0.6 - (g.album.album_type === "compilation" ? 8 : 0);
    }
    return l;
  }
}
const anio = (g) => (g.album.release_date || "").slice(0, 4);
const duracion = (pistas) => { const m = Math.round(pistas.reduce((s, p) => s + p.duration_ms, 0) / 60000); return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : m + " min"; };
function nombresGrabacion(g) {
  const personas = g.interpretes.filter((x) => x.tipo === "persona").map((x) => x.nombre), grupos = g.interpretes.filter((x) => x.tipo !== "persona").map((x) => x.nombre);
  const corta = (l, n) => l.slice(0, n).join(", ") + (l.length > n ? ` y ${l.length - n} más` : "");
  return personas.length ? [corta(personas, 3), corta(grupos, 2)] : [corta(grupos, 2) || g.album.name, ""];
}
function filaGrabacion(o, g) {
  const [quien, grupo] = nombresGrabacion(g);
  const datos = [anio(g), g.album.label, g.entera && g.pistas.length ? duracion(g.pistas) : ""].filter(Boolean).join(" · ");
  const b = row({ title: quien, sub: grupo, image: img(g.album.images), cls: "grab" + (g.pistas.some((p) => p.uri === nowUri) ? " playing" : ""), onClick: () => go("Grabación", () => grabacion(o, g)) });
  const d = el("div", "b"); if (g.mia) d.append(el("span", "tag", "En tu biblioteca")); d.append(document.createTextNode(datos)); b.querySelector(".t").append(d);
  return b;
}
async function obra(o, conInterprete) {
  const id = dibujo, estado = stack[stack.length - 1];
  estado.filtro = estado.filtro ?? conInterprete; estado.orden = estado.orden || "mejor"; estado.pagina = estado.pagina || 0;
  if (!cacheGrabaciones.has(o.id)) cacheGrabaciones.set(o.id, new Grabaciones(o));
  const G = cacheGrabaciones.get(o.id), sigue = () => id === dibujo;
  const cab = el("div", "obra-head"), autor = el("button", "link autor", o.c.nombre);
  autor.addEventListener("click", () => go(o.c.nombre, () => compositor(o.c)));
  const original = MOTOR.plano(o.titulo).replace(/\W/g, "") !== MOTOR.plano(o.titulo_es).replace(/\W/g, "") ? o.titulo : "";
  cab.append(autor, el("h2", "", o.titulo_es), el("div", "meta", [original, SUBTITULO[o.sub] || GENERO[o.genero]].filter(Boolean).join(" · ")));
  const zona = el("div");
  let mios = new Set(), cargando = true, fallo = "";
  const pinta = () => {
    if (!sigue()) return;
    const f = MOTOR.plano(estado.filtro).split(/[^a-z0-9]+/).filter(Boolean);
    const l = G.resultado(mios).filter((g) => { const t = MOTOR.plano([...g.interpretes.map((x) => x.nombre), g.album.name, g.album.label || "", anio(g)].join(" ")); return f.every((w) => t.includes(w)); });
    const cmp = { mejor: (a, b) => b.nota - a.nota, nuevas: (a, b) => (b.album.release_date || "").localeCompare(a.album.release_date || ""), antiguas: (a, b) => (a.album.release_date || "").localeCompare(b.album.release_date || "") }[estado.orden];
    l.sort(cmp);
    const enteras = l.filter((g) => !g.fragmento), sueltas = l.filter((g) => g.fragmento), partes = [];
    $("count").textContent = l.length || "";
    if (enteras.length) partes.push(titulo2("Grabaciones"), lista(enteras.map((g) => filaGrabacion(o, g))));
    if (sueltas.length) partes.push(titulo2("Fragmentos"), lista(sueltas.map((g) => filaGrabacion(o, g))));
    if (cargando) partes.push(el("div", "center", l.length ? "Buscando más grabaciones…" : "Buscando grabaciones en Spotify…"));
    else if (fallo) {
      const otra = el("button", "mas", "Reintentar"); otra.addEventListener("click", () => carga());
      partes.push(el("div", "center", fallo), otra);
    }
    else {
      if (!l.length) partes.push(el("div", "center", estado.filtro ? `No encuentro esta obra con «${estado.filtro}» en Spotify.` : "No encuentro grabaciones de esta obra en Spotify."));
      if (estado.pagina < 9) { const mas = el("button", "mas", "Buscar más grabaciones"); mas.addEventListener("click", () => { estado.pagina++; carga(); }); partes.push(mas); }
    }
    zona.replaceChildren(...partes);
  };
  const carga = async () => {
    cargando = true; fallo = ""; pinta();
    const f = estado.filtro.trim();
    try {
      let bien = await G.buscar(f, estado.pagina, pinta);
      if (f && !G.lista.size) bien = (await G.buscar("", 0, pinta)) && bien;
      if (!bien) fallo = "Spotify ha cortado la búsqueda antes de terminar. Puede haber más grabaciones.";
    } catch (e) { fallo = e.message; }
    if (f !== estado.filtro.trim()) return;
    cargando = false; pinta();
  };
  let t = 0;
  view.replaceChildren(cab,
    caja("Director, solista, orquesta, sello…", estado.filtro, (v) => { estado.filtro = v; pinta(); clearTimeout(t); t = setTimeout(() => { if (sigue()) { estado.pagina = 0; carga(); } }, 700); }, "filtro"),
    chips([["mejor", "Recomendadas"], ["nuevas", "Más recientes"], ["antiguas", "Más antiguas"]], estado.orden, (v) => { estado.orden = v; pinta(); }), zona);
  guardados().then((s) => { mios = s; pinta(); });
  // Al volver atrás ya están en memoria: se pintan al momento y no se pierde la posición
  if (G.lista.size && G.hechas.size) { cargando = false; pinta(); if (estado.visto) return; }
  estado.visto = true;
  carga();
}

// ---------- Una grabación: solo los movimientos de la obra ----------
const boton = (icono, texto, primario, fn) => { const p = el("button", "pill" + (primario ? " primary" : "")); if (icono) p.innerHTML = icono.replace(/width="\d+" height="\d+"/, 'width="18" height="18"'); p.append(document.createTextNode(texto)); p.addEventListener("click", fn); return p; };
function filaPista(t, i, titulo, sub, fn) {
  const b = row({ title: titulo, sub, num: i + 1, dur: fmt(t.duration_ms), cls: "track" + (nowUri === t.uri ? " playing" : ""), onClick: fn });
  b.dataset.uri = t.uri; return b;
}
function marcarSonando() { for (const b of view.querySelectorAll("[data-uri]")) b.classList.toggle("playing", b.dataset.uri === nowUri); }
async function grabacion(o, g) {
  const id = dibujo;
  if (!g.entera) {
    const todas = await pistasDe(g.album.id);
    if (id !== dibujo) return;
    const si = MOTOR.pistasDeObra(o, todas, g.album.name); if (si.length) g.pistas = si;
    g.entera = true;
  }
  const uris = g.pistas.map((p) => p.uri);
  const head = el("div", "album-head"), cover = el("img"); cover.src = img(g.album.images, true); cover.alt = "";
  const info = el("div"); info.append(el("div", "autor", o.c.nombre), el("h2", "", o.titulo_es),
    el("div", "meta", [anio(g) && "Edición de " + anio(g), g.album.label, g.pistas.length > 1 ? g.pistas.length + " pistas" : "", duracion(g.pistas)].filter(Boolean).join(" · ")));
  head.append(cover, info);
  const actions = el("div", "actions");
  actions.append(boton(ICON.play, "Reproducir", true, () => play({ uris }, false)), boton("", "Álbum completo", false, () => abrirAlbum(g.album)));
  const quien = artistLinks(g.interpretes.map((x) => x.artista).filter((a) => a && a.id), "by obra-head");
  view.replaceChildren(head, quien, actions, lista(g.pistas.map((p, i) => filaPista(p, i, MOTOR.partirTitulo(p.name).movimiento, "", () => play({ uris, offset: { position: i } }, false)))));
}
function artistLinks(artists, cls = "by") {
  const box = el("div", cls);
  (artists || []).forEach((a, i) => {
    if (i) box.append(document.createTextNode(", "));
    const b = el("button", "link", a.name);
    b.addEventListener("click", (e) => { e.stopPropagation(); $("np").hidden = true; openArtist(a); });
    box.append(b);
  });
  return box;
}

// ---------- Álbum completo, agrupado por obras ----------
async function album(al) {
  const id = dibujo, pistas = await pistasDe(al.id);
  if (id !== dibujo) return;
  const head = el("div", "album-head"), cover = el("img"); cover.src = img(al.images, true); cover.alt = "";
  const info = el("div"); info.append(el("h2", "", al.name), artistLinks(al.artists), el("div", "meta", [(al.release_date || "").slice(0, 4), al.label, duracion(pistas)].filter(Boolean).join(" · ")));
  head.append(cover, info);
  const actions = el("div", "actions"); actions.append(boton(ICON.play, "Reproducir", true, () => play({ context_uri: al.uri }, false)));
  const partes = []; let grupo = null, box = null;
  pistas.forEach((p, i) => {
    const t = MOTOR.partirTitulo(p.name);
    if (!box || t.obra !== grupo) { grupo = t.obra; box = lista([]); if (grupo) partes.push(el("div", "grupo", grupo)); partes.push(box); }
    const quien = names(p.artists) !== names(al.artists) ? names(p.artists) : "";
    box.append(filaPista(p, i, t.movimiento, quien, () => play({ context_uri: al.uri, offset: { uri: p.uri } }, false)));
  });
  view.replaceChildren(head, actions, ...partes);
}

// ---------- Intérprete ----------
async function interprete(a) {
  const id = dibujo, g = lista([], "grid"), vistos = new Set();
  const mas = el("button", "mas", "Ver más álbumes");
  const actions = el("div", "actions");
  actions.append(boton("", "Buscar una obra con " + a.name, false, () => { consulta = a.name + " "; go("Buscar", inicio); }));
  let url = `/artists/${a.id}/albums?include_groups=album`;
  const carga = async () => {
    const p = await pedir(url); if (id !== dibujo) return;
    for (const al of p.items) { const k = al.name.toLowerCase(); if (!vistos.has(k)) { vistos.add(k); g.append(filaAlbum(al)); } }
    url = p.next; mas.hidden = !url;
  };
  await carga(); if (id !== dibujo) return;
  mas.addEventListener("click", () => carga().catch((e) => status(e.message)));
  view.replaceChildren(actions, titulo2("Álbumes"), g, mas);
}

// ---------- Inicio ----------
(async function start() {
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
  if (!(await getToken().catch(() => null))) {
    $("bar").hidden = true;
    const box = el("div", "login"), b = el("button", "pill primary", "Entrar con Spotify");
    b.style.width = "260px"; b.style.margin = "0 auto"; b.addEventListener("click", login);
    box.append(el("h2", "", "Clásica"), el("p", "", "Busca por compositor, obra e intérprete."), b);
    view.replaceChildren(box);
    return;
  }
  view.replaceChildren(el("div", "center", "Cargando el catálogo…"));
  try {
    const r = await fetch("obras.json"); if (!r.ok) throw new Error();
    cat = MOTOR.crear(await r.json());
  } catch (e) { view.replaceChildren(el("div", "center", "No se pudo cargar el catálogo de obras. Comprueba la conexión y vuelve a abrir la app.")); return; }
  go("Buscar", inicio, true);
  loadSdk();
  refresh();
  setInterval(refresh, 5000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });
})();
