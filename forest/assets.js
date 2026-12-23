import * as THREE from 'three';
export const A = {};
const url = (n) => new URL('./assets/' + n, import.meta.url).href;
export async function loadAll(progress) {
  const names = ['plaster.jpg', 'plaster_n.jpg', 'fern.webp', 'dirt.jpg', 'dirt_n.jpg', 'grass.jpg', 'oak.jpg', 'oak_n.jpg', 'pine.jpg', 'leaf_pine.webp', 'leaf_ash.webp', 'far.webp'];
  let done = 0; const tick = (v) => { progress(++done / (names.length + 4)); return v; }, L = new THREE.TextureLoader(), get = (n, t) => fetch(url(n)).then((r) => { if (!r.ok) throw new Error(n); return r[t](); }).then(tick);
  const [hb, hm, eb, em] = await Promise.all([get('head.bin', 'arrayBuffer'), get('head.json', 'json'), get('env.bin', 'arrayBuffer'), get('env.json', 'json'),
    ...names.map(async (n) => { const t = await L.loadAsync(url(n)); if (!n.includes('_n')) t.colorSpace = n.startsWith('plaster') ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; A[n.split('.')[0]] = t; tick(); })]);
  const T = { float32: Float32Array, int8: Int8Array, int16: Int16Array, uint8: Uint8Array, uint16: Uint16Array, uint32: Uint32Array };
  A.env = {}; for (const k in em) { const g = new THREE.BufferGeometry(); for (const a in em[k]) { const [o, n, t] = em[k][a], d = new T[t](eb, o, n); if (a === 'index') g.setIndex(new THREE.BufferAttribute(d, 1)); else g.setAttribute(a, new THREE.BufferAttribute(d, a === 'uv' ? 2 : 3, a === 'normal')); } A.env[k] = g; }
  const h = (k) => { const [o, n, t] = hm.acc[k]; return new T[t](hb, o, n); }, f = (k) => Float32Array.from(h(k), (v) => v * hm.q);
  const normals = (p, idx) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals(); return g; };
  const base = f('pos'), idx = h('idx'), hg = normals(base, idx), n0 = hg.attributes.normal.array; hg.morphTargetsRelative = true; hg.morphAttributes.position = []; hg.morphAttributes.normal = [];
  for (const m of hm.morphs) { const d = f('m_' + m), p = base.slice(); for (let i = 0; i < p.length; i++) p[i] += d[i]; const n = normals(p, idx).attributes.normal.array; for (let i = 0; i < n.length; i++) n[i] -= n0[i]; hg.morphAttributes.position.push(new THREE.BufferAttribute(d, 3)); hg.morphAttributes.normal.push(new THREE.BufferAttribute(n, 3)); }
  const lg = normals(f('lpos'), h('lidx'));
  for (const [g, k] of [[hg, 'info'], [lg, 'linfo']]) { g.setAttribute('info', new THREE.BufferAttribute(h(k), 4, true)); g.setAttribute('rest', g.attributes.position); g.setAttribute('restN', g.attributes.normal.clone()); g.computeBoundingSphere(); g.boundingSphere.radius *= 1.4; }
  A.head = hg; A.headLow = lg; A.eyes = hm.eyes;
}

// 霧: 見上げるほど明るい空の色に溶ける。すべてのマテリアル共通
export const FOG = { low: new THREE.Color(.075, .095, .09), high: new THREE.Color(.70, .645, .79) };
export const fogGLSL = `vec3 skyFog(float y){float k=smoothstep(.0,.62,y);return mix(vec3(${FOG.low.toArray().map((v) => v.toFixed(3))}),vec3(${FOG.high.toArray().map((v) => v.toFixed(3))}),k*k*.9+smoothstep(-.12,.16,y)*.1);}`;
THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vFogP;\n#endif'; THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\nvFogP=mvPosition.xyz;\n#endif';
THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG\nuniform vec3 fogColor;uniform float fogDensity;varying vec3 vFogP;${fogGLSL}\n#endif`;
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
 float fd=length(vFogP);vec3 fw=normalize(vFogP);float fy=dot(viewMatrix[1].xyz,fw);float wy=cameraPosition.y+fy*fd;
 float ft=1.-exp(-pow(fd*fogDensity,1.55)*(1.+.9*exp(-max(wy,0.)*.55)));gl_FragColor.rgb=mix(gl_FragColor.rgb,skyFog(fy),clamp(ft,0.,1.));
#endif`;

// 石膏の肌。変形前の座標で三方向から貼るので、表情が動いてもひびが滑らない
export function skin() {
  const m = new THREE.MeshStandardMaterial({ roughness: .7, color: 0xffffff });
  m.onBeforeCompile = (s) => {
    s.uniforms.pT = { value: A.plaster }; s.uniforms.pN = { value: A.plaster_n };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 rest;attribute vec3 restN;attribute vec4 info;varying vec3 vR,vRN;varying vec4 vI;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR=rest;vRN=restN;vI=info;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform mat3 normalMatrix;uniform sampler2D pT,pN;varying vec3 vR,vRN;varying vec4 vI;vec3 tw,pl;float cav,part;
      vec3 tri(sampler2D t,float s){return texture2D(t,vR.zy*s).rgb*tw.x+texture2D(t,vR.xz*s+.37).rgb*tw.y+texture2D(t,vR.xy*s+.71).rgb*tw.z;}`)
      .replace('#include <map_fragment>', `
      vec3 rn=normalize(vRN);tw=pow(abs(rn),vec3(5.));tw/=tw.x+tw.y+tw.z;pl=tri(pT,.62);vec3 p2=tri(pT,2.3);cav=vI.x;part=floor(vI.z*2.55+.5);
      float lum=pl.r*.75+p2.r*.35;vec3 c=mix(vec3(.40,.375,.385),vec3(.66,.605,.62),smoothstep(.5,1.,lum));
      float dirt=smoothstep(.42,.95,pl.g*.8+(1.-cav)*.95);c=mix(c,vec3(.20,.205,.165),dirt*.62);
      float drip=smoothstep(.5,.8,texture2D(pT,vec2((vR.x+vR.z*.6)*1.7,vR.y*.16)).g+(.5-cav)*.3);c*=1.-drip*.3;
      c=mix(c,vec3(.20,.24,.13),smoothstep(.55,1.,rn.y*.7+pl.g*.5)*smoothstep(.75,1.15,vR.y)*.3);
      c=mix(c,c*vec3(1.05,.56,.55),vI.y*.95);
      if(part>.5)c=part>1.5?mix(vec3(.50,.43,.30),vec3(.68,.62,.48),p2.r)*(.35+cav*.8):vec3(.15,.035,.035)*(.6+p2.r*.6);
      c*=mix(.32,1.,smoothstep(.05,.85,cav));diffuseColor.rgb=c;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=part>.5?.28:clamp(pl.b*.95+.05,.36,.9)-drip*.12;')
      .replace('#include <normal_fragment_maps>', `if(part<.5){vec2 a=(texture2D(pN,vR.zy*.62).xy*2.-1.)*tw.x,b=(texture2D(pN,vR.xz*.62+.37).xy*2.-1.)*tw.y,d=(texture2D(pN,vR.xy*.62+.71).xy*2.-1.)*tw.z;
        vec2 a2=(texture2D(pN,vR.zy*2.3).xy*2.-1.)*tw.x,d2=(texture2D(pN,vR.xy*2.3+.71).xy*2.-1.)*tw.z;
        vec3 o=vec3(b.x+d.x+d2.x*.45,a.y+d.y+(a2.y+d2.y)*.45,a.x+b.y+a2.x*.45);normal=normalize(normal+normalMatrix*o*.55);}`)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=mix(.45,1.,cav);reflectedLight.indirectSpecular*=cav*cav;reflectedLight.directDiffuse*=mix(.6,1.,cav);');
  };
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
