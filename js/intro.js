/* Entrada del pañal: 2 segundos, una vez por visita.
   window.INTRO se cumple cuando termina; app.js la espera antes de abrir un producto. */
(function () {
  "use strict";
  const el = document.getElementById("intro"), S = window.SONIDO;
  let vista = false;
  try { vista = !!sessionStorage.getItem("lb-intro"); sessionStorage.setItem("lb-intro", "1"); } catch (e) { /* navegación privada */ }
  if (vista || matchMedia("(prefers-reduced-motion:reduce)").matches) {
    el.remove(); window.INTRO = Promise.resolve(); return;
  }
  document.documentElement.classList.add("quieto");
  /* Casi todos los navegadores bloquean el sonido hasta que la persona toca la pantalla:
     si no se puede, la animación sigue en silencio. Si la tocan, suena en ese momento. */
  let sono = false;
  if (S.libre()) { sono = true; S.panal(); }
  el.addEventListener("click", () => { if (!sono) { sono = true; S.permitir().then(() => S.panal(true)).catch(() => {}); } });

  window.INTRO = new Promise((fin) => setTimeout(() => {
    el.remove(); document.documentElement.classList.remove("quieto"); fin();
  }, 2000));
})();
