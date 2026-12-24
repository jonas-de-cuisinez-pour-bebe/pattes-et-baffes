// La pellicule des cinématiques : l'image est dessinée en lumière réelle (HDR), puis passe par le halo des lumières,
// les rayons, l'onde de choc, le flou de vitesse, l'étalonnage des couleurs, le grain et les bandes noires.
import * as THREE from '../../vendor/three.module.min.js';

const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
const passe = (fs, uniforms, o = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...o });
const val = (value) => ({ value });
const NIV = 5; // étages du halo

export class Pellicule {
  constructor(r) {
    this.r = r;
    this.q = 1; // finesse : baisse toute seule si l'ordinateur peine
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.sc = new THREE.Scene();
    this.sc.add(this.quad);
    this.cam = new THREE.Camera();
    const rt = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, ...o });
    this.image = rt({ depthBuffer: true, samples: 4 });
    this.halo = Array.from({ length: NIV }, () => rt());
    this.rai = rt();
    // Réduction en 13 points : pas de scintillement sur les petites lumières
    this.bas = passe(`varying vec2 u;uniform sampler2D t;uniform vec2 px;uniform float seuil;
      vec3 s(float x,float y){return min(texture2D(t,u+px*vec2(x,y)).rgb,vec3(24.));}
      void main(){vec3 c=s(0.,0.)*.125+(s(-2.,2.)+s(2.,2.)+s(-2.,-2.)+s(2.,-2.))*.03125+(s(0.,2.)+s(-2.,0.)+s(2.,0.)+s(0.,-2.))*.0625+(s(-1.,1.)+s(1.,1.)+s(-1.,-1.)+s(1.,-1.))*.125;
      if(seuil>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(seuil*.6,seuil*1.6,l);}
      gl_FragColor=vec4(c,1.);}`, { t: val(null), px: val(new THREE.Vector2()), seuil: val(0) });
    this.haut = passe(`varying vec2 u;uniform sampler2D t;uniform vec2 px;
      vec3 s(float x,float y){return texture2D(t,u+px*vec2(x,y)).rgb;}
      void main(){gl_FragColor=vec4((s(0.,0.)*4.+(s(-1.,0.)+s(1.,0.)+s(0.,1.)+s(0.,-1.))*2.+s(-1.,1.)+s(1.,1.)+s(-1.,-1.)+s(1.,-1.))/16.,1.);}`,
      { t: val(null), px: val(new THREE.Vector2()) }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
    this.rayons = passe(`varying vec2 u;uniform sampler2D t;uniform vec2 c;uniform float bruit;
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453+bruit);}
      void main(){vec2 d=(c-u)/28.;vec2 p=u+d*h(gl_FragCoord.xy);vec3 s=vec3(0.);float w=1.;
      for(int i=0;i<28;i++){s+=texture2D(t,p).rgb*w;w*=.955;p+=d;}
      gl_FragColor=vec4(s/28.,1.);}`, { t: val(null), c: val(new THREE.Vector2()), bruit: val(0) });
    // Réglages que les scènes changent à chaque image
    this.p = {};
    this.U = {
      t: val(this.image.texture), h: val(this.halo[0].texture), r: val(this.rai.texture), temps: val(0), asp: val(1),
      expo: val(1), halo: val(0.8), rayon: val(0), satur: val(1), contraste: val(1), teinte: val(new THREE.Color(1, 1, 1)), ombre: val(new THREE.Color(0, 0, 0)),
      vignette: val(0.35), grain: val(0.05), aberr: val(0.0015), zoom: val(0), centre: val(new THREE.Vector2(0.5, 0.5)),
      onde: val(new THREE.Vector4(0.5, 0.5, 0, 0)), bandes: val(0), noir: val(0), flash: val(0), flashC: val(new THREE.Color(1, 1, 1)), manga: val(0),
    };
    this.fin = passe(`varying vec2 u;uniform sampler2D t,h,r;uniform float temps,asp,expo,halo,rayon,satur,contraste,vignette,grain,aberr,zoom,bandes,noir,flash,manga;
      uniform vec3 teinte,ombre,flashC;uniform vec2 centre;uniform vec4 onde;
      float b(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+temps*7.13)*43758.5453);}
      vec3 aces(vec3 v){v/=.6;v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v;v=(v*(v+.0245786)-.000090537)/(v*(.983729*v+.432951)+.238081);
      return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*v,0.,1.);}
      vec3 img(vec2 p){vec2 e=(p-.5)*aberr*(1.+6.*dot(p-.5,p-.5));return vec3(texture2D(t,p+e).r,texture2D(t,p).g,texture2D(t,p-e).b);}
      void main(){vec2 p=u;
      if(onde.w>0.){vec2 d=(p-onde.xy)*vec2(asp,1.);float l=length(d);float k=smoothstep(.12,0.,abs(l-onde.z));p-=normalize(d+1e-5)/vec2(asp,1.)*k*onde.w*sin((l-onde.z)*26.);}
      vec3 c;
      if(zoom>.001){c=vec3(0.);float j=b(gl_FragCoord.xy);for(int i=0;i<10;i++)c+=img(p+(centre-p)*zoom*(float(i)+j)/10.);c/=10.;}else c=img(p);
      c+=texture2D(h,p).rgb*halo*.2+texture2D(r,p).rgb*rayon;
      c*=expo;
      if(manga>0.){float l=dot(c,vec3(.3,.59,.11));float m=smoothstep(.10,.14,l);c=mix(c,vec3(manga>1.5?1.-m:m)*1.6,1.);}
      float l=dot(c,vec3(.2126,.7152,.0722));c=max(mix(vec3(l),c,satur),0.)*teinte;l=min(l,1.);
      c=aces(c);
      c=pow(c,vec3(1./2.2));
      c=clamp((c-.5)*contraste+.5,0.,1.);
      c+=ombre*(1.-c)*(1.-c);
      vec2 v=(u-.5)*vec2(min(asp,1.6)/1.3,1.);c*=1.-vignette*smoothstep(.15,.95,dot(v,v)*2.4);
      c+=(b(gl_FragCoord.xy)-.5)*grain*(1.-l*.4);
      c=mix(c,flashC,flash);
      c*=1.-noir;
      float y=abs(u.y-.5)*2.;c*=smoothstep(1.-bandes+.002,1.-bandes-.002,y);
      gl_FragColor=vec4(c,1.);}`, this.U);
    this.v = new THREE.Vector3();
  }

  taille(w, h) {
    const pr = this.r.getPixelRatio() * (this.r.getPixelRatio() > 1.4 ? 0.8 : 1) * this.q;
    const W = Math.max(2, Math.round(w * pr));
    const H = Math.max(2, Math.round(h * pr));
    if (this.W === W && this.H === H) return;
    this.W = W;
    this.H = H;
    this.image.setSize(W, H);
    this.halo.forEach((t, i) => t.setSize(Math.max(2, W >> (i + 1)), Math.max(2, H >> (i + 1))));
    this.rai.setSize(Math.max(2, W >> 2), Math.max(2, H >> 2));
    this.U.asp.value = w / h;
  }

  passe(m, cible, garde) {
    this.quad.material = m;
    this.r.setRenderTarget(cible);
    this.r.autoClear = !garde;
    this.r.render(this.sc, this.cam);
    this.r.autoClear = true;
  }

  // soleil : le point (dans le monde) d'où partent les rayons, ou null
  rend(scene, cam, temps, soleil) {
    const { r, U } = this;
    r.setRenderTarget(this.image);
    r.render(scene, cam);
    let src = this.image;
    this.halo.forEach((t, i) => {
      this.bas.uniforms.t.value = src.texture;
      this.bas.uniforms.px.value.set(1 / src.width, 1 / src.height);
      this.bas.uniforms.seuil.value = i ? 0 : 1;
      this.passe(this.bas, t);
      src = t;
    });
    let rayon = 0;
    if (soleil && U.rayon.value > 0) {
      const v = this.v.copy(soleil).project(cam);
      if (v.z < 1) {
        rayon = U.rayon.value * Math.max(0, 1 - Math.max(0, Math.hypot(v.x, v.y) - 1) / 1.2);
        this.rayons.uniforms.c.value.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5);
      }
      this.rayons.uniforms.t.value = this.halo[1].texture;
      this.rayons.uniforms.bruit.value = temps % 1;
      if (rayon > 0) this.passe(this.rayons, this.rai);
    }
    for (let i = NIV - 1; i > 0; i--) {
      this.haut.uniforms.t.value = this.halo[i].texture;
      this.haut.uniforms.px.value.set(1 / this.halo[i].width, 1 / this.halo[i].height);
      this.passe(this.haut, this.halo[i - 1], true);
    }
    const garde = U.rayon.value;
    U.rayon.value = rayon;
    U.temps.value = temps % 100;
    this.passe(this.fin, null);
    U.rayon.value = garde;
  }

  range() {
    for (const t of [this.image, this.rai, ...this.halo]) t.dispose();
    for (const m of [this.bas, this.haut, this.rayons, this.fin]) m.dispose();
    this.quad.geometry.dispose();
  }
}
