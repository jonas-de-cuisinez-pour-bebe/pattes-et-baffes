# Fait d'un morceau (mp3, wav…) une boucle sans coupure pour le jeu : musiques/<nom>.m4a et ses repères dans js/boucles.js
#   python3 outils/boucle.py sauvegardes/musiques-sources/*.mp3
# Il cherche deux moments du morceau qui se ressemblent, à un nombre entier de mesures d'écart, et fond l'un dans l'autre.
import json, os, re, subprocess, sys, tempfile
import numpy as np

R = 44100
H = 512
RACINE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
CIBLE = -17.0  # volume perçu, le même pour tous (LUFS)
MARGE = int(0.1 * R)  # le raccord finit 0,1 s avant la fin : le petit décalage du codage ne s'entend pas


def lit(f):
    b = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-f', 'f32le', '-ac', '2', '-ar', str(R), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(b, np.float32).reshape(-1, 2).copy()


def volume(f):
    t = subprocess.run(['ffmpeg', '-i', f, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
    return float(re.findall(r'I:\s+(-?[\d.]+) LUFS', t)[-1]), float(re.findall(r'Peak:\s+(-?[\d.]+) dBFS', t)[-1])


def spectre(m):
    n = (len(m) - 2048) // H
    i = np.arange(2048)[None, :] + H * np.arange(n)[:, None]
    S = np.abs(np.fft.rfft(m[i] * np.hanning(2048), axis=1))
    bords = np.unique(np.geomspace(3, 750, 41).astype(int))
    return np.log1p(20 * np.stack([S[:, a:b].mean(1) for a, b in zip(bords, bords[1:])], 1))


def boucle(x):
    m = x.mean(1)
    B = spectre(m)
    fps = R / H
    flux = np.maximum(0, np.diff(B, axis=0)).sum(1)
    f0 = flux - np.convolve(flux, np.ones(43) / 43, 'same')
    ac = np.correlate(f0, f0, 'full')[len(f0) - 1:]
    lags = np.arange(int(fps * 60 / 180), int(fps * 60 / 85))
    score = [sum(ac[int(round(l * k))] for k in (1, 2, 4)) * np.exp(-0.5 * (np.log2(60 * fps / l / 125) / 0.6) ** 2) for l in lags]
    l0 = lags[int(np.argmax(score))]
    # Le temps précis, d'après trente-deux temps d'un coup
    fin = np.arange(l0 - 1, l0 + 1, 0.01)
    temps = fin[int(np.argmax([np.interp(l * 32, np.arange(len(ac)), ac) + np.interp(l * 16, np.arange(len(ac)), ac) for l in fin]))]
    # Le morceau ne doit pas être déjà en train de s'éteindre à la fin de la boucle
    rms = np.sqrt(np.convolve(m ** 2, np.ones(R) / R, 'same'))
    vif = np.nonzero(rms > 0.6 * np.median(rms))[0]
    dernier = int(vif[-1] / H) - int(1.2 * fps)
    N = (B - B.mean(1, keepdims=True)) / (B.std(1, keepdims=True) + 1e-6)
    W = int(1.6 * fps)
    best = (-9, 0, 0)
    for a in range(int(0.35 * fps) + W // 2, int(16 * fps), 4):
        for mes in range(8, 80):
            e = a + int(round(mes * 4 * temps))
            if e + W // 2 >= min(dernier, len(N)):
                break
            if e - a < 44 * fps:
                continue
            d = (N[a - W // 2:a + W // 2] * N[e - W // 2:e + W // 2]).mean()
            d += 0.0012 * (e - a) / fps + (0.03 if mes % 4 == 0 else 0)
            if d > best[0]:
                best = (d, a, e, mes)
    d, a, e, mes = best
    a *= H
    e *= H
    # Au plus juste : les deux ondes l'une sur l'autre
    w = int(0.4 * R)
    k = int(0.03 * R)
    A = m[a - w // 2:a + w // 2]
    F = m[e - w // 2 - k:e + w // 2 + k]
    c = np.correlate(F, A, 'valid') / np.sqrt(np.convolve(F ** 2, np.ones(w), 'valid') * (A ** 2).sum() + 1e-9)
    e += int(np.argmax(c)) - k
    return a, e, 60 * fps / temps, mes, float((N[a // H - W // 2:a // H + W // 2] * N[e // H - W // 2:e // H + W // 2]).mean())


repere = os.path.join(RACINE, 'js/boucles.js')
B = json.loads(re.search(r'\{.*\}', open(repere).read(), re.S).group()) if os.path.exists(repere) else {}
for f in sys.argv[1:]:
    nom = os.path.splitext(os.path.basename(f))[0]
    x = lit(f)
    a, e, bpm, mes, sim = boucle(x)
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
        ecrit(min(10 ** ((CIBLE - v) / 20), 10 ** ((-1 - p) / 20)))
        os.makedirs(os.path.join(RACINE, 'musiques'), exist_ok=True)
        s = os.path.join(RACINE, 'musiques', nom + '.m4a')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', t.name, '-map_metadata', '-1', '-c:a', 'aac', '-b:a', '80k', '-movflags', '+faststart', s], check=True)
    B[nom] = [round(a / R, 5), round((e - a) / R, 5)]
    print(f'{nom:8} {bpm:5.1f} bpm, {mes} mesures, boucle de {a / R:.2f} à {e / R:.2f} s, ressemblance {sim:.2f}, {volume(s)[0]:.1f} LUFS (source {v:.1f}), {os.path.getsize(s) // 1024} Ko', flush=True)
    corps = ',\n'.join(f'  "{k}": {json.dumps(v)}' for k, v in sorted(B.items()))
    open(repere, 'w').write('// Écrit par outils/boucle.py : où la boucle commence, et combien elle dure (en secondes)\nexport const BOUCLES = {\n' + corps + '\n};\n')
