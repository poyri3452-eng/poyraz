// Araç fiziği: tek iz (bisiklet) modeli, kayma açısı eğrisi, yük transferi, zıplama ve çarpışma
import { THREE, ground, terrain, deckEdge, clamp, lerp, angDiff } from './core.js';
import { M } from './sehir.js';
import { bgrid } from './city.js';
import { TYPES } from './cars.js';
const G = 9.81, n = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e = new THREE.Euler();
const E0 = {}, E1 = {};
export const solids = { trees: null, props: null };               // ağaç ve direk sorguları (main bağlar)
export class Vehicle {
  constructor(type, x, z, h, col, seed = Math.random()) {
    this.type = type; this.t = TYPES[type]; this.x = x; this.z = z; this.y = ground(x, z); this.h = h; this.col = col; this.seed = seed; this.vx = this.vz = this.vy = this.r = 0; this.steer = 0; this.thr = this.brk = 0; this.hb = false; this.rpm = 900; this.gear = 1; this.spin = 0; this.air = false; this.airT = 0;
    this.pitch = this.roll = this.pv = this.rv = 0; this.sy = this.y; this.sv = 0; this.up = new THREE.Vector3(0, 1, 0); this.q = new THREE.Quaternion(); this.sus = [0, 0, 0, 0]; this.slip = 0; this.hp = 100; this.hit = 0; this.ax = this.ay = 0; this.I = this.t.m * (this.t.L * this.t.L + this.t.W * this.t.W) / 12 * 1.05; this.lift = 0; this.pose(0);
  }
  get u() { return this.vx * Math.sin(this.h) + this.vz * Math.cos(this.h); }
  get speed() { return Math.hypot(this.vx, this.vz); }
  step(dt, inp) { const k = Math.max(1, Math.ceil(dt / .0062)), d = dt / k; this.hit = 0; this.landed = 0; for (let i = 0; i < k; i++) this.sub(d, inp); this.pose(dt); }
  sub(dt, inp) {
    const t = this.t, sh = Math.sin(this.h), ch = Math.cos(this.h), u = this.vx * sh + this.vz * ch, w = this.vx * ch - this.vz * sh, au = Math.abs(u), LB = t.f - t.b, sp = Math.hypot(this.vx, this.vz);
    // direksiyon: hızla daralır, kayarken hafif karşı direksiyon yardımı
    const mx = .62 / (1 + au * au / 210) + .035, cs = au > 6 ? clamp(Math.atan2(w, au) * .6, -.34, .34) : 0, tg = clamp(inp.steer * mx + cs * (Math.abs(inp.steer) < .1 ? 1 : .6), -.62, .62); this.steer += clamp(tg - this.steer, -dt * 3.2, dt * 3.2);
    let thr = inp.thr, brk = inp.brk, dir = 1; if (brk > 0 && u < .8 && thr < .05 && !inp.norev) { dir = -1; thr = brk * .55; brk = 0; } else if (thr > 0 && u < -.8) { brk = thr; thr = 0; } this.rev = dir < 0; this.thr = thr; this.brk = brk; this.hb = inp.hb;
    const gy = ground(this.x, this.z, this.y + 1.2), e1 = 1.3, gx = (ground(this.x + e1, this.z, this.y + 1.2) - ground(this.x - e1, this.z, this.y + 1.2)) / (2 * e1), gz = (ground(this.x, this.z + e1, this.y + 1.2) - ground(this.x, this.z - e1, this.y + 1.2)) / (2 * e1);
    this.vy -= G * dt; this.y += this.vy * dt; const vs = this.vx * gx + this.vz * gz; const was = this.air;
    if (this.y <= gy + (was ? 0 : .07)) { if (was && this.airT > .18) { this.landed = Math.max(this.landed, clamp((vs - this.vy) / 6, 0, 1.5)); this.sv -= clamp(vs - this.vy, 0, 9) * .45; } this.y = gy; this.vy = clamp(vs, -40, 40); this.air = false; this.airT = 0; } else { this.air = true; this.airT += dt; }
    let Fx = 0, Fy = 0, Mz = 0; const wet = inp.grip ?? 1;
    if (!this.air) {
      const N = t.m * G, tr = clamp(this.ax * t.m * .5 / LB, -N * .28, N * .28), Nf = N * .5 - tr, Nr = N * .5 + tr, off = this.onroad === false ? .68 : 1, mu = t.mu * wet * off * 1.12;
      const P = t.P * thr, top = dir > 0 ? 1 : .22; let Fd = Math.min(P / Math.max(au, 4.5), mu * Nr * 1.02) * (dir > 0 ? 1 : -1) * (dir < 0 && au > 9 ? 0 : 1); if (inp.limit && u > inp.limit) Fd = 0;
      const Fb = Math.min(brk * mu * N * .98, t.m * au / dt) * Math.sign(u), Fh = inp.hb ? Math.min(mu * Nr * .75, t.m * au / dt) * Math.sign(u) : 0;
      Fx = Fd - Fb - Fh - t.drag * u * au - 11 * u - (thr < .05 && au > .2 ? Math.sign(u) * t.m * .35 : 0) - (off < 1 ? u * 38 : 0);
      if (au < 4.5 && !(inp.hb && au > 2)) { const k = clamp(dt * 14, 0, 1), rr = u * Math.tan(this.steer) / LB; this.r += (rr - this.r) * k; const nw = w * (1 - k); this.vx += (nw - w) * ch; this.vz -= (nw - w) * sh; this.slip = Math.abs(w) * .1 + (thr > .9 && au < 3 && t.P > 2e5 ? .5 : 0); }
      else {
        const s = Math.sign(u) || 1, af = Math.atan2(w + t.f * this.r, au) - this.steer * s, ar = Math.atan2(w + t.b * this.r, au), cv = a => Math.sin(1.45 * Math.atan(7.5 * a)); let gr = Math.sqrt(Math.max(.16, 1 - Math.pow(Math.abs(Fd - Fb * .4) / (mu * Nr * 1.15), 2))); if (inp.hb) gr = .42;
        const Ff = -mu * Nf * cv(af) * (brk > .9 ? .8 : 1), Fr = -mu * Nr * 1.06 * cv(ar) * gr; Fy = Ff * Math.cos(this.steer) + Fr; Mz = t.f * Ff * Math.cos(this.steer) + t.b * Fr; Fx -= Math.abs(Ff * Math.sin(this.steer)) * .6 * s; Mz -= this.r * t.m * (inp.hb ? .5 : 1.1); this.slip = Math.max(Math.abs(ar) - .11, Math.abs(af) - .16, 0) * Math.min(1, au / 8) * 3 + (inp.hb && au > 3 ? .5 : 0) + (brk > .92 && au > 8 ? .35 : 0);
      }
      this.vx += -G * gx / (1 + gx * gx) * dt; this.vz += -G * gz / (1 + gz * gz) * dt; if (sp < .35 && thr < .02) { this.vx *= .8; this.vz *= .8; if (Math.hypot(gx, gz) < .6) { this.vx = this.vz = 0; } }
    } else { this.slip = 0; Mz = -this.r * this.I * .4; }
    const ax = Fx / t.m, ay = Fy / t.m; this.ax = lerp(this.ax, ax, clamp(dt * 9, 0, 1)); this.ay = lerp(this.ay, ay, clamp(dt * 9, 0, 1));
    this.vx += (sh * ax + ch * ay) * dt; this.vz += (ch * ax - sh * ay) * dt; this.r += Mz / this.I * dt; this.h += this.r * dt; this.x += this.vx * dt; this.z += this.vz * dt; this.spin += u / t.r * dt; if (this.spin > 628) this.spin -= 628.3185; if (this.spin < -628) this.spin += 628.3185;
    // vites + devir
    const gr = [0, 11, 19, 28, 38, 50, 75], top = gr[this.gear], lo = gr[this.gear - 1] || 0; if (u > top * .97 && this.gear < 6) { this.gear++; this.sh = .18; } else if (u < lo * .82 && this.gear > 1) this.gear--; this.sh = Math.max(0, (this.sh || 0) - dt); const rt = 950 + clamp(au / gr[this.gear], 0, 1.05) * 5600 + (au < 4 ? thr * 1700 : 0) + (this.air ? thr * 1500 : 0) + this.slip * thr * 500; this.rpm += (rt - this.rpm) * clamp(dt * 11, 0, 1);
    this.walls();
  }
  impulse(nx, nz, pen, ox, oz, e = .18, mu = .25) {                 // sabit engele çarpma
    this.x += nx * pen; this.z += nz * pen; const pvx = this.vx + this.r * oz, pvz = this.vz - this.r * ox, vn = pvx * nx + pvz * nz; if (vn >= 0) return 0; const m = this.t.m, c = oz * nx - ox * nz, J = -(1 + e) * vn / (1 / m + c * c / this.I); this.vx += J * nx / m; this.vz += J * nz / m; this.r += J * c / this.I;
    const tx = -nz, tz = nx, vt = pvx * tx + pvz * tz, Jt = clamp(-vt * m * .3, -mu * J, mu * J); this.vx += Jt * tx / m; this.vz += Jt * tz / m; this.hit = Math.max(this.hit, -vn); this.hitx = this.x + ox; this.hitz = this.z + oz; return -vn;
  }
  walls() {
    const t = this.t, sh = Math.sin(this.h), ch = Math.cos(this.h), R = t.W / 2, k = t.L / 2 - R;
    if (this.y > terrain(this.x, this.z) + .9 || this.x > -60 && this.x < 60) {       // köprü ve üstyol korkulukları
      const m0 = deckEdge(this.x, this.z, this.y, E0); if (m0 > -1.2) { for (const s of [-k, k]) { const ox = sh * s, oz = ch * s, x = this.x + ox, z = this.z + oz, m = deckEdge(x, z, this.y, E1); if (m < -4) continue; const p = R - m; if (p > 0 && p < 3 && this.y > terrain(x, z) + .9) this.impulse(E1.nx, E1.nz, p, ox - E1.nx * R, oz - E1.nz * R, .1, .12); } return; }
    }
    for (const s of [-k, 0, k]) {
      const ox = sh * s, oz = ch * s; let px = this.x + ox, pz = this.z + oz;
      for (const b of bgrid.get(Math.floor(px / 32) * 4096 + Math.floor(pz / 32)) || []) { if (b[4] < this.y) continue; const dx = b[2] - b[0], dz = b[3] - b[1], u = clamp(((px - b[0]) * dx + (pz - b[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1), cx = px - b[0] - dx * u, cz = pz - b[1] - dz * u, d = Math.hypot(cx, cz); if (d < R && d > 1e-4) { const nx = cx / d, nz = cz / d; this.impulse(nx, nz, R - d, ox - nx * R, oz - nz * R); px = this.x + ox; pz = this.z + oz; } }
    }
    for (const src of [solids.trees, solids.props]) if (src) src(this.x, this.z, (tx, tz, r, o) => { const dx = this.x - tx, dz = this.z - tz, s = clamp(-(dx * sh + dz * ch), -k, k), ox = sh * s, oz = ch * s, cx = dx + ox, cz = dz + oz, d = Math.hypot(cx, cz); if (d < R + r && d > 1e-3) { const nx = cx / d, nz = cz / d; if (o && o.brk && this.speed > 5) { o.brk(this); this.vx *= .93; this.vz *= .93; this.hit = Math.max(this.hit, 3); } else this.impulse(nx, nz, R + r - d, ox - nx * R, oz - nz * R, .1); } });
  }
  pose(dt) {
    const t = this.t, sh = Math.sin(this.h), ch = Math.cos(this.h), Y = this.y + 1.2, gy = [], W = t.W / 2 - .15; for (let i = 0; i < 4; i++) { const f = i < 2 ? t.f : t.b, s = (i & 1 ? 1 : -1) * W; gy.push(ground(this.x + sh * f + ch * s, this.z + ch * f - sh * s, Y)); }
    const LB = t.f - t.b, dp = ((gy[0] + gy[1]) - (gy[2] + gy[3])) / 2 / LB, dr = ((gy[1] + gy[3]) - (gy[0] + gy[2])) / 2 / (2 * W); n.set(-dp * sh - dr * ch, 1, -dp * ch + dr * sh).normalize(); if (!this.air) this.up.lerp(n, dt ? clamp(dt * 14, 0, 1) : 1).normalize(); else this.up.lerp(up, clamp(dt * .25, 0, 1)).normalize();
    // gövde yayları
    const ty = this.air ? this.y : (gy[0] + gy[1] + gy[2] + gy[3]) / 4; if (!dt) this.sy = ty; else { const d = Math.min(dt, .033), a = (ty - this.sy) * 230 - this.sv * 21; this.sv += a * d; this.sy += this.sv * d + this.vy * d * (this.air ? 1 : .0); this.sy = clamp(this.sy, ty - .10, ty + .14); const pa = (-this.ax * .0052 - this.pitch) * 120 - this.pv * 13, ra = (this.ay * .0068 - this.roll) * 110 - this.rv * 12; this.pv += pa * d; this.rv += ra * d; this.pitch = clamp(this.pitch + this.pv * d, -.07, .07); this.roll = clamp(this.roll + this.rv * d, -.085, .085); }
    q1.setFromUnitVectors(up, this.up); q2.setFromAxisAngle(up, this.h); this.q.copy(q1).multiply(q2); e.set(this.pitch, 0, this.roll); this.q.multiply(q2.setFromEuler(e)); this.lift = this.sy - ty;
    for (let i = 0; i < 4; i++) this.sus[i] = this.air ? -.07 : clamp(-this.pitch * (i < 2 ? -t.f : -t.b) - this.roll * (i & 1 ? 1 : -1) * W * .9, -.07, .07); this.ry = ty;
  }
  draw(F, d, o = {}) { F.add({ type: this.type, col: this.col, seed: this.seed, q: this.q, x: this.x, y: this.ry, z: this.z, lift: this.lift, steer: this.steer, spin: this.spin, brake: this.brk > .05 || this.hb ? 1 : 0, rev: this.rev && this.thr > .02, head: U_night() ? 1 : 0, sus: this.sus, air: this.air && this.airT > .15, drv: 1, ...o }, d); }
}
let U_night = () => false; export const setNight = f => U_night = f;
// iki gövde: uzunlamasına üç çember
export function collide(a, b) {
  const ra = a.t.W / 2, rb = b.t.W / 2; if (Math.hypot(a.x - b.x, a.z - b.z) > (a.t.L + b.t.L) / 2 + .2 || Math.abs(a.y - b.y) > 2) return 0; let best = 0, B = null; const sa = Math.sin(a.h), ca = Math.cos(a.h), sb = Math.sin(b.h), cb = Math.cos(b.h);
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const la = i / 2 * (a.t.L / 2 - ra), lb = j / 2 * (b.t.L / 2 - rb), dx = a.x + sa * la - b.x - sb * lb, dz = a.z + ca * la - b.z - cb * lb, d = Math.hypot(dx, dz), p = ra + rb - d; if (p > best && d > 1e-3) { best = p; B = [dx / d, dz / d, sa * la - dx / d * ra, ca * la - dz / d * ra, sb * lb + dx / d * rb, cb * lb + dz / d * rb]; } }
  if (!B) return 0; const [nx, nz, ax, az, bx_, bz] = B, ma = a.t.m, mb = b.t.m, s = ma + mb; a.x += nx * best * mb / s; a.z += nz * best * mb / s; b.x -= nx * best * ma / s; b.z -= nz * best * ma / s;
  const vx = a.vx + a.r * az - b.vx - b.r * bz, vz = a.vz - a.r * ax - b.vz + b.r * bx_, vn = vx * nx + vz * nz; if (vn >= 0) return 0; const c1 = az * nx - ax * nz, c2 = bz * nx - bx_ * nz, J = -1.22 * vn / (1 / ma + 1 / mb + c1 * c1 / a.I + c2 * c2 / b.I); a.vx += J * nx / ma; a.vz += J * nz / ma; a.r += J * c1 / a.I; b.vx -= J * nx / mb; b.vz -= J * nz / mb; b.r -= J * c2 / b.I; const v = -vn; a.hit = Math.max(a.hit, v); b.hit = Math.max(b.hit, v); a.hitx = a.x + ax; a.hitz = a.z + az; return v;
}
