// Les effets spéciaux des cinématiques. Presque tout bouge dans la carte graphique, à partir de l'heure du film :
// on peut sauter à n'importe quel moment, et des milliers de morceaux ne coûtent presque rien.
import * as THREE from '../../vendor/three.module.min.js';

export const val = (value) => ({ value });
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const pas = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const mix = (a, b, k) => a + (b - a) * k;
export const sorti = (k) => 1 - (1 - clamp(k)) ** 3;
export const hasard = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

export const BRUIT = `
float h1(float n){return fract(sin(n*127.1)*43758.5453);}
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
vec2 h22(vec2 p){return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453);}
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float n2(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fbm(vec3 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*n3(p);p=p*2.03+7.1;a*=.5;}return s;}
float fbm2(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*n2(p);p=p*2.03+7.1;a*=.5;}return s;}`;

// ---------------------------------------------------------------- Étincelles, fumée, feux d'artifice
const G = new THREE.Color();
export class Nuee {
  constructor(n = 9000) {
    this.n = n;
    this.i = 0;
    const g = (this.g = new THREE.BufferGeometry());
    const at = (nom, t) => {
      const a = new THREE.BufferAttribute(new Float32Array(n * t), t);
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(nom, a);
      return a;
    };
    this.p = at('position', 3);
    this.v = at('v', 3);
    this.c = at('c', 3);
    this.d = at('d', 4); // naissance, durée, taille, frein
    this.e = at('e', 4); // gravité, sorte (0 lueur, 1 étincelle, 2 fumée, 3 crépite), taille finale, retard de traîne
    this.d.array.fill(-1e4);
    this.U = { T: val(0), H: val(900) };
    const m = new THREE.ShaderMaterial({
      uniforms: this.U, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `attribute vec3 v,c;attribute vec4 d,e;uniform float T,H;varying vec4 q;varying float s;
        void main(){float a=T-d.x-e.w,k=a/d.y;s=e.y;if(k<0.||k>1.){gl_Position=vec4(3.,3.,3.,1.);gl_PointSize=0.;q=vec4(0.);return;}
        float m=d.w>0.?(1.-exp(-d.w*a))/d.w:a;vec3 P=position+v*m;P.y-=.5*e.x*a*a;
        if(s==2.)P.xz+=vec2(sin(a*1.3+position.x*9.),cos(a*1.1+position.z*7.))*.12*a;
        float f=s==2.?smoothstep(0.,.12,k)*(1.-k)*(1.-k*.4):1.-k*k;
        if(s==3.)f*=k>.35?step(.45,fract(sin(dot(position.xy+v.xy,vec2(12.9,78.2))+floor(T*24.))*43758.5)):1.;
        vec4 M=modelViewMatrix*vec4(P,1.);gl_Position=projectionMatrix*M;
        gl_PointSize=min(mix(d.z,e.z,1.-(1.-k)*(1.-k))*H*projectionMatrix[1][1]*.5/max(.05,-M.z),H*.8);q=vec4(c,f);}`,
      fragmentShader: `varying vec4 q;varying float s;void main(){vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p);if(r>1.||q.a<=0.)discard;
        if(s==2.){float a=(1.-r);a*=a*q.a*.5;gl_FragColor=vec4(q.rgb*a,a);return;}
        float b=s==1.?exp(-r*9.)+.6*max(0.,1.-abs(p.x)*14.)*(1.-abs(p.y))+.6*max(0.,1.-abs(p.y)*14.)*(1.-abs(p.x)):exp(-r*5.);
        gl_FragColor=vec4(q.rgb*b*q.a*(1.-r),0.);}`,
    });
    this.o = new THREE.Points(g, m);
    this.o.frustumCulled = false;
    this.o.renderOrder = 8;
  }

  // o : x y z vx vy vz, vie, taille, fin, frein, g, sorte, coul, force (éclat HDR), t (naissance), retard
  emet(o) {
    const i = this.i;
    this.i = (i + 1) % this.n;
    this.p.array.set([o.x, o.y, o.z || 0], i * 3);
    this.v.array.set([o.vx || 0, o.vy || 0, o.vz || 0], i * 3);
    G.set(o.coul || '#ffffff');
    const f = o.force ?? 1;
    this.c.array.set([G.r * f, G.g * f, G.b * f], i * 3);
    this.d.array.set([o.t ?? this.U.T.value, o.vie || 1, o.taille || 0.2, o.frein || 0], i * 4);
    this.e.array.set([o.g || 0, o.sorte || 0, o.fin ?? o.taille ?? 0.2, o.retard || 0], i * 4);
    this.a = Math.min(this.a ?? i, i);
    this.b = Math.max(this.b ?? i, i);
  }

  // À appeler une fois par image : n'envoie que ce qui a changé
  envoie() {
    if (this.a === undefined) return;
    for (const A of [this.p, this.v, this.c, this.d, this.e]) {
      A.addUpdateRange(this.a * A.itemSize, (this.b - this.a + 1) * A.itemSize);
      A.needsUpdate = true;
    }
    this.a = this.b = undefined;
  }

  gerbe(n, x, y, z, o) {
    for (let i = 0; i < n; i++) {
      const u = Math.random() * 2 - 1;
      const a = Math.random() * Math.PI * 2;
      const w = Math.sqrt(1 - u * u);
      const v = o.v * (0.35 + 0.65 * Math.random());
      const plat = o.plat ?? 1;
      this.emet({ ...o, x, y, z, vx: Math.cos(a) * w * v, vy: (o.haut ? Math.abs(u) : u) * v * plat + (o.elan || 0), vz: Math.sin(a) * w * v, vie: o.vie * (0.5 + Math.random() * 0.5), taille: o.taille * (0.5 + Math.random()), fin: (o.fin ?? 0) * (0.6 + 0.8 * Math.random()), coul: Array.isArray(o.coul) ? o.coul[(Math.random() * o.coul.length) | 0] : o.coul });
    }
  }

  // Feu d'artifice en trois dimensions, avec ses traînées. forme : boule, anneau, patte, etoile, saule
  artifice(x, y, z, coul, forme = 'boule', R = 5, t = this.U.T.value) {
    const dirs = [];
    const tire = (a, b, c = 0) => dirs.push([a, b, c]);
    if (forme === 'patte') {
      const rond = (cx, cy, r, n) => { for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832; tire(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.9); } };
      rond(0, -0.3, 0.5, 26);
      rond(0, -0.3, 0.24, 10);
      for (const [a, b] of [[-0.78, 0.2], [-0.3, 0.66], [0.3, 0.66], [0.78, 0.2]]) rond(a, b, 0.2, 12);
    } else if (forme === 'etoile') {
      for (let i = 0; i < 70; i++) {
        const k = (i / 70) * 10;
        const j = Math.floor(k);
        const P = (m) => { const r = m % 2 ? 0.42 : 1; const a = (m * Math.PI) / 5 + Math.PI / 2; return [Math.cos(a) * r, Math.sin(a) * r]; };
        const [A, B] = [P(j), P(j + 1)];
        tire(mix(A[0], B[0], k - j), mix(A[1], B[1], k - j));
      }
    } else if (forme === 'anneau') {
      const i0 = Math.random() * 1.2 - 0.6;
      for (let i = 0; i < 46; i++) { const a = (i / 46) * 6.2832; tire(Math.cos(a), Math.sin(a) * Math.sin(i0), Math.sin(a) * Math.cos(i0)); }
      for (let i = 0; i < 30; i++) { const a = Math.random() * 6.28; const u = Math.random() * 2 - 1; const w = Math.sqrt(1 - u * u); tire(Math.cos(a) * w * 0.4, u * 0.4, Math.sin(a) * w * 0.4); }
    } else for (let i = 0; i < 84; i++) {
      const u = 1 - (2 * (i + 0.5)) / 84;
      const a = i * 2.39996;
      const w = Math.sqrt(1 - u * u);
      const k = forme === 'saule' ? 0.75 + 0.25 * Math.random() : 0.9 + 0.1 * Math.random();
      tire(Math.cos(a) * w * k, u * k, Math.sin(a) * w * k);
    }
    const saule = forme === 'saule';
    const fig = forme === 'patte' || forme === 'etoile';
    const frein = saule ? 1.1 : 2.2;
    for (const [a, b, c] of dirs) {
      const vie = (saule ? 2.6 : 1.5) * (0.8 + Math.random() * 0.4);
      const v = R * frein * (saule ? 0.8 : 1);
      const N = fig ? 3 : saule ? 9 : 6;
      for (let j = 0; j < N; j++) {
        this.emet({ x, y, z, vx: a * v, vy: b * v, vz: c * v, vie: vie - j * 0.05, taille: R * (0.135 - j * 0.01), fin: R * 0.03, frein, g: saule ? 2.4 : 0.9, sorte: j ? 0 : 3, coul: saule ? '#ffb040' : coul, force: (j ? 2.2 : 4) * (1 - j / (N + 1)), t, retard: j * (saule ? 0.06 : 0.04) });
      }
    }
    this.emet({ x, y, z, vie: 0.28, taille: R * 1.5, fin: R * 2.4, coul, force: 3, t });
    this.emet({ x, y, z, vie: 0.12, taille: R * 0.8, fin: R * 0.3, force: 14, t });
  }

  range() { this.g.dispose(); this.o.material.dispose(); }
}

// Morceaux rectangulaires répétés, animés par la carte graphique
function essaim(n, larg, haut, attrs, vs, fs, U, o = {}) {
  const b = new THREE.PlaneGeometry(larg, haut);
  const g = new THREE.InstancedBufferGeometry();
  g.index = b.index;
  g.attributes.position = b.attributes.position;
  g.attributes.uv = b.attributes.uv;
  g.instanceCount = n;
  for (const [k, t] of Object.entries(attrs)) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(n * t), t));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U, vertexShader: vs, fragmentShader: fs, side: THREE.DoubleSide, ...o }));
  m.frustumCulled = false;
  return m;
}

// ---------------------------------------------------------------- Confettis : canons au sol, puis pluie sans fin
export const FETE = ['#ffd400', '#ff3b30', '#2f7bff', '#23c45e', '#ff5fae', '#ffffff', '#ff8a1c', '#9b5cff'];
export function confettis(n, canons, debut, { L = 17, H = 13, prof = 12, z0 = -3 } = {}) {
  const U = { T: val(0), lum: val(1), dep: val(debut) };
  const m = essaim(n, 0.085, 0.15, { p0: 3, v0: 3, col: 3, s: 2 }, `
    attribute vec3 p0,v0,col;attribute vec2 s;uniform float T,dep;varying vec3 c;varying float l;varying float f;
    void main(){float a=T-dep-s.y;c=col;l=0.;f=0.;if(a<0.){gl_Position=vec4(3.);return;}
    float vt=.75+s.x*.9,e=1.7;vec3 P;float pose=0.;
    if(s.y<.4){P=p0+v0*(1.-exp(-e*a))/e;P.y-=vt*a*(1.-exp(-a*.8));if(P.y<.03){P.y=.02+s.x*.03;pose=1.;}}
    else{P=p0;P.y=${H.toFixed(1)}-mod(a*vt*1.3+s.x*3.,${H.toFixed(1)});}
    float q=pose>0.?s.x*40.:T*(3.+s.x*5.)+s.x*40.;
    P.x+=pose>0.?0.:sin(T*1.7+s.x*50.)*.3;
    float ca=cos(q),sa=sin(q),cb=cos(q*.63+s.x*9.),sb=sin(q*.63+s.x*9.);
    if(pose>0.){ca=0.;sa=1.;cb=1.;sb=0.;}
    vec3 k=position;k=vec3(k.x,k.y*ca,k.y*sa);k=vec3(k.x*cb+k.z*sb,k.y,k.z*cb-k.x*sb);
    k*=smoothstep(.7,2.4,length(cameraPosition-P));vec3 N=vec3(sb*ca,-sa,cb*ca);vec4 M=modelViewMatrix*vec4(P+k,1.);
    l=.3+.75*abs(N.y*.6+N.z*.6);f=pow(abs(dot(N,normalize(cameraPosition-P))),30.);
    gl_Position=projectionMatrix*M;}`, `varying vec3 c;varying float l,f;uniform float lum;void main(){gl_FragColor=vec4(c*l*lum*1.15+vec3(1.,.95,.8)*f*1.6*lum,1.);}`, U);
  const A = m.geometry.attributes;
  const nc = Math.floor(n * 0.55);
  for (let i = 0; i < n; i++) {
    const r = (k) => hasard(i * 7.3 + k);
    if (i < nc) {
      const [x, y, z, dx, dy, dz] = canons[i % canons.length];
      const v = 0.45 + r(1) * 0.75;
      A.p0.setXYZ(i, x, y, z);
      A.v0.setXYZ(i, (dx + (r(2) - 0.5) * 7) * v, (dy + (r(3) - 0.5) * 7) * v, (dz + (r(4) - 0.5) * 7) * v);
      A.s.setXY(i, r(5), r(6) * 0.35);
    } else {
      A.p0.setXYZ(i, (r(1) - 0.5) * L, 0, z0 + (r(2) - 0.5) * prof);
      A.s.setXY(i, r(5), 0.5 + r(6) * 6);
    }
    G.set(FETE[(r(7) * FETE.length) | 0]);
    A.col.setXYZ(i, G.r, G.g, G.b);
  }
  return m;
}

// ---------------------------------------------------------------- Pluie, ou débris qui défilent pendant la chute
export function pluie(n, { L = 16, H = 14, long = 0.55, larg = 0.012 } = {}) {
  const U = { ph: val(0), dir: val(new THREE.Vector3(0.12, -1, 0)), centre: val(new THREE.Vector3()), force: val(0.35), coul: val(new THREE.Color('#a9c4e8')), etire: val(1) };
  const m = essaim(n, larg, long, { s: 4 }, `
    attribute vec4 s;uniform float ph,etire;uniform vec3 dir,centre;varying float a;varying vec2 w;
    void main(){vec3 d=normalize(dir);vec3 B=vec3(${L.toFixed(1)},${H.toFixed(1)},${L.toFixed(1)});
    vec3 P=s.xyz*B+d*ph*(.8+s.w*.4);P=mod(P-centre+B*.5,B)-B*.5+centre;
    vec3 v=normalize(cameraPosition-P);vec3 r=normalize(cross(d,v));w=uv;
    float z=length(cameraPosition-P);a=smoothstep(.3,1.6,z)*(1.-smoothstep(9.,16.,z))*(.4+.6*s.w);
    gl_Position=projectionMatrix*viewMatrix*vec4(P+r*position.x*(1.+z*.12)+d*position.y*etire*(.6+.8*s.w),1.);}`,
  `varying float a;varying vec2 w;uniform float force;uniform vec3 coul;void main(){float e=1.-abs(w.x*2.-1.);gl_FragColor=vec4(coul*a*force*e*smoothstep(0.,.4,w.y)*smoothstep(1.,.7,w.y),0.);}`,
  U, { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
  const A = m.geometry.attributes.s;
  for (let i = 0; i < n; i++) A.setXYZW(i, hasard(i), hasard(i + 0.37), hasard(i + 0.71), hasard(i + 0.13));
  m.renderOrder = 7;
  return m;
}

// ---------------------------------------------------------------- Le sol mouillé qui reflète la scène
export class Sol {
  constructor(o = {}) {
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 0 });
    this.cam = new THREE.PerspectiveCamera();
    this.U = {
      refl: val(this.rt.texture), M: val(new THREE.Matrix4()), T: val(0), pluie: val(0), reflet: val(1), base: val(new THREE.Color(o.base || '#1b2029')), amb: val(new THREE.Color('#ffffff')),
      spot: val(new THREE.Vector4(0, 0, 3, 0)), spotC: val(new THREE.Color('#bcd4ff')), fiss: val(0), fissF: val(0), brume: val(new THREE.Color('#05070c')), loin: val(o.loin || 26),
      led: val(0), temps: val(0), rayon: val(o.rayon || 8.2), chaud: val(0),
    };
    this.o = new THREE.Mesh(new THREE.PlaneGeometry(160, 160).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      uniforms: this.U,
      vertexShader: 'varying vec3 P;varying vec4 q;uniform mat4 M;void main(){vec4 w=modelMatrix*vec4(position,1.);P=w.xyz;q=M*w;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: `${BRUIT}
      varying vec3 P;varying vec4 q;uniform sampler2D refl;uniform float T,pluie,reflet,fiss,fissF,loin,led,temps,rayon,chaud;uniform vec3 base,amb,spotC,brume;uniform vec4 spot;
      vec2 rond(vec2 p){vec2 r=vec2(0.);for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 c=floor(p)+vec2(i,j);float ph=T*1.6+h2(c)*7.;vec2 o=c+h22(c+floor(ph))*.8+.1-p;float l=length(o),t=fract(ph);
        r+=o/(l+1e-3)*sin((l-t*.8)*34.)*smoothstep(.13,0.,abs(l-t*.8))*(1.-t);}return r;}
      vec2 voro(vec2 x){vec2 n=floor(x),f=fract(x),mg,mr;float md=8.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j),r=g+h22(n+g)-f;float d=dot(r,r);if(d<md){md=d;mr=r;mg=g;}}
        float m=8.;for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){vec2 g=mg+vec2(i,j),r=g+h22(n+g)-f;if(dot(mr-r,mr-r)>1e-5)m=min(m,dot(.5*(mr+r),normalize(r-mr)));}return vec2(m,md);}
      vec3 pal(float k){k=fract(k)*5.;return k<1.?vec3(1.,.62,0.):k<2.?vec3(1.,.08,.2):k<3.?vec3(.6,.1,1.):k<4.?vec3(.05,.35,1.):vec3(0.,.85,.6);}
      void main(){vec2 p=P.xz;vec3 V=normalize(cameraPosition-P);float D=length(p);vec2 n=vec2(0.);vec3 c;float fl,eau;
      vec2 uv=q.xy/q.w;
      if(led<.5){
        eau=smoothstep(.40,.60,fbm2(p*.33+3.));
        if(pluie>0.)n=(rond(p*1.7)+rond(p*2.9+4.)*.6)*pluie;
        n+=(vec2(n2(p*3.+T*.4),n2(p*3.+9.-T*.3))-.5)*.25;
        float g=fbm2(p*2.6);vec2 t=abs(fract(p/2.4+vec2(floor(p.y/2.4)*.5,0.))-.5);float j=smoothstep(.485,.497,max(t.x,t.y));
        c=base*(.45+g*1.1)*(1.-j*.65)*mix(1.,.45,eau);fl=mix(.16,1.,eau)*(1.-j*.5);
      }else{
        vec2 k=p/1.15,ce=floor(k),t=abs(fract(k)-.5);float j=smoothstep(.44,.47,max(t.x,t.y)),b=floor(temps),x=fract(temps);
        float d=length(ce+.5);float mo=mod(floor(temps/8.),4.);float m;
        if(mo<1.)m=step(.45,h2(ce+b*1.7));else if(mo<2.)m=step(.6,fract((d-temps*2.)*.22));else if(mo<3.)m=mod(ce.x+ce.y+b,2.);else m=step(.55,fract((atan(ce.y+.5,ce.x+.5)/6.2832)*3.+d*.08-temps*.25));
        vec3 co=pal(h2(ce*.13+floor(b/2.))*.6+floor(b/4.)*.27);
        c=mix(vec3(.018,.016,.03),co*(.35+1.25*exp(-x*3.2)),m*(1.-j)*led)*step(D,rayon);c+=(1.-step(D,rayon))*vec3(.012,.01,.02);
        c+=vec3(1.,.75,.25)*3.*smoothstep(.09,.0,abs(D-rayon))*led;fl=.55*(1.-j);eau=.6;
      }
      float s=exp(-pow(length(p-spot.xy)/spot.z,2.)*1.6)*spot.w;
      c=c*(amb+spotC*s*2.2);
      vec3 r=vec3(0.);for(int i=0;i<5;i++){float a=(float(i)-2.)*.0035*(1.6-eau);r+=min(texture2D(refl,uv+n*.022+vec2(a*.4,a)).rgb,vec3(9.));}r/=5.;
      float fr=mix(.12,1.,pow(1.-max(0.,V.y),3.));
      c+=r*fr*fl*reflet;
      if(fissF>0.){vec2 w=voro(p*.85+vec2(n2(p*1.7),n2(p*1.7+5.))*.5);float m=1.-smoothstep(fiss*.55,fiss,D+n2(p*2.)*1.2);float e=smoothstep(.055,.0,w.x)*m;
        c=mix(c,vec3(.004),smoothstep(.10,.03,w.x)*m*.9);c+=e*mix(vec3(.5,.62,.9)*.5,vec3(3.4,.62,.03),chaud)*fissF*(.65+.5*n2(p*2.+T*1.4))*(1.-.6*D/max(fiss,.1));
        c+=vec3(1.,.13,.01)*chaud*fissF*.11*exp(-D*D/(fiss*fiss)*2.);}
      c=mix(c,brume,smoothstep(loin*.3,loin,D));
      gl_FragColor=vec4(c,1.);}`,
    }));
  }

  // Ce que voit une caméra placée sous le sol
  miroir(r, scene, cam, W, H) {
    const w = Math.max(2, Math.round(W * 0.5));
    const h = Math.max(2, Math.round(H * 0.5));
    if (this.rt.width !== w || this.rt.height !== h) this.rt.setSize(w, h);
    const c = this.cam;
    c.projectionMatrix.copy(cam.projectionMatrix);
    c.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
    const d = cam.getWorldDirection(new THREE.Vector3());
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
    c.position.set(cam.position.x, -cam.position.y, cam.position.z);
    c.up.set(up.x, -up.y, up.z).negate();
    c.lookAt(c.position.x + d.x, c.position.y - d.y, c.position.z + d.z);
    c.up.set(0, 1, 0);
    // L'image miroir est retournée de gauche à droite : on la remet à l'endroit dans la projection
    c.updateMatrixWorld();
    c.matrixWorldInverse.copy(c.matrixWorld).invert();
    this.U.M.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    this.o.visible = false;
    const vus = (this.sans || []).filter((o) => o.visible);
    for (const o of vus) o.visible = false;
    const ombre = r.shadowMap.autoUpdate;
    r.shadowMap.autoUpdate = false;
    r.setRenderTarget(this.rt);
    r.render(scene, c);
    r.shadowMap.autoUpdate = ombre;
    this.o.visible = true;
    for (const o of vus) o.visible = true;
  }

  range() { this.rt.dispose(); this.o.geometry.dispose(); this.o.material.dispose(); }
}

// ---------------------------------------------------------------- Le ciel : tempête, vitesse ou nuit de fête
export function ciel(fs, U) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(300, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: U,
    vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader: `${BRUIT}varying vec3 d;${fs}`,
  }));
  m.frustumCulled = false;
  m.renderOrder = -10;
  return m;
}
export const TEMPETE = `uniform float T,trou,ecl,tour;uniform vec3 ed,sombre,clair,lum;
void main(){vec3 v=normalize(d);float h=v.y;float a=atan(v.x,v.z)+tour*(1.4*h+T*.12);float r=length(v.xz);
vec3 p=vec3(cos(a)*r,h*1.3-T*.11*tour,sin(a)*r)*2.6;float n=fbm(p+fbm(p*1.7+T*.05)*.9);float m=fbm(p*2.2+4.);
vec3 c=mix(sombre,clair,smoothstep(.3,.75,n)*(.35+.65*smoothstep(-.7,.9,h)));c*=.7+.6*m;
float e=pow(max(0.,dot(v,normalize(ed))),3.);c+=vec3(.55,.7,1.)*ecl*(e*1.8+.16)*smoothstep(.25,.8,n);
float o=acos(clamp(h,-1.,1.))+(.5-n)*.35*step(.001,trou);float t=1.-smoothstep(trou*.35,trou,o);
c+=lum*(t*3.+.55*exp(-max(0.,o-trou*.5)*4.)*step(.001,trou));gl_FragColor=vec4(c,1.);}`;
export const NUIT = `uniform float T,feu,noirc;uniform vec3 feuC;
void main(){vec3 v=normalize(d);float h=max(v.y,0.);vec3 c=mix(vec3(.10,.03,.16),vec3(.006,.009,.035),smoothstep(0.,.55,h));
c+=vec3(.30,.07,.12)*exp(-h*9.);vec3 q=v*130.;vec3 i=floor(q);float s=h3(i);float g=smoothstep(.36,.0,length(fract(q)-.5));
c+=vec3(.85,.92,1.)*step(.992,s)*g*(1.2+1.2*sin(T*2.+s*900.))*smoothstep(.02,.3,h);
float w=fbm(vec3(v.x*2.2+T*.02,h*1.5,v.z*2.2));c+=mix(vec3(.02,.20,.20),vec3(.22,.03,.30),smoothstep(.15,.6,h))*pow(w,2.6)*1.6*smoothstep(.04,.25,h);
c+=feuC*feu*(.10+.25*exp(-h*2.));gl_FragColor=vec4(c*(1.-noirc),1.);}`;
// Fond de duel : des traits de vitesse, comme dans une bande dessinée
export const VITESSE = `uniform float T,sens,mode;uniform vec3 ca,cb;
void main(){vec3 v=normalize(d);float y=mode<.5?v.y*46.:atan(v.x,v.y)*26.;float i=floor(y);float s=h1(i+7.);
float x=mode<.5?atan(v.x,-v.z)*(1.2+s*2.4)+T*sens*(5.+s*9.):T*(3.+s*5.)-length(v.xy)*(4.+s*7.);
float k=smoothstep(.35,.95,n2(vec2(x,i*3.7)))*smoothstep(.5,.2,abs(fract(y)-.5));
vec3 c=mix(cb*.35,ca,k*k)*(.6+.8*s);c*=mode<.5?1.:smoothstep(.02,.5,length(v.xy));c+=ca*pow(k,6.)*2.2;gl_FragColor=vec4(c,1.);}`;

// ---------------------------------------------------------------- L'éclair
export class Foudre {
  constructor() {
    this.g = new THREE.BufferGeometry();
    this.a = new THREE.BufferAttribute(new Float32Array(260 * 12 * 3), 3);
    this.g.setAttribute('position', this.a);
    this.o = new THREE.Mesh(this.g, new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 13, 22), side: THREE.DoubleSide, fog: false, toneMapped: false }));
    this.o.frustumCulled = false;
    this.o.visible = false;
    this.t = -9;
  }

  frappe(T, x, y0, y1, z, graine = Math.random() * 99, large = 0.1) {
    let n = 0;
    let s = graine;
    const r = () => hasard((s += 1.37)) - 0.5;
    const trait = (ax, ay, bx, by, w, w2, N, prof) => {
      let [px, py] = [ax, ay];
      for (let i = 1; i <= N; i++) {
        const k = i / N;
        const amp = Math.hypot(bx - ax, by - ay) * 0.1 * Math.sin(k * Math.PI * 0.9 + 0.2);
        const qx = mix(ax, bx, k) + r() * amp * 2;
        const qy = mix(ay, by, k);
        const [u, v] = [mix(w, w2, (i - 1) / N), mix(w, w2, k)];
        if (n + 6 > this.a.count) return;
        for (const [X, Y] of [[px - u, py], [px + u, py], [qx + v, qy], [px - u, py], [qx + v, qy], [qx - v, qy]]) this.a.setXYZ(n++, X, Y, z);
        if (prof && r() > 0.18) trait(qx, qy, qx + r() * 14, qy - 3 - Math.abs(r()) * 9, v * 0.55, 0.005, 7, prof - 1);
        [px, py] = [qx, qy];
      }
    };
    trait(x + r() * 6, y0, x, y1, large, large * 0.6, 22, 2);
    this.g.setDrawRange(0, n);
    this.a.needsUpdate = true;
    this.t = T;
  }

  // Rend la force de l'éclair : deux battements, puis il s'éteint
  force(T) {
    const a = T - this.t;
    const f = a < 0 ? 0 : Math.max(Math.exp(-a * 9), a > 0.13 ? 0.7 * Math.exp(-(a - 0.13) * 5) : 0);
    this.o.visible = a >= 0 && a < 0.3 && !(a > 0.07 && a < 0.12);
    return f > 0.01 ? f : 0;
  }

  range() { this.g.dispose(); this.o.material.dispose(); }
}

// ---------------------------------------------------------------- Des lettres géantes, en relief
// Chaque lettre est une pile de tranches découpées dans la même image : du volume pour un seul appel de dessin.
export function lettres(mot, { face, cote, ampoules = false, haut = 2.2, prof = 0.7, use = false }) {
  const jete = [];
  const L = [];
  const N = 16;
  const police = "italic 900 400px 'Barlow Condensed','Arial Narrow',Impact,sans-serif";
  for (const [i, ch] of [...mot].entries()) {
    const c = document.createElement('canvas');
    const g = c.getContext('2d');
    g.font = police;
    const lw = Math.ceil(g.measureText(ch).width) + 90;
    c.width = lw;
    c.height = 420;
    g.font = police;
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.lineJoin = 'round';
    g.lineWidth = 20;
    g.strokeStyle = g.fillStyle = '#fff';
    g.strokeText(ch, lw / 2, 358);
    g.fillText(ch, lw / 2, 358);
    const alpha = new THREE.CanvasTexture(c);
    const f = document.createElement('canvas');
    f.width = lw;
    f.height = 420;
    const k = f.getContext('2d');
    k.fillStyle = cote;
    k.fillRect(0, 0, lw, 420);
    k.font = police;
    k.textAlign = 'center';
    k.textBaseline = 'alphabetic';
    const d = k.createLinearGradient(0, 60, 0, 370);
    face.forEach((v, j) => d.addColorStop(j / (face.length - 1), v));
    k.fillStyle = d;
    k.fillText(ch, lw / 2, 358);
    if (use) {
      // Pierre usée : éclats et fentes
      for (let j = 0; j < 90; j++) {
        k.fillStyle = `rgba(0,0,0,${0.1 + hasard(i * 9 + j) * 0.3})`;
        k.beginPath();
        k.arc(hasard(i + j * 1.7) * lw, hasard(i * 3 + j * 2.3) * 420, 1 + hasard(j * 5 + i) * 9, 0, 7);
        k.fill();
      }
      k.strokeStyle = 'rgba(0,0,0,.75)';
      for (let j = 0; j < 3; j++) {
        k.lineWidth = 2 + hasard(j + i) * 3;
        k.beginPath();
        let [x, y] = [hasard(i * 5 + j) * lw, 40];
        k.moveTo(x, y);
        while (y < 380) k.lineTo((x += (hasard(x + y) - 0.5) * 70), (y += 25 + hasard(y) * 40));
        k.stroke();
      }
    }
    const tex = new THREE.CanvasTexture(f);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    const geo = new THREE.PlaneGeometry(1, 1);
    const mat = new THREE.MeshBasicMaterial({ map: tex, alphaMap: alpha, alphaTest: 0.5, side: THREE.DoubleSide, fog: false });
    const m = new THREE.InstancedMesh(geo, mat, N);
    const e = haut / 300;
    const T = new THREE.Matrix4();
    for (let j = 0; j < N; j++) {
      const q = j / (N - 1);
      T.makeScale(lw * e * (j === N - 1 ? 0.985 : 1), 420 * e, 1).setPosition(0, 148 * e, (q - 0.5) * prof);
      m.setMatrixAt(j, T);
      const v = j === N - 1 ? 1 : 0.1 + 0.22 * q;
      m.setColorAt(j, new THREE.Color(v, v, v));
    }
    m.frustumCulled = false;
    const o = new THREE.Group();
    o.add(m);
    o.userData = { mat, l: (lw - 78) * e };
    // Des ampoules tout autour, comme une enseigne de fête foraine
    if (ampoules) {
      const px = g.getImageData(0, 0, lw, 420).data;
      const plein = (x, y) => x >= 0 && y >= 0 && x < lw && y < 420 && px[(Math.round(y) * lw + Math.round(x)) * 4 + 3] > 128;
      const P = [];
      for (let y = 20; y < 410; y += 4) for (let x = 6; x < lw - 6; x += 4) {
        if (!plein(x, y) || (plein(x - 13, y) && plein(x + 13, y) && plein(x, y - 13) && plein(x, y + 13))) continue;
        if (!plein(x - 6, y) || !plein(x + 6, y) || !plein(x, y - 6) || !plein(x, y + 6)) continue;
        if (P.some(([a, b]) => (a - x) ** 2 + (b - y) ** 2 < 24 * 24)) continue;
        P.push([x, y]);
      }
      const gb = new THREE.BufferGeometry();
      gb.setAttribute('position', new THREE.Float32BufferAttribute(P.flatMap(([x, y]) => [(x - lw / 2) * e, (358 - y) * e, prof / 2 + 0.05]), 3));
      gb.setAttribute('i', new THREE.Float32BufferAttribute(P.map((_, j) => j + i * 3), 1));
      const mb = new THREE.ShaderMaterial({
        uniforms: { b: val(0), H: val(900), f: val(0) }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
        vertexShader: 'attribute float i;uniform float b,H;varying float a;void main(){a=mod(i+floor(b*2.),3.)<1.?1.:.22;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=.2*H*projectionMatrix[1][1]*.5/-m.z;}',
        fragmentShader: 'varying float a;uniform float f;void main(){float r=length(gl_PointCoord*2.-1.);if(r>1.)discard;gl_FragColor=vec4(vec3(5.,3.6,1.7)*a*f*(smoothstep(.45,.3,r)+.25*(1.-r)),0.);}',
      });
      const pts = new THREE.Points(gb, mb);
      pts.frustumCulled = false;
      o.add(pts);
      o.userData.amp = mb.uniforms;
      jete.push(gb, mb);
    }
    jete.push(geo, mat, tex, alpha, m);
    L.push(o);
  }
  return { L, range: () => jete.forEach((x) => x.dispose()) };
}
// Range les lettres côte à côte, centrées. Rend la largeur.
export function aligne(L, esp = 0) {
  const l = L.reduce((s, o) => s + o.userData.l + esp, -esp);
  let x = -l / 2;
  for (const o of L) {
    o.position.x = x + o.userData.l / 2;
    x += o.userData.l + esp;
  }
  return l;
}

// ---------------------------------------------------------------- Projecteurs dans la fumée
export function faisceau(coul, r0 = 0.12, r1 = 1.5, long = 22) {
  const g = new THREE.CylinderGeometry(r1, r0, long, 28, 1, true).translate(0, long / 2, 0);
  const U = { c: val(new THREE.Color(coul)), f: val(1), T: val(0) };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    vertexShader: 'varying vec3 n,v,w;varying float k;void main(){k=uv.y;vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;n=normalize(mat3(modelMatrix)*normal);v=normalize(cameraPosition-p.xyz);gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `${BRUIT}varying vec3 n,v,w;varying float k;uniform vec3 c;uniform float f,T;void main(){float a=pow(abs(dot(normalize(n),normalize(v))),2.2);
      gl_FragColor=vec4(c*f*a*(1.-k)*(1.-k)*smoothstep(0.,.02,k)*(.55+.9*n3(w*.55+vec3(0.,-T*.5,T*.2))),0.);}`,
  }));
  m.frustumCulled = false;
  m.renderOrder = 6;
  m.range = () => { g.dispose(); m.material.dispose(); };
  return m;
}

// ---------------------------------------------------------------- La foule dans les gradins
function fond(L) {
  const P = [];
  const N = [];
  const B = [];
  const I = [];
  for (const [g, b, m] of L) {
    const q = g.applyMatrix4(m);
    const at = P.length / 3;
    P.push(...q.attributes.position.array);
    N.push(...q.attributes.normal.array);
    for (let i = 0; i < q.attributes.position.count; i++) B.push(b);
    for (const i of q.index.array) I.push(at + i);
    g.dispose();
  }
  return [P, N, B, I];
}
export function foule(places) {
  const M = (x, y, z, a, b = a, c = a, r = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, r)), new THREE.Vector3(a, b, c));
  const s = (n = 9, m = 6) => new THREE.SphereGeometry(1, n, m);
  // b : 0 corps, 1 et -1 les bras (ils se balancent), 2 les yeux
  const [P, N, B, I] = fond([
    [s(), 0, M(0, 0.42, 0, 0.34, 0.42, 0.3)], [s(10, 8), 0, M(0, 0.98, 0, 0.3)], [s(6, 4), 0, M(-0.2, 1.24, 0, 0.11)], [s(6, 4), 0, M(0.2, 1.24, 0, 0.11)],
    [s(6, 5), 1, M(0.36, 0.95, 0, 0.09, 0.3, 0.09, -0.35)], [s(6, 5), -1, M(-0.36, 0.95, 0, 0.09, 0.3, 0.09, 0.35)],
    [s(5, 4), 2, M(0.1, 1.02, 0.27, 0.035)], [s(5, 4), 2, M(-0.1, 1.02, 0.27, 0.035)],
  ]);
  const g = new THREE.InstancedBufferGeometry();
  g.setIndex(I);
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('b', new THREE.Float32BufferAttribute(B, 1));
  const n = places.length;
  const a = new Float32Array(n * 4);
  const c = new Float32Array(n * 4);
  const TEINTES = ['#e8742a', '#8a5a33', '#f6f3ef', '#55b748', '#6b6480', '#8f9db3', '#f4a7b9', '#e0a030', '#d8483a', '#3f8fe0'];
  places.forEach(([x, y, z, r], i) => {
    a.set([x, y, z, r], i * 4);
    G.set(TEINTES[(hasard(i * 3.1) * TEINTES.length) | 0]);
    c.set([G.r, G.g, G.b, hasard(i + 0.5)], i * 4);
  });
  g.setAttribute('a', new THREE.InstancedBufferAttribute(a, 4));
  g.setAttribute('c', new THREE.InstancedBufferAttribute(c, 4));
  g.instanceCount = n;
  const U = { temps: val(0), joie: val(1), lum: val(0), feu: val(0), feuC: val(new THREE.Color()), T: val(0) };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: `attribute float b;attribute vec4 a,c;uniform float temps,joie,T;varying vec3 n,q,w;
      void main(){float s=c.w;vec3 p=position;float u=abs(sin(3.14159*(temps+floor(s*3.)*.5*step(.6,s))));float j=joie*(.12+.5*s)*u;
      if(abs(b)==1.){float r=b*(.25+.5*sin(3.14159*temps+s*6.))*joie+b*(1.-joie)*1.1;vec2 o=vec2(b*.28,.7);vec2 d=p.xy-o;p.xy=o+vec2(d.x*cos(r)+d.y*sin(r),d.y*cos(r)-d.x*sin(r));}
      p.y*=1.+.08*(u-.5)*joie;p.y+=j;p*=.92+s*.25;float ca=cos(a.w),sa=sin(a.w);p=vec3(p.x*ca+p.z*sa,p.y,p.z*ca-p.x*sa);
      n=vec3(normal.x*ca+normal.z*sa,normal.y,normal.z*ca-normal.x*sa);q=b==2.?vec3(.01):c.rgb;w=p+a.xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader: `varying vec3 n,q,w;uniform float lum,feu,T;uniform vec3 feuC;void main(){vec3 N=normalize(n);float an=atan(w.x,w.z);
      float d=.35+.65*max(0.,dot(N,normalize(vec3(-w.x,9.,-w.z))));
      vec3 l=vec3(.55,.42,.75)*d*.55;
      l+=vec3(1.6,.9,.25)*d*pow(.5+.5*sin(an*3.+T*1.9),6.)+vec3(1.4,.15,.5)*d*pow(.5+.5*sin(an*2.-T*1.4+2.),6.)+vec3(.15,.55,1.6)*d*pow(.5+.5*sin(an*4.+T*1.1+4.),8.);
      gl_FragColor=vec4(q*(l*lum+vec3(.018,.02,.05)+feuC*feu*.5*max(0.,N.y+.3)),1.);}`,
  }));
  m.frustumCulled = false;
  m.range = () => { g.dispose(); m.material.dispose(); };
  return m;
}
