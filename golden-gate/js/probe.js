// Yerel yansıma küpü: oyuncunun çevresi sürekli çekilir; camlar, boya ve krom gerçek sokağı yansıtır
import { THREE, U, PR } from './core.js';
const DIR = [[1, 0, 0, 0, -1, 0], [-1, 0, 0, 0, -1, 0], [0, 1, 0, 0, 0, 1], [0, -1, 0, 0, 0, -1], [0, 0, 1, 0, -1, 0], [0, 0, -1, 0, -1, 0]];
export class Probe {
  constructor(R, scene, q) {
    this.R = R; this.scene = scene; this.hide = []; this.i = 0; this.on = q > 0; if (!this.on) return; const S = q > 1 ? 384 : 192, mk = g => { const t = new THREE.WebGLCubeRenderTarget(S, { type: THREE.HalfFloatType, generateMipmaps: g, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); return t; };
    this.A = mk(true); this.B = mk(true); this.dum = new THREE.WebGLCubeRenderTarget(1); this.P = new THREE.Vector3(0, -1e4, 0); this.cam = DIR.map(d => { const c = new THREE.PerspectiveCamera(-90, 1, .5, 900); c.up.set(d[3], d[4], d[5]); c.lookAt(d[0], d[1], d[2]); return c; }); PR.uProbe.value = this.dum.texture;
  }
  // her çağrıda bir yüz; altı yüz bitince takas
  update(x, y, z, all) {
    if (!this.on) return; const R = this.R, n = all ? 6 : 1; for (let k = 0; k < n; k++) {
      if (this.i === 0) this.P.set(x, y, z); const c = this.cam[this.i]; c.position.copy(this.P); c.updateMatrixWorld(); const vis = this.hide.map(o => o.visible); this.hide.forEach(o => o.visible = false);
      const au = R.shadowMap.autoUpdate, rt = R.getRenderTarget(), tx = PR.uProbe.value, pk = PR.uPk.value; R.shadowMap.autoUpdate = false; PR.uProbe.value = this.dum.texture; PR.uPk.value = 0; this.B.texture.generateMipmaps = this.i === 5; R.setRenderTarget(this.B, this.i); R.clear(); R.render(this.scene, c); R.setRenderTarget(rt); R.shadowMap.autoUpdate = au; PR.uProbe.value = tx; PR.uPk.value = pk; this.hide.forEach((o, i) => o.visible = vis[i]);
      if (++this.i === 6) { this.i = 0;[this.A, this.B] = [this.B, this.A]; PR.uProbe.value = this.A.texture; PR.uPk.value = 1; PR.uPp.value.copy(this.P); }
    }
  }
}
