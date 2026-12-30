// Manettes : profils (boutons par défaut et noms), réglages perso, lecture des commandes, capture d'un bouton.
// Une manette « standard » pour le navigateur range toujours ses boutons pareil (A en bas, B à droite, Start en 9).
// Les autres donnent leurs boutons dans l'ordre de leur fabricant, et souvent la croix sous forme d'un axe :
// il leur faut un profil, ou un réglage fait à la main dans l'écran « Manette ».

const STORE = 'pattes-et-baffes-manettes';

// Actions réglables, dans l'ordre de l'écran
export const ACTIONS = [
  { id: 'j', label: 'Sauter' },
  { id: 'a', label: 'Frapper' },
  { id: 't', label: 'Lancer' },
  { id: 'b', label: 'Bouclier' },
  { id: 'n', label: 'Narguer' },
  { id: 'p', label: 'Pause' },
];
// Les quatre directions de la croix, dans l'ordre du réglage
export const DIRS = [
  { id: 'u', label: 'le haut' },
  { id: 'd', label: 'le bas' },
  { id: 'l', label: 'la gauche' },
  { id: 'r', label: 'la droite' },
];
const ACT_IDS = ACTIONS.map((a) => a.id);
const ALL = [...ACT_IDS, ...DIRS.map((d) => d.id)];

const B = (i) => ({ k: 'b', i });
const HAT = (d) => ({ k: 'h', i: -1, d }); // i = -1 : la croix repérée toute seule
const CROIX = { k: 'c', i: 0 }; // toute la croix : en combat elle nargue, dans les menus elle navigue

const DEFAULTS = {
  // Manette standard (Xbox, PlayStation, Switch, 8BitDo en mode X-input…) : le bouton du haut (Y) saute, les autres frappent
  standard: { j: [B(3)], a: [B(0), B(1), B(2), B(5)], t: [B(4)], b: [B(6), B(7)], n: [CROIX], p: [B(9)], u: [B(12)], d: [B(13)], l: [B(14)], r: [B(15)] },
  // 8BitDo en Bluetooth (mode D-input, dit « Android ») : A, B, C, X, Y, Z, LB, RB, LT, RT, Select, Start, Home, L3, R3,
  // et la croix en axe. C'est le mode de la 8BitDo Ultimate 2C reliée au Mac en Bluetooth.
  bitdo: { j: [B(4)], a: [B(0), B(1), B(3), B(7)], t: [B(6)], b: [B(8), B(9)], n: [CROIX], p: [B(11)], u: [HAT('u')], d: [HAT('d')], l: [HAT('l')], r: [HAT('r')] },
  // Manette inconnue : l'ordre le plus courant, et la croix si on la trouve
  generic: { j: [B(3)], a: [B(0), B(1), B(2), B(5)], t: [B(4)], b: [B(6), B(7)], n: [CROIX], p: [B(9)], u: [HAT('u')], d: [HAT('d')], l: [HAT('l')], r: [HAT('r')] },
};

// Select et le clic du stick droit : pour narguer sans croix, ou quand la croix sert à bouger
const SECOURS = { standard: [B(8), B(11)], bitdo: [B(10), B(14)], generic: [B(8), B(11)] };

const CROSS = ['Croix ↑', 'Croix ↓', 'Croix ←', 'Croix →'];
const NAMES = {
  xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'Select', 'Start', 'L3', 'R3', ...CROSS, 'Home'],
  ps: ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Share', 'Options', 'L3', 'R3', ...CROSS, 'PS', 'Pavé'],
  nintendo: ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', '−', '+', 'L3', 'R3', ...CROSS, 'Home', 'Capture'],
  // 8BitDo en D-input : les boutons sont numérotés d'après la lettre imprimée dessus
  bitdo: ['A', 'B', '', 'X', 'Y', '', 'LB', 'RB', 'LT', 'RT', 'Select', 'Start', 'Home', 'L3', 'R3'],
};
const ARROW = { u: '↑', d: '↓', l: '←', r: '→' };

// ---- Quelle manette est-ce ?
const infoCache = new Map();

export function padInfo(g) {
  const ck = `${g.mapping}|${g.id}`;
  let info = infoCache.get(ck);
  if (info) return info;
  const id = g.id || '';
  // Chrome : « Nom (Vendor: 2dc8 Product: 301b) », Firefox : « 2dc8-301b-Nom »
  const m = id.match(/Vendor:\s*([0-9a-f]{1,4})\s+Product:\s*([0-9a-f]{1,4})/i) || id.match(/^([0-9a-f]{1,4})-([0-9a-f]{1,4})-/i);
  const vendor = m ? m[1].toLowerCase().padStart(4, '0') : '';
  const product = m ? m[2].toLowerCase().padStart(4, '0') : '';
  const name = id.replace(/\s*\([^()]*(?:Vendor|STANDARD GAMEPAD|XInput)[^()]*\)\s*$/i, '').replace(/^[0-9a-f]{1,4}-[0-9a-f]{1,4}-/i, '').trim() || 'Manette';
  let family = 'generic';
  if (vendor === '045e' || /xbox|xinput/i.test(id)) family = 'xbox';
  else if (vendor === '054c' || /dualsense|dualshock|playstation/i.test(id)) family = 'ps';
  else if (vendor === '057e' || /pro controller|joy-con/i.test(id)) family = 'nintendo';
  else if (vendor === '2dc8' || /8bitdo/i.test(id)) family = 'bitdo';
  const kind = g.mapping === 'standard' ? 'standard' : family === 'bitdo' ? 'bitdo' : 'generic';
  // Le réglage suit le modèle de manette (deux manettes identiques partagent le même) et la façon dont le navigateur la lit
  const key = `${vendor ? `${vendor}:${product}` : name}|${kind}`;
  info = { key, name, vendor, product, family, kind };
  infoCache.set(ck, info);
  return info;
}

// ---- La croix vue comme un axe (Chrome : -1 en haut, puis dans le sens des aiguilles d'une montre, 1,29 au repos)
const HATBITS = [1, 3, 2, 6, 4, 12, 8, 9]; // haut=1, droite=2, bas=4, gauche=8
const DBIT = { u: 1, r: 2, d: 4, l: 8 };

function hatBits(v) {
  if (!(v >= -1.05 && v <= 1.05)) return 0;
  return HATBITS[Math.round((v + 1) * 3.5) & 7];
}

// Ce qu'on a vu de chaque manette. axes : ceux qui sont une croix ; stick : il a déjà bougé ; tient : images passées
// à tenir la croix à gauche ou à droite en combat
const vues = new Map();
function vue(g) {
  let e = vues.get(g.index);
  if (!e || e.id !== g.id) vues.set(g.index, (e = { id: g.id, axes: new Set(), stick: false, tient: 0 }));
  return e;
}

// Un axe qui vaut plus de 1 au repos est une croix : on le note dès qu'on le voit
function hatsOf(g) {
  const e = vue(g);
  const ax = g.axes;
  for (let i = 0; i < ax.length; i++) if (ax[i] > 1.05) e.axes.add(i);
  return e.axes;
}

export function croixFound(g) {
  return hatsOf(g).size > 0;
}

// Une manette sans stick garde la croix pour avancer. On le voit à ses axes ; sinon (petites manettes rétro), au joueur
// qui tient la croix une demi-seconde en combat alors qu'aucun stick n'a jamais bougé
const TIENT = 30;
function sansStick(g) {
  const hats = hatsOf(g);
  const e = vue(g);
  return g.axes.length < 2 || hats.has(0) || hats.has(1) || (!e.stick && e.tient > TIENT);
}

// À chaque image du combat : la croix est-elle tenue à gauche ou à droite ?
export function croixTenue(g, on) {
  const e = vue(g);
  if (!e.stick && e.tient <= TIENT) e.tient = on ? e.tient + 1 : 0;
}

function isOn(g, b, hats) {
  if (b.k === 'b') {
    const x = g.buttons[b.i];
    return !!x && (x.pressed || x.value > 0.5);
  }
  if (b.k === 'a') {
    const v = g.axes[b.i];
    return v !== undefined && (v - (b.r || 0)) * b.s > 0.5;
  }
  if (b.k === 'h') {
    if (b.i >= 0) return !!(hatBits(g.axes[b.i]) & DBIT[b.d]);
    for (const i of hats) if (hatBits(g.axes[i]) & DBIT[b.d]) return true;
  }
  if (b.k === 'c') {
    const bind = bindingsOf(padInfo(g));
    return bind.libres.some((d) => bind[d].some((x) => isOn(g, x, hats)));
  }
  return false;
}

// ---- Réglages perso, gardés dans le navigateur
let custom = null;
let version = 0;
const resolved = new Map();

function store() {
  if (!custom) {
    try {
      custom = JSON.parse(localStorage.getItem(STORE) || '{}');
    } catch {
      custom = {};
    }
    if (!custom || typeof custom !== 'object' || Array.isArray(custom)) custom = {};
  }
  return custom;
}

function save() {
  version++;
  resolved.clear();
  try {
    localStorage.setItem(STORE, JSON.stringify(custom));
  } catch {
    // stockage indisponible : le réglage vaut pour cette visite
  }
}

const okBind = (b) => !!b && typeof b === 'object' && Number.isInteger(b.i) && (
  (b.k === 'b' && b.i >= 0 && b.i < 64)
  || (b.k === 'a' && b.i >= 0 && b.i < 32 && (b.s === 1 || b.s === -1) && (b.r === undefined || b.r === 1 || b.r === -1))
  || (b.k === 'h' && b.i >= -1 && b.i < 32 && !!DBIT[b.d])
  || (b.k === 'c' && b.i === 0));

const same = (x, y) => x.k === y.k && x.i === y.i && (x.k !== 'a' || x.s === y.s) && (x.k !== 'h' || x.d === y.d);
// La même direction de croix, que son axe soit repéré tout seul ou réglé à la main
const pareil = (x, y) => same(x, y) || (x.k === 'h' && y.k === 'h' && x.d === y.d);

export function bindingsOf(info) {
  let r = resolved.get(info.key);
  if (r) return r;
  const base = DEFAULTS[info.kind];
  const c = store()[info.key] || {};
  r = {};
  for (const k of ALL) r[k] = Array.isArray(c[k]) ? c[k].filter(okBind) : base[k];
  if (hasCustom(info)) {
    // Réglage fait avant le bouclier : on lui donne les boutons prévus, sans en prendre à une autre action
    if (!Array.isArray(c.b)) r.b = base.b.filter((x) => !ACT_IDS.some((k) => k !== 'b' && r[k].some((y) => same(x, y))));
    // Réglage fait avant que la croix nargue : c'est elle, maintenant
    if (!(c.v >= 2)) r.n = base.n;
  }
  // Une direction de croix donnée à une autre action ne nargue pas
  r.libres = DIRS.map((d) => d.id).filter((d) => !ACT_IDS.some((k) => k !== 'n' && r[k].some((y) => r[d].some((x) => pareil(x, y)))));
  resolved.set(info.key, r);
  return r;
}

// Ce qui fait narguer cette manette : la croix, si elle en a une et un stick pour bouger ; sinon, les boutons de secours
export function narguerAvec(g) {
  const info = padInfo(g);
  const bind = bindingsOf(info);
  if (!bind.n.some((b) => b.k === 'c') || (croixKnown(g) && !sansStick(g))) return bind.n;
  return [...bind.n.filter((b) => b.k !== 'c'), ...SECOURS[info.kind].filter((x) => !ACT_IDS.some((k) => bind[k].some((y) => same(x, y))))];
}
export const croixNargue = (g) => narguerAvec(g).some((b) => b.k === 'c');

export const bindVersion = () => version;
export const hasCustom = (info) => !!store()[info.key];

// Donne un bouton à une action. Un bouton ne sert qu'à une action : on le retire des autres.
export function bindTo(info, act, b, add) {
  const cur = bindingsOf(info);
  if (act === 'n' && DIRS.some((d) => cur[d.id].some((x) => pareil(x, b)))) b = CROIX; // une direction vaut toute la croix
  const e = { v: 2 };
  for (const k of ALL) e[k] = cur[k].slice();
  for (const k of ACT_IDS) if (k !== act) e[k] = e[k].filter((x) => !same(x, b));
  e[act] = add ? [...e[act].filter((x) => !same(x, b)), b].slice(-4) : [b];
  store()[info.key] = e;
  save();
}

export function resetBindings(info) {
  delete store()[info.key];
  save();
}

// ---- Lecture : remplit h (touches tenues du jeu) et m (état des menus) pour cette manette. h.n vaut 2 pour la danse de l'aura
export function readPad(g, h, m) {
  const info = padInfo(g);
  const bind = bindingsOf(info);
  const hats = hatsOf(g);
  const on = (list) => {
    for (const b of list) if (isOn(g, b, hats)) return true;
    return false;
  };
  // Le stick gauche fait toujours bouger (sauf si ces axes sont en fait la croix)
  const stick = !hats.has(0) && !hats.has(1);
  const ax = stick ? g.axes[0] || 0 : 0;
  const ay = stick ? g.axes[1] || 0 : 0;
  if (Math.abs(ax) > 0.5 || Math.abs(ay) > 0.5) vue(g).stick = true;
  // La croix : en combat elle nargue (vers le bas, la danse de l'aura) ; dans les menus elle navigue
  const nargue = narguerAvec(g);
  const croix = nargue.some((b) => b.k === 'c');
  const L = on(bind.l);
  const R = on(bind.r);
  const U = on(bind.u);
  const D = on(bind.d);
  h.l = +(ax < -0.5 || (L && !croix));
  h.r = +(ax > 0.5 || (R && !croix));
  h.u = +(ay < -0.5 || (U && !croix));
  h.d = +(ay > 0.5 || (D && !croix));
  h.j = +(h.u || on(bind.j));
  h.a = +on(bind.a);
  h.t = +on(bind.t);
  h.b = +on(bind.b);
  h.n = croix && D && bind.libres.includes('d') ? 2 : +on(nargue);
  // Menus : le bouton du bas (A) ou Frappe valide, celui de droite (B) revient, Pause met en pause
  const back = isOn(g, B(1), hats);
  m.left = ax < -0.5 || L;
  m.right = ax > 0.5 || R;
  m.up = ay < -0.5 || U;
  m.down = ay > 0.5 || D;
  m.ok = !back && (isOn(g, B(0), hats) || bind.a.some((b) => isOn(g, b, hats)));
  m.back = back;
  m.start = on(bind.p);
  return m;
}

// Le stick gauche tel quel (−1 à 1), pour déplacer la main de l'écran de choix ; null s'il n'y en a pas ou s'il est au repos
export function stickDe(g) {
  const hats = hatsOf(g);
  if (hats.has(0) || hats.has(1)) return null;
  const x = g.axes[0] || 0;
  const y = g.axes[1] || 0;
  return Math.hypot(x, y) > 0.24 ? { x, y } : null;
}

// Ce qui est enfoncé, action par action, pour l'écran de réglage
export function padLive(g) {
  const info = padInfo(g);
  const bind = bindingsOf(info);
  const hats = hatsOf(g);
  const acts = {};
  for (const k of ACT_IDS) acts[k] = (k === 'n' ? narguerAvec(g) : bind[k]).map((b) => isOn(g, b, hats));
  const h = {};
  const m = {};
  readPad(g, h, m);
  const stick = !hats.has(0) && !hats.has(1) && (Math.abs(g.axes[0] || 0) > 0.5 || Math.abs(g.axes[1] || 0) > 0.5);
  const croix = DIRS.some((d) => bind[d.id].some((b) => isOn(g, b, hats)));
  return { acts, bouge: !!(h.l || h.r || h.u || h.d), dir: { u: m.up, d: m.down, l: m.left, r: m.right }, dirChips: [stick, croix] };
}

// La croix marche-t-elle ? (manette standard, croix repérée, ou croix réglée à la main)
export function croixKnown(g) {
  const info = padInfo(g);
  if (info.kind === 'standard' || croixFound(g)) return true;
  return DIRS.some((d) => bindingsOf(info)[d.id].some((b) => b.k !== 'h' || b.i >= 0));
}

// ---- Noms des boutons
export function bindName(info, b) {
  if (b.k === 'c') return 'Croix';
  if (b.k === 'h') return `Croix ${ARROW[b.d]}`;
  if (b.k === 'b') {
    const list = info.kind === 'standard' ? NAMES[info.family] || NAMES.xbox : info.kind === 'bitdo' ? NAMES.bitdo : null;
    return (list && list[b.i]) || `Bouton ${b.i + 1}`;
  }
  const ax = b.s < 0 ? '←' : '→';
  const ay = b.s < 0 ? '↑' : '↓';
  if (info.kind === 'standard' && (b.i === 2 || b.i === 3)) return `Stick droit ${b.i === 2 ? ax : ay}`;
  if (info.kind === 'bitdo' && (b.i === 2 || b.i === 5)) return `Stick droit ${b.i === 2 ? ax : ay}`;
  if (b.r === -1) return `Gâchette (axe ${b.i + 1})`;
  return `Axe ${b.i + 1} ${b.s < 0 ? '−' : '+'}`;
}

function joinOr(a) {
  if (!a.length) return 'rien';
  if (a.length === 1) return a[0];
  return `${a.slice(0, -1).join(', ')} ou ${a[a.length - 1]}`;
}

export function namesOf(info, act, list = bindingsOf(info)[act]) {
  return [...new Set(list.map((b) => bindName(info, b)))];
}

// « Sauter : Y. Frapper : A, B, X ou RB… » pour l'écran titre
export function padSummary(g) {
  const info = padInfo(g);
  const parts = ACTIONS.map((a) => `${a.label} : ${joinOr(namesOf(info, a.id, a.id === 'n' ? narguerAvec(g) : undefined))}`);
  return { name: info.name, text: `${parts.join('. ')}.` };
}

// Nom des boutons « retour » et « pause » de cette manette, pour les consignes
export function padKeyNames(g) {
  const info = padInfo(g);
  return { back: bindName(info, B(1)), pause: namesOf(info, 'p')[0] || '' };
}

// ---- Capture : on attend que tout soit relâché, puis on prend le premier bouton, la première direction
// de croix ou le premier axe (gâchette, stick droit) qui bouge franchement. Le stick gauche sert toujours à bouger.
export function captureStart(g) {
  return { id: g.id, armed: false, rest: null };
}

export function captureStep(c, g) {
  if (!g || g.id !== c.id) return null;
  const hats = hatsOf(g);
  const pressed = g.buttons.findIndex((x) => x && (x.pressed || x.value > 0.5));
  if (!c.armed) {
    let busy = pressed >= 0;
    for (const i of hats) if (hatBits(g.axes[i])) busy = true;
    if (busy) return null;
    c.rest = Array.from(g.axes);
    c.armed = true;
    return null;
  }
  if (pressed >= 0) return B(pressed);
  for (let i = 0; i < g.axes.length; i++) {
    const v = g.axes[i];
    if (hats.has(i)) {
      const bits = hatBits(v);
      if (bits) return { k: 'h', i, d: bits & 1 ? 'u' : bits & 4 ? 'd' : bits & 8 ? 'l' : 'r' };
      continue;
    }
    if (i < 2) continue;
    const r = c.rest[i] || 0;
    if (Math.abs(v - r) > 0.6) {
      const b = { k: 'a', i, s: v > r ? 1 : -1 };
      const rr = Math.round(r);
      if (rr === 1 || rr === -1) b.r = rr;
      return b;
    }
  }
  return null;
}

// Textes de l'écran de réglage
export function padNote(info) {
  if (info.kind === 'standard') return 'Le navigateur la reconnaît : ses boutons sont déjà à leur place.';
  if (info.kind === 'bitdo') return 'Manette 8BitDo reliée en Bluetooth : boutons et croix réglés pour elle.';
  return 'Manette inconnue : essaie chaque bouton, et règle ceux qui ne vont pas.';
}
