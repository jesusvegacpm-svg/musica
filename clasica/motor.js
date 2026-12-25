// Motor de búsqueda de música clásica. No depende de la pantalla ni de Spotify, así que se puede probar solo.
//
// Idea principal: todo texto (lo que se escribe, el catálogo de obras y los títulos de Spotify) se traduce
// al mismo idioma interno con analizar(). Así «sinfonía nº 7 en la mayor», «Symphony No. 7 in A Major»
// y «op. 92» se pueden comparar entre sí.
(function (root) {
  const N = typeof module !== "undefined" ? require("./nombres.js") : root.NOMBRES;

  // ---------- Análisis de textos ----------
  const plano = (s) => (s || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/ß/g, "ss").replace(/ø/g, "o").replace(/æ/g, "ae").replace(/ł/g, "l").replace(/[’'`´]/g, " ").replace(/♯/g, "#").replace(/♭/g, "b");

  const EQUIV = new Map();
  for (const [base, otras] of Object.entries(N.PALABRAS)) for (const o of otras.split(" ")) if (o) EQUIV.set(plano(o), base);
  const raiz = (w) => EQUIV.get(w) || (w.length > 4 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w);

  const VACIAS = new Set(("a al and das de del der des di die du e el en et for from il in la las le les lo los o of on or para por the to und un una und y with con " +
    "segun according major minor mayor menor nr no num numero opus op posth k s d l h j i n").split(" "));
  const NOTAS = { do: "c", re: "d", mi: "e", fa: "f", sol: "g", la: "a", si: "b" };
  const ORDINALES = {};
  [["primera", "primer", "first"], ["segunda", "segundo", "second"], ["tercera", "tercer", "third"], ["cuarta", "cuarto", "fourth"],
    ["quinta", "quinto", "fifth"], ["sexta", "sexto", "sixth"], ["septima", "septimo", "seventh"], ["octava", "octavo", "eighth"],
    ["novena", "noveno", "ninth"], ["decima", "decimo", "tenth"]].forEach((l, i) => l.forEach((w) => (ORDINALES[w] = String(i + 1))));
  const GENEROS = new Set(["symphony", "concerto", "sonata", "quartet", "quintet", "trio", "sextet", "octet", "septet", "overture", "fantasia", "suite", "mass",
    "prelude", "fugue", "nocturne", "etude", "waltz", "ballade", "mazurka", "polonaise", "variation", "serenade", "cantata", "partita", "divertimento", "rondo", "scherzo", "impromptu"]);
  const INSTRUMENTOS = new Set(["string", "piano", "violin", "viola", "cello", "flute", "clarinet", "bassoon", "horn", "trumpet", "guitar", "harp", "organ",
    "harpsichord", "keyboard", "oboe", "orchestra", "orchestral", "double"]);

  // Devuelve { palabras, cats: [[sistema, número]], sub: ["27.2"], nums: ["5"], sueltos: ["5"], tono: "cs-" }
  function analizar(texto) {
    let t = " " + plano(texto) + " ";
    const r = { palabras: [], cats: [], sub: [], nums: [], sueltos: [], tono: null };
    const cat = (sis, num, hasta) => {
      r.cats.push([sis, num]);
      const base = num.replace(/[a-z]+$/, "");
      if (base && base !== num) r.cats.push([sis, base]);
      if (hasta && +hasta > +num && +hasta - +num < 80) for (let i = +num + 1; i <= +hasta; i++) r.cats.push([sis, String(i)]);
    };
    // Tonalidad, en español o en inglés
    t = t.replace(/\b(do|re|mi|fa|sol|la|si)(?: (sostenido|bemol))? (mayor|menor)\b/g, (_, n, alt, m) => {
      r.tono = r.tono || NOTAS[n] + (alt ? (alt === "bemol" ? "b" : "s") : "") + (m === "mayor" ? "+" : "-"); return " ";
    });
    t = t.replace(/\b([a-g])(?:[ -]?(sharp|flat|#|b))?[ -](major|minor)\b/g, (_, n, alt, m) => {
      r.tono = r.tono || n + (alt ? (/^(flat|b)$/.test(alt) ? "b" : "s") : "") + (m === "major" ? "+" : "-"); return " ";
    });
    // Números de catálogo: op. 27 n.º 2, BWV 1007, K. 626, Hob. I:104…
    t = t.replace(/\bhob(?:oken)?[. ]*([ivxl]+[a-z]?)[ :.]*(\d+)/g, (_, g, n) => { cat("hob" + g, n); return " "; });
    t = t.replace(/\bop(?:us)?[. ]*(?:post?h?(?:uma|umous)?[. ]*)?(\d+[a-z]*)(?:[ ,./-]*(?:n[or]?\.?o?|#)[. ]*(\d+)\b|\/(\d+)\b)?/g, (_, n, s1, s2) => {
      cat("op", n); const s = s1 || s2; if (s) r.sub.push(n.replace(/[a-z]+$/, "") + "." + s); return " ";
    });
    t = t.replace(/\b(bwv|buxwv|twv|swv|wwv|hwv|woo|trv|wab|rv|kv|kk|k|d|sz|bb|b|s|l|lv|wq|h|fs|fp|g|z|p|m|j|r|f|jb|sv|t)[. ]*(\d+[a-z]?)\b(?:-(\d+)\b)?/g,
      (_, sis, n, hasta) => { cat({ kv: "k", kk: "k", lv: "l" }[sis] || sis, n, hasta); return " "; });
    // Números de obra: n.º 5, No. 5, 5ª, quinta, Nos. 5 & 7, Nos. 1-9
    t = t.replace(/\bno?s\.? ?(\d[\d ,&y"-]*)/g, (_, lista) => {
      for (const p of lista.split(/[,&y]/)) {
        const m = p.match(/(\d+)\s*(?:-\s*(\d+))?/); if (!m) continue;
        for (let i = +m[1]; i <= Math.min(+(m[2] || m[1]), +m[1] + 110); i++) r.nums.push(String(i));
      }
      return " ";
    });
    t = t.replace(/(?:\b(?:no|nr|num|numero|number|n)\b[. ]*o?|#)[. ]*(\d+)\b/g, (_, n) => { r.nums.push(String(+n)); return " "; });
    t = t.replace(/\b(\d+)\.?(?:a|o|st|nd|rd|th)\b/g, (_, n) => { r.nums.push(String(+n)); return " "; });
    for (const w of t.split(/[^a-z0-9]+/)) {
      if (!w) continue;
      if (/^\d+$/.test(w)) r.sueltos.push(String(+w));
      else if (ORDINALES[w]) r.nums.push(ORDINALES[w]);
      else if (!VACIAS.has(w)) r.palabras.push(raiz(w));
    }
    return r;
  }
  const fichas = (a) => [...a.palabras, ...a.cats.map((c) => c.join(":")), ...a.sub.map((s) => "sub:" + s),
    ...a.nums.map((n) => "n:" + n), ...a.sueltos.map((n) => "#:" + n), ...(a.tono ? ["tono:" + a.tono] : [])];

  // ---------- Títulos en español ----------
  const TIPO = { Symphony: "Sinfonía", Concerto: "Concierto", Sonata: "Sonata", Trio: "Trío", Quartet: "Cuarteto", Quintet: "Quinteto", Sextet: "Sexteto",
    Octet: "Octeto", Septet: "Septeto", Suite: "Suite", Prelude: "Preludio", Fugue: "Fuga", Nocturne: "Nocturno", Nocturnes: "Nocturnos", Etudes: "Estudios",
    Etude: "Estudio", Waltz: "Vals", Waltzes: "Valses", Ballade: "Balada", Ballades: "Baladas", Mazurka: "Mazurca", Mazurkas: "Mazurcas", Polonaise: "Polonesa",
    Polonaises: "Polonesas", Preludes: "Preludios", Impromptu: "Impromptu", Impromptus: "Impromptus", Scherzo: "Scherzo", Serenade: "Serenata", Cantata: "Cantata",
    Partita: "Partita", Mass: "Misa", Requiem: "Réquiem", Fantasia: "Fantasía", Fantasy: "Fantasía", Rondo: "Rondó", Bagatelle: "Bagatela", Bagatelles: "Bagatelas",
    Divertimento: "Divertimento", Rhapsody: "Rapsodia", Toccata: "Tocata", "Concerto Grosso": "Concerto grosso", "Toccata and fugue": "Tocata y fuga",
    "Prelude and Fugue": "Preludio y fuga", "Passacaglia and Fugue": "Pasacalle y fuga", March: "Marcha", Minuet: "Minueto" };
  const INSTR = { Piano: "para piano", Violin: "para violín", Viola: "para viola", Cello: "para violonchelo", Flute: "para flauta", Oboe: "para oboe", Clarinet: "para clarinete",
    Bassoon: "para fagot", Horn: "para trompa", Trumpet: "para trompeta", Guitar: "para guitarra", Harpsichord: "para clave", Keyboard: "para teclado", Organ: "para órgano",
    String: "de cuerda", Orchestral: "orquestal", Brandenburg: "de Brandeburgo", Double: "doble", Harp: "para arpa" };
  const NOTA_ES = { C: "do", D: "re", E: "mi", F: "fa", G: "sol", A: "la", B: "si" };
  const APODOS = { "Pathétique": "Patética", Moonlight: "Claro de luna", Emperor: "Emperador", Pastoral: "Pastoral", Choral: "Coral", Eroica: "Heroica", Unfinished: "Inacabada", Great: "La Grande",
    "From the New World": "Del Nuevo Mundo", "Death and the Maiden": "La muerte y la doncella", "The Trout": "La trucha", Spring: "Primavera", Tempest: "La tempestad",
    Archduke: "Archiduque", Ghost: "Los espíritus", Resurrection: "Resurrección", Prague: "Praga", Paris: "París", Surprise: "La sorpresa", Clock: "El reloj", London: "Londres",
    Farewell: "Los adioses", Military: "Militar", Scottish: "Escocesa", Italian: "Italiana", Reformation: "La Reforma", Romantic: "Romántica", American: "Americano",
    Classical: "Clásica", Leningrad: "Leningrado", Rhenish: "Renana", Heroic: "Heroica", "Les Adieux": "Los adioses", "Alla turca": "Marcha turca", Organ: "Con órgano",
    Tragic: "Trágica", Turkish: "Turco", "The Hunt": "La caza", Dissonance: "Las disonancias", "Eine Kleine Nachtmusik": "Pequeña serenata nocturna", Lark: "La alondra", Jupiter: "Júpiter" };
  const reObra = new RegExp("^(?:(" + Object.keys(INSTR).join("|") + ") )?(" + Object.keys(TIPO).sort((a, b) => b.length - a.length).join("|") +
    ")(?: no\\. ?(\\d+\\w*))?(?: in ([A-G])(?: (sharp|flat))?(?: (major|minor))?)?(?=,|$)(.*)$");
  const limpiaCat = (s) => s.replace(/\b([A-Za-z]{1,5})\.\s?(?=\d)/g, (m, p) => (/^(op|no|posth?)$/i.test(p) ? p + ". " : p.length > 1 ? p + " " : p + ". "));
  const CATALOGO = /\b(?:op\. ?(?:posth?\. ?)?\d+\w*(?:,? no\. ?\d+)?|(?:BWV|RV|HWV|WoO|WAB|WWV|TrV|SV|JB|FP|K|D|S|L|B|H|P|T)[. ] ?\d+[\w:-]*)/;
  function enEspanol(titulo, fijo) {
    if (fijo) { const c = !/\d{2}/.test(fijo.replace("1812", "")) && titulo.match(CATALOGO); return limpiaCat(fijo + (c ? ", " + c[0] : "")).replace(/ no\. /, " n.º "); }
    const m = titulo.match(reObra);
    if (!m || / for | and |after /.test(m[7].replace(/"[^"]*"/g, ""))) return limpiaCat(titulo);
    const [, ins, tipo, num, nota, alt, modo, resto] = m;
    let s = TIPO[tipo] + (ins ? " " + INSTR[ins] : "") + (num ? " n.º " + num : "");
    if (nota) s += " en " + NOTA_ES[nota] + (alt ? (alt === "flat" ? " bemol" : " sostenido") : "") + (modo ? (modo === "major" ? " mayor" : " menor") : "");
    return s + limpiaCat(resto).replace(/\bno\. ?/g, "n.º ").replace(/"([^"]*)"/g, (_, a) => "«" + (APODOS[a] || a) + "»").replace(/(op\. \d+\w*), n\.º/g, "$1 n.º");
  }

  // ---------- Catálogo e índice ----------
  function crear(datos) {
    const compositores = [], obras = [], indice = new Map(), difuso = new Set();
    const anota = (f, id, q) => {
      let m = indice.get(f); if (!m) indice.set(f, (m = new Map()));
      if ((m.get(id) || 0) < q) m.set(id, q);
    };
    const famosas = new Map();
    for (const f of N.FAMOSAS) { if (!famosas.has(f[0])) famosas.set(f[0], []); famosas.get(f[0]).push(f); }
    datos.forEach(([apellido, nombre, epoca, nace, muere, fama, lista], ci) => {
      const alias = N.COMPOSITORES[nombre] || "";
      const c = { id: ci, apellido, nombre, epoca, nace, muere, fama, obras: [] };
      c.claves = new Set(analizar(apellido.replace(/ Jr$/, "")).palabras);
      c.nombres = new Set([...analizar(nombre).palabras, ...analizar(alias).palabras, ...c.claves]);
      c.variantes = [...c.claves, ...analizar(alias).palabras.filter((w) => w.length > 4 && !analizar(nombre).palabras.includes(w))];
      for (const w of c.nombres) if (w.length > 3) difuso.add(w);
      compositores.push(c);
      for (const [titulo, sub, otros, genero, famaObra] of lista) {
        const fam = (famosas.get(apellido) || []).find((f) => titulo.toLowerCase().startsWith(f[1].toLowerCase()));
        if (fam) fam.usada = true;
        const o = { id: obras.length, c, titulo, sub, genero, fama: famaObra, titulo_es: enEspanol(titulo, fam && fam[2]).replace(/(op\.|n\.º|[A-Z]\.|BWV|RV|HWV|WoO) (?=\d)/g, "$1\u00a0"),
          alias: [...otros.split(","), ...(fam ? fam[3].split(";") : []), fam ? fam[2] : ""].map((s) => s.trim()).filter((s) => s.length > 2) };
        const a = analizar(titulo);
        o.largo = a.palabras.length; o.serie = !a.sub.length && !a.nums.length && /^\d+ |^[^,]*[a-z]s\b/.test(titulo);
        for (const f of fichas(a)) anota(f, o.id, 1);
        for (const f of fichas(analizar(sub))) anota(f, o.id, 0.4);
        for (const al of o.alias) { const x = analizar(al); for (const f of fichas(x)) anota(f, o.id, 0.95); x.palabras.forEach((w) => w.length > 4 && difuso.add(w)); }
        for (const w of c.nombres) anota(w, o.id, c.variantes.includes(w) ? 1 : 0.5);
        c.obras.push(o); obras.push(o);
      }
    });
    for (const [b, otras] of Object.entries(N.PALABRAS)) { difuso.add(b); for (const w of otras.split(" ")) if (w.length > 5) difuso.add(plano(w)); }
    return { compositores, obras, indice, apellidos: new Set(compositores.flatMap((c) => [...c.nombres])), difuso: [...difuso], vocab: [...indice.keys()].sort() };
  }

  function distancia(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return 9;
    let ant = null, prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i]; let min = i;
      for (let j = 1; j <= b.length; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) cur[j] = Math.min(cur[j], ant[j - 2] + 1);
        if (cur[j] < min) min = cur[j];
      }
      if (min > max) return 9;
      ant = prev; prev = cur;
    }
    return prev[b.length];
  }
  function parecidas(cat, w) {
    if (w.length < 5 || N.INTERPRETES.has(w)) return [];
    const max = w.length >= 9 ? 2 : 1; let mejor = max, out = [];
    for (const v of cat.difuso) {
      if (v[0] !== w[0]) continue;
      const d = distancia(w, v, mejor);
      if (d < mejor) { mejor = d; out = [raiz(v)]; } else if (d === mejor && d <= max) out.push(raiz(v));
    }
    return out;
  }
  function conPrefijo(vocab, p) {
    let a = 0, b = vocab.length;
    while (a < b) { const m = (a + b) >> 1; if (vocab[m] < p) a = m + 1; else b = m; }
    const out = [];
    while (a < vocab.length && vocab[a].startsWith(p) && out.length < 400) out.push(vocab[a++]);
    return out;
  }

  const esenciales = (c) => c.obras.filter((o) => o.fama).sort((x, y) => y.fama - x.fama || x.id - y.id);

  // ---------- Búsqueda ----------
  // Devuelve { compositores, obras: [{ obra, interprete }], soloCompositor }
  // «interprete» son las palabras que no pertenecen a la obra: «mahler 5 abbado» → Quinta de Mahler + «abbado»
  function buscar(cat, texto, limite = 40) {
    const a = analizar(texto);
    const originales = plano(texto).split(/[^a-z0-9]+/).filter(Boolean);
    const terminado = /\s$/.test(texto);
    const ultima = raiz(originales[originales.length - 1] || "");
    const total = cat.obras.length;
    const peso = (f) => { const m = cat.indice.get(f); return m ? Math.log(1 + total / m.size) : 0; };
    const terminos = [];
    const agrega = (ficha, opciones, palabra) => {
      const sinAcabar = palabra === ultima && !terminado; // la última palabra puede estar a medio escribir
      const m = new Map(); // obra → puntos
      for (const [f, q] of opciones) {
        const post = cat.indice.get(f); if (!post) continue;
        const p = Math.min(peso(f), q === 0.7 || (sinAcabar && opciones.length > 1 && f === palabra) ? 3 : 8) * q;
        for (const [id, qo] of post) if ((m.get(id) || 0) < p * qo) m.set(id, p * qo);
      }
      terminos.push({ ficha, palabra, m });
    };
    const esAutor = (w) => cat.apellidos.has(w);
    const deInterprete = new Set(a.palabras.filter((w, i, l) => !esAutor(w) && (N.INTERPRETES.has(w) || (N.NOMBRES_PILA.has(w) && N.INTERPRETES.has(l[i + 1])))));
    for (const w of new Set(a.palabras)) {
      if (deInterprete.has(w)) { terminos.push({ palabra: w, m: new Map() }); continue; }
      const op = [[w, 1]];
      if (w === ultima && !terminado && w.length > 2) for (const [o, base] of EQUIV) if (o.startsWith(w)) op.push([base, 1]);
      if (w === ultima && !terminado && w.length > 1) for (const v of conPrefijo(cat.vocab, w)) if (v !== w && !v.includes(":")) op.push([v, 0.7]);
      if (!op.some(([f]) => cat.indice.has(f))) for (const v of parecidas(cat, w)) op.push([v, 0.75]);
      agrega(w, op, w);
    }
    for (const c of a.cats) agrega(c.join(":"), [[c.join(":"), 1.2]]);
    for (const s of a.sub) {
      agrega("sub:" + s, [["sub:" + s, 1]]);
      // «op. 9 n.º 2» también vale para una obra que es la serie entera («Nocturnos, op. 9»)
      const m = terminos[terminos.length - 1].m;
      for (const [id] of cat.indice.get("op:" + s.split(".")[0]) || []) if (cat.obras[id].serie) m.set(id, Math.max(m.get(id) || 0, 6));
    }
    for (const n of new Set(a.nums)) agrega("n:" + n, [["n:" + n, 1], ["#:" + n, 0.6]]);
    for (const n of new Set(a.sueltos)) agrega("#:" + n, [["n:" + n, 1], ["#:" + n, 0.8], ...["op", "k", "bwv", "d", "rv", "s", "hwv", "woo"].map((s) => [s + ":" + n, 0.7])]);
    if (a.tono) agrega("tono", [["tono:" + a.tono, 1]]);

    const puntos = new Map();
    for (const t of terminos) for (const [id, p] of t.m) puntos.set(id, (puntos.get(id) || 0) + p);
    let max = 0; for (const p of puntos.values()) if (p > max) max = p;
    const lista = [], pideGenero = a.palabras.some((w) => GENEROS.has(w));
    for (const [id, p] of puntos) if (p >= max * 0.72) {
      const o = cat.obras[id]; lista.push([p + o.fama * 0.8 + o.c.fama * 0.5 - o.largo * 0.08 + (pideGenero ? 0 : /^Symphony/.test(o.titulo) ? 1.5 : /Concerto/.test(o.titulo) ? 0.4 : 0), o]);
    }
    lista.sort((x, y) => y[0] - x[0] || x[1].id - y[1].id);

    // Compositores: los que encajan con alguna palabra de la búsqueda
    const comps = [];
    for (const c of cat.compositores) {
      let n = 0, exacto = 0;
      for (const w of a.palabras) {
        if (c.nombres.has(w)) { n++; if (c.variantes.includes(w)) exacto += w === "saint" ? 0.3 : 2; else exacto += 0.5; }
        else if (w === ultima && !terminado && w.length > 1 && [...c.variantes].some((v) => v.startsWith(w))) { n++; exacto += 1; }
        else if (!cat.indice.has(w) && parecidas(cat, w).some((v) => c.variantes.includes(v))) { n++; exacto += 1; }
      }
      if (exacto >= 1) comps.push({ c, todo: n === a.palabras.length, p: exacto + (plano(c.apellido) === plano(texto).trim() ? 1 : 0) + c.fama * 0.6 + Math.min(c.obras.length, 300) / 1000 });
    }
    comps.sort((x, y) => y.todo - x.todo || y.p - x.p);
    const soloCompositor = !!comps.length && comps[0].todo && !a.nums.length && !a.cats.length && !a.sueltos.length && !a.tono;

    // Solo un compositor: sus obras esenciales
    if (soloCompositor) return { compositores: comps.filter((x) => x.todo).slice(0, 8).map((x) => x.c), soloCompositor,
      obras: comps.filter((x) => x.todo && x.c.fama && [...x.c.claves][0] === [...comps[0].c.claves][0]).flatMap((x) => esenciales(x.c))
        .map((o) => [o, o.c.obras.filter((x) => x.fama === o.fama).indexOf(o)]).sort((x, y) => y[0].fama - x[0].fama || x[1] - y[1]).map((x) => x[0]).slice(0, limite).map((obra) => ({ obra, interprete: "" })) };
    const resultado = lista.slice(0, limite).map(([, o]) => ({ obra: o,
      interprete: terminos.filter((t) => t.palabra && t.palabra.length > 2 && !t.m.has(o.id)).map((t) => originales.find((w) => raiz(w) === t.palabra) || t.palabra).join(" ") }));
    return { compositores: comps.filter((x) => x.todo || x.p >= 2).slice(0, 8).map((x) => x.c), obras: max >= 2 ? resultado : [], soloCompositor };
  }

  // ---------- Reconocer una obra en los títulos de Spotify ----------
  const nucleo = (titulo) => titulo.replace(/"[^"]*"/g, " ").replace(/ in [A-G]( sharp| flat)?( major| minor)?(?![a-z])/g, " ")
    .replace(/,? (for|after) .*$/, "").replace(/:.*$/, "").replace(/,\s*(suite|rhapsody|opera).*$/, "");
  function firma(o) {
    if (o.firma) return o.firma;
    const a = analizar(o.titulo.replace(/(:\s.*)$/, (m) => (/\d/.test(m) ? m : "")));
    const n = analizar(nucleo(o.titulo));
    const frases = [[...new Set(n.palabras)]];
    for (const al of o.alias) { const x = analizar(al); a.cats.push(...x.cats); if (x.palabras.length) frases.push([...new Set(x.palabras)]); }
    return (o.firma = { a, nums: n.nums, frases: frases.filter((f) => f.length), generica: frases[0].every((w) => GENEROS.has(w) || INSTRUMENTOS.has(w)) });
  }
  // ¿Sale este compositor en los artistas o en los títulos?
  function esDelCompositor(c, artistas, textos) {
    const familia = /^(bach|scarlatti|marcello|strauss)$/.test([...c.claves][0]);
    const pila = analizar(c.nombre.replace(/ Jr$/, "")).palabras.filter((w) => !c.claves.has(w))[0];
    let alguno = false;
    for (const ar of artistas || []) {
      const w = analizar(ar).palabras;
      if (!c.variantes.some((v) => w.includes(v))) continue;
      if (!familia || w.length === 1 || !pila || w.includes(pila)) return true;
      alguno = true;
    }
    if (alguno) return false;
    const w = analizar(textos.join(" ")).palabras;
    return c.variantes.some((v) => w.includes(v)) && (!familia || c.fama >= 3 || w.includes(pila));
  }
  // ¿Corresponde este título (de pista o de álbum) a la obra?
  function corresponde(o, titulo) {
    const f = firma(o), t = analizar(titulo);
    const deSis = (l, s) => l.filter((c) => c[0] === s).map((c) => c[1]);
    let coincide = false, choca = false;
    for (const s of new Set(f.a.cats.map((c) => c[0]))) {
      const x = deSis(f.a.cats, s), y = deSis(t.cats, s);
      if (!y.length) continue;
      if (x.some((n) => y.includes(n))) {
        if (s === "op" && f.a.sub.length && t.sub.length && !f.a.sub.some((q) => t.sub.includes(q))) choca = true;
        else if (s === "op" && f.a.sub.length && !t.sub.length) { /* falta saber cuál de la serie es */ }
        else coincide = true;
      } else choca = true;
    }
    if (coincide) return true;
    if (choca) return false;
    if (f.a.tono && t.tono && f.a.tono !== t.tono && !f.frases.slice(1).some((fr) => fr.length > 1 && fr.every((w) => t.palabras.includes(w)))) return false;
    const nums = [...t.nums, ...t.sueltos];
    if (f.nums.length && !f.nums.some((n) => nums.includes(n)) && nums.length) return false;
    const tiene = (fr) => fr.every((w) => t.palabras.includes(w));
    if (f.frases.length && tiene(f.frases[0])) {
      if (f.nums.length) return f.nums.some((n) => nums.includes(n));
      if (f.generica && f.a.tono) return t.tono === f.a.tono;
      if (!f.generica || !t.nums.length || !GENEROS.has(f.frases[0][f.frases[0].length - 1])) return true;
    }
    const generosObra = f.a.palabras.filter((w) => GENEROS.has(w));
    return f.frases.slice(1).some((fr) => tiene(fr) && (fr.length > 1 || !t.palabras.some((w) => GENEROS.has(w) && !generosObra.includes(w))));
  }
  // Pistas de un álbum que forman la obra
  function pistasDeObra(o, pistas, nombreAlbum) {
    const deAutor = (t) => esDelCompositor(o.c, (t.artists || []).map((x) => x.name), [t.name, nombreAlbum]);
    const si = pistas.filter((t) => corresponde(o, t.name) && deAutor(t));
    if (si.length) return si;
    // Hay discos dedicados a una sola obra cuyas pistas solo dicen «I. Allegro»
    const sinObra = (t) => { const a = analizar(t.name); return !a.cats.length && !a.palabras.some((w) => GENEROS.has(w)); };
    return corresponde(o, nombreAlbum) && analizar(nombreAlbum).nums.length < 2 && !/ (&|and|y|und|et) |[/+]/.test(nombreAlbum) ? pistas.filter((t) => sinObra(t) && deAutor(t)) : [];
  }
  // Textos que se envían a Spotify para encontrar grabaciones de una obra
  function consultas(o, interprete) {
    const ap = o.c.apellido.replace(/ Jr$/, "");
    const base = nucleo(o.titulo).replace(/\b(op\. ?(?:posth?\. ?)?\d+\w*),? no\. ?\d+/g, "$1").replace(/\bHob\.? ?[IVX]+\w?(?::\d+\w*)?/g, " ").replace(/\b(?:op|BWV|RV|HWV|WoO|Hob|TrV|WAB|WWV|Sz|BB|K|D|S|L|B|H|M|P|G|Z|FP|FS|JW|JB|R|J|SV|MS)\.? ?(?:posth?\.? ?)?[IVX]*[ :]?\d[\w:.-]*/gi, " ").replace(/[,"]+/g, " ").replace(/\s+/g, " ").trim();
    const mc = limpiaCat(o.titulo).match(/\b(?:op\. (?:posth\.? ?)?\d+\w*(?:,? no\. \d+)?|(?:BWV|RV|HWV|WoO|WAB|WWV|TrV|K\.|D\.|S\.) ?\d+)/i);
    const numCat = mc ? mc[0].replace("no.", "No.").replace(",", "") : "";
    const extra = interprete ? " " + interprete : "";
    const alias = o.alias.find((x) => x !== o.titulo_es && !/lacrimosa|adagietto|^RV/i.test(x) && plano(x) !== plano(base));
    return [...new Set([`${ap} ${base} ${numCat}`, `${ap} ${base}`, numCat && `${ap} ${numCat}`, alias && `${ap} ${alias}`].filter(Boolean)
      .map((q) => (q.replace(/\s+/g, " ").trim() + extra)))];
  }

  // Las integrales («Complete Piano Sonatas») no nombran la obra en el título, así que se buscan aparte
  const PLURAL = { symphony: "Symphonies", waltz: "Waltzes", mass: "Masses", fantasia: "Fantasias" };
  function coleccion(o) {
    if (o.coleccion !== undefined) return o.coleccion;
    const f = firma(o), g = f.frases[0].filter((w) => GENEROS.has(w)), ins = f.frases[0].filter((w) => INSTRUMENTOS.has(w));
    if (!f.generica || g.length !== 1) return (o.coleccion = null);
    const mayus = (w) => w[0].toUpperCase() + w.slice(1);
    return (o.coleccion = { palabras: [...ins, ...g], nombre: [...ins.map(mayus), PLURAL[g[0]] || mayus(g[0]) + "s"].join(" ") });
  }
  function consultasColeccion(o, interprete) {
    const c = coleccion(o); if (!c) return [];
    const ap = o.c.apellido.replace(/ Jr$/, ""), extra = interprete ? " " + interprete : "";
    return [`${ap} Complete ${c.nombre}${extra}`, `${ap} ${c.nombre}${extra}`];
  }
  // ¿Podría este álbum contener la obra? Hay que mirar luego sus pistas para saberlo
  function puedeContener(o, titulo) {
    const c = coleccion(o); if (!c) return false;
    const t = analizar(titulo), f = firma(o);
    if (!c.palabras.every((w) => t.palabras.includes(w))) return false;
    if (t.nums.length && f.nums.length && !f.nums.some((n) => t.nums.includes(n))) return false;
    const suyos = f.a.cats.map((x) => x.join(":")), sistemas = f.a.cats.map((x) => x[0]), comunes = t.cats.filter((x) => sistemas.includes(x[0]));
    return !comunes.length || /\d ?[-–] ?\w/.test(titulo) || comunes.some((x) => suyos.includes(x.join(":")));
  }

  // ---------- Intérpretes ----------
  const RE_CORO = /\b(choir|chorus|chor|coro|choeur|singers|chorale|cantorum|vocale|kammerchor|escolania|orfeon|orfeo catala|voices|scholars)\b/;
  const RE_CONJUNTO = /orche|orque|orkest|philharmon|filarmon|symphon|sinfon|ensemble|consort|academy|akademie|accademia|concert\b|concerto|camerata|kapelle|soloists|solisti|players|collegium|musici|capella|cappella|quartet|quartett|cuarteto|quatuor|trio\b|quintet|virtuosi|baroque|barock|band\b|les arts|aeterna|musicus/;
  function tipoInterprete(nombre) {
    const p = plano(nombre);
    return RE_CORO.test(p) ? "coro" : RE_CONJUNTO.test(p) ? "conjunto" : "persona";
  }
  function interpretes(o, artistas) {
    const lista = (artistas || []).filter((n) => !esDelCompositor(o.c, [n], []));
    const orden = { persona: 0, conjunto: 1, coro: 2 };
    return lista.map((n) => ({ nombre: n, tipo: tipoInterprete(n) })).sort((x, y) => orden[x.tipo] - orden[y.tipo]);
  }
  const conocidos = (nombres) => nombres.filter((n) => plano(n).split(/[^a-z]+/).some((w) => w.length > 3 && N.INTERPRETES.has(w))).length;
  // «Symphony No. 7…: II. Allegretto» → { obra, movimiento }
  function partirTitulo(nombre) {
    const m = nombre.match(/^(.*?\S):\s+((?:[IVXL]+[.:)]|No\.? ?\d+|Act|Acto|Aria\b|Var|Pt|Part).*)$/) || nombre.match(/^(.{12,}):\s+([^:]+)$/);
    return m ? { obra: m[1], movimiento: m[2] } : { obra: "", movimiento: nombre };
  }

  const motor = { analizar, fichas, crear, buscar, esenciales, corresponde, esDelCompositor, pistasDeObra, consultas, consultasColeccion, puedeContener, interpretes, conocidos, partirTitulo, plano, enEspanol };
  if (typeof module !== "undefined") module.exports = motor; else root.MOTOR = motor;
})(this);
