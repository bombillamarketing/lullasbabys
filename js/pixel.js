/* Píxel de Meta. Se enciende solo si hay ID en config.js.
   Prueba sin píxel: abre la página con ?prueba=pixel y mira la consola del navegador. */
(function () {
  "use strict";
  const C = window.CONFIG;
  const id = String(C.pixel || "").replace(/\D/g, "");
  const params = new URLSearchParams(location.search);
  const prueba = params.get("prueba") === "pixel";

  if (id) {
    /* Código base oficial de Meta */
    !function (f, b, e, v, n, t, s) {
      if (f.fbq) return; n = f.fbq = function () {
        n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments);
      };
      if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = "2.0"; n.queue = [];
      t = b.createElement(e); t.async = !0; t.src = v;
      s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s);
    }(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");
    window.fbq("init", id);
  }

  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);

  /* Envía un evento estándar. Cada uno lleva un eventID propio, para poder
     deduplicarlo si algún día se añade la API de conversiones. */
  function evento(nombre, datos) {
    const eventID = uid();
    if (id && window.fbq) window.fbq("track", nombre, datos || {}, { eventID });
    if (prueba) {
      (window.EVENTOS = window.EVENTOS || []).push({ nombre, datos: datos || {} });
      console.info("[píxel]", nombre, datos || {});
    }
  }

  /* Convierte líneas {producto, cantidad} en los parámetros que espera Meta. */
  function contenido(lineas) {
    const conPrecio = lineas.every((l) => l.p.precio != null);
    const d = {
      content_type: "product",
      content_ids: [...new Set(lineas.map((l) => l.p.id))],
      contents: lineas.map((l) => {
        const c = { id: l.p.id, quantity: l.n };
        if (l.p.precio != null) c.item_price = l.p.precio;
        return c;
      }),
      num_items: lineas.reduce((a, l) => a + l.n, 0),
    };
    if (lineas.length === 1) {
      d.content_name = lineas[0].p.nombre;
      d.content_category = lineas[0].p.categoria;
    }
    // Sin precio no se envía «value»: un 0 falso ensucia la optimización.
    if (conPrecio) {
      d.value = +lineas.reduce((a, l) => a + l.p.precio * l.n, 0).toFixed(2);
      d.currency = C.moneda;
    }
    return d;
  }

  /* Recuerda de qué anuncio llegó la visita, para anotarlo en el pedido. */
  const utm = ["utm_source", "utm_campaign", "utm_content"].map((k) => params.get(k)).filter(Boolean)
    .map((v) => v.replace(/[^\p{L}\p{N} _.\-]/gu, "").slice(0, 40)).filter(Boolean);
  let origen = "";
  try {
    if (utm.length) sessionStorage.setItem("lb-origen", utm.join(" / "));
    origen = sessionStorage.getItem("lb-origen") || "";
  } catch (e) { origen = utm.join(" / "); }

  window.PIXEL = { evento, contenido, origen, activo: !!id };
  evento("PageView");
})();
