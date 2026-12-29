// Bulut Feneri: oyun motoru. Modeller models.glb (Blender), bölüm düzeni level.json dosyasından gelir.
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { N8AOPass } from 'n8ao';
import { Sky, Puffs, fur, blades as grassGeo, bladeMat, TRI, Grade } from './gfx.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const $ = i => document.getElementById(i), { sin, cos, PI, min, max, abs, hypot, atan2, random, floor, exp } = Math;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), lerp = (a, b, t) => a + (b - a) * t, damp = (k, dt) => 1 - exp(-k * dt);
const wrap = a => { a = (a + PI) % (2 * PI); return a < 0 ? a + PI : a - PI; };
const touch = matchMedia('(pointer:coarse)').matches, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const NAMES = ['Çayır Adaları', 'Kristal Adaları', 'Fırtına Adaları'];
const worldAt = z => z > -86.5 ? 0 : z > -186 ? 1 : 2;

// ---------------------------------------------------------------- Çizim
let ren;
try { ren = new T.WebGLRenderer({ canvas: $('c'), antialias: false, powerPreference: 'high-performance' }); }
catch (e) { $('msg').textContent = 'Bu tarayıcıda 3B grafik (WebGL) kapalı. Başka bir tarayıcıda dene.'; $('bar').hidden = true; throw e; }
ren.toneMapping = T.ACESFilmicToneMapping; ren.toneMappingExposure = .92;
ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFSoftShadowMap;
const scene = new T.Scene(), cam = new T.PerspectiveCamera(52, 1, .1, 900);
scene.fog = new T.Fog('#bfe3ff', 60, 420);
const sun = new T.DirectionalLight('#fff', 3), hemi = new T.HemisphereLight('#bfe0ff', '#8a9a70', 1.2), glowL = new T.PointLight('#ffb64d', 0, 9, 1.6);
sun.castShadow = true; sun.shadow.mapSize.set(touch ? 1024 : 2048, touch ? 1024 : 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .035;
Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 120 });
scene.add(sun, sun.target, hemi, glowL);
const comp = new EffectComposer(ren, new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType }));
const bloom = new UnrealBloomPass(new T.Vector2(4, 4), .3, .7, 1.25);
const ao = new N8AOPass(scene, cam, 4, 4), grade = new ShaderPass(Grade); ao.beautyRenderTarget.samples = touch ? 2 : 4; ao.configuration.gammaCorrection = false; ao.configuration.halfRes = true; ao.configuration.transparencyAware = false;
Object.assign(ao.configuration, { aoRadius: 1.1, distanceFalloff: 1, intensity: 2.6 }); ao.setQualityMode(touch ? 'Performance' : 'Medium');
comp.addPass(ao); comp.addPass(bloom); comp.addPass(grade); comp.addPass(new OutputPass());
let px = min(devicePixelRatio || 1, touch ? 1.5 : 2);
function size() {
  const w = innerWidth, h = innerHeight; cam.aspect = w / h; cam.fov = w < h ? 66 : 52; cam.updateProjectionMatrix();
  ren.setPixelRatio(px); ren.setSize(w, h, false); comp.setPixelRatio(px); comp.setSize(w, h); bloom.resolution.set(w / 2, h / 2); grade.uniforms.asp.value = w / h;
}
addEventListener('resize', size); size();

// ---------------------------------------------------------------- Ortak gölgelendirici eklentisi
const U = { uT: { value: 0 }, uL: { value: [0, 1, 2].map(() => new T.Vector4(0, 0, 0, -20)) }, uH: { value: new T.Vector3() }, uWet: { value: 0 }, uCov: { value: 0 }, uWind: { value: 1 }, uSunC: { value: new T.Color() }, uRim: { value: new T.Color() }, uSD: { value: new T.Vector3(0, 1, 0) }, uV: { value: new T.Vector3() } };
const NOISE = `float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+1.),f.x),f.y);}`;
const REV = `uniform vec4 uL[3];uniform vec3 uH;uniform float uT;
float reveal(vec3 p){vec4 l=p.z>-86.5?uL[0]:p.z>-186.?uL[1]:uL[2];float d=distance(p.xz,l.xz);
return max(1.-smoothstep(l.w-7.,l.w,d),(1.-smoothstep(2.5,6.,distance(p,uH)))*.8);}`;
// ---- fotoğraf dokuları
const TX = {}, TL = new T.TextureLoader(), TF = { tG: 'grass_c', tGn: 'grass_n', tD: 'path_c', tDn: 'path_n', tR: 'rock_c', tRn: 'rock_n', tP: 'wall_c', tPn: 'wall_n', bark: 'bark_c', barkN: 'bark_n', ash: 'ash', oak: 'oak', aspen: 'aspen' };
const PL = ['fern', 'celandine', 'gazania', 'periwinkle'], PBR = ['cws', 'jsw', 'thatch', 'planks', 'tiles', 'wall', 'mossa', 'mossb', 'stump', 'barrel', 'crate', 'brass', ...PL]; // malzeme adı b_/x_/p_ + doku
const PT = {}; const texReady = Promise.all(Object.entries(TF).map(async ([k, f]) => { const t = await TL.loadAsync(`tex/${f}.${['ash', 'oak', 'aspen'].includes(k) ? 'webp' : 'jpg'}`); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = touch ? 2 : 8; if (!/n$|N$/.test(k)) t.colorSpace = T.SRGBColorSpace; if (/^(ash|oak|aspen)/.test(k)) t.flipY = false; TX[k] = { value: t }; }).concat(PBR.flatMap(k => ['c', 'n'].map(async e => { const t = await TL.loadAsync(`tex/${k}_${e}.${e === 'c' && PL.includes(k) && k !== 'periwinkle' ? 'webp' : 'jpg'}`); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = touch ? 2 : 8; t.flipY = false; if (e === 'c') t.colorSpace = T.SRGBColorSpace; PT[k + e] = t; }))));
const GP = [['#4a6320', '#8ea343', '#c9b975'], ['#33604a', '#7cb093', '#c9d3a8'], ['#55522a', '#a0964f', '#d6bb70']]; // çim: dip, uç, kuru
function patch(m, { live = false, sway = 0, grow = false, detail = false, terrain = false, w = 0, leaf = false, wet = false, plant = false } = {}) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, detail || terrain ? TX : {}, { gT: { value: new T.Color(['#a3b06a', '#8cbfa2', '#bfae78'][w]) }, rT: { value: new T.Color(['#ffffff', '#cbbcf0', '#aeb0c4'][w]) } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vW,vG;varying vec3 vLP;uniform float uWind;${REV}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      vec3 ip=(modelMatrix*instanceMatrix*vec4(0,0,0,1)).xyz;
      ${grow ? 'transformed*=mix(.8,1.,smoothstep(0.,.6,reveal(ip)));' : ''}
      ${sway ? `float wv=sin(uT*1.9+ip.x*.55+ip.z*.4)+.5*sin(uT*4.3+ip.x*1.7);float hh=max(0.,transformed.y);transformed.x+=wv*uWind*hh*${sway.toFixed(3)};transformed.z+=wv*uWind*hh*${(sway * .6).toFixed(3)};
      vec3 aw=ip-uH;float ad=length(aw.xz);transformed.xz+=${grow ? 'normalize(aw.xz+.001)*smoothstep(1.1,.2,ad)*step(abs(aw.y),1.)*hh*.8' : 'vec2(0)'};` : ''}
      #endif`)
      .replace('#include <project_vertex>', `#include <project_vertex>
      vec4 wq=vec4(transformed,1.);
      #ifdef USE_INSTANCING
      wq=instanceMatrix*wq;
      #endif
      vW=(modelMatrix*wq).xyz;vLP=position;
      #ifdef USE_INSTANCING
      vG=mat3(modelMatrix)*mat3(instanceMatrix)*objectNormal;
      #else
      vG=mat3(modelMatrix)*objectNormal;
      #endif`);
    if (leaf) s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal=normalize(position*vec3(1.,.8,1.)-vec3(0.,1.5,0.)+normal*.25);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW,vG,vLP;uniform float uWet,uCov;uniform vec3 uRim,uSunC,uSD,gT,rT;${REV}${NOISE}${detail || terrain ? TRI : ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      ${detail || terrain || wet ? 'roughnessFactor=mix(roughnessFactor,.3,uWet*.75);diffuseColor.rgb*=1.-.3*uWet;' : ''}`)
      .replace('#include <color_fragment>', terrain ? `vec3 gn=normalize(vG),tp=tw(gn);float mac=vn(vW.xz*.21)*.6+vn(vW.xz*.7)*.4;
      vec3 G=tri(tG,vW*.42,tp)*gT*1.55*(.72+.6*mac);vec3 D=tri(tD,vW*.36,tp)*mix(vec3(1.),rT,.5)*1.25;vec3 K=mix(tri(tR,vW*.17,tp),tri(tR,vW*.43+.3,tp),.38)*rT*(.72+.6*vn(vec2(vW.y*.9+vW.x*.12,vW.z*.12)));
      float moss=smoothstep(.45,.85,gn.y+.35*(mac-.5))*.75;K=mix(K,G*.8,moss);float lG=dot(G,vec3(.33)),lD=dot(D,vec3(.33));float wp=smoothstep(.35,.65,vColor.r+(lD-.22)*.9+.2*(mac-.5)),wk=smoothstep(.35,.65,vColor.g+(mac-.5)*.3);
      diffuseColor.rgb=mix(mix(G,D,wp),K,wk)*vColor.b;` : detail ? `#include <color_fragment>
      vec3 gn=normalize(vG),tp=tw(gn);vec3 pt=tri(tP,vW*.55,tp);float pl=dot(pt,vec3(.33));diffuseColor.rgb*=clamp(.45+pl*1.05,.35,1.3);` : '#include <color_fragment>')
      .replace('#include <normal_fragment_maps>', terrain ? `vec3 wn=mix(mix(trn(tGn,vW*.42,tp,gn,.7),trn(tDn,vW*.36,tp,gn,1.),wp),trn(tRn,vW*.17,tp,gn,1.25)*.62+trn(tRn,vW*.43+.3,tp,gn,1.)*.38,wk);normal=normalize((viewMatrix*vec4(wn,0.)).xyz);` : detail ? 'normal=normalize((viewMatrix*vec4(trn(tPn,vW*.55,tp,gn,.75),0.)).xyz);' : '#include <normal_fragment_maps>')
      .replace('#include <opaque_fragment>', `float fr=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),3.);
      float cs=1.-uCov*.5*smoothstep(.42,.72,vn(vW.xz*.045+uT*.05)*.7+vn(vW.xz*.11+uT*.07)*.3);
      outgoingLight=outgoingLight*cs+fr*uRim*diffuseColor.rgb*${terrain ? '.4' : '1.1'};
      ${terrain ? 'outgoingLight+=diffuseColor.rgb*(uSunC*.2+uRim*.25)*clamp(.75-gn.y,0.,1.5);' : ''}
      ${plant ? 'outgoingLight+=diffuseColor.rgb*uSunC*(.12+.7*pow(max(0.,dot(normalize(vW-cameraPosition),uSD)),3.));' : ''}
      ${leaf ? 'vec3 vd=normalize(vW-cameraPosition);outgoingLight+=diffuseColor.rgb*vec3(1.05,1.1,.5)*uSunC*(.14+1.3*pow(max(0.,dot(vd,uSD)),3.));' : ''}
      float bs=smoothstep(.55,.12,length(vW.xz-uH.xz))*step(vW.y,uH.y-.25)*smoothstep(10.,.5,uH.y-vW.y);outgoingLight*=1.-.45*bs*smoothstep(.55,.9,uH.y-vW.y);
      ${live ? '' : `float rv=reveal(vW);float lm=dot(outgoingLight,vec3(.3,.59,.11));
      outgoingLight=mix(mix(vec3(lm),outgoingLight,.72)*vec3(.86,.93,1.04),outgoingLight,rv);
      vec4 ll=vW.z>-86.5?uL[0]:vW.z>-186.?uL[1]:uL[2];float wd=distance(vW.xz,ll.xz);
      outgoingLight+=vec3(1.6,.85,.25)*smoothstep(3.5,0.,abs(wd-ll.w+3.))*step(1.,ll.w)*step(ll.w,99.);`}
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => [live, sway, grow, detail, terrain, w, leaf, wet, plant].join(); return m;
}
const mk = (n, o) => {
  if (n === 'terrain') return patch(new T.MeshStandardMaterial({ vertexColors: true, roughness: .93 }), { terrain: true, ...o });
  if (n[1] === '_') { const k = n.slice(2), b = n[0] === 'b', pl = n[0] === 'p'; const m = new T.MeshStandardMaterial({ map: PT[k + 'c'], normalMap: PT[k + 'n'], vertexColors: b, roughness: k === 'brass' ? .42 : k === 'tiles' ? .7 : pl ? .6 : .88, metalness: k === 'brass' ? .85 : 0, side: pl ? T.DoubleSide : T.FrontSide, alphaTest: pl && k !== 'periwinkle' ? .4 : 0 });
    m.normalScale.setScalar(b ? 1.5 : 1.1); if (/moss|stump/.test(k)) m.color.setScalar(1.7); else if (k === 'thatch') m.color.setScalar(2.1); else if (b) m.color.setScalar(k === 'planks' ? 2.1 : k === 'jsw' ? 1.75 : k === 'cws' ? 1.35 : 1.2); return patch(m, { ...o, wet: !pl, plant: pl }); }
  if (n === 'cap') return patch(new T.MeshStandardMaterial({ vertexColors: true, roughness: .3 }), { ...o, wet: true });
  if (n === 'bark') return patch(new T.MeshStandardMaterial({ map: TX.bark.value, normalMap: TX.barkN.value, roughness: .9 }), o);
  if (n === 'leaves') { const { kind, ...q } = o; return patch(new T.MeshStandardMaterial({ map: TX[kind].value, alphaTest: .42, side: T.DoubleSide, roughness: .55 }), { leaf: true, ...q }); }
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: { matte: .88, soft: .92, cloud: 1, leaf: .75, gloss: .12, crystal: .14, glow: .6 }[n], metalness: 0 });
  if (n === 'glow') { o = { ...o, live: true }; m.color.setScalar(.35); m.emissive.set('#fff'); m.emissiveIntensity = 1.35; const p = patch(m, o).onBeforeCompile; m.onBeforeCompile = s => { p(s); s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance*=vColor.rgb;'); }; return m; }
  if (n === 'matte' || n === 'soft') m.color.setScalar(o.live ? .86 : .66);
  if (n === 'crystal') { m.side = T.DoubleSide; m.roughness = .07; m.envMapIntensity = 1.5; m.color.setScalar(.8); const p = patch(m, o).onBeforeCompile; m.onBeforeCompile = s => { p(s); s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `vec3 cv=normalize(vW-cameraPosition);float ve=0.,cl=0.;for(int i=0;i<5;i++){vec3 q=vLP+cv*(.05+.07*float(i));float a=vn(q.xy*vec2(5.,2.2)+q.z*4.),b=vn(q.zy*vec2(9.,3.)+q.x*7.);ve+=pow(1.-abs(a*2.-1.),14.)*(1.-.15*float(i));cl+=b*.2;}
      outgoingLight*=.45+.9*cl;outgoingLight+=diffuseColor.rgb*(uSunC*.5+.12)*(ve*.9+pow(cl,3.)*1.6+.5*smoothstep(0.,1.6,vLP.y));\n#include <opaque_fragment>`); }; const k = m.customProgramCacheKey(); m.customProgramCacheKey = () => k + 'crystal'; return m; }
  if (n === 'cloud' || n === 'leaf' || o.up) { const cl = n === 'cloud'; m.side = cl ? T.FrontSide : T.DoubleSide; m.emissive.set('#fff'); m.emissiveIntensity = cl ? .2 : .1; const p = patch(m, o).onBeforeCompile; m.onBeforeCompile = s => { p(s);
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance*=diffuseColor.rgb*(uSunC+.25);').replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>\n${o.up ? 'normal=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);' : cl ? 'normal=normalize(normal+.5*(vec3(vn(vW.xy*.5),vn(vW.yz*.5),vn(vW.zx*.5))-.5));' : 'normal=normalize(vNormal);'}`); }; const k = m.customProgramCacheKey(); m.customProgramCacheKey = () => k + n + !!o.up; return m; }
  return patch(m, { detail: n === 'matte' || (n === 'soft' && !o.live), ...o });
};
const KIT = {}, mats = (n, o = {}) => KIT[n + JSON.stringify(o)] ??= mk(n, o);

// ---------------------------------------------------------------- Gökyüzü ve hava
const PW = self.PANO || (touch ? 1024 : 2048), sky = new Sky(ren, scene, U, PW);
const W = [ // gök üst, orta, ufuk, güneş rengi, bulut rengi, bulutluluk, güneş gücü, ortam gücü, güneş yüksekliği, yağmur, yıldız, rüzgâr
  ['Güneşli', '#0d3f8f', '#3f86cf', '#b9d8ee', '#ffe9c8', '#ffffff', .27, 4.3, 1.0, .82, 0, 0, .8],
  ['Bulutlu', '#2c5a94', '#7ba6cb', '#c9d9e4', '#fff1dc', '#f1f5fb', .72, 2.5, 1.2, .8, 0, 0, 1.3],
  ['Yağmurlu', '#36475a', '#64788a', '#93a3af', '#c3d0dc', '#8c99a6', .98, 1.2, 1.9, .8, 1, 0, 2.2],
  ['Gün batımı', '#22407f', '#c98a7c', '#ffb765', '#ff9147', '#d9a59a', .5, 3.9, 1.5, .24, 0, .05, .8],
  ['Yıldızlı gece', '#030817', '#0c1c40', '#2a3c69', '#9db8f0', '#44547e', .34, 1.5, 1.7, .62, 0, 1, .7]
].map(w => ({ n: w[0], a: new T.Color(w[1]), b: new T.Color(w[2]), c: new T.Color(w[3]), sc: new T.Color(w[4]), cc: new T.Color(w[5]), cov: w[6], sun: w[7], amb: w[8], el: w[9], rain: w[10], st: w[11], wind: w[12] }));
const now = { ...W[0], a: W[0].a.clone(), b: W[0].b.clone(), c: W[0].c.clone(), sc: W[0].sc.clone(), cc: W[0].cc.clone(), bow: 0 };
let wi = 0, wT = 55, bolt = 0, rainbow = 0; const sunDir = new T.Vector3(), tint = new T.Color('#b06bff');
function setWeather(i, hold = 60, snap) { if (snap) setTimeout(() => { weather(.001); sky.full(); }); if (snap) for (const k in W[i]) if (k !== 'n') W[i][k].isColor ? now[k].copy(W[i][k]) : now[k] = W[i][k]; if (wi === 2 && i < 2) rainbow = 45; wi = i; wT = hold; $('wx').textContent = W[i].n; }
function weather(dt) {
  if (G.mode === 'play' && (wT -= dt) < 0) setWeather(wi === 2 ? 0 : (wi + 1) % 5);
  const w = W[wi], k = damp(.55, dt); for (const q of ['a', 'b', 'c', 'sc', 'cc']) now[q].lerp(w[q], k); for (const q of ['cov', 'sun', 'amb', 'el', 'rain', 'st', 'wind']) now[q] = lerp(now[q], w[q], k);
  rainbow -= dt; now.bow = lerp(now.bow, rainbow > 0 && now.rain < .5 ? 1 : 0, k);
  sunDir.set(.62 * cos(now.el * .6), sin(now.el), -.66 * cos(now.el * .6)).normalize();
  const u = sky.u, cr = clamp((-cam.position.z - 80) / 25) * clamp((cam.position.z + 200) / 25) * .1;
  u.a.value.copy(now.a).lerp(tint, cr); u.b.value.copy(now.b).lerp(tint, cr * .6); u.c.value.copy(now.c); u.sc.value.copy(now.sc); u.cc.value.copy(now.cc); u.cov.value = now.cov; u.dk.value = now.rain; u.st.value = now.st; u.sd.value.copy(sunDir); u.bow.value = now.bow;
  if (now.rain > .7 && !calm && random() < dt * .09) { bolt = 1; sfx.thunder(); } bolt *= exp(-dt * 7);
  if (bolt > .02) { u.b.value.lerp(new T.Color('#fff'), bolt * .6); u.cc.value.lerp(new T.Color('#fff'), bolt * .7); }
  sun.color.copy(now.sc).lerp(new T.Color('#fff'), .25); sun.intensity = now.sun + bolt * 2; hemi.intensity = now.amb * .3; scene.environmentIntensity = 1.05 * now.amb; hemi.color.copy(now.b).lerp(new T.Color('#fff'), .45); hemi.groundColor.copy(now.c).lerp(new T.Color('#7d8a5a'), .45);
  scene.fog.color.copy(u.c.value).lerp(u.b.value, .45); scene.fog.near = lerp(75, 15, now.rain); scene.fog.far = lerp(620, 210, now.rain); U.uCov.value = clamp(now.cov * 1.1) * (1 - now.rain * .6) * (1 - now.st * .7); U.uWind.value = now.wind; U.uWet.value = lerp(U.uWet.value, now.rain, damp(.25, dt));
  U.uSD.value.copy(sunDir); U.uSunC.value.copy(now.sc).multiplyScalar(now.sun / 4.3); u.bolt.value = bolt; u.sc.value.multiplyScalar(lerp(1, .16, now.st)); U.uRim.value.copy(now.sc).multiplyScalar(.16 * (now.sun / 3 + .3)); glowL.intensity = lerp(1, 5, max(now.st, now.rain * .5)); sky.mesh.position.copy(cam.position);
}
// Yağmur: kamerayla gezen çizgiler
const RN = touch ? 500 : 1100, rainG = new T.BufferGeometry(), rp = new Float32Array(RN * 6), re = new Float32Array(RN * 2);
for (let i = 0; i < RN; i++) { const x = random() * 36, y = random() * 24, z = random() * 36; rp.set([x, y, z, x, y, z], i * 6); re[i * 2 + 1] = 1; }
rainG.setAttribute('position', new T.BufferAttribute(rp, 3)); rainG.setAttribute('e', new T.BufferAttribute(re, 1));
const rain = new T.LineSegments(rainG, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: U.uT, o: { value: new T.Vector3() }, k: { value: 0 } },
  vertexShader: 'attribute float e;uniform float uT;uniform vec3 o;varying float v;void main(){vec3 p=position;p.y-=uT*26.;p.x-=uT*3.;p=mod(p-o,vec3(36.,24.,36.))+o-vec3(18.,9.,18.);p+=e*vec3(.05,.62,0.);v=e;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
  fragmentShader: 'uniform float k;varying float v;void main(){gl_FragColor=vec4(.85,.93,1.,k*.42*(1.-v));}' })); rain.frustumCulled = false; scene.add(rain);

// ---------------------------------------------------------------- Parçacıklar
const PN = 700, pp = new Float32Array(PN * 3), pc = new Float32Array(PN * 4), ps = new Float32Array(PN), P = Array.from({ length: PN }, () => ({ t: 0 })); let pi = 0;
const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(pp, 3)); pg.setAttribute('col', new T.BufferAttribute(pc, 4)); pg.setAttribute('sz', new T.BufferAttribute(ps, 1));
const pts = new T.Points(pg, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { h: { value: 1 } },
  vertexShader: 'attribute vec4 col;attribute float sz;varying vec4 c;uniform float h;void main(){c=col;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=sz*h/-m.z;}',
  fragmentShader: 'varying vec4 c;void main(){float d=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,.35,d);if(a<.01)discard;float s=clamp(c.a,0.,1.);gl_FragColor=vec4(c.rgb*a*(c.a>1.?c.a-1.:s),c.a>1.?0.:a*s);}' })); pts.frustumCulled = false; scene.add(pts);
const tc = new T.Color();
function burst(x, y, z, n, col, { sp = 3, up = 2, s = .3, life = .7, g = 6, glow = 0, r = .1 } = {}) {
  tc.set(col); for (let i = 0; i < n; i++) { const a = random() * 6.283, v = sp * (.4 + random() * .6), q = P[pi++ % PN]; Object.assign(q, { x: x + cos(a) * r, y: y + random() * r, z: z + sin(a) * r, vx: cos(a) * v, vy: up * (.3 + random()), vz: sin(a) * v, t: life * (.6 + random() * .5), s: s * (.6 + random() * .7), g, glow, r: tc.r, G: tc.g, b: tc.b }); q.l = q.t; }
}
function particles(dt) {
  for (let i = 0; i < PN; i++) { const q = P[i]; if (q.t <= 0) { ps[i] = 0; continue; } q.t -= dt; const k = max(0, q.t / q.l); q.vy -= q.g * dt; const dr = exp(-2 * dt); q.vx *= dr; q.vz *= dr; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
    pp.set([q.x, q.y, q.z], i * 3); pc.set([q.r, q.G, q.b, q.glow ? 1 + k * 1.6 : k * .85], i * 4); ps[i] = q.s * (q.glow ? k : 1.5 - k * .5); }
  pg.attributes.position.needsUpdate = pg.attributes.col.needsUpdate = pg.attributes.sz.needsUpdate = true; pts.material.uniforms.h.value = ren.domElement.height / (2 * Math.tan(cam.fov * PI / 360)) * 1.4;
}

// ---------------------------------------------------------------- Ses (tamamı kodla üretilir)
let AC, out, muted = false, nT = 0, nI = 0, rainN;
const sfx = {
  on() { if (AC) { AC.resume(); return; } try { AC = new (self.AudioContext || self.webkitAudioContext)(); } catch { return; }
    const cp = AC.createDynamicsCompressor(); out = AC.createGain(); out.gain.value = muted ? 0 : .5; out.connect(cp).connect(AC.destination);
    const d = AC.createDelay(1), f = AC.createGain(); d.delayTime.value = .29; f.gain.value = .34; sfx.wet = AC.createGain(); sfx.wet.gain.value = .5; sfx.wet.connect(d); d.connect(f).connect(d); d.connect(out);
    const b = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate), c = b.getChannelData(0); for (let i = 0; i < c.length; i++) c[i] = random() * 2 - 1; sfx.nb = b;
    const n = AC.createBufferSource(), lp = AC.createBiquadFilter(); n.buffer = b; n.loop = true; lp.type = 'bandpass'; lp.frequency.value = 2600; lp.Q.value = .3; rainN = AC.createGain(); rainN.gain.value = 0; n.connect(lp).connect(rainN).connect(out); n.start(); },
  tone(f, t = .2, v = .2, type = 'sine', to = f, at = 0, wet = false) { if (!AC) return; const s = AC.currentTime + at, o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f, s); o.frequency.exponentialRampToValueAtTime(to, s + t); g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(v, s + .008); g.gain.exponentialRampToValueAtTime(.0008, s + t); o.connect(g); g.connect(out); if (wet) g.connect(sfx.wet); o.start(s); o.stop(s + t + .02); },
  noise(t, v, f, to = f) { if (!AC) return; const s = AC.currentTime, n = AC.createBufferSource(), q = AC.createBiquadFilter(), g = AC.createGain(); n.buffer = sfx.nb; q.type = 'lowpass'; q.frequency.setValueAtTime(f, s); q.frequency.exponentialRampToValueAtTime(to, s + t); g.gain.setValueAtTime(v, s); g.gain.exponentialRampToValueAtTime(.001, s + t); n.connect(q).connect(g).connect(out); n.start(s, random()); n.stop(s + t); },
  jump() { sfx.tone(330, .17, .16, 'triangle', 640); }, land() { sfx.noise(.12, .16, 500, 120); }, step() { sfx.noise(.05, .045, 900, 300); },
  boing(c) { sfx.tone(210 + c * 60, .34, .26, 'triangle', 620 + c * 130); }, spark(c) { const f = 659 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19][min(c, 8)] / 12); sfx.tone(f, .32, .13, 'sine', f, 0, true); sfx.tone(f * 2, .2, .05, 'triangle', f * 2, .03); },
  baby() { [0, 4, 7, 12].forEach((n, i) => sfx.tone(784 * 2 ** (n / 12), .25, .13, 'triangle', 830 * 2 ** (n / 12), i * .085, true)); }, pop() { sfx.noise(.18, .3, 1800, 200); sfx.tone(420, .2, .2, 'square', 90); },
  hurt() { sfx.tone(330, .3, .2, 'sawtooth', 110); }, fall() { sfx.tone(700, .6, .12, 'sine', 180); }, thunder() { setTimeout(() => sfx.noise(2, .55, 300, 45), 500); },
  light() { [0, 4, 7, 11, 14, 19, 24].forEach((n, i) => sfx.tone(262 * 2 ** (n / 12), 2.6, .14, i % 2 ? 'triangle' : 'sine', 262 * 2 ** (n / 12), 1.2 + i * .1, true)); }
};
const CH = [[0, 4, 7, 11], [9, 12, 16, 19], [5, 9, 12, 16], [7, 11, 14, 17]], MEL = [12, 16, 19, 23, 19, 16, 14, 19, 12, 24, 23, 19, 16, 14, 16, 19];
function music() {
  if (!AC || AC.state !== 'running') return; rainN.gain.value = now.rain * .11; if (nT < AC.currentTime) nT = AC.currentTime + .05;
  while (nT < AC.currentTime + .15) { const at = nT - AC.currentTime, w = G.w, c = CH[floor(nI / 16) % 4], root = 196 * 2 ** ([0, -3, 2][w] / 12), s = nI % 16, lit = G.lit[w];
    if (s % 16 === 0) for (const n of c) sfx.tone(root * 2 ** (n / 12), 3.4, .035, 'triangle', root * 2 ** (n / 12), at);
    if (s % 8 === 0) sfx.tone(root / 2 * 2 ** ((c[0] % 12) / 12), .9, .11, 'sine', root / 2 * 2 ** ((c[0] % 12) / 12), at);
    if (s % (lit ? 2 : 4) === 0) { const f = root * 2 * 2 ** (c[(nI * 3 >> 1) % 4] / 12); sfx.tone(f, .4, .035, 'sine', f, at, true); }
    if (lit && s % 4 === (floor(nI / 32) % 2 ? 2 : 0) && nI % 64 < 48) { const f = root * 2 ** (MEL[floor(nI / 4) % 16] / 12) * 2; sfx.tone(f, .5, .04, 'triangle', f, at, true); }
    if (G.mode === 'play' && s % 4 === 2 && lit) sfx.noise(.04, .025, 6000, 4000);
    nI++; nT += .16; }
}

// ---------------------------------------------------------------- Yükleme
const KEY = 'bulut-feneri-1', load0 = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
let furs = [], LV, lib = {}, hero = {}, solids = [], sparks = [], babies = [], foes = [], lamps = [], blades = [], balloons = [], colliders = [], sparkMesh, puffs;
const G = { mode: 'load', w: 0, lit: [false, false, false], n: [0, 0, 0], time: 0, combo: 0, comboT: 0 };
self.BF = { G, frame: t => frame(t), step: dt => step(dt), get p() { return p; }, get solids() { return solids; }, input: null, setWeather, ren, ao, sk: sky, get C() { return C; }, light: w => light(w), sky: now, cam };
async function boot() {
  LV = await fetch('level.json').then(r => r.json());
  const get = async (u, total) => { const r = await fetch(u); if (!r.ok) throw Error(u + ' ' + r.status); const rd = r.body.getReader(), ch = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; ch.push(value); n += value.length; $('bar').firstElementChild.style.width = min(100, n / total * 100) + '%'; } return new Blob(ch); };
  let glb; // models.glb sunulmayan yerlerde aynı dosyanın metin hali (models.json) kullanılır
  try { glb = await (await get('models.glb', 11.9e6)).arrayBuffer(); if (new DataView(glb).getUint32(0, true) !== 0x46546C67) throw 0; }
  catch { const s = atob(JSON.parse(await (await get('models.json', 15.9e6)).text()).glb); glb = Uint8Array.from(s, c => c.charCodeAt(0)).buffer; }
  const g = await new GLTFLoader().parseAsync(glb, ''); g.scene.traverse(m => { if (m.isMesh) m.material.name = m.material.name.split('.')[0]; }); for (const o of [...g.scene.children]) lib[o.name] = o;
  await texReady; build(); weather(.001); sky.full(); reset(load0()); $('bar').hidden = true; $('btns').hidden = false; $('again').hidden = !load0(); if (load0()) $('go').textContent = 'Devam et'; $('go').focus();
  G.mode = 'menu'; ren.setAnimationLoop(frame);
}
const each = (o, f) => o.traverse(m => m.isMesh && f(m));
function inst(name, o = {}) { const c = lib[name].clone(); each(c, m => { m.material = mats(m.material.name, o); m.castShadow = o.shadow !== false; m.receiveShadow = true; }); return c; }
const M4 = new T.Matrix4(), Q = new T.Quaternion(), V = new T.Vector3(), S3 = new T.Vector3(), Y = new T.Vector3(0, 1, 0);
function swarm(name, list, o = {}, shadow = true, colf, out2) {
  if (!list.length) return; lib[name].updateMatrixWorld(true);
  each(lib[name], m => { const im = new T.InstancedMesh(m.geometry, mats(m.userData.mn ??= m.material.name, o), list.length);
    list.forEach((q, i) => { im.setMatrixAt(i, M4.compose(V.set(q.x, q.y, q.z), Q.setFromAxisAngle(Y, q.a), S3.setScalar(q.s))); if (colf) im.setColorAt(i, colf(q)); }); im.castShadow = shadow; im.receiveShadow = true; im.computeBoundingSphere(); scene.add(im); out2?.push(im); });
}
const rad = (s, a) => s.ph ? s.r * (1 + .06 * sin(2 * a + s.ph[0]) + .045 * sin(3 * a + s.ph[1]) + .025 * sin(5 * a + s.ph[2])) : s.r;
const ca = new T.Color();
function build() {
  const bm = GP.map(q => bladeMat(U, REV, q));
  const clouds = [], cz = { puff: 1, bounce: 1, fade: 1, move: 1, bridge: 1 };
  for (const s of LV.solids) { const e = { ...s, bx: s.x, by: s.y, bz: s.z, dip: 0, dv: 0, per: s.t || 5, t: 0, on: s.kind !== 'bridge', k: 1, vx: 0, vz: 0 }; e.o = cz[s.kind] ? s.kind === 'bounce' ? inst('ring', { shadow: false }) : new T.Group() : inst('land_' + s.id, { w: s.w }); e.o.position.set(s.x, s.y, s.z); if (cz[s.kind]) { e.sc = s.r / 2.35; clouds.push(e); e.o.rotation.y = s.id; } scene.add(e.o); solids.push(e); }
  puffs = new Puffs(scene, clouds, U, sky, touch);
  // süsler
  const by = {}; let f = 0; for (const q of LV.props) { const t = q.t === 'flower' ? 'flower' + (f++ % 3) : q.t; (by[t + '|' + q.w] ??= []).push(q); if (q.col) colliders.push({ x: q.x, y: q.y, z: q.z, r: q.col * q.s, h: { rock: .8, mushroom: 1.35, stump: .55, barrel: .87, crate: .4, pillar: 1.7, house: 2.6, windmill: 3.4 }[q.t] * q.s || 1.6 * q.s, t: q.t }); if (q.t === 'arch') for (const k of [-1, 1]) colliders.push({ x: q.x + cos(q.a) * 2.1 * k, y: q.y, z: q.z - sin(q.a) * 2.1 * k, r: .6, h: 2.5, t: 'arch' }); }
  const TREE = { tree: [['ash', 'ash', ['#ffffff', '#dfe8b0']], ['oak', 'oak', ['#ffffff', '#e9e2a0']]], coral: [['aspen', 'aspen', ['#ffd9f2', '#e2c6ff']]], deadtree: [['bare', 'oak', ['#ffb06a', '#d9793f']]] };
  for (const k in by) { const t = k.split('|')[0], fl = t.startsWith('flower');
    if (TREE[t]) { TREE[t].forEach(([g, tex, c], i, A) => { const L = by[k].filter((_, j) => j % A.length === i), a = new T.Color(c[0]), b = new T.Color(c[1]); swarm(g + '_b', L, { sway: .004 }); swarm(g + '_l', L, { sway: .008, kind: tex }, true, () => ca.copy(a).lerp(b, random())); }); continue; }
    if (t === 'rock') { [1, 2, 3].forEach(i => swarm('rock' + i, by[k].filter((_, j) => j % 3 === i - 1))); continue; }
    if (t === 'rim') { [1, 2, 3].forEach(i => swarm('rim' + i, by[k].filter((_, j) => j % 3 === i - 1))); continue; }
    if (t === 'fern') { [1, 2].forEach(i => swarm('fern' + i, by[k].filter((_, j) => j % 2 === i - 1), { sway: .05, grow: true })); continue; }
    if (t === 'lamp') swarm('scanlamp', by[k].map(q => ({ ...q, x: q.x + cos(q.a) * .34, y: q.y + 1.02, z: q.z - sin(q.a) * .34 })));
    swarm(t, by[k], fl ? { sway: .25, grow: true } : t === 'tree' || t === 'coral' || t === 'deadtree' ? { sway: .018 } : {}, !fl); }
  for (const q of LV.props) if (q.t === 'windmill') { const b = inst('blades'); const g = new T.Group(); g.position.set(q.x, q.y, q.z); g.rotation.y = q.a; g.scale.setScalar(q.s); b.position.set(0, 3.1, 1.1); g.add(b); scene.add(g); blades.push(b); }
  // çim: yolların dışına binlerce tutam
  if (0) [['#5fb92f', '#a5dd42'], ['#38b5a6', '#8fe8cc'], ['#6f8c4b', '#b9b455']];
  for (const s of solids) if (s.ph) { const L = [], n = floor(s.r * s.r * (touch ? 110 : 420)); for (let i = 0; i < n; i++) { const a = random() * 6.283, ed = i > n * .8, e = ed ? .93 + random() * .072 : Math.sqrt(random()) * .97, d = e * rad(s, a), x = cos(a) * d, z = sin(a) * d; let k = 1; if (s.path) { let dd = hypot(x, z) - .7; for (const q of s.path) { const al = x * cos(q) + z * sin(q); if (al > 0) dd = min(dd, abs(-x * sin(q) + z * cos(q))); } if (dd < .62 + random() * .55) continue; k = clamp((dd - .5) / 1.6, .35, 1); }
      const wx = s.x + x, wz = s.z + z; if (s.kind === 'land' && solids.some(t => t.kind === 'tier' && hypot(wx - t.x, wz - t.z) < t.r)) continue; const cl = .5 + .5 * sin(wx * .9 + sin(wz * .7) * 2) * cos(wz * .8 + sin(wx * .5)); if (!ed && random() > .55 + cl * .6) continue; L.push({ x: wx, y: s.y, z: wz, a: random() * 6.28, h: (.17 + .4 * cl * k + random() * .15) * (s.w === 2 ? 1.2 : 1), r: random(), b: ed ? .7 + random() * .5 : .25 + random() * .55, d: .015 + max(0, e - .955) * 5.5 }); }
    for (let i = L.length - 1; i > 0; i--) { const j = floor(random() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; } // uzaktan seyreltilince her yer eşit azalsın
    const { g, n: N } = grassGeo(L, U), m = new T.Mesh(g, bm[s.w]); m.receiveShadow = true; m.userData.n = N; scene.add(m); s.grass = m; }
  // fenerler
  for (const l of LV.lanterns) { const o = inst('lantern'); o.position.set(l.x, l.y, l.z); scene.add(o); const c = inst('lampcore', { live: true, shadow: false }); c.position.set(l.x, l.y + 5.3, l.z); scene.add(c); each(c, m => { m.material = m.material.clone(); m.material.color.setScalar(.1); patchGlow(m.material); });
    const beam = new T.Mesh(new T.CylinderGeometry(1.3, .5, 70, 24, 1, true).translate(0, 35, 0), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { k: { value: 0 } }, vertexShader: 'varying float h;varying vec3 n,v;void main(){h=uv.y;n=normalMatrix*normal;vec4 m=modelViewMatrix*vec4(position,1.);v=-m.xyz;gl_Position=projectionMatrix*m;}', fragmentShader: 'uniform float k;varying float h;varying vec3 n,v;void main(){float f=abs(dot(normalize(n),normalize(v)));gl_FragColor=vec4(vec3(1.,.78,.36)*k*f*f*(1.-h)*(1.-h),1.);}' })); beam.position.copy(c.position); scene.add(beam);
    lamps.push({ ...l, c, beam }); colliders.push({ x: l.x, y: l.y, z: l.z, r: 1.5, h: 9, t: 'lantern' }); U.uL.value[l.w].set(l.x, l.y, l.z, -20); }
  // kıvılcımlar
  sparks = LV.sparks.map((s, i) => ({ ...s, i, on: true, f: 0 })); each(lib.spark, m => { sparkMesh = new T.InstancedMesh(m.geometry, new T.MeshStandardMaterial({ color: '#ffb21f', metalness: .95, roughness: .24, emissive: '#ff8a00', emissiveIntensity: .38 }), sparks.length); }); sparkMesh.frustumCulled = false; scene.add(sparkMesh);
  babies = LV.babies.map((b, i) => { const o = inst('baby', { live: true }); scene.add(o); return { ...b, i, o, got: false }; });
  foes = LV.foes.map((b, i) => { const o = inst('foe', { live: true }); scene.add(o); return { ...b, i, o, a: i * 2, cx: b.x, cz: b.z, dead: 0 }; });
  // uzak manzara: adacıklar, balonlar, bulut denizi
  const far = solids.filter(s => s.kind === 'land'); for (let i = 0; i < 16; i++) { const o = inst('land_' + far[i % far.length].id, { live: true, shadow: false, w: far[i % far.length].w }), a = i * 2.4, d = 75 + (i * 37) % 90; o.position.set(sin(a) * d + (sin(a) > 0 ? 35 : -35), -22 + (i * 17) % 50, -150 + cos(a) * d * 1.6); o.scale.setScalar(.8 + (i % 4) * .35); scene.add(o); }
  for (let i = 0; i < 5; i++) { const o = inst('balloon', { live: true, shadow: false }); o.scale.setScalar(1.3); scene.add(o); balloons.push({ o, x: [-34, 46, -30, 60, -52][i], y: [12, 20, 34, 40, 48][i], z: [-45, -75, -130, -180, -250][i], i }); }
  // kahraman
  const h = lib.hero; each(h, m => { m.material = mats(m.material.name, { live: true }); m.castShadow = true; m.receiveShadow = true; }); h.traverse(o => { hero[o.name.replace('h_', '')] = o; o.userData.p = o.position.clone(); }); hero.root = new T.Group(); hero.root.add(h); hero.h = h; scene.add(hero.root);
  const F = []; h.traverse(o => { if (o.isMesh && o.material === mats('soft', { live: true }) && !/scarf|foot/.test(o.name + o.parent.name)) F.push(o); }); furs = F.map(o => fur(o, U, { n: touch ? 12 : 26, len: /tail/.test(o.name + o.parent.name) ? .085 : /ear/.test(o.name + o.parent.name) ? .028 : .048 }));
}
function patchGlow(m) { m.emissiveIntensity = 0; m.onBeforeCompile = mats('glow', { live: true }).onBeforeCompile; m.customProgramCacheKey = () => 'lamp'; }

// ---------------------------------------------------------------- Oyuncu
const p = { x: 0, y: 0, z: 5, vx: 0, vy: 0, vz: 0, yaw: PI, g: null, coy: 0, buf: 0, glide: 0, air: 1, tap: false, sq: 0, sv: 0, ph: 0, safe: null, safeP: [0, 0, 5], hurt: 0, res: null, bounce: 0, held: false, gl: false, blink: 2, idle: 0 };
const C = { yaw: 0, pit: .34, d: 9.5, x: 0, y: 1, z: 0, drag: 0, sh: 0 };
function reset(s) {
  G.lit = s?.lit ?? [false, false, false]; G.time = s?.time ?? 0; const got = new Set(s?.sp ?? []), bb = new Set(s?.bb ?? []); G.dead = s?.dead ?? 0; G.n = [0, 0, 0]; if (s?.bonus) G.bonus = s.bonus; else G.bonus = [0, 0, 0];
  for (const q of sparks) { q.on = !got.has(q.i); q.f = 0; if (!q.on) G.n[q.w]++; } G.n = G.n.map((v, i) => v + G.bonus[i]); for (const b of babies) b.got = bb.has(b.i); for (const f of foes) f.dead = 0;
  lamps.forEach(l => U.uL.value[l.w].w = G.lit[l.w] ? 100 : -20); for (const b of solids) if (b.kind === 'bridge') { b.on = G.lit[b.w]; b.k = b.on ? 1 : 0; }
  const a = s?.at ?? [0, 0, 5]; Object.assign(p, { x: a[0], y: a[1], z: a[2], vx: 0, vy: 0, vz: 0, yaw: PI, g: null, safeP: a, res: null, sq: 0, sv: 0 }); G.w = worldAt(p.z); C.yaw = 0; C.x = p.x; C.y = p.y; C.z = p.z; trail.length = 0; hud();
}
const state = () => ({ lit: G.lit, time: G.time, sp: sparks.filter(s => !s.on).map(s => s.i), bb: babies.filter(b => b.got).map(b => b.i), at: p.safeP, bonus: G.bonus });
const save = () => { if (G.mode !== 'end') try { localStorage.setItem(KEY, JSON.stringify(state())); } catch { } };
const inp = { x: 0, z: 0, jump: false }, keys = {}; let stick = null;
function read() {
  let x = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0), z = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0), j = !!keys.Space || !!keys.tj;
  if (stick) { x += stick.x; z += stick.y; }
  try { for (const g of navigator.getGamepads?.() ?? []) if (g) { const dz = v => abs(v) < .16 ? 0 : v; x += dz(g.axes[0] || 0); z += dz(g.axes[1] || 0); j ||= g.buttons[0]?.pressed; const rx = dz(g.axes[2] || 0), ry = dz(g.axes[3] || 0); if (rx || ry) { C.yaw -= rx * .045; C.pit = clamp(C.pit + ry * .025, -.05, 1.15); C.drag = 1.5; } } } catch { }
  const l = hypot(x, z); if (l > 1) { x /= l; z /= l; }
  const c = cos(C.yaw), s = sin(C.yaw); inp.x = x * c + z * s; inp.z = -x * s + z * c; if (BF.input) Object.assign(inp, BF.input()); else inp.jump = j;
  if (p.tap || (inp.jump && !p.held)) p.buf = .22; p.tap = false; p.held = inp.jump; // tap: kareler arasında kalan kısa basışlar da sayılır
}
const inside = (s, x, z, k = 0) => { const dx = x - s.x, dz = z - s.z, d = hypot(dx, dz); return d < s.r * 1.14 + 1 && d < rad(s, atan2(dz, dx)) * s.k + k; };
function step(dt) { // sabit adımlı fizik
  read(); const w = G.w = worldAt(p.z), gr = w === 1 ? 13 : 26; G.time += dt; U.uT.value += 0;
  for (const s of solids) { // zeminlerin kendi hareketi
    if (s.kind === 'move') { const a = G.time * 6.283 / s.per, ox = s.x, oy = s.y, oz = s.z; s.x = s.bx + s.dx * sin(a); s.y = s.by + s.dy * sin(a); s.z = s.bz + s.dz * sin(a); if (p.g === s) { p.x += s.x - ox; p.y += s.y - oy; p.z += s.z - oz; } }
    if (s.kind === 'fade' && s.t > 0) { s.t += dt; if (s.t > 2.4 && s.on) { s.on = false; burst(s.x, s.y, s.z, 18, '#aeb4d6', { sp: 3, up: 1, s: 1.1, g: 0, r: 1.5 }); } if (s.t > 4.4) { s.on = true; s.t = 0; } }
    s.k = s.sc ? lerp(s.k, s.on ? 1 : 0, damp(s.on ? 7 : 14, dt)) : 1; s.dv += (-s.dip * 130 - s.dv * 9) * dt; s.dip += s.dv * dt;
  }
  if (p.res) { const r = p.res; r.t += dt / .95; const k = r.t * r.t * (3 - 2 * r.t); p.x = lerp(r.x, p.safeP[0], k); p.z = lerp(r.z, p.safeP[2], k); p.y = lerp(r.y, p.safeP[1] + .4, k) + sin(k * PI) * 3; if (random() < dt * 40) burst(p.x, p.y - .2, p.z, 1, '#fff', { sp: .6, up: .1, s: .9, g: 0 }); if (r.t >= 1) { p.res = null; p.vx = p.vz = 0; p.vy = 0; } return; }
  p.hurt = max(0, p.hurt - dt); p.coy -= dt; p.buf -= dt; p.bounce -= dt;
  const sp = 7.6, ac = (p.g ? 66 : 46) * dt, tx = p.hurt > .5 ? p.vx : inp.x * sp, tz = p.hurt > .5 ? p.vz : inp.z * sp; let dx = tx - p.vx, dz = tz - p.vz; const dl = hypot(dx, dz), m = dl > ac ? ac / dl : 1; p.vx += dx * m; p.vz += dz * m;
  let wind = 0; if (w === 2 && !G.lit[2] && !p.g) wind = max(0, sin(G.time * .8)) * 1.1; G.wind = wind;
  if (p.buf > 0 && (p.g || p.coy > 0)) { p.vy = w === 1 ? 11 : 12.4; p.air = 1; p.buf = p.coy = 0; p.g = null; p.jumping = true; p.sv = 7; sfx.jump(); burst(p.x, p.y + .1, p.z, 7, '#fff', { sp: 2, up: .7, s: .38, g: 0 }); }
  else if (p.buf > 0 && p.air > 0 && p.hurt < .5) { p.air = 0; p.vy = max(p.vy, w === 1 ? 9.5 : 11.4); p.buf = 0; p.jumping = false; p.bounce = 0; p.glide = 2.2; p.sv = 8; sfx.boing(2); burst(p.x, p.y, p.z, 16, '#ffe2a0', { sp: 3.2, up: -.4, s: .34, g: 0, glow: 1 }); } // havada ikinci zıplama
  if (p.jumping && !inp.jump && p.vy > 4 && p.bounce < 0) { p.vy *= .82; p.jumping = false; }
  const was = p.gl; p.gl = !p.g && inp.jump && p.vy < .5 && p.glide > 0 && p.buf < .02;
  if (p.gl) { p.glide -= dt; p.vy = lerp(p.vy, w === 1 ? -1 : -1.5, damp(12, dt)); if (random() < dt * 26) burst(p.x, p.y + .1, p.z, 1, '#ffc95a', { sp: .8, up: -.6, s: .2, g: 0, glow: 1, r: .4 }); if (!was) sfx.noise(.3, .06, 1200, 500); } else p.vy = max(-24, p.vy - gr * dt);
  const py = p.y; p.x += (p.vx + wind) * dt; p.z += p.vz * dt; p.y += p.vy * dt;
  // zemin ve yan duvarlar
  let gnd = null; for (const s of solids) { if (!s.on || s.k < .5) continue; const top = s.y, sticky = p.g === s ? .3 : .02;
    if (p.vy <= 0 && inside(s, p.x, p.z, s.ph ? .22 : .35) && py >= top - .4 && p.y <= top + sticky) { if (!gnd || top > gnd.y) gnd = s; }
    else if ((!p.g || (p.g !== s && top - p.y < .7)) && p.vy < 2.5 && p.y < top && p.y > top - 1.7 && inp.x * (s.x - p.x) + inp.z * (s.z - p.z) > 0 && inside(s, p.x, p.z, .95)) { p.vy = Math.sqrt(2 * gr * (top - p.y + .4)); p.jumping = false; p.sv = 5; } // kenara tutunup çık
    else if (s.ph && p.y < top - .3 && p.y + 1.3 > top - (s.kind === 'tier' ? 1.8 : 3.2) && inside(s, p.x, p.z, .35)) { const a = atan2(p.z - s.z, p.x - s.x), r = rad(s, a) + .36; p.x = s.x + cos(a) * r; p.z = s.z + sin(a) * r; } }
  for (const c of colliders) { const dx = p.x - c.x, dz = p.z - c.z, d = hypot(dx, dz), R = c.r + .3; if (d < R && p.y < c.y + c.h - .15 && p.y > c.y - 1.2) { p.x = c.x + dx / (d || 1) * R; p.z = c.z + dz / (d || 1) * R; } else if (d < c.r + .15 && p.vy < 0 && py >= c.y + c.h - .16 && p.y < c.y + c.h + .02) { p.y = c.y + c.h; if (c.t === 'mushroom') boing(13.5); else { p.vy = 0; p.coy = .2; p.air = 1; p.glide = 2.2; if (p.buf > 0) { p.g = null; } } } }
  if (gnd) { if (!p.g) { const v = -p.vy; if (gnd.kind === 'bounce') { p.y = gnd.y; gnd.dv = -7; p.combo = min((p.cg === gnd ? p.combo : 0) + 1, 4); p.cg = gnd; boing([0, 18.5, 19.5, 20.5, 21.5][p.combo]); gnd = null; } else { p.cg = null; gnd.dv = -min(5, v * .45); p.sv = -min(9, v * .7); if (v > 3) { sfx.land(); burst(p.x, gnd.y + .1, p.z, min(12, v | 0), gnd.ph ? '#fff4d6' : '#fff', { sp: 2.4, up: .6, s: .42, g: 0 }); } } }
    if (gnd) { p.y = gnd.y; p.vy = 0; p.coy = .2; p.air = 1; p.glide = 2.2; p.jumping = false; if (gnd.kind === 'fade' && !gnd.t) gnd.t = .001; if (gnd.ph) { const a = atan2(p.z - gnd.z, p.x - gnd.x), d = min(hypot(p.x - gnd.x, p.z - gnd.z), gnd.r * .72); p.safeP = [gnd.x + cos(a) * d, gnd.y, gnd.z + sin(a) * d]; p.safe = gnd; } } }
  p.g = gnd;
  if (p.y < (p.safeP[1]) - 13) { p.res = { t: 0, x: p.x, y: p.y, z: p.z }; p.g = null; p.gl = false; sfx.fall(); }
  p.sv += (-p.sq * 210 - p.sv * 15) * dt; p.sq = clamp(p.sq + p.sv * dt, -.4, .35);
  const v = hypot(p.vx, p.vz); if (v > .5 && p.hurt < .5) p.yaw += wrap(atan2(p.vx, p.vz) - p.yaw) * damp(13, dt); if (p.g) { const o = p.ph; p.ph += v * dt * 1.75; if (v > 2 && floor(o / PI) !== floor(p.ph / PI)) { sfx.step(); burst(p.x, p.y + .05, p.z, 1, '#fff2d0', { sp: .7, up: .5, s: .28, g: 0 }); } }
  things(dt);
}
function boing(v) { p.vy = v; p.g = null; p.jumping = false; p.bounce = .4; p.air = 1; p.glide = 2.2; p.sv = 9; p.buf = 0; sfx.boing(p.combo || 1); burst(p.x, p.y + .1, p.z, 14, '#ffd0de', { sp: 4, up: 1.5, s: .45, g: 0 }); }
const trail = [];
function things(dt) {
  G.comboT -= dt;
  for (const s of sparks) { if (!s.on) continue; const dx = p.x - s.x, dy = p.y + .7 - s.y, dz = p.z - s.z, d = hypot(dx, dy, dz); if (d < 2.3 || s.f) { s.f = min(1, s.f + dt * 3); const k = damp(4 + s.f * 26, dt); s.x += dx * k; s.y += dy * k; s.z += dz * k; }
    if (d < .55) { s.on = false; G.n[s.w]++; G.combo = G.comboT > 0 ? G.combo + 1 : 0; G.comboT = 1.3; sfx.spark(G.combo); burst(p.x, p.y + .9, p.z, 9, '#ffc23a', { sp: 3, up: 3, s: .24, glow: 1 }); hud('s1'); const l = lamps[s.w]; if (G.n[s.w] === l.need && !G.lit[s.w]) { tip('Yeterli kıvılcım tamam! Işık huzmesini takip et, feneri yak.', 6); sfx.baby(); } } }
  for (const b of babies) if (!b.got && hypot(p.x - b.x, p.y - b.y, p.z - b.z) < 1.3) { b.got = true; sfx.baby(); burst(b.x, b.y + .5, b.z, 24, '#fff', { sp: 4, up: 3, s: .4 }); hud('s2'); tip('Yavru bulut buldun! Artık peşinden geliyor.', 3.5); save(); }
  for (const f of foes) { if (f.dead) { f.dead += dt; continue; } f.a += dt * .75; f.x = f.cx + cos(f.a) * f.r * .55; f.z = f.cz + sin(f.a) * f.r * .55; const d = hypot(p.x - f.x, p.z - f.z), h = p.y - f.y;
    if (d < 1.25 && h > .3 && h < 1.3 && p.vy < 0) { f.dead = .001; p.combo = 1; boing(12); sfx.pop(); burst(f.x, f.y + .5, f.z, 26, '#7c55c9', { sp: 5, up: 3, s: .5 }); burst(f.x, f.y + .6, f.z, 14, '#ffc23a', { sp: 4, up: 5, s: .25, glow: 1 }); G.bonus[f.w] += 2; G.n[f.w] += 2; hud('s1'); } else if (d < .85 && h > -1 && h < .7 && !p.hurt) { p.hurt = 1.1; const k = 9 / (d || 1); p.vx = (p.x - f.x) * k; p.vz = (p.z - f.z) * k; p.vy = 6; p.g = null; C.sh = calm ? 0 : .3; sfx.hurt(); tip('Gölge toplarının üstüne zıpla!', 3); } }
  const l = lamps[G.w]; if (!G.lit[G.w] && p.g && hypot(p.x - l.x, p.z - l.z) < 4.2 && abs(p.y - l.y) < 1) { if (G.n[G.w] >= l.need) light(G.w); else tip(`Fener için ${l.need - G.n[G.w]} kıvılcım daha topla.`, 2); }
}
function light(w) { G.mode = 'cut'; G.cut = { t: 0, w, a: C.yaw + .6 }; G.lit[w] = true; p.vx = p.vz = 0; sfx.light(); $('tip').className = ''; save(); }
function cut(dt) {
  const c = G.cut, l = lamps[c.w], t0 = c.t; c.t += dt; const t = c.t, L = U.uL.value[c.w], cy = l.y + 5.3; p.vy = max(-20, p.vy - 26 * dt); p.y = max(p.y + p.vy * dt, l.y); if (p.y === l.y) { p.vy = 0; p.g = solids[0]; } p.yaw += wrap(atan2(l.x - p.x, l.z - p.z) - p.yaw) * damp(8, dt);
  if (t < 1.2) { const k = t / 1.2; burst(lerp(p.x, l.x, k) + sin(k * 9) * (1 - k), lerp(p.y + 1.6, cy, k * k * (3 - 2 * k)) + sin(k * PI) * 1.4, lerp(p.z, l.z, k) + cos(k * 9) * (1 - k), 3, '#ffd068', { sp: .5, up: .3, s: .5, g: 0, glow: 1, life: .6 }); }
  if (t0 < 1.2 && t >= 1.2) { $('flash').animate([{ opacity: calm ? .2 : .75 }, { opacity: 0 }], 900); burst(l.x, cy, l.z, 90, '#ffcf5a', { sp: 14, up: 7, s: .55, glow: 1, life: 1.6 }); C.sh = calm ? 0 : .35; setWeather(c.w === 2 ? 3 : 0, 70); $('banner').innerHTML = `${NAMES[c.w]} uyandı!<small>${c.w < 2 ? 'Bulut köprüsü açıldı' : 'Bütün gökyüzü yeniden parlıyor'}</small>`; $('banner').className = 'on'; }
  L.w = t < 1.2 ? -20 : min(100, .5 + (t - 1.2) ** 1.35 * 13);
  if (t > 2) solids.filter(s => s.kind === 'bridge' && s.w === c.w).forEach((s, i) => { if (!s.on && t > 2 + i * .45) { s.on = true; s.dv = 5; burst(s.x, s.y, s.z, 22, '#ffe3a0', { sp: 4, up: 2, s: .7, g: 1 }); sfx.boing(i + 1); } s.k = lerp(s.k, s.on ? 1 : 0, damp(7, dt)); });
  if (c.w === 2 && t > 2 && random() < dt * 3) { const a = random() * 6.28; burst(l.x + cos(a) * 9, l.y + 5 + random() * 7, l.z + sin(a) * 9, 34, ['#ff7a9c', '#ffd24a', '#7fe0ff', '#b590ff'][random() * 4 | 0], { sp: 6, up: 4, s: .4, glow: 1, life: 1.2 }); sfx.pop(); }
  if (t > (c.w === 2 ? 9 : 6)) { $('banner').className = ''; if (c.w === 2) return finish(); G.mode = 'play'; C.drag = 0; tip(c.w ? 'Fırtına Adaları seni bekliyor. Koyu bulutlar basınca dağılır!' : 'Kristal Adaları’nda yerçekimi az: daha yükseğe zıplarsın!', 5); }
}
function finish() { G.mode = 'end'; const m = floor(G.time / 60), s = floor(G.time % 60); try { localStorage.removeItem(KEY); } catch { } $('menu').hidden = false; $('hud').hidden = true; $('menu').querySelector('h1').innerHTML = 'Gökyüzü<br>uyandı!'; $('msg').textContent = `Süre ${m} dk ${s} sn. ${sparks.filter(q => !q.on).length}/${sparks.length} kıvılcım, ${babies.filter(b => b.got).length}/9 yavru bulut.`; $('go').textContent = 'Yeniden oyna'; $('again').hidden = true; $('keys').hidden = true; $('go').focus(); }

// ---------------------------------------------------------------- Görsel güncelleme
function look(dt) {
  const t = U.uT.value, v = hypot(p.vx, p.vz), run = p.g ? clamp(v / 7) : 0, air = p.g || p.res || G.mode === 'menu' ? 0 : 1, H = hero, r = H.root; r.position.set(p.x, p.y + (p.g?.dip || 0) * .35 + abs(sin(p.ph)) * .09 * run, p.z); r.rotation.y = p.yaw; r.scale.set(1 - p.sq * .5, 1 + p.sq, 1 - p.sq * .5); r.visible = p.hurt < .05 || sin(t * 45) > -.3;
  const k = damp(14, dt), to = (o, x, y, z) => { o.rotation.x += (x - o.rotation.x) * k; o.rotation.y += (y - o.rotation.y) * k; o.rotation.z += (z - o.rotation.z) * k; }, s = sin(p.ph), br = sin(t * 2.3) * .03, up = clamp(p.vy / 12, -1, 1), cheer = G.mode === 'cut' && G.cut.t > 1.2 || G.mode === 'end';
  H.h.rotation.x = lerp(H.h.rotation.x, run * .16 + (p.gl ? .3 : 0), k); to(H.body, 0, s * .1 * run, 0); to(H.head, -run * .1 - up * .14 * air, sin(t * .6) * .16 * (1 - run), br + s * .04 * run); H.body.scale.y = 1 + br * .5;
  H.footL.rotation.x = lerp(H.footL.rotation.x, air ? .5 - up * .5 : s * 1.0 * run, k); H.footR.rotation.x = lerp(H.footR.rotation.x, air ? -.4 : -s * 1.0 * run, k); H.footL.position.y = H.footL.userData.p.y + max(0, cos(p.ph)) * .13 * run; H.footR.position.y = H.footR.userData.p.y + max(0, -cos(p.ph)) * .13 * run;
  const fl = sin(t * 19) * .3; if (cheer) { to(H.armL, 0, 0, 1.9 + sin(t * 9) * .2); to(H.armR, 0, 0, -1.9 - sin(t * 9) * .2); } else if (p.gl) { to(H.armL, 0, 0, .85); to(H.armR, 0, 0, -.85); } else { to(H.armL, -s * .9 * run, 0, air * (.4 + up * .6) + br); to(H.armR, s * .9 * run, 0, -air * (.4 + up * .6) - br); }
  const ez = p.gl ? -.42 + fl : air ? -up * .55 : -.12 * run + sin(t * 1.7) * .05, ex = p.gl ? -.2 : -run * .55; to(H.earL, ex, 0, ez + s * .06 * run); to(H.earR, ex, 0, -ez + s * .06 * run); to(H.tail, 0, sin(t * (4 + run * 9)) * .4, 0); to(H.scarf, clamp(-.75 + run * .75 + (p.gl ? 1 : 0) - up * .9 * air, -.9, 1.1) + sin(t * 9) * .12 * (run + .2), sin(t * 5) * .2, 0);
  p.blink -= dt; if (p.blink < 0) p.blink = 1.5 + random() * 3; H.eyes.scale.y = p.blink < .12 ? .12 : p.hurt > .4 ? .35 : 1;
  U.uH.value.set(p.x, p.y + .5, p.z); glowL.position.set(p.x + sin(p.yaw) * .9, p.y + 2.3, p.z + cos(p.yaw) * .9);
  for (const o of solids) { if (!o.sc && o.kind !== 'move') { continue; } const q = o.o; q.visible = o.k > .02; const sh = o.kind === 'fade' && o.t > 0 && o.on ? sin(t * 50) * .05 : 0; q.position.set(o.x + sh, o.y + o.dip - .02 + (o.kind === 'bridge' ? 0 : 0), o.z); q.scale.set(o.sc * o.k, o.k * (1 + o.dip * .4), o.sc * o.k); }
  for (const o of solids) if (o.grass) { const d = max(0, hypot(o.x - cam.position.x, o.z - cam.position.z) - o.r), k = clamp(1.05 - d / 62) * [1, 1, .7, .5, .4, .3][q]; o.grass.visible = k > .04; o.grass.geometry.instanceCount = max(1, floor(o.grass.userData.n * k * (d > 0 ? .75 : 1))); }
  const cx = p.x, cz = p.z; let i = 0; for (const q of sparks) { if (!q.on) M4.makeScale(0, 0, 0); else M4.compose(V.set(q.x, q.y + sin(t * 2 + q.i) * .1, q.z), Q.setFromAxisAngle(Y, t * 2.2 + q.i * .4), S3.setScalar(1.05 - q.f * .4)); sparkMesh.setMatrixAt(i++, M4); } sparkMesh.instanceMatrix.needsUpdate = true;
  const lt = trail[0]; if (!lt || hypot(p.x - lt.x, p.y - lt.y, p.z - lt.z) > .22) { trail.unshift({ x: p.x, y: p.y, z: p.z }); trail.length = min(trail.length, 90); } let bn = 0;
  for (const b of babies) { const o = b.o; if (b.got) { const q = trail[min(trail.length - 1, 6 + bn++ * 5)] ?? p, k = damp(9, dt); o.position.lerp(V.set(q.x, q.y + .5 + sin(t * 4 + b.i) * .13, q.z), k); o.rotation.y = atan2(p.x - o.position.x, p.z - o.position.z); o.scale.setScalar(.72); } else { o.position.set(b.x, b.y + .12 + abs(sin(t * 3.2 + b.i)) * .28, b.z); o.rotation.y = atan2(p.x - b.x, p.z - b.z); o.scale.setScalar(1.1); } }
  for (const f of foes) { f.o.visible = !f.dead; f.o.position.set(f.x, f.y + abs(sin(t * 6 + f.i)) * .16, f.z); f.o.rotation.y = -f.a; const q = sin(t * 12 + f.i * 2) * .06; f.o.scale.set(1 + q, 1 - q, 1 + q); }
  for (const l of lamps) { const on = G.lit[l.w] && !(G.mode === 'cut' && G.cut.w === l.w && G.cut.t < 1.2), rd = G.n[l.w] >= l.need, m = l.c.children[0]?.material ?? l.c.material, n = on ? 3.2 + sin(t * 3) * .3 : .0; m.emissiveIntensity = lerp(m.emissiveIntensity, n, k * .5); l.c.scale.setScalar(on ? 1.15 : .8); const bk = l.beam.material.uniforms.k; bk.value = lerp(bk.value, on ? .95 : rd ? .8 + sin(t * 4) * .2 : .16, k * .3); }
  for (const b of blades) b.rotation.z -= dt * (.5 + now.wind * .55); for (const b of balloons) b.o.position.set(b.x + sin(t * .05 + b.i) * 9, b.y + sin(t * .4 + b.i * 2) * 1.2, b.z + cos(t * .04 + b.i) * 9);
  puffs.update(cam, t, scene.fog.far); U.uV.value.set(p.vx * .1, p.vy * .1, p.vz * .1).applyAxisAngle(Y, -p.yaw);
  rain.visible = now.rain > .03; rain.material.uniforms.k.value = now.rain; rain.material.uniforms.o.value.copy(cam.position);
  if (now.rain > .4 && random() < dt * 40 && G.w >= 0) { const a = random() * 6.28, d = random() * 9; for (const o of solids) if (o.ph && inside(o, p.x + cos(a) * d, p.z + sin(a) * d) && abs(o.y - p.y) < 6) { burst(p.x + cos(a) * d, o.y + .05, p.z + sin(a) * d, 2, '#dff1ff', { sp: .8, up: 1.6, s: .09, life: .25, g: 9 }); break; } }
  if (G.wind > .7 && random() < dt * 20) burst(p.x - 7, p.y + random() * 4 - 1, p.z + random() * 10 - 5, 1, '#fff', { sp: 0, up: 0, s: .2, g: 0, life: .8 }), P[(pi - 1) % PN].vx = 17;
  sun.position.set(p.x, p.y, p.z).addScaledVector(sunDir, 55); sun.target.position.set(p.x, p.y, p.z);
}
function camera(dt) {
  let tx = p.x, ty = p.y + 1.25, tz = p.z, d = C.d * (cam.aspect < 1 ? 1.2 : 1), yaw = C.yaw, pit = C.pit;
  if (G.mode === 'menu' || G.mode === 'end') { const t = U.uT.value * .1; const side = cam.aspect > 1; yaw = .3 + sin(t) * .3; pit = .1; d = 5.6; const o = side ? 1.7 : 0; tx += -cos(yaw) * o * 1; tz += sin(yaw) * o; ty = p.y + (side ? 1.1 : .5); p.yaw = yaw + (side ? -.25 : 0); C.x = tx; C.y = ty; C.z = tz; }
  else if (G.mode === 'cut') { const l = lamps[G.cut.w], t = G.cut.t, k = clamp((t - .9) / 2.2); tx = lerp(p.x, l.x, .6 + .4 * k); tz = lerp(p.z, l.z, .6 + .4 * k); ty = l.y + 3 + k * 1; yaw = G.cut.a + t * .22; d = lerp(12, 27, k * k * (3 - 2 * k)); pit = lerp(.15, .42, k); }
  else { C.drag -= dt; const v = hypot(p.vx, p.vz); if (v > 2 && C.drag < 0 && !p.res) { const q = wrap(atan2(-p.vx, -p.vz) - C.yaw); if (abs(q) < 2.5) C.yaw += q * dt * 1.15 * min(1, abs(sin(q)) + .1); if (!p.g) C.pit = lerp(C.pit, .44, damp(.8, dt)); else C.pit = lerp(C.pit, .34, damp(.5, dt)); } tx += p.vx * .16; tz += p.vz * .16; if (now.st > 5) d *= 1; }
  const a = damp(9, dt), b = damp(p.g || abs(p.y + 1.25 - C.y) > 3 ? 7 : 2.6, dt); C.x = lerp(C.x, tx, a); C.z = lerp(C.z, tz, a); C.y = lerp(C.y, ty, b); if (C.cd == null || dt > 5) C.cd = d; C.cd = lerp(C.cd, d, damp(3, dt)); C.cy = C.cy == null ? yaw : C.cy + wrap(yaw - C.cy) * damp(G.mode === 'play' ? 22 : 4, dt); C.cp = lerp(C.cp ?? pit, pit, damp(G.mode === 'play' ? 18 : 4, dt)); C.sh *= exp(-dt * 6); const sh = C.sh, r = () => (random() - .5) * sh;
  cam.position.set(C.x + sin(C.cy) * cos(C.cp) * C.cd + r(), C.y + sin(C.cp) * C.cd + r(), C.z + cos(C.cy) * cos(C.cp) * C.cd + r()); cam.lookAt(C.x, C.y, C.z);
}
// ---------------------------------------------------------------- Arayüz
function hud(pop) { const l = LV.lanterns[G.w], n = G.n[G.w]; $('n1').textContent = G.lit[G.w] ? n : `${n}/${l.need}`; $('n2').textContent = babies.filter(b => b.got).length + '/9'; if (pop) { $(pop).className = 'pop'; setTimeout(() => $(pop).className = '', 130); } }
let tipT = 0, lastW = -1; function tip(s, t = 4) { $('tip').textContent = s; $('tip').className = 'on'; tipT = t; }
const LES = [[() => hypot(p.x, p.z - 5) > 2.5, touch ? 'Sol tarafta parmağını kaydırarak yürü.' : 'WASD ya da ok tuşlarıyla yürü. Fareyle sürükleyip etrafa bak.'], [() => !p.g && p.vy > 0, touch ? 'Zıpla düğmesine dokun.' : 'Boşluk tuşuyla zıpla.'], [() => p.air === 0, touch ? 'Havadayken bir daha dokun: çift zıplama!' : 'Havadayken bir daha bas: çift zıplama!'], [() => p.gl, 'Havadayken zıplamayı basılı tut: kulakların açılır, süzülürsün!'], [() => G.n[0] > 3, 'Kıvılcımları topla, sonra tepedeki feneri yak.']]; let les = 0;
function ui(dt) {
  if (G.mode === 'play') { if (!G.lit[0] && les < LES.length) { if (LES[les][0]()) { les++; tipT = .4; } else if (tipT <= 0) tip(LES[les][1], 1); }
    if (G.w !== lastW) { lastW = G.w; hud(); $('banner').textContent = NAMES[G.w]; $('banner').className = 'on'; setTimeout(() => { if (G.mode !== 'cut') $('banner').className = ''; }, 2300); if (G.w === 2 && !G.lit[2]) setWeather(2, 80); save(); } }
  if ((tipT -= dt) < 0) $('tip').className = '';
}
function play(fresh) { sfx.on(); if (fresh) { reset(null); les = 0; lastW = -1; setWeather(0); } G.mode = 'play'; $('menu').hidden = true; $('hud').hidden = false; $('menu').querySelector('h1').innerHTML = 'Bulut<br>Feneri'; $('keys').hidden = false; $('jump').hidden = !touch; C.cy = null; C.cd = null; C.cp = null; $('c').focus(); last = performance.now(); }
function pause() { if (G.mode !== 'play') return; G.mode = 'pause'; save(); for (const k in keys) keys[k] = false; $('menu').hidden = false; $('menu').querySelector('h1').textContent = 'Mola'; $('msg').textContent = 'Pofu bulutun üstünde dinleniyor.'; $('go').textContent = 'Devam et'; $('again').hidden = false; $('go').focus(); }
$('go').onclick = () => play(G.mode === 'end'); $('again').onclick = () => { try { localStorage.removeItem(KEY); } catch { } play(true); }; $('pz').onclick = pause; const wx = () => setWeather((wi + 1) % 5, 90); $('wx').onclick = () => { wx(); $('c').focus(); };
const mute = () => { muted = !muted; $('snd').textContent = muted ? 'Ses kapalı' : 'Ses açık'; if (out) out.gain.value = muted ? 0 : .5; }; $('snd').onclick = () => { mute(); $('c').focus(); };
addEventListener('keydown', e => { if (G.mode !== 'play') return; if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); if (e.repeat) return; keys[e.code] = true; if (e.code === 'Space') p.tap = true; if (e.code === 'Escape' || e.code === 'KeyP') pause(); if (e.code === 'KeyM') mute(); if (e.code === 'KeyH') wx(); }); addEventListener('keyup', e => keys[e.code] = false); addEventListener('blur', () => { for (const k in keys) keys[k] = false; }); document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); AC?.suspend(); } else AC?.resume(); });
const ptr = {}; $('c').addEventListener('pointerdown', e => { try { $('c').setPointerCapture(e.pointerId); } catch { } const st = e.pointerType !== 'mouse' && e.clientX < innerWidth * .45 && !stick; ptr[e.pointerId] = { x: e.clientX, y: e.clientY, st }; if (st) { stick = { x: 0, y: 0 }; $('stick').hidden = false; $('stick').style.left = e.clientX + 'px'; $('stick').style.top = e.clientY + 'px'; } $('c').focus(); });
$('c').addEventListener('pointermove', e => { const q = ptr[e.pointerId]; if (!q) return; if (q.st) { let x = (e.clientX - q.x) / 48, y = (e.clientY - q.y) / 48; const l = max(1, hypot(x, y)); stick.x = x / l; stick.y = y / l; $('stick').firstElementChild.style.transform = `translate(${stick.x * 36}px,${stick.y * 36}px)`; } else { C.yaw -= (e.clientX - q.x) * .0055; C.pit = clamp(C.pit + (e.clientY - q.y) * .004, -.05, 1.15); q.x = e.clientX; q.y = e.clientY; C.drag = 2; } });
const pu = e => { const q = ptr[e.pointerId]; if (q?.st) { stick = null; $('stick').hidden = true; $('stick').firstElementChild.style.transform = ''; } delete ptr[e.pointerId]; }; $('c').addEventListener('pointerup', pu); $('c').addEventListener('pointercancel', pu);
$('jump').addEventListener('pointerdown', e => { e.preventDefault(); keys.tj = p.tap = true; }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) $('jump').addEventListener(n, () => keys.tj = false); addEventListener('contextmenu', e => e.preventDefault());

// ---------------------------------------------------------------- Döngü ve 60 FPS için otomatik kalite
const sv = new T.Vector3(), sd2 = new T.Vector3(); let last = 0, acc = 0, ft = 16, ftT = 0, q = 0, svT = 0;
function frame(t) {
  const raw = (t - last) / 1000; last = t; const dt = clamp(raw, .001, .05); U.uT.value += dt;
  if (G.mode === 'play') { acc += dt; while (acc > 1 / 120 && G.mode === 'play') { step(1 / 120); acc -= 1 / 120; } if ((svT += dt) > 5) { svT = 0; save(); } } else if (G.mode === 'cut') cut(dt);
  if (G.mode !== 'pause') { camera(dt); look(dt); } weather(dt); particles(dt); ui(dt); music();
  if (!BF.nr) sky.tick(dt); { const g = grade.uniforms, v = sv.copy(cam.position).addScaledVector(sunDir, 500).project(cam), f = cam.getWorldDirection(sd2).dot(sunDir); g.sp.value.set(v.x * .5 + .5, v.y * .5 + .5, clamp(f * 2.2 - .35) * clamp(1.6 - abs(v.x)) * clamp(1.6 - abs(v.y)) * (1 - now.rain) * (1 - now.st * .7)); g.rc.value.copy(now.sc); g.t.value = calm ? 0 : t * .001 % 1; }
  if (raw < .2) { ft = lerp(ft, raw * 1000, .04); if ((ftT += dt) > 2.5 && !BF.fixed) { ftT = 0; if (ft > 18.5 && q < 5) { q++; if (q === 1) { ao.configuration.aoSamples = 6; ao.configuration.denoiseSamples = 4; px = max(.8, px * .8); } else if (q === 3) { ao.configuration.intensity = 0; bloom.enabled = false; } else if (q === 5) { ren.shadowMap.autoUpdate = false; sun.castShadow = false; } else px = max(.7, px * .78); size(); ft = 16; } } }
  if (!BF.nr) comp.render();
}
boot().catch(e => { console.error(e); $('msg').textContent = 'Oyun yüklenemedi. Sayfayı yenileyip tekrar dene.'; $('bar').hidden = true; });
