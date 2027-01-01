// Sinematik işleme hattı: MSAA HDR -> SSAO -> sis+huzme -> bloom -> hareket bulanıklığı+ton eşleme
import { THREE, U, NOISE } from './core.js';
import { SKY, SKYF } from './env.js';
const VS = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); tri.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), sc = new THREE.Scene(), mesh = new THREE.Mesh(tri); mesh.frustumCulled = false; sc.add(mesh);
const mk = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false });
const rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), { type: THREE.HalfFloatType, depthBuffer: false, ...o });
const LIN = 'float lin(float d){return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x));}vec3 vpos(vec2 p){float z=lin(texture2D(tD,p).r);return vec3((p*2.-1.)*uT*z,-z);}';
export class Post {
  constructor(R, q) {
    this.R = R; this.q = q; const v = x => ({ value: x });
    this.c = { tC: v(null), tD: v(null), tA: v(null), tB: v(null), uNF: v(new THREE.Vector2()), uT: v(new THREE.Vector2()), uPx: v(new THREE.Vector2()), uInv: v(new THREE.Matrix4()), uPrev: v(new THREE.Matrix4()), uCP: v(new THREE.Vector3()), uFog: v(new THREE.Vector4()), uTime: U.uTime, uNight: U.uNight, uExp: v(1), uMB: v(0), uDir: v(new THREE.Vector2()), uSS: v(new THREE.Vector3()), uFlash: v(0), uHurt: v(0), uCar: v(new THREE.Vector3()), uSat: v(1), ...SKY };
    const c = this.c;
    this.ao = mk(`varying vec2 v;uniform sampler2D tD;uniform vec2 uNF,uT,uPx;uniform float uTime;${LIN}
      void main(){float d=texture2D(tD,v).r;if(d>.99999){gl_FragColor=vec4(1.);return;}vec3 p=vpos(v);vec3 a=vpos(v+vec2(uPx.x,0.))-p,b=p-vpos(v-vec2(uPx.x,0.)),e=vpos(v+vec2(0.,uPx.y))-p,f=p-vpos(v-vec2(0.,uPx.y));vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(e.z)<abs(f.z)?e:f));
      float r=mix(.9,5.,smoothstep(15.,250.,-p.z)),pr=clamp(r/(-p.z*uT.y)*.5,.004,.13);float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));float o=0.;const int N=12;
      for(int i=0;i<N;i++){float k=(float(i)+j)/float(N);float an=(float(i)+j)*2.39996;vec2 q=v+vec2(cos(an)*uT.y/uT.x,sin(an))*pr*sqrt(k);vec3 w=vpos(q)-p;float l=length(w)+1e-4;o+=max(0.,dot(n,w)/l-.09-.0006*-p.z/r)*smoothstep(r*2.2,r*.3,l);}
      gl_FragColor=vec4(clamp(1.-o/float(N)*2.1,0.,1.),-p.z,0.,1.);}`, c);
    this.blur = mk(`varying vec2 v;uniform sampler2D tA;uniform vec2 uDir;void main(){vec2 c=texture2D(tA,v).rg;float s=c.r,w=1.;for(int i=1;i<4;i++)for(int k=-1;k<2;k+=2){vec2 q=texture2D(tA,v+uDir*float(i*k)).rg;float g=exp(-float(i*i)*.12)*exp(-abs(q.g-c.g)/(c.g*.02+.1));s+=q.r*g;w+=g;}gl_FragColor=vec4(s/w,c.g,0.,1.);}`, c);
    this.fog = mk(`varying vec2 v;uniform sampler2D tC,tD,tA;uniform vec2 uNF,uT;uniform mat4 uInv;uniform vec3 uCP,uSS;uniform vec4 uFog;uniform float uTime,uNight;${SKYF}${NOISE}${LIN}
      void main(){vec3 c=min(texture2D(tC,v).rgb,vec3(90.));float d=texture2D(tD,v).r;vec4 h=uInv*vec4(v*2.-1.,1.,1.);vec3 r=normalize(h.xyz/h.w-uCP);if(uFog.z>0.){vec2 px=1./vec2(textureSize(tD,0));float dm=max(max(texture2D(tD,v+vec2(px.x,0.)).r,texture2D(tD,v-vec2(px.x,0.)).r),max(texture2D(tD,v+vec2(0.,px.y)).r,texture2D(tD,v-vec2(0.,px.y)).r));if(dm>d+.0000002&&lin(dm)>lin(d)*1.3)d=mix(d,dm,.72);}bool sky=d>.99999;float L=sky?40000.:length(vpos(v));
      if(!sky)c*=mix(1.,texture2D(tA,v).r,.92);
      float dy=r.y*L,k=dy/uFog.y;float o=uFog.x*L*exp(-max(uCP.y,0.)/uFog.y)*(abs(k)>1e-3?(1.-exp(-k))/k:1.);if(sky)o=min(o,.0)+uFog.x*3000.*exp(-max(r.y,0.)*22.);float f=1.-exp(-o);
      float s=max(dot(r,uSun),0.);vec3 hz=skyLod(normalize(vec3(r.x,max(r.y,0.)*.5+.035,r.z)),5.5);vec3 fc=hz*.92+uSunC*uSi*(.045*pow(s,5.)+.12*pow(s,40.))*(1.-uNight*.7);fc+=uNight*vec3(.055,.034,.018)*exp(-uCP.y*.004);c=mix(c,fc,f);
      if(uFog.z>0.){ // alçak sis katmanı (Karl)
        const float TOP=112.;float t0=0.,t1=min(L,9000.);if(abs(r.y)>1e-4){float a=(TOP-uCP.y)/r.y,b=(0.-uCP.y)/r.y;t0=max(t0,min(a,b));t1=min(t1,max(a,b));}else if(uCP.y>TOP)t1=-1.;
        if(t1>t0){float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));float T=1.;vec3 S=vec3(0.);const int N=22;float Ls=t1-t0,pt=t0;vec3 amb=skyLod(vec3(0.,1.,0.),6.)*.75+hz*.35;
          for(int i=0;i<N;i++){float q=(float(i)+1.)/float(N);float te=t0+Ls*q*q;float tm=mix(pt,te,j);vec3 p=uCP+r*tm;float e=te-pt;pt=te;float ht=58.+34.*(fbm(p.xz*.0022+vec2(-uTime*.012,uTime*.003))-.45)+18.*(vn(p.xz*.011-uTime*.03)-.5);float land=smoothstep(2600.,900.,p.z);ht*=.25+.75*land;
            float dn=smoothstep(ht+9.,ht-14.,p.y)*uFog.z*(.45+.55*smoothstep(0.,30.,p.y));float tr=exp(-dn*e);float up=smoothstep(-50.,6.,p.y-ht);vec3 li=amb*(.55+.45*up)+uSunC*uSi*(.10+.33*up*up)*(.45+.9*pow(s,6.));S+=T*(1.-tr)*li;T*=tr;}
          c=c*T+S;}}
      gl_FragColor=vec4(c,1.);}`, c);
    this.down = mk(`varying vec2 v;uniform sampler2D tC;uniform vec2 uPx;uniform float uExp;void main(){vec3 s=vec3(0.);for(int i=-1;i<2;i++)for(int j=-1;j<2;j++){vec3 q=texture2D(tC,v+vec2(i,j)*uPx*1.2).rgb;float w=(i==0?2.:1.)*(j==0?2.:1.)/16.;s+=min(q,vec3(24.))*w;}gl_FragColor=vec4(s,1.);}`, c);
    this.up = mk(`varying vec2 v;uniform sampler2D tC,tB;uniform vec2 uPx;void main(){vec3 s=vec3(0.);for(int i=-1;i<2;i++)for(int j=-1;j<2;j++)s+=texture2D(tB,v+vec2(i,j)*uPx).rgb*(i==0?2.:1.)*(j==0?2.:1.)/16.;gl_FragColor=vec4(mix(texture2D(tC,v).rgb,s,.62),1.);}`, c);
    this.fin = mk(`varying vec2 v;uniform sampler2D tC,tB,tD;uniform mat4 uInv,uPrev;uniform vec2 uNF,uT,uPx;uniform vec3 uCP,uSS,uCar;uniform float uExp,uMB,uTime,uFlash,uHurt,uSat,uNight;${LIN}
      vec3 aces(vec3 x){x=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*x;vec3 a=x*(x+.0245786)-.000090537,b=x*(.983729*x+.432951)+.238081;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.);}
      void main(){vec2 p=v;vec3 c;float d=texture2D(tD,p).r;vec4 h=uInv*vec4(p*2.-1.,d*2.-1.,1.);vec3 w=h.xyz/h.w;
      vec4 q=uPrev*vec4(w,1.);vec2 m=(p-(q.xy/q.w*.5+.5))*uMB;float ml=length(m);m*=min(1.,.035/max(ml,1e-5));m*=smoothstep(2.6,5.,length((w-uCar)*vec3(1.,1.4,1.)));float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
      vec2 ca=(p-.5)*dot(p-.5,p-.5)*.0045;c=vec3(0.);
      if(ml>.0008){for(int i=0;i<8;i++){vec2 o=m*((float(i)+.5+j)/8.-.5);c+=texture2D(tC,p+o).rgb;}c/=8.;}
      else{vec3 M=texture2D(tC,p).rgb;vec3 a=texture2D(tC,p+vec2(uPx.x,0.)).rgb,b=texture2D(tC,p-vec2(uPx.x,0.)).rgb,e=texture2D(tC,p+vec2(0.,uPx.y)).rgb,f=texture2D(tC,p-vec2(0.,uPx.y)).rgb;vec3 mn=min(M,min(min(a,b),min(e,f))),mx=max(M,max(max(a,b),max(e,f)));c=clamp(M+(M-(a+b+e+f)*.25)*.35,mn,mx);c.r=mix(c.r,texture2D(tC,p+ca).r,.7);c.b=mix(c.b,texture2D(tC,p-ca).b,.7);}
      vec3 B=texture2D(tB,p).rgb;c=mix(c,B,.055+.03*uNight);
      if(uSS.z>0.){vec2 dl=(uSS.xy-p)/14.;vec2 o=p+dl*(j+.5);float g=0.;for(int i=0;i<14;i++){float z=texture2D(tD,o).r;g+=step(.99999,z)*step(0.,o.y)*step(o.y,1.)*exp(-float(i)*.06);o+=dl;}c+=B*0.+uSS.z*vec3(1.,.78,.52)*g/14.*exp(-length((uSS.xy-p)*vec2(uT.x/uT.y,1.))*1.9)*.32;}
      c*=uExp*(1.+uFlash);c=aces(c*1.28);float l=dot(c,vec3(.2126,.7152,.0722));{float mx=max(c.r,max(c.g,c.b)),mn=min(c.r,min(c.g,c.b));c=mix(vec3(l),c,(1.15-.12*smoothstep(.1,.6,mx-mn))*uSat);}c=mix(c,c*c*(3.-2.*c),.12);c=mix(c,c*vec3(1.03,1.0,.97),l);c=mix(c*vec3(.99,1.,1.01),c,smoothstep(0.,.35,l));
      vec2 e=(p-.5)*vec2(1.05,1.);c*=1.-dot(e,e)*.34;c=mix(c,c*vec3(1.2,.3,.25),uHurt*dot(e,e)*2.4);
      c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(vec3(.0031308),c));c+=(fract(sin(dot(gl_FragCoord.xy+fract(uTime)*61.,vec2(12.9898,78.233)))*43758.5453)-.5)*.009;gl_FragColor=vec4(c,1.);}`, c);
    this.prev = new THREE.Matrix4(); this.vp = new THREE.Matrix4(); this.s4 = new THREE.Vector4();
  }
  size(w, h) {
    for (const k of ['s', 'a', 'a2', 'f']) this[k]?.dispose(); this.m?.forEach(x => { x[0].dispose(); x[1].dispose(); }); this.w = w; this.h = h;
    this.s = rt(w, h, { depthBuffer: true, samples: this.q > 0 ? 4 : 0 }); this.s.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); this.a = rt(w / 2, h / 2); this.a2 = rt(w / 2, h / 2); this.f = rt(w, h); this.m = [];
    let a = w, b = h; for (let i = 0; i < 6; i++) { a /= 2; b /= 2; if (b < 6) break; this.m.push([rt(a, b), rt(a, b)]); }
  }
  pass(m, t) { mesh.material = m; this.R.setRenderTarget(t); this.R.render(sc, cam); }
  render(scene, camera, o) {
    const R = this.R, c = this.c, { w, h } = this; R.setRenderTarget(this.s); R.render(scene, camera);
    const tn = Math.tan(camera.fov * Math.PI / 360); c.uNF.value.set(camera.near, camera.far); c.uT.value.set(tn * camera.aspect, tn); c.tD.value = this.s.depthTexture; c.uCP.value.copy(camera.position);
    this.vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); c.uInv.value.copy(this.vp).invert(); c.uPrev.value.copy(o.cut ? this.vp : this.prev); this.prev.copy(this.vp);
    c.uFog.value.set(o.t.fog, o.t.fh, o.t.lay, 0); c.uExp.value = o.t.exp; c.uMB.value = o.mb; c.uCar.value.copy(o.car); c.uHurt.value = o.hurt || 0; c.uFlash.value = o.flash || 0; c.uSat.value = o.sat ?? 1;
    const s = this.s4.set(SKY.uSun.value.x, SKY.uSun.value.y, SKY.uSun.value.z, 0).applyMatrix4(this.vp); c.uSS.value.set(s.x / s.w * .5 + .5, s.y / s.w * .5 + .5, s.w > 0 && this.q > 0 && Math.abs(s.x / s.w) < 1.5 && Math.abs(s.y / s.w) < 1.6 ? (1 - o.t.night) * .5 : 0);
    if (this.q > 0) { c.uPx.value.set(1 / w, 1 / h); this.pass(this.ao, this.a); c.tA.value = this.a.texture; c.uDir.value.set(2 / w, 0); this.pass(this.blur, this.a2); c.tA.value = this.a2.texture; c.uDir.value.set(0, 2 / h); this.pass(this.blur, this.a); c.tA.value = this.a.texture; }
    else if (!this.wt) { this.wt = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); this.wt.needsUpdate = true; } if (this.q <= 0) c.tA.value = this.wt;
    c.tC.value = this.s.texture; this.pass(this.fog, this.f);
    let src = this.f; for (const [x] of this.m) { c.tC.value = src.texture; c.uPx.value.set(1 / src.width, 1 / src.height); this.pass(this.down, x); src = x; }
    let b = this.m[this.m.length - 1][0]; for (let i = this.m.length - 2; i >= 0; i--) { c.tC.value = this.m[i][0].texture; c.tB.value = b.texture; c.uPx.value.set(1 / b.width, 1 / b.height); this.pass(this.up, this.m[i][1]); b = this.m[i][1]; }
    c.tC.value = this.f.texture; c.tB.value = b.texture; c.uPx.value.set(1 / w, 1 / h); this.pass(this.fin, null);
  }
}
