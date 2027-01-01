// Dev Amerikan bayrakları: köşe gölgelendiricide dalgalanan kumaş (gerçek oran 10:19), ışık geçirgenliği, gerçek gölge
import { THREE, Geo, U, lit, terrain } from './core.js';
import { isNY } from './sehir.js';
import { sunDir } from './env.js';
import { bgrid } from './city.js';
function kumas() {
  const H = 1040, W = 1976, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), s = H / 13;
  for (let i = 0; i < 13; i++) { x.fillStyle = i & 1 ? '#f3f0e8' : '#b31942'; x.fillRect(0, i * s, W, s + 1); } const cw = .4 * W, ch = 7 * s; x.fillStyle = '#0a3161'; x.fillRect(0, 0, cw, ch);
  x.fillStyle = '#f8f6ef'; for (let r = 0; r < 9; r++) for (let k = 0; k < (r & 1 ? 5 : 6); k++) { const X = cw * (r & 1 ? 2 + 2 * k : 1 + 2 * k) / 12, Y = ch * (r + 1) / 10, R = .0308 * H; x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i & 1 ? R * .382 : R; x.lineTo(X + Math.cos(a) * q, Y + Math.sin(a) * q); } x.fill(); }
  // dikişler ve dokuma
  x.globalAlpha = .16; x.fillStyle = '#000'; for (let i = 1; i < 13; i++) { x.fillRect(i < 7 ? cw : 0, i * s - 1, W, 2); } x.fillRect(W - 26, 0, 2, H); x.fillRect(W - 14, 0, 2, H); x.globalAlpha = .05; for (let i = 0; i < W; i += 4) x.fillRect(i, 0, 1, H); for (let i = 0; i < H; i += 4) x.fillRect(0, i, W, 1); x.globalAlpha = 1; x.fillStyle = '#e9e5da'; x.fillRect(0, 0, 16, H);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t;
}
// uv.x: gönderden uzaklık, uv.y: yükseklik; yerel x rüzgâr yönü
const DALGA = `
uniform float uTime;uniform vec3 uFl;
vec3 dalga(vec2 q){float L=uFl.x,H=uFl.y,T=uTime*uFl.z;float s=q.x,v=q.y,a=s*(1.35-.35*s);
 float gu=.82+.18*sin(T*.37)+.10*sin(T*.91+1.3);
 float ph=s*9.5-T*3.1+v*.9,p2=s*16.-T*4.7-v*2.1,p3=s*27.-T*7.3+v*5.;
 float w=sin(ph)*.105+sin(p2+.7*sin(ph*.5))*.040+sin(p3)*.012*smoothstep(.3,1.,s);
 float z=w*a*L*gu+.06*L*s*sin(T*.45);
 float x=s*L*(.955-.03*sin(ph*2.)*a)*(.97+.03*gu);
 float y=(v-1.)*H-L*s*s*(.13-.07*gu)-L*.016*a*sin(ph+1.2)*(1.-v);
 float yaw=.20*sin(T*.23)+.09*sin(T*.61);return vec3(x*cos(yaw)+z*sin(yaw),y,z*cos(yaw)-x*sin(yaw));}`;
let MAP = null;
function bayrak(H) {
  const L = H * 1.9, g = new THREE.PlaneGeometry(1, 1, 72, 30), uFl = { value: new THREE.Vector3(L, H, Math.min(1, Math.pow(7 / H, .42))) }, su = { value: sunDir }; MAP ??= kumas();
  const m = lit(new THREE.MeshStandardMaterial({ map: MAP, side: THREE.DoubleSide, roughness: .78 }), 'bayrak' , s => {
    Object.assign(s.uniforms, { uTime: U.uTime, uNight: U.uNight, uSunF: su, uFl });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vNf;' + DALGA).replace('#include <beginnormal_vertex>', 'vec3 P0=dalga(uv),Px=dalga(uv+vec2(.006,0.)),Py=dalga(uv+vec2(0.,.01));vec3 objectNormal=normalize(cross(Px-P0,Py-P0));vNf=normalize(mat3(modelMatrix)*objectNormal);').replace('#include <begin_vertex>', 'vec3 transformed=P0;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vNf;uniform float uNight;uniform vec3 uSunF;').replace('#include <emissivemap_fragment>', 'vec3 nf=normalize(vNf)*(gl_FrontFacing?1.:-1.);totalEmissiveRadiance+=diffuseColor.rgb*(max(0.,-dot(nf,uSunF))*.55*(1.-uNight)*step(0.,uSunF.y)+uNight*(.34+.20*nf.x));');
  });
  const o = new THREE.Mesh(g, m), d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); d.onBeforeCompile = s => { Object.assign(s.uniforms, { uTime: U.uTime, uFl }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + DALGA).replace('#include <begin_vertex>', 'vec3 transformed=dalga(uv);'); };
  o.customDepthMaterial = d; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; return o;
}
// [x, z, direk boyu, bayrak yüksekliği, rüzgâr açısı, zemin kotu?]
const YER = isNY ? [[4618, -3380, 20, 13, 0, 'cati'], [-120, 395, 120, 24, .35], [70, -560, 120, 24, .35], [5700, -3700, 100, 24, .6], [0, 0, 0, 5.2, .6, 'kule']] : [[-260, -780, 100, 24, .3], [330, 1480, 120, 24, .4]];
export function bayraklar(land, town, kule = []) {
  const G = new THREE.Group(), g = new Geo(), N = [0, 0, 0], W = [.74, .74, .72], pm = lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .32, metalness: .15 }), 'gonder', () => { });
  const bos = (x, z, r) => { for (let a = 0; a < 8; a++) for (const q of [0, r]) { const X = x + Math.cos(a * .785) * q, Z = z + Math.sin(a * .785) * q; if (land.road(X, Z) === 2 || terrain(X, Z) < 1.6) return 0; } for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const b of bgrid.get(Math.floor((x + i * 20) / 32) * 4096 + Math.floor((z + j * 20) / 32)) || []) { const dx = b[2] - b[0], dz = b[3] - b[1], t = Math.min(1, Math.max(0, ((x - b[0]) * dx + (z - b[1]) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(x - b[0] - dx * t, z - b[1] - dz * t) < r + 2) return 0; } for (const b of town.B) { if (Math.hypot(b.x - x, b.z - z) > 260) continue; let c = 0; for (let i = 0, j = b.n - 1; i < b.n; j = i++) { const ax = b.p[i * 2], az = b.p[i * 2 + 1], ex = b.p[j * 2], ez = b.p[j * 2 + 1]; if ((az > z) !== (ez > z) && x < (ex - ax) * (z - az) / (ez - az) + ax) c ^= 1; } if (c) return 0; } return 1; };
  const koy = (x, y, z, H, a) => { const f = bayrak(H); f.position.set(x, y, z); f.rotation.y = a; G.add(f); };
  for (const [x0, z0, P, H, a0, k] of YER) { let a = a0; if (k === 'kule') { for (const p of kule) koy(p[0], p[1], p[2], H, a); continue; } let x = x0, z = z0, roof = null; if (k === 'cati') { let bd = 60; for (const b of town.B) { if (Math.hypot(b.x - x0, b.z - z0) > 120 || b.h < 14 || b.h > 48 || b.mh || town.area(b) < 220) continue; for (let i = 0; i < b.n; i++) { const j = (i + 1) % b.n, ax = b.p[i * 2], az = b.p[i * 2 + 1], dx = b.p[j * 2] - ax, dz = b.p[j * 2 + 1] - az, L = dx * dx + dz * dz, t = Math.min(.95, Math.max(.05, ((x0 - ax) * dx + (z0 - az) * dz) / (L || 1))), ex = ax + dx * t, ez = az + dz * t, d = Math.hypot(ex - x0, ez - z0); if (d < bd) { bd = d; roof = b; const l = Math.hypot(b.x - ex, b.z - ez) || 1; x = ex + (b.x - ex) / l * 1.6; z = ez + (b.z - ez) / l * 1.6; } } } if (!roof) continue; a = Math.atan2(z - z0, x0 - x); } else for (let i = 0; i < 1600; i++) { const r = Math.sqrt(i) * 3.2, t = i * 2.4; x = x0 + Math.cos(t) * r; z = z0 + Math.sin(t) * r; if (bos(x, z, P > 60 ? 3.6 : 2.4)) break; }
    const y = roof ? roof.y + roof.h - .1 : terrain(x, z), T = (h) => new THREE.Matrix4().makeTranslation(x, y + h, z), R = P > 60 ? .95 : .34; g.add(new THREE.CylinderGeometry(R * .42, R, P, 20), T(P / 2), W, N); g.add(new THREE.SphereGeometry(R * 1.15, 18, 12), T(P + R * .8), [.78, .52, .12], N); g.add(new THREE.CylinderGeometry(R * 1.5, R * 1.7, .9, 20), T(.9), [.30, .30, .29], N); g.add(new THREE.CylinderGeometry(R * 4, R * 4.2, .55, 8), T(.25), [.46, .44, .41], N);
    for (const h of [P - .8, P - .8 - H]) g.box(x + Math.cos(a) * R * .7, y + h, z - Math.sin(a) * R * .7, .5, .25, .25, [.3, .3, .3], null, N); koy(x + Math.cos(a) * R * .55, y + P - .7, z - Math.sin(a) * R * .55, H, a); YERLER.push([x, z, y + P]);
    if (roof) continue; const q = R * 2; for (const [i, j, l, m] of [[-q, -q, q, -q], [q, -q, q, q], [q, q, -q, q], [-q, q, -q, -q]]) for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) { const K = Math.floor((x + u * 4) / 32) * 4096 + Math.floor((z + v * 4) / 32); if (!bgrid.has(K)) bgrid.set(K, []); const L = bgrid.get(K), e = [x + i, z + j, x + l, z + m, y + P]; if (!L.some(b => b[0] === e[0] && b[1] === e[1] && b[2] === e[2])) L.push(e); } }
  const M = new THREE.Mesh(g.build(), pm); M.castShadow = M.receiveShadow = true; G.add(M); return G;
}
export const YERLER = [];
