// Gökyüzü (gerçek HDRI), okyanus, günün saatleri
import { M } from './sehir.js';
import { THREE, U, lit, NOISE, X0, Z0, NX, NZ, S, lerp } from './core.js';
const D = Math.PI / 180;
export const TODS = {
  gold: { ad: 'Altın saat', sky: 'gold', us: .6003, az: 262, el: 19, sun: [1, .76, .50], si: 8.6, sm: 1.5, tint: [1.05, 1, .95], env: 1.4, fog: 3.4e-5, fh: 420, lay: 0, exp: 1.22, night: 0, w: 0 },
  day: { ad: 'Öğlen', sky: 'day', us: .5951, az: 205, el: 44, sun: [1, .94, .84], si: 8.2, sm: 1.9, tint: [1, .99, .96], env: 1.3, fog: 3e-5, fh: 500, lay: 0, exp: 1.02, night: 0, w: 0 },
  set: { ad: 'Gün batımı', sky: 'set', us: .6119, az: 278, el: 5.5, sun: [1, .46, .19], si: 3.4, sm: 1.0, tint: [1.12, .97, .92], env: .85, fog: 5.5e-5, fh: 380, lay: 0, exp: 1.12, night: .28, w: 0 },
  fog: { ad: M.fog, sky: 'gold', us: .6003, az: 100, el: 17, sun: [1, .8, .58], si: 3.9, sm: .95, tint: [1.0, 1, 1.02], env: .85, fog: 5e-5, fh: 400, lay: .0105, exp: 1, night: .06, w: .4 },
  night: { ad: 'Gece', sky: 'night', us: .5579, az: 150, el: 42, sun: [.55, .68, 1], si: .55, sm: .11, tint: [.55, .68, 1.0], env: 1.5, fog: 4.5e-5, fh: 380, lay: 0, exp: 1.75, night: 1, w: .15 },
};
for (const k in TODS) TODS[k].az += M.rot;
export const sunDir = new THREE.Vector3(0, 1, 0);
export const SKY = {
  uSky: { value: null }, uSun: { value: sunDir }, uUs: { value: .6 }, uAz: { value: 0 }, uSm: { value: 1 }, uTint: { value: new THREE.Vector3(1, 1, 1) }, uSunC: { value: new THREE.Vector3(1, 1, 1) }, uSi: { value: 1 },
};
export const SKYF = /*glsl*/`
uniform sampler2D uSky;uniform vec3 uSun,uTint,uSunC;uniform float uUs,uAz,uSm,uSi;
vec3 skyLod(vec3 d,float l){float a=atan(d.x,-d.z);vec2 q=vec2(fract((a-uAz)/6.2831853+uUs),1.-(1.-asin(clamp(d.y,-.018,1.))/1.5707963)/1.03125);vec3 e=textureLod(uSky,q,l).rgb;e=pow(max(e,vec3(0.)),vec3(2.2));return e/max(vec3(.012),1.-e)*uSm*uTint;}
`;
export class Env {
  constructor(R, scene, q) {
    this.R = R; this.scene = scene; this.tex = {}; this.pm = new THREE.PMREMGenerator(R); this.cur = null;
    this.mat = new THREE.ShaderMaterial({
      uniforms: { ...SKY, uDisc: { value: 1 } }, side: THREE.BackSide, depthWrite: false, depthTest: true,
      vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
      fragmentShader: SKYF + `varying vec3 vD;uniform float uDisc;void main(){vec3 d=normalize(vD);vec3 c=skyLod(d,uDisc>.5?0.:2.);float s=dot(d,uSun);
        if(uDisc>.5)c+=uSunC*uSi*(smoothstep(.99994,.99997,s)*60.+pow(max(s,0.),1800.)*1.2+pow(max(s,0.),180.)*.12);else{c=min(c,vec3(9.));if(d.y<-.02){vec3 g=skyLod(normalize(vec3(d.x,.05,d.z)),6.)*vec3(.34,.36,.36);c=mix(c,g,smoothstep(-.02,-.12,d.y));}}
        gl_FragColor=vec4(c,1.);}` });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), this.mat); this.dome.frustumCulled = false; this.dome.renderOrder = 5; scene.add(this.dome);
    this.es = new THREE.Scene(); this.em = this.mat.clone(); this.em.uniforms = { ...SKY, uTint: { value: new THREE.Vector3() }, uDisc: { value: 0 } }; this.es.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 24), this.em));
  }
  async load(k, img) { const t = new THREE.Texture(img); t.wrapS = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; this.tex[k] = t; }
  apply(k) {
    const t = TODS[k]; this.cur = k; this.t = t; const az = t.az * D, el = t.el * D; sunDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
    SKY.uSky.value = this.tex[t.sky]; SKY.uUs.value = t.us; SKY.uAz.value = az; SKY.uSm.value = t.sm; SKY.uTint.value.set(...t.tint); SKY.uSunC.value.set(...t.sun); SKY.uSi.value = t.night > .9 ? .8 : t.si; U.uNight.value = t.night;
    { const k = [1.10, 1.0, .80], T = this.em.uniforms.uTint.value; T.set(t.tint[0] * k[0], t.tint[1] * k[1], t.tint[2] * k[2]); }                       // gölgeler morarmasın: yerden seken sıcak ışık
    const old = this.rt; this.rt = this.pm.fromScene(this.es, 0, .1, 100); this.scene.environment = this.rt.texture; this.scene.environmentIntensity = t.env; if (old) old.dispose();
  }
}
// ---- okyanus
export class Water {
  constructor(land) {
    const n = 256, h = new Float32Array(n * n), W = []; let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 70; i++) { const k = Math.pow(r(), 1.7) * 26 + 2, a = (r() - .5) * 2.3 + .5, kx = Math.round(Math.cos(a) * k), ky = Math.round(Math.sin(a) * k), l = Math.hypot(kx, ky) || 1; W.push([kx, ky, .9 / Math.pow(l, 1.35), r() * 6.28]); }
    const T = Math.PI * 2 / n; for (const [kx, ky, a, p] of W) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) h[j * n + i] += a * Math.sin((kx * i + ky * j) * T + p);
    const d = new Uint8Array(n * n * 4); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const o = j * n + i, dx = h[j * n + (i + 1) % n] - h[j * n + (i + n - 1) % n], dy = h[((j + 1) % n) * n + i] - h[((j + n - 1) % n) * n + i]; d[o * 4] = 128 + dx * 420; d[o * 4 + 1] = 128 + dy * 420; d[o * 4 + 2] = 128 + h[o] * 50; d[o * 4 + 3] = 255; }
    const nt = new THREE.DataTexture(d, n, n); nt.wrapS = nt.wrapT = THREE.RepeatWrapping; nt.generateMipmaps = true; nt.minFilter = THREE.LinearMipmapLinearFilter; nt.magFilter = THREE.LinearFilter; nt.anisotropy = 8; nt.needsUpdate = true; this.tex = nt;
    const g = new THREE.BufferGeometry(), P = [], I = [], A = 96, Rn = 70; for (let i = 0; i <= Rn; i++) { const q = i ? 3 * Math.pow(1.137, i) : 0; for (let j = 0; j < A; j++) P.push(Math.cos(j / A * 6.28318) * q, 0, Math.sin(j / A * 6.28318) * q); }
    for (let i = 0; i < Rn; i++) for (let j = 0; j < A; j++) { const a = i * A + j, b = i * A + (j + 1) % A; I.push(a, b, a + A, b, b + A, a + A); } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((v, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(I);
    this.uW = { value: 0 };
    const m = lit(new THREE.MeshStandardMaterial({ roughness: .12, metalness: 0, color: 0x06181a }), 'water', s => {
      s.uniforms.uTime = U.uTime; s.uniforms.wN = { value: nt }; s.uniforms.nT = land.U.nT; s.uniforms.uNight = U.uNight; s.uniforms.uSun = SKY.uSun;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;uniform float uTime;').replace('#include <begin_vertex>', `vec3 transformed=position;vec3 w0=(modelMatrix*vec4(position,1.)).xyz;float wd=length(position.xz);float am=smoothstep(900.,60.,wd);
        transformed.y+=am*(.22*sin(w0.x*.09+w0.z*.05-uTime*.9)+.14*sin(w0.x*-.06+w0.z*.17-uTime*1.3)+.08*sin(w0.x*.31+w0.z*.21-uTime*2.));vW=(modelMatrix*vec4(transformed,1.)).xyz;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW;uniform float uTime,uNight;uniform vec3 uSun;uniform sampler2D wN,nT;vec3 gN;float gR;${NOISE}`)
        .replace('#include <map_fragment>', `float ds=length(vW-cameraPosition);vec2 p=vW.xz;float t=uTime;
        vec4 a=texture2D(wN,p/21.+vec2(.021,.013)*t),b=texture2D(wN,p.yx/9.3+vec2(-.03,.024)*t),c=texture2D(wN,p/61.+vec2(.009,.005)*t),d=texture2D(wN,p/263.+vec2(.002,.0014)*t);
        float gust=fbm(p*.0021+vec2(t*.004,0.));float f1=smoothstep(380.,30.,ds),f2=smoothstep(2600.,200.,ds);
        vec2 n=((a.rg-.5)*f1*.8+(b.gr-.5)*f1*.65+(c.rg-.5)*f2*.8+(d.rg-.5)*.5)*(.42+.75*gust);gN=normalize(vec3(-n.x,1.,-n.y));
        gR=mix(.07,.24,smoothstep(20.,2200.,ds))+.05*gust;
        vec2 muv=(p-vec2(${X0}.,${Z0}.)+2.5)/vec2(${NX * S}.,${NZ * S}.);float dep=20.-texture2D(nT,muv).b*255.;bool inn=all(greaterThan(muv,vec2(0.)))&&all(lessThan(muv,vec2(1.)));if(!inn)dep=30.;
        vec3 deep=mix(vec3(.006,.030,.031),vec3(.010,.042,.036),gust);vec3 sh=vec3(.055,.105,.075);${M.id === 'ny' ? 'deep=mix(vec3(.012,.026,.026),vec3(.019,.036,.033),gust);sh=vec3(.045,.066,.050);' : ''}vec3 w=mix(sh,deep,smoothstep(0.,7.,dep+gust*2.));
        float crest=(a.b+c.b+b.b)/3.;vec3 V=normalize(cameraPosition-vW);w+=vec3(${M.id === 'ny' ? '.008,.018,.016' : '.01,.045,.035'})*smoothstep(.5,.75,crest)*f2*max(0.,uSun.y+.2);
        float sw=sin(dep*2.4+t*.75+fbm(p*.06)*5.);float foam=smoothstep(2.6,.3,dep)*(.4+.6*smoothstep(.1,.9,sw))*smoothstep(.36,.6,fbm(p*.42+t*.06)+.12*sw);foam=max(foam,smoothstep(.70,.80,crest+.25*(gust-.5))*.55*f2*smoothstep(.45,.65,gust)*smoothstep(.45,.6,vn(p*1.3+t*.2)));
        // köprü ayaklarındaki köpük
        float pf=0.;foam=clamp(foam+pf,0.,1.);
        w=mix(w,vec3(.62,.66,.66),foam);gR=mix(gR,.8,foam);diffuseColor.rgb=w;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gR;').replace('#include <normal_fragment_begin>', 'vec3 normal=normalize((viewMatrix*vec4(gN,0.)).xyz);vec3 nonPerturbedNormal=normal;float faceDirection=1.;').replace('#include <normal_fragment_maps>', '');
    });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true;
  }
  update(x, z) { this.mesh.position.set(Math.round(x / 4) * 4, 0, Math.round(z / 4) * 4); }
}
