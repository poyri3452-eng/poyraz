// Üstyollar: viyadük, rampa ve büyük nehir köprüleri (Manhattan, Williamsburg, Queensboro); hepsi sürülebilir
import { THREE, Geo, U, lit, NOISE, terrain, deckAt, clamp, hash } from './core.js';
import { net, at } from './land.js';
const o = {}, CON = [.40, .385, .35], N = [0, 0, 0];
const STY = { 'Manhattan Bridge': [.13, .20, .27], 'Williamsburg Bridge': [.33, .34, .34], 'Queensboro Bridge': [.33, .27, .20], 'FDR Drive': [.21, .26, .25], 'Pulaski Bridge': [.42, .15, .10], 'Roosevelt Island Bridge': [.40, .16, .11] };
// çelik + taş + beton: aM.x 0 çelik/beton, 1 granit, 2 asfalt (uv = enine m, boyuna m; aM.y genişlik, aM.z şerit kodu), 3 lamba, 4 ahşap
export function yapiMat(A) {
  return lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7, side: THREE.DoubleSide }), 'yapi', s => {
    s.uniforms.dA = { value: A.dA }; s.uniforms.nA = { value: A.nA }; s.uniforms.uNight = U.uNight;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aM;varying vec3 vM;varying vec3 vW;varying vec2 vQ;varying vec3 vN2;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvM=aM;vW=position;vQ=uv;vN2=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vM;varying vec3 vW;varying vec2 vQ;varying vec3 vN2;uniform highp sampler2DArray dA,nA;uniform float uNight;float gR;vec3 gN;' + NOISE)
      .replace('#include <color_fragment>', `float ds=length(vW-cameraPosition),kd=floor(vM.x+.5);vec3 nw=normalize(vN2),an=abs(nw);gN=nw;vec2 q=an.y>.7?vW.xz:an.x>an.z?vW.zy:vW.xy;vec3 c=vColor;gR=.6;
      if(kd<.5){float st=fbm(vec2(q.x*2.1,q.y*.12)),gr=fbm(q*.6);c*=.74+.42*gr;c*=1.-.32*smoothstep(.5,.8,st)*(1.-an.y);c=mix(c,vec3(.14,.06,.03),smoothstep(.66,.82,st)*.35*(1.-an.y));vec2 rc=fract(q/.16)-.5;float rv=smoothstep(.2,.13,length(rc))*step(.5,h21(floor(q/vec2(1.3,1.9))))*smoothstep(26.,8.,ds);c*=1.+.35*rv;gR=.55+.3*gr;}
      else if(kd<1.5){vec2 bs=vec2(1.35,.61);float rw=floor(q.y/bs.y);vec2 b=vec2(q.x/bs.x+.5*mod(rw,2.)+.2*h11(rw),q.y/bs.y);vec2 f=min(fract(b),1.-fract(b))*bs;float jt=1.-smoothstep(.012,.035+ds*.0006,min(f.x,f.y)),bl=h21(floor(b)+7.);vec3 t=texture(dA,vec3(q*.35,4.)).rgb/vec3(.23,.145,.08);
        c*=mix(vec3(1.),vec3(dot(t,vec3(.33))),.45)*(.74+.36*bl)*(.75+.5*fbm(q*.09));c*=1.-.5*jt*smoothstep(160.,40.,ds);float st=fbm(vec2(q.x*.9,q.y*.05));c*=1.-.38*smoothstep(.5,.78,st);c=mix(c,vec3(.03,.045,.03),smoothstep(4.,1.,vW.y));gR=.92;vec3 n=texture(nA,vec3(q*.35,4.)).rgb*2.-1.;gN=normalize(nw+(an.y>.7?vec3(n.x,0.,n.y):an.x>an.z?vec3(0.,n.y,n.x):vec3(n.x,n.y,0.))*.5*smoothstep(70.,15.,ds));}
      else if(kd<2.5){vec2 v=vQ;float w=vM.y,fw=fwidth(v.x)*.75+.004;vec3 as=mix(texture(dA,vec3(v*.33,0.)).rgb,texture(dA,vec3(v*.06,0.)).rgb,.45)*.95;as*=.8+.42*fbm(v*vec2(.3,.03));float e=w*.5-abs(v.x),n=max(1.,mod(vM.z,10.)),ln=(w-1.)/n,L=(v.x+w*.5-.5)/ln,li=abs(fract(L+.5)-.5)*ln;
        float tr=abs(fract(L)-.5)*ln;as*=1.-.2*exp(-pow((tr-.8)*2.4,2.));float dash=step(abs(fract(v.y/12.2)-.5),.125),inn=step(.5,L)*step(L,n-.5);float wl=smoothstep(.07+fw,.07-fw,li)*inn*dash+smoothstep(.07+fw,.07-fw,abs(e-.5))*step(0.,vM.z-10.+1e3*step(v.x,0.)*0.+10.);
        float yl=vM.z>9.5?smoothstep(.07+fw,.07-fw,abs(v.x+w*.5-.5)):smoothstep(.06+fw,.06-fw,abs(abs(v.x)-.15));float we=.6+.4*vn(v*3.1);c=as;c=mix(c,vec3(.62)*we,clamp(wl,0.,1.)*.9);c=mix(c,vec3(.62,.36,.04)*we,yl*.95);float jt=smoothstep(.10+fwidth(v.y),.10,abs(fract(v.y/24.)-.5)*24.);c*=1.-.55*jt;vec3 t=texture(nA,vec3(v*.33,0.)).rgb;gR=t.b*.5+.36;gN=normalize(nw+vec3(t.r*2.-1.,0.,1.-t.g*2.)*.5*smoothstep(60.,10.,ds));}
      else if(kd>3.5){vec2 v=vQ;float b=v.y/.14;c=texture(dA,vec3(v*.3,4.)).rgb*vec3(1.1,.85,.6)*(.7+.5*h11(floor(b)));c*=1.-.6*smoothstep(.42,.5,abs(fract(b)-.5))*smoothstep(50.,10.,ds);gR=.85;}
      diffuseColor.rgb=c;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gR;').replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(gN*(gl_FrontFacing?1.:-1.)*sign(dot(gN*(gl_FrontFacing?1.:-1.),cameraPosition-vW)+1e-5)*(dot(gN,cameraPosition-vW)>0.&&gl_FrontFacing||true?1.:1.),0.)).xyz);')
      .replace('#include <emissivemap_fragment>', 'if(vM.x>2.5&&vM.x<3.5)totalEmissiveRadiance+=vec3(1.,.72,.42)*uNight*9.;else totalEmissiveRadiance+=diffuseColor.rgb*uNight*vec3(1.,.66,.36)*(vM.x>1.5?.32:.14);');
  });
}
// dünya üzerinde bir eksen: nokta/yön fonksiyonu
const axis = (ax, az, bx, bz) => { const L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L; return { L, ux, uz, P: (s, l, y) => [ax + ux * s + uz * l, y, az + uz * s - ux * l], R: [uz, 0, ux, 0, 1, 0, -ux, 0, uz] }; };
export class Ustyol {
  constructor(A, land, q) {
    this.group = new THREE.Group(); const mat = this.mat = yapiMat(A), ch = new Map(), sel = (x, z) => { const k = Math.floor(x / 420) + ',' + Math.floor(z / 420); let g = ch.get(k); if (!g) ch.set(k, g = new Geo()); return g; };
    const D = net.edges.filter(E => E.dk), big = new Map();
    for (const E of D) {
      const nm = net.names[E.name], col = STY[nm] || (E.link && hash(E.id, 2) > .5 ? [.27, .31, .29] : CON), hw = E.w / 2 + .5, n = Math.max(1, Math.ceil(E.len / 7)), code = (E.ow ? 10 : 0) + E.lanes, bigB = /Manhattan B|Williamsburg B|Queensboro B/.test(nm); if (bigB) { if (!big.has(nm)) big.set(nm, []); big.get(nm).push(E); }
      let p = null, acc = 9;
      for (let i = 0; i <= n; i++) {
        const s = E.len * i / n; at(E, s, o); const a = { x: o.x, z: o.z, y: o.y + .05, px: -o.dz, pz: o.dx, s }, f = (l, h) => [a.x + a.px * l, a.y + h, a.z + a.pz * l]; a.f = f; a.t = terrain(a.x, a.z); a.free = a.y - a.t > 1.6;
        a.ed = [-1, 1].map(sd => { const q = f(sd * (hw + .7), 0), d = deckAt(q[0], q[2], a.y + .8); return a.y - a.t > .35 && !(Math.abs(d - a.y) < .9); });
        if (p) {
          const g = sel(a.x, a.z), M2 = [2, E.w, code], l = a.s - p.s; g.quad(p.f(-E.w / 2, 0), a.f(-E.w / 2, 0), a.f(E.w / 2, 0), p.f(E.w / 2, 0), [1, 1, 1], [-E.w / 2, p.s, -E.w / 2, a.s, E.w / 2, a.s, E.w / 2, p.s], M2);
          const dep = bigB ? .9 : STY[nm] ? 1.5 : 1.25; if (a.free || p.free) { g.quad(p.f(hw, -.45), a.f(hw, -.45), a.f(-hw, -.45), p.f(-hw, -.45), [.2, .2, .19], undefined, N); for (const e of hw > 4 ? [-.82, -.28, .28, .82] : [-.7, .7]) g.bar(p.f(hw * e, -.45 - dep / 2), a.f(hw * e, -.45 - dep / 2), .4, dep, col, N); }
          for (const [k, sd] of [[0, -1], [1, 1]]) {
            if (a.y - a.t > .3) g.quad(p.f(sd * hw, -.6), a.f(sd * hw, -.6), a.f(sd * hw, .1), p.f(sd * hw, .1), CON, undefined, N);
            g.quad(p.f(sd * E.w / 2, 0), a.f(sd * E.w / 2, 0), a.f(sd * hw, .02), p.f(sd * hw, .02), CON, undefined, N);
            if (!a.ed[k] || !p.ed[k]) continue; const L = sd * (hw - .2);
            if (bigB) { for (const h of [.35, .7, 1.05]) g.bar(p.f(L, h), a.f(L, h), .07, .1, col, N); g.bar(a.f(L, 0), a.f(L, 1.1), .1, .1, col, N); }
            else { const b0 = .22, b1 = .09; for (const e of [-1, 1]) g.quad(p.f(L + e * b0, 0), a.f(L + e * b0, 0), a.f(L + e * b1, .86), p.f(L + e * b1, .86), CON, undefined, N); g.quad(p.f(L - b1, .86), a.f(L - b1, .86), a.f(L + b1, .86), p.f(L + b1, .86), CON, undefined, N); }
          }
          // ayaklar: altındaki yola basmayan çerçeveler
          acc += l; const H = a.y - .5 - dep - a.t; if (!bigB && acc > 21 && H > 2.2) { const w = hw * .72; let ok = a.t > .9 && [-1, 1].every(e => land.road(a.x + a.px * w * e, a.z + a.pz * w * e) !== 2); const wat = a.t < .5 && acc > 40; if (ok || wat) { acc = 0; const R = [a.px, 0, -a.pz, 0, 1, 0, a.pz, 0, a.px], c2 = STY[nm] && !wat ? col : CON, y0 = wat ? -6 : a.t - .3, y1 = a.y - .45 - dep; for (const e of [-1, 1]) { const q = a.f(e * w, 0); g.box(q[0], (y0 + y1) / 2, q[2], wat ? 1.8 : .75, y1 - y0, wat ? 1.8 : .75, c2, R, N); if (!wat) g.box(q[0], a.t + .25, q[2], 1.2, .9, 1.2, CON, R, N); } const q = a.f(0, 0); g.box(q[0], y1 - .35, q[2], w * 2 + 1.6, .8, .9, c2, R, N); } }
          if (i % 6 === 3 && a.ed[1] && a.free) { const b = a.f(hw - .1, .8), u = a.f(hw - .1, 8.6), v = a.f(hw - 2.3, 9.0); g.bar(b, u, .15, .15, [.3, .31, .31], N); g.bar(u, v, .09, .09, [.3, .31, .31], N); g.box(v[0], v[1] - .08, v[2], .55, .12, .55, [.3, .31, .31], null, N); g.box(v[0], v[1] - .17, v[2], .38, .05, .38, [.7, .7, .62], null, [3, 0, 0]); }
        }
        p = a;
      }
    }
    for (const [nm, L] of big) this.span(nm, L, ch);
    for (const g of ch.values()) { if (!g.i.length) continue; const m = new THREE.Mesh(g.build(), mat); m.castShadow = m.receiveShadow = true; this.group.add(m); }
  }
  // ---- nehir üstü taşıyıcı: asma ya da konsol makas
  span(nm, L, ch) {
    const g = new Geo(); ch.set(nm, g); L = [...L].sort((a, b) => b.len - a.len); const long = L.filter(E => E.len > 380), C = STY[nm]; let ax = 0, az = 0, bx = 0, bz = 0; for (const E of long) { let p = E.p[0], q = E.p.at(-1); if (p[1] > q[1]) [p, q] = [q, p]; if (nm[0] === 'W' && E.len < 900) continue; ax += p[0]; az += p[1]; bx += q[0]; bz += q[1]; } const k = nm[0] === 'W' ? long.filter(E => E.len >= 900).length : long.length; let X = axis(ax / k, az / k, bx / k, bz / k);
    // eksene göre tabliye kotu: en yakın parçadan
    const pts = []; for (const E of L) for (let i = 0; i < E.p.length; i++) { const dx = E.p[i][0] - X.P(0, 0, 0)[0], dz = E.p[i][1] - X.P(0, 0, 0)[2]; pts.push([dx * X.ux + dz * X.uz, E.h[i], dx * X.uz - dz * X.ux]); } const hT = new Map(); for (const [s, h, l] of pts) { const q = Math.round(s / 20); const c = hT.get(q) || [1e9, 0, 0]; c[0] = Math.min(c[0], h); c[1] = Math.max(c[1], Math.abs(l)); hT.set(q, c); } const hA = s => { for (let d = 0; d < 40; d++) for (const e of [-d, d]) { const c = hT.get(Math.round(s / 20) + e); if (c) return c[0]; } return 30; }; const sm = s => { let t = 0; for (let i = -3; i <= 3; i++) t += hA(s + i * 12); return t / 7; };
    // su ortası
    let wa = [], st = null; for (let s = -400; s < X.L + 400; s += 4) { const q = X.P(s, 0, 0), w = terrain(q[0], q[2]) < -.3; if (w && st === null) st = s; if (!w && st !== null) { if (s - st > 90) wa.push([st, s]); st = null; } } wa = wa.filter(w => w[1] > 0 && w[0] < X.L); if (!wa.length) return;
    const W = 17.2, B = (s, l, y, sx, sy, sz, c = C, m = N) => { const q = X.P(s, l, y); g.box(q[0], q[1], q[2], sx, sy, sz, c, X.R, m); }, bar = (a, b, w, h, c = C) => g.bar(X.P(...a), X.P(...b), w, h, c, N), GR = [.40, .37, .32], St = [1, 0, 0];
    if (nm[0] === 'Q') {
      const isl = wa.length > 1 ? (wa[0][1] + wa[1][0]) / 2 : (wa[0][0] + wa[0][1]) / 2, T = [isl - 96 - 360, isl - 96, isl + 96, isl + 96 + 300], s0 = Math.max(4, T[0] - 143), s1 = Math.min(X.L - 4, T[3] + 140), top = s => { let d = 1e9; for (const t of T) d = Math.min(d, Math.abs(s - t)); return 13 + 41 * Math.exp(-d / 62); }, W2 = 15;
      const n = Math.round((s1 - s0) / 12), S = i => s0 + (s1 - s0) * i / n; for (let i = 0; i < n; i++) { const a = S(i), b = S(i + 1), ya = sm(a), yb = sm(b), ta = ya + top(a), tb = yb + top(b); for (const l of [-W2, W2]) { bar([a, l, ta], [b, l, tb], 1.0, 1.1); bar([a, l, ya - 1.5], [b, l, yb - 1.5], 1.1, 1.6); bar([a, l, ya + 6.4], [b, l, yb + 6.4], .7, .8); bar([a, l, ya - 1], [a, l, ta], .6, .7); i & 1 ? bar([a, l, ya + 6], [b, l, tb], .55, .6) : bar([a, l, ta], [b, l, yb + 6], .55, .6); } bar([a, -W2, ta], [a, W2, ta], .5, .6); i & 1 ? bar([a, -W2, ta], [b, W2, tb], .35, .35) : bar([a, W2, ta], [b, -W2, tb], .35, .35); bar([a, -W2, ya - 1.6], [a, W2, ya - 1.6], .6, 1.6); }
      for (const t of T) { const y = sm(t); for (const l of [-W2, W2]) { B(t, l, (y + 54) / 2 + 9, 2.2, y + 36, 3); for (const e of [-3.6, 3.6]) bar([t + e, l, 16], [t, l, y + 52], .9, 1); B(t, l, y + 59, .9, 12, .9); B(t, l, y + 66, 1.8, 2.2, 1.8); B(t, l, 6, 9, 24, 13, GR, St); } B(t, 0, 4, 42, 10, 12, GR, St); bar([t, -W2, y + 50], [t, W2, y + 50], 1.4, 2.4); bar([t, -W2, y + 24], [t, W2, y + 24], 1.2, 2); }
      return;
    }
    const w = wa.sort((a, b) => b[1] - b[0] - a[1] + a[0])[0], mid = (w[0] + w[1]) / 2, half = nm[0] === 'M' ? 224 : 243.8, sd = nm[0] === 'M' ? 221 : 182, TH = nm[0] === 'M' ? 98 : 94, T = [mid - half, mid + half], lat = nm[0] === 'M' ? [-W, -6.2, 6.2, W] : [-W, -W + 2.2, W - 2.2, W];
    const cab = s => { const y = sm(s); if (s >= T[0] && s <= T[1]) { const q = (s - mid) / half; return y + 7.5 + (TH - y - 7.5) * q * q; } const t = s < T[0] ? (T[0] - s) / sd : (s - T[1]) / sd; if (t > 1) return -1; const y1 = sm(s < mid ? T[0] - sd : T[1] + sd) + 2; return TH + (y1 - TH) * t - (nm[0] === 'M' ? 16 : 6) * 4 * t * (1 - t) * .5; };
    for (const l of lat) { const P = []; for (let s = T[0] - sd; s <= T[1] + sd + .1; s += 8) P.push(new THREE.Vector3(...X.P(s, l, cab(s)))); g.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), P.length * 2, .36, 7), null, C, N); for (let s = T[0] - sd + 6; s < T[1] + sd; s += 7.4) { if (nm[0] === 'W' && (s < T[0] || s > T[1])) continue; const c = cab(s), y = sm(s); if (c - y > 1.5) bar([s, l, y - 1], [s, l, c], .12, .12); } }
    const e0 = T[0] - sd - (nm[0] === 'W' ? 0 : 0), e1 = T[1] + sd, n = Math.round((e1 - e0) / 7.4); for (let i = 0; i < n; i++) { const a = e0 + (e1 - e0) * i / n, b = e0 + (e1 - e0) * (i + 1) / n, ya = sm(a), yb = sm(b); for (const l of lat.filter((_, i) => i === 0 || i === 3)) { const h = nm[0] === 'W' ? 11 : 7.4; bar([a, l, ya - 1.6], [b, l, yb - 1.6], .7, .8); bar([a, l, ya + h - 1.6], [b, l, yb + h - 1.6], .6, .7); bar([a, l, ya - 1.6], [a, l, ya + h - 1.6], .35, .4); i & 1 ? bar([a, l, ya - 1.6], [b, l, yb + h - 1.6], .32, .36) : bar([a, l, ya + h - 1.6], [b, l, yb - 1.6], .32, .36); } bar([a, -W, ya - 2.1], [a, W, ya - 2.1], .5, 1.3); const q = [X.P(a, -W, ya - 1.5), X.P(b, -W, yb - 1.5), X.P(b, W, yb - 1.5), X.P(a, W, ya - 1.5)]; g.quad(...q, [.07, .07, .07], undefined, N); }
    // ankraj blokları + kuleler
    for (const s of [e0 - 14, e1 + 14]) { const q = X.P(s, 0, 0), t = terrain(q[0], q[2]), y = sm(s) - 2.4; for (const l of [-W - 1, W + 1]) B(s, l, (y + t) / 2, 5, y - t + 2, 30, GR, St); B(s, 0, y - 1.4, 34, 2.6, 26, GR, St); }
    for (const t of T) { const y = sm(t); B(t, 0, 2, 46, 14, 20, GR, St); const LG = nm[0] === 'M' ? lat : [-W - .5, -W + 3.2, W - 3.2, W + .5]; for (const l of LG) { const dp = nm[0] === 'M' ? [3.4, 2.2] : [6, 3]; B(t, l, 9 + (TH - 9) / 2, 2.1, TH - 9, 2.4); for (const e of [-1, 1]) bar([t + e * dp[0], l, 9], [t + e * dp[1], l, TH], .9, 1); for (let h = 15; h < TH - 4; h += 6.5) { const k = 1 - h / TH, a = dp[1] + (dp[0] - dp[1]) * k; bar([t - a, l, h], [t + a, l, h + 6.5], .35, .35); bar([t + a, l, h], [t - a, l, h + 6.5], .35, .35); } B(t, l, TH + 1, 3.4, 2, 6); if (nm[0] === 'M') { g.add(new THREE.SphereGeometry(1.5, 12, 8), new THREE.Matrix4().makeTranslation(...X.P(t, l, TH + 3.6)), C, N); } } B(t, 0, TH - 2.5, W * 2 + 3, 4.5, 3); B(t, 0, y + 19, W * 2, 3, 2.4); for (const [a, b] of [[lat[0], lat[1]], [lat[2], lat[3]], [lat[1], lat[2]]]) { if (Math.abs(a - b) < 5) continue; for (let h = y + 21; h < TH - 14; h += 16) { bar([t, a, h], [t, b, h + 15], .6, .6); bar([t, b, h], [t, a, h + 15], .6, .6); bar([t, a, h + 15.5], [t, b, h + 15.5], .7, 1); } } }
  }
}
