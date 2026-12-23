// Musiques douces, composées au fur et à mesure avec WebAudio : aucun fichier son.
// Pour ne pas lasser ni fatiguer l'oreille :
// - rien d'aigu ni de criard : des timbres ronds (kalimba, flûte, nappe) passés dans un filtre, pas de grosse caisse ;
// - l'accueil est calme ; les mondes ont du rythme (vif : batterie ronde, basse qui rebondit, marimba), chacun le sien ;
// - un morceau alterne deux thèmes et des moments calmes sans mélodie : la forme dure de deux à trois minutes ;
// - l'accompagnement change à chaque mesure, et le thème revient avec de petites variantes.

const MIDI = (n) => 440 * 2 ** ((n - 69) / 12);
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const QUAL = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], add9: [0, 4, 7, 14], sus: [0, 5, 7] };

export function accord(nom) {
  const m = nom.match(/^([A-G])([b#]?)(.*)$/);
  const r = (PC[m[1]] + (m[2] === 'b' ? 11 : m[2] === '#' ? 1 : 0)) % 12;
  return { r, pcs: QUAL[m[3]].map((q) => (r + q) % 12) };
}

// bpm : noires par minute. temps : croches par mesure. gamme : notes de la mélodie. A, B : huit mesures chacun.
// vif : le style de batterie d'un monde (voir BATTERIES) ; sans lui, le morceau reste calme. graine : le thème du morceau.
const PENTA = (t) => [0, 2, 4, 7, 9].map((n) => (n + t) % 12);
const FORME = ['calme', 'A', 'A', 'calme', 'B', 'A', 'calme', 'B'];
const FORME_VIVE = ['calme', 'A', 'A', 'B', 'A', 'calme', 'B', 'A'];
export const MORCEAUX = {
  menu: { bpm: 84, temps: 8, gamme: PENTA(0), graine: 11,
    A: 'Cmaj7 Cmaj7 Am7 Am7 Fmaj7 Fmaj7 G G', B: 'Fmaj7 Em7 Dm7 G Fmaj7 Em7 Dm7 C' },
  fight: { bpm: 122, temps: 8, gamme: PENTA(7), graine: 23, vif: 'pop',
    A: 'G Em7 Cadd9 D G Em7 Cadd9 D', B: 'Em7 Em7 Cmaj7 Cmaj7 Am7 Am7 D D' },
  volcan: { bpm: 124, temps: 8, gamme: PENTA(5), graine: 37, vif: 'tam',
    A: 'Dm7 Dm7 Bbmaj7 Bbmaj7 Gm7 Gm7 Am7 Am7', B: 'Bbmaj7 C Dm7 Dm7 Bbmaj7 C F F' },
  foret: { bpm: 116, temps: 8, gamme: PENTA(7), graine: 41, vif: 'pop',
    A: 'G G Em7 Em7 Cmaj7 Cmaj7 D D', B: 'Cmaj7 G Am7 Em7 Cmaj7 G Am7 D' },
  planete: { bpm: 114, temps: 8, gamme: PENTA(7), graine: 53, vif: 'pop',
    A: 'Em7 Em7 Cmaj7 Cmaj7 G G D D', B: 'Am7 Am7 Em7 Em7 Cmaj7 Cmaj7 D D' },
  // Une valse
  prince: { bpm: 144, temps: 6, gamme: PENTA(5), graine: 67, vif: 'valse',
    A: 'Fmaj7 Fmaj7 Dm7 Dm7 Bbmaj7 Bbmaj7 C C', B: 'Gm7 C Fmaj7 Dm7 Gm7 C F F' },
  mars: { bpm: 112, temps: 8, gamme: PENTA(0), graine: 71, vif: 'pop',
    A: 'Am7 Am7 Fmaj7 Fmaj7 Cmaj7 Cmaj7 G G', B: 'Dm7 Dm7 Am7 Am7 Fmaj7 Fmaj7 G G' },
  plage: { bpm: 120, temps: 8, gamme: PENTA(0), graine: 83, vif: 'iles',
    A: 'C Am7 Fmaj7 G C Am7 Fmaj7 G', B: 'Fmaj7 Fmaj7 C C Dm7 G C C' },
  jungle: { bpm: 118, temps: 8, gamme: PENTA(5), graine: 97, vif: 'tam',
    A: 'Dm7 Dm7 C C Bbmaj7 Bbmaj7 C C', B: 'F F Gm7 Gm7 Bbmaj7 C Dm7 Dm7' },
  noel: { bpm: 160, temps: 8, gamme: PENTA(0), graine: 101, vif: 'pop',
    // « Jingle Bells » (James Pierpont, 1857, domaine public) : le refrain, huit mesures en do. [note, croche]
    forme: ['air', 'calme', 'A', 'calme', 'air', 'B', 'calme'],
    air: 'C C C C7 F C D7 G7',
    chant: [[76, 0], [76, 2], [76, 4], [76, 8], [76, 10], [76, 12], [76, 16], [79, 18], [72, 20], [74, 23], [76, 24],
      [77, 32], [77, 34], [77, 36], [77, 39], [77, 40], [76, 42], [76, 44], [76, 46], [76, 48], [74, 50], [74, 52], [76, 54], [74, 56], [79, 60]],
    A: 'C C F F C C G G', B: 'Am7 Am7 F F Dm7 G C C' },
};

// Hasard rejouable : le thème d'un morceau est toujours le même
function des(g) {
  let s = g >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const un = (L, h) => L[Math.floor(h() * L.length)];

// La note d'une famille la plus proche de n, entre deux bornes
const BAS = 62;
const HAUT = 79;
function proche(n, pcs) {
  let best = 72;
  let ecart = 99;
  for (let k = BAS; k <= HAUT; k++) if (pcs.includes(k % 12) && Math.abs(k - n) < ecart) [best, ecart] = [k, Math.abs(k - n)];
  return best;
}

const ELANS = { 8: [[0, 3, 4], [0, 2, 4], [0, 3, 6], [2, 4, 5], [0, 4, 6]], 6: [[0, 2, 4], [0, 3, 4], [0, 4], [2, 4]] };
// Dans les mondes : des phrases qui sautillent
const VIFS = { 8: [[0, 2, 3, 5, 6], [0, 3, 4, 6], [0, 1, 3, 4, 6], [0, 2, 4, 5, 7], [0, 3, 5, 6]], 6: [[0, 2, 3, 4], [0, 1, 2, 4], [0, 2, 4, 5]] };
const VIFS_FIN = { 8: [[0, 3], [0, 2, 3], [0, 3, 4]], 6: [[0, 2], [0]] };
// Batteries, à la croche : pied (grosse caisse ronde), main (claquement feutré), tam (tambours, [croche, hauteur])
const BATTERIES = {
  pop: [{ pied: [0, 4], main: [2, 6] }, { pied: [0, 3, 4], main: [2, 6] }, { pied: [0, 4, 7], main: [2, 6] }, { pied: [0, 5], main: [2, 6] }],
  iles: [{ pied: [0, 3, 6], main: [2, 6] }, { pied: [0, 3], main: [4], tam: [[6, 1], [7, 0]] }, { pied: [0, 4], main: [3, 6] }],
  tam: [{ pied: [0, 4], tam: [[2, 1], [3, 0], [6, 1]] }, { pied: [0, 3], tam: [[2, 0], [5, 1], [6, 0]] }, { pied: [0, 4], main: [6], tam: [[3, 1], [5, 0], [7, 1]] }],
  valse: [{ pied: [0], main: [2, 4] }, { pied: [0], main: [2, 4], tam: [[5, 1]] }, { pied: [0, 3], main: [4] }],
};
// Basses qui rebondissent : [croche, écart en demi-tons]
const BASSES = {
  8: [[[0, 0], [3, 0], [4, 7], [6, 0]], [[0, 0], [2, 0], [4, 7], [7, 7]], [[0, 0], [3, 7], [6, 12]], [[0, 0], [3, 0], [6, 7]]],
  6: [[[0, 0], [4, 7]], [[0, 0], [3, 7], [5, 0]], [[0, 0]]],
};
const REPOS = { 8: [[0], [0, 4], [1]], 6: [[0], [0, 3]] };

// Un thème de huit mesures : une phrase, sa réponse, la phrase, une fin. Une mesure sur deux respire.
export function theme(m, nom) {
  const h = des(m.graine * (nom === 'A' ? 1 : 7));
  const acc = m[nom].split(' ').map(accord);
  const E = (m.vif ? VIFS : ELANS)[m.temps];
  const F = (m.vif ? VIFS_FIN : REPOS)[m.temps];
  const motif = [un(E, h), un(E, h)];
  const pas = Array.from({ length: 6 }, () => un([-3, -2, 2, 2, 4, -4, 5], h));
  let n = 67 + Math.floor(h() * 7);
  const out = [];
  for (let b = 0; b < 8; b++) {
    const R = b % 2 ? (b === 7 ? [0] : un(F, h)) : motif[(b >> 1) % 2];
    R.forEach((c, k) => {
      // Aux deux bouts du registre, la ligne repart dans l'autre sens au lieu de buter sur la même note
      let p = pas[(k + (b % 4 > 1 ? 3 : 0)) % 6];
      if (n + p > 77 || n + p < 63) p = -p;
      const L = c % 4 === 0 || b === 7 ? acc[b].pcs : m.gamme;
      const x = proche(n + p, L);
      n = x === n ? proche(n + (n > 70 ? -4 : 4), L) : x;
      const suite = R[k + 1] ?? m.temps;
      out.push({ b, c, n, d: suite - c });
    });
  }
  return out;
}

// Accompagnements d'une mesure : à quelles croches, quelles notes de l'accord
const JEUX = {
  8: [[[0, 0], [3, 1], [6, 2]], [[0, 0], [2, 1], [4, 2], [6, 1]], [[1, 1], [3, 2], [6, 0]], [[0, 0], [4, 2]], [[0, 1], [3, 2], [4, 0], [7, 1]], [[2, 1], [4, 2], [7, 0]]],
  6: [[[2, 1], [4, 2]], [[1, 0], [2, 1], [4, 2]], [[2, 2], [4, 1]], [[2, 1], [3, 2], [5, 1]]],
};

// Les notes d'une mesure : [{ t: croche, q: instrument, n: note, d: durée en croches, v: force }]
export function mesure(m, st, hasard = Math.random) {
  const forme = m.forme || (m.vif ? FORME_VIVE : FORME);
  const partie = Math.floor(st.mes / 8) % forme.length;
  const sec = forme[partie];
  const b = st.mes % 8;
  st.mes++;
  const ac = accord((m[sec] || m[partie % 2 ? 'B' : 'A']).split(' ')[b]);
  const calme = sec === 'calme';
  const L = [];
  const T = m.temps;
  // Voix de l'accord au milieu du clavier, sans grand saut d'un accord à l'autre
  const V = ac.pcs.slice(0, 4).map((p) => { let n = p + 48; while (n < 53) n += 12; return n; }).sort((x, y) => x - y);
  const basse = ac.r + (ac.r < 4 ? 48 : 36);
  if (m.vif) {
    // La basse garde son dessin deux mesures, puis en change
    if (b % 2 === 0) st.basse = un(BASSES[T], hasard);
    for (const [t, e] of st.basse || BASSES[T][0]) L.push({ t, q: 'basse', n: basse + (basse + e > 55 ? e - 12 : e), d: 1.3, v: t ? 0.75 : 1 });
  } else L.push({ t: 0, q: 'basse', n: basse, d: T * 0.8, v: 0.9 });
  if (!m.vif && !calme && hasard() < 0.6) L.push({ t: T === 8 ? un([4, 5, 6], hasard) : 4, q: 'basse', n: basse + (hasard() < 0.5 ? 7 : 0), d: 2, v: 0.5 });
  if (b % 2 === 0) for (const n of V.slice(0, 3)) L.push({ t: 0, q: 'nappe', n, d: T * 2, v: calme ? 1 : 0.7 });
  // Accompagnement : jamais deux fois le même jeu de suite, et une mesure de silence de temps en temps
  let j;
  do j = Math.floor(hasard() * JEUX[T].length); while (j === st.jeu);
  st.jeu = j;
  const deux = m.vif ? [...JEUX[T][j], ...un(JEUX[T], hasard).filter(([t]) => t % 2)] : JEUX[T][j];
  if (hasard() > (m.vif ? 0.05 : 0.12)) for (const [t, k] of deux) L.push({ t, q: 'kalimba', n: V[k % V.length] + (V[k % V.length] < 60 && hasard() < 0.5 ? 12 : 0), d: m.vif ? 1.5 : 3, v: 0.55 + hasard() * 0.35 });
  if (sec === 'air') {
    for (const [n, c] of m.chant) if (Math.floor(c / 8) === b) L.push({ t: c % 8, q: 'marimba', n, d: 1.8, v: 0.9 });
  } else if (!calme) {
    st.themes ||= { A: theme(m, 'A'), B: theme(m, 'B') };
    for (const e of st.themes[sec]) {
      if (e.b !== b || (e.c && hasard() < (m.vif ? 0.08 : 0.14))) continue;
      L.push({ t: e.c, q: m.vif && sec === 'A' ? 'marimba' : 'flute', n: e.n, d: Math.min(m.vif ? 2 : 4, e.d * (m.vif ? 0.8 : 1.1)), v: 0.65 + hasard() * 0.25 });
    }
  } else if (hasard() < 0.3) L.push({ t: un([2, 4], hasard), q: 'flute', n: proche(70 + hasard() * 6, ac.pcs), d: 4, v: 0.4 });
  if (m.vif) {
    // La batterie change de dessin toutes les deux mesures ; aux passages calmes, elle s'allège sans s'arrêter
    if (b % 2 === 0) st.bat = un(BATTERIES[m.vif], hasard);
    const B = st.bat || BATTERIES[m.vif][0];
    const f = calme ? 0.6 : 1;
    for (const t of B.pied) L.push({ t, q: 'pied', v: f * (t ? 0.8 : 1) });
    if (!calme || b > 3) for (const t of B.main || []) L.push({ t, q: 'main', v: f });
    for (const [t, k] of B.tam || []) L.push({ t, q: 'tam', k, v: f * (0.7 + hasard() * 0.3) });
    for (let t = 0; t < T; t++) if (!calme || t % 2) L.push({ t, q: 'grain', v: t % 2 ? 1 : 0.55 });
    // Relance à la fin de chaque partie
    if (b === 7) for (let k = 0; k < 3; k++) L.push({ t: T - 1.5 + k * 0.5, q: 'tam', k: 1 - k * 0.5, v: 0.75 + k * 0.1 });
  }
  return L;
}

// Le lecteur : un contexte audio, une sortie, et du bruit pour les percussions
export function lecteur(ctx, sortie, bruit) {
  const doux = ctx.createBiquadFilter();
  doux.type = 'lowpass';
  doux.frequency.value = 2400;
  doux.Q.value = 0.5;
  doux.connect(sortie);
  // Un écho discret donne de l'espace
  const echo = ctx.createDelay(1);
  echo.delayTime.value = 0.34;
  const retour = ctx.createGain();
  retour.gain.value = 0.28;
  const sombre = ctx.createBiquadFilter();
  sombre.type = 'lowpass';
  sombre.frequency.value = 1300;
  const envoi = ctx.createGain();
  envoi.gain.value = 0.22;
  envoi.connect(echo);
  echo.connect(sombre);
  sombre.connect(retour);
  retour.connect(echo);
  sombre.connect(doux);

  let piste = null; // le morceau en cours, dans son propre volume pour finir en fondu
  let file = [];
  let st = null;
  let prochaine = 0;

  function osc(type, f, t, dur, vol, attaque, tenue = 0) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.value = f;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + attaque);
    if (tenue) g.gain.setValueAtTime(vol, t + attaque + tenue);
    g.gain.setTargetAtTime(0, t + attaque + tenue, dur / 4);
    o.connect(g);
    g.connect(piste.g);
    o.start(t);
    o.stop(t + attaque + tenue + dur * 1.5);
  }

  function tambour(t, haut, bas, vol, chute) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.setValueAtTime(haut, t);
    o.frequency.exponentialRampToValueAtTime(bas, t + 0.1);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.006);
    g.gain.setTargetAtTime(0, t + 0.01, chute);
    o.connect(g);
    g.connect(piste.g);
    o.start(t);
    o.stop(t + 0.4);
  }

  function joue(e, t, cr) {
    const f = e.n && MIDI(e.n);
    switch (e.q) {
      case 'basse': osc('sine', f, t, e.d * cr, 0.34 * e.v, 0.03, e.d * cr * 0.4); osc('triangle', f, t, e.d * cr * 0.6, 0.08 * e.v, 0.03); break;
      case 'nappe': osc('triangle', f * 1.002, t, 1.2, 0.028 * e.v, 0.7, Math.max(0.1, e.d * cr - 1.2)); osc('sine', f * 0.998, t, 1.2, 0.045 * e.v, 0.7, Math.max(0.1, e.d * cr - 1.2)); break;
      case 'kalimba': osc('sine', f, t, 0.9, 0.17 * e.v, 0.008); osc('triangle', f, t, 0.35, 0.05 * e.v, 0.008); break;
      case 'flute': osc('sine', f, t, 0.5 + e.d * cr * 0.6, 0.2 * e.v, 0.035, e.d * cr * 0.3); osc('triangle', f, t, 0.3 + e.d * cr * 0.4, 0.045 * e.v, 0.045); break;
      case 'marimba': osc('sine', f, t, 0.55, 0.26 * e.v, 0.005); osc('sine', f * 2, t, 0.22, 0.05 * e.v, 0.005); osc('triangle', f, t, 0.3, 0.07 * e.v, 0.006); break;
      case 'pied': tambour(t, 125, 52, 0.42 * e.v, 0.06); break;
      case 'tam': tambour(t, 170 + 70 * e.k, 120 + 50 * e.k, 0.24 * e.v, 0.055); break;
      case 'main': {
        const s = ctx.createBufferSource();
        const g = ctx.createGain();
        const p = ctx.createBiquadFilter();
        p.type = 'bandpass';
        p.frequency.value = 1300;
        p.Q.value = 0.8;
        s.buffer = bruit;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(0.22 * e.v, t + 0.006);
        g.gain.setTargetAtTime(0, t + 0.008, 0.035);
        s.connect(p);
        p.connect(g);
        g.connect(piste.g);
        s.start(t, Math.random() * 0.5, 0.25);
        break;
      }
      case 'grain': {
        const s = ctx.createBufferSource();
        const g = ctx.createGain();
        s.buffer = bruit;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(0.03 * e.v, t + 0.02);
        g.gain.setTargetAtTime(0, t + 0.02, 0.025);
        s.connect(g);
        g.connect(piste.g);
        s.start(t, Math.random() * 0.5, 0.2);
        break;
      }
      default: break;
    }
  }

  return {
    change(nom) {
      const t = ctx.currentTime;
      if (piste) {
        const vieux = piste.g;
        vieux.gain.cancelScheduledValues(t);
        vieux.gain.setTargetAtTime(0, t, 0.25);
        setTimeout(() => vieux.disconnect(), 2500);
      }
      piste = null;
      file = [];
      const m = MORCEAUX[nom];
      if (!m) return;
      const g = ctx.createGain();
      g.gain.value = m.vif ? 1.25 : 1;
      g.connect(doux);
      g.connect(envoi);
      piste = { m, g };
      doux.frequency.setTargetAtTime(m.vif ? 3200 : 2400, t, 0.2);
      st = { mes: 0, jeu: -1 };
      prochaine = t + 0.3;
    },
    // Prépare tout ce qui doit sonner avant l'instant « jusqu »
    avance(jusqu) {
      if (!piste) return;
      const now = ctx.currentTime;
      const cr = 30 / piste.m.bpm;
      // Onglet endormi ou grosse saccade : on reprend au lieu de tout jouer d'un coup
      const premier = file.length ? file[0].t : prochaine;
      if (premier < now - 0.3) {
        const d = now + 0.05 - premier;
        for (const e of file) e.t += d;
        prochaine += d;
      }
      while (prochaine < jusqu) {
        for (const e of mesure(piste.m, st)) file.push({ e, t: prochaine + e.t * cr + Math.random() * 0.012 });
        file.sort((a, b) => a.t - b.t);
        prochaine += piste.m.temps * cr;
      }
      while (file.length && file[0].t < jusqu) {
        const x = file.shift();
        joue(x.e, Math.max(x.t, now), cr);
      }
    },
  };
}
