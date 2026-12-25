// Les matières du jeu : neige, glace, roche, bois, écorce, feuillage, tissu… Rien à télécharger : la carte
// graphique les calcule une fois au démarrage, dans une pile de textures qui se répètent sans couture.
// Chaque point du décor porte le numéro de sa matière (attribut « mati », posé par merge dans formes.js) ;
// un seul matériau peint donc tout un niveau d'un coup.

import * as THREE from '../../vendor/three.module.min.js';

export const G = { lisse: 0, neige: 1, glace: 2, roche: 3, bois: 4, ecorce: 5, feuille: 6, tissu: 7, papier: 8, herbe: 9, terre: 10, pierre: 11, metal: 12, peau: 13, tuile: 14, lave: 15, satin: 16, poil: 17 };
const N = 18;
const T = 512;

// [répétitions par mètre, force du relief, force de la teinte, rugosité]  [écart de rugosité, métal, reçoit la neige ou la mousse, velouté]
const REGL = [
  [1.1, 0, 0, 0.50, 0, 0, 0.0, 0], // lisse : aucun grain
  [0.30, 0.95, 0.16, 0.86, 0.25, 0, 0.0, 0.5], // neige
  [0.34, 0.45, 0.55, 0.20, 0.45, 0, 0.9, 0], // glace
  [0.36, 1.05, 0.62, 0.90, 0.20, 0, 1.0, 0], // roche
  [0.62, 0.60, 0.55, 0.72, 0.30, 0, 0.8, 0], // bois
  [0.75, 1.15, 0.70, 0.92, 0.15, 0, 0.8, 0], // écorce
  [1.1, 0.75, 0.60, 0.78, 0.25, 0, 0.72, 0.6], // feuillage
  [1.6, 0, 0, 0.92, 0, 0, 0.0, 0.7], // tissu : lisse et mat
  [0.45, 0, 0, 0.30, 0, 0, 0.0, 0], // papier brillant, laque, plastique
  [0.80, 0.80, 0.55, 0.92, 0.10, 0, 0.5, 0.6], // herbe
  [0.55, 0.60, 0.35, 0.95, 0.10, 0, 0.6, 0], // terre, sable
  [0.55, 0.60, 0.36, 0.84, 0.25, 0, 0.7, 0], // pierre taillée
  [0.90, 0, 0, 0.32, 0, 0.8, 0.0, 0], // métal : lisse, il ne vit que par ses reflets
  [1.5, 0, 0, 0.62, 0, 0, 0.0, 0.3], // peau : lisse
  [0.60, 1.0, 0.45, 0.75, 0.20, 0, 1.0, 0], // tuiles
  [0.32, 1.2, 0.60, 0.80, 0.35, 0, 0.0, 0], // lave froide
  [0.70, 0, 0, 0.38, 0, 0, 0.0, 0.9], // satin
  [1.0, 0, 0, 0.75, 0, 0, 0.0, 0.6], // poil court : lisse aussi, seuls les brins de l'ours font du poil
];

const FAIT = /* glsl */ `
precision highp float;
uniform float genre;
in vec2 uvq; out vec4 sortie;
#define TAU 6.2831853
vec2 h2(vec2 p){ p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))); return fract(sin(p)*43758.5453); }
float gn(vec2 p, vec2 n){ vec2 i=floor(p), f=fract(p), u=f*f*f*(f*(f*6.-15.)+10.);
  #define C(o) dot(h2(mod(i+o,n))*2.-1., f-o)
  return mix(mix(C(vec2(0,0)),C(vec2(1,0)),u.x),mix(C(vec2(0,1)),C(vec2(1,1)),u.x),u.y); }
float fbm(vec2 u, vec2 n, int o){ float s=0.,a=.5; for(int i=0;i<o;i++){ s+=a*gn(u*n+float(i)*vec2(3.,7.),n); n*=2.; a*=.5; } return s; }
float crete(vec2 u, vec2 n, int o){ float s=0.,a=.5; for(int i=0;i<o;i++){ float v=1.-abs(gn(u*n+float(i)*vec2(5.,2.),n))*2.2; s+=a*v*v; n*=2.; a*=.5; } return s; }
// distance au plus proche, à la frontière, tirage de la cellule
vec3 vor(vec2 u, vec2 n, float j){ vec2 p=u*n, i=floor(p), f=fract(p); float a=9.,b=9.,k=0.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y), o=h2(mod(i+g,n)); vec2 r=g+.5+(o-.5)*j-f; float d=dot(r,r); if(d<a){ b=a; a=d; k=o.x; } else if(d<b) b=d; }
  a=sqrt(a); b=sqrt(b); return vec3(a,b-a,k); }
// rend la hauteur, la teinte (autour de .5) et la rugosité (autour de .5)
vec3 mati(vec2 u){
  int g=int(genre+.5);
  if(g==0){ float f=fbm(u,vec2(40.),3); return vec3(f*.35,.5+f*.5,.5+fbm(u,vec2(9.),4)); }
  if(g==1){ float d=fbm(u,vec2(3.),5), m=fbm(u,vec2(17.),3), v=vor(u,vec2(70.),1.).x; float e=vor(u,vec2(130.),1.).z;
    return vec3(d*1.5+m*.35-v*.07, .5+d*.7-(v-.4)*.12, .55-step(.965,e)*.55); }
  if(g==2){ vec2 w=u+vec2(gn(u*3.,vec2(3.)),gn(u*3.+2.,vec2(3.)))*.16; float f=fbm(u,vec2(4.),5), st=fbm(w,vec2(3.,14.),4);
    float a1=abs(gn(w*vec2(3.,2.),vec2(3.,2.))), a2=abs(gn(w*vec2(5.,7.)+1.3,vec2(5.,7.)));
    float fi=(1.-smoothstep(0.,.022,a1))*smoothstep(-.12,.12,f), fj=(1.-smoothstep(0.,.03,a2))*.45*smoothstep(-.02,.2,st);
    vec3 v=vor(u,vec2(38.),1.); float bu=smoothstep(.22,.1,v.x)*step(.86,v.z);
    return vec3(f*1.3+st*.5-fi*.10, .47+f*.75+st*.45+fi*.3+fj*.22+bu*.18, .32+f*.6+st*.5+fi*.35); }
  if(g==3){ vec2 w=u+vec2(gn(u*5.,vec2(5.)),gn(u*5.+3.,vec2(5.)))*.07; float c=crete(w,vec2(3.),5), f=fbm(u,vec2(9.),5); vec3 v=vor(w,vec2(5.),1.);
    float fe=smoothstep(.0,.13,v.y); return vec3(c*.9+f*.8+fe*.35+v.z*.3, .28+c*.2+f*.55+fe*.14+(v.z-.5)*.12, .5+f*.6); }
  if(g==4){ float o=gn(u*vec2(5.,2.),vec2(5.,2.))*.5; float r=u.x*7.+o*1.4; float c=abs(fract(r)-.5)*2.; float f=fbm(u,vec2(70.,3.),4), l=fbm(u,vec2(5.,2.),3);
    vec3 n=vor(u+vec2(o*.05,0.),vec2(3.,2.),1.); float no=smoothstep(.12,.04,n.x*vec2(1.).x)*step(.6,n.z);
    return vec3(f*.9-smoothstep(.75,1.,c)*.18-no*.3, .5+f*.75+l*.5-smoothstep(.55,1.,c)*.2-no*.35, .5+f*.8); }
  if(g==5){ vec2 w=u+vec2(gn(u*vec2(6.,3.),vec2(6.,3.)),0.)*.07; vec3 v=vor(w,vec2(9.,3.),1.); float f=fbm(w,vec2(22.,8.),4), p=smoothstep(0.,.32,v.y);
    return vec3(p*1.1+f*.8, .22+p*.3+f*.6+(v.z-.5)*.12, .6+f*.4); }
  if(g==6){ vec3 v=vor(u,vec2(15.),1.), q=vor(u+.37,vec2(29.),1.); float f=fbm(u,vec2(4.),4); 
    return vec3((1.-v.x)*.7+(1.-q.x)*.35, .3+(1.-v.x)*.26+(v.z-.5)*.32+f*.5+(q.z-.5)*.12, .4+v.z*.3); }
  if(g==7){ vec2 p=u*vec2(26.); float ch=step(.5,fract(p.x*.5)); vec2 q=vec2(fract(p.x)-.5,fract(p.y+abs(fract(p.x)-.5)*1.1*1.)-.5); float m=1.-smoothstep(.1,.62,length(q*vec2(1.25,1.))); float f=fbm(u,vec2(60.),3);
    return vec3(m*.5+f*.25, .36+m*.26+f*.5, .5); }
  if(g==8){ float f=crete(u,vec2(3.),2), m=fbm(u,vec2(30.),2); vec3 v=vor(u,vec2(3.),1.); return vec3(f*.7+v.x*.5+m*.03,.5+fbm(u,vec2(3.),2)*.5,.4+m*.7); }
  if(g==9){ float b=fbm(u,vec2(60.,11.),3), c=fbm(u+.3,vec2(38.,16.),3), f=fbm(u,vec2(4.),4); vec3 v=vor(u,vec2(20.,9.),1.); return vec3(b*1.1+c*.7+(1.-v.x)*.3,.42+b*.7+f*.6+(v.z-.5)*.22,.6); }
  if(g==10){ float f=fbm(u,vec2(5.),5), r=sin((u.y*11.+gn(u*4.,vec2(4.))*1.1)*TAU)*.5; vec3 v=vor(u,vec2(80.),1.); vec3 q=vor(u,vec2(17.),1.); float cail=smoothstep(.3,.12,q.x)*step(.8,q.z);
    return vec3(f*.8+r*.10-v.x*.10+cail*.3,.5+f*.7+r*.05+(v.z-.5)*.22+cail*.12,.55+f*.2); }
  if(g==11){ float f=fbm(u,vec2(7.),6); vec3 v=vor(u,vec2(26.),1.), q=vor(u,vec2(5.),1.); float tr=smoothstep(.2,.08,v.x)*step(.66,v.z); 
    return vec3(f*.9-tr*.22,.5+f*.75-tr*.24+(q.z-.5)*.1,.5+f*.7); }
  if(g==12){ vec3 v=vor(u,vec2(9.),.9); float f=fbm(u,vec2(80.,6.),3); return vec3(v.x*.5+f*.12,.5+f*.5,.45+fbm(u,vec2(6.),4)); }
  if(g==13){ vec3 v=vor(u,vec2(34.),1.); float f=fbm(u,vec2(7.),4); return vec3(smoothstep(0.,.35,v.y)*.35+f*.4,.48+f*.6+(v.z-.5)*.1,.45+v.z*.2); }
  if(g==14){ vec2 p=u*vec2(8.,8.); float r=floor(p.y); p.x+=mod(r,2.)*.5; vec2 f=fract(p); float k=h2(mod(floor(p),vec2(8.))).x; float b=smoothstep(.5,.42,abs(f.x-.5))*smoothstep(0.,.16,f.y); 
    return vec3(b*.5+(1.-f.y)*.65+fbm(u,vec2(20.),3)*.25,.34+b*.16+(k-.5)*.35+fbm(u,vec2(14.),3)*.5,.5+k*.2); }
  if(g==17){ vec2 w=u+vec2(gn(u*4.,vec2(4.)),gn(u*4.+2.,vec2(4.)))*.05; float b=fbm(w,vec2(52.,8.),3), c=fbm(w+.4,vec2(24.,5.),3), f=fbm(u,vec2(5.),3); return vec3(b*1.2+c*1.1,.46+b*.75+c*.5+f*.35,.55+b*.3); }
  if(g==16){ float f=fbm(u,vec2(3.,2.),3), l=gn(u*vec2(200.,3.),vec2(200.,3.)); return vec3(f*1.1+l*.03,.5+l*.3+f*.2,.5+f*.5); }
  vec2 w=u+vec2(fbm(u,vec2(3.),3),fbm(u+.5,vec2(3.),3))*.22; float c=crete(w,vec2(2.,5.),4); float f=fbm(u,vec2(16.),4); return vec3(c*1.2+f*.4,.3+c*.25+f*.5,.5+f*.6);
}
void main(){
  float e=1./${T}.; vec3 a=mati(uvq), b=mati(uvq+vec2(e,0.)), c=mati(uvq+vec2(0.,e));
  vec2 n=vec2(a.x-b.x,a.x-c.x)*${(T / 28).toFixed(1)};
  n/=sqrt(1.+dot(n,n));
  sortie=vec4(n*.5+.5,clamp(a.y,0.,1.),clamp(a.z,0.,1.));
}`;

// Ce que tous les matériaux partagent : les matières, l'ombre ambiante du niveau, le dépôt (neige, mousse…)
const vide = new THREE.Data3DTexture(new Uint8Array(4), 1, 1, 1);
vide.needsUpdate = true;
export const COMMUN = {
  tMati: { value: null },
  tVol: { value: vide },
  volA: { value: new THREE.Vector3() },
  volB: { value: new THREE.Vector3(1, 1, 1) },
  volF: { value: new THREE.Vector3(0, 0, 0) }, // force de l'ombre ambiante, du rebond, dessous
  depot: { value: new THREE.Vector4(1, 1, 1, 0) }, // couleur, force
  tempsM: { value: 0 },
};

export function prepareMatieres(r) {
  if (COMMUN.tMati.value) return;
  const rt = new THREE.WebGLArrayRenderTarget(T, T, N, { depthBuffer: false });
  Object.assign(rt.texture, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, anisotropy: 4, colorSpace: THREE.NoColorSpace });
  const m = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: { genre: { value: 0 } },
    vertexShader: 'in vec3 position;out vec2 uvq;void main(){uvq=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: FAIT,
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const q = new THREE.Mesh(g, m);
  q.frustumCulled = false;
  const cam = new THREE.Camera();
  const av = r.getRenderTarget();
  for (let k = 0; k < N; k++) {
    if (k === N - 1) rt.texture.generateMipmaps = true; // une seule fois, quand tout est peint
    m.uniforms.genre.value = k;
    r.setRenderTarget(rt, k);
    r.render(q, cam);
  }
  r.setRenderTarget(av);
  m.dispose();
  g.dispose();
  COMMUN.tMati.value = rt.texture;
}

const nb = (v) => (Number.isInteger(v) ? v + '.' : String(v));
const TAB1 = `const vec4 RA[${N}]=vec4[${N}](${REGL.map((q) => `vec4(${q.slice(0, 4).map(nb)})`)});`;
const TAB2 = `const vec4 RB[${N}]=vec4[${N}](${REGL.map((q) => `vec4(${q.slice(4).map(nb)})`)});`;

export const VOLUME = /* glsl */ `
uniform highp sampler3D tVol; uniform vec3 volA, volB, volF;
vec4 voisin(vec3 p, vec3 n){
  vec3 q=(p+n*.42-volA)*volB, d=(p+n*1.35-volA)*volB;
  vec4 a=texture(tVol,q), b=textureLod(tVol,d,2.);
  vec3 e=min(d,1.-d); float dans=clamp(min(e.x,min(e.y,e.z))*12.,0.,1.);
  float o=clamp(max(a.a-.22,0.)*1.5+max(b.a-.06,0.)*1.5,0.,1.)*dans;
  return vec4((a.rgb+b.rgb)/max(a.a+b.a,.04),o);
}`;

// Contrôle : ?matieres montre chaque matière en fausse couleur (gris : lisse)
const FAUX = typeof location !== 'undefined' && new URLSearchParams(location.search).has('matieres')
  ? `{ vec3 fc=cou==1.?vec3(1.):cou==2.?vec3(0.,1.,1.):cou==3.?vec3(1.,0.,0.):cou==4.?vec3(1.,.5,0.):cou==5.?vec3(.35,.15,0.):cou==6.?vec3(0.,1.,0.):cou==9.?vec3(0.,.35,0.):cou==10.?vec3(1.,1.,0.):cou==11.?vec3(1.,0.,1.):cou==12.?vec3(0.,0.,1.):cou==14.?vec3(.5,0.,.5):cou==15.?vec3(.5,0.,0.):vec3(.35); diffuseColor.rgb=fc; }` : '';

// Greffe les matières sur un matériau standard. o.propre : matière unique au lieu de l'attribut
export function greffe(m, o = {}) {
  const propre = o.genre === undefined ? null : typeof o.genre === 'string' ? G[o.genre] : o.genre;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, COMMUN);
    if (o.uni) s.uniforms.uMat = { value: new THREE.Vector2(propre || 0, o.echelle || 1) };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
${TAB1}
${TAB2}
${o.uni ? 'uniform vec2 uMat;' : ''}
attribute vec3 mati;
varying vec3 vPm, vNm, vPw, vNw; varying vec4 vRa, vRb; varying vec3 vGe;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
{
  float gg=${o.uni ? 'uMat.x' : propre === null ? 'mod(mati.x,32.)' : nb(propre)}, ax=${propre === null && !o.uni ? 'floor(mati.x/32.)' : '0.'};
  int gi=int(gg+.5);
  float ec=${o.uni ? 'uMat.y' : o.echelle ? nb(o.echelle) : 'mati.y>0.?mati.y:1.'};
  vRa=RA[gi]; vRb=RB[gi]; vGe=vec3(gg,ax,mati.z);
  vec3 pp=position, nn=normal;
  ${o.monde ? `vec4 pm=vec4(position,1.);
  #ifdef USE_INSTANCING
    pm=instanceMatrix*pm; nn=mat3(instanceMatrix)*nn;
  #endif
  pp=(modelMatrix*pm).xyz; nn=normalize(mat3(modelMatrix)*nn);` : ''}
  if(ax>.5&&ax<1.5){ pp=pp.yxz; nn=nn.yxz; } else if(ax>1.5){ pp=pp.xzy; nn=nn.xzy; }
  vPm=pp*vRa.x*ec+mati.z*vec3(1.7,3.1,2.3); vNm=nn;
  vec4 w=vec4(transformed,1.);
  vec3 no=objectNormal;
  #ifdef USE_INSTANCING
    w=instanceMatrix*w; no=mat3(instanceMatrix)*no;
  #endif
  vPw=(modelMatrix*w).xyz; vNw=normalize(mat3(modelMatrix)*no);
}`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
uniform highp sampler2DArray tMati; uniform vec4 depot; uniform mat3 normalMatrix;
varying vec3 vPm, vNm, vPw, vNw; varying vec4 vRa, vRb; varying vec3 vGe;
${VOLUME}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
vec3 poi=abs(normalize(vNm)); poi*=poi; poi*=poi; poi/=poi.x+poi.y+poi.z;
float cou=floor(vGe.x+.5);
vec4 mX=texture(tMati,vec3(vPm.zy,cou)), mY=texture(tMati,vec3(vPm.xz,cou)), mZ=texture(tMati,vec3(vPm.xy,cou));
vec4 mm=mX*poi.x+mY*poi.y+mZ*poi.z;
vec3 creux=vec3(0.,mX.y-.5,mX.x-.5)*poi.x+vec3(mY.x-.5,0.,mY.y-.5)*poi.y+vec3(mZ.xy-.5,0.)*poi.z;
creux*=${nb(2 * (o.relief || 1))}*vRa.y;
if(vGe.y>.5&&vGe.y<1.5) creux=creux.yxz; else if(vGe.y>1.5) creux=creux.xzy;
float grand=texture(tMati,vec3(vPw.xy*.043+vPw.z*.031,0.)).a-.5;
diffuseColor.rgb*=max(0.,1.+(mm.b-.5)*2.*vRa.z+grand*vRa.z*.7);
float rug=clamp(vRa.w+(mm.a-.5)*2.*vRb.x,.05,1.), met=vRb.y;
float dep=depot.a*vRb.z;
${o.peint || ''}
${FAUX}
if(dep>.0){
  float k=smoothstep(.42+(1.-vRb.z)*.7,.72+(1.-vRb.z)*.7,normalize(vNw).y+(mm.b-.5)*.7+grand*.6)*min(1.,dep*1.3);
  diffuseColor.rgb=mix(diffuseColor.rgb,depot.rgb*(1.+grand*.12),k); rug=mix(rug,.88,k); creux*=1.-k*.75;
}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rug;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=met;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
normal=normalize(normal+normalMatrix*creux/max(length(normalMatrix[1]),1e-4));`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
{
  vec3 nw=normalize(vNw);
  vec4 vo=voisin(vPw,nw);
  float som=1.-vo.a*volF.x;
  ${o.perso ? 'som=mix(som,1.,.45);' : ''}
  som*=1.-volF.z*(.5-.5*nw.y);
  float cr=clamp(.72+mm.b*.56,0.,1.1);
  reflectedLight.indirectDiffuse*=som*mix(1.,cr,min(1.,vRa.y));
  reflectedLight.indirectDiffuse+=diffuseColor.rgb*vo.rgb*vo.a*volF.y;
  reflectedLight.indirectSpecular*=som*som;
  reflectedLight.directSpecular*=som;
  float bord=1.-saturate(dot(normal,normalize(vViewPosition)));
  reflectedLight.indirectDiffuse+=diffuseColor.rgb*irradiance*vRb.w*bord*bord*.35*som;
}`);
    o.suite?.(s);
  };
  const cle = o.uni ? 'matiU' : `mati${propre}/${o.echelle || ''}/${o.relief || ''}/${o.perso ? 1 : ''}/${o.cle || ''}/${o.monde ? 1 : 0}`;
  m.customProgramCacheKey = () => cle;
  return m;
}

// Remplace les anciens MeshLambertMaterial({ vertexColors: true, … })
export function peinture(o = {}) {
  const { genre, echelle, ...reste } = o;
  return greffe(new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, ...reste }), { genre, echelle });
}
