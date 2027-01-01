// Araç filosu: gerçek ölçülü modeller (CARLA, CC BY 4.0), vernikli boya, saydam cam, iç mekân, yanan farlar; örneklenmiş çizim
import { THREE, U, lit, NOISE, PR, PROBE, loadJSON, loadImg } from './core.js';
// f: model dosyası, W: aynasız genişlik, sc: ölçek, st: sürücü kalçası [x,y,z]; L/H/aks/teker ölçüleri modelden okunur
export const TYPES = {
  charger: { W: 1.90, m: 1900, P: 340e3, mu: 1.16, drag: .64, sport: 1, st: [.38, .50, -.10] },
  lincoln: { W: 1.86, m: 1720, P: 180e3, mu: 1.02, drag: .62, st: [.38, .55, -.06] },
  merc: { W: 1.81, m: 1650, P: 285e3, mu: 1.2, drag: .58, sport: 1, st: [.37, .50, -.10] },
  mini: { W: 1.73, sc: .86, m: 1280, P: 141e3, mu: 1.12, drag: .62, st: [.35, .56, -.14] },
  patrol: { W: 2.0, sc: .94, m: 2600, P: 290e3, mu: .96, drag: .95, st: [.42, .90, .10] },
  tesla: { W: 1.85, m: 1800, P: 330e3, mu: 1.14, drag: .5, sport: 1, st: [.38, .52, .02] },
  t2: { W: 1.72, m: 1250, P: 52e3, mu: .88, drag: .95, st: [.40, .95, 1.22] },
  etron: { W: 1.91, m: 2450, P: 300e3, mu: 1.05, drag: .68, st: [.39, .70, .02] },
  tt: { W: 1.84, wh: 'merc', m: 1400, P: 200e3, mu: 1.2, drag: .58, sport: 1, st: [.37, .47, -.14] },
  mustang: { W: 1.80, m: 1350, P: 210e3, mu: 1.02, drag: .68, sport: 1, st: [.36, .52, -.22] },
  beetle: { W: 1.58, sc: 1.04, m: 840, P: 40e3, mu: .92, drag: .66, st: [.32, .56, -.10] },
  taxi: { f: 'crown', W: 1.90, m: 1850, P: 178e3, mu: .98, drag: .68, st: [.39, .58, .02] },
  police: { f: 'cop', W: 1.93, m: 1980, P: 330e3, mu: 1.16, drag: .66, sport: 1, st: [.38, .50, -.10] },
  ambulance: { W: 2.3, m: 3600, P: 210e3, mu: .84, drag: 1.6, st: [.50, .98, 1.30] },
  fire: { W: 2.65, m: 12000, P: 330e3, mu: .78, drag: 3.2, st: [.66, 1.75, 2.35] },
};
for (const k in TYPES) Object.assign(TYPES[k], { name: k, f_: TYPES[k].f || k });
export const TN = Object.keys(TYPES), PAINT = [[.62, .63, .64], [.80, .80, .78], [.80, .80, .78], [.012, .013, .015], [.012, .013, .015], [.12, .125, .13], [.27, .28, .29], [.02, .045, .12], [.26, .012, .012], [.03, .10, .19], [.03, .075, .05], [.33, .27, .19], [.42, .10, .02], [.16, .20, .23]];
export async function unpack(t) { const s = atob(t), d = new Uint8Array(s.length); for (let i = 0; i < d.length; i++) d[i] = s.charCodeAt(i); return new Uint8Array(await new Response(new Blob([d]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); }
// fark kodlu sütunlar: wide kümesindekiler 16 bit
export function columns(b, at, n, cols, wide) { const o = []; for (let j = 0; j < cols; j++) { const c = new Int32Array(n); let v = 0; if (wide.includes(j)) { for (let i = 0; i < n; i++) { v = (v + b[at + i] + (b[at + n + i] << 8)) & 65535; c[i] = v; } at += 2 * n; } else { for (let i = 0; i < n; i++) { v = (v + b[at + i]) & 255; c[i] = v; } at += n; } o.push(c); } return [o, at]; }
export function indices(b, at, n) { const I = new Uint16Array(n); let h = 0; for (let i = 0; i < n; i++) { const v = h - (b[at + i] + (b[at + n + i] << 8)); I[i] = v; if (v >= h) h = v + 1; } return [I, at + 2 * n]; }
const s16 = v => v > 32767 ? v - 65536 : v, s8 = v => v > 127 ? v - 256 : v;
export function octa(a, b, out, i, w) { let x = w ? s16(a) / 32767 : s8(a) / 127, z = w ? s16(b) / 32767 : s8(b) / 127; const y = 1 - Math.abs(x) - Math.abs(z); if (y < 0) { const t = (1 - Math.abs(z)) * (x >= 0 ? 1 : -1); z = (1 - Math.abs(x)) * (z >= 0 ? 1 : -1); x = t; } const l = Math.hypot(x, y, z) || 1; out[i] = x / l; out[i + 1] = y / l; out[i + 2] = z / l; }
export const pos16 = s16;
const DATA = {};
export async function loadCars(q) {
  const F = [...new Set(TN.map(k => TYPES[k].f_))];
  await Promise.all(F.map(async f => {
    const [j, d, r] = await Promise.all([loadJSON('cars/' + f + '.json'), f === 'beetle' || f === 'tt' ? null : loadImg('cars/' + f + '_d.jpg'), f === 'beetle' || f === 'tt' ? null : loadImg('cars/' + f + '_r.jpg')]), b = await unpack(j.d); let at = 0; const G = [];
    const k = TN.find(k => TYPES[k].f_ === f), sc = TYPES[k].sc || 1, zc = (j.z[0] + j.z[1]) / 2;
    j.m.forEach(([nv, nt, ng], n) => { let C, I; [C, at] = columns(b, at, nv, 9, [0, 1, 2, 3, 4, 5, 6]); [I, at] = indices(b, at, nt * 3); const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), T = new Float32Array(nv * 2), K = new Float32Array(nv * 2), s = n < 3 ? sc / 4000 : 1 / 4000 / j.R; for (let i = 0; i < nv; i++) { P[i * 3] = s16(C[0][i]) * s; P[i * 3 + 1] = s16(C[1][i]) * s; P[i * 3 + 2] = s16(C[2][i]) * s - (n < 3 ? zc * sc : 0); octa(C[3][i], C[4][i], N, i * 3, 1); T[i * 2] = C[5][i] / 4095; T[i * 2 + 1] = C[6][i] / 4095; K[i * 2] = C[7][i]; K[i * 2 + 1] = C[8][i] / 255; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(T, 2)); g.setAttribute('aK', new THREE.BufferAttribute(K, 2)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.ng = ng * 3; G.push(g); });
    const tex = (im, srgb, half) => { if (!im) { const t = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); t.needsUpdate = true; return t; } let s = im; if (half) { s = document.createElement('canvas'); s.width = im.width >> 1; s.height = im.height >> 1; s.getContext('2d').drawImage(im, 0, 0, s.width, s.height); } const t = new THREE.Texture(s); t.flipY = false; t.anisotropy = q > 1 ? 8 : 2; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
    DATA[f] = { G, d: tex(d, 1, q < 1), r: tex(r, 0, q < 1), j, zc };
  }));
  for (const k of TN) { const t = TYPES[k], j = DATA[t.f_].j, zc = DATA[t.f_].zc, s = t.sc || 1, a = j.ax.find(a => a && a[2] > 0), b = j.ax.find(a => a && a[2] < 0); Object.assign(t, { L: j.L * s, H: j.H * s, r: j.R * s, f: (a[2] - zc) * s, b: (b[2] - zc) * s, wx: [Math.max(...j.ax.filter(a => a && a[2] > 0).map(a => Math.abs(a[0]))) * s, Math.max(...j.ax.filter(a => a && a[2] < 0).map(a => Math.abs(a[0]))) * s] }); }
}
const VS = `attribute vec2 aK;attribute vec4 iC;attribute vec4 iL;varying vec2 vK;varying vec3 vO;varying vec3 vON;varying vec4 vC;varying vec4 vL;varying vec2 vT;`;
const vpatch = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VS).replace('#include <begin_vertex>', '#include <begin_vertex>\nvK=aK;vO=position;vON=normal;vC=iC;vL=iL;vT=uv;'); };
const FS = `varying vec2 vK;varying vec3 vO;varying vec3 vON;varying vec4 vC;varying vec4 vL;varying vec2 vT;uniform vec4 qA;uniform float uNight,uTime;${NOISE}${PROBE}`;
// ışık bölgesi: ön farlar ve arka stoplar modelin köşelerinde
const LAMP = `float gz=1.-smoothstep(qA.w*.60,qA.w*.64,vO.y);float fz=smoothstep(qA.x-.62,qA.x-.5,vO.z)*smoothstep(qA.y*.42,qA.y*.55,abs(vO.x))*smoothstep(qA.w*.28,qA.w*.34,vO.y)*(1.-smoothstep(qA.w*.60,qA.w*.66,vO.y));float rz=smoothstep(-qA.x+.5,-qA.x+.38,vO.z)*smoothstep(qA.y*.30,qA.y*.42,abs(vO.x))*smoothstep(qA.w*.30,qA.w*.36,vO.y)*(1.-smoothstep(qA.w*.78,qA.w*.84,vO.y));`;
const bodyMat = (t, D) => lit(new THREE.MeshPhysicalMaterial({ shadowSide: THREE.FrontSide, roughness: .4, metalness: 0, clearcoat: 1, clearcoatRoughness: .025, side: THREE.DoubleSide }), 'car', s => {
  Object.assign(s.uniforms, PR, { uNight: U.uNight, uTime: U.uTime, tD: { value: D.d }, tR: { value: D.r }, qA: { value: new THREE.Vector4(t.L / 2, t.W / 2, t.name === 'taxi' ? 1 : t.name === 'police' ? 2 : t.name === 'fire' ? 3 : 0, t.H) } }); vpatch(s);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FS + 'uniform sampler2D tD,tR;float cR,cM,cC,cA;vec3 cE;')
    .replace('#include <map_fragment>', `
float k=floor(vK.x+.5);vec3 tx=texture2D(tD,vT).rgb,rm=texture2D(tR,vT).rgb,col=vC.rgb;cA=vK.y;cR=.34;cM=0.;cC=1.;cE=vec3(0.);${LAMP}
float lum=dot(tx,vec3(.3,.6,.1)),red=smoothstep(.02,.10,tx.r-max(tx.g,tx.b)*1.6);
if(k<.5){float fl=vn(vO.xz*900.+vO.y*700.);cM=.35;col*=1.+.10*(fl-.5);}
else if(k<1.5){col=tx;cR=clamp(rm.g,.08,1.);cM=rm.b;cC=0.;}
else if(k<2.5){col=qA.z>2.5?mix(vec3(.50,.012,.008)*(.75+.5*lum*6.),tx,smoothstep(.05,.16,max(tx.r,max(tx.g,tx.b)))):tx;cR=clamp(rm.g,.15,.6);cM=rm.b*.6;}
else if(k<3.5){col=mix(vec3(.010,.012,.013),vec3(.20,.01,.008),rz*gz);cR=.03;cC=0.;}
else if(k<4.5){col=vO.z>0.?vec3(.55):vec3(.30,.008,.006);cR=.12;cM=vO.z>0.?.5:0.;red=1.;lum=.8;}
else if(k<5.5){vec3 b=vO.x>0.?vec3(1.,.02,.015):vec3(.02,.07,1.);float f=step(.5,fract(uTime*2.6+(vO.x>0.?0.:.5)))*step(.35,fract(uTime*10.4));col=b*.3;cR=.1;cE+=b*f*step(1.5,vL.z)*16.;}
else if(k<6.5){vec2 q=vec2(abs(vON.z)>.5?vO.x*-sign(vON.z):0.,vO.y);col=vec3(.72);float c=floor(q.x/.036),f=fract(q.x/.036);float r=step(.45,h21(vec2(c*3.+floor(f*4.),floor(q.y/.013)+vC.a*99.)))*step(f,.78)*step(abs(q.x),.125);col=mix(col,vec3(.02,.04,.2),r*.9);cR=.5;cC=0.;cE+=col*vL.y*.25*step(vO.z,0.);}
else if(k<7.5){col=vec3(.62);cR=.13;cM=1.;cC=0.;}
else if(k<8.5){col=vec3(.014);cR=.55;cC=0.;}
else{col=vec3(.014,.014,.015);cR=.88;cC=0.;}
if(k>.5&&k<5.&&(k<1.5||k>2.5)){float fr=fz*(k<1.5?smoothstep(.10,.5,lum):.8),rr=rz*(k>2.5&&k<3.5?gz:red);cE+=fr*vL.y*vec3(1.,.92,.78)*4.;cE+=rr*vec3(1.,.018,.010)*(vL.y*.5+vL.x*3.6)*(k<1.5?.4+tx.r:1.);}
if(qA.z>.5&&qA.z<1.5&&vO.y>qA.w-.17)cE+=vec3(1.,.72,.28)*uNight*1.1*lum;
if(!gl_FrontFacing&&(k<.5||k>1.5&&k<2.5)){col=vec3(.03);cR=.8;cC=0.;cM=0.;}
if(k>.5&&k<1.5)col=max(col,vec3(.045,.045,.047));
float ek=smoothstep(.25,.9,length(fwidth(vON))+length(fwidth(normalize(vNormal)))*.5);cC*=1.-ek;cR=mix(cR,.7,ek);cA*=1.-.6*ek;
float du=smoothstep(.6,.12,vO.y)*(.3+.7*vn(vO.zy*vec2(3.,9.)+vC.a*30.))*step(k,2.5);col=mix(col,vec3(.14,.12,.10),du*.28);cC*=1.-du*.5;cR=mix(cR,.75,du*.4);
diffuseColor.rgb=col;`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=cR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=cM;').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat=clamp(cC,0.,1.);')
    .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=cE;')
    .replace('#include <aomap_fragment>', '{reflectedLight.indirectDiffuse*=mix(k>.5&&k<1.5?.6:.2,1.,cA);float g=mix(.18,1.,smoothstep(-.35,.12,vON.y+.3*vO.y))*mix(.15,1.,smoothstep(0.,.55,cA));reflectedLight.indirectSpecular*=g;float gz=abs(dot(normal,normalize(vViewPosition))),gs=mix(.06,1.,smoothstep(.12,.6,gz));reflectedLight.directSpecular=min(reflectedLight.directSpecular*gs,vec3(4.));\n#ifdef USE_CLEARCOAT\nclearcoatSpecularDirect=min(clearcoatSpecularDirect*gs,vec3(8.));\nclearcoatSpecularIndirect*=g;\nvec3 wN=inverseTransformDirection(normal,viewMatrix),wV=inverseTransformDirection(normalize(vViewPosition),viewMatrix),wP=cameraPosition-wV*length(vViewPosition),rv=reflect(-wV,wN);float nv=clamp(abs(dot(wV,wN)),0.,1.),F=pow(1.-nv,5.);vec4 pr=probe(wP,rv,clamp(length(wP-uPp)*.2+.9,0.,4.5));pr.a*=1.-smoothstep(14.,34.,length(wP-uPp));pr.a*=mix(.3,1.,smoothstep(.55,.95,abs(wN.y)));float ga=mix(.12,1.,smoothstep(.05,.6,cA));vec3 pc=min(pr.rgb,vec3(3.5));clearcoatSpecularIndirect=mix(clearcoatSpecularIndirect,pc*(.045+.6*F)*ga,pr.a);if(k>6.5&&k<7.5||k>2.5&&k<3.5)reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular,pc*(k>5.?vec3(.62)+.38*F:vec3(.05+.95*F))*ga,pr.a);\n#endif\n}');
});
const glassMat = t => lit(new THREE.MeshStandardMaterial({ color: 0x000000, roughness: .02, metalness: 0, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }), 'cam', s => {
  Object.assign(s.uniforms, PR, { uNight: U.uNight, uTime: U.uTime, qA: { value: new THREE.Vector4(t.L / 2, t.W / 2, 0, t.H) } }); vpatch(s);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FS).replace('#include <map_fragment>', LAMP + 'rz*=gz;vec3 tint=rz*vec3(.16,.004,.003);diffuseColor.rgb=tint;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=rz*vec3(1.,.02,.01)*(vL.y*.4+vL.x*2.6)+fz*vL.y*vec3(1.,.92,.78)*1.6;')
    .replace('#include <aomap_fragment>', '{vec3 wN=inverseTransformDirection(normal,viewMatrix),wV=inverseTransformDirection(normalize(vViewPosition),viewMatrix),wP=cameraPosition-wV*length(vViewPosition),rv=reflect(-wV,wN);float nv=clamp(abs(dot(wV,wN)),0.,1.),F=pow(1.-nv,5.);vec4 pr=probe(wP,rv,0.);reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular,min(pr.rgb,vec3(9.))*(.06+.94*F),pr.a);}')
    .replace('#include <opaque_fragment>', 'float fre=pow(1.-abs(dot(normalize(vViewPosition),normal)),5.);float rear=step(vO.z,-.15)*step(qA.w*.55,vO.y);gl_FragColor=vec4(outgoingLight,clamp(mix(.30,.66,rear)+fre*.6+rz*.35-fz*.18,0.,1.));');
});
const M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), V = new THREE.Vector3(), V1 = new THREE.Vector3(1, 1, 1), XA = new THREE.Vector3(1, 0, 0), YA = new THREE.Vector3(0, 1, 0);
export class Fleet {
  constructor(scene, q = 2) {
    this.q = q; this.R0 = q > 1 ? 20 : q > 0 ? 12 : 6; this.R1 = q > 1 ? 66 : q > 0 ? 55 : 30; this.g = {}; this.dr = []; this.group = new THREE.Group(); scene.add(this.group); const sm = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
    const inst = (g, mat, cap, sh) => { const h = g.clone(); h.setAttribute('iC', new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4)); h.setAttribute('iL', new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4)); const m = new THREE.InstancedMesh(h, mat, cap); m.frustumCulled = false; m.castShadow = sh; m.receiveShadow = true; m.count = 0; this.group.add(m); return { m, cap, c: h.attributes.iC, l: h.attributes.iL }; };
    for (const k of TN) { const t = TYPES[k], D = DATA[t.f_], W = DATA[t.wh || t.f_], bm = bodyMat(t, D), gm = glassMat(t), wm = t.wh ? bodyMat(t, W) : bm; for (let l = 0; l < 3; l++) { const g = D.G[l], cap = [14, 40, 60][l], n = g.index.count; let mat = bm; if (!l) { g.clearGroups(); g.addGroup(0, n - g.ng, 0); g.addGroup(n - g.ng, g.ng, 1); mat = [bm, gm]; } this.g[k + l] = inst(g, mat, cap, l === 1); if (!l) this.g[k + l].m.geometry.groups = g.groups; this.g[k + 'w' + l] = inst(W.G[3 + l], wm, cap * 4, false); } this.g[k + 's'] = inst(D.G[1], sm, 14, true); this.g[k + 'ws'] = inst(W.G[4], sm, 56, true); }
    const flat = (fs, blend, cap) => { const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); const m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: blend, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, uniforms: { uNight: U.uNight }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 v;uniform float uNight;' + fs }), cap); m.frustumCulled = false; m.count = 0; m.renderOrder = 6; this.group.add(m); return m; };
    this.sh = flat('void main(){vec2 q=abs(v-.5)*2.;float a=(1.-smoothstep(.55,1.,q.x))*(1.-smoothstep(.72,1.,q.y));gl_FragColor=vec4(0.,0.,0.,a*.72);}', THREE.NormalBlending, 300);
    this.hl = flat('void main(){float y=v.y,x=abs(v.x-.5)*2.;float a=smoothstep(0.,.08,y)*pow(1.-y,1.6)*(1.-smoothstep(.15+.5*y,.35+.65*y,x));gl_FragColor=vec4(vec3(1.,.90,.72)*a*.42*uNight,1.);}', THREE.AdditiveBlending, 90);
  }
  begin() { for (const k in this.g) this.g[k].m.count = 0; this.sh.count = this.hl.count = 0; this.dr.length = 0; }
  // o: {type,col,seed,q(Quaternion),x,y,z,steer,spin,brake,head,drv,sus[4]}
  add(o, dist = 0) {
    let l = dist < this.R0 ? 0 : dist < this.R1 ? 1 : 2, G = this.g[o.type + l]; if (G.m.count >= G.cap && l < 2) G = this.g[o.type + ++l]; const i = G.m.count; if (i >= G.cap) return; const t = TYPES[o.type]; G.m.count++; M.compose(V.set(o.x, o.y + (o.lift || 0), o.z), o.q, V1); G.m.setMatrixAt(i, M); G.c.setXYZW(i, o.col[0], o.col[1], o.col[2], o.seed); G.l.setXYZW(i, o.brake || 0, o.head || 0, o.siren ? 2 : 0, o.rev ? -1 : 1);
    if (!l) { const S = this.g[o.type + 's'].m; S.setMatrixAt(S.count++, M); }
    if (o.drv && dist < (this.q > 1 ? 45 : this.q > 0 ? 28 : 12)) this.dr.push({ me: o.me, M: M.clone(), t, seed: o.seed, d: dist, pol: o.type === 'police' });
    if (dist < 170) { const w = this.g[o.type + 'w' + l]; for (let k = 0; k < 4; k++) { const f = k < 2, L = k & 1, n = w.m.count; if (n >= w.cap) break; Q.setFromAxisAngle(YA, (L ? 0 : Math.PI) + (f ? o.steer || 0 : 0)); Q2.setFromAxisAngle(XA, (L ? 1 : -1) * (o.spin || 0)); Q.multiply(Q2); M2.compose(V.set((L ? 1 : -1) * t.wx[f ? 0 : 1], t.r - (o.lift || 0) + (o.sus ? o.sus[k] : 0), f ? t.f : t.b), Q, V1.setScalar(t.r)); V1.setScalar(1); M2.premultiply(M); w.m.setMatrixAt(n, M2); w.c.setXYZW(n, .5, .5, .5, 0); w.m.count++; if (!l) { const S = this.g[o.type + 'ws'].m; S.setMatrixAt(S.count++, M2); } } }
    if (dist < 130 && !o.air) { M2.makeScale(t.W * 1.16, 1, t.L * 1.07).setPosition(0, .045 - (o.lift || 0), 0).premultiply(M); this.sh.setMatrixAt(this.sh.count++, M2); if (o.head && this.hl.count < 88 && U.uNight.value > .1) { M2.makeScale(11, 1, -24).setPosition(0, .07, t.L / 2 + 11.4).premultiply(M); this.hl.setMatrixAt(this.hl.count++, M2); } }
  }
  end() { for (const k in this.g) { const G = this.g[k], n = G.m.count; G.m.visible = n > 0; if (n) { G.m.instanceMatrix.clearUpdateRanges(); G.m.instanceMatrix.addUpdateRange(0, n * 16); for (const a of [G.c, G.l]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; } G.m.instanceMatrix.needsUpdate = true; } } for (const m of [this.sh, this.hl]) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; } }
}
