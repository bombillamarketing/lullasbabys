/* Evita que otra web muestre el catálogo dentro de la suya para engañar al cliente.
   GitHub Pages no permite la cabecera frame-ancestors, así que se comprueba aquí. */
(function () {
  "use strict";
  if (window.self === window.top) return;
  document.documentElement.style.display = "none";
  try { window.top.location = window.self.location.href; } catch (e) { /* el navegador lo impide: queda oculta */ }
})();
