// Şehir: 45.946 gerçek bina ayak izi; prosedürel cephe shader'ı, cumbalar, kornişler, simge yapılar
import { M, isNY } from './sehir.js';
import { THREE, X0, Z0, terrain, H, lit, U, NOISE, Geo, hash, clamp } from './core.js';
import { cut } from './simge-ny.js';
import { WALL } from './bridge.js';
import { facadeMaterial } from './facade.js';
const CX = X0 + 5500, CZ = Z0 + 4500, CH = 500, DC = 125;
export const bgrid = new Map(); const BG = 32;                     // çarpışma ızgarası
export const FH = (st, H) => { const f = [3.3, 3.2, 3.2, 3.7, 3.9, 4.1, 3, 3.5][st], cr = st < 3 ? .95 : .3; return Math.max(2.4, (H - cr) / Math.max(1, Math.floor((H - cr) / f + .45))); };
const ESC = (st, b) => st === 1 && b.s2 < (isNY ? 165 : 95) || st === 5 && b.s2 < 130 || isNY && st === 2 && b.s2 < 110;
export class City {
  constructor(buf, land, A) {
    this.land = land; this.B = []; this.group = new THREE.Group(); this.det = new Map(); this.dgrid = new Map(); const dv = new DataView(buf); let o = 0;
    while (o < buf.byteLength) {
      const n = dv.getUint8(o), t = dv.getUint8(o + 1), st0 = isNY ? dv.getUint8(o + 6) : undefined, sd = isNY ? dv.getUint8(o + 7) : 0, h = dv.getUint16(o + 2, true) / 10, mh = dv.getUint16(o + 4, true) / 10; o += isNY ? 8 : 6; const p = new Float32Array(n * 2); let cx = 0, cz = 0, g = 1e9, gx = -1e9;
      for (let i = 0; i < n; i++, o += 4) { const x = p[i * 2] = dv.getInt16(o, true) / 5 + CX, z = p[i * 2 + 1] = dv.getInt16(o + 2, true) / 5 + CZ; cx += x; cz += z; const y = terrain(x, z); g = Math.min(g, y); gx = Math.max(gx, y); }
      this.B.push({ p, n, ty: t & 15, rf: t >> 4, h: Math.max(h, 3), mh, x: cx / n, z: cz / n, y: g, y1: gx, s: isNY ? sd : Math.floor(hash(cx, cz) * 255), s2: Math.floor((isNY ? hash(sd, st0 + 3) : hash(cz, cx)) * 255) }); if (isNY) this.B[this.B.length - 1].st = st0;
    }
    if (isNY) this.B = this.B.filter(b => !cut(b)); else this.B = this.B.filter(b => Math.hypot(b.x - 240, b.z - 1421) > 6);          // gişe saçağı köprü modelinde kurulur
    this.mat = facadeMaterial(A); this.fine = new Map(); const chunks = new Map();
    this.B.forEach((b, id) => {
      const k = Math.floor((b.x - X0) / CH) + Math.floor((b.z - Z0) / CH) * 64; if (!chunks.has(k)) chunks.set(k, []); chunks.get(k).push(b);
      const d = Math.floor(b.x / DC) + ',' + Math.floor(b.z / DC); if (!this.dgrid.has(d)) this.dgrid.set(d, []); this.dgrid.get(d).push(b);
      if (b.mh > 4) return; for (let i = 0; i < b.n; i++) { const j = (i + 1) % b.n, ax = b.p[i * 2], az = b.p[i * 2 + 1], bx = b.p[j * 2], bz = b.p[j * 2 + 1], e = [ax, az, bx, bz, b.y + b.h, b];
        for (let x = Math.floor((Math.min(ax, bx) - 3) / BG); x <= Math.floor((Math.max(ax, bx) + 3) / BG); x++) for (let z = Math.floor((Math.min(az, bz) - 3) / BG); z <= Math.floor((Math.max(az, bz) + 3) / BG); z++) { const q = x * 4096 + z; let a = bgrid.get(q); if (!a) bgrid.set(q, a = []); a.push(e); } }
    });
    this.chunks = [...chunks.values()];
  }
  *build() { let i = 0; for (const c of this.chunks) { this.chunk(c); if (++i % 6 === 0) yield i / this.chunks.length; } isNY || this.landmarks(); }
  style(b) {                                                      // 0 viktoryen 1 apartman 2 dükkân üstü 3 modern bant 4 cam kule 5 tuğla/endüstri 6 otopark
    if (b.st !== undefined) return b.st; const h = b.h, a = this.area(b); let t = b.ty;
    if (t === 6) return b.st = 6; if (t === 5) return b.st = 5; if (h > 75) return b.st = b.s < 150 ? 4 : 3; if (h > 38) return b.st = b.s < 90 ? 4 : b.s < 190 ? 3 : 1;
    if (t === 4) return b.st = b.s < 120 ? 3 : 5; if (t === 3 || t === 7) return b.st = 2; if (h < 10 && a > 420) return b.st = b.s < 120 ? 2 : b.s < 200 ? 5 : 3; if (t === 2) return b.st = 0; if (a > 900) return b.st = b.s < 110 ? 5 : b.s < 180 ? 3 : 2;
    return b.st = h < 14.5 ? (b.s < 185 ? 0 : 1) : h < 22 ? (b.s < 110 ? 0 : 1) : b.s < 60 ? 5 : 1;
  }
  area(b) { if (b.ar) return b.ar; let a = 0; for (let i = 0; i < b.n; i++) { const j = (i + 1) % b.n; a += b.p[i * 2] * b.p[j * 2 + 1] - b.p[j * 2] * b.p[i * 2 + 1]; } b.sg = a > 0 ? 1 : -1; return b.ar = Math.abs(a / 2); }
  chunk(L) {
    let nv = 0; for (const b of L) nv += b.n * 5; const P = new Float32Array(nv * 3), N = new Int8Array(nv * 4), A = new Float32Array(nv * 4), T = new Uint8Array(nv * 4), I = []; let k = 0;
    const v = (x, y, z, nx, ny, nz, a, b, c, d, t, s, s2, f) => { P[k * 3] = x; P[k * 3 + 1] = y; P[k * 3 + 2] = z; N[k * 4] = nx * 127; N[k * 4 + 1] = ny * 127; N[k * 4 + 2] = nz * 127; A[k * 4] = a; A[k * 4 + 1] = b; A[k * 4 + 2] = c; A[k * 4 + 3] = d; T[k * 4] = t; T[k * 4 + 1] = s; T[k * 4 + 2] = s2; T[k * 4 + 3] = f; return k++; };
    for (const b of L) {
      const st = this.style(b), y0 = b.y + b.mh, y1 = b.y + b.h, base = b.mh > 1 ? y0 : Math.min(b.y1 + .1, b.y + 2.8); this.area(b); b.base = base; b.fr = []; const yb = b.mh > 1 ? y0 : b.y - 1.5;
      for (let i = 0; i < b.n; i++) {
        const j = (i + 1) % b.n, ax = b.p[i * 2], az = b.p[i * 2 + 1], cx = b.p[j * 2], cz = b.p[j * 2 + 1], l = Math.hypot(cx - ax, cz - az); if (l < .05) continue; const nx = (cz - az) / l * b.sg, nz = -(cx - ax) / l * b.sg, mx = (ax + cx) / 2, mz = (az + cz) / 2;
        let f = 0; if (l > 1.2) for (const t of l > 9 ? [0, -.3, .3] : [0]) { for (const r of [2.5, 5, 8, 11]) if (this.land.road(mx + (cx - ax) * t + nx * r, mz + (cz - az) * t + nz * r)) { f = 1; break; } if (f) break; } b.fr.push(f);
        const q0 = v(ax, yb, az, nx, 0, nz, 0, yb - base, l, y1 - base, st, b.s, b.s2, f), q1 = v(cx, yb, cz, nx, 0, nz, l, yb - base, l, y1 - base, st, b.s, b.s2, f), q2 = v(cx, y1, cz, nx, 0, nz, l, y1 - base, l, y1 - base, st, b.s, b.s2, f), q3 = v(ax, y1, az, nx, 0, nz, 0, y1 - base, l, y1 - base, st, b.s, b.s2, f);
        b.sg > 0 ? I.push(q0, q2, q1, q0, q3, q2) : I.push(q0, q1, q2, q0, q2, q3);
      }
      const c = []; for (let i = 0; i < b.n; i++) c.push(new THREE.Vector2(b.p[i * 2], b.p[i * 2 + 1])); const k0 = k; for (const q of c) v(q.x, y1, q.y, 0, 1, 0, q.x, q.y, 0, y1 - base, 8, b.s, b.s2, 0);
      for (const t of THREE.ShapeUtils.triangulateShape(c, [])) { const [p, q, r] = t, w = (c[q].x - c[p].x) * (c[r].y - c[p].y) - (c[q].y - c[p].y) * (c[r].x - c[p].x); w > 0 ? I.push(k0 + p, k0 + r, k0 + q) : I.push(k0 + p, k0 + q, k0 + r); }
    }
    this.group.add(this.mesh(P.subarray(0, k * 3), N.subarray(0, k * 4), A.subarray(0, k * 4), T.subarray(0, k * 4), I));
  }
  mesh(P, N, A, T, I) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('aA', new THREE.BufferAttribute(A, 4)); g.setAttribute('aT', new THREE.BufferAttribute(T, 4));
    g.setIndex(P.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(I, 1) : new THREE.Uint16BufferAttribute(I, 1)); g.computeBoundingSphere(); const m = new THREE.Mesh(g, this.mat); m.castShadow = m.receiveShadow = true; return m;
  }
  // ---- yakın detay: cumba, korniş, çatı ekipmanı
  detail(key) {
    const P = [], N = [], A = [], T = [], I = []; const q = (a, b, c, d, n, uv, h, l, t, bd, f) => { const k = P.length / 3; for (const [i, p] of [a, b, c, d].entries()) { P.push(...p); N.push(n[0] * 127, n[1] * 127, n[2] * 127, 0); A.push(uv[i * 2], uv[i * 2 + 1], l, h); T.push(t, bd.s, bd.s2, f); } I.push(k, k + 1, k + 2, k, k + 2, k + 3); };
    for (const b of this.dgrid.get(key) || []) {
      if (b.mh > 1 || b.base === undefined) continue; const st = this.style(b), y1 = b.y + b.h, H0 = y1 - b.base; let e = -1;
      for (let i = 0; i < b.n; i++) {
        const j = (i + 1) % b.n, ax = b.p[i * 2], az = b.p[i * 2 + 1], cx = b.p[j * 2], cz = b.p[j * 2 + 1], l = Math.hypot(cx - ax, cz - az); if (l < .05) continue; e++; if (!b.fr[e] || l < 3.2) continue;
        let tx = (cx - ax) / l, tz = (cz - az) / l; const nx = tz * b.sg, nz = -tx * b.sg; let ox = ax, oz = az; if (b.sg > 0) { ox = cx; oz = cz; tx = -tx; tz = -tz; }   // dışarıdan bakınca soldan sağa
        const pt = (u, y, d) => [ox + tx * u + nx * d, y, oz + tz * u + nz * d], n = [nx, 0, nz];
        const slab = (u0, u1, y, h, d, t) => { q(pt(u0, y, d), pt(u1, y, d), pt(u1, y + h, d), pt(u0, y + h, d), n, [0, 0, 1, 0, 1, 1, 0, 1], H0, l, t, b, 0); q(pt(u0, y + h, d), pt(u1, y + h, d), pt(u1, y + h, -.3), pt(u0, y + h, -.3), [0, 1, 0], [0, 0, 1, 0, 1, 1, 0, 1], H0, l, t, b, 0); q(pt(u0, y, -.02), pt(u1, y, -.02), pt(u1, y, d), pt(u0, y, d), [0, -1, 0], [0, 0, 1, 0, 1, 1, 0, 1], H0, l, t, b, 0); q(pt(u0, y, -.02), pt(u0, y, d), pt(u0, y + h, d), pt(u0, y + h, -.02), [-tx, 0, -tz], [0, 0, 1, 0, 1, 1, 0, 1], H0, l, t, b, 0); q(pt(u1, y, d), pt(u1, y, -.02), pt(u1, y + h, -.02), pt(u1, y + h, d), [tx, 0, tz], [0, 0, 1, 0, 1, 1, 0, 1], H0, l, t, b, 0); };
        const roof = !isNY && st === 0 && b.h < 13 && l > 4 && l < 14 && b.ar < 420 ? b.s2 % 5 : 9;
        if (roof === 1 || roof === 2) {                         // kiremit saçak (Sunset / Marina tipi)
          const a = y1 - .55, t = y1 + .95, k = [[0, 0, 1, 0, 1, 1, 0, 1]][0], uv = [0, 0, l, 0, l, 1.9, 0, 1.9]; q(pt(-.1, a, .62), pt(l + .1, a, .62), pt(l + .1, t, -.9), pt(-.1, t, -.9), [nx * .7, .71, nz * .7], uv, H0, l, 16, b, 0); q(pt(-.1, a - .14, .62), pt(l + .1, a - .14, .62), pt(l + .1, a, .62), pt(-.1, a, .62), n, k, H0, l, 9, b, 0); q(pt(-.1, a - .14, -.02), pt(l + .1, a - .14, -.02), pt(l + .1, a - .14, .62), pt(-.1, a - .14, .62), [0, -1, 0], k, H0, l, 9, b, 0); q(pt(l + .1, t, -.9), pt(-.1, t, -.9), pt(-.1, y1 - .1, -1.6), pt(l + .1, y1 - .1, -1.6), [-nx * .5, .8, -nz * .5], uv, H0, l, 16, b, 0);
          for (const u of [-.1, l + .1]) { const s = u < 0 ? -1 : 1; q(pt(u, a - .14, .62), pt(u, a, .62), pt(u, t, -.9), pt(u, a - .14, -.02), [tx * s, 0, tz * s], k, H0, l, 9, b, 0); } }
        else if (roof === 3 || roof === 4) {                    // üçgen alınlık + kısa beşik çatı
          const a = y1 - .25, t = a + Math.min(2.6, l * (roof === 3 ? .36 : .24)), m = l / 2, B = -Math.min(7, 3 + l * .5), o = .38, V = y1 - b.base, uv = [0, 0, 1, 0, 1, 1, 0, 1]; q(pt(0, a, .02), pt(l, a, .02), pt(m, t, .02), pt(m, t, .02), n, [0, 0, l, 0, m, t - a, m, t - a], H0, l, 17, b, 0);
          for (const s of [-1, 1]) { const e = s < 0 ? -.3 : l + .3, ey = a - .12, sl = Math.hypot(m, t - a), N1 = [tx * s * (t - a) / sl, m / sl, tz * s * (t - a) / sl]; q(pt(e, ey, o), pt(m, t + .06, o), pt(m, t + .06, B), pt(e, ey, B), N1, [0, 0, 0, sl, -B, sl, -B, 0], H0, l, 16, b, 0); q(pt(e, ey - .2, o), pt(m, t - .14, o), pt(m, t + .06, o), pt(e, ey, o), n, uv, H0, l, 9, b, 0); q(pt(e, ey - .02, o), pt(m, t + .03, o), pt(m, t + .03, .0), pt(e, ey - .02, .0), [0, -1, 0], uv, H0, l, 9, b, 0); } q(pt(0, a, B + .1), pt(l, a, B + .1), pt(m, t, B + .1), pt(m, t, B + .1), [-nx, 0, -nz], [0, 0, l, 0, m, t - a, m, t - a], H0, l, 17, b, 0); }
        else if (st < 3 || st === 5) { slab(-.12, l + .12, y1 - .55, .75, .48, 9); slab(-.05, l + .05, y1 - .95, .4, .22, 9); if (st === 0) for (let u = .3; u < l - .2; u += .48) slab(u, u + .13, y1 - .86, .3, .36, 9); }
        const fh = FH(st, H0), cw = l / Math.max(1, Math.floor(l / (st === 0 ? 1.9 : 2.7) + .5)), esc = ESC(st, b); if (!isNY && st <= 1 && H0 > 6.2 && !esc) {                    // cumbalar
          const per = st === 0 ? 4 : 2, wd = st === 0 ? 2 * cw - .36 : cw + .3, dp = .92, nc = Math.round(l / cw), top = y1 - (st === 0 ? 1.0 : 1.5), bot = b.base + fh + .12; for (let c0 = nc >= per ? 1 : 0; c0 + (st === 0 ? 2 : 1) <= nc; c0 += per) { if (nc < (st === 0 ? 2 : 2)) break;
            const c = (c0 + (st === 0 ? 1 : .5)) * cw, u = [c - wd / 2, c - wd / 2 + .68, c + wd / 2 - .68, c + wd / 2], d = [0, dp, dp, 0], V = bot - b.base, V1 = top - b.base;
            for (let s = 0; s < 3; s++) { const wl = Math.hypot(u[s + 1] - u[s], d[s + 1] - d[s]), a = pt(u[s], bot, d[s]), bb = pt(u[s + 1], bot, d[s + 1]); let mx = bb[2] - a[2], mz = -(bb[0] - a[0]); const ml = Math.hypot(mx, mz); mx /= -ml; mz /= -ml; if (mx * nx + mz * nz < 0) { mx = -mx; mz = -mz; } q(a, bb, [bb[0], top, bb[2]], [a[0], top, a[2]], [mx, 0, mz], [0, V, wl, V, wl, V1, 0, V1], H0, wl, st ? 15 : 10, b, 1); }
            const poly = (y, up, o, t) => q(pt(u[0] - o, y, 0), pt(u[3] + o, y, 0), pt(u[2] + o * .6, y, dp + o), pt(u[1] - o * .6, y, dp + o), [0, up, 0], [0, 0, 1, 0, 1, 1, 0, 1], H0, l, t, b, 0);
            const band = (y, h, o) => { const U2 = [u[0] - o, u[1] - o * .6, u[2] + o * .6, u[3] + o], D2 = [0, dp + o, dp + o, 0]; for (let s = 0; s < 3; s++) { const a = pt(U2[s], y, D2[s]), e = pt(U2[s + 1], y, D2[s + 1]); let mx = e[2] - a[2], mz = -(e[0] - a[0]); const ml = Math.hypot(mx, mz) || 1; mx /= ml; mz /= ml; if (mx * nx + mz * nz < 0) { mx = -mx; mz = -mz; } q(a, e, [e[0], y + h, e[2]], [a[0], y + h, a[2]], [mx, 0, mz], [0, 0, 1, 0, 1, 1, 0, 1], H0, l, 9, b, 0); } poly(y + h, 1, o, 9); poly(y, -1, o, 9); };
            band(bot - .1, .2, .07); band(bot - .24, .14, .0); band(top - .12, .22, .1); band(top + .1, .1, .2); for (let y = b.base + fh * 2; y < top - 1; y += fh) band(y - .05, .16, .06);
          }
        }
        if (st === 2 && b.h > 5) for (let k = 0, m = Math.max(1, Math.floor(l / 4.2 + .5)); k < m; k++) if (hash(b.s + k, b.s2) > .45) { const a = l * k / m + .3, e = l * (k + 1) / m - .3, y = b.base + 2.95; q(pt(a, y - .55, 1.15), pt(e, y - .55, 1.15), pt(e, y + .25, .02), pt(a, y + .25, .02), [nx * .55, .83, nz * .55], [0, 0, 1, 0, 1, 1, 0, 1], H0, l, 11, b, 0); q(pt(a, y - .78, 1.15), pt(e, y - .78, 1.15), pt(e, y - .55, 1.15), pt(a, y - .55, 1.15), n, [0, 0, 1, 0, 1, 1, 0, 1], H0, l, 11, b, 0); }
      }
      // çatıda ahşap su kulesi
      if (isNY && b.h > 17 && b.h < 130 && this.area(b) > 130 && st !== 4 && st !== 6 && hash(b.s2 * 3.3, b.s + 1) < .58) { const r = 1.5 + hash(b.s, 11) * .7, hh = r * 2.1, lg = 2.6 + hash(b.s, 12) * 2.6, X = b.x + (hash(b.s, 13) - .5) * 4, Z = b.z + (hash(b.s, 14) - .5) * 4, Y = y1 - .1, V = (a, y, k) => [X + Math.cos(a) * k, y, Z + Math.sin(a) * k], m = 12; for (let i = 0; i < m; i++) { const a = i / m * 6.28319, c = (i + 1) / m * 6.28319, e = (a + c) / 2, w = r * 6.28319 / m; q(V(c, Y + lg, r), V(a, Y + lg, r), V(a, Y + lg + hh, r * .96), V(c, Y + lg + hh, r * .96), [Math.cos(e), 0, Math.sin(e)], [i * w + w, 0, i * w, 0, i * w, hh, i * w + w, hh], H0, w, 18, b, 0); q(V(c, Y + lg + hh - .05, r * 1.06), V(a, Y + lg + hh - .05, r * 1.06), V(a, Y + lg + hh + r * .75, .02), V(c, Y + lg + hh + r * .75, .02), [Math.cos(e) * .6, .8, Math.sin(e) * .6], [0, 0, 1, 0, 1, 1, 0, 1], H0, w, 13, b, 0); q(V(a, Y + lg, r), V(c, Y + lg, r), V(c, Y + lg, 0), V(a, Y + lg, 0), [0, -1, 0], [0, 0, 1, 0, 1, 1, 0, 1], H0, w, 13, b, 0); }
        for (let i = 0; i < 4; i++) { const a = i * 1.5708 + .78, c = a + 1.5708, leg = (p, s, t, w) => { const dx = Math.cos(w), dz = Math.sin(w), o = .09; for (const e of [[-dz, dx], [dx, dz]]) q([p[0] - e[0] * o, p[1], p[2] - e[1] * o], [p[0] + e[0] * o, p[1], p[2] + e[1] * o], [s[0] + e[0] * o, s[1], s[2] + e[1] * o], [s[0] - e[0] * o, s[1], s[2] - e[1] * o], [e[1], 0, -e[0]], [0, 0, 1, 0, 1, 1, 0, 1], H0, 1, t, b, 0); }; leg(V(a, Y, r * .9), V(a, Y + lg, r * .9), 13, a); leg(V(a, Y + .3, r * .9), V(c, Y + lg - .2, r * .9), 13, a); } }
      if (this.area(b) > 60) { const m = 1 + (b.s2 % 3); for (let k = 0; k < m; k++) { const s = k ? .6 + hash(b.s, k) * .9 : 1.6 + hash(b.s, k) * 1.4, hh = k ? .5 + hash(k, b.s2) * .7 : 1.9, x = b.x + (hash(b.s + k, 3) - .5) * Math.min(8, Math.sqrt(b.ar) * .4), z = b.z + (hash(b.s2 + k, 7) - .5) * Math.min(8, Math.sqrt(b.ar) * .4), Y = y1 - .1; const f = (a, c, d, g, n) => q(a, c, d, g, n, [0, 0, 1, 0, 1, 1, 0, 1], H0, 1, 12, b, 0), h = s / 2; f([x - h, Y, z + h], [x + h, Y, z + h], [x + h, Y + hh, z + h], [x - h, Y + hh, z + h], [0, 0, 1]); f([x + h, Y, z - h], [x - h, Y, z - h], [x - h, Y + hh, z - h], [x + h, Y + hh, z - h], [0, 0, -1]); f([x + h, Y, z + h], [x + h, Y, z - h], [x + h, Y + hh, z - h], [x + h, Y + hh, z + h], [1, 0, 0]); f([x - h, Y, z - h], [x - h, Y, z + h], [x - h, Y + hh, z + h], [x - h, Y + hh, z - h], [-1, 0, 0]); f([x - h, Y + hh, z + h], [x + h, Y + hh, z + h], [x + h, Y + hh, z - h], [x - h, Y + hh, z - h], [0, 1, 0]); } }
    }
    if (!P.length) return null; return this.mesh(new Float32Array(P), new Int8Array(N), new Float32Array(A), new Uint8Array(T), I);
  }
  // ---- 1-2 blok içindeki ince detay
  fineTile(key) {
    const P = [], N = [], A = [], T = [], I = [];
    for (const b of this.dgrid.get(key) || []) {
      if (b.mh > 1 || b.base === undefined) continue; const st = this.style(b), y1 = b.y + b.h, H0 = y1 - b.base; if (st > 2 && st !== 5 && !(isNY && st === 3)) continue; let e = -1, esc0 = 0, can = 0;
      for (let i = 0; i < b.n; i++) {
        const j = (i + 1) % b.n, ax = b.p[i * 2], az = b.p[i * 2 + 1], cx = b.p[j * 2], cz = b.p[j * 2 + 1], l = Math.hypot(cx - ax, cz - az); if (l < .05) continue; e++; if (!b.fr[e] || l < 1.2) continue;
        const tx = (cx - ax) / l, tz = (cz - az) / l, nx = tz * b.sg, nz = -tx * b.sg;
        // kutu: u yönü shader ile aynı (a→c)
        const box = (u0, u1, y0, y2, d0, d1, t) => { const q = (a, b2, c, d, n) => { const k = P.length / 3; for (const [u, y, o] of [a, b2, c, d]) { P.push(ax + tx * u + nx * o, y, az + tz * u + nz * o); N.push(n[0] * 127, n[1] * 127, n[2] * 127, 0); A.push(u, y - b.base, l, H0); T.push(t, b.s, b.s2, 0); } I.push(k, k + 1, k + 2, k, k + 2, k + 3); };
          q([u0, y0, d1], [u1, y0, d1], [u1, y2, d1], [u0, y2, d1], [nx, 0, nz]); q([u0, y2, d1], [u1, y2, d1], [u1, y2, d0], [u0, y2, d0], [0, 1, 0]); q([u0, y0, d0], [u1, y0, d0], [u1, y0, d1], [u0, y0, d1], [0, -1, 0]); q([u0, y0, d0], [u0, y0, d1], [u0, y2, d1], [u0, y2, d0], [-tx, 0, -tz]); q([u1, y0, d1], [u1, y0, d0], [u1, y2, d0], [u1, y2, d1], [tx, 0, tz]); };
        const fh = FH(st, H0), nc = Math.max(1, Math.floor(l / (st === 0 ? 1.9 : st === 1 ? 2.7 : st === 2 ? 2.5 : 3.4) + .5)), cw = l / nc, hw = st === 0 ? (isNY ? .5 : .49) : st === 1 ? (isNY ? .56 : .68) : st === 2 ? (isNY ? cw / 2 - .34 : .6) : cw / 2 - .42, yb = st === 1 ? .86 : st === 5 ? .95 : isNY ? (st ? .62 : .72) : .79, yt = Math.min(fh - .36, st === 0 ? 2.78 : st === 1 ? 2.52 : st === 2 ? 2.6 : 3.35);
        // New York apartman girişi: kaldırıma uzanan bez tente
        if (isNY && !can && (st === 1 || st === 3) && b.h > 30 && b.s % 3 && l > 9) { can = 1; const u = l / 2, y = b.base + 2.7; box(u - 1.15, u + 1.15, y, y + .5, .02, 3.3, 11); box(u - .95, u + .95, y + .5, y + .68, .02, 3.3, 11); for (const k of [u - 1.1, u + 1.06]) box(k, k + .045, y - 3.1, y, 3.2, 3.245, 12); }
        if (st === 3) continue;
        for (let f = 1; f * fh + yt < H0 - .2; f++) for (let k = 0; k < nc; k++) { const c = (k + .5) * cw, y = b.base + f * fh; if (c - hw < .15) continue; const rw = hash(b.s * 7 + k * 3.1, f + b.s2);
          if (isNY ? st === 1 && rw < .2 : st === 1 && rw < .05) { box(c - .33, c + .33, y + yb + .0, y + yb + .4, -.05, .34, 12); box(c - .29, c + .29, y + yb + .05, y + yb + .35, .34, .352, 13); }            // pencere kliması
          else if (st < 2 && rw > (b.s2 % 3 ? .93 : .7) && f < 6) { box(c - hw - .02, c + hw + .02, y + yb - .05, y + yb + .15, .04, .27, 18); box(c - hw + .03, c + hw - .03, y + yb + .15, y + yb + .33 + rw * .08, .06, .29, 19); } box(c - hw - .17, c + hw + .17, y + yb - .13, y + yb - .03, 0, .13, st === 5 ? 14 : 9);
          if (st === 0) { box(c - hw - .13, c - hw - .01, y + yb - .03, y + yt, 0, .05, 9); box(c + hw + .01, c + hw + .13, y + yb - .03, y + yt, 0, .05, 9); box(c - hw - .13, c + hw + .13, y + yt, y + yt + .16, 0, .06, 9); box(c - hw - .21, c + hw + .21, y + yt + .16, y + yt + .24, 0, .17, 9); } else if (st !== 1 || b.s % 2) box(c - hw - .12, c + hw + .12, y + yt + .02, y + yt + .15, 0, .06, st === 5 ? 14 : 9); }
        // giriş basamakları + saçak
        const shp = isNY && st === 1 && b.s2 * .37 % 1 > .36; if (st < 2 && l > 3.4 && !shp) { const bw2 = l > 6.2 ? l / Math.max(1, Math.floor(l / 7 + .5)) : 6.2, c0 = Math.min(bw2, l) / 2, dc = l > 4.6 ? c0 + 1.75 : c0 + .02; for (let s = 0; s + 3 < l || s === 0; s += bw2) { const u = s + dc; if (u + .8 > l) break; const yy = terrain(ax + tx * u + nx * .5, az + tz * u + nz * .5); let k = 0; for (let y = b.base - .02; y > yy - .3 && k < 9; y -= .17, k++) box(u - .72, u + .72, yy - .6, y, 0, .28 * (k + 1), 14); if (k > 1) for (const e of [-.74, .70]) { const n = k; box(u + e, u + e + .04, b.base - .02, b.base + .92, .22, .26, 13); box(u + e, u + e + .04, b.base - .17 * n - .1, b.base - .17 * n + .85, .28 * n - .02, .28 * n + .02, 13); for (let i = 0; i < n * 2; i++) { const t = i / (n * 2), d = .24 + (n * .28 - .24) * t, yr = b.base + .92 - .17 * n * t - .02; box(u + e - .005, u + e + .045, yr - .08 - .17 / 2, yr, d, d + .145, 13); if (i % 2) box(u + e + .01, u + e + .03, yr - .85, yr, d + .05, d + .075, 13); } }
          if (b.s % 3) for (const e of b.s % 2 ? [-.98] : [-.98, .9]) { box(u + e, u + e + .1, b.base + 2.28, b.base + 2.32, 0, .16, 13); box(u + e - .03, u + e + .13, b.base + 1.98, b.base + 2.26, .07, .23, 20); box(u + e - .05, u + e + .15, b.base + 2.26, b.base + 2.31, .05, .25, 13); }
          if (b.s2 % 4 === 0 && k < 3) for (const e of [-1.25, 1.0]) { const y = terrain(ax + tx * (u + e) + nx * .4, az + tz * (u + e) + nz * .4) + .15; box(u + e, u + e + .36, y, y + .48, .1, .46, 14); box(u + e + .03, u + e + .33, y + .48, y + 1.0 + (b.s % 5) * .08, .13, .43, 19); }
          box(u - .8, u + .8, b.base + 3.02, b.base + 3.16, 0, .42, 9); box(u - .8, u + .8, b.base + 3.16, b.base + 3.22, 0, .5, 9); } }
        if (l > 4.5) box(.06, .15, b.base - 1, y1 - .9, .02, .11, st === 0 ? 9 : 12);                       // yağmur borusu
        // San Francisco yangın merdiveni
        const esc = ESC(st, b); if (esc && !esc0 && l > 5 && H0 > 8) { esc0 = 1; const c = (Math.floor(nc / 2) + .5) * cw, u0 = c - 1.35, u1 = c + 1.35, dp = 1.05; for (let f = 1; f * fh + 2.6 < H0; f++) { const y = b.base + f * fh + .5; for (let k = 0; k < 7; k++) box(u0, u1, y, y + .025, .04 + k * .15, .1 + k * .15, 13); box(u0, u1, y - .05, y + .05, dp - .03, dp + .01, 13); for (const h of [.45, .92]) { box(u0, u1, y + h, y + h + .035, dp - .02, dp + .015, 13); box(u0, u0 + .03, y + h, y + h + .035, 0, dp, 13); box(u1 - .03, u1, y + h, y + h + .035, 0, dp, 13); } for (let k = 0; k <= 16; k++) { const u = u0 + (u1 - u0 - .02) * k / 16; box(u, u + .018, y, y + .92, dp - .01, dp + .008, 13); } for (const u of [u0, u1 - .03]) for (let k = 1; k < 6; k++) box(u, u + .018, y, y + .92, dp * k / 6, dp * k / 6 + .018, 13);
          if ((f + 1) * fh + 2.6 < H0) for (let k = 0; k < 11; k++) { const t = k / 11, u = u0 + .35 + t * 1.7; box(u, u + .2, y + fh * t, y + fh * t + .03, .36, .84, 13); box(u, u + .2, y + fh * t - .02, y + fh * t + .13, .34, .37, 13); box(u, u + .2, y + fh * t - .02, y + fh * t + .13, .84, .87, 13); } } }
      }
    }
    if (!P.length) return null; return this.mesh(new Float32Array(P), new Int8Array(N), new Float32Array(A), new Uint8Array(T), I);
  }
  update(x, z, R = 380) {
    const cx = Math.floor(x / DC), cz = Math.floor(z / DC), r = Math.ceil(R / DC); let best = null, bd = 1e9;
    for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { const d = i * i + j * j, k = (cx + i) + ',' + (cz + j); if (d <= r * r && !this.det.has(k) && this.dgrid.has(k) && d < bd) { bd = d; best = k; } }
    { let fb = null, fd = 1e9; const fr = 1.9; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const d = Math.hypot((cx + i + .5) - x / DC, (cz + j + .5) - z / DC), k = (cx + i) + ',' + (cz + j); if (d < fr && !this.fine.has(k) && this.dgrid.has(k) && d < fd) { fd = d; fb = k; } } if (fb) { const m = this.fineTile(fb); this.fine.set(fb, m); if (m) this.group.add(m); }
      for (const [k, m] of this.fine) { const [i, j] = k.split(',').map(Number); if (Math.hypot(i + .5 - x / DC, j + .5 - z / DC) > fr + .7) { if (m) { this.group.remove(m); m.geometry.dispose(); } this.fine.delete(k); } } }
    if (best) { const m = this.detail(best); this.det.set(best, m); if (m) this.group.add(m); }
    for (const [k, m] of this.det) { const [i, j] = k.split(',').map(Number); if (Math.hypot(i - cx, j - cz) > r + 2) { if (m) { this.group.remove(m); m.geometry.dispose(); } this.det.delete(k); } }
  }
  landmarks() {
    for (const e of WALL) { const S = new Set(); for (const i of [0, 2]) for (const a of [-3, 3]) for (const b of [-3, 3]) S.add(Math.floor((e[i] + a) / BG) * 4096 + Math.floor((e[i + 1] + b) / BG)); for (const q of S) { if (!bgrid.has(q)) bgrid.set(q, []); bgrid.get(q).push(e); } }
    const g = new Geo(), W = [.62, .60, .56], n4 = new THREE.Matrix4(); const T = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
    { const x = 6658, z = 2745, y = terrain(x, z); g.add(new THREE.CylinderGeometry(1.2, 33, 212, 4, 53, true).rotateY(Math.PI / 4 + .14), T(x, y + 112, z), W); g.add(new THREE.CylinderGeometry(.15, 1.9, 48, 4).rotateY(Math.PI / 4 + .14), T(x, y + 236, z), [.75, .76, .78]); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .14; if (i % 2) g.box(x + Math.sin(a) * 9, y + 150, z + Math.cos(a) * 9, 5, 60, 5, W); } for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283; g.bar([x + Math.cos(a) * 25, y - 1, z + Math.sin(a) * 25], [x + Math.cos(a + .15) * 22.5, y + 11, z + Math.sin(a + .15) * 22.5], 1.2, 1.2, W); } }
    { const x = 6390, z = 1945, y = terrain(x, z), c = [.70, .67, .6]; g.add(new THREE.CylinderGeometry(5.3, 5.8, 54, 28), T(x, y + 30, z), c); for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283; g.box(x + Math.cos(a) * 5.7, y + 29, z + Math.sin(a) * 5.7, .7, 52, .7, c); if (i % 2) g.box(x + Math.cos(a) * 5.2, y + 60, z + Math.sin(a) * 5.2, .9, 7, .9, c); } g.add(new THREE.CylinderGeometry(5.6, 5.6, 1.4, 28), T(x, y + 64, z), c); g.box(x, y + 2, z, 19, 7, 19, c); }
    { const x = 2650, z = 1893, y = terrain(x, z), c = [.60, .43, .30]; for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; for (const q of [-.12, .12]) g.add(new THREE.CylinderGeometry(1.1, 1.3, 19, 14), T(x + Math.cos(a + q) * 19, y + 9.5, z + Math.sin(a + q) * 19), c); g.box(x + Math.cos(a) * 17, y + 21, z + Math.sin(a) * 17, 7, 4, 7, c); } g.add(new THREE.CylinderGeometry(18.5, 19.5, 5, 32, 1, true), T(x, y + 24, z), c); g.add(new THREE.SphereGeometry(17.6, 32, 14, 0, 6.3, 0, Math.PI / 2), T(x, y + 26, z), [.45, .25, .14]); g.add(new THREE.CylinderGeometry(18.6, 18.6, 1.4, 32), T(x, y + 26.6, z), c); }
    { const x = 4905, z = -742, y = terrain(x, z); g.add(new THREE.CylinderGeometry(1.7, 2.3, 24, 8), T(x, y + 12, z), [.75, .74, .7]); g.add(new THREE.CylinderGeometry(1.3, 1.3, 3, 10), T(x, y + 25.5, z), [.05, .05, .06]); g.add(new THREE.ConeGeometry(1.9, 1.8, 10), T(x, y + 27.8, z), [.05, .05, .05]); }
    const m = new THREE.Mesh(g.build(), lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .75, side: THREE.DoubleSide }), 'lm', s => {
      s.uniforms.uNight = U.uNight; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp=position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;uniform float uNight;' + NOISE).replace('#include <emissivemap_fragment>', `float py=step(length(vWp.xz-vec2(6658.,2745.)),40.)*step(14.,vWp.y)*step(vWp.y,200.);float fl=fract(vWp.y/3.9),w=step(.35,fl)*step(fl,.8)*py;float ho=max(abs(fract((vWp.x)/2.4)-.5),0.);w*=step(.12,ho);w=mix(w,.4*py,smoothstep(300.,900.,length(vWp-cameraPosition)));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.03,.04,.05),w*.85);totalEmissiveRadiance+=diffuseColor.rgb*uNight*.5+w*uNight*vec3(1.,.7,.4)*.5*step(.5,h21(floor(vWp.xy/vec2(2.4,3.9))));`);
    })); m.castShadow = m.receiveShadow = true; this.group.add(m);
    // Salesforce Tower
    const pts = []; for (let i = 0; i <= 40; i++) { const t = i / 40; pts.push(new THREE.Vector2(29 * Math.pow(1 - Math.pow(t, 3.2) * .62, .9), t * 326)); } const sg = new THREE.LatheGeometry(pts, 40), sp = sg.attributes.position; for (let i = 0; i < sp.count; i++) { const x = sp.getX(i), z = sp.getZ(i), r = Math.hypot(x, z) || 1, a = Math.atan2(z, x), k = 1 / Math.pow(Math.abs(Math.cos(a)) ** 4 + Math.abs(Math.sin(a)) ** 4, .25); sp.setX(i, x * k * .82); sp.setZ(i, z * k * .82); } sg.rotateY(.78); sg.computeVertexNormals(); const nv = sp.count, A = new Float32Array(nv * 4), Tt = new Uint8Array(nv * 4); for (let i = 0; i < nv; i++) { const a = Math.floor(i / 41); A.set([a * 4.5, sp.getY(i), 180, 330], i * 4); Tt.set([4, 13, 99, 0], i * 4); }
    sg.setAttribute('aA', new THREE.BufferAttribute(A, 4)); sg.setAttribute('aT', new THREE.BufferAttribute(Tt, 4)); sg.translate(7173, terrain(7173, 3343), 3343); const sm = new THREE.Mesh(sg, this.mat); sm.castShadow = sm.receiveShadow = true; this.group.add(sm);
    const col = (x, z, r, h) => { for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, b = (i + 1) / 12 * 6.283, e = [x + Math.cos(a) * r, z + Math.sin(a) * r, x + Math.cos(b) * r, z + Math.sin(b) * r, 999], q = Math.floor(e[0] / BG) * 4096 + Math.floor(e[1] / BG); if (!bgrid.has(q)) bgrid.set(q, []); bgrid.get(q).push(e); } }; col(6658, 2745, 25, 0); col(7173, 3343, 27, 0); col(6390, 1945, 9, 0); col(2650, 1893, 21, 0);
  }
}
