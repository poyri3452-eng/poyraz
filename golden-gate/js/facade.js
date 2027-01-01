// Cephe malzemesi: taranmış duvar dokuları + analitik gömme pencereler (gerçek paralaks, söve gölgesi, oda içi)
import { isNY } from './sehir.js';
import { THREE, lit, U, NOISE, PR, PROBE } from './core.js';
import { sunDir } from './env.js';
// San Francisco boya paleti (sRGB): çoğu beyaz, krem ve gri; arada canlı Viktoryen renkler
const HEX = isNY ? ['6a4634','8c4b38','c8b18c','7a5240','a35c46','d9d0be','71392c','b79a76','9c5a44','c9c0ae','5d3d30','e0d9ca','8a5a44','a8a198','b06a50','d3c3a2','7d3f30','e6e1d6','94705a','bfae93','653328','ccc6ba','a67c5e','cfc0a8'] : ['e8ded0','efe9dc','8fb3c4','d6d3cb','f0e2b6','a7bfc9','e9d9b4','6f8ba0','c6cfba','d9c08a','a3b5a8','e6b98a','4f6f86','e5cfc8','b08f6e','ecd58c','e6cb8c','c98f6b','5d7385','dfe6e6','f3ecdd','b5563f','8b9b86','d8cdb8'];
const lin = v => { v /= 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); };
export const PALN = HEX.length, PAL = HEX.map(h => [0, 2, 4].map(i => lin(parseInt(h.slice(i, i + 2), 16)) * .86));
export function facadeMaterial(A) {
  return lit(new THREE.MeshStandardMaterial({ roughness: .85, side: THREE.DoubleSide }), 'city', s => {
    Object.assign(s.uniforms, PR, { uNight: U.uNight, fA: { value: A.fA }, fN: { value: A.fN }, uPal: { value: PAL.flat() }, uSun: { value: sunDir } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aA;attribute vec4 aT;varying vec4 vA;varying vec4 vT;varying vec3 vWp;varying vec3 vWn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvA=aA;vT=aT;vWp=position;vWn=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
${isNY ? '#define NY' : ''}
varying vec4 vA;varying vec4 vT;varying vec3 vWp;varying vec3 vWn;uniform float uNight;uniform vec3 uSun;uniform highp sampler2DArray fA,fN;uniform float uPal[${PALN * 3}];${NOISE}${PROBE}
float gRo,gMe,gSh,gGl,gAo;vec3 gEm,gN;
float bx(float x,float a,float b,float w){return smoothstep(a-w,a+w,x)-smoothstep(b-w,b+w,x);}
vec3 pal(float i){int k=int(mod(i,${PALN}.))*3;return vec3(uPal[k],uPal[k+1],uPal[k+2]);}
// dikdörtgenin kenarına pah: normal eğimi
vec2 bev(vec2 p,vec2 a,vec2 b,float w){vec2 l=1.-smoothstep(vec2(0.),vec2(w),abs(p-a)),r=1.-smoothstep(vec2(0.),vec2(w),abs(b-p));float in_=step(a.x-w,p.x)*step(p.x,b.x+w)*step(a.y-w,p.y)*step(p.y,b.y+w);return (r-l)*in_;}`)
      .replace('#include <map_fragment>', `
float ty=floor(vT.x+.5),s1=floor(vT.y+.5),s2=floor(vT.z+.5),fr=vT.w;float dist=length(vWp-cameraPosition);gRo=.86;gMe=0.;gEm=vec3(0.);gSh=1.;gGl=0.;gAo=1.;
vec3 Nw=normalize(vWn);gN=Nw;vec3 Tn=abs(Nw.y)>.9?vec3(1.,0.,0.):normalize(vec3(-Nw.z,0.,Nw.x));if((dot(dFdx(vWp),Tn)*dFdx(vA.x)+dot(dFdy(vWp),Tn)*dFdy(vA.x))<0.)Tn=-Tn;
float tf=smoothstep(110.,25.,dist);
vec3 wall=pal(s1+s2*3.);float lum=dot(wall,vec3(.33));vec3 trim=fract(s2*.31)>.12?vec3(.76,.745,.70):wall*.4;if(lum>.5&&fract(s2*.31)<.42)trim=vec3(.05,.065,.085)+step(.28,fract(s2*.31))*vec3(.20,.15,.09);vec3 col;
float dirt=fbm(vWp.xz*.35+vWp.y*vec2(.22,.31));
if(ty>7.5&&ty<8.5){ // çatı: bitüm, yama, derz
 vec3 rc=fract(s1*.071)>.6?vec3(.36,.355,.34):fract(s1*.071)>.3?vec3(.10,.10,.10):vec3(.21,.195,.18);vec3 t=texture(fA,vec3(vWp.xz*.16,4.)).rgb*2.;float sm=smoothstep(.96,1.,fract(vWp.x*.5+.1*vn(vWp.xz)));
 col=rc*mix(vec3(1.),t,.75)*(.72+.5*dirt)*(1.-.35*sm*tf);float pd=smoothstep(.60,.66,fbm(vWp.xz*.13+s1));col*=1.-.35*pd;gRo=mix(.9,.45,pd);
}else if(ty>8.5&&ty<9.5){vec3 t=texture(fA,vec3(vWp.xz*.4+vWp.y*.4,1.)).rgb*2.;col=trim*mix(vec3(1.),t,.35)*(.82+.3*dirt);gRo=.6;
}else if(ty>10.5&&ty<11.5){vec3 aw=fract(s2*.21)>.6?vec3(.26,.03,.03):fract(s2*.21)>.3?vec3(.02,.08,.055):vec3(.03,.045,.11);col=aw*(.8+.4*dirt)*(.9+.1*sin(vA.x*vA.z*8.));gRo=.92;
}else if(ty>11.5&&ty<12.5){col=vec3(.36,.37,.37)*(.7+.5*dirt);gRo=.5;gMe=.4;
}else if(ty>12.5&&ty<13.5){col=vec3(.022,.023,.025)*(.8+.6*dirt);gRo=.5; // demir
}else if(ty>13.5&&ty<14.5){vec3 t=texture(fA,vec3(vWp.xz*.35+vWp.y*.35,4.)).rgb*2.;col=vec3(.34,.33,.31)*t*(.7+.5*dirt); // beton basamak
}
if(ty>15.5&&ty<16.5){ // kiremit / arduvaz
 float cl=step(.45,fract(s1*.37));vec2 q=vec2(vA.x/.24,vA.y/.36);float rw=floor(q.y);q.x+=cl<.5?.5*mod(rw,2.):0.;float id2=h21(vec2(floor(q.x),rw)+s2);vec3 rc=cl>.5?vec3(.40,.13,.065):fract(s1*.61)>.5?vec3(.085,.088,.095):vec3(.15,.115,.09);float t2=smoothstep(60.,18.,dist);
 float wv=cos(6.2832*q.x),ed=smoothstep(.16,.0,fract(q.y));col=rc*(.72+.5*id2)*(.75+.4*dirt);col*=1.-t2*(.5*ed+(cl>.5?.35*smoothstep(-.3,-1.,wv):.4*smoothstep(.44,.5,abs(fract(q.x)-.5))));if(cl>.5)gN=normalize(gN+Tn*sin(6.2832*q.x)*.5*t2);gRo=.78;
}
if(ty>17.5&&ty<18.5){ // ahşap: su kulesi, bank, teras
 float pl=vA.x/.13,pf=fract(pl);col=mix(vec3(.17,.115,.07),vec3(.27,.24,.20),h21(vec2(floor(pl),s1))*.7+.3*dirt)*(.7+.5*fbm(vec2(vA.x*9.,vA.y*.8)));col*=1.-.55*smoothstep(.42,.5,abs(pf-.5))*tf;float hp=abs(fract(vA.y/.75)-.5)*.75;col=mix(col,vec3(.05),smoothstep(.03,.02,hp)*.8);gRo=.9;
}else if(ty>18.5&&ty<19.5){ // yaprak ve çiçek
 float n1=vn(vWp.xz*17.+vWp.y*13.),n2=h21(floor(vWp.xz*26.)+floor(vWp.y*26.)*3.);col=mix(vec3(.025,.055,.014),vec3(.10,.17,.04),n1)*(.6+.8*n2);vec3 fl=fract(s2*.37)>.66?vec3(.62,.05,.06):fract(s2*.37)>.33?vec3(.75,.30,.45):vec3(.80,.66,.10);col=mix(col,fl*(.6+.6*n2),step(.72,h21(floor(vWp.xz*19.)+floor(vWp.y*19.)*5.))*smoothstep(-.3,.6,Nw.y+.3)*step(.25,fract(s1*.53)));gN=normalize(Nw+(vec3(n2,h21(floor(vWp.xy*26.)),n1)-.5)*1.3);gRo=.8;
}else if(ty>19.5){ // fener camı
 col=vec3(.75,.66,.48);gEm+=vec3(1.,.66,.30)*uNight*5.;gRo=.25;
}
if(ty>16.5&&ty<17.5){float ly=vA.y/.14,lf=fract(ly),lw=fwidth(ly);col=wall*mix(vec3(1.),texture(fA,vec3(vA.xy*.55,0.)).rgb*2.,.6)*(1.-.42*bx(lf,.88,1.02,lw*.5+.02)*smoothstep(.9,.35,lw))*(.86+.24*dirt);float vr=length(vA.xy-vec2(vA.z*.5,.75));col=mix(col,trim*.9,smoothstep(.36,.33,vr));col=mix(col,vec3(.03),smoothstep(.26,.24,vr)*(.6+.4*step(.5,fract(vA.y/.07))));gRo=.65;}
if(ty>8.5&&ty<9.5||ty>10.5&&ty<14.5||ty>15.5&&ty<19.5)gEm+=col*uNight*vec3(1.,.6,.3)*.22;
if(ty<7.5||ty>9.5&&ty<10.5||ty>14.5&&ty<15.5){
 float bay=0.;if(ty>9.5){bay=1.;ty=ty>14.5?1.:0.;}
 float u=vA.x,v=vA.y,L=vA.z,Ht=vA.w,front=step(.5,fr);
 float fh=ty<.5?3.3:ty<2.5?3.2:ty<3.5?3.7:ty<4.5?3.9:ty<5.5?4.1:ty<6.5?3.:3.5;
 {float cr=ty<2.5?.95:.3;fh=max(2.4,(Ht-cr)/max(1.,floor((Ht-cr)/fh+.45)));}
 float bw=bay>.5?L:ty<.5?1.9:ty<1.5?2.7:ty<2.5?2.5:ty<3.5?1.8:ty<4.5?1.5:ty<5.5?3.4:ty<6.5?5.:2.9;float n=max(1.,floor(L/bw+.5));bw=L/n;
 vec2 id=floor(vec2(u/bw,v/fh)),m=vec2(fract(u/bw)*bw,fract(v/fh)*fh);vec2 fw=vec2(fwidth(u),fwidth(v))*.6+.0015;float lod=smoothstep(.5,1.5,max(fw.x/bw,fw.y/fh)*4.);
 float rnd=h21(id+vec2(s1*3.1,s2*1.7)+floor(Nw.xz*7.)),rnd2=h21(id*1.7+vec2(s2,s1));
 // ---- açıklık seçimi: P konum, R dikdörtgen, D derinlik, K tür (1 pencere 2 garaj 3 kapı 4 vitrin)
 float K=1.,D=.13,cas=.11,rail=1.,vm=0.,hm=0.,sash=.055;vec2 P=m;vec4 R;bool gnd=v<fh;
 if(ty<.5){float w=bay>.5?min(1.02,L-.24):.98;R=vec4((bw-w)*.5,(bw+w)*.5,.78,2.78);if(bay>.5&&L>1.7){w=L-.44;R.xy=vec2((bw-w)*.5,(bw+w)*.5);vm=fract(s1*.19)>.5?1.:0.;}}
 else if(ty<1.5){float w=bay>.5?L-.3:1.36;R=vec4((bw-w)*.5,(bw+w)*.5,.86,2.52);vm=w>1.1?1.:0.;D=.15;cas=fract(s1*.37)>.5?.07:.0;}
 else if(ty<2.5){R=vec4((bw-1.2)*.5,(bw+1.2)*.5,.8,2.6);D=.16;}
 else if(ty<3.5){R=vec4(.22,bw-.22,.95,3.05);D=.42;cas=0.;rail=0.;sash=.04;}
 else if(ty<4.5){R=vec4(.035,bw-.035,.95,3.84);D=.05;cas=0.;rail=0.;sash=.0;}
 else if(ty<5.5){R=vec4(.42,bw-.42,.95,3.35);D=.24;cas=0.;rail=0.;vm=3.;hm=3.;sash=.05;}
 else if(ty<6.5){R=vec4(-9.,bw+9.,1.05,2.6);D=.5;cas=0.;K=5.;}
 else{float w=fract(s1*.31)>.5?2.3:1.75;R=vec4((bw-w)*.5,(bw+w)*.5,.55,3.05);D=.38;cas=0.;rail=0.;sash=.05;}
#ifdef NY
 if(ty<.5){R=vec4((bw-1.)*.5,(bw+1.)*.5,.72,2.74);cas=fract(s1*.37)>.4?.12:.05;}
 else if(ty<1.5){R=vec4((bw-1.12)*.5,(bw+1.12)*.5,.86,2.52);vm=0.;cas=fract(s1*.37)>.5?.09:0.;D=.2;}
 else if(ty<2.5){R=vec4(.34,bw-.34,.62,2.78);vm=1.;cas=0.;D=.34;}
 else if(ty<3.5){R=vec4(.34,bw-.34,.95,2.85);D=.24;rail=1.;sash=.05;}
#endif
 if(front<.5&&bay<.5&&ty<2.5&&h21(id*3.3+s1)<.45)K=0.;
 if(K<4.5)R.w=min(R.w,fh-.36);if(R.w-R.z<.7||id.y*fh+R.w>Ht-.2||v<0.)K=0.;
 bool shop=ty>1.5&&ty<3.5;
#ifdef NY
 shop=shop||ty>.5&&ty<1.5&&fract(s2*.37)>.36||ty>3.5&&ty<4.5||ty>6.5;
#endif
 if(gnd&&bay<.5&&fr>.5&&ty<1.5&&L>3.4&&!shop){float bw2=(L>6.2?L/max(1.,floor(L/7.+.5)):6.2),px=mod(u,bw2)-min(bw2,L)*.5;P=vec2(px,v);K=0.;cas=.13;rail=0.;
   #ifdef NY
   if(px<.75){P=m;K=1.;cas=.1;rail=1.;if(abs(px-1.75)<1.1)K=0.;}else{K=3.;R=vec4(1.2,2.3,-4.,2.95);D=.4;}
#else
   if(px<.75&&L>4.6){K=2.;R=vec4(-2.3,.35,-4.,2.35);D=.22;}else if(px>=.75){K=3.;R=vec4(1.2,2.3,-4.,2.95);D=L>5.?.85:.3;}
   if(L<=4.6){K=3.;R=vec4(-.5,.55,-4.,2.95);D=.3;}
#endif
 }
 else if(gnd&&bay<.5&&fr>.5&&shop){float nn=max(1.,floor(L/4.2+.5)),sb=L/nn;P=vec2(mod(u,sb),v);K=4.;R=vec4(.22,sb-.22,.42,2.82);D=.22;cas=.08;rail=0.;vm=1.;rnd=h21(vec2(floor(u/sb),s2));if(rnd>.7){R.z=.04;vm=3.;}}
 // ---- duvar
 vec2 sc=vec2(u+s1*.37,v+s2*.11);vec3 tn=vec3(.5,.5,.8);float lap=0.;
#ifdef NY
 float ck=fract(s1*.173+s2*.057);
 if(ty<.5&&ck<.55){vec3 t=texture(fA,vec3(sc*.42,1.)).rgb*2.;tn=texture(fN,vec3(sc*.42,1.)).rgb;vec2 rb=vec2(u/.92+.5*mod(floor(v/.42),2.),v/.42);vec2 re=min(fract(rb),1.-fract(rb))*vec2(.92,.42);float jt=1.-smoothstep(.004,.014+fw.x,min(re.x,re.y));col=mix(vec3(.155,.075,.046),vec3(.235,.128,.082),fract(s2*.29))*mix(vec3(1.),t,.7)*(.86+.24*h21(floor(rb)+s1))*(1.-.35*jt*tf);trim=col*1.25;gRo=.9;}
 else if(ty<2.5&&(ty<1.5||ck<.5)){float b=step(.45,fract(s1*.137));vec2 q=sc*(b>.5?.42:.55);vec3 t=texture(fA,vec3(q,2.+b)).rgb;tn=texture(fN,vec3(q,2.+b)).rgb;vec3 a0=textureLod(fA,vec3(q,2.+b),9.).rgb;vec3 w0=mix(vec3(lum),wall,.66)*.66;if(lum>.42)w0*=.82;col=w0*clamp(mix(vec3(dot(t,vec3(.333))/dot(a0,vec3(.333))),t/a0,.3)*tf+1.-tf,.3,1.9)*(.9+.2*vn(sc*.5));trim=fract(s2*.31)>.5?vec3(.50,.45,.37):fract(s2*.31)>.2?vec3(.36,.335,.30):col*.9;gRo=.88;}
 else if(ty<2.5){vec3 t=texture(fA,vec3(sc*.42,1.)).rgb*2.;tn=texture(fN,vec3(sc*.42,1.)).rgb;col=mix(vec3(.60,.57,.50),vec3(.34,.36,.36),step(.6,fract(s2*.19)))*mix(vec3(1.),t,.35);if(fract(s2*.19)>.88)col=vec3(.045,.05,.05);trim=col*1.06;float cp=min(m.x,bw-m.x);col*=1.-.38*smoothstep(.20,.26,cp)*step(cp,.34);float flu=smoothstep(.35,.5,abs(fract(m.x/.075)-.5));col*=1.-.25*flu*step(cp,.18)*tf;gRo=.6;}
 else if(ty<3.5){float bk=step(.62,ck);vec3 t=texture(fA,vec3(sc*.3,4.)).rgb/vec3(.23,.145,.08);tn=texture(fN,vec3(sc*.3,4.)).rgb;vec3 bs=mix(vec3(.50,.45,.365),vec3(.40,.375,.335),fract(s2*.53));if(bk>.5){t=texture(fA,vec3(sc*.42,3.)).rgb;t/=textureLod(fA,vec3(.5,.5,3.),9.).rgb;tn=texture(fN,vec3(sc*.42,3.)).rgb;bs=mix(vec3(.30,.17,.11),vec3(.42,.32,.21),fract(s2*.71));}col=bs*mix(vec3(1.),vec3(dot(t,vec3(.333))),.55*tf+.1);vec2 rb=vec2(u/1.2+.5*mod(floor(v/.62),2.),v/.62);vec2 re=min(fract(rb),1.-fract(rb))*vec2(1.2,.62);col*=(1.-bk)*(.90+.16*h21(floor(rb)+s2))*(1.-.4*(1.-smoothstep(.006,.016+fw.x,min(re.x,re.y)))*tf)+bk;trim=bs*1.05;
  float inw=bx(m.x,R.x,R.y,fw.x)*step(fh,v)*step(v,Ht-fh*1.2);vec3 spn=fract(s1*.61)>.5?bs*.42:vec3(.075,.085,.085);col=mix(col,spn*(.85+.3*bx(fract(m.y/fh+.1),.1,.3,.02)),inw*.9);gAo*=1.-.22*inw;gRo=mix(.86,.55,inw);}
 else if(ty>6.5){vec3 t=texture(fA,vec3(sc*.3,4.)).rgb/vec3(.23,.145,.08);col=(fract(s1*.17)>.62?vec3(.07,.065,.058):fract(s1*.17)>.3?vec3(.52,.50,.455):vec3(.33,.325,.31))*mix(1.,dot(t,vec3(.333)),.35);col*=1.-.3*(1.-smoothstep(.01,.03+fw.y,abs(m.y-.1)))*tf;trim=col;gRo=.62;}
 else
#endif
 if(ty<.5){vec2 q=sc*.55;vec3 t=texture(fA,vec3(q,0.)).rgb*2.;tn=texture(fN,vec3(q,0.)).rgb;float shg=step(.8,fract(s2*.077))*(1.-bay);
   float r=.14,ly=v/r,lf=fract(ly),lw=fwidth(ly);lap=bx(lf,.88,1.02,lw*.5+.02)*smoothstep(.9,.35,lw);float bj=h21(vec2(floor(ly),floor(u/3.7+h21(vec2(floor(ly),s1))*9.)));col=wall*mix(vec3(1.),t,.6)*(.95+.09*bj);
   if(shg>.5){float sx=u/.16+.37*floor(ly);float sj=smoothstep(.93,1.,fract(sx));col=mix(vec3(.17,.125,.09),wall*.6,.35)*(.7+.6*h21(vec2(floor(sx),floor(ly))))*(1.-.5*sj*tf);}
   float lt=smoothstep(75.,22.,dist)*smoothstep(.9,.35,lw);col*=1.-.42*lap*lt;gN=normalize(gN+vec3(0.,-.22,0.)*lt*smoothstep(0.,.8,lf)*.6+vec3(0.,.5,0.)*lap*lt*0.);gRo=.62;}
 else if(ty<2.5){vec3 t=texture(fA,vec3(sc*.42,1.)).rgb*2.;tn=texture(fN,vec3(sc*.42,1.)).rgb;col=wall*mix(vec3(1.),t,.8);}
 else if(ty>4.5&&ty<5.5){float b=step(.5,fract(s1*.137));vec2 q=sc*(b>.5?.42:.55);vec3 t=texture(fA,vec3(q,2.+b)).rgb;tn=texture(fN,vec3(q,2.+b)).rgb;vec3 far_=texture(fA,vec3(q,2.+b),4.).rgb;col=mix(t,far_,1.-tf)*mix(vec3(1.),vec3(1.05,.72,.60),fract(s2*.43))*.95;if(fract(s2*.093)<.22)col=wall*dot(t,vec3(1.5));}
 else{vec3 t=texture(fA,vec3(sc*.3,4.)).rgb*2.;tn=texture(fN,vec3(sc*.3,4.)).rgb;col=mix(vec3(.50,.47,.42),wall*.8,.4)*(fract(s1*.17)>.6?.5:1.)*mix(vec3(1.),t,.5);if(ty>3.5&&ty<4.5){float fin=1.-bx(mod(u,bw),.05,bw-.05,fw.x);vec3 sp=fract(s1*.23)>.6?vec3(.07,.11,.12):fract(s1*.23)>.3?vec3(.05,.075,.11):vec3(.09,.095,.10);col=mix(sp,vec3(.34,.35,.36),fin);gGl=(1.-fin)*.85;gMe=.7;gRo=mix(.08,.35,fin);vec2 w2=(vec2(rnd,rnd2)-.5)*.016;gN=normalize(Nw+(1.-fin)*(Tn*w2.x+vec3(0.,w2.y,0.)));}}
 if(ty<3.5||ty>4.5)gN=normalize(gN+(Tn*(tn.x*2.-1.)+vec3(0.,tn.y*2.-1.,0.))*.9*tf);if(ty>.5&&(ty<3.5||ty>4.5&&ty<6.5))gRo=mix(.88,tn.z,.4*tf);
 // zemin kat kaplaması + cumba göğüs panelleri
 #ifndef NY
 if(ty<1.5){float zk=fract(s1*.23+s2*.11);if(bay<.5&&fr>.5&&v<fh-.02&&zk>.35){vec3 zc;if(zk>.72){vec2 q=vec2(u,v)*.55;zc=texture(fA,vec3(q,2.)).rgb*mix(vec3(1.),trim*1.4,.25);}else{vec2 rb=vec2(u/.62+.5*mod(floor(v/.31),2.),v/.31);vec2 re=min(fract(rb),1.-fract(rb))*vec2(.62,.31);float jt=1.-smoothstep(.008,.022,min(re.x,re.y));zc=mix(wall*.62,trim*.62,step(.55,zk))*(.9+.16*h21(floor(rb)))*(1.-.5*jt*tf);}col=mix(zc,col,.0);}
  if(bay>.5&&L>.5){vec2 a0=vec2(.12,.13),b0=vec2(L-.12,.66);float pn=bx(u,a0.x,b0.x,fw.x)*bx(m.y,a0.y,b0.y,fw.y);vec2 pb=bev(vec2(u,m.y),a0,b0,.05);col=mix(col,trim*.94,pn*step(.3,fract(s2*.57)));gN=normalize(gN+(Tn*pb.x+vec3(0.,pb.y,0.))*.9*tf);float fl=1.-smoothstep(.0,.02,abs(length(vec2(fract((u-a0.x)/(b0.x-a0.x)*max(1.,floor(L/.8+.5)))-.5,(m.y-.395)*1.4))-.17));col*=1.-.38*fl*pn*tf*step(.5,fract(s1*.41));float ed=1.-bx(u,.09,L-.09,fw.x);col=mix(col,trim,ed*.9);}}
 
#endif
 // kat hizası silmesi
 float belt=0.;if(ty<2.5&&bay<.5){float by=m.y;belt=bx(by,-.01,.16,fw.y)*step(.5,id.y)*step(v,Ht-1.);if(ty>.5)belt*=step(.4,fract(s1*.29));col=mix(col,trim*.95,belt*fr);gN=normalize(gN+vec3(0.,1.,0.)*(smoothstep(.10,.16,by)-smoothstep(.05,0.,by))*belt*.8*tf*fr);}
 // kir: denizlik altı akıntısı, zemin sıçraması, saçak altı
 float un=K>.5&&K<1.5?bx(P.x,R.x-.1,R.y+.1,.12)*smoothstep(R.z-1.1,R.z-.05,P.y)*step(P.y,R.z):0.;float stv=vn(vec2(u*5.+s1,v*.35));
 col*=1.-.30*un*smoothstep(.45,.9,stv);col*=.86+.24*dirt;col*=1.-.16*smoothstep(.55,.9,vn(vec2(u*1.7+s2,v*.16)))*smoothstep(Ht-7.,Ht,v);
 gAo*=mix(.55,1.,smoothstep(-.9,1.1,v))*mix(1.,.72,smoothstep(Ht-1.9,Ht-.7,v)*step(ty,2.5)*fr);
 // ---- açıklık
 if(K>.5){
  float a=bx(P.x,R.x,R.y,fw.x)*bx(P.y,R.z,R.w,fw.y);
  // pervaz
  if(cas>.01){float c=bx(P.x,R.x-cas,R.y+cas,fw.x)*bx(P.y,R.z-cas*.9,R.w+cas*1.4,fw.y);col=mix(col,trim*(.86+.2*dirt),c);gN=normalize(mix(gN,Nw,c*.9)+c*tf*.7*(Tn*bev(P,vec2(R.x-cas,R.z-cas*.9),vec2(R.y+cas,R.w+cas*1.4),.03).x+vec3(0.,bev(P,vec2(R.x-cas,R.z-cas*.9),vec2(R.y+cas,R.w+cas*1.4),.03).y,0.)));gRo=mix(gRo,.55,c);
   float dO=max(max(R.x-cas-P.x,P.x-R.y-cas),max(R.z-cas-P.y,P.y-R.w-cas*1.4));gAo*=1.-.35*(1.-smoothstep(0.,.07,dO))*step(0.,dO)*tf;}
  if(a>.003){
   vec3 V=normalize(vWp-cameraPosition);float vz=max(.10,-dot(V,Nw));vec2 sl=vec2(dot(V,Tn),V.y)/vz;float dd=D*smoothstep(320.,170.,dist);vec2 q=P+sl*dd;vec3 oc,on=Nw;float oro=.6,osh=1.;float me=0.,gl=0.;vec3 em=vec3(0.);
   vec2 ex=vec2(sl.x>0.?R.y-P.x:R.x-P.x,sl.y>0.?R.w-P.y:R.z-P.y)/(sl+vec2(1e-5));float hit=max(0.,min(ex.x,ex.y));
   vec3 rev=(cas>.01?trim:ty>4.5&&ty<5.5?col*.9:col);
   if(hit<dd){on=ex.x<ex.y?-sign(sl.x)*Tn:vec3(0.,-sign(sl.y),0.);oc=rev*.85;oro=.7;gAo*=mix(.9,.5,hit/max(dd,.01));}
   else{
    // güneş sövenin arkasında mı?
    float sz=dot(uSun,Nw);if(sz>.02&&dd>.02){vec2 ls=q+vec2(dot(uSun,Tn),uSun.y)/sz*dd;osh=bx(ls.x,R.x,R.y,.02+fw.x)*bx(ls.y,R.z,R.w,.02+fw.y);}
    vec2 e=min(q-R.xz,R.yw-q);float ed=min(e.x,e.y);gAo*=mix(.62,1.,smoothstep(0.,.25,ed+.03));
    if(K>1.5&&K<2.5){ // garaj: seksiyonel panel
      float pw=.66,ph=.52;vec2 g=vec2(mod(q.x-R.x,pw),mod(q.y,ph));vec2 bb=bev(g,vec2(.07,.07),vec2(pw-.07,ph-.07),.035);float gv=smoothstep(.025,.0,min(g.y,ph-g.y));
      oc=(fract(s2*.7)>.45?vec3(.60,.585,.55):fract(s2*.7)>.2?wall*.55:vec3(.16,.09,.05))*(1.-.55*gv*tf)*(.82+.3*dirt);on=normalize(Nw+(Tn*bb.x+vec3(0.,bb.y,0.))*.55*tf);oro=.5;
      if(q.y>1.56&&q.y<2.08&&fract(s1*.53)>.5){float gg=bx(g.x,.1,pw-.1,fw.x)*bx(g.y,.1,ph-.1,fw.y);oc=mix(oc,vec3(.02),gg);gl=gg;oro=mix(oro,.08,gg);}
    }else if(K>2.5&&K<3.5){ // kapı + üst ışıklık + yan aydınlık
      float w=R.y-R.x;vec2 g=vec2(q.x-R.x,q.y);vec3 dc=fract(s1*.3)>.7?vec3(.13,.02,.018):fract(s1*.3)>.4?vec3(.10,.052,.026):fract(s1*.3)>.2?vec3(.022,.035,.055):vec3(.025,.05,.04);
      float tr=step(2.28,g.y);vec2 p1=vec2(mod(g.x-.09,(w-.18)*.5),g.y);float hw=(w-.18)*.5;vec2 bl=bev(p1,vec2(.07,.15),vec2(hw-.07,.85),.03)+bev(p1,vec2(.07,.98),vec2(hw-.07,2.02),.03);oc=dc*(.8+.4*dirt);on=normalize(Nw+(Tn*bl.x+vec3(0.,bl.y,0.))*.6*tf);oro=.32;
      float upg=bx(p1.x,.09,hw-.09,fw.x)*bx(p1.y,1.02,1.98,fw.y)*step(.5,fract(s2*.37));float tg=bx(g.x,.08,w-.08,fw.x)*bx(g.y,2.34,2.86,fw.y);gl=max(upg,tg);vec3 gi=vec3(.02,.02,.022);oc=mix(oc,gi,gl);oc=mix(oc,trim*.8,bx(g.y,2.2,2.32,fw.y)+(1.-bx(g.x,.05,w-.05,fw.x)));oro=mix(oro,.07,gl);em+=gl*uNight*vec3(1.,.66,.32)*.9;
      float kn=1.-smoothstep(.028,.034,length(g-vec2(w*.5+.07,1.02)));oc=mix(oc,vec3(.5,.36,.14),kn);
    }else if(K>4.5){oc=mix(vec3(.02),vec3(.10,.095,.09),smoothstep(.0,1.4,q.y-R.z));em+=uNight*vec3(.8,.85,.7)*.10;
    }else{ // cam: kanat çerçevesi, kayıtlar, oda
      vec2 sz2=R.yw-R.xz;vec2 g=q-R.xz;float fm=1.-bx(g.x,sash,sz2.x-sash,fw.x)*bx(g.y,sash,sz2.y-sash*1.2,fw.y);
      float st=(1.-lod);float up=step(sz2.y*.5,g.y);if(rail>.5)fm=max(fm,bx(g.y,sz2.y*.5-.03,sz2.y*.5+.03,fw.y)*mix(1.,.5,lod));
      if(vm>.5){float c=sz2.x/(vm+1.),h=abs(fract(g.x/c-.5)-.5)*c;fm=max(fm,(1.-smoothstep(.028-fw.x*.5,.028+fw.x,h))*step(c*.5,g.x)*step(g.x,sz2.x-c*.5)*st);}
      if(hm>.5){float c=sz2.y/(hm+1.),h=abs(fract(g.y/c-.5)-.5)*c;fm=max(fm,(1.-smoothstep(.022-fw.y*.5,.022+fw.y,h))*step(c*.5,g.y)*step(g.y,sz2.y-c*.5)*st);}
      if(sash<.001)fm=0.;
      vec3 fc=ty<2.5?(fract(s2*.47)>.25?vec3(.62,.61,.58):vec3(.05,.05,.05)):K>3.5||ty>4.5?vec3(.035,.04,.04):vec3(.09,.085,.08);
      vec2 bb=bev(g,vec2(0.),sz2,.04);on=normalize(Nw+fm*tf*.4*(Tn*-bb.x+vec3(0.,-bb.y,0.)));
      // oda (iç mekân haritalama)
      vec2 rp=vec2(K>3.5?g.x:P.x+sl.x*dd,q.y);float rw=K>3.5?sz2.x:bw,rh=fh-.25,rz=K>3.5?7.:4.2;vec2 e2=vec2(sl.x>0.?rw-rp.x:-rp.x,sl.y>0.?rh-rp.y:-rp.y)/(sl+1e-5);float tt=clamp(min(e2.x,e2.y),0.,rz);vec2 hp=rp+sl*tt;
      vec3 rc=mix(vec3(.46,.42,.35),pal(rnd*24.+s1),.4);vec3 inn=e2.y<=tt+.001?(sl.y>0.?vec3(.55):vec3(.20,.12,.07)):rc;
      if(tt>=rz-.01){float pic=bx(hp.x,rw*.3,rw*.62,.02)*bx(hp.y,1.3,2.,.02);inn=mix(inn,pal(rnd2*24.)*.35,pic);float fur=step(hp.y,.75+.35*step(.5,fract(hp.x*.6+rnd)));inn=mix(inn,vec3(.09,.07,.06)*(1.+rnd2),fur);if(K>3.5){float sh=step(.12,fract(hp.y/.42))*bx(hp.x,.2,rw-.2,.02);vec3 it=.5+.5*cos(6.28*(h21(floor(hp/vec2(.13,.42))+s2)+vec3(0.,.3,.6)));inn=mix(inn*.4,it*it*.5,sh*step(hp.y,2.2));}}
      float day=.62*exp(-tt*.36)+.05;vec3 room=inn*day;
      if(K>3.5){ // vitrin: ışıklı dükkân içi, öndeki sergi düzlemi
       float vk=fract(rnd*7.31),ld=1.-lod;vec2 dq=g+sl*.62;vec3 shw=vec3(0.);float ms=0.,lit=exp(-length((hp-vec2(rw*.5,2.9))*vec2(.5,1.))*.5)*1.25+.25;room=inn*lit*.95;
       float lam=smoothstep(.11,.07,length(vec2(fract((g.x+sl.x*2.4)/1.1)-.5,(g.y+sl.y*2.4-2.05)/1.1)));room=mix(room,vec3(2.6,1.9,1.1),lam);
       if(vk<.42){float cw=.82,ci=floor(dq.x/cw);vec2 b=vec2((fract(dq.x/cw)-.5)*cw,dq.y-.12);float h1=h21(vec2(ci,s2+rnd)),h2=h21(vec2(ci+9.,s1));vec3 c1=pal(h1*24.)*.9,c2=h2>.5?vec3(.05,.06,.10):pal(h2*48.)*.6;if(h1>.7)c1=vec3(.55,.05,.07);else if(h1<.2)c1=vec3(.06,.18,.36);float ax=abs(b.x);
        float leg=step(.06,b.y)*step(b.y,.86)*smoothstep(.13,.115,ax)*mix(smoothstep(.008,.02,ax),1.,step(.5,h2)),tor=step(.8,b.y)*step(b.y,1.42)*smoothstep(.0,.012,.155+.06*smoothstep(.95,1.35,b.y)-.10*smoothstep(1.36,1.43,b.y)-ax),arm=step(.78,b.y)*step(b.y,1.34)*bx(ax,.2,.265,.008),hd=smoothstep(.01,-.01,length(vec2(b.x,(b.y-1.58)*.82))-.092),nk=step(1.38,b.y)*step(b.y,1.53)*step(ax,.045);
        shw=mix(c2,c1,step(.82,b.y));shw=mix(shw,vec3(.62,.58,.53),max(hd,nk));shw*=.75+.5*smoothstep(.2,-.15,b.x)+.15*sin(b.x*60.)*step(b.y,1.4)*ld;ms=max(max(max(leg,tor),arm),max(hd,nk))*step(.12,h1)*step(.1,fract(dq.x/cw))*step(fract(dq.x/cw),.9);
        float pl=step(dq.y,.14);shw=mix(shw,vec3(.5,.48,.44),pl);ms=max(ms,pl);}
       else if(vk<.72){float sh2=step(dq.y,1.18);vec2 c0=vec2(dq.x/.17,dq.y/.38);vec2 ci=floor(c0),cf=fract(c0);float h1=h21(ci+s2);vec3 pc=h1>.8?vec3(.62,.10,.03):h1>.6?vec3(.70,.42,.05):h1>.42?vec3(.14,.34,.05):h1>.22?vec3(.45,.24,.10):vec3(.62,.58,.48);shw=mix(vec3(.20,.12,.065),pc*(.7+.6*cf.y),step(.1,cf.x)*step(.12,cf.y)*smoothstep(.78,.7,cf.y+.25*abs(cf.x-.55)));ms=sh2;}
       else{float pi=floor(dq.x/1.15);vec2 b=vec2(fract(dq.x/1.15)*1.15,dq.y);float h1=h21(vec2(pi,s1)),in2=bx(b.x,.16,.98,.01)*bx(b.y,.45,1.6,.01);vec3 pc=h1>.66?vec3(.66,.05,.05):h1>.33?vec3(.75,.58,.10):vec3(.07,.22,.42);float ci=smoothstep(.02,.0,length(b-vec2(.57,1.1))-.24);shw=mix(pc,vec3(.85,.83,.78),max(ci,bx(b.y,.55,.72,.01)*bx(b.x,.26,.88,.01)));ms=in2*step(.3,fract(h1*5.3));}
       room=mix(room,shw*(.55+.5*smoothstep(0.,2.2,dq.y)),ms*step(0.,dq.x)*step(dq.x,sz2.x));em+=(1.-fm)*room*(1.-uNight)*.5;if(ms>.5)inn=mix(inn,shw,ms);
      }
      // perde / stor
      vec2 cq=g+sl*.07;float cx=cq.x/sz2.x,cy=cq.y/sz2.y;float fold=.72+.28*sin(cq.x*46.+3.*sin(cq.x*9.+rnd*20.)),cu=0.;vec3 cc=vec3(.62,.59,.53);
      if(ty<2.5&&K<1.5){if(rnd2<.34){cu=step(mix(.5,.86,rnd),abs(cx-.5)*2.+.03*sin(cy*5.));}else if(rnd2<.55){cu=.55+.3*fold;}else if(rnd2<.78){cu=step(1.-rnd*.75,cy);fold=.92+.08*sin(cq.y*70.);cc=vec3(.60,.56,.46);}}
      else if(ty<4.5&&K<1.5&&rnd2>.6){cu=step(1.-rnd,cy)*.8;fold=.8+.2*sin(cq.y*90.*st);cc=vec3(.45);}
      cc*=.55+.45*step(.3,fract(rnd*7.));room=mix(room,cc*mix(fold,.85,lod)*.42,cu);
      vec3 gc=room;if(ty>3.5&&ty<4.5){vec3 tint=fract(s1*.23)>.6?vec3(.20,.31,.34):fract(s1*.23)>.3?vec3(.15,.21,.29):vec3(.28,.29,.29);gc=mix(room*.5,tint*.6,.75);me=.7;}
      float lt=step(1.-(ty>2.5&&ty<4.5?.32:.40),rnd);if(K>3.5)lt=step(.2,rnd);vec3 lc=mix(vec3(1.,.60,.27),vec3(.85,.92,1.),step(.6,rnd2)*(ty>2.5?.9:.2));
      em+=(1.-fm)*lt*uNight*lc*mix(inn*(1.5*exp(-tt*.12)),cc*fold*.75,cu)*(ty>3.5&&ty<4.5?.55:ty>4.5?.5:.85)*(.55+.45*exp(-2.5*length((hp-vec2(rw*.5,rh))/vec2(rw,rh))))*mix(1.,.8,lod);
      gl=1.-fm;oc=mix(fc*(.85+.2*dirt),gc,gl);oro=mix(.5,.045+.03*rnd,gl);me*=gl;
      vec2 wv=(vec2(vn(q*1.3+rnd*40.),vn(q*1.3+rnd2*40.+9.))-.5)*.014+(vec2(rnd,h21(vec2(rnd2,up)))-.5)*.022;on=normalize(on+gl*(1.-lod*.7)*(Tn*wv.x+vec3(0.,wv.y,0.)));
    }}
   col=mix(col,oc,a);gN=normalize(mix(gN,on,a));gRo=mix(gRo,oro,a);gMe=mix(gMe,me,a);gGl=mix(gGl,gl,a);gSh=mix(1.,osh,a);gEm+=em*a;
  }
  if(K>3.5&&K<4.5){float nn=max(1.,floor(L/4.2+.5)),sid=floor(u/(L/nn));float sg=bx(v,2.98,3.52,fw.y)*bx(P.x,.3,L/nn-.3,fw.x);float hu=h21(vec2(sid,s1));vec3 sc2=hu>.6?vec3(.05,.06,.07):hu>.35?vec3(.55,.52,.45):hu>.2?vec3(.22,.04,.03):vec3(.03,.10,.09);float sw=L/nn,tx=(P.x-sw*.5)/min(sw-.7,3.5)+.5;if(dot(Tn,cross(vec3(0.,1.,0.),Nw))<0.)tx=1.-tx;float ti=floor(h21(vec2(sid+3.,s2+s1*.7))*32.);vec2 tg2=vec2(tx,(v-3.03)/.44);float letr=textureGrad(fA,vec3((mod(ti,2.)+clamp(tx,.01,.99))*.5,(floor(ti*.5)+1.-clamp(tg2.y,.02,.98))/16.,5.),vec2(dFdx(u),0.)/8.,vec2(dFdy(u),0.)/8.).r*step(0.,tx)*step(tx,1.)*step(0.,tg2.y)*step(tg2.y,1.);
   col=mix(col,sc2,sg);gRo=mix(gRo,.45,sg);vec3 lcx=hu>.35&&hu<.6?vec3(.05):vec3(.75,.72,.62);col=mix(col,lcx,sg*letr);gEm+=sg*uNight*(letr*lcx*1.4+sc2*.4);}
 }
 gEm+=col*uNight*vec3(1.,.6,.3)*.38*exp(-max(v,0.)*.16)*fr*(1.-gGl);
}
diffuseColor.rgb=clamp(col,0.,1.);gEm=clamp(gEm,0.,8.);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRo;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gMe;')
      .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize((viewMatrix*vec4(gN,0.)).xyz);vec3 nonPerturbedNormal=normalize((viewMatrix*vec4(Nw,0.)).xyz);float faceDirection=1.;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=gEm;')
      .replace('#include <aomap_fragment>', `
{ // söve gölgesi, temas karartması, camda karşı cephe yansıması
 reflectedLight.directDiffuse*=gSh*mix(1.,.45,gGl)*mix(1.,gAo,.45);reflectedLight.directSpecular*=gSh;reflectedLight.indirectDiffuse*=gAo;
 vec3 rv=reflect(normalize(vWp-cameraPosition),gN);float hz=.30+.16*h11(floor(vWp.x*.06+rv.x*7.)+floor(vWp.z*.06+rv.z*7.)*3.)-min(.45,max(0.,vA.y-8.)*.012);float oc=smoothstep(hz-.012,hz+.012,rv.y);
 reflectedLight.indirectSpecular*=mix(mix(1.,gAo,.7),mix(.22,1.,oc),gGl);
 if(gGl>.02){vec3 vd=normalize(cameraPosition-vWp);vec4 pr=probe(vWp,rv,.0);float nv=clamp(dot(vd,gN),0.,1.),F=pow(1.-nv,5.);vec3 f0=mix(vec3(.13),clamp(col*2.2,vec3(.18),vec3(.5)),gMe/.7);reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular,min(pr.rgb,vec3(9.))*(f0+(1.-f0)*F)*mix(.35,1.,gSh*.5+.5),gGl*pr.a);}}`);
  });
}
