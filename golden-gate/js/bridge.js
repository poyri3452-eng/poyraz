// Golden Gate Köprüsü — gerçek ölçüler: 1280 m açıklık, 227 m kule, 15.24 m halat aralığı
import { THREE, Geo, BR, bx, by, bang, terrain, lit, U, NOISE, clamp } from './core.js';
const O = [.47, .070, .034];                                     // International Orange #C0362C (doğrusal)
const HC = 13.7;                                                  // kablo ekseni
export const WALL = [];                                         // gişe adalarının çarpışma kenarları
export function buildBridge(A) {
  const grp = new THREE.Group(), steel = lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .0 }), 'steel', s => {
    s.uniforms.uNight = U.uNight; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;varying vec3 vWn;').replace('#include <begin_vertex>', '#include <begin_vertex>\n{mat4 mm=modelMatrix;\n#ifdef USE_INSTANCING\nmm=mm*instanceMatrix;\n#endif\nvWp=(mm*vec4(position,1.)).xyz;vWn=mat3(mm)*normal;}');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;varying vec3 vWn;uniform float uNight;float sR;vec3 sN;' + NOISE)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float ds=length(vWp-cameraPosition),org=step(diffuseColor.g*3.,diffuseColor.r);vec3 nw=normalize(vWn),an=abs(nw);vec2 q=an.y>.7?vWp.xz:an.x>an.z?vWp.zy:vWp.xy;
      // perçinli levhalar, ek yerleri, rötuş boyası, akıntı ve tuz
      vec2 ps=vec2(2.44,3.05),id=floor(q/ps),pp=fract(q/ps)*ps,ed=min(pp,ps-pp);float e=min(ed.x,ed.y),nr=smoothstep(70.,14.,ds),hp=h21(id+floor(nw.xz*3.)*7.);
      vec2 rg=vec2(.125);vec2 rc=fract(q/rg)-.5;float rim=step(e,.19)*step(.03,e)*step(min(abs(ed.x-.11),abs(ed.y-.11)),.07);float rl=length(rc)*.125;float riv=smoothstep(.030,.020,rl)*rim*nr*org;
      float seam=smoothstep(.012+fwidth(q.x)*.6,.004,e)*smoothstep(160.,30.,ds);float st=fbm(vec2(q.x*2.3+hp*9.,q.y*.10)),gr=fbm(q*.55+hp*3.);
      vec3 c=diffuseColor.rgb;if(org>.5){c*=.86+.20*hp+.22*(gr-.45);c=mix(c,vec3(dot(c,vec3(.4,.4,.2)))*vec3(1.35,.86,.72),.10+.22*smoothstep(.35,.75,st));c=mix(c,vec3(.085,.032,.020),smoothstep(.58,.80,st)*(1.-an.y)*.42);c=mix(c,vec3(.20,.05,.02),smoothstep(.70,.84,fbm(q*1.7+4.))*.45*nr);c=mix(c,c*1.5+vec3(.05,.035,.03),max(nw.y,0.)*.35);c*=1.-.38*seam;c*=1.+.22*riv-.35*rim*nr*smoothstep(.030,.045,rl)*smoothstep(.06,.045,rl);}
      else{c*=.72+.5*fbm(q*.35)+.15*(vn(q*6.)-.5);c*=1.-.35*smoothstep(.45,.75,st)*(1.-an.y);c=mix(c,vec3(.035,.045,.03),smoothstep(3.2,1.2,vWp.y)*.8*step(vWp.y,8.));float fl=abs(fract(vWp.y/2.4)-.5)*2.4;c*=1.-.25*smoothstep(.03,.0,fl)*(1.-an.y);}
      diffuseColor.rgb=c;sR=org>.5?clamp(.40+.30*gr-.10*hp+.25*smoothstep(.5,.8,st),.3,.85):.9;
      {vec2 d=-rc/(.24)*smoothstep(.034,.020,rl)*step(.008,rl)*rim*nr*org*.9;vec2 w=(vec2(vn(q*.9),vn(q*.9+31.))-.5)*.09*org;d+=w;sN=normalize(nw+(an.y>.7?vec3(d.x,0.,d.y):an.x>an.z?vec3(0.,d.y,d.x):vec3(d.x,d.y,0.)));}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=sR;').replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(sN*(gl_FrontFacing?1.:-1.),0.)).xyz);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*uNight*vec3(1.,.72,.45)*(.10+.5*exp(-abs(vWp.y-82.)*.035)+.35*smoothstep(150.,227.,vWp.y));');
  });
  const P = (z, l, y) => { const a = bang(z); return [bx(z) + Math.cos(a) * l, y, z - Math.sin(a) * l]; };   // eksen koordinatı -> dünya
  const add = (g, cast = true) => { const m = new THREE.Mesh(g.build(), steel); m.castShadow = cast; m.receiveShadow = true; grp.add(m); return m; };
  // kablo yüksekliği
  const cab = z => {
    const t1 = BR.T1, t2 = BR.T2, top = 224; if (z <= t1 && z >= t2) { const q = z / 640; return by(z) + 3.2 + (top - by(z) - 3.2) * q * q; }
    const s = z > 0 ? (z - t1) / 343 : (t2 - z) / 343, y1 = by(z) + 2.5; if (s > 1) return by(z) + 1.2; return top + (y1 - top) * s - 26 * s * (1 - s);
  };
  // ---- kuleler
  for (const tz of [BR.T1, BR.T2]) {
    const g = new Geo(), a = bang(tz), c = Math.cos(a), s = Math.sin(a), R = [c, 0, s, 0, 1, 0, -s, 0, c], d = by(tz), B = (l, y, k, sx, sy, sz, col = O) => { const p = P(tz, l, y); g.box(p[0] + s * k, p[1], p[2] + c * k, sx, sy, sz, col, R); };
    const lev = [[11, d - 8, 7.6, 14.6], [d - 8, d + 34, 6.4, 12.4], [d + 34, d + 72, 5.7, 10.8], [d + 72, d + 110, 5.0, 9.4], [d + 110, 222, 4.3, 8]];
    for (const sd of [-1, 1]) {
      const L = sd * (HC + .35);
      for (const [y0, y1, w, t] of lev) {
        const h = y1 - y0, m = (y0 + y1) / 2; B(L, m, 0, w * .8, h, t * .74);
        B(L, m, 0, w * .56, h - .8, t); B(L, m, 0, w, h - .8, t * .5);          // art deco kademeli kesit
        for (const q of [-1, 1]) { B(L + q * w * .2, m, 0, .25, h - 1.5, t + .3); B(L, m, q * t * .3, w * .86, h - 1.5, .5); B(L, m, q * t * .12, w + .24, h - 1.5, .3); }
        for (let y = y0 + 6; y < y1 - 3; y += 9.5) B(L, y, 0, w * .8 + .12, .3, t * .74 + .12);
        B(L, y1 - .5, 0, w * .9, 1.4, t * .9);
      }
      B(L, 223.4, 0, 4.8, 2.2, 9); B(L, 225.2, 0, 3.2, 1.8, 6); B(L, 226.6, 0, 1.2, 1.2, 1.2);
      const p = P(tz, L, 228.2); g.box(p[0], p[1], p[2], .5, 2, .5, [.6, .02, .02], R);
    }
    // portal kirişleri: dikey oluklu, kademeli köşe
    for (const [y, h] of [[d + 28, 9.5], [d + 64, 8.6], [d + 101, 7.8], [d + 138, 8.4]]) {
      B(0, y, 0, 24, h, 4.6); for (let i = -9; i <= 9; i++) B(i * 1.12, y, 0, .42, h - 1.6, 5.4); B(0, y + h / 2, 0, 24, .9, 6.4); B(0, y - h / 2, 0, 24, .9, 6.4);
      for (const q of [-1, 1]) for (let k = 0; k < 4; k++) { B(q * (10.4 - k * .75), y - h / 2 - .9 - k * 1.15 + 1, 0, 1.9 - k * .1, 2.2, 4.6 - k * .5); }
    }
    // tabliye altı X çaprazlar
    const X = (y0, y1) => { for (const k of [-3.6, 3.6]) for (const q of [-1, 1]) { const p = P(tz, -q * 10.5, y0), r = P(tz, q * 10.5, y1); g.bar([p[0] + s * k, p[1], p[2] + c * k], [r[0] + s * k, r[1], r[2] + c * k], 1.5, 1.9, O); } B(0, y1, 0, 22, 2.6, 7.5); };
    X(13, 36); X(36, d - 10); add(g);
    // beton ayak + fender
    const pg = new Geo(), con = [.36, .34, .3], M = new THREE.Matrix4().makeRotationY(a).setPosition(...P(tz, 0, 0)); pg.add(new THREE.CylinderGeometry(1, 1.05, 22, 40), M.clone().scale(new THREE.Vector3(27, 1, 13)), con);
    if (tz > 0) { const r = new THREE.LatheGeometry([[44, -14], [47, -14], [46.5, 4.6], [43, 4.6], [43, -14]].map(v => new THREE.Vector2(...v)), 56); pg.add(r, M.clone().scale(new THREE.Vector3(1, 1, .62)), con); }
    add(pg);
  }
  // ---- ana kablolar + halatlar
  { const g = new Geo(), rope = []; for (const sd of [-1, 1]) {
      const pts = []; for (let z = -985; z <= 985; z += 8) pts.push(new THREE.Vector3(...P(z, sd * HC, cab(z)))); g.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 2, .52, 10), null, O);
      for (let z = -975.36; z < 980; z += 15.24) { if (Math.abs(Math.abs(z) - 640) < 9) continue; const y1 = cab(z), y0 = by(z) - .4; if (y1 - y0 < 1.2) continue; for (const k of [-.30, .30]) for (const e of [-.13, .13]) rope.push([...P(z + k, sd * HC + e, (y0 + y1) / 2), y1 - y0]); { const a = P(z, sd * HC, y0 + .9); g.box(a[0], a[1], a[2], .5, .22, .95, O); g.box(a[0], a[1] - .9, a[2], .7, .5, 1.3, O); const u = P(z, sd * HC, y1); for (const e of [-.62, .62]) { const h = P(z, sd * HC + e, y1 + .55); g.box(h[0], h[1], h[2], .06, 1.15, .06, O); } } const p = P(z, sd * HC, y1); g.box(p[0], p[1], p[2], 1.3, 1.3, 1.1, O); }
      for (const e of [-.62, .62]) for (let z = -975; z < 974; z += 15.24) { if (Math.abs(Math.abs(z) - 640) < 15) continue; g.bar(P(z, sd * HC + e, cab(z) + 1.1), P(z + 15.24, sd * HC + e, cab(z + 15.24) + 1.1), .045, .045, O); }
    } add(g);
    const rg = new THREE.CylinderGeometry(1, 1, 1, 5, 1, true), rm = lit(new THREE.MeshStandardMaterial({ color: new THREE.Color(...O), roughness: .55 }), 'rope', s => {
      s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `vec3 ic=(modelMatrix*vec4(instanceMatrix[3].xyz,1.)).xyz;float dd=distance(ic.xz,cameraPosition.xz);vec3 transformed=position;transformed.xz*=max(.034,dd*.0006);`);
    });
    const im = new THREE.InstancedMesh(rg, rm, rope.length), M = new THREE.Matrix4(); rope.forEach((r, i) => im.setMatrixAt(i, M.makeScale(1, r[3], 1).setPosition(r[0], r[1], r[2]))); im.frustumCulled = false; im.castShadow = true; grp.add(im);
  }
  // ---- makas kiriş, korkuluk, tabliye altı (100 m'lik parçalar: görüş kesimi için)
  const gray = [.2, .19, .18];
  for (let c0 = -1396; c0 < 1346; c0 += 121.92) {
    const g = new Geo(), sus = z => z > -981 && z < 981, arch = z => z > 981 && z < 1090;
    for (let z = c0; z < Math.min(c0 + 121.9, 1340); z += 7.62) {
      const z1 = Math.min(z + 7.62, 1345), y = by(z), y1 = by(z1), D = 7.6, free = y - 3 > terrain(bx(z), z) + 1; const k = Math.round((z + 1400) / 7.62);
      for (const sd of [-1, 1]) {
        const l = sd * (HC - .05); g.bar(P(z, l, y - .75), P(z1, l, y1 - .75), .75, 1, O);
        if (free) { g.bar(P(z, l, y - D), P(z1, l, y1 - D), .75, .8, O); g.bar(P(z, l, y - .8), P(z, l, y - D), .42, .42, O); k & 1 ? g.bar(P(z, l, y - D), P(z1, l, y1 - 1), .5, .5, O) : g.bar(P(z, l, y - 1), P(z1, l, y1 - D), .5, .5, O); }
        // dış korkuluk + yol-kaldırım bariyeri
        const o = sd * (HC - .28); g.bar(P(z, o, y + 1.42), P(z1, o, y1 + 1.42), .16, .12, O); g.bar(P(z, o, y + .34), P(z1, o, y1 + .34), .1, .08, O); g.bar(P(z, o, y), P(z, o, y + 1.5), .16, .2, O);
        const i = sd * (BR.ROAD + .22); g.bar(P(z, i, y + .82), P(z1, i, y1 + .82), .1, .22, O); g.bar(P(z, i, y + .46), P(z1, i, y1 + .46), .07, .14, O); g.bar(P(z, i, y), P(z, i, y + .9), .14, .14, O); g.bar(P((z + z1) / 2, i, (y + y1) / 2), P((z + z1) / 2, i, (y + y1) / 2 + .88), .1, .1, O);
      }
      if (free) { g.bar(P(z, -HC, y - 1.5), P(z, HC, y - 1.5), .5, 2, O); g.bar(P(z, -HC, y - D), P(z, HC, y - D), .4, .5, O); (k & 1) ? g.bar(P(z, -HC, y - D), P(z1, HC, y1 - D), .35, .35, O) : g.bar(P(z, HC, y - D), P(z1, -HC, y1 - D), .35, .35, O); }
      if (!sus(z) && !arch(z) && free && k % 5 === 0) for (const sd of [-1, 1]) { const t = terrain(...(p => [p[0], p[2]])(P(z, sd * 9, 0))); if (y - D - t > 1.5) { for (const e of [0, 5]) g.bar(P(z + e, sd * 10, t - 1), P(z + e * .8, sd * 9.5, y - D), .9, .9, O); for (let h = t + 5; h < y - D - 2; h += 8) { g.bar(P(z, sd * 10, h), P(z + 5, sd * 10, Math.min(h + 8, y - D)), .3, .3, O); g.bar(P(z, sd * 10, h), P(z + 5, sd * 10, h), .3, .3, O); } } }
    }
    add(g);
  }
  // ---- Fort Point çelik kemeri + beton pilonlar
  { const g = new Geo(), z0 = 990, z1 = 1086, n = 14, yA = t => 14 + (by(1038) - 9.5 - 14) * (1 - (2 * t - 1) ** 2);
    for (const sd of [-9.5, 9.5]) for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, za = z0 + (z1 - z0) * a, zb = z0 + (z1 - z0) * b; g.bar(P(za, sd, yA(a)), P(zb, sd, yA(b)), 1.1, 1.3, O); g.bar(P(za, sd, yA(a) + 4 + 5 * Math.abs(2 * a - 1)), P(zb, sd, yA(b) + 4 + 5 * Math.abs(2 * b - 1)), .9, 1, O); g.bar(P(za, sd, yA(a)), P(zb, sd, yA(b) + 4 + 5 * Math.abs(2 * b - 1)), .5, .5, O); g.bar(P(za, sd, yA(a)), P(za, sd, by(za) - 7.6), .6, .6, O); }
    const con = [.42, .39, .34]; for (const z of [985, 1090, -986]) for (const sd of [-1, 1]) { const h = by(z) + 9, t = Math.min(0, terrain(...(p => [p[0], p[2]])(P(z, sd * 15, 0)))) - 2, p = P(z, sd * 16.4, (h + t) / 2), a = bang(z), c = Math.cos(a), s = Math.sin(a), R = [c, 0, s, 0, 1, 0, -s, 0, c]; g.box(p[0], p[1], p[2], 5, h - t, 11, con, R); g.box(p[0], p[1] - 1, p[2], 5.6, h - t - 4, 8, con, R); g.box(p[0], h + .6, p[2], 4, 1.6, 9, con, R); }
    add(g); }
  // ---- tabliye yüzeyi
  { const n = Math.round(2741 / 5), p = [], u = [], nn = [], id = [], prof = [[-13.7, .22], [-9.45, .22], [-9.45, 0], [9.45, 0], [9.45, .22], [13.7, .22]];
    for (let i = 0; i <= n; i++) { const z = -1396 + i * 5 * (2742 / (n * 5)); prof.forEach(([l, h]) => { p.push(...P(z, l, by(z) + h)); u.push(l, z); nn.push(0, 1, 0); }); if (i < n) for (let k = 0; k < 5; k++) { const a = i * 6 + k; id.push(a, a + 6, a + 1, a + 1, a + 6, a + 7); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); g.setIndex(id);
    const m = lit(new THREE.MeshStandardMaterial({ roughness: .8, side: THREE.DoubleSide }), 'deck', s => {
      s.uniforms.dA = { value: A.dA }; s.uniforms.nA = { value: A.nA }; s.uniforms.uNight = U.uNight;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vL;varying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=uv;vWp=position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vL;varying vec3 vWp;uniform highp sampler2DArray dA,nA;uniform float uNight;float gRo;vec3 gNN;' + NOISE)
        .replace('#include <map_fragment>', `float fw=fwidth(vL.x)*.75+.004,ds=length(vWp-cameraPosition),wk=step(9.45,abs(vL.x));
        vec3 as=mix(texture(dA,vec3(vL*.33,0.)).rgb,texture(dA,vec3(vL*.06,0.)).rgb,.45)*1.25;
        float ln=3.15,li=abs(fract(vL.x/ln+.5)-.5)*ln;float inr=step(abs(vL.x),8.);
        float tr=abs(fract(vL.x/ln)-.5)*ln;as*=1.-.22*exp(-pow((abs(tr)-.8)*2.4,2.))*(.6+.6*fbm(vL*vec2(1.,.05)));as*=.82+.4*fbm(vL*vec2(.3,.03));
        float dash=smoothstep(.0,.05,abs(fract(vL.y/12.2)-.5)-.33);
        float wl=smoothstep(.075+fw,.075-fw,li)*inr*dash*step(1.,abs(vL.x))+smoothstep(.07+fw,.07-fw,abs(abs(vL.x)-9.1));
        float yl=smoothstep(.06+fw,.06-fw,abs(abs(vL.x)-.16));
        float jt=smoothstep(.09+fwidth(vL.y),.09,abs(fract(vL.y/15.24)-.5)*15.24)*.55;
        vec3 col=as;float we=.6+.4*vn(vL*3.1);col=mix(col,vec3(.66)*we,clamp(wl,0.,1.)*.92);col=mix(col,vec3(.7,.38,.03)*we,yl);
        vec3 cw=texture(dA,vec3(vL*.4,6.)).rgb*1.35*(.85+.3*fbm(vL*.5));col=mix(col,cw,wk);{float cb=step(abs(abs(vL.x)-9.45),.004);vec3 cc=vec3(.34,.32,.28)*(.7+.5*fbm(vec2(vL.y*1.3,vWp.y*6.)));col=mix(col,cc,cb);}col*=1.-jt;
        diffuseColor.rgb=col;vec3 tn=texture(nA,vec3(vL*.33,wk*6.)).rgb;gRo=mix(tn.b*.5+.36,.85,wk);vec2 q=(tn.rg*2.-1.)*smoothstep(60.,10.,ds)*.6;gNN=normalize(vec3(q.x,1.,-q.y));`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRo;').replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(gNN*(gl_FrontFacing?1.:-1.),0.)).xyz);')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*uNight*vec3(1.,.58,.26)*(.25+1.3*pow(.5+.5*cos(vL.y*6.2832/45.72),3.)*smoothstep(0.,9.,abs(vL.x)));');
    });
    const o = new THREE.Mesh(g, m); o.receiveShadow = o.castShadow = true; grp.add(o); }
  // ---- parmaklık (alfa doku) — kaldırım dış kenarı
  { const c = document.createElement('canvas'); c.width = 64; c.height = 64; const x = c.getContext('2d'); x.clearRect(0, 0, 64, 64); x.fillStyle = '#fff'; for (let i = 0; i < 8; i++) x.fillRect(i * 8 + 2, 0, 3, 64);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; const p = [], u = [], n = [], id = []; let k = 0;
    for (const sd of [-1, 1]) for (let z = -1396; z < 1340; z += 10) { const a = P(z, sd * 13.42, by(z) + .3), b = P(z + 10, sd * 13.42, by(z + 10) + .3); p.push(...a, ...b, b[0], b[1] + 1.12, b[2], a[0], a[1] + 1.12, a[2]); u.push(0, 0, 8, 0, 8, 1, 0, 1); for (let q = 0; q < 4; q++) n.push(-sd, 0, 0); id.push(k, k + 1, k + 2, k, k + 2, k + 3); k += 4; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(id);
    grp.add(new THREE.Mesh(g, lit(new THREE.MeshStandardMaterial({ color: new THREE.Color(...O), map: t, alphaTest: .4, side: THREE.DoubleSide, roughness: .6, alphaToCoverage: true }), 'pick'))); }
  // ---- uç babaları + gişe saçağı ve kulübeler
  { const g = new Geo(), con = [.43, .41, .37], wh = [.62, .62, .58], gl = [.03, .04, .045];
    for (const z of [1342.5, -1393]) { const a = bang(z), c = Math.cos(a), s = Math.sin(a), R = [c, 0, s, 0, 1, 0, -s, 0, c]; for (const sd of [-1, 1]) for (const l of [BR.ROAD + .25, HC]) { const p = P(z, sd * l, by(z)); g.box(p[0], p[1] + .75, p[2], .7, 2.3, 1.8, con, R); g.box(p[0], p[1] + 1.95, p[2], .86, .16, 1.96, con, R); } }
    const cx = 247, cz = 1411, ax = .764, az = -.645, R = [ax, 0, -az, 0, 1, 0, az, 0, ax], y = terrain(cx, cz), at2 = (u, w) => [cx + ax * u - az * w, cz + az * u + ax * w], B = (u, w, h, sx, sy, sz, c) => { const p = at2(u, w); g.box(p[0], y + h, p[1], sx, sy, sz, c, R); };
    B(-1, 0, 6.1, 38, .9, 9.5, O); B(-1, 0, 6.65, 39, .18, 10.3, wh); B(-1, 0, 5.6, 37, .12, 9, wh);
    for (const u of [-19.1, -14.5, -9.85, -5.5, -1.35, 2.85, 7.1, 11.8, 17]) { for (const sd of [-.6, .6]) for (const w of [-7.5, -2.5, 2.5]) WALL.push([...at2(u + sd, w), ...at2(u + sd, w + 5), y + 6]); for (const w of [-7.5, 7.5]) WALL.push([...at2(u - .6, w), ...at2(u + .6, w), y + 6]); B(u, 0, .1, 1.35, .26, 15, con); B(u, 0, 2.9, .32, 5.5, .5, O); if (u < 16) { B(u, 2.2, .75, 1.15, 1.2, 2.3, wh); B(u, 2.2, 1.85, 1.1, 1, 2.2, gl); B(u, 2.2, 2.45, 1.35, .2, 2.6, O); } for (const w of [-7.2, 7.2]) B(u, w, .65, .5, 1, .5, [.55, .36, .03]); if (u < 16) B(u + 2.2, 4.8, 6.1, 1.5, .8, .1, gl); }
    add(g); }
  // ---- paslanmaz çelik güvenlik ağı (2024): tabliyenin 6 m altında, 6 m dışarı
  { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.strokeStyle = '#fff'; x.lineWidth = 5; for (let i = -1; i < 3; i++) { x.beginPath(); x.moveTo(i * 64, 0); x.lineTo(i * 64 + 128, 128); x.moveTo(i * 64 + 128, 0); x.lineTo(i * 64, 128); x.stroke(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; const p = [], u = [], n = [], id = [], g = new Geo(), gr = [.33, .34, .34]; let k = 0;
    for (const sd of [-1, 1]) for (let z = -975.36; z < 970; z += 15.24) { if (Math.abs(Math.abs(z + 7.6) - 640) < 14) continue; const y = by(z) - 6.4, y1 = by(z + 15.24) - 6.4, a = P(z, sd * 13.9, y), b = P(z + 15.24, sd * 13.9, y1), d = P(z + 15.24, sd * 20, y1 + 1.5), e = P(z, sd * 20, y + 1.5); p.push(...a, ...b, ...d, ...e); u.push(0, 0, 30, 0, 30, 12, 0, 12); for (let q = 0; q < 4; q++) n.push(0, 1, 0); id.push(k, k + 1, k + 2, k, k + 2, k + 3); k += 4; g.bar(a, e, .2, .32, gr); g.bar(P(z, sd * 13.9, y - 2), P(z, sd * 17, y + .7), .14, .14, gr); g.bar(e, d, .07, .07, gr); g.bar(a, b, .07, .07, gr); }
    const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); h.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); h.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); h.setIndex(id); grp.add(new THREE.Mesh(h, lit(new THREE.MeshStandardMaterial({ color: 0x8b9091, map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: .5, metalness: .6, opacity: .8 }), 'net'))); add(g, false); }
  // ---- art deco lambalar
  { const g = new Geo(), e = [1, 1, 1]; g.box(0, .18, 0, .62, .36, .62, O); g.box(0, .62, 0, .46, .9, .46, O); g.box(0, 1.12, 0, .36, .16, .36, O); for (let i = 0; i < 4; i++) { const w = .25 - i * .025; g.box(0, 2.1 + i * 1.75, 0, w, 1.8, w, O); g.box(0, 2.95 + i * 1.75, 0, w + .05, .07, w + .05, O); g.box(0, 2.1 + i * 1.75, 0, w * .5, 1.7, w + .05, O); } g.box(.6, 8.42, 0, 1.55, .13, .12, O); g.bar([.02, 7.6, 0], [.75, 8.36, 0], .09, .08, O); g.box(1.35, 8.33, 0, .5, .10, .5, O); g.box(1.35, 8.24, 0, .40, .10, .40, O); for (const [a, b] of [[-.19, -.19], [.19, -.19], [-.19, .19], [.19, .19]]) g.box(1.35 + a, 7.95, b, .05, .62, .05, O); g.box(1.35, 7.64, 0, .42, .05, .42, O);
    const L = []; for (let z = -1370; z < 1320; z += 45.72) for (const sd of [-1, 1]) if (Math.abs(Math.abs(z) - 640) > 12) L.push([z, sd]);
    const im = new THREE.InstancedMesh(g.build(), steel, L.length), h = new THREE.InstancedMesh(new THREE.BoxGeometry(.36, .55, .36), lampMat, L.length), M = new THREE.Matrix4();
    L.forEach(([z, sd], i) => { const p = P(z, sd * (BR.ROAD + .55), by(z) + .2), a = bang(z) + (sd > 0 ? Math.PI : 0); M.makeRotationY(a).setPosition(...p); im.setMatrixAt(i, M); const q = P(z, sd * (BR.ROAD - .8), by(z) + 8.1); M.setPosition(...q); h.setMatrixAt(i, M); });
    im.castShadow = true; im.frustumCulled = h.frustumCulled = false; grp.add(im, h); }
  return grp;
}
export const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff1d6 });
export const setLampNight = n => lampMat.color.setRGB(.75 + 9 * n, .7 + 5.4 * n, .6 + 2.2 * n);
