# Une foule qui scande un nom : dix prises (cinq voix), quatre hauteurs chacune, un peu décalées, quatre fois de suite, avec les mains. Les prises v0.wav à v9.wav (ElevenLabs) ne sont pas gardées ici
import numpy as np, wave, subprocess, sys
SR=44100; G=sys.argv[1]; R=np.random.default_rng(7)
ids=['renard','ours','lapin','grenouille','chat','elephant','cochon','lion']
def lit(p):
    w=wave.open(p); return np.frombuffer(w.readframes(w.getnframes()),np.int16)/32768.
def seg(x):
    h=441; e=np.array([np.sqrt(np.mean(x[k:k+h]**2)) for k in range(0,len(x)-h,h)]); on=e>e.max()*0.06
    S=[];a=None;off=0
    for k,o in enumerate(on):
        if o:
            if a is None:a=k
            off=0;b=k
        elif a is not None:
            off+=1
            if off>14:
                if b-a>12:S.append((a,b))
                a=None
    if a is not None:S.append((a,b))
    assert len(S)==8
    return [x[max(0,a-15)*h:(b+18)*h] for a,b in S]
P=[seg(lit(f'v{i}.wav')) for i in range(10)]
def haut(x,r): return np.interp(np.arange(0,len(x)-1,r),np.arange(len(x)),x)
def mains(n):
    o=np.zeros(n)
    for _ in range(40):
        d=int(abs(R.normal(0.02,0.018))*SR); l=int(0.03*SR); b=R.normal(size=l)*np.exp(-np.arange(l)/(0.006*SR))
        b=np.convolve(b,np.ones(3)/3,'same'); o[d:d+l]+=b*R.uniform(.3,1)
    return o/np.abs(o).max()
for j,id in enumerate(ids):
    T=1.0; out=np.zeros(int((4*T+0.9)*SR))
    for c in range(4):
        z=np.zeros(int(1.5*SR))
        for i in range(10):
            for r in (0.93,1.0,1.08):
                x=haut(P[i][j],r*R.uniform(.985,1.015)); x=x/np.sqrt(np.mean(x**2)); d=int(np.clip(R.normal(.03,.008),0,.06)*SR)
                z[d:d+len(x)]+=x*R.uniform(.5,1)
        # Quatre meneurs, nets et devant : ce sont eux qui font comprendre le nom
        for i in (0,2,5,7):
            x=P[i][j]; x=x/np.sqrt(np.mean(x**2)); d=int(.03*SR); z[d:d+len(x)]+=x*16
        z/=np.abs(z).max(); a=int(c*T*SR); n=min(len(z),len(out)-a); out[a:a+n]+=z[:n]*(0.85+0.05*c)
        for f in (.5,.75):
            m=mains(int(.3*SR)); k=a+int((f*T+.03)*SR); n=min(len(m),len(out)-k); out[k:k+n]+=m[:n]*.14
    w=out.copy()                      # l'écho du stade
    for d,g in ((.031,.16),(.057,.12),(.089,.08)): k=int(d*SR); w[k:]+=out[:-k]*g
    w*=.9/np.abs(w).max(); f=int(.25*SR); w[-f:]*=np.linspace(1,0,f)
    o=wave.open(f'c-{id}.wav','w'); o.setnchannels(1); o.setsampwidth(2); o.setframerate(SR); o.writeframes((w*32767).astype(np.int16).tobytes()); o.close()
    subprocess.run(['ffmpeg','-y','-loglevel','error','-i',f'c-{id}.wav','-af','highpass=f=150,treble=g=5:f=3000','-c:a','aac','-b:a','80k',f'{G}/bruits/nom-{id}.m4a'],check=True)
