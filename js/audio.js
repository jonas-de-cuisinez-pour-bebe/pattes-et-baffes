// Sons et musique fabriqués à la volée avec WebAudio : aucun fichier son.
// Le navigateur n'autorise le son qu'après un geste du joueur : init() est appelée au premier clic ou à la première touche.

import { lecteur } from './musique.js';
import { octets, BRUITS } from './pistes.js';

let ctx = null;
let master = null;
let sfxBus = null;
let musBus = null;
let noiseBuf = null;
let muted = false;

export function isMuted() {
  return muted;
}

export function setMuted(m) {
  muted = !!m;
  if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : 0.85, ctx.currentTime, 0.03);
}

// Ouvrir le son prend un vingtième de seconde : on le fait pendant l'écran-titre, en veille.
// Il ne compte (ctx) qu'à partir du premier geste, sinon les bruits d'avant sortiraient tous d'un coup
let veille = null;
export function prepareAudio() {
  if (ctx || veille) return;
  fabrique();
  veille = ctx;
  ctx = null;
}

export function initAudio() {
  if (!ctx && veille) {
    ctx = veille;
    veille = null;
    master.gain.value = muted ? 0 : 0.85;
    if (wantMusic) startMusic();
  }
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return;
  }
  fabrique();
  if (!ctx) return;
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  if (wantMusic) startMusic();
}

function fabrique() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  try {
    ctx = new AC();
  } catch {
    ctx = null;
    return;
  }
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.85;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16;
  comp.ratio.value = 4;
  comp.attack.value = 0.004;
  comp.release.value = 0.2;
  comp.connect(master);
  master.connect(ctx.destination);
  sfxBus = ctx.createGain();
  sfxBus.gain.value = 0.9;
  sfxBus.connect(comp);
  musBus = ctx.createGain();
  musBus.gain.value = 0.3; // les morceaux sont tous réglés au même volume (outils/boucle.py)
  musBus.connect(comp);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}

// ---- Briques de son
function tone(type, f0, f1, dur, vol, when = 0, dest = sfxBus, attack = 0.005) {
  const t = ctx.currentTime + when;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  g.connect(dest);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise(dur, vol, type, f0, f1, q = 1, when = 0, dest = sfxBus) {
  const t = ctx.currentTime + when;
  const s = ctx.createBufferSource();
  s.buffer = noiseBuf;
  s.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f);
  f.connect(g);
  g.connect(dest);
  s.start(t, Math.random() * 0.5);
  s.stop(t + dur + 0.02);
}

// ---- Bruitages
export function sfx(name, p = {}) {
  if (!ctx || muted) return;
  switch (name) {
    case 'hit': {
      const k = Math.min(1.6, 0.45 + (p.dmg || 8) / 14);
      tone('sine', 170 * (1.2 - k * 0.2), 45, 0.12 + 0.06 * k, 0.55 * k);
      noise(0.07 + 0.03 * k, 0.45 * k, 'bandpass', 2600, 700, 0.9);
      if ((p.kb || 0) > 100) {
        tone('sine', 95, 28, 0.42, 0.7);
        noise(0.35, 0.35, 'lowpass', 2400, 120, 0.7);
      }
      if (p.charged) tone('square', 880, 1320, 0.09, 0.05);
      break;
    }
    case 'swing':
      noise(p.heavy ? 0.2 : 0.12, p.heavy ? 0.16 : 0.1, 'bandpass', p.heavy ? 380 : 700, p.heavy ? 1500 : 2600, 1.4);
      break;
    case 'jump':
      tone('square', 280, 520, 0.08, 0.045);
      break;
    case 'djump':
      tone('triangle', 420, 820, 0.11, 0.09);
      noise(0.08, 0.05, 'highpass', 2000, 4000, 0.7);
      break;
    case 'land':
      noise(p.hard ? 0.16 : 0.06, p.hard ? 0.4 : 0.12, 'lowpass', p.hard ? 600 : 420, 120, 0.8);
      if (p.hard) tone('sine', 110, 40, 0.18, 0.4);
      break;
    case 'bounce':
      tone('sine', 130, 50, 0.16, 0.45);
      noise(0.1, 0.25, 'lowpass', 900, 150, 0.8);
      break;
    case 'ledge':
      tone('square', 1100, 900, 0.035, 0.04);
      break;
    case 'spring':
      // Boing : d'autant plus grave et long que le champignon est gros
      tone('sine', 200 - 70 * (p.k || 0), 560 + 260 * (p.k || 0), 0.16 + 0.12 * (p.k || 0), 0.3);
      tone('triangle', 420, 980, 0.12, 0.08, 0.05);
      break;
    case 'burn':
      noise(0.5, 0.32, 'highpass', 2400, 6500, 0.8);
      tone('sawtooth', 340, 980, 0.2, 0.07);
      tone('square', 980, 620, 0.16, 0.04, 0.18);
      break;
    case 'rumble': {
      // Grondement qui enfle jusqu'au jaillissement
      const d = Math.min(4, (p.n || 120) / 60);
      tone('sine', 38, 62, d, 0.55, 0, sfxBus, d * 0.8);
      tone('sawtooth', 31, 47, d, 0.1, 0, sfxBus, d * 0.8);
      for (let i = 0; i < d * 5; i++) noise(0.24, 0.1 + 0.05 * i / d, 'lowpass', 260, 90, 0.8, i * 0.2);
      break;
    }
    case 'geyser': {
      const d = Math.min(4, (p.n || 160) / 60 + 0.4);
      tone('sine', 90, 28, 0.9, 0.8);
      noise(d, 0.5, 'lowpass', 2600, 300, 0.6);
      noise(d * 0.8, 0.14, 'highpass', 2500, 5000, 0.7, 0.05);
      break;
    }
    case 'rush':
      noise(0.7, 0.2, 'lowpass', 180, 900, 0.8);
      tone('sine', 55, 110, 0.6, 0.2, 0, sfxBus, 0.3);
      break;
    case 'prick':
      // Aïe ! Un petit cri aigu et des feuilles froissées
      noise(0.12, 0.3, 'highpass', 3200, 5200, 0.8);
      tone('square', 760, 1500, 0.09, 0.07);
      tone('square', 1500, 900, 0.14, 0.06, 0.09);
      break;
    case 'rustle':
      noise(0.16, 0.2, 'highpass', 3600, 2400, 0.8);
      break;
    case 'poison':
      noise(0.6, 0.18, 'lowpass', 900, 300, 0.8);
      [220, 165, 247, 139].forEach((f, i) => tone('sine', f, f * 1.7, 0.1, 0.14, i * 0.09));
      break;
    case 'ptick':
      tone('sine', 190, 330, 0.08, 0.12);
      tone('sine', 150, 270, 0.08, 0.1, 0.07);
      break;
    // ---- Planète de Noé
    case 'ball':
      // Sifflement qui descend
      tone('sine', 1500, 420, 1.1, 0.07, 0, sfxBus, 0.2);
      noise(1, 0.07, 'bandpass', 1400, 500, 1, 0, sfxBus);
      break;
    case 'impact':
      tone('sine', 110, 34, 0.35, 0.6);
      noise(0.35, 0.4, 'lowpass', 1500, 220, 0.8);
      if (p.breaks) for (let i = 0; i < 4; i++) noise(0.07, 0.2, 'bandpass', 2200 - i * 300, 900, 1.2, 0.12 + i * 0.13);
      break;
    case 'sprout':
      // Une pousse sort de terre
      tone('triangle', 180, 420, 0.35, 0.09);
      noise(0.25, 0.08, 'lowpass', 900, 300, 0.8);
      break;
    case 'bwarn':
      for (let i = 0; i < 4; i++) tone('square', 330 + i * 60, 300 + i * 60, 0.07, 0.05, i * 0.3);
      break;
    case 'bboom':
      tone('sine', 150, 32, 0.55, 0.7);
      noise(0.6, 0.55, 'lowpass', 2600, 160, 0.8);
      noise(0.35, 0.15, 'highpass', 2600, 1500, 0.8, 0.08);
      break;
    case 'chunk':
      tone('sawtooth', 90, 30, 0.8, 0.14);
      noise(0.8, 0.28, 'lowpass', 700, 120, 0.8);
      break;
    case 'alien':
      // Bli-blou-bli : il se moque
      [660, 990, 740, 1180, 830, 1320].forEach((f, i) => tone('square', f, f * 1.25, 0.09, 0.07, i * 0.09));
      break;
    case 'free':
      tone('triangle', 420, 1260, 0.18, 0.14);
      break;
    case 'starin':
      [1319, 1568, 1976, 2637].forEach((f, i) => tone('sine', f, f, 0.5, 0.07, i * 0.09));
      break;
    case 'starwarn':
      for (let i = 0; i < 4; i++) tone('square', 1760, 1500, 0.07, 0.05, i * 0.35);
      break;
    // ---- Boss
    case 'cast':
      tone('sawtooth', 90, 420, 0.75, 0.09, 0, sfxBus, 0.2);
      tone('sine', 180, 840, 0.75, 0.1);
      break;
    case 'tir':
      if (p.k === 'canons') [0, 0.13, 0.26].forEach((w) => { tone('sine', 110, 34, 0.35, 0.7, w); noise(0.16, 0.35, 'lowpass', 1800, 200, 0.7, w); });
      else {
        noise(0.35, 0.4, 'bandpass', 900, 2600, 0.8);
        tone('triangle', 700, 180, 0.3, 0.16);
      }
      break;
    case 'renvoi':
      tone('square', 520, 1560, 0.12, 0.09);
      tone('triangle', 1568, 2093, 0.25, 0.14, 0.05);
      break;
    case 'casse':
      [1568, 1175, 784, 523].forEach((f, i) => tone('triangle', f, f * 0.92, 0.16, 0.14, i * 0.05));
      noise(0.25, 0.3, 'highpass', 3000, 6000, 0.6);
      break;
    case 'rugit':
      tone('sawtooth', 150, 52, 1.0, 0.3);
      tone('sawtooth', 97, 40, 1.1, 0.3, 0.03);
      noise(0.9, 0.4, 'lowpass', 900, 160, 1.2);
      break;
    case 'vise':
      [0, 0.12, 0.24, 0.36].forEach((w) => tone('square', 1200, 1200, 0.05, 0.07, w));
      break;
    case 'rayon':
      tone('sawtooth', 1400, 160, 0.55, 0.16);
      tone('sine', 220, 60, 0.6, 0.45);
      noise(0.5, 0.3, 'bandpass', 3000, 700, 0.8);
      break;
    case 'bip':
      tone('square', 1700, 1700, 0.04, 0.06);
      break;
    case 'hihi': // le petit rire d'un lutin farceur
      [0, 0.09, 0.18, 0.27].forEach((w, i) => tone('triangle', 1250 + (i % 2) * 260, 1500 + (i % 2) * 260, 0.07, 0.07, w));
      break;
    case 'chipe':
      tone('triangle', 500, 1500, 0.14, 0.12);
      tone('triangle', 1700, 2100, 0.1, 0.08, 0.13);
      break;
    case 'aie':
      tone('triangle', 1900, 600, 0.4, 0.12);
      noise(0.08, 0.25, 'bandpass', 1800, 700, 0.9);
      break;
    case 'flocon':
      noise(0.09, 0.1, 'bandpass', 2600, 1200, 0.7);
      break;
    case 'gift':
      [1047, 1319, 1568, 2093].forEach((f, i) => tone('triangle', f, f, 0.35, 0.1, i * 0.06));
      noise(0.18, 0.12, 'highpass', 2500, 6000, 0.7);
      break;
    case 'nwarn':
      tone('square', 620 + (3 - (p.n || 1)) * 160, 620 + (3 - (p.n || 1)) * 160, 0.14, 0.09);
      noise(0.5, 0.05, 'highpass', 4000, 7000, 0.5);
      break;
    case 'nboom':
      sfx('boom');
      tone('sine', 85, 24, 1, 0.6);
      break;
    // ---- Circuit
    case 'f1vient': // le moteur monte au loin, rapport après rapport
      [0, 0.55, 1.1, 1.6].forEach((w, i) => tone('sawtooth', 110 + i * 25, 210 + i * 45, 0.5, 0.045 + i * 0.012, w, sfxBus, 0.05));
      break;
    case 'f1passe': // elle passe : le son tombe d'un coup
      tone('sawtooth', 330, 520, 0.5, 0.11, 0, sfxBus, 0.15);
      tone('sawtooth', 500, 190, 0.75, 0.13, 0.48);
      noise(1.2, 0.2, 'bandpass', 900, 380, 0.7);
      break;
    case 'f1choc':
      noise(0.2, 0.5, 'lowpass', 1600, 220, 0.8);
      tone('sine', 190, 50, 0.3, 0.55);
      tone('square', 520, 180, 0.12, 0.08);
      break;
    case 'pompe':
      for (let i = 0; i < 6; i++) tone('sine', 170 + (i % 3) * 50, 330 + (i % 3) * 60, 0.09, 0.2, i * 0.16);
      break;
    case 'crache':
      noise(2.7, 0.13, 'bandpass', 1500, 2300, 0.7);
      noise(0.25, 0.3, 'lowpass', 1200, 300, 0.7);
      break;
    // ---- Montagne
    case 'cloche': // le dahu arrive : sa cloche, puis ses sabots
      [0, 0.17, 0.34].forEach((w, i) => {
        tone('triangle', i === 1 ? 640 : 560, i === 1 ? 630 : 550, 0.24, 0.12, w);
        tone('sine', 1510, 1490, 0.14, 0.05, w);
      });
      for (let i = 0; i < 6; i++) noise(0.05, 0.16, 'bandpass', 420, 260, 1.4, 0.08 + i * 0.09);
      break;
    case 'siffle': // les marmottes
      for (let i = 0; i < (p.n || 1); i++) {
        tone('sine', 2100, 2750, 0.13, 0.09, i * 0.26);
        tone('sine', 2750, 2300, 0.1, 0.07, i * 0.26 + 0.12);
      }
      break;
    case 'avalanche':
      noise(2.4, 0.5, 'lowpass', 320, 1300, 0.6);
      noise(2, 0.1, 'highpass', 2600, 4200, 0.6, 0.1);
      tone('sine', 62, 34, 2.2, 0.5);
      break;
    case 'enneige':
      noise(0.3, 0.4, 'lowpass', 1800, 300, 0.7);
      tone('sine', 170, 60, 0.25, 0.35);
      break;
    case 'corne':
      sfx('prick');
      noise(0.14, 0.4, 'lowpass', 900, 200, 0.8);
      tone('sine', 150, 55, 0.22, 0.45);
      break;
    case 'pouf':
      noise(0.28, 0.22, 'lowpass', 1500, 300, 0.7);
      tone('sine', 700, 260, 0.18, 0.1);
      break;
    case 'gnac':
      noise(0.05, 0.35, 'bandpass', 1900, 900, 1.2);
      tone('square', 240, 90, 0.1, 0.12);
      break;
    // ---- Mars
    case 'mstab':
      noise(0.1, 0.16, 'highpass', 4200, 7000, 0.9);
      tone('triangle', 1900, 2600, 0.12, 0.06);
      break;
    case 'rwarn': {
      const last = (p.n || 1) === 1;
      tone('square', last ? 990 : 660, last ? 990 : 660, 0.16, 0.08);
      tone('sine', 46, 60, 0.9, 0.3, 0, sfxBus, 0.4);
      noise(0.9, 0.1, 'lowpass', 300, 600, 0.7);
      break;
    }
    case 'rgo':
      tone('sine', 70, 34, 1.6, 0.7);
      noise(2.6, 0.42, 'lowpass', 700, 2400, 0.6);
      noise(2, 0.1, 'highpass', 2200, 4200, 0.7, 0.1);
      break;
    case 'ride':
      tone('triangle', 520, 1040, 0.14, 0.14);
      break;
    case 'rback':
      noise(2.1, 0.22, 'lowpass', 1800, 260, 0.6);
      break;
    // ---- Jungle
    case 'zap':
      for (let i = 0; i < 7; i++) tone('sawtooth', 90 + (i % 2) * 70, 60 + (i % 3) * 50, 0.05, 0.13, i * 0.05);
      noise(0.36, 0.2, 'highpass', 3200, 6500, 0.8);
      break;
    case 'vine':
      noise(0.09, 0.1, 'bandpass', 900, 1700, 1);
      tone('triangle', 300, 460, 0.08, 0.07);
      break;
    case 'glou':
      tone('sine', 150 + (p.k || 0) * 60, 320, 0.13, 0.2);
      tone('sine', 230, 120, 0.1, 0.12, 0.1);
      break;
    case 'swallow':
      tone('sine', 420, 60, 0.7, 0.3);
      noise(0.5, 0.16, 'lowpass', 700, 150, 0.8);
      break;
    // Narguer : six-sept, six-sept… ou un grand accord pour l'aura
    case 'nargue':
      if (p.k) [196, 247, 294, 392].forEach((f, i) => { tone('triangle', f, f, 1.3, 0.13, i * 0.07); tone('sine', f * 2, f * 2, 0.9, 0.05, i * 0.07); });
      else for (let i = 0; i < 6; i++) tone('square', i % 2 ? 660 : 440, i % 2 ? 640 : 460, 0.11, 0.1, i * 0.233);
      break;
    // ---- Pont des étoiles : tout doux
    case 'dissout':
      tone('sine', 520, 390, 0.5, 0.09);
      noise(0.5, 0.07, 'lowpass', 1200, 400, 0.7);
      break;
    case 'evapore':
      noise(0.4, 0.13, 'bandpass', 900, 2600, 0.8);
      break;
    case 'renait':
      tone('sine', 660, 990, 0.35, 0.04);
      break;
    case 'porte':
      tone('sine', 300, 1500, 0.24, 0.2);
      tone('triangle', 600, 2400, 0.22, 0.07, 0.03);
      noise(0.25, 0.1, 'bandpass', 800, 4200, 1.2);
      break;
    case 'sortie':
      tone('sine', 1500, 420, 0.26, 0.18);
      [784, 1175, 1568].forEach((f, i) => tone('sine', f, f, 0.5, 0.07, 0.05 + i * 0.05));
      break;
    // Une étoile touchée tinte, chacune sa note
    case 'scintille': {
      const f0 = [1047, 1319, 1568][p.i] || 1047;
      [1, 1.5, 2, 3].forEach((k, i) => tone('sine', f0 * k, f0 * k, 1.3 - i * 0.2, 0.11 / (1 + i * 0.6), i * 0.06));
      break;
    }
    // ---- Piscine
    case 'bulle':
      tone('sine', 260, 720, 0.16, 0.24);
      tone('sine', 480, 1100, 0.1, 0.1, 0.06);
      break;
    case 'acide':
      noise(0.16, 0.2, 'bandpass', 3200, 1400, 1.2);
      tone('sine', 300, 140, 0.1, 0.12);
      break;
    case 'ploc':
      tone('sine', 900, 260, 0.09, 0.3);
      noise(0.05, 0.16, 'highpass', 2600, 4200, 0.7);
      break;
    case 'souffle':
      tone('triangle', 700, 520, 0.12, 0.24);
      tone('triangle', 700, 520, 0.12, 0.2, 0.16);
      break;
    case 'inspire': // il sort la tête de l'eau et reprend son souffle
      noise(0.36, 0.26, 'bandpass', 650, 2300, 1.2, 0.03);
      noise(0.14, 0.07, 'highpass', 2600, 4600, 0.7);
      break;
    case 'noyade':
      for (let i = 0; i < 6; i++) tone('sine', 420 - i * 45, 220 - i * 20, 0.1, 0.22, i * 0.09);
      break;
    // ---- Plage
    case 'splash': {
      const k = p.k || 0.4;
      noise(0.18 + 0.4 * k, 0.1 + 0.25 * k, 'lowpass', 2600, 500, 0.7);
      noise(0.12 + 0.2 * k, 0.05 + 0.1 * k, 'highpass', 2400, 5200, 0.7, 0.03);
      break;
    }
    case 'bubbles':
      for (let i = 0; i < 9; i++) tone('sine', 240 + (i % 4) * 70, 520 + (i % 3) * 90, 0.07, 0.1, i * 0.12);
      break;
    case 'croc':
      noise(0.07, 0.4, 'bandpass', 1500, 500, 1.4);
      tone('square', 210, 70, 0.14, 0.14);
      tone('triangle', 900, 1500, 0.16, 0.09, 0.08);
      break;
    case 'tide':
      noise(1.9, 0.26, 'lowpass', 300, 1500, 0.6);
      break;
    case 'raftgo':
      tone('sine', 120, 520, 1.2, 0.22);
      noise(2.4, 0.26, 'lowpass', 900, 3000, 0.6);
      [523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, f, 0.3, 0.09, i * 0.1));
      break;
    case 'raftin':
      [784, 1047, 1319].forEach((f, i) => tone('triangle', f, f, 0.3, 0.1, i * 0.08));
      break;
    case 'monkey':
      // Hou hou, ha ha !
      [520, 700, 520, 780].forEach((f, i) => tone('triangle', f, f * 1.35, 0.08, 0.06, i * 0.09));
      break;
    case 'toss':
      noise(0.14, 0.09, 'bandpass', 700, 1500, 1);
      break;
    case 'crack':
      noise(0.05, 0.2, 'bandpass', p.soft ? 400 : 1700, 500, 1.4);
      tone('triangle', p.soft ? 160 : 420, 130, 0.07, 0.12);
      break;
    case 'nback':
      noise(0.12, 0.22, 'lowpass', 600, 140, 0.8, 0.5);
      break;
    case 'starfall':
      tone('sine', 2200, 180, 1.6, 0.13, 0, sfxBus, 0.1);
      break;
    case 'sizzle':
      noise(0.35, 0.16, 'highpass', 3000, 7000, 0.8);
      break;
    case 'shield':
      tone('sine', 420, 640, 0.09, 0.09);
      break;
    case 'block':
      noise(0.07, 0.2, 'bandpass', 1500, 800, 1.1);
      tone('sine', 300, 180, 0.12, 0.2);
      if (p.perfect) [1319, 1760].forEach((f, i) => tone('triangle', f, f, 0.22, 0.1, i * 0.05));
      break;
    case 'sbreak':
      noise(0.35, 0.26, 'highpass', 2600, 5200, 0.8);
      tone('triangle', 900, 160, 0.4, 0.16);
      break;
    case 'dodge':
      noise(0.16, 0.12, 'bandpass', 700, 1800, 0.9);
      break;
    case 'drop':
      noise(0.05, 0.09, 'bandpass', 1300, 600, 1.2);
      tone('triangle', 380, 240, 0.05, 0.04);
      break;
    case 'charge':
      tone('sawtooth', 220, 660, 0.9, 0.035, 0, sfxBus, 0.2);
      break;
    case 'rise':
      tone('triangle', 330, 990, 0.16, 0.08);
      break;
    case 'ko':
      tone('sine', 85, 26, 0.75, 0.85);
      noise(0.9, 0.5, 'lowpass', 4200, 160, 0.6);
      tone('sawtooth', 200, 1400, 0.45, 0.06, 0.02);
      break;
    case 'final':
      tone('sine', 60, 30, 1.1, 0.9);
      noise(0.5, 0.5, 'bandpass', 1800, 300, 0.8);
      tone('triangle', 1568, 1568, 0.9, 0.08, 0.05);
      tone('triangle', 2093, 2093, 0.8, 0.05, 0.12);
      break;
    case 'respawn':
      [523, 659, 784].forEach((f, i) => tone('triangle', f, f, 0.12, 0.07, i * 0.07));
      break;
    case 'move':
      tone('triangle', 720, 720, 0.04, 0.06);
      break;
    case 'ok':
      tone('triangle', 660, 660, 0.06, 0.09);
      tone('triangle', 990, 990, 0.1, 0.09, 0.06);
      break;
    case 'back':
      tone('triangle', 520, 330, 0.1, 0.08);
      break;
    case 'count':
      tone('square', 440, 440, 0.14, 0.07);
      break;
    case 'go':
      tone('square', 880, 880, 0.4, 0.07);
      tone('square', 1318.5, 1318.5, 0.4, 0.05);
      noise(0.3, 0.12, 'highpass', 3000, 6000, 0.6);
      break;
    case 'win':
      [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5].forEach((f, i) =>
        tone('square', f, f, i === 5 ? 0.5 : 0.14, 0.06, i * 0.12));
      break;
    // ---- Objets
    case 'spawn':
      [880, 1175, 1568].forEach((f, i) => tone('triangle', f, f, 0.1, 0.04, i * 0.06));
      break;
    case 'iland':
      noise(0.05, p.spawn ? 0.06 : 0.1, 'lowpass', 700, 200, 0.8);
      break;
    case 'vanish':
      tone('sine', 700, 300, 0.15, 0.05);
      noise(0.12, 0.05, 'highpass', 2500, 5000, 0.7);
      break;
    case 'lache': // l'arme saute de la main : le son du ramassage à l'envers
      tone('triangle', 780, 390, 0.12, 0.09);
      noise(0.05, 0.06, 'lowpass', 900, 300, 0.8);
      break;
    case 'pickup':
      tone('triangle', 520, 780, 0.07, 0.08);
      break;
    case 'catch':
      tone('triangle', 660, 990, 0.06, 0.09);
      tone('triangle', 990, 1320, 0.08, 0.07, 0.05);
      break;
    case 'throw':
      noise(0.12, 0.12, 'bandpass', 900, 2600, 1.2);
      tone('triangle', 300, 520, 0.08, 0.04);
      break;
    case 'whoosh':
      noise(0.3, 0.1, 'bandpass', 500, 1800, 2);
      noise(0.3, 0.06, 'bandpass', 1800, 600, 2, 0.15);
      break;
    case 'boom':
      tone('sine', 120, 30, 0.8, 0.95);
      noise(1.0, 0.8, 'lowpass', 2600, 90, 0.5);
      noise(0.25, 0.4, 'bandpass', 1200, 300, 0.8);
      break;
    case 'fuse':
      noise(0.35, 0.06, 'highpass', 4000, 7000, 0.5);
      break;
    case 'tick':
      tone('square', 1500, 1500, 0.03, 0.05);
      break;
    case 'trap':
      tone('triangle', 300, 200, 0.06, 0.06);
      break;
    case 'splat':
      noise(0.18, 0.35, 'lowpass', 1600, 300, 1.4);
      tone('sine', 220, 90, 0.12, 0.25);
      break;
    case 'slip':
      tone('triangle', 900, 250, 0.35, 0.1);
      noise(0.15, 0.12, 'bandpass', 2000, 800, 1);
      break;
    case 'buzz':
      noise(0.08, 0.2, 'bandpass', 1500, 900, 1.2);
      for (let i = 0; i < 3; i++) tone('sawtooth', 205 + i * 9, 228 + i * 6, 0.7, 0.025, i * 0.03);
      break;
    case 'sting':
      tone('sawtooth', 640, 420, 0.07, 0.05);
      break;
    case 'crumbs':
      noise(0.09, 0.2, 'bandpass', 2400, 1600, 1.6);
      noise(0.07, 0.15, 'bandpass', 1900, 1500, 1.6, 0.05);
      break;
    case 'reflect':
      tone('sine', 523, 520, 0.5, 0.18);
      tone('sine', 1046, 1040, 0.35, 0.08);
      break;
    case 'fullcharge':
      tone('square', 1046, 1046, 0.08, 0.06);
      tone('square', 1568, 1568, 0.14, 0.05, 0.07);
      break;
    case 'dizzy':
      [1568, 1760, 1568, 1976].forEach((f, i) => tone('sine', f, f * 1.02, 0.08, 0.05, i * 0.09));
      break;
    // Bruit propre à l'objet qui frappe, en plus du coup
    case 'ihit':
      switch (p.item) {
        case 'bat':
        case 'boomerang':
          tone('square', 900, 600, 0.05, 0.09);
          noise(0.05, 0.25, 'bandpass', 2200, 1400, 2.2);
          break;
        case 'pan':
          tone('sine', 392, 388, 0.7, 0.3);
          tone('sine', 1180, 1170, 0.5, 0.1);
          tone('triangle', 784, 780, 0.6, 0.08);
          break;
        case 'fish':
          noise(0.08, 0.45, 'highpass', 1800, 900, 0.8);
          tone('sine', 160, 70, 0.1, 0.3);
          break;
        case 'baguette':
          noise(0.06, 0.3, 'bandpass', 2600, 1800, 1.8);
          noise(0.05, 0.2, 'bandpass', 2000, 1500, 1.8, 0.04);
          break;
        case 'umbrella':
          noise(0.09, 0.3, 'lowpass', 1400, 500, 1);
          tone('triangle', 260, 140, 0.08, 0.12);
          break;
        case 'bees':
          tone('sawtooth', 620, 380, 0.06, 0.05);
          break;
        case 'hive':
          tone('square', 500, 300, 0.05, 0.08);
          break;
        default:
          break;
      }
      if (p.homerun) {
        tone('square', 1320, 1320, 0.05, 0.1);
        noise(0.15, 0.5, 'highpass', 3000, 1500, 0.8);
        [784, 988, 1175, 1568].forEach((f, i) => tone('triangle', f, f, 0.18, 0.07, 0.12 + i * 0.09));
      }
      break;
    default:
      break;
  }
}

// ---- Musique (voir musique.js)
let wantMusic = null;
let musique = true; // réglage à part : on peut garder les bruitages sans la musique
let lect = null;
let joue = null;

export function music(name) {
  wantMusic = name;
  if (ctx) startMusic();
}

export const isMusic = () => musique;
export function setMusic(on) {
  musique = !!on;
  if (ctx) startMusic();
}

// ---- Les cinématiques : la musique donne l'heure au film
const pret = () => (ctx ? (lect ||= lecteur(ctx, musBus)) : null);
const BR = new Map();
function charge(nom) {
  if (!BR.has(nom)) BR.set(nom, octets(nom).then((o) => ctx.decodeAudioData(o)).catch(() => null));
  return BR.get(nom);
}
export function precharge(piste, bruits) {
  if (!pret()) return Promise.resolve();
  return Promise.all([musique ? lect.charge(piste).catch(() => {}) : null, ...bruits.map(charge)]);
}
export function musiqueFilm(nom, depuis = 0) {
  wantMusic = nom;
  if (!pret()) return;
  joue = musique ? nom : null;
  lect.change(joue, depuis);
}
export const heureFilm = (nom) => lect?.position(nom) ?? null;

let fonds = []; // la pluie, la foule : à couper quand on s'en va
async function bruit(nom, vol, { sans = false, dans = 0, ton = 1, fondu = 0, duree = 0 } = {}) {
  if (!ctx || muted) return;
  const F = fonds;
  const son = await charge(nom);
  if (!son || F !== fonds) return;
  const t = ctx.currentTime + dans;
  const s = ctx.createBufferSource();
  const g = ctx.createGain();
  s.buffer = son;
  s.loop = sans;
  s.playbackRate.value = ton;
  g.gain.setValueAtTime(fondu ? 0 : vol, t);
  if (fondu) g.gain.linearRampToValueAtTime(vol, t + fondu);
  s.connect(g);
  g.connect(sfxBus);
  s.start(t);
  if (duree) {
    g.gain.setValueAtTime(vol, t + duree - 0.8);
    g.gain.linearRampToValueAtTime(0, t + duree);
    s.stop(t + duree + 0.05);
  }
  const o = { s, g };
  F.push(o);
  s.onended = () => { const i = F.indexOf(o); if (i >= 0) F.splice(i, 1); };
}
export const acclame = () => bruit('foule', 0.7);

// ---- La foule pendant le combat (voir foule.js). qui : l'id de l'animal, ou le nom d'un perso créé
export function prechargeFoule(ids) {
  if (!ctx) return;
  for (const n of ['oh', 'foule', ...ids.filter((i) => ANIMAUX.has(`nom-${i}`)).map((i) => `nom-${i}`)]) charge(n);
}
const ANIMAUX = new Set(BRUITS.filter((n) => n.startsWith('nom-')));
export function foule(type, p = {}) {
  if (!ctx || muted) return;
  if (type === 'oh') bruit('oh', 0.55, { ton: 0.95 + Math.random() * 0.1 });
  else if (type === 'ko') bruit('foule', p.fin ? 0.8 : 0.6, { duree: p.fin ? 0 : 4.5, ton: 0.95 + Math.random() * 0.1 });
  else if (type === 'nom') {
    bruit('foule', 0.16, { duree: 4.4 });
    if (ANIMAUX.has(`nom-${p.id}`)) bruit(`nom-${p.id}`, 0.75);
    else {
      // Un perso créé : personne n'a enregistré son nom, la voix de l'ordinateur le crie et la foule tape dans ses mains
      for (let i = 0; i < 8; i++) for (let k = 0; k < 4; k++) noise(0.05, 0.16, 'bandpass', 1500 + k * 260, 900, 1.2, i * 0.46 + Math.random() * 0.03);
      crie(p.nom);
    }
  }
}
function crie(nom) {
  try {
    const S = window.speechSynthesis;
    if (!S || !nom) return;
    S.cancel();
    const u = new SpeechSynthesisUtterance(`${nom} ! ${nom} ! ${nom} !`);
    u.lang = 'fr-FR';
    u.voice = S.getVoices().find((v) => v.lang.startsWith('fr') && v.localService) || null;
    u.pitch = 1.3;
    u.rate = 1.05;
    u.volume = 0.9;
    S.speak(u);
  } catch {
    // pas de voix ici : il reste les mains et les panneaux
  }
}
const tais = () => { try { window.speechSynthesis?.cancel(); } catch { /* rien à couper */ } };
export function finBruits() {
  tais();
  for (const { s, g } of fonds) {
    g.gain.cancelScheduledValues(ctx.currentTime);
    g.gain.setTargetAtTime(0, ctx.currentTime, 0.25);
    try { s.stop(ctx.currentTime + 1.5); } catch { /* déjà fini */ }
  }
  fonds = [];
  BR.clear();
}

let dernierFeu = 0;
export function film(nom, p = {}) {
  if (!ctx || muted) return;
  switch (nom) {
    case 'pluie':
      bruit('pluie', 0.5, { sans: true, fondu: 1.2 });
      break;
    case 'foudre':
      bruit('foudre', 0.75 * p.force, { ton: 0.85 + Math.random() * 0.25 });
      break;
    case 'vent':
      noise(1.5, 0.3, 'bandpass', 300, 1500, 0.7);
      break;
    case 'impact':
      tone('sine', 82, 22, 1.8, 1);
      noise(0.9, 0.7, 'lowpass', 2600, 90, 0.7);
      for (let i = 0; i < 9; i++) noise(0.09, 0.16, 'bandpass', 900 + Math.random() * 1800, 300, 1.5, 0.35 + Math.random() * 1.1);
      break;
    case 'coeurs':
      [440, 523, 659, 784, 880].forEach((f, i) => tone('sine', f, f, 0.7, 0.05, i * 0.07));
      break;
    case 'vie': {
      const f = [880, 784, 659, 523, 440][p.n];
      tone('triangle', f, f * 0.5, p.n === 4 ? 1.8 : 0.7, 0.16);
      noise(0.3, 0.13, 'highpass', 3800, 1500);
      tone('sine', 70, 40, 0.5, 0.5);
      if (p.n === 4) tone('sine', 55, 30, 2, 0.6, 0.1);
      break;
    }
    case 'ombre':
      tone('sawtooth', 62, 38, 1.5, 0.22, 0, sfxBus, 0.3);
      noise(1.5, 0.3, 'lowpass', 420, 120, 3);
      break;
    case 'titre':
      tone('sine', 70, 20, 2.4, 1);
      noise(1.4, 0.7, 'lowpass', 3000, 70, 0.6);
      bruit('foudre', 0.8, { ton: 0.7 });
      break;
    case 'rugit':
      tone('sawtooth', 95, 58, 0.95, 0.35, 0, sfxBus, 0.12);
      tone('square', 71, 44, 0.95, 0.15, 0, sfxBus, 0.12);
      noise(0.95, 0.45, 'bandpass', 700, 260, 2);
      break;
    case 'ralenti':
      noise(1.6, 0.28, 'bandpass', 180, 2600, 1.2);
      tone('sine', 48, 130, 1.55, 0.4, 0, sfxBus, 0.9);
      break;
    case 'coup':
      sfx('hit', { dmg: 25, kb: 160 });
      tone('sine', 110, 20, 1.6, 1);
      noise(0.8, 0.9, 'lowpass', 5000, 90, 0.6);
      break;
    case 'envol':
      tone('sine', 1500, 320, 1.0, 0.12);
      noise(1, 0.25, 'bandpass', 2400, 400, 1);
      break;
    case 'etoile':
      [2093, 3136, 4186].forEach((f, i) => tone('sine', f, f, 0.9, 0.09, i * 0.03));
      break;
    case 'lumiere':
      [523, 659, 784, 1047, 1319].forEach((f, i) => tone('sine', f, f, 2, 0.035, i * 0.13, sfxBus, 0.3));
      break;
    case 'saut':
      sfx('jump');
      noise(0.9, 0.2, 'bandpass', 300, 3400, 1);
      break;
    case 'boum':
      tone('sine', 90, 22, 1.8, 0.9);
      noise(1.2, 0.5, 'lowpass', 6000, 100, 0.6);
      bruit('foule', 1);
      bruit('artifice', 0.55, { dans: 0.2 });
      break;
    case 'foule':
      bruit('foule', 0.45, { fondu: 1.5, ton: 0.92 + Math.random() * 0.16 });
      if (p.feux) bruit('artifice', 0.4, { fondu: 0.5 });
      break;
    case 'lettre': {
      const f = 392 * 2 ** ([0, 2, 4, 5, 7, 9, 11, 12, 16][p.n] / 12);
      tone('triangle', f, f, 0.35, 0.14);
      tone('sine', 130, 50, 0.18, 0.4);
      break;
    }
    case 'artifice': {
      if (ctx.currentTime - dernierFeu < 0.3) return;
      dernierFeu = ctx.currentTime;
      const v = p.gros ? 0.26 : 0.12;
      tone('sine', 95, 34, 0.5, v * 1.6);
      noise(0.45, v, 'lowpass', 1800, 160, 0.7);
      if (p.gros) noise(0.9, 0.035, 'highpass', 5200, 3800, 1, 0.35);
      break;
    }
  }
}

function startMusic() {
  const name = musique ? wantMusic : null;
  if (joue === name) return;
  joue = name;
  lect ||= lecteur(ctx, musBus);
  lect.change(name);
}
