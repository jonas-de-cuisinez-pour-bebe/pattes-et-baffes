// node outils/banc.mjs mesure [niveaux] [base]   temps d'une image à 4 joueurs, objets et effets, en 2940 x 1720
// node outils/banc.mjs photo niveau dossier [base] [x,y,recul] [avance] [persos]
import { ouvre } from './chrome.mjs';
import { writeFileSync } from 'node:fs';
const [mode, a, b = '', c2, d2, p2] = process.argv.slice(2);
const base = ['mesure', 'acoups', 'froids', 'tient'].includes(mode) ? b : c2 || '';
const c = await ouvre(`http://localhost:8783/outils/banc.html?base=${base}${process.env.Q ? '&' + process.env.Q : ''}`, { ratio: +(process.env.RATIO || 2) });
try {
  await c.attend('!!window.banc');
  if (mode === 'mesure') {
    const L = a && a !== 'tout' ? a.split(',') : await c.dit('banc.STAGES');
    console.log('chargement (modules, vue) ms', (await c.dit('banc.charge')).map(Math.round));
    for (const s of L) {
      const t = await c.dit(`banc.combat('${s}')`);
      const r = await c.dit('banc.mesure()');
      console.log(`${s.padEnd(9)} ${String(r.ms).padStart(6)} ms  max ${String(r.max).padStart(6)}  proc ${String(r.cpu).padStart(5)}  ${String(r.appels).padStart(4)} appels  ${(r.tri / 1000).toFixed(0).padStart(5)} k tri  entrée ${t.map(Math.round)} ms`, s === L[0] ? r.taille : '');
    }
  } else if (mode === 'acoups') {
    // Chaque image à part, dès la première : les plus lentes, et quand
    for (const s of a.split(',')) {
      const t = await c.dit(`banc.combat('${s}')`);
      console.log(s.padEnd(9), 'entrée', t.map(Math.round), 'pires', JSON.stringify(await c.dit(`banc.acoups(${+(process.env.N || 500)})`)));
    }
  } else if (mode === 'tient') {
    for (const s of a.split(',')) { await c.dit(`banc.combat('${s}')`); await c.dit('banc.mesure(60,2)'); console.log(s.padEnd(9), JSON.stringify(await c.dit(`banc.tient(${+(process.env.S || 12)})`))); }
  } else if (mode === 'froids') {
    // Les effets préparés trop tard : programmes créés pendant le combat
    for (const s of a.split(',')) { await c.dit(`banc.combat('${s}')`); console.log(s.padEnd(9), JSON.stringify(await c.dit('banc.froids(900)'))); }
  } else if (mode === 'crans') {
    // Ce que gagne chaque cran de la qualité automatique
    await c.dit(`banc.combat('${a}')`); await c.dit('banc.mesure(200)');
    for (let i = 0; i < 5; i++) console.log('cran', i, JSON.stringify(await c.dit(`import('/js/beau/allure.js').then(async ({ Allure }) => { const al = window.al ||= new Allure(banc.view); al.met(${i}); return banc.mesure(20); })`)));
  } else if (mode === 'profil') {
    await c.dit(`banc.combat('${a}')`); await c.dit('banc.mesure(200)');
    const T = [['tout', ''], ['sans poil', 'const L=view.actors.map(a=>[a.R.poil,...(a.R.poings||[]).map(p=>p.m)]).flat().filter(Boolean);L.forEach(m=>m.visible=false);return()=>L.forEach(m=>m.visible=true)'], ['sans ombre', 'view.key.castShadow=false;return()=>view.key.castShadow=true'], ['sans decor', 'const g=view.stageViews[view.stage.id].group;g.visible=false;return()=>g.visible=true'], ['sans mer', 'view.sea.visible=false;return()=>view.sea.visible=true'], ['sans halo', 'const h=view.rendu.U.halo,v=h.value;h.value=0;return()=>h.value=v'], ['finesse .6', 'const q=view.rendu.q;view.rendu.q=.6;view.resize();return()=>{view.rendu.q=q;view.resize()}'], ['tout2', '']];
    console.log(a, await c.dit(`banc.essais(${JSON.stringify(T)})`));
  } else if (mode === 'expose') {
    // node outils/banc.mjs expose niveau fichier.jpg base "x,y,recul" "ours:0:-0.8:0.3,renard"
    const L = p2.split(',').map((q, i) => { const [char, alt = 0, x = i * 1.5, faceY = 0.35, state = 'idle'] = q.split(':'); return { char, alt: +alt, x: +x, faceY: +faceY, state }; });
    await c.dit(`banc.expose('${a}', ${JSON.stringify(L)}, [${d2}])`);
    writeFileSync(b, Buffer.from(await c.dit(`banc.cliche(${+(process.env.LARGEUR || 1470)})`), 'base64'));
  } else {
    for (const s of a.split(',')) {
      await c.dit(`banc.combat('${s}'${p2 ? `, ${JSON.stringify(p2.split(','))}` : ''})`);
      if (d2 && d2 !== '-') await c.dit(`banc.cadre(${d2})`);
      await c.dit(`for(let i=0,n=${+(process.env.AVANCE ?? 200)};i<n;i++)banc.pas(i>n-50)`);
      writeFileSync(`${b}/${s}${base ? '-avant' : ''}${process.env.SUF || ''}.jpg`, Buffer.from(await c.dit(`banc.photo(8,${+(process.env.LARGEUR || 1470)})`), 'base64'));
    }
  }
} catch (e) { console.log(String(e.stack ?? e)); process.exitCode = 1; }
if (c.journal.length) console.log('--- console\n' + [...new Set(c.journal)].slice(0, 12).join('\n').slice(0, 6000));
c.ferme();
setTimeout(() => process.exit(), 600);
