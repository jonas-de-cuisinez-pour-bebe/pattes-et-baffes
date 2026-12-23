// Vibrations : la bonne manette, au bon joueur, et rien si elle ne sait pas vibrer. node outils/test-vibrations.mjs
let bad = 0;
const ok = (c, m) => {
  console.log(`${c ? 'OK  ' : 'RATÉ'} ${m}`);
  if (!c) bad++;
};
const recu = [];
const pad = (index, moteur = true) => ({
  index, id: `Manette ${index}`, connected: true, mapping: 'standard', axes: [0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
  vibrationActuator: moteur ? { playEffect: (t, o) => { recu.push([index, t, o]); return Promise.resolve('complete'); } } : null,
});
let pads = [pad(0), pad(1)];
Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => pads }, configurable: true });
const input = await import('../js/input.js');
input.setHumains([0, 2], false);
input.pollPads();
input.vibre(2, 0.9, 2, 200);
ok(recu.length === 1 && recu[0][0] === 1 && recu[0][1] === 'dual-rumble', 'seule la manette du joueur touché vibre');
ok(recu[0][2].weakMagnitude === 1 && recu[0][2].duration === 200, 'la force reste entre 0 et 1');
input.vibre(1, 1, 1, 200);
ok(recu.length === 1, 'un joueur sans manette : rien');
input.setVibrations(false);
input.vibre(0, 1, 1, 200);
ok(recu.length === 1, 'vibrations coupées : rien');
input.setVibrations(true);
pads = [pad(0, false), { ...pad(1), vibrationActuator: { playEffect: () => Promise.reject(new Error('non')) } }];
input.pollPads();
input.vibre(0, 1, 1, 200);
input.vibre(2, 1, 1, 200);
await new Promise((r) => setTimeout(r, 20));
ok(true, 'une manette sans moteur, ou qui refuse, ne gêne pas le jeu');
console.log(bad ? `\n${bad} raté(s)` : '\nTout est bon');
process.exit(bad ? 1 : 0);
