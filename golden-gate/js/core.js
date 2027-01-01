// Ortak durum: varlık yükleme, yükseklik haritası, zemin sorguları, materyal kaydı
import * as THREE from 'three';
export { THREE };
export const X0 = -3000, Z0 = -3200, S = 5, NX = 2201, NZ = 1801;
export const G = { time: 0, dt: 0, night: 0, wind: 0 };          // çerçeve durumu
export const U = {                                               // paylaşılan uniform'lar
  uTime: { value: 0 }, uNight: { value: 0 }, uCam: { value: new THREE.Vector3() }, uWet: { value: 0 },
};
// yansıma küpü (probe.js doldurur)
export const PR = { uProbe: { value: null }, uPp: { value: new THREE.Vector3() }, uPk: { value: 0 } };
export const PROBE = `uniform samplerCube uProbe;uniform vec3 uPp;uniform float uPk;
vec4 probe(vec3 wp,vec3 rv,float lod){vec3 o=wp-uPp;float d=length(o),k=uPk*(1.-smoothstep(70.,150.,d));if(k<.01)return vec4(0.);float R=max(30.,d+12.),b=dot(o,rv),t=-b+sqrt(max(0.,b*b-d*d+R*R));return vec4(textureLod(uProbe,o+rv*t,lod).rgb,k);}
`;
export const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, t) => a + (b - a) * t;
export const sstep = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
export const hash = (x, y = 0) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
export const angDiff = (a, b) => { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };

let done = 0, total = 0; let onProg = () => { };
export const setProgress = f => onProg = f;
const track = p => { total++; return p.then(r => { done++; onProg(done / total); return r; }); };
const ok = r => { if (!r.ok) throw new Error(r.url.split('/').pop() + ' yüklenemedi (' + r.status + ')'); return r; };
// tek dosyalık sürümde (tools/tek-dosya.mjs) dosyalar sayfanın içinden gelir: window.PAKET(yol) → metin ya da blob adresi
const PK = globalThis.PAKET, json = u => PK ? new Promise(r => setTimeout(() => r(JSON.parse(PK(u))))) : fetch(u).then(ok).then(r => r.json());
export const loadBin = u => track(json(u).then(t => { const s = atob(t), d = new Uint8Array(s.length); for (let i = 0; i < d.length; i++) d[i] = s.charCodeAt(i); return d.buffer; }));   // base64 JSON
export const loadJSON = u => track(json(u));
export const loadImg = u => track(new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error(u + ' yüklenemedi')); i.src = PK ? PK(u) : u; }));
export function pixels(img, w = img.width, h = img.height) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, w, h); return x.getImageData(0, 0, w, h).data;
}

// ---- yükseklik
export const H = new Float32Array(NX * NZ);
export function setHeights(img) { const d = pixels(img); for (let i = 0, j = 0; i < H.length; i++, j += 4) H[i] = (d[j] * 256 + d[j + 1]) / 64 - 70; }
export function terrain(x, z) {                                  // mesh üçgenleriyle birebir aynı
  let fx = clamp((x - X0) / S, 0, NX - 1.001), fz = clamp((z - Z0) / S, 0, NZ - 1.001);
  const i = fx | 0, j = fz | 0, k = j * NX + i; fx -= i; fz -= j;
  const a = H[k], b = H[k + 1], c = H[k + NX], d = H[k + NX + 1];
  return fx + fz < 1 ? a + (b - a) * fx + (c - a) * fz : d + (c - d) * (1 - fx) + (b - d) * (1 - fz);
}
export const BR = { z0: -1400, dz: 5, cx: [], hy: [], T1: 640, T2: -640, HALF: 13.7, ROAD: 9.45 };
const tab = (t, z) => { const f = clamp((z - BR.z0) / BR.dz, 0, t.length - 1.001), i = f | 0; return t[i] + (t[i + 1] - t[i]) * (f - i); };
export const bx = z => tab(BR.cx, z), by = z => tab(BR.hy, z);
export const bang = z => Math.atan2(bx(z + 4) - bx(z - 4), 8);       // eksen açısı
export const blat = (x, z) => (x - bx(z)) * Math.cos(bang(z));       // eksene dik uzaklık
export function onDeck(x, z, y) {
  if (z < -1396 || z > 1346) return false;
  return Math.abs(blat(x, z)) < BR.HALF && y > by(z) - 5;
}
export function ground(x, z, y = 1e9) {
  if (onDeck(x, z, y)) { return by(z) + (Math.abs(blat(x, z)) > BR.ROAD ? .22 : 0); }
  return terrain(x, z);
}
export function gnormal(x, z, y, out) {
  const e = 1.2, a = ground(x - e, z, y), b = ground(x + e, z, y), c = ground(x, z - e, y), d = ground(x, z + e, y);
  return out.set(a - b, 2 * e, c - d).normalize();
}

// ---- materyal kaydı: gölge kaskadları + özel shader yaması bir arada
let csm = null; const mats = [];
export function setCSM(c) { csm = c; for (const m of mats) hook(m); }
function hook(m) {
  csm.setupMaterial(m); const base = m.onBeforeCompile, own = m.userData.patch;
  m.onBeforeCompile = (s, r) => { base.call(m, s, r); if (own) own(s, r); };
  m.customProgramCacheKey = () => (m.userData.key || 'std') + (csm.fade ? 'f' : '');
  m.needsUpdate = true;
}
export function lit(m, key, patch) { m.userData.key = key; m.userData.patch = patch; mats.push(m); if (csm) hook(m); return m; }

export const NOISE = /*glsl*/`
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+17.1;a*=.5;}return s;}
`;
// birleşik geometri üretici
export class Geo {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; this.m = []; }
  quad(a, b, c, d, col = [1, 1, 1], uv = [0, 0, 1, 0, 1, 1, 0, 1], m) {
    const k = this.p.length / 3, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    this.p.push(...a, ...b, ...c, ...d); for (let q = 0; q < 4; q++) { this.n.push(nx, ny, nz); this.c.push(...col); if (m) this.m.push(...m); }
    this.u.push(...uv); this.i.push(k, k + 1, k + 2, k, k + 2, k + 3); return this;
  }
  // eksen hizalı ya da R ile döndürülmüş kutu
  box(cx, cy, cz, sx, sy, sz, col, R, m) {
    const f = (x, y, z) => { x *= sx / 2; y *= sy / 2; z *= sz / 2; if (R) { const a = R[0] * x + R[1] * y + R[2] * z, b = R[3] * x + R[4] * y + R[5] * z, c = R[6] * x + R[7] * y + R[8] * z; x = a; y = b; z = c; } return [cx + x, cy + y, cz + z]; };
    const A = f(-1, -1, 1), B = f(1, -1, 1), C = f(1, 1, 1), D = f(-1, 1, 1), E = f(-1, -1, -1), F = f(1, -1, -1), Gg = f(1, 1, -1), Hh = f(-1, 1, -1);
    const q = (a, b, c, d, w, h) => this.quad(a, b, c, d, col, [0, 0, w, 0, w, h, 0, h], m);
    q(A, B, C, D, sx, sy); q(F, E, Hh, Gg, sx, sy); q(B, F, Gg, C, sz, sy); q(E, A, D, Hh, sz, sy); q(D, C, Gg, Hh, sx, sz); q(E, F, B, A, sx, sz); return this;
  }
  // iki nokta arasında profil (kutu kesit)
  bar(a, b, w, h, col, m) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d); if (L < 1e-4) return this; const z = d.map(v => v / L);
    let x = Math.abs(z[1]) > .98 ? [1, 0, 0] : [z[2], 0, -z[0]]; const xl = Math.hypot(...x); x = x.map(v => v / xl);
    const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
    return this.box((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, w, h, L, col, [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]], m);
  }
  add(g, M, col, m) {                                            // three geometrisi ekle
    g = g.clone(); if (M) g.applyMatrix4(M); const k = this.p.length / 3, P = g.attributes.position, N = g.attributes.normal, T = g.attributes.uv;
    for (let i = 0; i < P.count; i++) { this.p.push(P.getX(i), P.getY(i), P.getZ(i)); this.n.push(N.getX(i), N.getY(i), N.getZ(i)); this.u.push(T ? T.getX(i) : 0, T ? T.getY(i) : 0); this.c.push(...col); if (m) this.m.push(...m); }
    if (g.index) for (let i = 0; i < g.index.count; i++) this.i.push(k + g.index.getX(i)); else for (let i = 0; i < P.count; i++) this.i.push(k + i); return this;
  }
  build() {
    const g = new THREE.BufferGeometry(), f = (n, a, s) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), s));
    f('position', this.p, 3); f('normal', this.n, 3); f('uv', this.u, 2); f('color', this.c, 3); if (this.m.length) f('aM', this.m, 3);
    g.setIndex(this.i); g.computeBoundingSphere(); return g;
  }
}
