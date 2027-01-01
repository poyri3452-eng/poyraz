// Arazi: 6 seviyeli clipmap + gerçek yol ağından çizilen yüzey maskesi (asfalt / kaldırım / çizgi)
import { isNY } from './sehir.js';
import { THREE, X0, Z0, S, NX, NZ, H, U, lit, NOISE, BR, blat, bx, by, bang, terrain, clamp, hash } from './core.js';
const TM = 96, TP = 512, GUT = 8, TN = 6;                        // karo: 96 m
export const net = { nodes: [], edges: [], adj: [], names: [], grid: new Map(), sig: new Set(), sigAt: [], fill: [], fgrid: new Map() };

export function buildNet(c) {
  net.names = c.names; const N = c.nodes; for (let i = 0; i < N.length; i += 2) { net.nodes.push([N[i] / 10, N[i + 1] / 10]); net.adj.push([]); }
  c.edges.forEach((e, id) => {
    const p = []; for (let i = 9; i < e.length; i += 2) p.push([e[i] / 10, e[i + 1] / 10]);
    const s = [0]; for (let i = 1; i < p.length; i++) s.push(s[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
    const E = { id, a: e[0], b: e[1], c: e[2], ow: e[3], w: e[4] / 10, name: e[5], link: e[6] & 1, br: !!(e[6] & 10), tun: !!(e[6] & 4), sl: e[7] / 10, sr: e[8] / 10, dk: !!(e[6] & 8), h: c.ht?.[id]?.map(v => v / 100), p, s, len: s[s.length - 1] };
    const pk = E.c > 1 && !E.link ? E.w > 9.5 ? 4.5 : E.w > 7.4 && E.ow ? 4 : 0 : 0; E.pk = pk / 2; E.lanes = E.ow ? clamp(Math.round((E.w - pk) / 3.2), 1, 4) : 2 * clamp(Math.round((E.w - pk) / 6.4), 1, 2); E.sw = Math.max(E.sl, E.sr);
    net.edges.push(E); net.adj[E.a].push(E); if (E.b !== E.a) net.adj[E.b].push(E);
    const seen = new Set(), r = E.w / 2 + 6;
    for (let i = 1; i < p.length; i++) {
      const [ax, az] = p[i - 1], [cx, cz] = p[i];
      for (let x = Math.floor((Math.min(ax, cx) - r) / TM); x <= Math.floor((Math.max(ax, cx) + r) / TM); x++)
        for (let z = Math.floor((Math.min(az, cz) - r) / TM); z <= Math.floor((Math.max(az, cz) + r) / TM); z++) seen.add(x + ',' + z);
    }
    for (const k of seen) { if (!net.grid.has(k)) net.grid.set(k, []); net.grid.get(k).push(E); }
  });
  net.edges.forEach(E => {                                       // kavşak payı
    const cut = n => { let m = 0, d = 0; for (const q of net.adj[n]) if (q.c < 6) { d++; if (q !== E) m = Math.max(m, q.w); } return d >= 3 ? m / 2 + 1.2 : 0; };
    E.ca = cut(E.a); E.cb = cut(E.b);
  });
  const sg = c.signals; for (let i = 0; i < sg.length; i += 2) {
    const x = sg[i] / 10, z = sg[i + 1] / 10; let best = null, bd = 30;
    for (const E of near(x, z)) for (const n of [E.a, E.b]) { const q = net.nodes[n], d = Math.hypot(q[0] - x, q[1] - z); if (d < bd && net.adj[n].filter(e => e.c < 6).length >= 3) { bd = d; best = n; } }
    if (best !== null) net.sig.add(best);
  }
  fills();
}
// ---- yolların arasında kalan boşluklar: refüj, gişe alanı, köprü başı asfaltı
function fills() {
  const add = (k, p) => { const f = { k, p }, s = new Set(); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 1]); z1 = Math.max(z1, p[i + 1]); } for (let x = Math.floor((x0 - 4) / TM); x <= Math.floor((x1 + 4) / TM); x++) for (let z = Math.floor((z0 - 4) / TM); z <= Math.floor((z1 + 4) / TM); z++) s.add(x + ',' + z); for (const q of s) { if (!net.fgrid.has(q)) net.fgrid.set(q, []); net.fgrid.get(q).push(f); } net.fill.push(f); };
  const o = {};
  // karşı yönlü tek yönlü çiftler (ayrılmış cadde): soldaki karşı şeridi bul
  const opp = (x, z, dx, dz, E) => { let b = null; for (const F of near(x, z)) { if (F === E || !F.ow || F.c > 5 || F.link || F.br || F.tun) continue; const sg = F.ow < 0 ? -1 : 1; for (let i = 1; i < F.p.length; i++) { const a = F.p[i - 1], c = F.p[i], ex = c[0] - a[0], ez = c[1] - a[1], L = Math.hypot(ex, ez); if (L < .1 || Math.abs(ex * dx + ez * dz) / L < .72) continue; const same = (ex * dx + ez * dz) / L * sg > 0, t = ((x - a[0]) * ex + (z - a[1]) * ez) / L / L; if (t < -7 / L || t > 1 + 7 / L) continue; const px = a[0] + ex * t - x, pz = a[1] + ez * t - z, d = Math.hypot(px, pz); if (px * dz - pz * dx < 0) continue; const g = d - E.w / 2 - F.w / 2; if (d > 1 && g > (same ? .6 : -1) && g < (same ? 10 : 15) && (!b || g < b.g)) b = { g, w: F.w, ux: px / d, uz: pz / d, d }; } } return b; };
  for (const E of net.edges) {
    if (!E.ow || E.c > 5 || E.link || E.br || E.tun || E.len < 4) continue; const sg = E.ow < 0 ? -1 : 1, n = Math.ceil(E.len / 4); let p = null, miss = 0;
    for (let i = 0; i <= n; i++) { at(E, E.len * i / n, o); const r = opp(o.x, o.z, o.dx * sg, o.dz * sg, E); if (!r) { if (++miss > 4) p = null; continue; } miss = 0; const hw = E.w / 2 - .25, q = { a: [o.x + r.ux * hw, o.z + r.uz * hw], b: [o.x + r.ux * (r.d - r.w / 2 + .25), o.z + r.uz * (r.d - r.w / 2 + .25)], g: r.g }; if (p) { const g = (p.g + q.g) / 2; add(E.c < 2 && g > 7 || g < 2.2 ? 'r' : 'w', [...p.a, ...p.b, ...q.b, ...q.a]); } p = q; }
  }
  // çatallarda sivri refüj uçları
  for (let n = 0; n < net.nodes.length; n++) { const A = net.adj[n].filter(E => E.ow && E.c < 6 && !E.br && !E.tun && E.len > 6), e = (E, d) => { at(E, E.a === n ? Math.min(d, E.len) : Math.max(0, E.len - d), o); return [o.x, o.z]; }, N = net.nodes[n];
    for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) { const hi = A[i].c < 2 || A[j].c < 2, d = Math.min(hi ? 34 : 24, A[i].len, A[j].len), p = e(A[i], d), q = e(A[j], d), u = [p[0] - N[0], p[1] - N[1]], v = [q[0] - N[0], q[1] - N[1]], c = (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v) || 1); if (c > .74) add(hi ? 'r' : 'w', [...N, ...p, ...q]); } }
  // köprü başları: tabliye ağzından yollara kesintisiz asfalt
  const hull = P => { P.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const h = L => { const r = []; for (const p of L) { while (r.length > 1 && (r.at(-1)[0] - r.at(-2)[0]) * (p[1] - r.at(-2)[1]) - (r.at(-1)[1] - r.at(-2)[1]) * (p[0] - r.at(-2)[0]) <= 0) r.pop(); r.push(p); } r.pop(); return r; }; return [...h(P), ...h(P.reverse())].flat(); };
  for (const end of [BR.b - 2, BR.a + 2]) {
    const a = bang(end), mouth = [-10.2, 10.2].map(l => [bx(end) + l * Math.cos(a), end - l * Math.sin(a)]), dir = Math.sign(end), L = [];
    for (const E of net.edges) { if (!isNY && E.c > 1 && end > 0 || E.c > 5 || E.br) continue; for (const e of [0, 1]) { const q = E.p[e ? E.p.length - 1 : 0]; if (Math.hypot(q[0] - bx(end), q[1] - end) > 24 || (q[1] - end) * dir < -6) continue; L.push([E, e]); } }
    if (end > 0 && !isNY) { const T = net.edges.filter(E => E.c === 0 && E.w < 4.2 && E.p[0][0] > 185 && E.p[0][0] < 285 && E.p[0][1] > 1345 && E.p[0][1] < 1452), Q = [...mouth]; for (const E of T) { E.toll = 1; for (const q of E.p) for (const k of [[-3, 0], [3, 0], [0, -3], [0, 3]]) Q.push([q[0] + k[0], q[1] + k[1]]); } const N = L.find(([E]) => E.w > 8); if (N) { const E = N[0]; for (let s = 0; s <= E.len; s += 8) { at(E, s, o); for (const k of [-1, 1]) Q.push([o.x - o.dz * k * E.w * .5, o.z + o.dx * k * E.w * .5]); } } add('r', hull(Q)); }
    else { const Q = [...mouth]; for (const [E, e] of L) for (let s = 0; s <= Math.min(E.len, 26); s += 4) { at(E, e ? E.len - s : s, o); for (const k of [-1, 1]) Q.push([o.x - o.dz * k * E.w * .5, o.z + o.dx * k * E.w * .5]); } add('r', hull(Q)); }
  }
}
// arazi köprü tabliyesinin iki ucunda yol kotuna oturur (setHeights'tan sonra, doku kurulmadan önce)
export function seatBridge() {
  for (const end of [BR.b - 1, BR.a]) {
    const a = bang(end), d = Math.sign(end), ux = Math.sin(a) * d, uz = Math.cos(a) * d, x0 = bx(end), y = by(end);
    for (let j = 0; j < NZ; j++) { const z = Z0 + j * S; if (Math.abs(z - end) > 130) continue; for (let i = 0; i < NX; i++) { const x = X0 + i * S; if (Math.abs(x - x0) > 130) continue; const s = (x - x0) * ux + (z - end) * uz, l = Math.abs((x - x0) * uz - (z - end) * ux), k = j * NX + i; if (s < -60 || s > 95) continue; const side = clamp((44 - l) / 24, 0, 1);
      if (s < -5) { const lim = by(z) - .5; if (Math.abs(blat(x, z)) < 19 && H[k] > lim) H[k] = lim; continue; }
      const f = clamp((95 - s) / 75, 0, 1), w = f * f * (3 - 2 * f) * side * side * (3 - 2 * side); H[k] += (y - .05 - H[k]) * w; } }
  }
}
export const near = (x, z) => net.grid.get(Math.floor(x / TM) + ',' + Math.floor(z / TM)) || [];
export function at(E, s, out) {                                  // kenar üzerinde nokta + yön
  s = clamp(s, 0, E.len); let i = 1; while (i < E.s.length - 1 && E.s[i] < s) i++;
  const a = E.p[i - 1], b = E.p[i], L = E.s[i] - E.s[i - 1] || 1, t = (s - E.s[i - 1]) / L;
  out.x = a[0] + (b[0] - a[0]) * t; out.z = a[1] + (b[1] - a[1]) * t; out.dx = (b[0] - a[0]) / L; out.dz = (b[1] - a[1]) / L; out.y = E.h ? E.h[i - 1] + (E.h[i] - E.h[i - 1]) * t : undefined; return out;
}
export function nearestEdge(x, z, maxc = 6, ring = 1) {
  let best = null, bd = 1e9, bs = 0; const cx = Math.floor(x / TM), cz = Math.floor(z / TM);
  for (let i = -ring; i <= ring; i++) for (let j = -ring; j <= ring; j++) for (const E of net.grid.get((cx + i) + ',' + (cz + j)) || []) {
    if (E.c > maxc) continue;
    for (let k = 1; k < E.p.length; k++) {
      const a = E.p[k - 1], b = E.p[k], dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1, t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / L2, 0, 1), d = Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z);
      if (d < bd) { bd = d; best = E; bs = E.s[k - 1] + t * Math.sqrt(L2); }
    }
  }
  return best && { e: best, d: bd, s: bs };
}
// ---- çizim
function trace(g, E, a = 0, b = E.len, off = 0) {
  const o = {}; g.beginPath(); let first = true;
  const pt = s => { at(E, s, o); const x = o.x - o.dz * off, z = o.z + o.dx * off; first ? g.moveTo(x, z) : g.lineTo(x, z); first = false; };
  pt(a + 1e-3); for (let i = 1; i < E.s.length - 1; i++) if (E.s[i] > a && E.s[i] < b) { if (off) { pt(E.s[i] - .05); pt(E.s[i] + .05); } else g.lineTo(E.p[i][0], E.p[i][1]); } pt(b - 1e-3);
}
function drawFill(g, F, k) { for (const f of F) { if (f.k !== k) continue; g.beginPath(); g.moveTo(f.p[0], f.p[1]); for (let i = 2; i < f.p.length; i += 2) g.lineTo(f.p[i], f.p[i + 1]); g.closePath(); g.fill(); g.lineWidth = .3; g.stroke(); } }
function drawRoads(g, L, marks, paths, F) {
  L = L.filter(E => !E.br).sort((a, b) => b.c - a.c); g.lineJoin = 'round';
  g.strokeStyle = '#00ff00'; g.lineCap = 'butt';
  for (const p of paths) { g.lineWidth = p.w; g.beginPath(); g.moveTo(p.p[0], p.p[1]); for (let i = 2; i < p.p.length; i += 2) g.lineTo(p.p[i], p.p[i + 1]); g.stroke(); }
  g.lineCap = 'round'; for (const E of L) if (E.sw) { g.lineWidth = E.w + E.sl + E.sr; trace(g, E, 0, E.len, (E.sr - E.sl) / 2); g.stroke(); }
  g.fillStyle = g.strokeStyle = '#00ff00'; drawFill(g, F, 'w');
  g.fillStyle = g.strokeStyle = '#ff0000'; drawFill(g, F, 'r'); for (const E of L) { g.lineWidth = E.w; g.lineCap = E.c < 2 ? 'butt' : 'round'; trace(g, E); g.stroke(); }
}
export class Land {
  constructor(R, A, city, q) {
    this.R = R; this.q = q; this.paths = []; this.pgrid = new Map();
    for (const p of city.paths) {
      const o = { w: p[0] / 10, p: p.slice(1).map(v => v / 10) }; this.paths.push(o); const s = new Set();
      for (let i = 0; i < o.p.length; i += 2) for (const e of [-4, 4]) s.add(Math.floor((o.p[i] + e) / TM) + ',' + Math.floor((o.p[i + 1] + e) / TM));
      for (const k of s) { if (!this.pgrid.has(k)) this.pgrid.set(k, []); this.pgrid.get(k).push(o); }
    }
    const tex = (img, srgb) => { const t = new THREE.Texture(img); t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; return t; };
    this.far = this.farMask();
    // yükseklik + normal dokusu
    const ht = new THREE.DataTexture(H, NX, NZ, THREE.RedFormat, THREE.FloatType); ht.needsUpdate = true;
    const nd = new Uint8Array(NX * NZ * 4);
    for (let j = 0, k = 0; j < NZ; j++) for (let i = 0; i < NX; i++, k++) {
      const l = H[i ? k - 1 : k], r = H[i < NX - 1 ? k + 1 : k], u = H[j ? k - NX : k], d = H[j < NZ - 1 ? k + NX : k];
      let nx = (l - r) / (2 * S), nz = (u - d) / (2 * S); const L = Math.hypot(nx, 1, nz); nd[k * 4] = (nx / L * .5 + .5) * 255; nd[k * 4 + 1] = (nz / L * .5 + .5) * 255; nd[k * 4 + 2] = clamp(H[k] + 20, 0, 255); nd[k * 4 + 3] = 255;
    }
    const nt = new THREE.DataTexture(nd, NX, NZ); nt.generateMipmaps = true; nt.minFilter = THREE.LinearMipmapLinearFilter; nt.magFilter = THREE.LinearFilter; nt.needsUpdate = true;
    this.normalTex = nt; this.heightTex = ht;
    this.tiles = new Int32Array(TN * TN * 2).fill(1e9);
    const tp = this.tp = q > 1 ? 896 : q > 0 ? 640 : 384;
    const ta = this.tileTex = new THREE.DataArrayTexture(new Uint8Array(tp * tp * 4 * TN * TN), tp, tp, TN * TN);
    ta.generateMipmaps = true; ta.minFilter = THREE.LinearMipmapLinearFilter; ta.magFilter = THREE.LinearFilter; ta.anisotropy = q > 1 ? 8 : 4; ta.needsUpdate = true;
    this.cv = document.createElement('canvas'); this.cv.width = this.cv.height = tp; this.cx = this.cv.getContext('2d', { alpha: false });
    this.mips = []; for (let s = tp >> 1; s >= 1; s >>= 1) { const c = document.createElement('canvas'); c.width = c.height = s; this.mips.push([c, c.getContext('2d', { alpha: false })]); }
    this.valid = new Uint8Array(TN * TN * 4); this.validTex = new THREE.DataTexture(this.valid, TN, TN); this.validTex.needsUpdate = true;
    this.U = { hT: { value: ht }, nT: { value: nt }, satT: { value: tex(A.sat, 1) }, gT: { value: tex(A.ground) }, rF: { value: this.far.tex }, rT: { value: ta }, dA: { value: A.dA }, nA: { value: A.nA }, vT: { value: this.validTex }, uTime: U.uTime, uNight: U.uNight };
    const m = this.mat = lit(new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }), 'land', s => this.patch(s)); this.group = new THREE.Group();
    const N = 160;
    for (let l = 0; l < 6; l++) {
      const g = new THREE.BufferGeometry(), P = new Float32Array((N + 1) * (N + 1) * 3), I = [];
      for (let j = 0, k = 0; j <= N; j++) for (let i = 0; i <= N; i++) { P[k++] = i - N / 2; P[k++] = (i === 0 || i === N) && (j & 1) ? 2 : (j === 0 || j === N) && (i & 1) ? 1 : 0; P[k++] = j - N / 2; }
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { if (l && i >= N / 4 && i < N * 3 / 4 && j >= N / 4 && j < N * 3 / 4) continue; const a = j * (N + 1) + i, b = a + 1, c = a + N + 1; I.push(a, c, b, b, c, c + 1); }
      g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(I); const n = new Float32Array(P.length); for (let i = 1; i < n.length; i += 3) n[i] = 1; g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
      const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.receiveShadow = true; const s = S << l; o.scale.set(s, 1, s); this.group.add(o);
    }
  }
  farMask() {
    const w = 4096, h = Math.round(w * (NZ - 1) / (NX - 1)), c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { alpha: false }), k = w / ((NX - 1) * S);
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.setTransform(k, 0, 0, k, -X0 * k, -Z0 * k); drawRoads(g, net.edges, false, this.paths, net.fill);
    const t = new THREE.CanvasTexture(c); t.flipY = false; t.anisotropy = 4;
    const d = g.getImageData(0, 0, w, h).data, m = new Uint8Array(w * h); for (let i = 0; i < m.length; i++) m[i] = d[i * 4] > 90 ? 2 : d[i * 4 + 1] > 90 ? 1 : 0;
    return { tex: t, m, w, h, k };
  }
  road(x, z) { const f = this.far, i = (x - X0) * f.k | 0, j = (z - Z0) * f.k | 0; return i < 0 || j < 0 || i >= f.w || j >= f.h ? 0 : f.m[j * f.w + i]; }
  tile(tx, tz) {
    const g = this.cx, tp = this.tp, gut = GUT * tp / TP, k = (tp - 2 * gut) / TM, key = tx + ',' + tz; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#000'; g.fillRect(0, 0, tp, tp);
    g.setTransform(k, 0, 0, k, gut - tx * TM * k, gut - tz * TM * k); drawRoads(g, net.grid.get(key) || [], true, this.pgrid.get(key) || [], net.fgrid.get(key) || []);
    const i = ((tx % TN) + TN) % TN, j = ((tz % TN) + TN) % TN, L = j * TN + i, R = this.R, gl = R.getContext(), t = R.properties.get(this.tileTex).__webglTexture;
    R.state.activeTexture(gl.TEXTURE0); R.state.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, L, tp, tp, 1, gl.RGBA, gl.UNSIGNED_BYTE, this.cv); let src = this.cv;
    this.mips.forEach(([c, x], q) => { x.drawImage(src, 0, 0, c.width, c.width); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, q + 1, 0, 0, L, c.width, c.width, 1, gl.RGBA, gl.UNSIGNED_BYTE, c); src = c; });
    this.tiles[L * 2] = tx; this.tiles[L * 2 + 1] = tz; this.valid[L * 4] = tx + 80; this.valid[L * 4 + 1] = tz + 80; this.valid[L * 4 + 3] = 255; this.validTex.needsUpdate = true;
  }
  update(x, z, budget = 1) {
    if (!this.R.properties.get(this.tileTex).__webglTexture) this.R.initTexture(this.tileTex);
    const sx = Math.round(x / 160) * 160, sz = Math.round(z / 160) * 160; for (const o of this.group.children) o.position.set(sx, 0, sz);
    const cx = Math.floor(x / TM), cz = Math.floor(z / TM), todo = [];
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const tx = cx + i, tz = cz + j, L = (((tz % TN) + TN) % TN) * TN + ((tx % TN) + TN) % TN; if (this.tiles[L * 2] !== tx || this.tiles[L * 2 + 1] !== tz) todo.push([i * i + j * j, tx, tz]); }
    todo.sort((a, b) => a[0] - b[0]); for (const t of todo.slice(0, budget)) this.tile(t[1], t[2]);
  }
  patch(s) {
    Object.assign(s.uniforms, this.U); const GT = (GUT / TP).toFixed(6);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
uniform sampler2D hT;varying vec3 vW;
float hAt(vec2 p){vec2 q=(p-vec2(${X0}.,${Z0}.))/${S}.;ivec2 i=ivec2(floor(q+.5));ivec2 c=clamp(i,ivec2(0),ivec2(${NX - 1},${NZ - 1}));float h=texelFetch(hT,c,0).r;float o=float(max(abs(i.x-c.x),abs(i.y-c.y)));return o>0.?(h<1.?h:h*mix(1.,.35+.3*sin(p.x*.0013)*sin(p.y*.0017),smoothstep(0.,500.,o))):h;}`)
      .replace('#include <begin_vertex>', `vec3 wp=(modelMatrix*vec4(position.x,0.,position.z,1.)).xyz;float st=modelMatrix[0][0];float hh;
if(position.y>1.5)hh=.5*(hAt(wp.xz+vec2(0,st))+hAt(wp.xz-vec2(0,st)));else if(position.y>.5)hh=.5*(hAt(wp.xz+vec2(st,0))+hAt(wp.xz-vec2(st,0)));else hh=hAt(wp.xz);
vec3 transformed=vec3(position.x,hh,position.z);vW=vec3(wp.x,hh,wp.z);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform sampler2D nT,satT,gT,rF,vT;uniform highp sampler2DArray rT,dA,nA;uniform float uTime,uNight;varying vec3 vW;${NOISE}
vec3 gN;float gR,gWalk,gRoad;
vec3 D(float l,vec2 p){return texture(dA,vec3(p,l)).rgb;}`)
      .replace('#include <map_fragment>', `
vec2 muv=(vW.xz-vec2(${X0}.,${Z0}.)+2.5)/vec2(${NX * S}.,${NZ * S}.);vec2 suv=(vW.xz-vec2(${X0}.,${Z0}.))/vec2(${(NX - 1) * S}.,${(NZ - 1) * S}.);
float dist=length(vW-cameraPosition);vec4 nn=texture2D(nT,muv);vec3 N0;N0.xz=nn.rg*2.-1.;N0.y=sqrt(max(.05,1.-dot(N0.xz,N0.xz)));
vec3 gc=texture2D(gT,suv).rgb;vec3 sat=texture2D(satT,suv).rgb;
vec2 tc=floor(vW.xz/${TM}.);vec2 tf=vW.xz/${TM}.-tc;vec2 ti=mod(tc,${TN}.);vec4 vv=texelFetch(vT,ivec2(ti+.5),0);
vec3 rm=texture2D(rF,suv).rgb;
vec2 gx=dFdx(vW.xz)/${TM}.*(1.-2.*${GT}),gy=dFdy(vW.xz)/${TM}.*(1.-2.*${GT});
vec3 rn=textureGrad(rT,vec3(${GT}+tf*(1.-2.*${GT}),ti.y*${TN}.+ti.x),gx,gy).rgb;
float use=(abs(vv.x*255.-80.-tc.x)+abs(vv.y*255.-80.-tc.y)<.5)?1.-smoothstep(140.,188.,dist):0.;rm=mix(rm,rn,use);
float sharp=clamp(1.-dist/90.,0.,1.);
float road=mix(rm.r,smoothstep(.4,.6,rm.r),sharp),mark=mix(rm.b,smoothstep(.3,.7,rm.b),sharp),yel=smoothstep(.35,.65,rm.g)*mark,walk=mix(rm.g,smoothstep(.4,.6,rm.g),sharp)*(1.-road);
road*=step(.8,vW.y);walk*=step(.8,vW.y);float edge=rm.r*(1.-rm.r)*4.*sharp;
float slope=1.-N0.y;float urb=smoothstep(.25,.7,gc.r)*(1.-smoothstep(.12,.3,slope));float gre=gc.g;
vec2 p1=vW.xz*.31,p2=vW.xz*.043+7.3;float nz=fbm(vW.xz*.021),nf=vn(vW.xz*.6);
float far=smoothstep(40.,260.,dist);
vec3 dG=mix(D(2.,p1),D(2.,p2),.35+.4*far),dD=mix(D(3.,p1*.8),D(3.,p2),.35+.4*far);
vec3 rk=D(4.,vec2(vW.x+vW.z,vW.y*1.3)*.07)*.6+D(4.,vW.xz*.05)*.4;
vec3 satL=sat*1.75+.012;float sl=dot(satL,vec3(.3,.6,.1));
vec3 cg=dG/vec3(.31,.23,.10)*mix(vec3(.055,.085,.022),satL,.45);
vec3 cd=dD/vec3(.42,.30,.19)*mix(vec3(.20,.145,.075),satL*1.1,.6);
float isG=smoothstep(.3,.7,gre+(nz-.5)*.5);vec3 nat=mix(cd,cg,isG);float natL=mix(3.,2.,isG);
float ro=smoothstep(.2,.36,slope+(nz-.5)*.12);nat=mix(nat,rk/vec3(.23,.145,.08)*mix(vec3(.13,.095,.065),satL,.35),ro);
float sn=${isNY ? '.25*gc.b' : 'max(gc.b,(1.-smoothstep(1.2,3.,vW.y))*(1.-urb))'};nat=mix(nat,D(5.,p1)*1.25*vec3(1.25,1.1,.95),smoothstep(.3,.7,sn));
vec3 cw=mix(D(1.,vW.xz*.42),D(6.,vW.xz*.12),.45+.5*far)*vec3(.86,.86,.85);vec3 cu=mix(D(6.,vW.xz*.17)*1.05,cg*.9,smoothstep(.62,.7,nz)*.8);
vec3 cr=mix(D(0.,vW.xz*.33),D(0.,vW.xz*.061),.4+.3*far);vec3 ck=texture(dA,vec3(vW.xz*.12,8.)).rgb;cr=cr*.86+.008;cr=mix(cr,ck*.62,smoothstep(.42,.62,fbm(vW.xz*.016+3.))*(1.-.6*far));cr*=.86+.5*(fbm(vW.xz*.11)-.35);
vec2 pg=floor(vW.xz/vec2(7.,4.));vec2 pf=fract(vW.xz/vec2(7.,4.));float pa=step(.93,h21(pg))*step(.12,pf.x)*step(pf.x,.8)*step(.2,pf.y)*step(pf.y,.75);cr=mix(cr,cr*.84,pa*(1.-far));cr*=1.-.35*smoothstep(.62,.8,fbm(vW.xz*.5+40.));
vec2 mg=vW.xz/23.;vec2 mo=(fract(mg)-.5-.35*(vec2(h21(floor(mg)),h21(floor(mg)+9.))-.5))*23.;float mh=length(mo);cr=mix(cr,vec3(.05,.045,.04)*(.7+.6*step(.5,fract(mo.x*9.))*step(.5,fract(mo.y*9.))),smoothstep(.37,.35,mh)*step(.45,h21(floor(mg)+3.))*(1.-far));
${isNY ? 'if(false)' : 'if(vW.x>5205.&&vW.x<5325.&&vW.z>1935.&&vW.z<2000.)'}{vec2 bq=vec2(vW.x/.22,vW.z/.075);bq.x+=.5*mod(floor(bq.y),2.);float mo=max(smoothstep(.93,1.,fract(bq.x)),smoothstep(.84,1.,fract(bq.y)))*smoothstep(40.,12.,dist);cr=mix(vec3(.27,.085,.05)*(.75+.5*h21(floor(bq))),vec3(.25,.22,.19),mo*.7);cr=mix(cr,vec3(.27,.09,.055),smoothstep(15.,50.,dist));urb*=.15;isG=.9;nat=cg*.8;}
${isNY ? 'nat*=.9;if(min(muv.x,muv.y)<.001||max(muv.x,muv.y)>.999){float bl=h21(floor(vW.xz/vec2(38.,27.))),bg=h21(floor(vW.xz/vec2(310.,240.)));nat=mix(mix(vec3(.15,.125,.10),vec3(.24,.225,.20),bl),vec3(.045,.065,.028),smoothstep(.45,.62,fbm(vW.xz*.0016)+.18*(bg-.5)+.25*(bl-.5)));nat*=.8;urb=0.;walk=0.;road=0.;}' : ''}nat*=.70;cu*=.82;vec3 col=mix(nat,cu,urb);col=mix(col,cw,walk);col=mix(col,cr,road);col=mix(col,vec3(.42,.41,.38),edge*.3*(1.-mark));
float wear=.62+.38*smoothstep(.25,.6,nf*.5+fbm(vW.xz*2.3)*.6);
col=mix(col,mix(vec3(.62),vec3(.62,.36,.045),yel),mark*wear*road);
col=mix(col,vec3(.03,.045,.035),smoothstep(-.2,-3.,vW.y));
diffuseColor.rgb=col;
vec3 nl=mix(mix(texture(nA,vec3(p1*.8,natL)).rgb,texture(nA,vec3(vW.xz*.05,4.)).rgb,ro),texture(nA,vec3(vW.xz*.42,1.)).rgb,max(walk,urb));
nl=mix(nl,texture(nA,vec3(vW.xz*.33,0.)).rgb,road);gR=mix(mix(.95,nl.b,.5),nl.b*.55+.32,road);gR=mix(gR,.5,mark*road);
vec2 nd=(nl.rg*2.-1.)*(1.-far)*1.1;gN=normalize(N0+vec3(nd.x,0.,-nd.y)*mix(1.,.7,road));gRoad=road;gWalk=walk;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gR;')
      .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize((viewMatrix*vec4(gN,0.)).xyz);vec3 nonPerturbedNormal=normal;float faceDirection=1.;')
      .replace('#include <normal_fragment_maps>', '')
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance+=col*uNight*max(gRoad,gWalk)*vec3(1.,.62,.3)*(.12+.5*pow(vn(vW.xz*.035),2.));`);
  }
}
