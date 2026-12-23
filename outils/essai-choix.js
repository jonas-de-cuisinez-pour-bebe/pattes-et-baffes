// À coller dans la console du jeu (ou à charger) : manettes simulées et essais de l'écran de choix.
window.requestAnimationFrame = (cb) => setTimeout(() => cb(performance.now()), 16);
window.PADS = [];
navigator.getGamepads = () => window.PADS;
window.T = {
  pad: (index) => ({ index, id: 'Test Vendor: 045e Product: 02fd', connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }),
  att: (ms) => new Promise((r) => setTimeout(r, ms)),
  async bouton(k, b) { PADS[k].buttons[b].pressed = true; await T.att(60); PADS[k].buttons[b].pressed = false; await T.att(60); },
  main(p) { const m = document.querySelector('.m' + p); if (m.hidden) return null; const r = m.getBoundingClientRect(); return { x: r.left, y: r.top }; },
  // Pousse le stick de la manette k jusqu'à ce que la main p arrive sur l'élément
  async va(k, p, sel) {
    const el = typeof sel === 'string' ? document.querySelector(sel) : sel;
    for (let n = 0; n < 400; n++) {
      const r = el.getBoundingClientRect(); const m = T.main(p);
      const dx = r.left + r.width / 2 - m.x, dy = r.top + r.height / 2 - m.y, d = Math.hypot(dx, dy);
      if (d < 9) break;
      const f = Math.max(0.3, Math.min(1, d / 120));
      PADS[k].axes = [dx / d * f, dy / d * f, 0, 0];
      await T.att(16);
    }
    PADS[k].axes = [0, 0, 0, 0]; await T.att(150);
  },
  etat: () => [0, 1, 2, 3].map((i) => { const s = document.querySelector('#side' + i); return s.classList.contains('vide') ? '-' : s.querySelector('.badge').textContent + ' ' + s.querySelector('.who b').textContent + (s.querySelector('.nivo .on') ? ' n' + s.querySelector('.nivo .on').textContent : ''); }).join(' | ') + ' # ' + document.querySelector('#gotext').textContent,
  ecran: () => ['title', 'select', 'niveaux', 'fight', 'creer'].filter((i) => document.getElementById(i) && !document.getElementById(i).hidden && i !== 'fight').join(),
};
