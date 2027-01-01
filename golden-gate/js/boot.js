// Dünya kurulumu — oyun ve test sahnesi ortak kullanır
import { THREE, loadBin, loadJSON, loadImg, pixels, setHeights, tuck, setCSM, BR, U, addDeck } from './core.js';
import { M, isNY } from './sehir.js';
import { CSM } from '../lib/CSM.js';
import { Land, buildNet, seatBridge, net } from './land.js';
import { City } from './city.js';
import { buildBridge, setLampNight } from './bridge.js';
import { Env, Water, TODS, sunDir } from './env.js';
import { Trees } from './trees.js';
import { Streets, cutEnds } from './streets.js';
import { bayraklar, YERLER } from './bayrak.js';
import { buildSimge } from './simge-ny.js';
import { Ustyol } from './ustyol.js';
import { buildBrooklyn } from './kopru-ny.js';
import { Post } from './post.js';
import { Probe } from './probe.js';
import { loadCars } from './cars.js';
import { loadPeople } from './peds.js';
// dükkân adları (uydurma): 2 sütun × 16 satırlık maske, cephe dokusunun son katmanı
function tabela() {
  const c = document.createElement('canvas'), x = c.getContext('2d'), W = 256, H = 32; c.width = c.height = 512; x.fillStyle = '#000'; x.fillRect(0, 0, 512, 512); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
  const A = isNY ? ['GOLDEN DELI', 'Marlow Coffee', 'CORNER PHARMACY', 'Luna Pizza', 'EASTSIDE BAGELS', 'Noodle House', 'PAWN & JEWELRY', 'Vera’s Flowers', 'HARDWARE', 'Blue Door Books', 'CITY NAILS', 'The Tin Bar', 'LAUNDROMAT', 'Oak & Thread', 'FRESH MARKET', 'Sal’s Barber Shop', 'RECORDS', 'Bluebird Diner', 'EYE CARE', 'Juniper Wine', 'SHOE REPAIR', 'Mina Tailor', 'DUMPLING BAR', 'Harbor Fish Co.', 'GYM', 'Little Bakery', 'WIRELESS', 'Paper & Ink', 'STEAK HOUSE', 'Ada’s Vintage', '24 HOUR DINER', 'Green Grocer'] : ['BAY COFFEE', 'Sunset Books', 'TAQUERIA SOL', 'Fern & Moss', 'CORNER STORE', 'Pacific Bakery', 'SURF SHOP', 'Hilltop Wine', 'NOODLE BAR', 'Golden Cleaners', 'RECORDS', 'Juniper Florist', 'BIKE REPAIR', 'Marina Yoga', 'PHARMACY', 'The Foggy Cup', 'DIM SUM', 'Cable Tailor', 'HARDWARE', 'Little Gallery', 'SOURDOUGH CO.', 'Mission Thread', 'GROCERY', 'Seal Rock Café', 'OPTICAL', 'Vintage Row', 'BARBER', 'Tea Garden', 'PIZZERIA', 'Union Hardware', 'PET SUPPLY', 'Letterpress'];
  A.forEach((t, i) => { const F = t === t.toUpperCase() ? ['700 25px "Barlow Condensed",Arial', '800 22px Arial', '700 23px Georgia,serif'][i % 3] : ['italic 700 24px Georgia,serif', '600 24px Georgia,serif'][i % 2]; x.font = F; x.fillText(t, (i & 1) * W + W / 2, (i >> 1) * H + H / 2 + 1, W - 16); }); return c;
}
export async function boot(canvas, q, say = () => { }) {
  const R = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); R.shadowMap.enabled = true; R.shadowMap.type = q > 1 ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap; R.info.autoReset = false;
  if (!R.capabilities.isWebGL2) throw new Error('Bu oyun WebGL2 destekleyen bir tarayıcı ister.');
  const models = Promise.all([loadCars(q), loadPeople(q)]);
  const L = ['road', 'walk', 'grass', 'dry', 'rock', 'sand', 'conc', 'plas', 'crk'], D = 'tex/t_';
  const F = ['sid', 'stu', 'br1', 'br2', 'bit'];
  const [hi, city, bld, tb, tj, sat, gr, tm, lv, ...rest] = await Promise.all([loadImg(M.data + 'height.png'), loadJSON(M.data + 'city.json'), loadBin(M.data + 'bld_b64.json'), loadBin('data/trees_b64.json'), loadJSON('data/trees.json'), loadImg(M.tex + 'sat.jpg'), loadImg(M.tex + 'ground.jpg'), loadImg(M.tex + 'trees.png'), loadImg('tex/leaves.webp'), ...L.map(k => loadImg(D + k + '_d.jpg')), ...L.map(k => loadImg(D + k + '_n.jpg')), ...['gold', 'day', 'set', 'night'].map(k => loadImg('tex/sky_' + k + '.jpg')), ...F.map(k => loadImg(D + k + '_d.jpg')), ...F.map(k => loadImg(D + k + '_n.jpg'))]);
  await models; const wait = () => new Promise(r => setTimeout(r, 0)); say('Arazi oluşturuluyor'); await wait(); setHeights(hi); Object.assign(BR, { cx: city.bridge.cx, hy: city.bridge.hy }); seatBridge();
  const arr = (imgs, srgb, sz = q > 1 ? 1024 : 512) => { const L = imgs, d = new Uint8Array(sz * sz * 4 * L.length); imgs.forEach((im, i) => d.set(pixels(im, sz, sz), i * sz * sz * 4)); const t = new THREE.DataArrayTexture(d, sz, sz, L.length); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = q > 1 ? 8 : 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  const A = { sat, ground: gr, leaves: lv, trees: tj, treesBin: tb, treeMap: pixels(tm), dA: arr(rest.slice(0, L.length), 1), nA: arr(rest.slice(L.length, L.length * 2)), fA: arr([...rest.slice(-10, -5), tabela()], 1, 512), fN: arr(rest.slice(-5), 0, 512) };
  say('Sokaklar çiziliyor'); await wait(); buildNet(city); cutEnds(city); for (const E of net.edges) if (E.dk) for (let i = 1; i < E.p.length; i++) addDeck({ ax: E.p[i - 1][0], az: E.p[i - 1][1], ah: E.h[i - 1], bx: E.p[i][0], bz: E.p[i][1], bh: E.h[i], hw: E.w / 2 + .5 }); if (isNY) tuck(net.edges); const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(58, 1, .35, 24000); camera.position.set(200, 80, 1500);
  const land = new Land(R, A, city, q), env = new Env(R, scene, q); ['gold', 'day', 'set', 'night'].forEach((k, i) => env.load(k, rest[L.length * 2 + i])); scene.add(land.group); const streets = new Streets(land); scene.add(streets.group); say(M.kopru + ' kuruluyor'); await wait(); const bridge = isNY ? buildBrooklyn(A, land) : buildBridge(A); scene.add(bridge); if (isNY) { await wait(); const u = new Ustyol(A, land, q); scene.add(u.group); } const water = new Water(land); scene.add(water.mesh);
  say(M.bina + ' bina yükseliyor'); await wait(); const town = new City(bld, land, A); for (const p of town.build()) { say('Şehir kuruluyor %' + Math.round(p * 100)); await wait(); } scene.add(town.group); if (isNY) { land.lakes = city.lakes; scene.add(buildSimge(town, land, A, water)); } const byr = bayraklar(land, town, bridge.userData.kule); scene.add(byr); say('Ağaçlar dikiliyor'); await wait(); const trees = new Trees(R, A, city, land, q); scene.add(trees.group);
  const csm = new CSM({ camera, parent: scene, cascades: q > 0 ? 3 : 2, maxFar: q > 1 ? 1100 : q > 0 ? 700 : 260, mode: 'custom', customSplitsCallback: (n, a, f, o) => { o.push(...(n === 3 ? [28 / f, 170 / f, 1] : [40 / f, 1])); }, shadowMapSize: q > 1 ? 2048 : q > 0 ? 1536 : 1024, lightDirection: sunDir.clone().negate(), lightIntensity: 3, lightNear: 1, lightFar: 3000, lightMargin: 500, shadowBias: -.00012 }); csm.fade = false;
  csm.lights.forEach((l, i) => { l.shadow.normalBias = [.03, .12, .5][i]; l.shadow.radius = 1.6; }); setCSM(csm); const post = new Post(R, q);
  const probe = new Probe(R, scene, q), W = { probe, R, scene, camera, land, env, bridge, water, town, trees, csm, post, q, city };
  W.setTOD = k => { env.apply(k); const t = TODS[k]; csm.lightDirection.copy(sunDir).negate(); csm.lights.forEach(l => { l.color.setRGB(...t.sun); l.intensity = t.si; }); setLampNight(Math.max(t.night, 0)); W.tod = k; };
  W.resize = (w, h, dpr) => { R.setPixelRatio(1); R.setSize(w * dpr | 0, h * dpr | 0, false); camera.aspect = w / h; camera.updateProjectionMatrix(); csm.updateFrustums(); post.size(w * dpr | 0, h * dpr | 0); };
  W.world = (x, z, b = 1) => { land.update(x, z, b); streets.update(x, z, b); water.update(camera.position.x, camera.position.z); town.update(x, z, q > 1 ? 420 : q > 0 ? 300 : 170); trees.update(x, z); };
  // uzak gölge katmanları her kare yeniden çizilmez (gölge yükü yarıdan aza iner)
  const fr = { n: 0, p: [], d: new THREE.Vector3() }; W.shadows = () => { fr.n++; camera.getWorldDirection(fr.d); csm.lights.forEach((l, i) => { const s = l.shadow, L = fr.p[i] ??= { x: 1e9, z: 0, d: new THREE.Vector3(), t: '' }; s.autoUpdate = false; const due = i === 0 || fr.n % (i * 2) === i - 1 || Math.hypot(camera.position.x - L.x, camera.position.z - L.z) > 4 * i * i || L.d.dot(fr.d) < .9992 || L.t !== W.tod; if (due) { s.needsUpdate = true; L.x = camera.position.x; L.z = camera.position.z; L.d.copy(fr.d); L.t = W.tod; } }); };
  W.draw = o => { camera.updateMatrixWorld(); csm.update(); W.shadows(); R.info.reset(); post.render(scene, camera, { t: TODS[W.tod], mb: 0, car: new THREE.Vector3(0, -999, 0), ...o }); };
  return W;
}
