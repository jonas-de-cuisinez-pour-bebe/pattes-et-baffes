// Outil de développement, à charger depuis la console de spectateur.html : fige le spectateur et avance à la main.
//   const go = (await import('/outils/essai-boss.js')).prepare(); go(60, { a: 1, pa: 1 })
import { NOINPUT } from '../js/sim.js';

const VUS = ['tir', 'renvoi', 'casse', 'rage', 'eclat', 'hihi', 'aie', 'chipe', 'flocon', 'gift', 'hit', 'ko'];
export function prepare() {
  const v = spect.view;
  const s = spect.sim;
  v.U ||= v.update.bind(v);
  v.update = () => {};
  const pas = s.step.bind(s);
  s.step = () => {};
  let T = 0;
  const E = [];
  const go = (n, j1 = {}) => {
    for (let i = 0; i < n; i++) {
      pas([{ ...NOINPUT, ...j1 }, NOINPUT]);
      for (const e of s.events) {
        E.push(e.type);
        if (VUS.includes(e.type)) v[e.type](e, s.fighters[e.f] || '#ffffff');
      }
      v.U(1 / 60, 1 / 60, (T += 1 / 60), 1);
    }
    return E;
  };
  go.sim = s;
  return go;
}
