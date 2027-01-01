// Yakın sokak geometrisi: bordür, kaldırım, şerit çizgileri, geçitler — hepsi gerçek üçgenler (doku değil)
import { isNY } from './sehir.js';
import { THREE, terrain, lit, U, NOISE, clamp, hash } from './core.js';
import { net, at } from './land.js';
const TM = 96, Y = [.60, .33, .035], WH = [.60, .60, .57];
const o = {}, o2 = {};
// Kenar ucunun, kesişen yolların alanından çıktığı mesafe (açı ve çift yol dahil)
export function cutEnds(city) {
  const inside = (E, s, hw) => {                                 // E üzerindeki kesit başka bir yolun içinde mi?
    at(E, s, o); const px = -o.dz, pz = o.dx; for (const q of [-hw, 0, hw]) { const x = o.x + px * q, z = o.z + pz * q; for (const F of net.grid.get(Math.floor(x / TM) + ',' + Math.floor(z / TM)) || []) {
      if (F === E || F.c > 5 || F.br) continue; for (let k = 1; k < F.p.length; k++) { const a = F.p[k - 1], b = F.p[k], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); if (L < .05) continue; if (Math.abs((dx * o.dx + dz * o.dz) / L) > .86) continue; const t = ((x - a[0]) * dx + (z - a[1]) * dz) / L / L; if (t < -.02 || t > 1.02) continue; const d = Math.abs((x - a[0]) * dz - (z - a[1]) * dx) / L; if (d < F.w / 2 + .3) return true; } } } return false; };
  for (const E of net.edges) { if (E.c > 5 || E.br) { E.k0 = E.ca || 0; E.k1 = E.len - (E.cb || 0); continue; } const hw = E.w * .46; let a = 0, b = E.len; const da = net.adj[E.a].filter(e => e.c < 6).length > 2, db = net.adj[E.b].filter(e => e.c < 6).length > 2; if (da) while (a < E.len && a < 34 && inside(E, a, hw)) a += .6; if (db) while (b > 0 && E.len - b < 34 && inside(E, b, hw)) b -= .6; E.k0 = a; E.k1 = b; E.j0 = da; E.j1 = db; E.cw = []; E.st = []; }
  const attach = (P, f, mx) => { for (let i = 0; i < P.length; i += 2) { const x = P[i] / 10, z = P[i + 1] / 10; let b = null, bd = mx, bs = 0; for (const E of net.grid.get(Math.floor(x / TM) + ',' + Math.floor(z / TM)) || []) { if (E.c > 5 || E.br || E.link && E.c < 2) continue; for (let k = 1; k < E.p.length; k++) { const p = E.p[k - 1], q = E.p[k], dx = q[0] - p[0], dz = q[1] - p[1], L2 = dx * dx + dz * dz || 1, t = clamp(((x - p[0]) * dx + (z - p[1]) * dz) / L2, 0, 1), d = Math.hypot(p[0] + dx * t - x, p[1] + dz * t - z); if (d < bd) { bd = d; b = E; bs = E.s[k - 1] + t * Math.sqrt(L2); } } } if (b) f(b, bs); } };
  attach(city.cross, (E, s) => { const a = E.k0 + 2.1, b = E.k1 - 2.1; if (b < a) return; s = clamp(s, a, b); if (!E.cw.some(q => Math.abs(q - s) < 7)) E.cw.push(s); }, 2.5);
  attach(city.stop, (E, s) => E.st.push(s), 6);
}
export class Streets {
  constructor(land) {
    this.land = land; this.group = new THREE.Group(); this.tiles = new Map(); const uv = land.U;
    this.mat = lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 }), 'street', s => {
      s.uniforms.dA = uv.dA; s.uniforms.nA = uv.nA; s.uniforms.uNight = U.uNight;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aM;varying vec3 vM;varying vec3 vW;varying vec2 vU2;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvM=aM;vW=position;vU2=uv;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nif(aM.x>.5)gl_Position.z-=gl_Position.w*min(.0004,.00002+.02/(1.+dot(mvPosition.xyz,mvPosition.xyz)));');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vM;varying vec3 vW;varying vec2 vU2;uniform highp sampler2DArray dA,nA;uniform float uNight;float gRr;vec3 gNq;' + NOISE)
        .replace('#include <color_fragment>', `float ds=length(vW-cameraPosition);gNq=vec3(0.);
        if(vM.x>.5){${isNY ? '' : 'if(vW.x>5205.&&vW.x<5325.&&vW.z>1935.&&vW.z<2000.)discard;'}float w=fbm(vW.xz*5.)*.55+fbm(vW.xz*.7)*.6;float al=smoothstep(.22,.46,w)*.72+.28;al*=1.-smoothstep(.90,1.,abs(vU2.x*2.-1.))*.35;if(al<.2+.12*h21(floor(vW.xz*160.))*step(ds,9.))discard;diffuseColor.rgb=vColor*mix(.62,1.,al)*(.86+.2*vn(vW.xz*9.));gRr=.62;}
        else{ // kaldırım: 3 ft karolaj, leke, sakız, bordür
          vec3 c=texture(dA,vec3(vW.xz*.23,6.)).rgb;float lm=dot(c,vec3(.33))/.14;vec3 base=vec3(.27,.262,.245)*mix(1.,lm,.55);base*=.78+.4*fbm(vW.xz*.35);base*=1.-.22*smoothstep(.55,.72,fbm(vW.xz*1.9+9.));
          vec2 g=abs(fract(vU2/vec2(.915))-.5)*.915;float fw=fwidth(vU2.x)+fwidth(vU2.y);float jn=max(smoothstep(.447-fw,.452,g.x),smoothstep(.447-fw,.452,g.y))*smoothstep(38.,10.,ds)*step(vM.y,.5);float sl=h21(floor(vU2/.915));base*=(1.-jn*.42)*(.94+.12*sl);
          base*=1.-.5*smoothstep(.80,.83,vn(vW.xz*7.))*step(ds,30.)*.6;
          if(vM.y>.5){base=vec3(.40,.39,.36)*(.68+.5*fbm(vW.xz*vec2(1.3)));base*=1.-.35*smoothstep(.03,.0,vU2.y);}
          diffuseColor.rgb=base;gRr=.86;vec3 n=texture(nA,vec3(vW.xz*.23,6.)).rgb*2.-1.;gNq=vec3(n.x,0.,-n.y)*.5*smoothstep(50.,8.,ds);}`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRr;').replace('#include <normal_fragment_maps>', 'normal=normalize(normal+(viewMatrix*vec4(gNq,0.)).xyz);')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*uNight*vec3(1.,.62,.3)*(.12+.5*pow(vn(vW.xz*.035),2.));');
    });
  }
  tile(key) {
    const P = [], N = [], C = [], T = [], M = [], I = [], L = this.land; const [tx, tz] = key.split(',').map(Number), x0 = tx * TM, z0 = tz * TM, own = E => { const m = at(E, E.len / 2, o2); return Math.floor(m.x / TM) === tx && Math.floor(m.z / TM) === tz; };
    const v = (x, y, z, n, c, u, w, m) => { P.push(x, y, z); N.push(...n); C.push(...c); T.push(u, w); M.push(...m); return P.length / 3 - 1; }, up = [0, 1, 0];
    const gn = (x, z) => { const a = terrain(x - 1, z), b = terrain(x + 1, z), c = terrain(x, z - 1), d = terrain(x, z + 1), l = Math.hypot(a - b, 2, c - d); return [(a - b) / l, 2 / l, (c - d) / l]; };
    // kenar boyunca şerit (off merkezli, w genişlik)
    const ribbon = (E, a, b, off, w, col) => { if (b - a < .3) return; const n = Math.ceil((b - a) / 1.6); let p = -1; for (let i = 0; i <= n; i++) { at(E, a + (b - a) * i / n, o); const px = -o.dz, pz = o.dx, xa = o.x + px * (off - w / 2), za = o.z + pz * (off - w / 2), xb = o.x + px * (off + w / 2), zb = o.z + pz * (off + w / 2), g = gn(o.x, o.z), i0 = v(xa, terrain(xa, za) + .018, za, g, col, 0, 0, [1, 0, 0]); v(xb, terrain(xb, zb) + .018, zb, g, col, 1, 0, [1, 0, 0]); if (p >= 0) I.push(p, i0 + 1, p + 1, p, i0, i0 + 1); p = i0; } };
    const dash = (E, a, b, off, w, col, on, gap) => { const n = Math.max(1, Math.round((b - a + gap) / (on + gap))), st = (b - a + gap) / n; for (let i = 0; i < n; i++) ribbon(E, a + i * st, Math.min(b, a + i * st + on), off, w, col); };
    const bar = (E, s, off, len, wid, col) => ribbon(E, s - len / 2, s + len / 2, off, wid, col);
    for (const E of net.grid.get(key) || []) {
      if (E.c > 5 || E.br || !own(E)) continue; let a = E.k0, b = E.k1; if (b - a < 1) continue; const hw = E.w / 2;
      // ---- kaldırım + bordür
      for (const sd of [-1, 1]) {
        const sw = sd < 0 ? E.sl : E.sr; if (sw < .8) continue; const s0 = E.j0 ? a + .9 : 0, s1 = E.j1 ? b - .9 : E.len; if (s1 - s0 < 1.5) continue; const n = Math.ceil((s1 - s0) / 2.4), K = [[hw, 0], [hw + .02, 1], [hw + .17, 1], [hw + .17, 1], [hw + sw * .5, 1], [hw + sw, 1]]; let p = -1;
        for (let i = 0; i <= n; i++) { const s = s0 + (s1 - s0) * i / n; at(E, s, o); const px = -o.dz * sd, pz = o.dx * sd, cut = [sw * .6, sw * .95].every(e => L.road(o.x + px * (hw + e), o.z + pz * (hw + e)) === 2), rm = Math.min(1, E.j0 ? .1 + (s - s0) / 1.7 : 1, E.j1 ? .1 + (s1 - s) / 1.7 : 1) * .15, g = gn(o.x + px * hw, o.z + pz * hw), sn = [-px, .15, -pz]; let q = -1; K.forEach(([d, h], k) => { const x = o.x + px * d, z = o.z + pz * d, y = terrain(x, z) + (h ? rm + .012 : -.05), id = v(x, y, z, k < 2 && !h ? sn : k === 1 ? sn : g, WH, d - hw, k < 3 ? (k === 0 ? 0 : k === 1 ? .15 : .3) : s, [0, k < 3 ? 1 : 0, 0]); if (!k) q = id; }); if (cut) { p = -1; continue; } if (p >= 0) for (const k of [0, 1, 3, 4]) { const A = p + k, B = p + k + 1, D = q + k, F = q + k + 1; sd > 0 ? I.push(A, D, B, B, D, F) : I.push(A, B, D, B, F, D); } p = q; }
      }
      if (E.toll) { at(E, E.len * .5, o); if (E.len > 90) ribbon(E, E.len * .22, E.len * .80, -E.w / 2 - .25, .12, WH); continue; }
      // ---- çizgiler
      const cw = E.cw || [], sigA = net.sig.has(E.a), sigB = net.sig.has(E.b); let m0 = a + .4, m1 = b - .4;
      for (const s of cw) { const big = sigA || sigB || E.c < 5; if (big && hash(E.name + 3, 11) > .25) { for (let q = -hw + .75; q < hw - .5; q += 1.22) bar(E, s, q, 3, .6, WH); } else { for (const e of [-1.55, 1.55]) for (const k of [s + e]) { ribbonAcross(E, k); } } if (s < a + 9) m0 = Math.max(m0, s + 2.7); if (s > b - 9) m1 = Math.min(m1, s - 2.7); }
      function ribbonAcross(E, s) { at(E, s, o); const px = -o.dz, pz = o.dx, n = Math.ceil(E.w / 2), wd = .15; let p = -1; for (let i = 0; i <= n; i++) { const q = -hw + .5 + (E.w - 1) * i / n, xa = o.x + px * q - o.dx * wd, za = o.z + pz * q - o.dz * wd, xb = o.x + px * q + o.dx * wd, zb = o.z + pz * q + o.dz * wd, g = gn(xa, za), k = v(xa, terrain(xa, za) + .018, za, g, WH, 0, 0, [1, 0, 0]); v(xb, terrain(xb, zb) + .018, zb, g, WH, 1, 0, [1, 0, 0]); if (p >= 0) I.push(p, p + 1, k + 1, p, k + 1, k); p = k; } }
      const stop = (s, dir) => { const l = E.ow ? -hw + .5 : dir > 0 ? .25 : -hw + .5, r = E.ow ? hw - .5 : dir > 0 ? hw - .5 : -.25; at(E, s, o); const px = -o.dz, pz = o.dx, n = Math.ceil((r - l) / 1.5), wd = .16; let p = -1; for (let i = 0; i <= n; i++) { const q = l + (r - l) * i / n, xa = o.x + px * q - o.dx * wd, za = o.z + pz * q - o.dz * wd, xb = o.x + px * q + o.dx * wd, zb = o.z + pz * q + o.dz * wd, g = gn(xa, za), k = v(xa, terrain(xa, za) + .018, za, g, WH, 0, 0, [1, 0, 0]); v(xb, terrain(xb, zb) + .018, zb, g, WH, 1, 0, [1, 0, 0]); if (p >= 0) I.push(p, p + 1, k + 1, p, k + 1, k); p = k; } };
      if (m1 - m0 > 7 && E.c > 1) { const sB = sigB || E.st.some(s => s > E.len - 26), sA = sigA || E.st.some(s => s < 26); if (E.j1 && sB) { stop(m1 - .4, 1); m1 -= 1.1; } if (E.j0 && sA && !E.ow) { stop(m0 + .4, -1); m0 += 1.1; } }
      if (m1 - m0 < 6 || E.w < 6 && E.c > 1) continue;
      if (E.c < 2 || E.link) { ribbon(E, a, b, -hw + .45, .13, E.ow ? Y : WH); ribbon(E, a, b, hw - .45, .13, WH); if (!E.ow) for (const q of [-.16, .16]) ribbon(E, a, b, q, .11, Y); const n = Math.max(1, Math.round((E.w - .9) / 3.4)); for (let k = 1; k < n; k++) { const q = -hw + .45 + (E.w - .9) * k / n; if (E.ow || Math.abs(q) > 1) dash(E, m0, m1, q, .12, WH, 3.05, 9.15); } }
      else {
        const park = E.w > 9.5 ? 2.25 : E.w > 7.4 && E.ow ? 2 : 0, dv = E.w - 2 * park;
        if (E.ow) { const n = Math.max(1, Math.round(dv / 3.2)); for (let k = 1; k < n; k++) dash(E, m0, m1, -dv / 2 + dv * k / n, .11, WH, 2.1, 5.2); }
        else if (E.c < 5) { for (const q of [-.15, .15]) ribbon(E, m0, m1, q, .1, Y); const n = Math.round(dv / 2 / 3.1); for (let k = 1; k < n; k++) for (const e of [-1, 1]) dash(E, m0, m1, e * dv / 2 * k / n, .11, WH, 2.1, 5.2); }
        if (park && E.c < 5 && m1 - m0 > 14) for (const e of [-1, 1]) if ((e < 0 ? E.sl : E.sr) > 0) for (let s = m0 + 4; s < m1 - 3; s += 6.1) { ribbon(E, s, s + .1, e * (hw - 1.15), 1.9, WH); ribbon(E, s - .28, s + .38, e * (hw - 2.12), .1, WH); } // park T'leri
      }
    }
    if (!I.length) return null;
    for (let k = 0; k < I.length; k += 3) { const a = I[k] * 3, b = I[k + 1] * 3, c = I[k + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2]; if ((uy * vz - uz * vy) * N[a] + (uz * vx - ux * vz) * N[a + 1] + (ux * vy - uy * vx) * N[a + 2] < 0) { const t = I[k + 1]; I[k + 1] = I[k + 2]; I[k + 2] = t; } } // yönü normale eşitle
    const g = new THREE.BufferGeometry(), f = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); f('position', P, 3); f('normal', N, 3); f('color', C, 3); f('uv', T, 2); f('aM', M, 3); g.setIndex(I); g.computeBoundingSphere(); const m = new THREE.Mesh(g, this.mat); m.receiveShadow = true; return m;
  }
  update(x, z, budget = 1) {
    const cx = Math.floor(x / TM), cz = Math.floor(z / TM), td = []; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const k = (cx + i) + ',' + (cz + j); if (!this.tiles.has(k)) td.push([i * i + j * j, k]); } td.sort((a, b) => a[0] - b[0]); for (const [, k] of td.slice(0, budget)) { const m = this.tile(k); this.tiles.set(k, m); if (m) this.group.add(m); }
    for (const [k, m] of this.tiles) { const [i, j] = k.split(',').map(Number); if (Math.max(Math.abs(i - cx), Math.abs(j - cz)) > 3) { if (m) { this.group.remove(m); m.geometry.dispose(); } this.tiles.delete(k); } }
  }
}
