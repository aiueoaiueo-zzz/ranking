import * as THREE from 'three';
export const A = {};
const url = (n) => new URL('./assets/' + n, import.meta.url).href;
export async function loadAll(progress) {
  const names = ['plaster.jpg', 'plaster_n.jpg', 'fern.webp', 'dirt.jpg', 'dirt_n.jpg', 'grass.jpg', 'oak.jpg', 'oak_n.jpg', 'pine.jpg', 'leaf_pine.webp', 'leaf_ash.webp', 'far.webp', 'cloth.jpg', 'cloth_n.jpg', 'bark.webp'];
  let done = 0; const tick = (v) => { progress(++done / (names.length + 6)); return v; }, L = new THREE.TextureLoader(), get = (n, t) => fetch(url(n)).then((r) => { if (!r.ok) throw new Error(n); return r[t](); }).then(tick);
  const [hm, ej, cj, sj, bj, hj] = await Promise.all([get('head.json', 'json'), get('env.json', 'json'), get('crowd.json', 'json'), get('snow.json', 'json'), get('body.json', 'json'), get('hill.json', 'json'),
    ...names.map(async (n) => { const t = await L.loadAsync(url(n)); if (!/_n|bark/.test(n)) t.colorSpace = /^(plaster|cloth)/.test(n) ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; A[n.split('.')[0]] = t; tick(); })]);
  const buf = (b) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0)).buffer, hb = buf(hm.data), eb = buf(ej.data), em = ej.acc;
  const T = { float32: Float32Array, int8: Int8Array, int16: Int16Array, uint8: Uint8Array, uint16: Uint16Array, uint32: Uint32Array };
  { const b = buf(bj.data); A.body = { bones: bj.bones, parent: bj.parent, pos: bj.pos, skin: {}, cloth: {}, hand: {} }; for (const k in bj.acc) { const [o, n, t] = bj.acc[k], d = new T[t](b, o, n); A.body[k.slice(0, -1)][k.at(-1)] = k.endsWith('P') ? Float32Array.from(d, (v) => v * bj.q) : d; } }
  A.env = {}; for (const k in em) { const g = new THREE.BufferGeometry(); for (const a in em[k]) { const [o, n, t] = em[k][a], d = new T[t](eb, o, n); if (a === 'index') g.setIndex(new THREE.BufferAttribute(d, 1)); else g.setAttribute(a, new THREE.BufferAttribute(d, a === 'uv' ? 2 : 3, a === 'normal')); } A.env[k] = g; }
  const h = (k) => { const [o, n, t] = hm.acc[k]; return new T[t](hb, o, n); }, f = (k) => Float32Array.from(h(k), (v) => v * hm.q);
  const normals = (p, idx) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals(); return g; };
  const base = f('pos'), idx = h('idx'), hg = normals(base, idx), n0 = hg.attributes.normal.array; hg.morphTargetsRelative = true; hg.morphAttributes.position = []; hg.morphAttributes.normal = [];
  for (const m of hm.morphs) { const d = f('m_' + m), p = base.slice(); for (let i = 0; i < p.length; i++) p[i] += d[i]; const n = normals(p, idx).attributes.normal.array; for (let i = 0; i < n.length; i++) n[i] -= n0[i]; hg.morphAttributes.position.push(new THREE.BufferAttribute(d, 3)); hg.morphAttributes.normal.push(new THREE.BufferAttribute(n, 3)); }
  const lg = normals(f('lpos'), h('lidx'));
  A.shut = normals(f('shutP'), h('shutI')); A.open = normals(f('openP'), h('openI')); A.depth = hm.depth;
  for (const [g, k] of [[hg, 'info'], [lg, 'linfo'], [A.shut, 'shutF'], [A.open, 'openF']]) { g.setAttribute('info', new THREE.BufferAttribute(h(k), 4, true)); g.setAttribute('rest', g.attributes.position); g.setAttribute('restN', g.attributes.normal.clone()); g.computeBoundingSphere(); g.boundingSphere.radius *= 1.4; }
  A.head = hg; A.headLow = lg; A.eyes = hm.eyes;
  A.crowd = {}; for (const j of [cj, sj, hj]) { const cb = buf(j.data); for (const k in j.acc) { const [o, n, t] = j.acc[k], d = new T[t](cb, o, n), id = k.slice(0, -1), f = k.at(-1); (A.crowd[id] ||= {})[f] = 'PJSE'.includes(f) ? Float32Array.from(d, (v) => v * j.q) : f === 'N' ? Float32Array.from(d, (v) => v / 127) : f === 'I' ? d : d; } } for (const k in A.crowd) { const c = A.crowd[k]; c.F_ = c.F; c.F = c.I; c.I = c.F_; } A.crowdEyes = cj.eyes; A.snowEyes = sj.eyes; A.hillEyes = hj.eyes;
}

// 霧: 見上げるほど明るい空の色に溶ける。色と濃さは土地ごとに混ざる（fogNear=濃さ, fogFar=高い所の色を1つに詰めた値）
export const packRGB = (c) => Math.round(c.r * 255) * 65536 + Math.round(c.g * 255) * 256 + Math.round(c.b * 255);
export const fogGLSL = `vec3 unp(float f){return vec3(floor(f/65536.),floor(mod(f,65536.)/256.),mod(f,256.))/255.;}
vec3 skyFog(float y,vec3 lo,float hi){float k=smoothstep(.0,.62,y);return mix(lo,unp(hi),k*k*.9+smoothstep(-.12,.16,y)*.1);}`;
THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vFogP;\n#endif'; THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\nvFogP=mvPosition.xyz;\n#endif';
THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG\nuniform vec3 fogColor;uniform float fogNear,fogFar;varying vec3 vFogP;${fogGLSL}
 float dh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
 float dn(vec2 p,float n){vec2 i=mod(floor(p),n),j=mod(i+1.,n),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(dh(i),dh(vec2(j.x,i.y)),f.x),mix(dh(vec2(i.x,j.y)),dh(j),f.x),f.y);} // 120mで1周する
 // 木もれ日: 光の向きにそって、明るい所と暗い所のまだらを落とす。強さは fogNear の整数の桁
 float dapple(){float k=floor(fogNear)*.1;if(k<.01)return 1.;vec3 w=cameraPosition+vFogP*mat3(viewMatrix);vec2 p=w.xz+w.y*vec2(.4545,.6364);float n=dn(p*.6166667,74.)*.68+dn(p*1.9+7.,228.)*.32;return mix(1.,.22+1.2*smoothstep(.30,.66,n),k);}
#endif`;
THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', `getDirectionalLightInfo( directionalLight, directLight );
 #if defined( USE_FOG ) && UNROLLED_LOOP_INDEX == 0
 directLight.color*=dapple();
 #endif`);
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
 float fd=length(vFogP);vec3 fw=normalize(vFogP);float fy=dot(viewMatrix[1].xyz,fw);float wy=cameraPosition.y+fy*fd;
 float ft=1.-exp(-pow(fd*fract(fogNear),1.55)*(1.+.9*exp(-max(wy,0.)*.55)));if(abs(floor(fogNear)-5.)<.5)ft=max(ft,smoothstep(28.,58.,fd)); /* ひまわり畑: 遠くの花は、うすれて霧に消える。くり返しの境目を見せない */
 gl_FragColor.rgb=mix(gl_FragColor.rgb,skyFog(fy,fogColor,fogFar),clamp(ft,0.,1.));
#endif`;

// 木の皮: 焼きこんだ凹凸(bark)と、上の面や根元の苔。雪のステージでは、苔のかわりに雪がのる
export function mossy(m, k, snow, dim = 1) {
  m.normalMap = A.bark; m.normalScale.set(1.15, 1.15); m.customProgramCacheKey = () => 'moss' + k + !!snow + dim; m.onBeforeCompile = (s) => { s.uniforms.mT = { value: A.grass }; s.uniforms.mP = { value: A.plaster };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vM,vMN;').replace('#include <project_vertex>', `#include <project_vertex>
      {vec4 w=vec4(transformed,1.);vec3 q=objectNormal;
      #ifdef USE_INSTANCING
      w=instanceMatrix*w;q=mat3(instanceMatrix)*q;
      #endif
      vM=(modelMatrix*w).xyz;vMN=mat3(modelMatrix)*q;}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vM,vMN;uniform sampler2D mT,mP;float mo;').replace('#include <color_fragment>', `#include <color_fragment>
      {vec3 n=normalize(vMN),a=abs(n);bool X=a.x>a.z;vec2 q=X?vM.zy:vM.xy;float b=texture2D(mP,q*.23).g*.75+texture2D(mP,q*1.1).r*.3;diffuseColor.rgb*=texture2D(normalMap,vNormalMapUv).b*1.12;
      ${snow ? 'mo=smoothstep(.45,.75,n.y+b*.35);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.60,.60,.68),mo);' : `mo=smoothstep(.40,.72,b+n.y*.55+${k.toFixed(2)}+.14*smoothstep(2.2,.0,vM.y));diffuseColor.rgb=mix(diffuseColor.rgb*.82,vec3(${(.30 * dim).toFixed(3)},${(.36 * dim).toFixed(3)},${(.12 * (dim + 1) / 2).toFixed(3)})*(dot(texture2D(mT,q*1.7).rgb,vec3(.33))*3.6+.10),mo*.9);`}}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.97,mo);').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(mix(normal,nonPerturbedNormal,mo*.55));'); }; return m;
}
// 石膏の肌。変形前の座標で三方向から貼るので、表情が動いてもひびが滑らない
export function skin(o = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: .7, color: 0xffffff, side: o.side ?? THREE.FrontSide });
  m.customProgramCacheKey = () => 'skin' + (o.tint || '') + (o.dry || '') + (o.key || '');
  m.onBeforeCompile = (s) => {
    s.uniforms.pT = { value: A.plaster }; s.uniforms.pN = { value: A.plaster_n }; if (o.uniforms) Object.assign(s.uniforms, o.uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + (o.head || '') + '\nattribute vec3 rest;attribute vec3 restN;attribute vec4 info;varying vec3 vR,vRN;varying vec4 vI;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR=rest;vRN=restN;vI=info;' + (o.begin || ''));
    s.fragmentShader = (o.lite ? '#define LITE\n' : '') + s.fragmentShader.replace('#include <common>', `#include <common>
      uniform mat3 normalMatrix;uniform sampler2D pT,pN;varying vec3 vR,vRN;varying vec4 vI;vec3 tw,pl;float cav,part;${o.fhead || ''}
      vec3 tri(sampler2D t,float s){
      #ifdef LITE
      return vec3(.78,.35,.62);
      #endif
      return texture2D(t,vR.zy*s).rgb*tw.x+texture2D(t,vR.xz*s+.37).rgb*tw.y+texture2D(t,vR.xy*s+.71).rgb*tw.z;}`)
      .replace('#include <map_fragment>', `
      vec3 rn=normalize(vRN);tw=pow(abs(rn),vec3(5.));tw/=tw.x+tw.y+tw.z;pl=tri(pT,.62);vec3 p2=tri(pT,2.3);cav=vI.x;part=floor(vI.z*3.1875+.5);
      float lum=pl.r*.75+p2.r*.35;vec3 c=mix(vec3(.40,.375,.385),vec3(.66,.605,.62),smoothstep(.5,1.,lum));
      float dirt=smoothstep(.42,.95,pl.g*.8+(1.-cav)*.95);c=mix(c,vec3(.20,.205,.165),dirt*.62);
      float drip=smoothstep(.5,.8,texture2D(pT,vec2((vR.x+vR.z*.6)*1.7,vR.y*.16)).g+(.5-cav)*.3);c*=1.-drip*${o.flesh ? '.10' : '.3'};
      c=mix(c,vec3(.20,.24,.13),smoothstep(.55,1.,rn.y*.7+pl.g*.5)*smoothstep(.75,1.15,vR.y)*.3);
      c=mix(c,c*vec3(1.05,.56,.55),vI.y*.95);
      if(part>.5)c=part>1.5?mix(vec3(.50,.43,.30),vec3(.68,.62,.48),p2.r)*(.35+cav*.8):vec3(.15,.035,.035)*(.6+p2.r*.6);
      c*=mix(.32,1.,smoothstep(.05,.85,cav));if(part>2.5)c=vec3(.02,.014,.012);
      #ifndef LITE
      if(part<.5){ // 濡れてたれた水のあとと、よごれ、苔
      float f=texture2D(pT,vR.xy*3.7+vR.z).r,fv=texture2D(pT,vR.zy*.9+vR.x*.4+.2).b,fd=texture2D(pT,vec2(vR.x*2.1+vR.z,vR.y*.30)).g;c=mix(vec3(dot(c,vec3(.33))),c,.75)*vec3(1.15,1.12,1.07)*(.80+.30*f);
      c=mix(c,vec3(.15,.16,.11),smoothstep(.52,.80,fd*.8+.16*(1.-cav))*${o.flesh ? '.16' : '.34'});c=mix(c,vec3(.12,.15,.05)*(.6+f),smoothstep(.50,.78,fv*.7+.35*smoothstep(-.35,-1.05,vR.y))*${o.dry ? '.3' : '.75'}*smoothstep(.1,-.8,vR.y));}
      #endif
      diffuseColor.rgb*=c;${o.tint ? `diffuseColor.rgb*=vec3(${o.tint});` : ''}${o.color || ''}`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=part>2.5?.08:part>.5?${o.dry ? '.85' : '.28'}:clamp(pl.b*.95+.05,.36,.9)-drip*.12;
#ifndef LITE
if(part<.5){float wq=texture2D(pT,vR.xy*.55+vR.z*.3).g*.7+texture2D(pT,vR.zy*1.9).r*.3;roughnessFactor=mix(${o.dry ? '.66,.42' : '.52,.24'},smoothstep(.32,.62,wq));}
#endif
${o.rough || ''}`)
      .replace('#include <normal_fragment_maps>', o.lite || o.sleek ? '' : `if(part<.5){vec2 a=(texture2D(pN,vR.zy*.62).xy*2.-1.)*tw.x,b=(texture2D(pN,vR.xz*.62+.37).xy*2.-1.)*tw.y,d=(texture2D(pN,vR.xy*.62+.71).xy*2.-1.)*tw.z;
        vec2 a2=(texture2D(pN,vR.zy*2.3).xy*2.-1.)*tw.x,d2=(texture2D(pN,vR.xy*2.3+.71).xy*2.-1.)*tw.z;
        vec3 o=vec3(b.x+d.x+d2.x*.45,a.y+d.y+(a2.y+d2.y)*.45,a.x+b.y+a2.x*.45);normal=normalize(normal+normalMatrix*o*.30${o.dry ? '/length(normalMatrix[0])' : ''});}`)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=mix(.45,1.,cav);reflectedLight.indirectSpecular*=cav*cav;reflectedLight.directDiffuse*=mix(.6,1.,cav);')
      // 濡れたつや: 木々のすき間の空が、肌にうつりこむ
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      #if !defined(LITE) && defined(USE_FOG)
      if(part<.5){vec3 vd=normalize(vViewPosition),rr=inverseTransformDirection(reflect(-vd,normal),viewMatrix);float gap=texture2D(pT,vec2(atan(rr.x,rr.z+1e-4)*.9,rr.y*.10+.3)).r,sky=smoothstep(-.35,.75,rr.y)*(.35+.9*smoothstep(.45,.62,gap)),fr=.05+.30*pow(1.-saturate(dot(normal,vd)),3.5);
      reflectedLight.directSpecular*=${o.dry ? '1.4' : '2.4'};reflectedLight.indirectSpecular+=(unp(fogFar)*3.4+.04)*sky*fr*(.35+.65*smoothstep(.40,.14,roughnessFactor))*${o.dry ? '.3' : '.45'};{vec3 fa=unp(fogFar);reflectedLight.indirectDiffuse+=diffuseColor.rgb*mix(vec3(min(fa.r,fa.b)),fa,.5)*.5;}}
      #endif`);
  };
  // 口の中を、奥ほど真っ黒に: 口の中の面、開いた口の内がわを向いた壁。頭の内側は真っ黒
  if (o.dark) { const f = m.onBeforeCompile; m.onBeforeCompile = (s) => { f(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vWy;').replace('#include <project_vertex>', 'vWy=(modelMatrix*vec4(transformed,1.)).y;\n#include <project_vertex>'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float jaw,lipy;varying float vWy;').replace('#include <fog_fragment>', `#include <fog_fragment>
      if(vR.y<-5.95)discard; /* 首の切り口を平らに */
      float dp=smoothstep(-3.6,.6,vWy-lipy);dp*=dp;if(!gl_FrontFacing)gl_FragColor.rgb=vec3(0.);else if(part>.5)gl_FragColor.rgb*=.015+.07*dp;else gl_FragColor.rgb*=mix(1.,.07+.60*dp,jaw*smoothstep(.05,.8,vI.w));`); }; }
  return m;
}
export function eyeMat() {
  const m = new THREE.MeshStandardMaterial({ roughness: .1, envMapIntensity: 1.5 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vE;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvE=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vE;').replace('#include <map_fragment>', `
      vec3 e=normalize(vE);float r=length(e.xy)+(e.z<0.?2.:0.),a=atan(e.y,e.x);float st=.5+.5*sin(a*47.+sin(a*13.)*3.);
      vec3 w=mix(vec3(.60,.55,.49),vec3(.32,.20,.17),smoothstep(.55,1.,r));w=mix(w,vec3(.36,.07,.05),smoothstep(.93,1.,sin(a*9.+r*14.+sin(r*23.)))*smoothstep(.6,.95,r)*.6);
      vec3 i=mix(vec3(.10,.065,.04),vec3(.028,.02,.016),smoothstep(.3,.56,r))*(.6+.8*st);i=mix(vec3(.002),i,smoothstep(.27,.31,r));diffuseColor.rgb=mix(i,w,smoothstep(.54,.62,r));`);
  };
  return m;
}
// 真っ黒な目玉。黒目も、つやも、光もない
export function stoneEye() { return new THREE.MeshBasicMaterial({ color: 0, fog: false }); }

// 三方向から貼る汎用材質（布・麻袋・木・金属）。頂点カラーで塗り分ける
export function tri(map, nmap, k, { rough = .9, metal = 0, side = THREE.FrontSide, bump = .7, vc = true, dirt = .5, vs = '', head = '', soft = 0 } = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: rough, metalness: metal, side, vertexColors: vc });
  m.onBeforeCompile = (s) => { s.uniforms.pT = { value: map }; s.uniforms.pN = { value: nmap }; if (m.userData.u) Object.assign(s.uniforms, m.userData.u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vR,vRN;${head}`).replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\nvR=position;vRN=normal;${vs}`).replace('#include <begin_vertex>', vs ? 'vec3 transformed=vsP;' : '#include <begin_vertex>');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform mat3 normalMatrix;uniform sampler2D pT,pN;varying vec3 vR,vRN;vec3 tw;')
      .replace('#include <map_fragment>', `tw=pow(abs(normalize(vRN)),vec3(5.));tw/=tw.x+tw.y+tw.z;vec3 q0=texture2D(pT,vR.zy*${k.toFixed(3)}).rgb*tw.x+texture2D(pT,vR.xz*${k.toFixed(3)}).rgb*tw.y+texture2D(pT,vR.xy*${k.toFixed(3)}).rgb*tw.z;
        vec3 q1=texture2D(pT,vR.xy*${(k * .13).toFixed(3)}+vR.z*.05).rgb;diffuseColor.rgb*=mix(q0.r,.6,${soft.toFixed(2)})*1.5;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.10,.09,.07),smoothstep(.45,.95,q1.g+q0.g*.35)*${dirt.toFixed(2)});`)
      .replace('#include <normal_fragment_maps>', `vec2 a=(texture2D(pN,vR.zy*${k.toFixed(3)}).xy*2.-1.)*tw.x,b=(texture2D(pN,vR.xz*${k.toFixed(3)}).xy*2.-1.)*tw.y,d=(texture2D(pN,vR.xy*${k.toFixed(3)}).xy*2.-1.)*tw.z;normal=normalize(normal+normalMatrix*vec3(b.x+d.x,a.y+d.y,a.x+b.y)*${bump.toFixed(2)});`); };
  return m;
}
// 形を集めて1つのメッシュにする道具
export class Build {
  constructor() { this.p = []; this.n = []; this.c = []; this.i = []; }
  add(g, color = 0xffffff, m) { if (m) g.applyMatrix4(m); const o = this.p.length / 3, c = new THREE.Color(color), n = g.attributes.position.count, cc = g.attributes.color; this.p.push(...g.attributes.position.array); this.n.push(...g.attributes.normal.array); for (let i = 0; i < n; i++) this.c.push(cc ? cc.getX(i) : c.r, cc ? cc.getY(i) : c.g, cc ? cc.getZ(i) : c.b); if (g.index) for (const i of g.index.array) this.i.push(i + o); else for (let i = 0; i < n; i++) this.i.push(i + o); return this; }
  box(w, h, d, x, y, z, c, rx = 0, ry = 0, rz = 0) { return this.add(new THREE.BoxGeometry(w, h, d), c, new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1))); }
  tube(pts, r, c, seg = 12, rs = 8) { const f = typeof r === 'function' ? r : () => r, cv = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), g = new THREE.TubeGeometry(cv, seg, 1, rs, false), p = g.attributes.position; for (let s = 0; s <= seg; s++) { const q = cv.getPointAt(s / seg); for (let k = 0; k <= rs; k++) { const i = s * (rs + 1) + k, v = new THREE.Vector3().fromBufferAttribute(p, i).sub(q).multiplyScalar(f(s / seg)).add(q); p.setXYZ(i, v.x, v.y, v.z); } } return this.add(g, c); }
  // 藁や髪: 細い葉を束で生やす
  straw(n, root, dir, len, col, spread = .5, w = .006, r = Math.random) { const v = [], c = [], N = [], C = new THREE.Color(); for (let i = 0; i < n; i++) { const o = root(r), d = dir(r, o).normalize(), side = new THREE.Vector3(r() - .5, r() - .5, r() - .5).cross(d).normalize(), l = len * (.5 + r() * .8), mid = o.clone().addScaledVector(d, l * .55), e = o.clone().addScaledVector(d, l).add(new THREE.Vector3((r() - .5) * spread * l, -spread * l * .35 * r(), (r() - .5) * spread * l)); C.set(col).multiplyScalar(.55 + r() * .75); const a = side.clone().multiplyScalar(w), q = [o.clone().sub(a), o.clone().add(a), mid.clone().add(a), o.clone().sub(a), mid.clone().add(a), mid.clone().sub(a), mid.clone().sub(a), mid.clone().add(a), e]; const nn = side.clone().cross(d).normalize(); if (nn.y < 0) nn.negate(); for (const k of q) { v.push(k.x, k.y, k.z); N.push(nn.x, nn.y, nn.z); c.push(C.r, C.g, C.b); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return this.add(g); }
  done() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); return g; }
}
