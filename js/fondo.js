/* Fondo con motivos de bebé. Flotan solos y, al hacer scroll, suben a distinta
   velocidad y giran. Es decorativo: no recibe toques ni lo leen los lectores de pantalla. */
(function () {
  "use strict";
  const A = "#3DB0FA", C = "#F2797A", M = "#F9B768";
  const D = {
    chupon: (c) => `<circle cx="32" cy="46" r="11" fill="none" stroke="${c}" stroke-width="5"/><path d="M8 26c0-10 11-13 24-9 13-4 24-1 24 9s-11 13-24 9C19 39 8 36 8 26z" fill="${c}"/><circle cx="32" cy="26" r="6" fill="#fff"/>`,
    tetero: (c) => `<path d="M28 4h8c0 5 4 6 4 11H24c0-5 4-6 4-11z" fill="${c}"/><rect x="19" y="16" width="26" height="7" rx="3" fill="${c}"/><rect x="21" y="25" width="22" height="35" rx="8" fill="none" stroke="${c}" stroke-width="4"/><path d="M23 42h18v10a6 6 0 0 1-6 6h-6a6 6 0 0 1-6-6z" fill="${c}"/>`,
    oso: (c) => `<circle cx="15" cy="17" r="9" fill="${c}"/><circle cx="49" cy="17" r="9" fill="${c}"/><circle cx="32" cy="34" r="23" fill="${c}"/><ellipse cx="32" cy="42" rx="10" ry="8" fill="#fff"/><g fill="#2B3A55"><circle cx="23" cy="31" r="2.6"/><circle cx="41" cy="31" r="2.6"/><ellipse cx="32" cy="39" rx="3.4" ry="2.4"/></g>`,
    media: (c) => `<path d="M20 6h20v27l12 9c7 6 2 16-7 15L27 53c-5-2-7-5-7-10z" fill="${c}"/><path d="M20 14h20" stroke="#fff" stroke-width="4"/>`,
    babero: (c) => `<path d="M20 8c-12 8-12 26-9 34 4 10 12 15 21 15s17-5 21-15c3-8 3-26-9-34 2 11-3 18-12 18S18 19 20 8z" fill="${c}"/><path d="M32 49l-7-7c-3-5 4-8 7-4 3-4 10-1 7 4z" fill="#fff"/>`,
    nube: (c) => `<path d="M17 48a12 12 0 0 1-1-24 16 16 0 0 1 30-3 14 14 0 0 1 2 27z" fill="${c}"/>`,
    estrella: (c) => `<path d="M32 7l8 16 17 3-12 12 3 18-16-9-16 9 3-18L7 26l17-3z" fill="${c}" stroke="${c}" stroke-width="5" stroke-linejoin="round"/>`,
  };
  // [motivo, color, x %, y %, tamaño px, velocidad, giro por px]
  const P = [
    ["chupon", C, 4, 8, 84, .22, .05], ["nube", A, 80, 4, 110, .1, 0], ["oso", M, 88, 34, 88, .28, -.03],
    ["estrella", M, 46, 20, 52, .16, .09], ["tetero", A, 14, 44, 82, .32, -.05], ["babero", C, 68, 56, 84, .2, .04],
    ["media", A, 38, 70, 74, .26, -.06], ["nube", C, 2, 78, 104, .12, 0], ["chupon", A, 90, 82, 80, .3, .06],
    ["estrella", C, 60, 92, 48, .18, -.09], ["oso", A, 26, 98, 76, .24, .04], ["tetero", M, 52, 44, 70, .36, .05],
  ];
  const capa = document.createElement("div");
  capa.id = "fondo"; capa.setAttribute("aria-hidden", "true");
  capa.innerHTML = P.map(([d, c, x, , t], i) =>
    `<i style="left:${x}%;width:${t}px;height:${t}px"><svg viewBox="0 0 64 64" style="animation-delay:-${i * 1.3}s">${D[d](c)}</svg></i>`).join("");
  document.body.prepend(capa);
  const piezas = [...capa.children];
  const quieto = matchMedia("(prefers-reduced-motion:reduce)");
  let alto = innerHeight, pedido = 0;
  function mover() {
    pedido = 0;
    const y = quieto.matches ? 0 : scrollY, vuelta = alto + 240;
    piezas.forEach((e, i) => {
      const [, , , py, , v, g] = P[i];
      // Al salir por arriba, el motivo vuelve a entrar por abajo.
      const pos = ((((py / 100) * vuelta - y * v) % vuelta) + vuelta) % vuelta - 120;
      e.style.transform = `translate3d(0,${pos.toFixed(1)}px,0) rotate(${(y * g).toFixed(1)}deg)`;
    });
  }
  const pedir = () => { if (!pedido) pedido = requestAnimationFrame(mover); };
  addEventListener("scroll", pedir, { passive: true });
  addEventListener("resize", () => {
    // En móvil la barra del navegador cambia el alto al desplazarse: se ignora para evitar saltos.
    if (Math.abs(innerHeight - alto) > 120) alto = innerHeight;
    pedir();
  });
  mover();
})();
