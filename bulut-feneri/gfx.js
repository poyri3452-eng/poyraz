// Bulut Feneri: gerçekçi görüntü katmanı (hacimli gökyüzü, yumuşak bulutlar, kürk, çim, arazi, yaprak, film rengi)
import * as T from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
const { sin, cos, PI, min, max, abs, floor, random } = Math;

// ---------------------------------------------------------------- 3B gürültü dokusu (bulutların hamuru)
function noise3(n = 64) {
  const d = new Uint8Array(n * n * n * 2), pts = c => { const a = new Float32Array(c * c * c * 3); for (let i = 0; i < a.length; i++) a[i] = random(); return a; };
  const wor = (p, c, x, y, z) => { x *= c; y *= c; z *= c; const X = floor(x), Y = floor(y), Z = floor(z); let m = 9; for (let k = -1; k < 2; k++) for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const q = (((Z + k + c) % c) * c * c + ((Y + j + c) % c) * c + ((X + i + c) % c)) * 3, a = X + i + p[q] - x, b = Y + j + p[q + 1] - y, e = Z + k + p[q + 2] - z, r = a * a + b * b + e * e; if (r < m) m = r; } return 1 - min(1, Math.sqrt(m)); };
  const lat = c => { const a = new Float32Array(c * c * c); for (let i = 0; i < a.length; i++) a[i] = random(); return a; }, sm = t => t * t * (3 - 2 * t);
  const val = (p, c, x, y, z) => { x *= c; y *= c; z *= c; const X = floor(x), Y = floor(y), Z = floor(z), u = sm(x - X), v = sm(y - Y), w = sm(z - Z), g = (i, j, k) => p[((Z + k) % c) * c * c + ((Y + j) % c) * c + (X + i) % c]; const l = (a, b, t) => a + (b - a) * t; return l(l(l(g(0, 0, 0), g(1, 0, 0), u), l(g(0, 1, 0), g(1, 1, 0), u), v), l(l(g(0, 0, 1), g(1, 0, 1), u), l(g(0, 1, 1), g(1, 1, 1), u), v), w); };
  const w4 = pts(4), w8 = pts(8), w16 = pts(16), v4 = lat(4), v8 = lat(8), v16 = lat(16); let o = 0;
  for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = (x + .5) / n, b = (y + .5) / n, c = (z + .5) / n, A = wor(w4, 4, a, b, c), B = wor(w8, 8, a, b, c), C = wor(w16, 16, a, b, c), p = val(v4, 4, a, b, c) * .55 + val(v8, 8, a, b, c) * .3 + val(v16, 16, a, b, c) * .15;
    d[o++] = 255 * min(1, max(0, p * .5 + (A * .6 + B * .3 + C * .1) * .62)); d[o++] = 255 * (B * .55 + C * .45); }
  const t = new T.Data3DTexture(d, n, n, n); t.format = T.RGFormat; t.type = T.UnsignedByteType; t.minFilter = t.magFilter = T.LinearFilter; t.wrapS = t.wrapT = t.wrapR = T.RepeatWrapping; t.needsUpdate = true; return t;
}
const N2 = `float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+1.),f.x),f.y);}`;

// ---------------------------------------------------------------- Hacimli gökyüzü: ışın yürütmeyle panorama, kareler arasına bölünür
export class Sky {
  constructor(ren, scene, U, w) {
    Object.assign(this, { ren, w, h: w / 2, strips: 40, i: 0, k: 1, t0: 0, envT: 99 });
    this.rt = [0, 1, 2].map(() => new T.WebGLRenderTarget(w, w / 2, { type: T.HalfFloatType, depthBuffer: false, wrapS: T.RepeatWrapping, minFilter: T.LinearFilter }));
    const c = () => ({ value: new T.Color() });
    this.u = { a: c(), b: c(), c: c(), sc: c(), cc: c(), sd: { value: new T.Vector3(0, 1, 0) }, cov: { value: .4 }, dk: { value: 0 }, st: { value: 0 }, bow: { value: 0 }, bolt: { value: 0 }, uT: U.uT };
    this.q = new FullScreenQuad(new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { ...this.u, n3: { value: noise3() }, tm: { value: 0 } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `precision highp sampler3D;varying vec2 v;uniform sampler3D n3;uniform vec3 a,b,c,sd,sc,cc;uniform float cov,dk,tm,bolt;
      float dens(vec3 p,float lo,float hi,float cv,bool fine){float h=(p.y-lo)/(hi-lo);if(h<0.||h>1.)return 0.;vec3 q=p*.115+vec3(tm*.004,0.,tm*.0015);float s=texture(n3,q).r*.72+texture(n3,q*2.7+.3).r*.28;
      float g=smoothstep(0.,.12,h)*smoothstep(1.,.4,h);float big=texture(n3,q*.23+.7).r;float d=s*.8+big*.35-(1.-cv)*.98-(1.-g)*.32;if(d<=0.)return 0.;
      if(fine){float e=texture(n3,p*.62+vec3(tm*.01,0.,0.)).g*.65+texture(n3,p*1.7).g*.35;d-=(1.-e)*.17*(1.-clamp(d*2.2,0.,1.));}return clamp(d*3.2,0.,1.);}
      float hg(float m,float g){return (1.-g*g)/pow(1.+g*g-2.*g*m,1.5)*.0796;}
      void march(vec3 d,float lo,float hi,float cv,float ph,float j,inout vec3 L,inout float Tr){
        float t0=lo/d.y,t1=hi/d.y;if(t0>t1){float x=t0;t0=t1;t1=x;}if(t1<=0.||t0>46.)return;t1=min(t1,t0+7.);const int N=44;float st=(t1-t0)/float(N),t=t0+st*j;
        vec3 am=mix(b,vec3(1.),.35)*cc;for(int i=0;i<N;i++){vec3 p=d*t;float e=dens(p,lo,hi,cv,true);if(e>.004){float od=0.,ls=.05;vec3 lp=p;for(int k=0;k<5;k++){lp+=sd*ls;od+=dens(lp,lo,hi,cv,k<2)*ls;ls*=1.75;}
          float x=od*13.;float be=exp(-x)*.78+exp(-x*.22)*.26;float pw=1.-exp(-e*5.-od*8.);float hh=clamp((p.y-lo)/(hi-lo),0.,1.);
          vec3 li=sc*(be*ph*mix(.75,1.25,pw))*3.3*(1.-dk*.72)+am*(.1+.4*hh)*(1.-dk*.42)+bolt*.9;
          float ex=exp(-e*st*16.);float fg=exp(-t*.055);li=mix(mix(c,b,.4)*.92,li,fg);L+=Tr*(1.-ex)*li;Tr*=ex;if(Tr<.012)break;}t+=st;}}
      void main(){float az=(v.x-.5)*6.28318,s=v.y*2.-1.,el=1.5708*sign(s)*pow(abs(s),1.45);vec3 d=vec3(sin(az)*cos(el),sin(el),-cos(az)*cos(el));
        float m=dot(d,sd);float ph=mix(hg(m,.62),hg(m,-.18),.42)*3.1+.32;float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));vec3 L=vec3(0.);float Tr=1.;
        if(d.y>.022)march(d,1.25,2.75,cov*.52+.29,ph,j,L,Tr);else if(d.y<-.012)march(d,-1.5,-.5,.36+cov*.24,ph,j,L,Tr);
        float f=smoothstep(.022,.09,d.y)+smoothstep(-.012,-.03,d.y);gl_FragColor=vec4(L*f,mix(1.,Tr,f));}` }));
    this.mesh = new T.Mesh(new T.SphereGeometry(800, 48, 32), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { ...this.u, A: { value: null }, B: { value: null }, k: { value: 0 }, disc: { value: 1 } },
      vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.99999;}',
      fragmentShader: `varying vec3 d;uniform sampler2D A,B;uniform vec3 a,b,c,sd,sc;uniform float k,dk,st,uT,bow,disc;${N2}
      void main(){vec3 n=normalize(d);float h=n.y;vec3 o=mix(b,a,smoothstep(0.,.6,h));o=mix(o,c,exp(-max(h,0.)*7.5));if(h<0.)o=mix(c,mix(b,a,.6)*.6,smoothstep(0.,-.42,h));
      float s=max(0.,dot(n,sd));vec3 g=sc*(pow(s,8.)*.13+pow(s,90.)*.35);
      if(st>.01){vec2 q=n.xz/(abs(h)+.35)*85.;float r=h21(floor(q));vec2 f=fract(q)-.5;o+=st*step(.955,r)*smoothstep(.2,0.,length(f))*(1.4+sin(uT*2.+r*400.))*smoothstep(-.02,.3,h)*(r*8.-7.);}
      g+=sc*disc*(smoothstep(.99955,.9998,s)*28.+pow(s,900.)*2.)*(1.-dk);
      float bw=dot(n,normalize(vec3(-sd.x,-.12,-sd.z)));float t=(bw-.735)/.03;if(bow>.01&&t>0.&&t<1.)o+=bow*.2*sin(t*3.1416)*clamp(vec3(abs(t*6.-3.)-1.,2.-abs(t*6.-2.),2.-abs(t*6.-4.)),0.,1.).bgr*smoothstep(-.1,.1,h);
      float el=asin(clamp(h,-1.,1.)),v=sign(el)*pow(abs(el)/1.5708,1./1.45)*.5+.5;float u=atan(n.x,-n.z)/6.28318+.5;vec2 uv=vec2(u,v);
      vec4 p=mix(textureGrad(A,uv,vec2(0.),vec2(0.)),textureGrad(B,uv,vec2(0.),vec2(0.)),k);gl_FragColor=vec4((o+g)*p.a+p.rgb,1.);}` }));
    this.mesh.renderOrder = -10; this.mesh.frustumCulled = false; scene.add(this.mesh);
    this.pm = new T.PMREMGenerator(ren); this.es = new T.Scene(); this.em = new T.Mesh(this.mesh.geometry, this.mesh.material); this.em.scale.setScalar(.1); this.es.add(this.em); this.scene = scene;
  }
  draw(rt, a, b) { const r = this.ren, o = r.getRenderTarget(), ac = r.autoClear; r.autoClear = false; rt.scissorTest = true; const y = floor(a * this.h), y1 = floor(b * this.h); rt.scissor.set(0, y, this.w, y1 - y); r.setRenderTarget(rt); this.q.render(r); r.setRenderTarget(o); r.autoClear = ac; }
  env() { const u = this.mesh.material.uniforms, old = this.er; u.disc.value = 0; const v = this.em.visible; this.er = this.pm.fromScene(this.es, .015, .1, 100); this.em.visible = v; u.disc.value = 1; this.scene.environment = this.er.texture; old?.dispose(); this.envT = 0; }
  full() { this.q.material.uniforms.tm.value = this.u.uT.value; this.draw(this.rt[0], 0, 1); const u = this.mesh.material.uniforms; u.A.value = u.B.value = this.rt[0].texture; this.i = 0; this.cur = 0; this.nx = 1; this.pr = 0; u.k.value = 0; this.env(); }
  tick(dt) { // her karede ince bir şerit; bitince yumuşak geçiş
    const u = this.mesh.material.uniforms; if (this.i === 0) this.q.material.uniforms.tm.value = this.u.uT.value; this.draw(this.rt[this.nx], this.i / this.strips, (this.i + 1) / this.strips); this.i++; u.k.value = this.i / this.strips; this.envT += dt;
    if (this.i >= this.strips) { this.i = 0; const done = this.nx; u.A.value = this.rt[this.cur].texture; u.B.value = this.rt[done].texture; u.k.value = 0; this.nx = 3 - this.cur - done; this.cur = done; if (this.envT > 3) this.env(); }
  }
}

// ---------------------------------------------------------------- Yumuşak bulut zeminleri
function puffTex(n = 256) {
  const N = n * 2, d = new Uint8Array(N * N * 4), P = Array.from({ length: 4096 }, () => random()), v = (x, y) => { const X = floor(x), Y = floor(y), f = x - X, g = y - Y, u = f * f * (3 - 2 * f), w = g * g * (3 - 2 * g), p = (i, j) => P[((X + i) & 63) + ((Y + j) & 63) * 64]; return (p(0, 0) * (1 - u) + p(1, 0) * u) * (1 - w) + (p(0, 1) * (1 - u) + p(1, 1) * u) * w; };
  const fb = (x, y) => v(x, y) * .5 + v(x * 2.1, y * 2.1) * .26 + v(x * 4.3, y * 4.3) * .14 + v(x * 8.7, y * 8.7) * .1, H = new Float32Array(n * n);
  for (let q = 0; q < 4; q++) { const ox = q * 13.7; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = x / n * 2 - 1, b = y / n * 2 - 1, r = Math.hypot(a, b), f = fb(a * 2.6 + 20 + ox, b * 2.6 + 9 + ox); H[y * n + x] = max(0, Math.sqrt(max(0, 1 - r * r * 1.12)) * 1.05 - (1 - f) * .5 - .05); }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const h = (i, j) => H[min(n - 1, max(0, y + j)) * n + min(n - 1, max(0, x + i))], c = h(0, 0), o = ((y + (q >> 1) * n) * N + x + (q & 1) * n) * 4, nx = (h(-3, 0) - h(3, 0)) * 13, ny = (h(0, -3) - h(0, 3)) * 13, l = Math.hypot(nx, ny, 1.1); d[o] = 127 + 127 * nx / l; d[o + 1] = 127 + 127 * ny / l; d[o + 2] = 127 + 127 * 1.1 / l; d[o + 3] = 255 * min(1, c * 1.55) ** 1.35; } }
  const t = new T.DataTexture(d, N, N); t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
const TINT = { puff: '#ffffff', bounce: '#ffc4d2', fade: '#8b8ca6', move: '#cfeaff', bridge: '#ffe2ab' };
export class Puffs {
  constructor(scene, list, U, sky, low) {
    this.p = []; const col = new T.Color(); let seed = 1; const R = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (const s of list) { const n = low ? 34 : 58; for (let i = 0; i < n; i++) { const t = i / n, a = i * 2.39996, e = i < n * .62, d = e ? Math.sqrt((i + .5) / (n * .62)) * .92 : Math.sqrt(R()) * .8, z = e ? .66 + R() * .2 - d * .34 : .55 + R() * .4; this.p.push({ s, x: cos(a) * d * s.r, z: sin(a) * d * s.r, y: e ? -z * .66 - R() * R() * .5 : -.7 - R() * .75 * (1.05 - d), r: z * s.r / 2.4 * 1.5, rot: R() * 6.28, v: floor(R() * 4), sp: R() - .5, c: col.set(TINT[s.kind]).clone() }); } }
    const n = this.p.length, g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.A = new Float32Array(n * 4); this.B = new Float32Array(n * 4); this.C = new Float32Array(n * 4); for (const [k, v] of [['iA', this.A], ['iB', this.B], ['iC', this.C]]) g.setAttribute(k, new T.InstancedBufferAttribute(v, 4).setUsage(T.DynamicDrawUsage)); g.instanceCount = n;
    this.m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { tx: { value: puffTex() }, sd: sky.u.sd, sc: sky.u.sc, b: sky.u.b, dk: sky.u.dk, uH: U.uH, sun: U.uSunC, amb: { value: 1 }, fc: { value: scene.fog.color }, ff: { value: 400 } },
      vertexShader: `attribute vec4 iA,iB,iC;varying vec2 u;varying vec3 o,w,tn;varying vec2 cs;varying float dp,al;void main(){vec4 m=viewMatrix*vec4(iA.xyz,1.);float c=cos(iB.w),s=sin(iB.w);cs=vec2(c,s);vec2 q=mat2(c,s,-s,c)*position.xy*iA.w;m.xy+=q;o=iB.xyz;tn=iC.rgb;al=fract(iC.w);float v=floor(iC.w);u=(position.xy*.5+.5)*.5+vec2(mod(v,2.),floor(v/2.))*.5;w=iA.xyz+transpose(mat3(viewMatrix))*vec3(q,0.);dp=-m.z;gl_Position=projectionMatrix*m;}`,
      fragmentShader: `uniform sampler2D tx;uniform vec3 sd,sc,b,uH,sun,fc;uniform float dk,amb,ff;varying vec2 u,cs;varying vec3 o,w,tn;varying float dp,al;void main(){vec4 t=texture2D(tx,u);float a=t.a*al*1.02*smoothstep(.4,2.2,dp);if(a<.004)discard;vec3 n=t.xyz*2.-1.;n.xy=mat2(cs.x,cs.y,-cs.y,cs.x)*n.xy;n=transpose(mat3(viewMatrix))*n;
      vec3 N=normalize(n*.42+o*1.1);float l=smoothstep(-.75,.95,dot(N,sd));float up=smoothstep(-1.,.8,N.y);vec3 V=normalize(w-cameraPosition);float fs=pow(max(0.,dot(V,sd)),6.)*(1.-t.a)*.45;
      vec3 k=tn*(sun*(l*.86+fs)+mix(b,vec3(.95),.5)*(.16+.34*up)*amb);float hs=smoothstep(.62,.12,length(w.xz-uH.xz))*step(w.y,uH.y)*smoothstep(9.,0.,uH.y-w.y);k*=1.-.42*hs;gl_FragColor=vec4(mix(k,fc,smoothstep(60.,ff,dp)),a);}` }));
    this.m.frustumCulled = false; this.m.renderOrder = 5; scene.add(this.m); this.ord = this.p.map((_, i) => i);
  }
  update(cam, t, far) {
    const e = cam.matrixWorldInverse.elements, P = this.p; for (const q of P) { const s = q.s, k = s.k; q.wx = s.x + q.x * (1 + (1 - k) * .8); q.wy = s.y + q.y * (.9 + .1 * k) + s.dip * (1.2 - Math.hypot(q.x, q.z) / s.r) + sin(t * .7 + q.rot) * .03; q.wz = s.z + q.z * (1 + (1 - k) * .8); q.d = e[2] * q.wx + e[6] * q.wy + e[10] * q.wz; }
    this.ord.sort((a, b) => P[a].d - P[b].d); let i = 0, n = 0; for (const j of this.ord) { const q = P[j], s = q.s; if (s.k < .02) continue; i = n++ * 4; const sh = s.kind === 'fade' && s.t > 0 ? sin(t * 47 + q.rot) * .05 : 0; this.A.set([q.wx + sh, q.wy, q.wz, q.r * (.6 + .4 * s.k)], i); this.B.set([q.x / s.r, (q.y + .55) * .9, q.z / s.r, q.rot + t * q.sp * .12], i); this.C.set([q.c.r, q.c.g, q.c.b, q.v + min(.99, s.k)], i); }
    const g = this.m.geometry; g.instanceCount = n; for (const k of ['iA', 'iB', 'iC']) g.attributes[k].needsUpdate = true; this.m.material.uniforms.ff.value = far;
  }
}

// ---------------------------------------------------------------- Kürk: kat kat kabuk tekniği
export function fur(mesh, U, { n = 18, len = .055, dens = 78, amb } = {}) {
  const g = mesh.geometry, m = new T.MeshStandardMaterial({ vertexColors: true, roughness: .95 }), im = new T.InstancedMesh(g, m, n), I = new T.Matrix4(); for (let i = 0; i < n; i++) im.setMatrixAt(i, I);
  m.onBeforeCompile = s => { Object.assign(s.uniforms, { uT: U.uT, uSunC: U.uSunC, sd: U.uSD, uV: U.uV });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying float sh;varying vec3 vP;uniform float uT;uniform vec3 uV;`).replace('#include <begin_vertex>', `sh=(float(gl_InstanceID)+1.)/${n.toFixed(1)};vP=position;float ln=${len.toFixed(3)}*(color.r>color.g*2.4?.22:1.);
      vec3 bd=vec3(0.,-.55,0.)+uV*-.05+.16*vec3(sin(uT*2.6+position.y*9.),0.,cos(uT*2.1+position.x*9.));vec3 transformed=position+normalize(normal+bd*sh*sh*.75)*sh*ln;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float sh;varying vec3 vP;uniform vec3 uSunC,sd;vec3 h33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 q=vP*${dens.toFixed(1)},c=floor(q);float bd=9.,id=0.;for(int i=0;i<8;i++){vec3 o=vec3(float(i&1),float((i>>1)&1),float((i>>2)&1))+floor(q-.5);vec3 r=h33(o);float dd=length(q-o-.2-.6*r);if(dd<bd){bd=dd;id=r.x;}}
      float tall=.45+.55*id;if(sh>.06&&(sh>tall||bd>.62*(1.-sh/tall*.82)))discard;diffuseColor.rgb*=(.62+.62*sh)*(.86+.24*id);`)
      .replace('#include <opaque_fragment>', `float fr=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),2.2);vec3 vd=normalize(-vViewPosition),sv=(viewMatrix*vec4(sd,0.)).xyz;outgoingLight+=diffuseColor.rgb*uSunC*fr*sh*(.18+.95*pow(max(0.,dot(vd,sv)),3.));\n#include <opaque_fragment>`); };
  im.receiveShadow = true; im.castShadow = false; im.frustumCulled = false; mesh.add(im); return im;
}

// ---------------------------------------------------------------- Çim: her tel ayrı, Bezier kıvrımlı
export function blades(list, U, REV, sunU) {
  const S = 4, v = [], ix = []; for (let i = 0; i <= S; i++) { const t = i / S; if (i < S) v.push(-1, t, 0, 1, t, 0); else v.push(0, 1, 0); } for (let i = 0; i < S - 1; i++) { const a = i * 2; ix.push(a, a + 1, a + 3, a, a + 3, a + 2); } ix.push(S * 2 - 2, S * 2 - 1, S * 2);
  const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(v), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(v.length).map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(ix);
  const A = new Float32Array(list.length * 4), B = new Float32Array(list.length * 4); let r = 0, cx = 0, cz = 0, cy = 0; for (const q of list) { cx += q.x; cz += q.z; cy = q.y; } cx /= list.length; cz /= list.length; list.forEach((q, i) => { A.set([q.x, q.y, q.z, q.a], i * 4); B.set([q.h, q.r, q.b, q.d], i * 4); r = max(r, Math.hypot(q.x - cx, q.z - cz)); });
  g.setAttribute('iA', new T.InstancedBufferAttribute(A, 4)); g.setAttribute('iB', new T.InstancedBufferAttribute(B, 4)); g.instanceCount = list.length; g.boundingSphere = new T.Sphere(new T.Vector3(cx, cy, cz), r + 2);
  return { g, n: list.length };
}
export const bladeMat = (U, REV, pal) => { const m = new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: .62 }); const lod = { value: 1 };
  m.onBeforeCompile = s => { Object.assign(s.uniforms, U, { p0: { value: new T.Color(pal[0]) }, p1: { value: new T.Color(pal[1]) }, p2: { value: new T.Color(pal[2]) }, sd: U.uSD });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 iA,iB;uniform float uWind;varying vec3 vW;varying vec3 vB;${REV}${N2}`)
      .replace('#include <beginnormal_vertex>', `float t=position.y,far=smoothstep(18.,55.,distance(cameraPosition.xz,iA.xz));float cs=cos(iA.w),sn=sin(iA.w);vec2 fd=vec2(sn,cs),sdv=vec2(cs,-sn);
      float gu=vn(iA.xz*.13-vec2(uT*.9,uT*.35)*sqrt(uWind));float bend=iB.z+(gu-.35)*.85*uWind*.6+sin(uT*3.1+iB.y*20.)*.05*uWind;vec3 aw=iA.xyz-uH;float ad=length(aw.xz),ps=smoothstep(.75,.1,ad)*step(abs(aw.y+.5),1.);
      vec2 dr=normalize(fd+vec2(.9,.35)*(gu-.3)*uWind*.8);float H=iB.x*(1.-.55*ps);vec2 tip=dr*bend*H+normalize(aw.xz+.001)*ps*H*1.1;float hy=H*sqrt(max(.12,1.-.5*bend*bend))*(1.-ps*.4);
      vec3 p1=vec3(tip.x*.12,hy*.62,tip.y*.12),p2=vec3(tip.x,hy,tip.y);vec3 cv=2.*(1.-t)*t*p1+t*t*p2;vec3 tg=normalize(2.*(1.-t)*p1+2.*t*(p2-p1));vec3 sdd=vec3(sdv.x,0.,sdv.y);vec3 fn=normalize(cross(sdd,tg));if(fn.y<0.)fn=-fn;
      vec3 objectNormal=normalize(mix(normalize(fn+sdd*position.x*.45),vec3(0.,1.,0.),.72+.2*far));`)
      .replace('#include <begin_vertex>', `float wd=.0092*(1.+far*2.2)*(1.-t*t*.85)*(.8+.5*iB.y);vec3 transformed=iA.xyz+cv+sdd*position.x*wd;transformed.y-=iB.w;vW=transformed;vB=vec3(t,iB.y,vn(iA.xz*.33));`).replace('#include <defaultnormal_vertex>', 'vec3 transformedNormal=normalMatrix*objectNormal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW,vB;uniform vec3 p0,p1,p2,sd,uSunC;uniform float uCov,uWet;${REV}${N2}`)
      .replace('#include <normal_fragment_begin>', 'float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')
      .replace('#include <color_fragment>', `vec3 k=mix(p0,p1,vB.x*(.6+.4*vB.y));k=mix(k,p2,smoothstep(.45,.85,vB.z)*.55*vB.x+step(.93,vB.y)*.6);diffuseColor.rgb=k*(.8+.35*vB.y);float ao=mix(.5,1.,smoothstep(0.,.55,vB.x));diffuseColor.rgb*=ao;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness,.3,uWet*.7);')
      .replace('#include <opaque_fragment>', `vec3 vd=normalize(vW-cameraPosition);outgoingLight+=diffuseColor.rgb*vec3(1.05,1.1,.45)*uSunC*vB.x*(.16+1.5*pow(max(0.,dot(vd,sd)),4.));float cs=1.-uCov*.5*smoothstep(.42,.72,vn(vW.xz*.045+uT*.05)*.7+vn(vW.xz*.11+uT*.07)*.3);outgoingLight*=cs;float rv=reveal(vW),lm=dot(outgoingLight,vec3(.3,.59,.11));outgoingLight=mix(mix(vec3(lm),outgoingLight,.72)*vec3(.86,.93,1.04),outgoingLight,rv);\n#include <opaque_fragment>`); };
  m.lod = lod; return m; };

// ---------------------------------------------------------------- Fotoğraf dokulu arazi ve yapı yüzeyleri (triplanar)
export const TRI = `uniform sampler2D tG,tGn,tD,tDn,tR,tRn,tP,tPn;
vec3 tw(vec3 n){vec3 w=pow(abs(n),vec3(5.));return w/(w.x+w.y+w.z);}
vec3 tri(sampler2D t,vec3 p,vec3 w){return texture2D(t,p.zy).rgb*w.x+texture2D(t,p.xz).rgb*w.y+texture2D(t,p.xy).rgb*w.z;}
vec3 trn(sampler2D t,vec3 p,vec3 w,vec3 n,float k){vec3 a=texture2D(t,p.zy).xyz*2.-1.,b=texture2D(t,p.xz).xyz*2.-1.,c=texture2D(t,p.xy).xyz*2.-1.;a.xy*=k;b.xy*=k;c.xy*=k;
return normalize(vec3(0.,a.y,a.x)*w.x+vec3(b.x,0.,b.y)*w.y+vec3(c.x,c.y,0.)*w.z+n);}`;

// ---------------------------------------------------------------- Film rengi: ışık hüzmeleri, kenar karartma, ince gren
export const Grade = { uniforms: { tDiffuse: { value: null }, sp: { value: new T.Vector3() }, rc: { value: new T.Color() }, t: { value: 0 }, asp: { value: 1 } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform sampler2D tDiffuse;uniform vec3 sp,rc;uniform float t,asp;varying vec2 v;void main(){vec3 c=texture2D(tDiffuse,(v-.5)*.992+.5).rgb;if(sp.z>.01){vec2 d=(sp.xy-v)/26.;float j=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));vec2 p=v+d*j;float a=0.,w=1.;for(int i=0;i<26;i++){vec2 q=clamp(p,0.,1.);float l=dot(texture2D(tDiffuse,q).rgb,vec3(.33));a+=clamp(l-2.2,0.,3.)*w;w*=.955;p+=d;}c+=rc*a*.035*sp.z*smoothstep(1.1,.0,length((v-sp.xy)*vec2(asp,1.)));}
  float g=dot(c,vec3(.25,.6,.15));c=mix(vec3(g),c,1.09);vec2 e=(v-.5)*vec2(min(asp,1.4),1.);c*=1.-.34*smoothstep(.35,.95,length(e));c+=(fract(sin(dot(v+fract(t),vec2(12.98,78.23)))*43758.5)-.5)*.012;gl_FragColor=vec4(max(c,0.),1.);}` };
