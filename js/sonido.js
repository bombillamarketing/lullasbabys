/* Sonidos hechos en el navegador, sin archivos de audio. */
(function () {
  "use strict";
  let ctx = null;
  function audio() {
    if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { /* sin audio */ } }
    return ctx;
  }
  /* Nota de cajita musical: un tono puro, su brillo agudo y una caída larga */
  function nota(f, t, fuerza) {
    [[f, fuerza, 0.55], [f * 3, fuerza * 0.18, 0.18]].forEach(([hz, v, d]) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = hz;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(v, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + d + 0.02);
    });
  }
  /* Ruido filtrado: el roce de la tela y el «ras» de los adhesivos */
  function ras(t, d, hz, v) {
    const n = Math.ceil(ctx.sampleRate * d), b = ctx.createBuffer(1, n, ctx.sampleRate), x = b.getChannelData(0);
    for (let i = 0; i < n; i++) x[i] = (Math.random() * 2 - 1) * Math.sin((Math.PI * i) / n);
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = b; f.type = "bandpass"; f.frequency.value = hz; f.Q.value = 0.8; g.gain.value = v;
    s.connect(f).connect(g).connect(ctx.destination); s.start(t);
  }
  window.SONIDO = {
    libre: () => !!audio() && ctx.state === "running",
    permitir: () => (audio() ? ctx.resume() : Promise.reject()),
    // Sincronizado con la animación de la entrada
    panal(directo) {
      const t = ctx.currentTime + 0.02;
      if (!directo) ras(t + 0.2, 0.45, 900, 0.12);
      const a = directo ? 0 : 0.85;
      ras(t + a, 0.13, 3200, 0.3); ras(t + a + 0.25, 0.13, 3600, 0.3);
      nota(1318.5, t + a + 0.5, 0.09); nota(1760, t + a + 0.6, 0.09);
    },
    // Firma sonora de Lullas Babys: cinco notas, menos de un segundo
    agregar() {
      if (!audio()) return;
      ctx.resume().then(() => {
        const t = ctx.currentTime + 0.02;
        [[1046.5, 0], [1318.5, 0.11], [1174.7, 0.22], [1568, 0.33], [2093, 0.5]].forEach(([f, s]) => nota(f, t + s, 0.13));
      }).catch(() => {});
    },
  };
})();
