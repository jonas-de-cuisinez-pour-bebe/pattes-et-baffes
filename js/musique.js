// Les musiques : un vrai morceau par monde (dossier musiques/), joué en boucle sans coupure.
// Le raccord est déjà fondu dans le fichier (outils/boucle.py) : il suffit de sauter de « a + dure » à « a ».
import { octets } from './pistes.js';
import { BOUCLES } from './boucles.js';

export function lecteur(ctx, sortie) {
  const prets = new Map(); // nom → promesse du son décodé ; deux au plus, un morceau décodé pèse une vingtaine de Mo
  let piste = null;
  let voulu = null;

  function charge(nom) {
    if (!prets.has(nom)) {
      const p = octets(nom).then((o) => ctx.decodeAudioData(o));
      p.catch(() => prets.delete(nom));
      prets.set(nom, p);
    }
    return prets.get(nom);
  }

  function arrete(t) {
    if (!piste) return;
    const { s, g } = piste;
    piste = null;
    g.gain.cancelScheduledValues(t);
    g.gain.setTargetAtTime(0, t, 0.2);
    s.stop(t + 1.5);
    s.onended = () => g.disconnect();
  }

  return {
    async change(nom) {
      voulu = nom;
      arrete(ctx.currentTime);
      if (!nom) return;
      let son;
      try {
        son = await charge(nom);
      } catch (e) {
        console.warn('Musique illisible', e);
        return;
      }
      if (voulu !== nom || piste) return; // on a changé d'écran entre-temps
      // On ne garde que le menu et le morceau en cours
      for (const k of prets.keys()) if (k !== nom && k !== 'menu') prets.delete(k);
      const [a, dure] = BOUCLES[nom];
      const s = ctx.createBufferSource();
      const g = ctx.createGain();
      s.buffer = son;
      s.loop = true;
      s.loopStart = a;
      s.loopEnd = a + dure;
      s.connect(g);
      g.connect(sortie);
      const t = ctx.currentTime + 0.05;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(1, t + 0.08);
      s.start(t);
      piste = { s, g };
    },
  };
}
