// L'image finale : le niveau est dessiné en vraie lumière (les brillances dépassent le blanc), puis passe par
// le halo, la courbe de cinéma, l'étalonnage du niveau, une pointe de netteté et un léger bord sombre.
// La finesse baisse toute seule si l'ordinateur peine.

import * as THREE from '../../vendor/three.module.min.js';

const val = (value) => ({ value });
const VS = 'varying vec2 u;void main(){u=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
const passe = (fs, uniforms, o = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...o });
const NIV = 5;

export class Image {
  constructor(r) {
    this.r = r;
    this.q = 0.7; // finesse du dessin, par rapport à l'écran
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.quad = new THREE.Mesh(g);
    this.quad.frustumCulled = false;
    this.sc = new THREE.Scene();
    this.sc.add(this.quad);
    this.sc.matrixWorldAutoUpdate = false;
    this.cam = new THREE.Camera();
    const rt = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, ...o });
    this.image = rt({ depthBuffer: true, samples: 4 });
    this.halo = Array.from({ length: NIV }, () => rt());
    this.bas = passe(`varying vec2 u;uniform sampler2D t;uniform vec2 px;uniform float seuil;
      vec3 s(float x,float y){return min(texture2D(t,u+px*vec2(x,y)).rgb,vec3(12.));}
      void main(){vec3 c=(s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.))*.25;
      if(seuil>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(seuil*.75,seuil*1.8,l);}
      gl_FragColor=vec4(c,1.);}`, { t: val(null), px: val(new THREE.Vector2()), seuil: val(0) });
    this.haut = passe(`varying vec2 u;uniform sampler2D t;uniform vec2 px;
      vec3 s(float x,float y){return texture2D(t,u+px*vec2(x,y)).rgb;}
      void main(){gl_FragColor=vec4((s(-1.,0.)+s(1.,0.)+s(0.,1.)+s(0.,-1.)+(s(-.5,.5)+s(.5,.5)+s(-.5,-.5)+s(.5,-.5))*2.)/12.,1.);}`,
      { t: val(null), px: val(new THREE.Vector2()) }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
    this.U = { t: val(this.image.texture), h: val(this.halo[0].texture), px: val(new THREE.Vector2()), halo: val(0.16), expo: val(1), satur: val(1.1), contraste: val(1.06), net: val(0.35), vignette: val(0.2), ombre: val(new THREE.Color(0, 0, 0)), clair: val(new THREE.Color(1, 1, 1)) };
    this.fin = passe(`varying vec2 u;uniform sampler2D t,h;uniform vec2 px;uniform float halo,expo,satur,contraste,net,vignette;uniform vec3 ombre,clair;
      vec3 aces(vec3 v){v/=.6;v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v;v=(v*(v+.0245786)-.000090537)/(v*(.983729*v+.432951)+.238081);
      return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*v,0.,1.);}
      vec3 m(vec2 p){vec3 c=texture2D(t,p).rgb;return c/(1.+max(c.r,max(c.g,c.b)));}
      void main(){vec3 c=m(u);
      vec3 a=m(u+vec2(px.x,0.)),b=m(u-vec2(px.x,0.)),d=m(u+vec2(0.,px.y)),e=m(u-vec2(0.,px.y));
      vec3 lo=min(c,min(min(a,b),min(d,e))),hi=max(c,max(max(a,b),max(d,e)));
      c=clamp(c+(c*4.-a-b-d-e)*net*.5,lo,hi);c=c/max(1.-max(c.r,max(c.g,c.b)),.02);
      c+=texture2D(h,u).rgb*halo;c*=expo;
      c=aces(c);
      c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));
      float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,satur);c=clamp((c-.5)*contraste+.5,0.,1.);
      c=c*clair+ombre*(1.-c)*(1.-c);
      vec2 v=u-.5;c*=1.-vignette*smoothstep(.12,.62,dot(v,v));
      c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;
      gl_FragColor=vec4(c,1.);}`, this.U);
  }

  regle(e = {}) {
    const U = this.U;
    U.halo.value = e.halo ?? 0.16;
    U.expo.value = e.expo ?? 1;
    U.satur.value = e.satur ?? 1.1;
    U.contraste.value = e.contraste ?? 1.06;
    U.ombre.value.setStyle(e.ombre ?? '#000000', THREE.LinearSRGBColorSpace);
    U.clair.value.setStyle(e.clair ?? '#ffffff', THREE.LinearSRGBColorSpace);
  }

  taille(w, h) {
    const k = this.r.getPixelRatio() * this.q;
    const W = Math.max(2, Math.round(w * k)), H = Math.max(2, Math.round(h * k));
    if (this.W === W && this.H === H) return;
    this.W = W;
    this.H = H;
    this.image.setSize(W, H);
    this.halo.forEach((t, i) => t.setSize(Math.max(2, W >> (i + 1)), Math.max(2, H >> (i + 1))));
    this.U.px.value.set(1 / W, 1 / H);
  }

  passe(m, cible, garde) {
    this.quad.material = m;
    this.r.setRenderTarget(cible);
    this.r.autoClear = !garde;
    this.r.render(this.sc, this.cam);
    this.r.autoClear = true;
  }

  rend(scene, cam, cible = null) {
    const { r } = this;
    r.setRenderTarget(this.image);
    r.render(scene, cam);
    this.infos = { calls: r.info.render.calls, triangles: r.info.render.triangles };
    const auto = r.shadowMap.autoUpdate;
    r.shadowMap.autoUpdate = false;
    if (this.U.halo.value > 0) {
      let src = this.image;
      this.halo.forEach((t, i) => {
        this.bas.uniforms.t.value = src.texture;
        this.bas.uniforms.px.value.set(0.5 / src.width, 0.5 / src.height);
        this.bas.uniforms.seuil.value = i ? 0 : 1;
        this.passe(this.bas, t);
        src = t;
      });
      for (let i = NIV - 1; i > 0; i--) {
        this.haut.uniforms.t.value = this.halo[i].texture;
        this.haut.uniforms.px.value.set(1 / this.halo[i].width, 1 / this.halo[i].height);
        this.passe(this.haut, this.halo[i - 1], true);
      }
    }
    this.passe(this.fin, cible);
    r.shadowMap.autoUpdate = auto;
  }

  // Petites photos détourées des personnages, pour les fiches
  portrait(n) {
    const { r } = this;
    const a = new THREE.WebGLRenderTarget(n * 2, n * 2, { type: THREE.HalfFloatType, samples: 4 });
    const b = new THREE.WebGLRenderTarget(n, n, { depthBuffer: false });
    const m = passe(`varying vec2 u;uniform sampler2D t;
      vec3 aces(vec3 v){v/=.6;v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v;v=(v*(v+.0245786)-.000090537)/(v*(.983729*v+.432951)+.238081);
      return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*v,0.,1.);}
      void main(){vec4 c=texture2D(t,u);vec3 k=c.a>0.?aces(c.rgb/c.a*1.1):vec3(0.);k=mix(k*12.92,1.055*pow(k,vec3(1./2.4))-.055,step(.0031308,k));
      float l=dot(k,vec3(.3,.59,.11));gl_FragColor=vec4(clamp(mix(vec3(l),k,1.08),0.,1.),c.a);}`, { t: val(a.texture) });
    const px = new Uint8Array(n * n * 4);
    const cv = document.createElement('canvas');
    cv.width = cv.height = n;
    const x = cv.getContext('2d');
    const im = x.createImageData(n, n);
    const coul = new THREE.Color();
    r.getClearColor(coul);
    const al = r.getClearAlpha();
    return {
      prend: (scene, cam) => {
        r.setClearColor(0x000000, 0);
        r.setRenderTarget(a);
        r.render(scene, cam);
        this.passe(m, b);
        r.readRenderTargetPixels(b, 0, 0, n, n, px);
        for (let y = 0; y < n; y++) im.data.set(px.subarray((n - 1 - y) * n * 4, (n - y) * n * 4), y * n * 4);
        x.putImageData(im, 0, 0);
        return cv.toDataURL('image/png');
      },
      range: () => { a.dispose(); b.dispose(); m.dispose(); r.setRenderTarget(null); r.setClearColor(coul, al); },
    };
  }
}
