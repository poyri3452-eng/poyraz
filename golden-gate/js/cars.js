// Özgün araç modelleri: kesitlerden örülen gövde, vernikli boya, analitik cam/far/kapı ayrıntıları, örneklenmiş çizim
import { THREE, U, lit, NOISE, Geo } from './core.js';
// z ileri. top: kaput-bagaj çizgisi, wb/hz: aks, g: [ön cam altı, ön cam üstü, arka cam üstü, arka cam altı], bp: B direği
export const TYPES = {
  sedan: { L: 4.78, W: 1.86, H: 1.45, belt: .96, cl: .17, r: .335, f: 1.42, b: -1.4, g: [1.02, .18, -1.02, -1.82], bp: -.33, top: [.90, .98, 1.0, 1.0, .98, .92, .80], m: 1550, P: 150e3, mu: 1.02, drag: .62 },
  taxi: { base: 'sedan', sign: 1, m: 1600, P: 150e3 },
  coupe: { L: 4.5, W: 1.93, H: 1.27, belt: .90, cl: .12, r: .35, f: 1.36, b: -1.32, g: [.86, -.02, -.62, -1.72], bp: -.72, top: [.88, .96, .95, .92, .90, .83, .68], m: 1420, P: 340e3, mu: 1.22, drag: .60, sport: 1 },
  suv: { L: 4.85, W: 1.96, H: 1.74, belt: 1.12, cl: .23, r: .375, f: 1.45, b: -1.45, g: [1.12, .42, -1.95, -2.28], bp: -.28, top: [1.02, 1.13, 1.14, 1.14, 1.13, 1.10, .97], m: 2050, P: 210e3, mu: .98, drag: .85, clad: 1 },
  hatch: { L: 4.05, W: 1.78, H: 1.49, belt: .97, cl: .16, r: .31, f: 1.25, b: -1.27, g: [1.02, .28, -1.5, -1.92], bp: -.2, top: [.90, .98, .99, .99, .98, .92, .80], m: 1240, P: 100e3, mu: 1., drag: .62 },
  pickup: { L: 5.6, W: 2.0, H: 1.86, belt: 1.18, cl: .27, r: .40, f: 1.75, b: -1.7, g: [1.28, .62, -.62, -.8], bp: -.02, top: [1.14, 1.18, 1.18, 1.18, 1.16, 1.12, .95], m: 2300, P: 260e3, mu: .93, drag: 1.0, bed: 1, clad: 1 },
  van: { L: 5.3, W: 2.0, H: 2.18, belt: 1.18, cl: .2, r: .35, f: 1.62, b: -1.55, g: [2.0, 1.3, -2.5, -2.6], bp: .55, top: [1.1, 1.18, 1.18, 1.18, 1.16, 1.08, .9], m: 2200, P: 130e3, mu: .88, drag: 1.2, cargo: 1 },
  police: { base: 'suv', bar: 1, m: 1950, P: 300e3, mu: 1.12 },
};
for (const k in TYPES) { const t = TYPES[k]; if (t.base) TYPES[k] = { ...TYPES[t.base], ...t }; TYPES[k].name = k; }
export const TN = Object.keys(TYPES), PAINT = [[.62, .63, .64], [.80, .80, .78], [.80, .80, .78], [.012, .013, .015], [.012, .013, .015], [.12, .125, .13], [.27, .28, .29], [.02, .045, .12], [.26, .012, .012], [.03, .10, .19], [.03, .075, .05], [.33, .27, .19], [.42, .10, .02], [.16, .20, .23]];
const crv = (a, t) => { t = Math.max(0, Math.min(1, t)) * (a.length - 1); const i = Math.min(a.length - 2, t | 0), f = t - i, p = a[Math.max(0, i - 1)], b = a[i], c = a[i + 1], d = a[Math.min(a.length - 1, i + 2)]; return b + .5 * f * (c - p + f * (2 * p - 5 * b + 4 * c - d + f * (3 * (b - c) + d - p))); };
const ss = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
function body(t, lo) {
  const h = t.L / 2, P = [], K = [], I = [];
  const half = (z) => { const e = Math.abs(z) / h, fr = z > 0; const w = t.W / 2 * (1 - (fr ? .20 : .13) * Math.pow(Math.max(0, (e - .62) / .38), 2.3) - .02 * e); const s = crv(t.top, (z + h) / t.L); return { w, b: t.cl + .10 * ss(.80, 1, e) + .02, s, T: s + .035 * (1 - e * .5) }; };
  const loft = (Z, ring, part) => { const n = ring(Z[0]).length, k0 = P.length / 3; for (const z of Z) for (const sd of [-1, 1]) for (const q of ring(z)) { P.push(q[0] * sd, q[1], q[2] ?? z); K.push(part, q[3] ?? 0); } for (let i = 0; i < Z.length - 1; i++) for (let s = 0; s < 2; s++) for (let j = 0; j < n - 1; j++) { const a = k0 + (i * 2 + s) * n + j, b = a + 2 * n; s ? I.push(a, a + 1, b, b, a + 1, b + 1) : I.push(a, b, a + 1, b, b + 1, a + 1); } return n; };
  const ZN = lo ? 18 : 60, Z = []; for (let i = 0; i <= ZN; i++) { const u = i / ZN * 2 - 1; Z.push(h * (Math.sign(u) * (Math.abs(u) * .8 + .2 * (1 - Math.pow(1 - Math.abs(u), 2.4))))); }
  const low = (z, k = 1) => { const { w, b, s, T } = half(z), y = v => { const m = (b + s) / 2; return m + (v - m) * k; }, bl = [[0, b], [w * .8, b], [w * .955, b + .05], [w * .985, b + .16], [w, b + (s - b) * .38], [w * .997, b + (s - b) * .62], [w * .985, s - .16], [w * .975, s - .10], [w * .935, s - .03], [w * .88, s], [w * .55, T], [0, T + .008]]; return bl.map(q => [q[0] * (k < 1 ? .985 - (1 - k) * .35 : 1), y(q[1]), z]); };
  const n = loft(Z, z => low(z), 0);
  // burun ve kuyruk kapakları: iki kademe yuvarlatma
  for (const e of [-1, 1]) { const z0 = e * h, r = [[1, 0], [.94, .035], [.8, .05], [0, .055]].map(([k, d]) => low(z0, k).map(q => [q[0] * (k ? 1 : 0), q[1], z0 + e * d])); const k0 = P.length / 3; for (const R of r) for (const sd of [-1, 1]) for (const q of R) { P.push(q[0] * sd, q[1], q[2]); K.push(0, 0); } for (let i = 0; i < 3; i++) for (let s = 0; s < 2; s++) for (let j = 0; j < n - 1; j++) { const a = k0 + (i * 2 + s) * n + j, b = a + 2 * n; (s ^ (e < 0)) ? I.push(a, a + 1, b, b, a + 1, b + 1) : I.push(a, b, a + 1, b, b + 1, a + 1); } }
  // kabin
  const [g0, g1, g2, g3] = t.g, roof = z => { const y0 = half(g0).T, y3 = half(g3).T; if (z > g1) { const u = Math.max(0, (g0 - z) / (g0 - g1)); return y0 + (t.H - .025 - y0) * Math.pow(u, .93); } if (z < g2) { const u = Math.max(0, (z - g3) / (g2 - g3)); return y3 + (t.H - .05 - y3) * Math.pow(u, .8); } const u = (z - g2) / (g1 - g2); return t.H - .05 + .025 * u + .05 * Math.sin(u * 3.14) * .9; };
  const GZ = []; const gn = lo ? 3 : 10; for (let i = 0; i <= gn; i++) GZ.push(g3 + (g2 - g3) * i / gn); for (let i = 1; i <= gn; i++) GZ.push(g2 + (g1 - g2) * i / gn); for (let i = 1; i <= gn; i++) GZ.push(g1 + (g0 - g1) * i / gn);
  loft(GZ, z => { const { w, s } = half(z), R = Math.max(roof(z), s), f = (R - s) / (t.H - t.belt), wb = w * .905, wt = wb - (t.cargo ? .10 : .2) * f, y = a => s - .02 + (R - s + .02) * a; return [[wb, s - .03, z, 0], [wb + (wt - wb) * .3 + .012 * f, y(.3), z, .33], [wb + (wt - wb) * .62 + .012 * f, y(.62), z, .66], [wt, y(.90), z, 1], [wt - .05, y(.965), z, 1.12], [wt - .14, y(.995), z, 1.3], [wt * .5, R + .012 * f, z, 1.6], [0, R + .018 * f, z, 2]]; }, 1);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 2)); g.setIndex(I); g.computeVertexNormals();
  const N = g.attributes.normal; for (let i = 0; i < N.count; i++) if (Math.abs(P[i * 3]) < 1e-4) { N.setX(i, 0); const l = Math.hypot(N.getY(i), N.getZ(i)) || 1; N.setY(i, N.getY(i) / l); N.setZ(i, N.getZ(i) / l); }
  // ekler: ayna, tavan levhası, tepe lambası, çamurluk içi, tampon altı
  const G = new Geo(), box = (x, y, z, a, b, c, p) => G.box(x, y, z, a, b, c, [p, 0, 0]), hm = half(g0 - .22);
  for (const s of [-1, 1]) { const x = s * (hm.w + .07), y = hm.s + .10; const e = new THREE.SphereGeometry(1, lo ? 6 : 12, lo ? 4 : 8); G.add(e, new THREE.Matrix4().makeScale(.115, .075, .085).setPosition(x, y, g0 - .22), [2, 0, 0]); box(s * hm.w * .97, y - .06, g0 - .2, .14, .03, .05, 3); }
  for (const z of [t.f, t.b]) for (const s of [-1, 1]) { const c = new THREE.CylinderGeometry(t.r + .075, t.r + .075, .34, lo ? 10 : 24, 1, true, 0, Math.PI * 2).rotateZ(Math.PI / 2); const ii = c.index.array; for (let i = 0; i < ii.length; i += 3) { const q = ii[i]; ii[i] = ii[i + 1]; ii[i + 1] = q; } const nn = c.attributes.normal.array; for (let i = 0; i < nn.length; i++) nn[i] *= -1; G.add(c, new THREE.Matrix4().makeTranslation(s * (t.W / 2 - .2), t.r, z), [3, 0, 0]); G.add(new THREE.CircleGeometry(t.r + .075, lo ? 10 : 24).rotateY(s * Math.PI / 2), new THREE.Matrix4().makeTranslation(s * (t.W / 2 - .36), t.r, z), [3, 0, 0]); }
  if (t.sign) { box(0, t.H + .09, -.35, .72, .17, .2, 4); box(0, t.H + .02, -.35, .5, .04, .16, 3); }
  if (t.bar) { box(-.36, t.H + .075, -.05, .62, .10, .26, 5); box(.36, t.H + .075, -.05, .62, .10, .26, 6); box(0, t.H + .05, -.05, 1.36, .05, .3, 3); box(0, .55, h + .10, 1.1, .32, .06, 3); for (const x of [-.4, .4]) box(x, .55, h + .14, .06, .5, .06, 3); }
  if (t.bed) { for (const s of [-1, 1]) box(s * .86, t.H - .02, -.05, .05, .05, 1.1, 3); }
  if (t.name === 'suv') for (const s of [-1, 1]) box(s * .66, t.H + .03, -.75, .04, .04, 1.9, 3);
  const e = G.build(), ec = e.attributes.color, ek = []; for (let i = 0; i < ec.count; i++) ek.push(ec.getX(i), 0); const m = new THREE.BufferGeometry(), nb = P.length / 3, cat = (a, b) => { const r = new Float32Array(a.length + b.length); r.set(a); r.set(b, a.length); return r; };
  m.setAttribute('position', new THREE.BufferAttribute(cat(P, e.attributes.position.array), 3)); m.setAttribute('normal', new THREE.BufferAttribute(cat(N.array, e.attributes.normal.array), 3)); m.setAttribute('aK', new THREE.BufferAttribute(cat(K, ek), 2)); m.setIndex([...I, ...[...e.index.array].map(i => i + nb)]); t.half = half; return m;
}
const paint = (t, sky) => lit(new THREE.MeshPhysicalMaterial({ roughness: .4, metalness: 0, clearcoat: 1, clearcoatRoughness: .03, side: THREE.DoubleSide }), 'car', s => {
  const v = (...a) => ({ value: a.length > 3 ? new THREE.Vector4(...a) : new THREE.Vector3(...a) }), fe = t.half(t.L / 2 - .1), re = t.half(-t.L / 2 + .1);
  Object.assign(s.uniforms, { uNight: U.uNight, uTime: U.uTime, qA: v(t.L / 2, t.W / 2, t.belt, t.H), qB: v(t.f, t.b, t.r, t.cl), qG: v(...t.g), qC: v(t.bp, t.clad ? 1 : 0, t.bed ? 1 : t.cargo ? 2 : t.sport ? 3 : 0, t.name === 'police' ? 1 : t.name === 'taxi' ? 2 : 0), qE: v(fe.s, re.s, fe.b, re.b) });
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aK;attribute vec4 iC;attribute vec4 iL;varying vec2 vK;varying vec3 vO;varying vec3 vON;varying vec4 vC;varying vec4 vL;varying vec3 vE;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvK=aK;vO=position;vON=normal;vC=iC;vL=iL;{mat4 im=modelMatrix*instanceMatrix;vec3 cd=cameraPosition-im[3].xyz;vE=vec3(dot(cd,im[0].xyz),dot(cd,im[1].xyz),dot(cd,im[2].xyz));}');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec2 vK;varying vec3 vO;varying vec3 vON;varying vec4 vC;varying vec4 vL;varying vec3 vE;uniform vec4 qA,qB,qG,qC,qE;uniform float uNight,uTime;float cR,cM,cC;vec3 cE;${NOISE}
float rb(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
float ln(float d,float w){float f=fwidth(d)+1e-5;return (1.-smoothstep(w,w+f*1.2,abs(d)))*min(1.,w*2./f+.15);}
float inn(float d){float f=fwidth(d)+1e-5;return 1.-smoothstep(-f*.7,f*.7,d);}`)
    .replace('#include <map_fragment>', `
vec3 p=vO;float hl=qA.x,W=qA.y,pt=floor(vK.x+.5),ax=abs(p.x);vec3 pc=vC.rgb;float sd=vC.a;cR=.42;cM=.25;cC=1.;cE=vec3(0.);vec3 col=pc;
float side=smoothstep(.45,.75,abs(vON.x));float pol=step(.5,qC.w)*step(qC.w,1.5),tax=step(1.5,qC.w);
if(pol>.5&&p.z<qG.x-.3&&p.z>qG.w+.5&&pt<1.5)pc=mix(pc,vec3(.78),side*step(p.y,qA.z+.02)+step(.5,pt)*step(1.1,vK.y));
col=pc*(1.+.05*(vn(p.xz*420.)-.5));vec3 dk=vec3(.012);float gl=0.;if(pt>2.5&&pt<3.5&&p.y<qB.w+.04&&abs(p.z)<hl)discard;
if(pt<.5){
  float wh=min(length(p.yz-vec2(qB.z,qB.x)),length(p.yz-vec2(qB.z,qB.y))),wr=qB.z+.07;if(wh<wr&&ax>W*.72)discard;
  float lip=smoothstep(wr+.035,wr+.03,wh)*step(W*.72,ax);if(qC.y>.5){float cl=max(step(p.y,qB.w+.19),step(wh,wr+.075)*step(W*.72,ax));col=mix(col,vec3(.018),cl);cR=mix(cR,.75,cl);cC=1.-cl;cM*=1.-cl;}
  else if(p.y<qB.w+.085){col=vec3(.016);cR=.7;cC=0.;cM=0.;}
  col*=1.-.25*lip;
  // derzler
  float sm=0.;float yd=step(qB.w+.17,p.y);float dr0=qG.x-.18,dr1=qC.x-.02,dr2=qC.z>2.5?qC.x-.02:max(qG.w+.62,qB.y+.28);
  sm=max(sm,ln(p.z-dr0-.06*(p.y-.6),.0035)*yd);sm=max(sm,ln(p.z-dr1,.0035)*yd);if(qC.z<.5)sm=max(sm,ln(p.z-dr2-.25*smoothstep(.55,.95,p.y)*-1.,.0035)*yd);if(p.z<dr0&&p.z>dr2-.25)sm=max(sm,ln(p.y-qB.w-.17,.0035));sm*=side;
  if(vON.y>.5&&p.z>qG.x)sm=max(sm,max(ln(ax-W*.80,.003),ln(p.z-hl+.33,.003)*step(ax,W*.8)));if(vON.y>.5&&p.z<qG.w&&qC.z!=1.)sm=max(sm,ln(ax-W*.74,.003));
  if(qC.z>.5&&qC.z<1.5&&p.z<qG.w-.12&&vON.y>.4&&ax<W*.86&&p.z>-hl+.12){col=vec3(.014)*(.7+.5*vn(p.xz*vec2(40.,4.)));cR=.8;cC=0.;cM=0.;}
  col*=1.-.88*sm;cC*=1.-sm;
  // kapı kolu + gövde kıvrımı
  float hy=qA.z-.13;float ha=inn(rb(vec2(p.z-dr1-.17,p.y-hy),vec2(.085,.016),.015));if(qC.z<2.5)ha=max(ha,inn(rb(vec2(p.z-dr2-.22,p.y-hy),vec2(.085,.016),.015))*step(qC.z,.5));ha*=side;col=mix(col,pc*.72+.02,ha);
  col*=1.-.16*side*smoothstep(.02,.0,abs(p.y-(qB.w+.36)))*.6;
  // ---- burun
  float fz=step(hl-.62,p.z),rz=step(p.z,-hl+.42);float fy=qE.x,ry=qE.y;
  if(fz>.5){float lx=(ax-W*.66)/(W*.26);float hy2=fy-.155+.04*lx;float d=rb(vec2(ax-W*.67,p.y-hy2),vec2(W*.21,qC.z>2.5?.038:.062),.03)+.0;float h=inn(d)*step(hl-.5,p.z);
    float cell=fract((ax-W*.46)/(W*.14));float ld=smoothstep(.36,.30,length(vec2((cell-.5),(p.y-hy2)*3.2)));vec3 lc=mix(vec3(.05,.055,.06),vec3(.75,.8,.85),ld*.7+.25*step(p.y,hy2-.035));col=mix(col,lc,h);cR=mix(cR,.12,h);cM=mix(cM,.6,h);cE+=h*vL.y*vec3(1.,.93,.80)*(ld*9.+.35);cE+=h*(1.-vL.y)*vec3(1.,.96,.9)*.55*step(p.y,hy2-.035)*vL.w;
    float gw=qC.z>2.5?.30:.43,gc=fy-.25-(qC.z>2.5?.12:0.);float gr=inn(rb(vec2(p.x,p.y-gc),vec2(W*gw,qC.y>.5?.13:.075),.04))*step(hl-.25,p.z);float sl=smoothstep(.35,.5,abs(fract(p.y*26.)-.5));col=mix(col,mix(vec3(.008),vec3(.09),sl*(1.-smoothstep(.002,.02,fwidth(p.y)))),gr);cR=mix(cR,.45,gr);cC*=1.-gr;
    float bdg=inn(length(vec2(p.x,p.y-gc-.01)*vec2(1.,1.15))-.036)*step(hl-.06,p.z);col=mix(col,vec3(.55),bdg);cM=mix(cM,1.,bdg);cR=mix(cR,.2,bdg);
    float it=inn(rb(vec2(p.x,p.y-qE.z-.12),vec2(W*.6,.055),.04))*step(hl-.22,p.z);col=mix(col,vec3(.007),it);cC*=1.-it;cR=mix(cR,.7,it);}
  if(rz>.5){float ty=ry-.13;float d=rb(vec2(ax-W*.70,p.y-ty),vec2(W*.24,qC.z>.5&&qC.z<2.5?.13:.058),.03);float h=inn(d);if(qC.z>2.5)h=max(h,inn(rb(vec2(p.x,p.y-ty),vec2(W*.9,.02),.015)));float seg=.75+.25*smoothstep(.1,.2,abs(fract(ax*16.)-.5));{float ho=inn(d-.018);col=mix(col,vec3(.008),ho);cC*=1.-ho*.5;}col=mix(col,vec3(.085,.003,.004)*seg,h);cR=mix(cR,.1,h);cM=mix(cM,.1,h);cE+=h*vec3(.05,.001,.001)*seg;cE+=h*vec3(1.,.02,.012)*(vL.y*.55+vL.x*3.4)*seg;
    float rv=inn(rb(vec2(ax-W*.52,p.y-ty),vec2(W*.05,.035),.01));cE+=rv*vec3(1.)*max(0.,-vL.w)*2.;float lb=step(p.y,qE.w+.16);col=mix(col,vec3(.015),lb*(1.-qC.y));cC*=1.-lb;cR=mix(cR,.6,lb);
    float ex=inn(length(vec2(ax-W*.62,p.y-qE.w-.07))-.045);col=mix(col,vec3(.3),ex);cM=mix(cM,1.,ex);if(qC.z<2.5&&qC.z>.5)ex=0.;}
  // plaka (yalnız arka: Kaliforniya)
  {float pz=step(p.z,-hl+.12);vec2 q=vec2(p.x,p.y-(qE.y-(qC.z>.5&&qC.z<2.5?.42:.30)));float pl=inn(rb(q,vec2(.155,.078),.012))*pz;vec3 wc=vec3(.74);vec2 c=vec2((-q.x+.125)/.0357,(q.y+.028)/.062);float ch=0.;if(c.x>0.&&c.x<7.&&c.y>0.&&c.y<1.){vec2 f=fract(vec2(c.x,c.y));float r=h21(vec2(floor(c.x),floor(sd*997.)));vec2 g=floor(f*vec2(4.,5.));ch=step(.4,h21(g+floor(r*36.)*7.))*step(f.x,.8)+step(f.x,.2)*step(.3,r);ch=min(ch,1.)*step(f.x,.8);}wc=mix(wc,vec3(.02,.04,.2),ch*(1.-smoothstep(.02,.1,fwidth(c.x))));wc=mix(wc,vec3(.45,.03,.03),step(abs(q.y-.052),.013)*step(abs(q.x),.075));col=mix(col,wc,pl);cC*=1.-pl;cR=mix(cR,.5,pl);cM*=1.-pl;cE+=pl*wc*vL.y*.35;}
  if(pol>.5&&side>.5){vec2 q=vec2((p.z-.35)*-sign(p.x)*-1.,p.y-.82);float st=0.;for(int i=0;i<7;i++){float a=float(i)*.8976;st=max(st,step(dot(q,vec2(cos(a),sin(a))),.0));}float r=length(q),a=atan(q.y,q.x);float star=step(r,.10+.035*cos(a*7.));col=mix(col,vec3(.42,.30,.07),star*step(abs(p.z-.35),.2));float tb=step(abs(p.y-.66),.028)*step(abs(p.z+.05),1.05);col=mix(col,vec3(.02,.05,.22),tb);}
  if(tax>.5&&side>.5){vec2 c=floor(vec2(p.z,p.y)/.055);float ck=mod(c.x+c.y,2.)*step(abs(p.y-qA.z+.255),.055)*step(p.z,qG.x-.2)*step(qG.w+.5,p.z);col=mix(col,vec3(.012),ck);}
  // yol kiri
  float du=smoothstep(.62,.15,p.y)*(.35+.65*vn(p.zy*vec2(3.,9.)+sd*30.));col=mix(col,vec3(.15,.13,.105),du*.34);cC*=1.-du*.5;cR=mix(cR,.7,du*.4);
}else if(pt<1.5){
  float k=vK.y;float m=0.;float tr=0.;
  if(k<1.06){m=smoothstep(.09,.10,k)*(1.-smoothstep(.95,.96,k));tr=1.;float zp=p.z;float pb=1.-inn(.035-abs(zp-qC.x));float a0=smoothstep(qG.x-.10,qG.x-.12,zp),c0=smoothstep(qG.w+.22,qG.w+.24,zp);m*=(1.-ln(zp-qC.x,.035))*a0*c0;if(qC.z<.5)m*=1.-ln(zp-max(qG.w+.62,qB.y+.28)+.18,.022);if(qC.z>1.5&&qC.z<2.5)m*=step(qC.x-.02,zp);float fr=smoothstep(.02,.04,k)*(1.-smoothstep(1.0,1.02,k))*a0*c0;if(qC.z>1.5&&qC.z<2.5)fr*=step(qC.x-.1,zp);col=mix(pc,vec3(.012),fr);cM*=1.-fr;}
  else{float ws=step(qG.y+.03,p.z)*step(p.z,qG.x-.05)+step(p.z,qG.z-.05)*step(qG.w+.06,p.z)*(qC.z>1.5&&qC.z<2.5?0.:1.);float e=smoothstep(1.13,1.16,k);m=ws*e;float fr=step(qG.y-.01,p.z)*step(p.z,qG.x)+step(p.z,qG.z-.01)*step(qG.w,p.z);col=mix(pc,vec3(.012),fr*step(1.08,k));if(fract(sd*7.3)>.6&&qC.w<.5&&p.z<qG.y-.08&&p.z>qG.z+.35&&ax<W*.55&&k>1.3){m=1.;}}
  gl=m;
  if(gl>.01){ // iç mekân: koltuk, direksiyon, sürücü
    vec3 rd=normalize(vO-vE);vec3 q=vO;vec3 inC=vec3(.010,.010,.011);float hit=0.;vec3 hc=inC;
    for(int i=0;i<3;i++){float zz=i==0?qC.x+.12:i==1?qC.x-.75:qG.x-.55;float tt=(zz-q.z)/(abs(rd.z)<1e-3?1e-3:rd.z);vec3 h=q+rd*tt;if(tt>0.&&hit<.5&&abs(h.x)<W*.8){float x=abs(h.x)-.37;float y0=qA.z-.06;if(i<2){float bk=step(rb(vec2(x,h.y-y0+.12),vec2(.23,.24),.09),0.),hd=step(rb(vec2(x,h.y-y0-.24),vec2(.12,.085),.05),0.);if(bk+hd>.5){hit=1.;hc=mix(vec3(.03,.028,.026),vec3(.09,.07,.05),step(.6,fract(sd*3.7)));}if(i==0&&vL.z>.5&&h.x>0.){vec2 d=vec2(h.x-.37,h.y-y0-.28);if(length(d*vec2(1.25,1.))<.13){hit=1.;hc=mix(vec3(.20,.115,.075),vec3(.03,.02,.015),step(.03,d.y));}else if(rb(vec2(d.x,d.y+.38),vec2(.24,.2),.12)<0.){hit=1.;hc=.5*vec3(fract(sd*5.1),fract(sd*9.7),fract(sd*13.3))*.4+.02;}}}else if(h.y<qA.z+.03){hit=1.;hc=vec3(.018);}}}
    float sdw=1.-smoothstep(.25,.9,abs(p.x-vO.x));vec3 gi=mix(inC,hc,hit)*.9+vec3(.006,.008,.008);col=mix(col,gi,gl);cR=mix(cR,.03,gl);cM*=1.-gl;}
}else if(pt<2.5){if(vON.z<-.6){col=vec3(.25);cM=1.;cR=.05;}
}else if(pt<3.5){col=vec3(.012);cR=.85;cC=0.;cM=0.;
}else if(pt<4.5){col=vec3(.75,.68,.45);cR=.4;float t=step(abs(p.y-qA.w-.09),.045)*step(abs(p.x),.26)*step(.35,fract(p.x*9.))*step(.7,abs(vON.z));col=mix(col,vec3(.02),t);cE+=(1.-t)*vec3(1.,.8,.4)*uNight*1.6;
}else{vec3 b=pt<5.5?vec3(1.,.02,.02):vec3(.03,.08,1.);float fl=step(.5,fract(uTime*2.6+(pt<5.5?0.:.5)))*step(.4,fract(uTime*10.4));col=b*.25;cR=.12;cE+=b*fl*vL.z*step(1.5,vL.z)*14.;}
diffuseColor.rgb=col;`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=cR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=cM;').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat=clamp(cC,0.,1.);')
    .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=cE;')
    .replace('#include <aomap_fragment>', '{float a=mix(.45,1.,smoothstep(.12,.65,vO.y))*(vK.x>2.5&&vK.x<3.5?.4:1.);reflectedLight.indirectDiffuse*=a;reflectedLight.indirectSpecular*=mix(.3,1.,smoothstep(-.35,.12,vON.y+.3*vO.y));}');
});
function wheel() {
  const g = new Geo(), rb = [.012, .012, .013], ry = [.60, .61, .62], w = .115, t = new THREE.LatheGeometry([[.60, -w * .8], [.72, -w * 1.02], [.90, -w * 1.03], [.975, -w * .86], [1, -w * .6], [1, w * .6], [.975, w * .86], [.90, w * 1.03], [.72, w * 1.02], [.60, w * .8]].map(v => new THREE.Vector2(...v)), 28).rotateZ(-Math.PI / 2); g.add(t, null, rb);
  g.add(new THREE.LatheGeometry([[.68, w * .92], [.66, w * 1.0], [.63, w * .9], [.60, w * .5], [.58, -w * .8]].map(v => new THREE.Vector2(...v)), 28).rotateZ(-Math.PI / 2), null, ry); g.add(new THREE.CylinderGeometry(.46, .46, .03, 24).rotateZ(Math.PI / 2), new THREE.Matrix4().makeTranslation(.0, 0, 0), [.12, .12, .125]); g.add(new THREE.CircleGeometry(.6, 20).rotateY(Math.PI / 2), new THREE.Matrix4().makeTranslation(-.02, 0, 0), [.01, .01, .01]);
  for (let i = 0; i < 5; i++) for (const e of [-.13, .13]) { const a = i / 5 * 6.2832, b = a + e; g.bar([w * .88, Math.cos(a + e * .6) * .09, Math.sin(a + e * .6) * .09], [w * .72, Math.cos(b) * .635, Math.sin(b) * .635], .055, .05, ry); } g.add(new THREE.CylinderGeometry(.11, .12, .05, 14).rotateZ(-Math.PI / 2), new THREE.Matrix4().makeTranslation(w * .86, 0, 0), [.3, .3, .31]);
  return g.build();
}
const M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), V = new THREE.Vector3(), V1 = new THREE.Vector3(1, 1, 1), XA = new THREE.Vector3(1, 0, 0), YA = new THREE.Vector3(0, 1, 0);
export class Fleet {
  constructor(scene) {
    this.g = {}; this.group = new THREE.Group(); scene.add(this.group); const CAP = { sedan: 70, suv: 60, hatch: 45, coupe: 24, pickup: 30, van: 24, taxi: 16, police: 10 };
    for (const k of TN) for (const lo of ['', '2']) { const t = TYPES[k], cap = CAP[k], g = body(t, lo); g.setAttribute('iC', new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4)); g.setAttribute('iL', new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4)); const m = new THREE.InstancedMesh(g, lo ? this.g[k].m.material : paint(t), cap); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.count = 0; this.group.add(m); this.g[k + lo] = { m, cap, c: g.attributes.iC, l: g.attributes.iL }; }
    const wm = lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .0 }), 'wheel', s => { s.fragmentShader = s.fragmentShader.replace('#include <metalnessmap_fragment>', 'float metalnessFactor=step(.1,vColor.r)*.9;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vColor.r>.1?.3:.9;'); });
    { const g = new Geo(); g.add(new THREE.LatheGeometry([[.62, -.1], [.97, -.11], [1, 0], [.97, .11], [.62, .1]].map(v => new THREE.Vector2(...v)), 14).rotateZ(-Math.PI / 2), null, [.012, .012, .013]); g.add(new THREE.CircleGeometry(.62, 10).rotateY(Math.PI / 2), new THREE.Matrix4().makeTranslation(.085, 0, 0), [.2, .2, .21]); this.w2 = new THREE.InstancedMesh(g.build(), wm, 1000); this.w2.frustumCulled = false; this.w2.castShadow = false; this.group.add(this.w2); }
    this.w = new THREE.InstancedMesh(wheel(), wm, 360); this.w.frustumCulled = false; this.w.castShadow = true; this.w.receiveShadow = true; this.group.add(this.w);
    // temas gölgesi ve gece far ışığı (yere yatık)
    const flat = (fs, blend, cap) => { const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); const m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: blend, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, uniforms: { uNight: U.uNight }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 v;uniform float uNight;' + fs }), cap); m.frustumCulled = false; m.count = 0; m.renderOrder = 6; this.group.add(m); return m; };
    this.sh = flat('void main(){vec2 q=abs(v-.5)*2.;float a=(1.-smoothstep(.55,1.,q.x))*(1.-smoothstep(.72,1.,q.y));gl_FragColor=vec4(0.,0.,0.,a*.72);}', THREE.NormalBlending, 300);
    this.hl = flat('void main(){float y=v.y,x=abs(v.x-.5)*2.;float a=smoothstep(0.,.08,y)*pow(1.-y,1.6)*(1.-smoothstep(.15+.5*y,.35+.65*y,x));gl_FragColor=vec4(vec3(1.,.90,.72)*a*.42*uNight,1.);}', THREE.AdditiveBlending, 90);
  }
  begin() { for (const k in this.g) this.g[k].m.count = 0; this.w.count = this.w2.count = this.sh.count = this.hl.count = 0; }
  // o: {type,col,seed,q(Quaternion),x,y,z,steer,spin,brake,head,drv,sus[4]}
  add(o, dist = 0) {
    const far = dist > 34, G = this.g[o.type + (far ? '2' : '')], i = G.m.count; if (i >= G.cap) return; const t = TYPES[o.type]; G.m.count++; M.compose(V.set(o.x, o.y + (o.lift || 0), o.z), o.q, V1); G.m.setMatrixAt(i, M); G.c.setXYZW(i, o.col[0], o.col[1], o.col[2], o.seed); G.l.setXYZW(i, o.brake || 0, o.head || 0, o.siren ? 2 : o.drv ? 1 : 0, o.rev ? -1 : 1);
    if (dist < 170) for (let k = 0; k < 4; k++) { const f = k < 2, L = k & 1, w = far ? this.w2 : this.w, n = w.count; if (n >= (far ? 1000 : 360)) break; Q.setFromAxisAngle(YA, (L ? 0 : Math.PI) + (f ? o.steer || 0 : 0)); Q2.setFromAxisAngle(XA, (L ? 1 : -1) * (o.spin || 0)); Q.multiply(Q2); M2.compose(V.set((L ? 1 : -1) * (t.W / 2 - .125), t.r - (o.lift || 0) + (o.sus ? o.sus[k] : 0), f ? t.f : t.b), Q, V1.setScalar(t.r)); V1.setScalar(1); M2.premultiply(M); w.setMatrixAt(n, M2); w.count++; }
    if (dist < 130 && !o.air) { M2.makeScale(t.W * 1.16, 1, t.L * 1.07).setPosition(0, .045 - (o.lift || 0), 0).premultiply(M); this.sh.setMatrixAt(this.sh.count++, M2); if (o.head && this.hl.count < 88 && U.uNight.value > .1) { M2.makeScale(11, 1, -24).setPosition(0, .07, t.L / 2 + 11.4).premultiply(M); this.hl.setMatrixAt(this.hl.count++, M2); } }
  }
  end() { for (const k in this.g) { const G = this.g[k]; G.m.visible = G.m.count > 0; G.m.instanceMatrix.needsUpdate = G.c.needsUpdate = G.l.needsUpdate = true; } for (const m of [this.w, this.w2, this.sh, this.hl]) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; } }
}
