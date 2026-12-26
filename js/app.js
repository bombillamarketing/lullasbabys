(function () {
  "use strict";
  const C = window.CONFIG, PX = window.PIXEL;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
  const llano = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  const WA = '<svg class="ico" width="22" height="22" aria-hidden="true"><use href="#i-wa"/></svg>';
  const dinero = (n) => C.simbolo + (Number.isInteger(n) ? n : n.toFixed(2));

  /* ---------- Datos: Google Sheets con respaldo local ---------- */
  function leerCSV(t) {
    const filas = []; let f = [], c = "", q = false;
    t = t.replace(/^\uFEFF/, "");
    for (let i = 0; i < t.length; i++) {
      const x = t[i];
      if (q) { if (x === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += x; }
      else if (x === '"') q = true;
      else if (x === ",") { f.push(c); c = ""; }
      else if (x === "\n") { f.push(c); filas.push(f); f = []; c = ""; }
      else if (x !== "\r") c += x;
    }
    if (c || f.length) { f.push(c); filas.push(f); }
    return filas;
  }

  function precio(v) {
    let s = String(v || "").replace(/[^\d.,]/g, "");
    if (!s) return null;
    // Acepta 14, 14.50, 14,50 y 1.200,00
    if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, "").replace(",", ".");
    else s = s.replace(/,/g, "");
    const n = parseFloat(s);
    return n > 0 ? n : null;
  }

  /* Admite un archivo de la carpeta fotos/ o un enlace de Drive. Otras webs no: podrían cambiar la imagen. */
  const SITIOS_FOTO = /^https:\/\/(drive\.google\.com|[\w-]+\.googleusercontent\.com)\//i;
  function foto(v) {
    v = String(v || "").trim();
    if (!v) return "";
    const g = v.match(/drive\.google\.com\/.*?(?:\/d\/|[?&]id=)([\w-]{20,})/);
    if (g) return "https://drive.google.com/thumbnail?id=" + g[1] + "&sz=w1000";
    if (SITIOS_FOTO.test(v)) return v;
    if (/^[\w\-. ]+\.(webp|jpe?g|png)$/i.test(v)) return "fotos/" + encodeURIComponent(v);
    return "";
  }

  function productos(csv) {
    const filas = leerCSV(csv);
    if (filas.length < 2) return [];
    const cab = filas[0].map((x) => llano(x).replace(/\s+/g, "_"));
    if (!cab.includes("id") || !cab.includes("nombre")) return [];
    const vistos = new Set();
    return filas.slice(1).map((f) => {
      const o = {}; cab.forEach((k, i) => (o[k] = (f[i] || "").trim().slice(0, 600)));
      const p = {
        id: o.id, nombre: o.nombre, categoria: o.categoria || "Otros", genero: o.genero || "",
        tallas: (o.tallas || "").split(/[,;]/).map((x) => x.trim()).filter(Boolean),
        precio: precio(o.precio), antes: precio(o.precio_antes),
        disponible: !/^(no|agotado|0|false)$/.test(llano(o.disponible)),
        visible: !/^(no|false)$/.test(llano(o.mostrar)),
        destacado: /^(si|x|1|true)$/.test(llano(o.destacado)),
        descripcion: o.descripcion || "", marca: o.marca || "",
        fotos: [o.foto, o.foto2, o.foto3].map(foto).filter(Boolean),
      };
      p.busca = llano([p.nombre, p.categoria, p.genero, p.marca, p.descripcion, p.id].join(" "));
      p.edades = edades(p);
      return p;
    }).filter((p) => p.id && p.nombre && p.visible && !vistos.has(p.id) && vistos.add(p.id));
  }

  const EDADES = [["0 a 6 meses", 0, 6], ["6 a 12 meses", 6, 12], ["12 a 24 meses", 12, 24], ["2 a 5 años", 24, 71], ["6 años o más", 72, 999]];
  function edades(p) {
    if (llano(p.categoria) !== "ropa") return [];
    const r = new Set();
    p.tallas.forEach((t) => {
      const s = t.toUpperCase(); let a, b, m;
      if (/^(NB|RN)/.test(s)) { a = 0; b = 1; }
      else if ((m = s.match(/(\d+)\s*[-A]\s*(\d+)\s*M/))) { a = +m[1]; b = +m[2]; }
      else if ((m = s.match(/(\d+)\s*M/))) { b = +m[1]; a = Math.max(0, b - 1); }
      else if ((m = s.match(/(\d+)\s*(T|AÑOS?)?$/))) { a = +m[1] * 12; b = a + 1; }
      else return;
      EDADES.forEach((e, i) => { if (a < e[2] && b > e[1]) r.add(i); });
    });
    return [...r];
  }

  function urlHoja() {
    const u = String(C.hoja || "").trim();
    if (!u) return "";
    if (/^https:\/\/docs\.google\.com\/spreadsheets\/d\/e\/[\w-]+\/pub\?[\w=&]*output=csv/.test(u)) return u;
    const m = u.match(/\/spreadsheets\/d\/([\w-]{20,})/);
    if (!m || m[1] === "e") return "";
    const g = u.match(/[#?&]gid=(\d+)/);
    return "https://docs.google.com/spreadsheets/d/" + m[1] + "/export?format=csv" + (g ? "&gid=" + g[1] : "");
  }

  let LISTA = [];
  const respaldo = () => productos(window.PRODUCTOS_RESPALDO || "");

  async function cargar() {
    const u = urlHoja();
    if (!u) return usar(respaldo());
    const pedido = fetch(u, { redirect: "follow" }).then((r) => {
      if (!r.ok || !/csv/.test(r.headers.get("content-type") || "")) throw new Error("La hoja no es pública (" + r.status + ")");
      return r.text();
    }).then((t) => { const l = productos(t); if (!l.length) throw new Error("La hoja no tiene productos"); return l; });
    let listo = false;
    // Si Google tarda, el cliente ve el respaldo y la hoja entra en cuanto llegue.
    const reloj = setTimeout(() => { if (!listo) usar(respaldo()); }, 2500);
    try { const l = await pedido; listo = true; clearTimeout(reloj); usar(l); }
    catch (e) { listo = true; clearTimeout(reloj); console.warn("Google Sheets:", e.message); if (!LISTA.length) usar(respaldo()); }
  }

  /* ---------- Filtros y cuadrícula ---------- */
  const PAG = 24;
  const F = { cat: "", gen: "", edad: "", q: "", orden: "", ver: PAG };
  const NOMBRE_CAT = ["Ropa", "Calzado", "Accesorios", "Alimentación", "Chupones", "Mantas"];

  function filtrados() {
    const q = llano(F.q).split(/\s+/).filter(Boolean);
    const l = LISTA.filter((p) =>
      (!F.cat || llano(p.categoria) === F.cat) &&
      (!F.gen || llano(p.genero) === F.gen || llano(p.genero) === "unisex") &&
      (F.edad === "" || p.edades.includes(+F.edad)) &&
      q.every((w) => p.busca.includes(w.replace(/s$/, ""))));
    const peso = (p) => (p.disponible ? 0 : 4) + (p.destacado ? 0 : 2) + (p.precio != null ? 0 : 1);
    const cmp = {
      menor: (a, b) => (a.precio ?? 1e9) - (b.precio ?? 1e9),
      mayor: (a, b) => (b.precio ?? -1) - (a.precio ?? -1),
    }[F.orden];
    return l.map((p, i) => [p, i]).sort((a, b) =>
      cmp ? (b[0].disponible - a[0].disponible) || cmp(a[0], b[0]) || a[1] - b[1] : peso(a[0]) - peso(b[0]) || a[1] - b[1]).map((x) => x[0]);
  }

  const textoPrecio = (p) => p.precio == null ? '<span class="consulta">Consultar precio</span>'
    : `<span class="precio">${dinero(p.precio)}</span>` + (p.antes > p.precio ? ` <s>${dinero(p.antes)}</s>` : "");
  const textoTallas = (p) => !p.tallas.length ? "" : (p.tallas.length === 1 ? "Talla " : "Tallas ") + p.tallas.join(" · ");

  function tarjeta(p, i) {
    return `<li class="tarjeta${p.disponible ? "" : " agotada"}">
      <a href="?p=${encodeURIComponent(p.id)}" data-ver="${esc(p.id)}">
        <span class="foto">${p.fotos[0] ? `<img src="${esc(p.fotos[0])}" alt="" width="600" height="600" ${i < 4 ? "" : 'loading="lazy"'} decoding="async">` : ""}
        ${p.disponible ? (p.antes > p.precio && p.precio != null ? '<b class="sello">Oferta</b>' : "") : '<b class="sello gris">Agotado</b>'}</span>
        <h3>${esc(p.nombre)}</h3>
        <span class="tallas">${esc(textoTallas(p))}</span>
        <span class="fila-precio">${textoPrecio(p)}</span>
      </a>
      ${p.disponible ? `<button class="boton suave" data-rapido="${esc(p.id)}" aria-label="${p.tallas.length > 1 ? "Elegir talla de" : "Agregar a la pañalera"} ${esc(p.nombre)}">${p.tallas.length > 1 ? "Elegir talla" : "Agregar"}</button>` : ""}
    </li>`;
  }

  function pintar() {
    const l = filtrados();
    $("#rejilla").innerHTML = l.slice(0, F.ver).map(tarjeta).join("");
    $("#cuenta").textContent = l.length === 1 ? "1 producto" : l.length + " productos";
    $("#mas").hidden = l.length <= F.ver;
    $("#vacio").hidden = l.length > 0;
    $$("#cats button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.cat === F.cat));
    $$("#gens button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.gen === F.gen));
    $("#limpiar").hidden = !(F.cat || F.gen || F.edad !== "" || F.q);
  }

  function usar(l) {
    LISTA = l;
    const cats = [...new Set(l.map((p) => p.categoria))].sort((a, b) => (NOMBRE_CAT.indexOf(a) + 99) % 99 - (NOMBRE_CAT.indexOf(b) + 99) % 99);
    $("#cats").innerHTML = '<button data-cat="">Todo</button>' + cats.map((c) => `<button data-cat="${esc(llano(c))}">${esc(c)}</button>`).join("");
    // Mosaico de la pestaña Categorías, con la foto de un producto de cada una
    const loza = (attr, nombre, lista) => { const p = lista.find((x) => x.destacado && x.disponible) || lista.find((x) => x.disponible) || lista[0];
      return `<button ${attr}><img src="${esc(p.fotos[0] || "")}" alt="" width="120" height="120" loading="lazy"><b>${esc(nombre)}</b><small>${lista.length === 1 ? "1 producto" : lista.length + " productos"}</small></button>`; };
    const por = (g) => l.filter((p) => llano(p.categoria) === "ropa" && [g, "unisex"].includes(llano(p.genero)));
    $("#mosaico").innerHTML = [["nina", "Ropa de niña"], ["nino", "Ropa de niño"]].filter(([g]) => por(g).length).map(([g, n]) => loza(`data-ir-a="ropa" data-ir-gen="${g}"`, n, por(g))).join("") +
      cats.filter((c) => llano(c) !== "ropa").map((c) => loza(`data-ir-a="${esc(llano(c))}"`, c, l.filter((p) => p.categoria === c))).join("") +
      (l.length ? loza('data-ir-a=""', "Ver todo", l) : "");
    const hay = new Set(l.flatMap((p) => p.edades));
    $("#edad").innerHTML = '<option value="">Edad: todas</option>' + EDADES.map((e, i) => hay.has(i) ? `<option value="${i}">${e[0]}</option>` : "").join("");
    $("#edad").value = F.edad;
    // Quita de la bolsa lo que ya no exista, esté agotado o haya cambiado de talla.
    bolsa = bolsa.filter((x) => { const p = de(x.id); return p && p.disponible && (p.tallas.length ? p.tallas.includes(x.t) : !x.t); });
    guardar(); pintar();
    if (!usar.ya) { usar.ya = true; (window.INTRO || Promise.resolve()).then(abrirDesdeURL); }
  }
  const de = (id) => LISTA.find((p) => p.id === id);

  /* ---------- Ventanas ---------- */
  function abrir(d) { if (!d.open) { d.showModal(); document.documentElement.classList.add("quieto"); } }
  $$("dialog").forEach((d) => {
    d.addEventListener("close", () => { if (!$("dialog[open]")) document.documentElement.classList.remove("quieto"); });
    d.addEventListener("click", (e) => { if (e.target === d || e.target.closest("[data-cerrar]")) d.close(); });
  });

  /* ---------- Ficha ---------- */
  let actual = null, talla = "";
  const ficha = $("#ficha");
  function verProducto(id, desdeURL) {
    const p = de(id); if (!p) return;
    actual = p; talla = p.tallas.length === 1 ? p.tallas[0] : "";
    $("#ficha-cuerpo").innerHTML = `
      <div class="galeria">
        <img id="grande" src="${esc(p.fotos[0] || "")}" alt="${esc(p.nombre)}" width="900" height="900">
        ${p.fotos.length > 1 ? `<div class="minis">${p.fotos.map((f, i) => `<button data-foto="${esc(f)}" aria-label="Foto ${i + 1}" aria-pressed="${!i}"><img src="${esc(f)}" alt="" width="80" height="80"></button>`).join("")}</div>` : ""}
      </div>
      <div class="datos">
        <h2>${esc(p.nombre)}</h2>
        <p class="fila-precio">${textoPrecio(p)}</p>
        ${p.descripcion ? `<p>${esc(p.descripcion)}</p>` : ""}
        ${p.tallas.length ? `<fieldset id="tallas"><legend>${p.tallas.length > 1 ? "Elige la talla" : "Talla disponible"}</legend>
          ${p.tallas.map((t) => `<label><input type="radio" name="talla" value="${esc(t)}" ${t === talla ? "checked" : ""}><span>${esc(t)}</span></label>`).join("")}
          <p class="error" role="alert" hidden>Elige una talla para continuar.</p></fieldset>` : ""}
        ${p.disponible ? `<div class="acciones"><button class="boton wa" data-comprar>${WA}Comprar por WhatsApp</button>
        <button class="boton suave" data-agregar>Agregar a la pañalera</button></div>
        <p class="nota">No pagas aquí. Coordinamos el pago y el envío contigo por WhatsApp.</p>`
        : `<p class="nota"><b>Agotado por ahora.</b> Escríbenos y te contamos si vuelve.</p><button class="boton wa" data-preguntar>${WA}Preguntar por WhatsApp</button>`}
        <p class="ref">Ref. ${esc(p.id)}${p.marca ? " · " + esc(p.marca) : ""}</p>
      </div>`;
    abrir(ficha); ficha.scrollTop = 0;
    if (!desdeURL) history.pushState({ p: id }, "", conParam("p", id));
    PX.evento("ViewContent", PX.contenido([{ p, n: 1 }]));
  }
  // Cambia un parámetro y conserva los demás (fbclid, utm…)
  function conParam(k, v) { const u = new URL(location.href); v ? u.searchParams.set(k, v) : u.searchParams.delete(k); return u.href; }
  ficha.addEventListener("close", () => { if (new URLSearchParams(location.search).has("p")) history.replaceState({}, "", conParam("p", "")); });
  window.addEventListener("popstate", () => { const id = new URLSearchParams(location.search).get("p"); id ? verProducto(id, true) : ficha.open && ficha.close(); });

  function abrirDesdeURL() {
    const q = new URLSearchParams(location.search);
    const c = llano(q.get("cat")), g = llano(q.get("genero"));
    if (c && LISTA.some((p) => llano(p.categoria) === c)) F.cat = c;
    if (["nina", "nino", "unisex"].includes(g)) F.gen = g;
    if (F.cat || F.gen) { pintar(); $("#catalogo").scrollIntoView({ behavior: "instant" }); }
    if (q.get("p")) verProducto(q.get("p"), true);
  }

  function conTalla() {
    if (!actual.tallas.length || talla) return true;
    const e = $("#tallas .error"); e.hidden = false; $("#tallas").scrollIntoView({ block: "center" }); $("#tallas input").focus();
    return false;
  }
  ficha.addEventListener("change", (e) => { if (e.target.name === "talla") { talla = e.target.value; $("#tallas .error").hidden = true; } });
  ficha.addEventListener("click", (e) => {
    const m = e.target.closest("[data-foto]");
    if (m) { $("#grande").src = m.dataset.foto; $$("[data-foto]", ficha).forEach((b) => b.setAttribute("aria-pressed", b === m)); }
    if (e.target.closest("[data-agregar]") && conTalla()) { agregar(actual, talla); ficha.close(); }
    if (e.target.closest("[data-comprar]") && conTalla()) pedir([{ p: actual, t: talla, n: 1 }]);
    if (e.target.closest("[data-preguntar]")) contactar(`¡Hola, Lullas Babys! ¿Volverá a estar disponible ${actual.nombre} (Ref. ${actual.id})?`);
  });

  /* ---------- Bolsa ---------- */
  let bolsa = [];
  try { bolsa = (JSON.parse(localStorage.getItem("lb-bolsa")) || []).filter((x) => x && x.id && x.n > 0); } catch (e) { bolsa = []; }
  const lineas = () => bolsa.map((x) => ({ p: de(x.id), t: x.t, n: x.n })).filter((x) => x.p);
  function guardar() {
    try { localStorage.setItem("lb-bolsa", JSON.stringify(bolsa)); } catch (e) { /* navegación privada */ }
    const n = bolsa.reduce((a, x) => a + x.n, 0);
    ["#n-bolsa", "#n-carrito", "#n-tab"].forEach((s) => ($(s).textContent = n));
    $("#n-bolsa").hidden = $("#n-tab").hidden = $("#carrito").hidden = !n;
    ["#abrir-bolsa", "#carrito", "#tab-panalera"].forEach((s) => $(s).setAttribute("aria-label", "Ver pañalera, " + (n === 1 ? "1 artículo" : n + " artículos")));
    pintarBolsa();
  }
  function agregar(p, t) {
    const x = bolsa.find((b) => b.id === p.id && b.t === t);
    x ? x.n++ : bolsa.push({ id: p.id, t, n: 1 });
    guardar();
    const k = $("#carrito"); k.classList.remove("salta"); void k.offsetWidth; k.classList.add("salta");
    window.SONIDO.agregar();
    PX.evento("AddToCart", PX.contenido([{ p, n: 1 }]));
    const a = $("#aviso"); a.hidden = false; $("span", a).textContent = p.nombre + (t ? ", talla " + t : "") + ": en tu pañalera";
    clearTimeout(agregar.r); agregar.r = setTimeout(() => (a.hidden = true), 4000);
  }
  function total(l) {
    const s = l.reduce((a, x) => a + (x.p.precio || 0) * x.n, 0), falta = l.some((x) => x.p.precio == null);
    return falta ? (s ? dinero(s) + " + precio por confirmar" : "Por confirmar") : dinero(s);
  }
  function pintarBolsa() {
    const l = lineas();
    $("#lineas").innerHTML = l.map((x, i) => `<li>
      <img src="${esc(x.p.fotos[0] || "")}" alt="" width="72" height="72">
      <div><b>${esc(x.p.nombre)}</b><small>${x.t ? "Talla " + esc(x.t) + " · " : ""}${x.p.precio == null ? "Consultar precio" : dinero(x.p.precio)}</small>
      <span class="cant"><button data-menos="${i}" aria-label="Quitar uno">−</button><output>${x.n}</output><button data-mas="${i}" aria-label="Agregar uno">+</button></span></div></li>`).join("");
    $("#bolsa-vacia").hidden = l.length > 0; $("#bolsa-pie").hidden = !l.length;
    $("#total").textContent = total(l);
  }
  $("#lineas").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    const l = lineas()[b.dataset.mas ?? b.dataset.menos], x = bolsa.find((y) => y.id === l.p.id && y.t === l.t);
    x.n += b.dataset.mas != null ? 1 : -1;
    if (x.n < 1) bolsa.splice(bolsa.indexOf(x), 1);
    guardar();
  });
  $("#pedir").addEventListener("click", () => pedir(lineas()));

  /* ---------- WhatsApp ---------- */
  function pedir(l) {
    if (!l.length) return;
    const ref = "LB-" + Date.now().toString(36).slice(-5).toUpperCase();
    const m = ["¡Hola, Lullas Babys! Quiero hacer este pedido:", ""];
    l.forEach((x) => m.push(`• ${x.n} × ${x.p.nombre}${x.t ? ` · Talla ${x.t}` : ""} · ${x.p.precio == null ? "precio por confirmar" : dinero(x.p.precio * x.n)} (Ref. ${x.p.id})`));
    m.push("", `Total: ${total(l)}`, "", "Mi ciudad para el envío: ", "", `Pedido web ${ref}` + (PX.origen ? ` · ${PX.origen}` : ""));
    PX.evento("InitiateCheckout", PX.contenido(l));
    irWhatsApp(m.join("\n"));
  }
  function contactar(t) { PX.evento("Contact"); irWhatsApp(t); }
  function irWhatsApp(t) {
    const u = "https://wa.me/" + String(C.whatsapp).replace(/\D/g, "") + "?text=" + encodeURIComponent(t);
    // En computador abre otra pestaña. En el teléfono (y dentro de Instagram o Facebook,
    // que bloquean pestañas nuevas) navega aquí, tras dar tiempo al píxel de enviar el evento.
    if (matchMedia("(hover:hover) and (pointer:fine)").matches && window.open(u, "_blank", "noopener") !== undefined) return;
    setTimeout(() => { location.href = u; }, PX.activo ? 350 : 0);
  }

  /* ---------- Controles ---------- */
  document.addEventListener("click", (e) => {
    const v = e.target.closest("[data-ver]");
    if (v && !e.ctrlKey && !e.metaKey && !e.shiftKey) { e.preventDefault(); return verProducto(v.dataset.ver); }
    const r = e.target.closest("[data-rapido]");
    if (r) { const p = de(r.dataset.rapido); return p.tallas.length > 1 ? verProducto(p.id) : agregar(p, p.tallas[0] || ""); }
    if (e.target.closest("[data-contacto]")) { e.preventDefault(); return contactar("¡Hola, Lullas Babys! Vi el catálogo y tengo una pregunta:"); }
    if (e.target.closest("[data-bolsa]")) { $("#aviso").hidden = true; return abrir($("#bolsa")); }
    const c = e.target.closest("[data-cat]"), g = e.target.closest("[data-gen]");
    if (c) { F.cat = c.dataset.cat; F.ver = PAG; if (F.cat && F.cat !== "ropa") { F.edad = ""; $("#edad").value = ""; } pintar(); }
    if (g) { F.gen = F.gen === g.dataset.gen ? "" : g.dataset.gen; F.ver = PAG; pintar(); }
    // Barra inferior del modo app
    if (e.target.closest("[data-inicio]")) { limpiar(); scrollTo({ top: 0 }); }
    if (e.target.closest("[data-categorias]")) abrir($("#categorias"));
    if (e.target.closest("[data-buscar]")) { $("#catalogo").scrollIntoView({ behavior: "instant" }); $("#q").focus({ preventScroll: true }); }
    const z = e.target.closest("[data-ir-a]");
    if (z) {
      Object.assign(F, { cat: z.dataset.irA, gen: z.dataset.irGen || "", edad: "", q: "", ver: PAG });
      $("#q").value = ""; $("#edad").value = ""; pintar(); $("#categorias").close(); $("#catalogo").scrollIntoView({ behavior: "instant" });
    }
    const ir = e.target.closest("[data-ir]");
    if (ir) $("#catalogo").scrollIntoView();
  });
  $("#edad").addEventListener("change", (e) => { F.edad = e.target.value; F.ver = PAG; if (F.edad !== "" && F.cat && F.cat !== "ropa") F.cat = ""; pintar(); });
  $("#orden").addEventListener("change", (e) => { F.orden = e.target.value; pintar(); });
  $("#mas").addEventListener("click", () => { F.ver += PAG; pintar(); });
  const limpiar = () => { Object.assign(F, { cat: "", gen: "", edad: "", q: "", ver: PAG }); $("#q").value = ""; $("#edad").value = ""; pintar(); };
  $("#limpiar").addEventListener("click", limpiar); $("#vacio button").addEventListener("click", limpiar);
  let rq;
  $("#q").addEventListener("input", (e) => {
    F.q = e.target.value; F.ver = PAG; pintar(); clearTimeout(rq);
    rq = setTimeout(() => { if (F.q.trim().length > 2) PX.evento("Search", { search_string: F.q.trim() }); }, 1200);
  });
  // Una foto que no carga no debe dejar un icono roto.
  document.addEventListener("error", (e) => { if (e.target.tagName === "IMG") e.target.style.visibility = "hidden"; }, true);
  $$("[data-instagram]").forEach((a) => (a.href = C.instagram));

  cargar();
})();
