import * as THREE from 'three';
import { A, skin } from './assets.js';
// 森の顔の肌。1体ずつ、骨ばり・ふくれ・しわ・腐り・色がちがう。元の頭の形は1つで、シェーダーの中で形をゆがめる
const WARP = `uniform vec4 fS;uniform float fI;
 vec3 warp(vec3 p){vec3 e=vec3(abs(p.x)-.279,p.y+.116,p.z-.209);float m=smoothstep(.030,.17,dot(e,e))*smoothstep(-1.1,-.72,p.y+max(0.,p.z)*.6),ax=abs(p.x);vec3 d=vec3(0.),o=vec3(p.x,0.,p.z)/max(.2,length(p.xz));
  d.x+=p.x*fS.y*.15*(1.-.4*p.y); /* 顔の幅 */
  d-=o*fS.x*(.13*exp(-((ax-.45)*(ax-.45)/.035+(p.y+.47)*(p.y+.47)/.05))+.10*exp(-((ax-.62)*(ax-.62)/.03+(p.y-.22)*(p.y-.22)/.09)))*smoothstep(-.25,.1,p.z); /* こけた頬とこめかみ */
  d.y+=fS.z*.24*smoothstep(.15,1.05,p.y);d.xz+=p.xz*fS.z*-.08*smoothstep(.2,1.,p.y); /* 頭の長さ */
  d+=fS.w*.075*vec3(sin(p.y*2.7+fI)+.5*sin(p.y*5.1+fI*3.),sin(p.x*3.3+fI*2.),sin(p.y*3.6+p.x*2.9+fI*1.7)); /* 左右のゆがみ */
  return d*m;}`;
const N3 = `float hh(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
 float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
// A: しわ, 腐り, 血管, ぬれ
const FH = `uniform vec4 fA;uniform vec3 fT;uniform float fJ;varying float vD;float crease,rot;${N3}
 float cr(float x){x=1.-abs(sin(x));x*=x;return x*x;}
 float folds(vec3 p,float n){vec3 e=vec3(abs(p.x)-.279,p.y+.116,p.z-.209);float r=length(e),f=smoothstep(-.05,.25,p.z),k=n3(p*vec3(5.,11.,5.)+fJ),b=smoothstep(.30,.62,n3(p*vec3(4.,7.,4.)+fJ*2.));
  float a=cr(p.y*31.+n*4.+k*2.6)*b*smoothstep(.10,.28,p.y)*(1.-smoothstep(.50,.72,p.y))*f*(1.-smoothstep(.3,.52,abs(p.x))); /* ひたい */
  a+=.7*cr(r*66.+n*3.+k*2.)*exp(-(r-.25)*(r-.25)/.0035)*(.12+.88*b)*.8; /* 目のまわり */
  a+=.55*cr(atan(p.x,p.y+.74)*15.+n*3.+k)*exp(-(length(p.xy-vec2(0.,-.74))-.25)*(length(p.xy-vec2(0.,-.74))-.25)/.004)*f*b; /* 口のまわり */
  a+=.5*cr(p.x*17.+p.y*9.*sign(p.x)+n*4.+k*2.)*b*smoothstep(.38,.6,abs(p.x))*smoothstep(.2,-.1,p.y);return a;}
 float rt(vec3 p){return n3(p*2.9+fJ*3.)*.62+n3(p*9.+fJ)*.26+n3(p*27.)*.12+fA.y*.12-.12;}
 float hgt(vec3 p){float n=n3(p*3.1+fJ);return (n3(p*58.)+.6*n3(p*31.))*.0016+n3(p*9.)*.004-folds(p,n)*.0058*fA.x-smoothstep(.55,.66,rt(p))*(.004+.005*n3(p*24.));}`;
const COLOR = `if(part<.5){vec3 p=vR;float n=n3(p*3.1+fJ),m=n3(p*1.7+fJ*2.),q=n3(p*15.);
  diffuseColor.rgb*=fT*(.90+.20*m)*(.94+.12*n3(p*41.));
  diffuseColor.rgb*=mix(vec3(1.),vec3(.86,.79,.84),smoothstep(.50,.78,n3(p*2.3+fJ*5.))*.7); /* うっ血 */
  crease=vD<16.?clamp(folds(p,n),0.,1.)*fA.x:0.;diffuseColor.rgb*=1.-vec3(.26,.32,.34)*crease;
  float v=1.-abs(n3(p*vec3(5.2,3.4,5.2)+n*1.6+fJ)*2.-1.);v=smoothstep(.95,1.,v)*smoothstep(.45,.65,n3(p*1.9+fJ*7.));diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.70,.77,.86),v*fA.z);
  float z=rt(p);rot=smoothstep(.56,.70,z);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.62,.52,.36),smoothstep(.44,.58,z)*(1.-rot)*.8);diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.055,.050,.030),vec3(.11,.12,.05),q)*(.5+.9*n3(p*52.)),rot*.85);}`;
// 苔: 首のほうと横顔・後ろから、まだらに広がる。目と口のまわり、あごの正面は空けておく（眉やひげに見せない）
const MH = `uniform sampler2D tM;uniform vec3 fM;float moss;vec3 t3(sampler2D t,float s){return texture2D(t,vR.zy*s+fM.xy).rgb*tw.x+texture2D(t,vR.xz*s+fM.yx).rgb*tw.y+texture2D(t,vR.xy*s+fM.xy+.4).rgb*tw.z;}`;
const MOSS = `moss=0.;if(part<.5){vec3 p=vR;float n=t3(pT,.40).g*.60+t3(pT,1.5).g*.28+t3(tM,2.2).g*.35,s=smoothstep(.34,.74,abs(p.x)+max(0.,-p.z)*.7),h=smoothstep(.30,-.85,p.y),e=smoothstep(.30,.48,length(vec3(abs(p.x)-.279,p.y+.116,(p.z-.209)*.5))),w=p.z>0.?smoothstep(.85,1.3,length((p.xy-vec2(0.,-.70))/vec2(.44,.42))):1.,f=1.-smoothstep(-.05,.35,p.z)*smoothstep(-.2,.05,p.y)*(1.-.5*smoothstep(.35,.6,abs(p.x)));
  float a=(n-.47+s*(.15+.42*h)+fM.z)*e*w*f;moss=smoothstep(.10,.24,a);vec3 g1=t3(tM,3.1);float gl=dot(g1,vec3(.33));vec3 mc=mix(vec3(.24,.32,.08),vec3(.50,.60,.17),smoothstep(.3,.75,t3(pT,2.6).r))*(gl*3.4+.22);
  diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.74,.80,.55),smoothstep(0.,.14,a));diffuseColor.rgb=mix(diffuseColor.rgb,mc,moss*.94);}`; // 縁は、うすい緑のしみから、だんだん厚くなる
export function flesh(i, low, neck) {
  const sil = { value: 0 }, flat = (s) => { s.uniforms.sil = sil; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float sil;').replace('#include <opaque_fragment>', 'outgoingLight=mix(outgoingLight,vec3(.012,.017,.018),sil);\n#include <opaque_fragment>'); }; /* sil 1: 光を受けない、まっ黒な影 */ const R = (k) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); }, k = i % 4, u = {
    fS: { value: new THREE.Vector4([.0, .22, .12, -.12][k] + R(1) * .1, [-.04, -.14, .04, .2][k] + (R(2) - .5) * .16, [.05, .2, -.08, -.03][k] + (R(3) - .5) * .16, .08 + R(4) * .1) /* 個体差は、見くらべて分かるくらいに */ },
    fA: { value: new THREE.Vector4([.3, 1, .6, .15][k] + R(5) * .2, [-.5, .15, .85, -.2][k] + R(6) * .25, [.45, .3, .3, .8][k], [.6, .1, .3, .9][k]) },
    fT: { value: new THREE.Color(...[[1.03, 1.0, .96], [.95, .89, .79], [.86, .88, .78], [.98, .93, .94]][k]).multiplyScalar(.9 + R(7) * .2) }, fI: { value: i * 2.37 }, fJ: { value: i * 5.13 % 37 }, tM: { value: A.grass }, fM: { value: new THREE.Vector3(R(8), R(9), -.02 + R(10) * .10) } };
  const tint = 'diffuseColor.rgb*=mix(vec3(1.),fT,.9);', m = skin({ key: 'flesh' + (low ? 'L' : '') + (neck ? 'N' : ''), flesh: 1, uniforms: { ...u, ...(neck?.uniforms || {}) }, fhead: (neck?.fhead || '') + (neck || low ? 'uniform vec3 fT;' : FH) + (neck ? '' : MH), color: neck ? tint + neck.color : (low ? tint : COLOR) + MOSS, rough: neck ? '' : low ? 'roughnessFactor=mix(roughnessFactor,.97,moss);' : 'if(part<.5)roughnessFactor=mix(mix(mix(roughnessFactor+.10,roughnessFactor*.72,fA.w),.9,max(rot*.8,crease*.4)),.97,moss);' });
  m.userData.sil = sil; if (neck) { const f = m.onBeforeCompile; m.onBeforeCompile = (s) => { f(s); flat(s); }; return m; }
  const bend = (s) => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed+=warp(rest);'); }, f = m.onBeforeCompile;
  m.onBeforeCompile = (s) => { f(s); flat(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vD;' + WARP).replace('#include <defaultnormal_vertex>', '{vec3 a=warp(rest),n=objectNormal;const float e=.02;objectNormal=normalize(n-vec3(dot(warp(rest+vec3(e,0,0))-a,n),dot(warp(rest+vec3(0,e,0))-a,n),dot(warp(rest+vec3(0,0,e))-a,n))/e);}\n#include <defaultnormal_vertex>').replace('#include <fog_vertex>', '#include <fog_vertex>\nvD=-mvPosition.z;'); bend(s);
    if (!low) s.fragmentShader = s.fragmentShader.replace('#include <clearcoat_normal_fragment_begin>', `if(part<.5&&vD<11.){const float e=.006;float h=hgt(vR);vec3 g=vec3(hgt(vR+vec3(e,0,0))-h,hgt(vR+vec3(0,e,0))-h,hgt(vR+vec3(0,0,e))-h)/e;g-=rn*dot(g,rn);normal=normalize(normal-normalize(normalMatrix*g+1e-6)*min(length(g),.8)*(1.-smoothstep(6.,11.,vD))*.95*(1.-moss));vec3 mg=t3(tM,3.1);normal=normalize(normal+vec3(mg.r-mg.b-.05,mg.g-.22,0.)*2.2*moss);}\n#include <clearcoat_normal_fragment_begin>`)
      // 肉を通った光: 影との境が、にぶく赤い。うすい耳は、うしろから光がすける
      .replace('#include <lights_fragment_maps>', `#if NUM_DIR_LIGHTS > 0
      if(part<.5){vec3 L=directionalLights[0].direction,V=normalize(vViewPosition);float d=dot(normal,L);vec3 C=directionalLights[0].color*dapple()*diffuseColor.rgb;reflectedLight.directDiffuse+=C*vec3(.30,.13,.10)*smoothstep(-.5,.2,d)*(1.-smoothstep(.05,.65,d))*(1.-rot)*.20;reflectedLight.directDiffuse+=C*vec3(.75,.20,.09)*pow(saturate(dot(V,-normalize(L+normal*.35))),3.)*(.05+.7*smoothstep(.67,.76,abs(vR.x))*smoothstep(.22,.02,vR.y)*smoothstep(.1,-.1,vR.z))*.5;}
      #endif\n#include <lights_fragment_maps>`); };
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); d.customProgramCacheKey = () => 'fleshD'; d.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 rest;' + WARP); bend(s); };
  // ツタの肌。頭と同じゆがみをかける
  const v = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, side: THREE.DoubleSide, envMapIntensity: .6 }); v.customProgramCacheKey = () => 'fleshV'; v.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 rest;' + WARP); bend(s); flat(s); };
  return { m, d, v, slim: 1 + Math.min(0, u.fS.value.y) * .22 - Math.max(0, u.fS.value.x) * .10 };
}
