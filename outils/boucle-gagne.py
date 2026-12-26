# La musique de célébration : elle démarre un temps avant le grand départ du morceau, et tourne sur vingt mesures.
#   python3 outils/boucle-gagne.py source.mp3
# Le morceau est à 100 battements par minute pile, premier temps à zéro. js/celebre.js danse dessus.
import json, re, subprocess, sys, tempfile
import numpy as np
src = sys.argv[1]
sys.argv = ['boucle.py']
exec(open(__file__.replace('-gagne', '')).read())
TEMPS = 0.6
x = lit(src)[int(round((9.6 - TEMPS) * R)):]
a, e = int(TEMPS * R), int((TEMPS + 48) * R)
L = int(0.05 * R)
y = x[:e + int(0.3 * R)].copy()
q = np.linspace(0, np.pi / 2, L)[:, None]
z = e - MARGE
y[z - L:z] = x[z - L:z] * np.cos(q) + x[a - MARGE - L:a - MARGE] * np.sin(q)
y[z:] = x[a - MARGE:a - MARGE + len(y) - z]
with tempfile.NamedTemporaryFile(suffix='.wav') as t:
    def ecrit(g):
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '2', '-ar', str(R), '-i', '-', '-c:a', 'pcm_f32le', t.name], input=(y * g).astype(np.float32).tobytes(), check=True)
    ecrit(1)
    v, p = volume(t.name)
    ecrit(min(10 ** ((CIBLE + 1.5 - v) / 20), 10 ** ((-1 - p) / 20)))
    s = os.path.join(RACINE, 'musiques', 'gagne.m4a')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', t.name, '-map_metadata', '-1', '-c:a', 'aac', '-b:a', '80k', '-movflags', '+faststart', s], check=True)
B['gagne'] = [TEMPS, 48.0]
corps = ',\n'.join(f'  "{k}": {json.dumps(v)}' for k, v in sorted(B.items()))
open(repere, 'w').write('// Écrit par outils/boucle.py : où la boucle commence, et combien elle dure (en secondes)\nexport const BOUCLES = {\n' + corps + '\n};\n')
print(volume(s), os.path.getsize(s) // 1024, 'Ko')
