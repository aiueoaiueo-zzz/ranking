import * as THREE from 'three';
import { A, FOG, fogGLSL } from './assets.js';
// 森は長さLで完全に繰り返す。前後に同じものを置くので、道はどこまでも終わらない。
export const L = 84, K = Math.PI * 2 / L;
export const pathX = (z) => 1.5 * Math.sin(z * K) + .7 * Math.sin(z * K * 3 + 1);
export const height = (x, z) => { const d = Math.abs(x - pathX(z)), o = Math.max(0, d - 1.6); return -.1 * Math.exp(-((d - .75) ** 2) * 9) + Math.min(1, o / 4) * (.22 * Math.sin(x * .7 + z * K * 5) + .16 * Math.sin(x * 1.3 - z * K * 9)) + .0105 * o * o; };
export const rng = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const wind = { value: 0 };
function sway(m, amt, trans = 0) {
  m.onBeforeCompile = (s) => { s.uniforms.wT = wind;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float wT;').replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      vec3 wo=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;float wa=${amt.toFixed(3)}*position.y;transformed.x+=wa*(sin(wT*1.1+wo.x*.5+wo.z*.3)+.4*sin(wT*3.1+wo.z*1.7));transformed.z+=wa*.6*sin(wT*.9+wo.x*.8);
      #endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace(/gl_FrontFacing \? 1\.0 : - ?1\.0/, '1.0')).replace('#include <map_fragment>', `#include <map_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.3,.6,.1))),.42)*vec3(.80,.86,.78)*${(1 - trans).toFixed(2)};`); };
  return m;
}
export class Scenery {
  constructor(scene, low) {
    this.scene = scene; this.low = low; scene.fog = new THREE.FogExp2(0xffffff, .0315);
    this.groups = [-1, 0, 1].map((i) => { const g = new THREE.Group(); g.position.z = i * L; scene.add(g); return g; });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(150, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 d;${fogGLSL}void main(){gl_FragColor=vec4(skyFog(normalize(d).y),1.);}` })); sky.renderOrder = -5; sky.frustumCulled = false; this.skyM = sky; scene.add(sky);
    scene.add(new THREE.HemisphereLight(0xd9d2ea, 0x2c3326, .75)); const l = new THREE.DirectionalLight(0xe9defa, 1.05); l.position.set(-5, 11, -7); scene.add(l); const l2 = new THREE.DirectionalLight(0xb9c7c2, .4); l2.position.set(4, 5, 9); scene.add(l2);
    this.ground(); this.plants();
  }
  static env(r) { // 曇り空の環境光
    const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 d;void main(){vec3 n=normalize(d);float g=smoothstep(.25,.75,n.y+.3*abs(n.z)-.2*abs(n.x));vec3 c=mix(vec3(.10,.125,.10),vec3(1.05,.98,1.18),g);c=mix(c,vec3(.05,.055,.035),smoothstep(.05,-.3,n.y));gl_FragColor=vec4(c,1.);}` })));
    const p = new THREE.PMREMGenerator(r), t = p.fromScene(s, .03).texture; p.dispose(); return t;
  }
  each(make) { this.groups.forEach((g) => g.add(make())); }
  ground() {
    const W = 72, g = new THREE.PlaneGeometry(W, L, 180, this.low ? 126 : 210).rotateX(-Math.PI / 2), p = g.attributes.position, c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { let x = p.getX(i); x = Math.sign(x) * (Math.abs(x) ** 1.5) / (36 ** .5); const z = p.getZ(i); p.setXYZ(i, x, height(x, z), z); const d = Math.abs(x - pathX(z)); c[i * 3] = d; }
    // 法線は高さ関数から直接（継ぎ目が出ない）
    const n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), e = .06, v = new THREE.Vector3(height(x - e, z) - height(x + e, z), 2 * e, height(x, z - e) - height(x, z + e)).normalize(); n.setXYZ(i, v.x, v.y, v.z); }
    g.setAttribute('gd', new THREE.BufferAttribute(c, 3));
    const m = new THREE.MeshStandardMaterial({ roughness: 1 }); m.onBeforeCompile = (s) => { Object.assign(s.uniforms, { tD: { value: A.dirt }, tN: { value: A.dirt_n }, tG: { value: A.grass }, tP: { value: A.plaster } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 gd;varying float vD;varying vec2 vG;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvD=gd.x;vG=position.xz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tD,tN,tG,tP;varying float vD;varying vec2 vG;float wet,pathK;')
        .replace('#include <map_fragment>', `vec2 u=vG/${(L / 28).toFixed(4)};vec3 b=texture2D(tP,vG/${(L / 8).toFixed(4)}).rgb,b2=texture2D(tP,vG/${(L / 30).toFixed(4)}).rgb;
          pathK=1.-smoothstep(.95,1.95,vD+(b2.g-.4)*1.6);vec3 d=texture2D(tD,u).rgb*mix(texture2D(tD,u*.31).rgb,vec3(.12),.4)*7.,gr=texture2D(tG,u*1.3).rgb;
          d=mix(d,vec3(dot(d,vec3(.33))),.45)*vec3(1.05,.98,1.02);gr=mix(gr,vec3(dot(gr,vec3(.33))),.35)*mix(.55,1.35,b.g);gr=mix(gr,d*vec3(.85,.8,.55),smoothstep(.45,.75,b2.r*.5+b.g*.5)*.75);
          wet=pathK*smoothstep(.42,.62,b2.g*.6+b.g*.5+.12*(1.-smoothstep(.0,.25,abs(vD-.75))));vec3 c=mix(gr*.85,d*1.15+.018,pathK);c*=1.-wet*.5;diffuseColor.rgb=c;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.95,.13,wet*wet);')
        .replace('#include <normal_fragment_maps>', `vec2 q=(texture2D(tN,u).xy*2.-1.)*(1.-wet*.85);normal=normalize(normal+(viewMatrix*vec4(q.x,0.,-q.y,0.)).xyz*.9);`); };
    this.each(() => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; return o; });
  }
  inst(geo, mat, list) { if (!list.length) return; const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(); const im0 = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((o, i) => { M.compose(new THREE.Vector3(o.x, o.y, o.z), q.setFromEuler(e.set(o.rx || 0, o.r || 0, o.rz || 0, 'YXZ')), new THREE.Vector3(o.s * (o.w || 1), o.s, o.s * (o.w || 1))); im0.setMatrixAt(i, M); if (o.c) im0.setColorAt(i, o.c); }); im0.computeBoundingSphere(); let first = true; this.each(() => { if (first) { first = false; return im0; } const c = new THREE.InstancedMesh(geo, mat, list.length); c.instanceMatrix = im0.instanceMatrix; c.instanceColor = im0.instanceColor; c.boundingSphere = im0.boundingSphere; return c; }); }
  plants() {
    const r = rng(12), low = this.low, D = THREE.DoubleSide, at = (x, z, o = {}) => ({ x, z, y: height(x, z) - (o.d || .05), r: r() * 6.28, s: 1, ...o }), tint = (a, b) => new THREE.Color().setHSL(.2 + r() * .1, .06, a + r() * (b - a));
    const spread = (n, a, b, f) => { const l = []; for (let i = 0; i < n; i++) { const z = (r() - .5) * L, s = r() < .5 ? -1 : 1, x = pathX(z) + s * (a + r() * (b - a)), o = f(x, z, s); if (o) l.push(o); } return l; };
    // 遠景の木立（本物の木を撮影した板）
    const far = new THREE.MeshStandardMaterial({ map: A.far, alphaTest: .42, side: D, roughness: 1, envMapIntensity: .5 }); sway(far, .004, .5);
    for (let k = 0; k < 4; k++) { const g = new THREE.PlaneGeometry(.75, 1).translate(0, .5, 0), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setX(i, (k + u.getX(i)) / 4); const n = g.attributes.normal; for (let i = 0; i < 4; i++) n.setXYZ(i, 0, .8, .6);
      const l = []; for (const [a, b, m, h] of [[12, 17, 22, 13], [17, 24, 30, 17], [24, 33, 34, 21]]) for (let i = 0; i < m; i++) { const z = (r() - .5) * L, s = r() < .5 ? -1 : 1, x = pathX(z) + s * (a + r() * (b - a)); l.push(at(x, z, { r: -s * (Math.PI / 2 - .5) + (r() - .5) * 1.1, s: h * (.75 + r() * .6), c: tint(.5, .95), d: .5 })); } this.inst(g, far, l); }
    // 立体の木
    const bark = new THREE.MeshStandardMaterial({ map: A.pine, roughness: 1, color: 0x9a9a92 }), nd = new THREE.MeshStandardMaterial({ map: A.leaf_pine, alphaTest: .4, side: D, roughness: .9, envMapIntensity: .55 }); sway(nd, .006, .35);
    const pines = spread(low ? 5 : 9, 9.5, 13, (x, z) => at(x, z, { s: 11 + r() * 6, c: tint(.6, 1) })); this.inst(A.env.ps_bark, bark, pines); this.inst(A.env.ps_leaf, nd, pines);
    const ob = new THREE.MeshStandardMaterial({ map: A.oak, normalMap: A.oak_n, roughness: .95, color: 0x8d8a86 }), al = new THREE.MeshStandardMaterial({ map: A.leaf_ash, alphaTest: .4, side: D, roughness: .75, envMapIntensity: .7 }); sway(al, .012, .3);
    const bushes = spread(low ? 9 : 16, 6.8, 12, (x, z) => at(x, z, { s: 1.8 + r() * 2, w: 1.1, c: tint(.6, 1), d: .25 })); this.inst(A.env.b1_bark, ob, bushes); this.inst(A.env.b1_leaf, al, bushes);
    // 太い幹。根元が広がり、少し傾く
    const tr = new THREE.CylinderGeometry(.2, .55, 38, 28, 64, true).translate(0, 18.6, 0), tp = tr.attributes.position, tu = tr.attributes.uv; for (let i = 0; i < tp.count; i++) { const x = tp.getX(i), y = tp.getY(i), z = tp.getZ(i), a = Math.atan2(z, x), k = 1 + Math.exp(-Math.max(0, y + .2) * 1.5) * (.75 + .5 * Math.sin(a * 5 + 1)) + .05 * Math.sin(a * 3 + y * .7), b = .22 * Math.sin(y * .33); tp.setXYZ(i, x * k + b, y, z * k + b * .6); tu.setXY(i, tu.getX(i) * 2, y / 2.6); } tr.computeVertexNormals();
    this.trunks = spread(low ? 13 : 20, 6.6, 15, (x, z) => at(x, z, { s: .6 + r() * .65, w: 1, rx: (r() - .5) * .1, rz: (r() - .5) * .1 })); this.inst(tr, ob, this.trunks);
    // シダ
    const fg = []; for (let k = 0; k < 9; k++) { const g = new THREE.PlaneGeometry(.42, 1, 2, 7).translate(0, .5, 0), p = g.attributes.position, a = k / 9 * 6.28 + (k % 2) * .3, l = .8 + (k * 37 % 10) / 22; for (let i = 0; i < p.count; i++) { const t = p.getY(i), x = p.getX(i); const o = Math.sin(t * 1.35) * .95 * l, y = (Math.sin(t * 2.25) * .62 + .02 - Math.abs(x) * .25) * l; p.setXYZ(i, x * Math.cos(a) * l + o * Math.sin(a), y, -x * Math.sin(a) * l + o * Math.cos(a)); } g.computeVertexNormals(); const n = g.attributes.normal; for (let i = 0; i < n.count; i++) { const s = n.getY(i) < 0 ? -1 : 1; n.setXYZ(i, n.getX(i) * s * .5, Math.abs(n.getY(i)) + .5, n.getZ(i) * s * .5); } fg.push(g); }
    const mg = (gs) => { const o = new THREE.BufferGeometry(); let c = 0; const ix = [], b = { position: [], normal: [], uv: [] }; for (const g of gs) { for (const k in b) b[k].push(...g.attributes[k].array); for (const i of g.index.array) ix.push(i + c); c += g.attributes.position.count; } for (const k in b) o.setAttribute(k, new THREE.Float32BufferAttribute(b[k], k === 'uv' ? 2 : 3)); o.setIndex(ix); return o; };
    const fm = new THREE.MeshStandardMaterial({ map: A.fern, alphaTest: .45, side: D, roughness: .8, envMapIntensity: .6 }); sway(fm, .02, .25);
    this.inst(mg(fg), fm, spread(low ? 230 : 420, 2.3, 13, (x, z) => at(x, z, { s: .45 + r() * .75, c: tint(.45, 1), rx: (r() - .5) * .2 })));
    // 草
    const bl = []; for (let k = 0; k < 7; k++) { const g = new THREE.PlaneGeometry(.016, 1, 1, 3).translate(0, .5, 0), p = g.attributes.position, a = k * 2.4, o = .09 * Math.sqrt(k), l = .6 + (k * 7 % 5) * .11; for (let i = 0; i < p.count; i++) { const t = p.getY(i), x = p.getX(i) * (1 - t * .85), bnd = t * t * .5; p.setXYZ(i, x * Math.cos(a) + Math.cos(a * 1.7) * o + bnd * Math.sin(a), t * l * (1 - bnd * .3), -x * Math.sin(a) + Math.sin(a * 1.7) * o + bnd * Math.cos(a)); } const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, Math.sin(a) * .3, 1, Math.cos(a) * .3); bl.push(g); }
    const gm = new THREE.MeshStandardMaterial({ color: 0x6b7a44, side: D, roughness: .85, envMapIntensity: .6 }); sway(gm, .09, .1);
    this.inst(mg(bl), gm, spread(low ? 3200 : 7000, .95, 8.5, (x, z) => { const d = Math.abs(x - pathX(z)); if (d < 1.7 && r() < .8) return null; return at(x, z, { s: .16 + r() * .3, w: 1.3, c: new THREE.Color().setHSL(.13 + r() * .1, .25, .35 + r() * .5) }); }));
    // 落ち葉
    const lf = new THREE.PlaneGeometry(.075, .11, 2, 2).rotateX(-Math.PI / 2), lp = lf.attributes.position; for (let i = 0; i < lp.count; i++) { lp.setY(i, Math.abs(lp.getX(i)) * .5 + lp.getZ(i) ** 2 * 3); if (Math.abs(lp.getZ(i)) > .04) lp.setX(i, lp.getX(i) * .35); } lf.computeVertexNormals();
    this.inst(lf, new THREE.MeshStandardMaterial({ side: D, roughness: .7 }), spread(low ? 1100 : 2400, 0, 6, (x, z) => at(x, z, { s: .6 + r() * .9, d: -.012, rx: (r() - .5) * .7, rz: (r() - .5) * .7, c: new THREE.Color().setHSL(.045 + r() * .07, .35, .06 + r() * .15) })));
    // 苔むした石
    const ro = new THREE.IcosahedronGeometry(1, 5), rp = ro.attributes.position; for (let i = 0; i < rp.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(rp, i), k = 1 + .16 * Math.sin(v.x * 3 + 1) * Math.sin(v.y * 4) + .1 * Math.sin(v.z * 6 + v.x * 5) + .03 * Math.sin(v.x * 17 + v.y * 13) * Math.sin(v.z * 15); v.multiplyScalar(k); rp.setXYZ(i, v.x, Math.max(-.4, v.y * .62), v.z); } ro.computeVertexNormals();
    this.inst(ro, new THREE.MeshStandardMaterial({ map: A.grass, normalMap: A.dirt_n, color: 0x9a9f90, roughness: 1 }), spread(26, 2.4, 9, (x, z) => at(x, z, { s: .12 + r() ** 3 * .75, d: .02 })));
  }
  update(t, cam) { wind.value = t; this.skyM.position.copy(cam.position); const k = Math.round(cam.position.z / L); this.groups.forEach((g, i) => { g.position.z = (k + i - 1) * L; }); }
}
