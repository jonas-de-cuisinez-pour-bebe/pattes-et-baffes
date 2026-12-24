# Monte le son des cinématiques à partir des morceaux d'origine (sauvegardes/cinematiques-sources) :
#   python3 outils/cinematiques.py
# Les grands coups doivent tomber pile sur les images : voir T dans js/cine/chute.js et js/cine/fete.js.
import os, re, subprocess, tempfile
import numpy as np

R = 44100
ICI = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SRC = os.path.join(ICI, 'sauvegardes/cinematiques-sources')


def lit(nom):
    b = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(SRC, nom + '.mp3'), '-f', 'f32le', '-ac', '2', '-ar', str(R), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(b, np.float32).reshape(-1, 2).copy()


def attaque(x, t, large=0.3):
    """Le début du coup autour de t : quand le son dépasse le tiers de sa pointe."""
    m = np.abs(x[int((t - large) * R):int((t + large) * R)]).max(1)
    e = np.maximum.reduceat(m, np.arange(0, len(m), 110))
    return t - large + int(np.argmax(e > 0.38 * e.max() + 0.62 * e[:20].mean())) * 110 / R


def temps_fort(x, t, tempo, debut, fin):
    """Le temps le plus proche de t, d'après la grosse caisse entre debut et fin."""
    import numpy.fft as F
    m = x[int(debut * R):int(fin * R)].mean(1)
    S = F.rfft(m)
    S[int(140 * len(m) / R):] = 0
    e = np.abs(F.irfft(S, len(m)))[:len(m) // 110 * 110].reshape(-1, 110).max(1)
    d = np.maximum(0, np.diff(e))
    pas = 60 / tempo * R / 110
    i = np.arange(len(d))
    note = [d[(i - k) % pas < 3].sum() for k in np.arange(0, pas, 0.5)]
    p0 = debut + np.argmax(note) * 0.5 * 110 / R
    return p0 + round((t - p0) * tempo / 60) * 60 / tempo


def colle(morceaux, fin):
    """morceaux : (son, temps source, temps dans le film, fondu d'entrée, fin dans le film, fondu de sortie)"""
    out = np.zeros((int(fin * R), 2), np.float32)
    for x, src, film, fe, stop, fs in morceaux:
        n = int((stop - film) * R)
        y = x[int(src * R):int(src * R) + n].copy()
        a, b = int(fe * R), int(fs * R)
        if a: y[:a] *= np.sin(np.linspace(0, np.pi / 2, a))[:, None]
        if b: y[len(y) - b:] *= np.cos(np.linspace(0, np.pi / 2, b))[:, None]
        i = int(film * R)
        y = y[:len(out) - i]
        out[i:i + len(y)] += y
    return out


def ecrit(x, nom, cible, dossier='musiques', debit='128k'):
    with tempfile.NamedTemporaryFile(suffix='.raw') as t:
        x.astype(np.float32).tofile(t.name)
        brut = ['-f', 'f32le', '-ac', '2', '-ar', str(R), '-i', t.name]
        s = subprocess.run(['ffmpeg', *brut, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
        v = float(re.findall(r'I:\s+(-?[\d.]+) LUFS', s)[-1])
        g = cible - v
        f = os.path.join(ICI, dossier, nom + '.m4a')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', *brut, '-af', f'volume={g}dB,alimiter=limit=0.94:level=0', '-c:a', 'aac', '-b:a', debit, '-movflags', '+faststart', f], check=True)
    print(f'{nom} : {len(x) / R:.2f} s, {v:.1f} -> {cible} LUFS, {os.path.getsize(f) // 1024} Ko')


if __name__ == '__main__':
    x = lit('chute')
    a, b = attaque(x, 6.8), attaque(x, 22.5)
    IMPACT, TITRE = 5.5, 12.3
    ecrit(colle([(x, a - IMPACT, 0, 0.6, 10.4, 1.4), (x, b - TITRE + 9.2, 9.2, 1.2, TITRE + 27, 3)], TITRE + 27), 'chute', -15.5)
    print(f'  coups d origine : {a:.3f} {b:.3f}')
    x = lit('victoire')
    c, d = 7.80, attaque(x, 21.42)  # le premier coup est mou : mesuré sur les graves
    e, f = (temps_fort(x, t, 140, 36, 76) - 0.1 for t in (35.23, 76.37))  # la note du peigne tombe 0,1 s après l'attaque
    COUP, BOUM, MES = 4.0, 10.0, 240 / 140
    y = colle([(x, c - COUP, 0, 0.05, 6.6, 1.8), (x, d - BOUM + 5.0, 5.0, 1.4, BOUM + 0.01, 0.01), (x, e, BOUM, 0, BOUM + 24 * MES + 0.2, 0.01)], BOUM + 24 * MES + 0.2)
    k = int(0.012 * R)  # le retour au début de la fête, sans clic
    i, j = int((BOUM + 24 * MES) * R), int(BOUM * R)
    w = np.linspace(0, 1, k)[:, None]
    y[i - k:i] = y[i - k:i] * (1 - w) + y[j - k:j] * w
    y[i:] = y[j:j + len(y) - i]
    ecrit(y, 'victoire', -13.5)
    print(f'  coups d origine : {c:.3f} {d:.3f} {e:.3f} {f:.3f} ; mesures de {MES:.4f} s : {(f - e) / MES:.3f}')
    for nom, vol in (('foule', -20), ('pluie', -26), ('foudre', -17), ('artifice', -20)):
        s = lit(nom)
        if nom == 'foule':
            s = colle([(s, 0.0, 0, 0, 9, 3)], 9)
        ecrit(s, nom, vol, 'bruits', '96k')
