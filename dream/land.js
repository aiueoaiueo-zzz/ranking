import * as THREE from 'three';
import { A, Build, fogGLSL, mossy, packRGB, tri } from './assets.js';
// 広場を中心に、5つの土地が地続きでつながる大地。境目は少しずつ混ざる。
export const R = 108, EDGE = 176, C3 = (r, g, b) => new THREE.Color(r, g, b);
const at = (d) => [Math.sin(d * Math.PI / 180) * R, -Math.cos(d * Math.PI / 180) * R];
// 色: low/high=霧の低い所と空, den=霧の濃さ, gr=草の色, amb=環境光の強さ, sun=光の色, dap=木もれ日の強さ(0〜9)
export const FIELDS = [
  { id: 'forest', at: at(0), low: C3(.034, .045, .042), high: C3(.20, .215, .235), den: .021, gr: C3(.32, .39, .21), amb: .52, sun: C3(2.3, 2.34, 2.55), dap: 9 },
  { id: 'flower', at: at(72), low: C3(.085, .050, .026), high: C3(.40, .235, .14), den: .0165, gr: C3(.62, .47, .22), amb: .50, sun: C3(3.0, 2.05, 1.15), dap: 5 },
  { id: 'marsh', at: at(144), low: C3(.018, .042, .052), high: C3(.13, .25, .31), den: .026, gr: C3(.30, .36, .26), amb: .42, dap: 5, sun: C3(.35, .55, .66) },
  { id: 'snow', at: at(216), low: C3(.050, .050, .078), high: C3(.225, .185, .25), den: .019, gr: C3(.50, .46, .40), amb: .46, sun: C3(1.45, 1.22, 1.30), dap: 4 },
  { id: 'bed', at: at(288), low: C3(.034, .043, .056), high: C3(.17, .20, .26), den: .017, gr: C3(.30, .37, .27), amb: .50, sun: C3(1.7, 1.85, 2.25), dap: 6 },
];
const HUB = { low: C3(.075, .085, .095), high: C3(.40, .37, .46), den: .018, gr: C3(.50, .50, .30), amb: .6, dap: 0, sun: C3(.62, .58, .68) };
export const rng = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const wob = (x, z) => Math.sin(x * .061 + z * .043) * 5 + Math.sin(z * .083 - x * .05) * 4;
// ひまわり畑は果てのない畑: LOOP m ごとに同じ土地がくり返す（高さ・道・草・模様も、すべてこの周期）。端まで歩くと、反対側から出てくる
export const LOOP = 120; export const wr = (d) => STAGE.k === 1 ? d - LOOP * Math.round(d / LOOP) : d; // いちばん近い写しまでの差
// 1ステージ=1つの土地。その土地が果てまで続く
export const STAGE = { k: 0, n: 0, r: 46 }; // k:土地、n:何番目のステージか
export const ORDER = [0, 1, 3, 4];
// 丘のステージでは、大きな寝顔の上も歩ける。f はその高さ
export const RISE = { f: null };
// 雪原の池。氷の上は歩ける
export const POND = { x: FIELDS[3].at[0] - 3, z: FIELDS[3].at[1] + 4, r: 11, y: -.85 };
export const pondD = (x, z) => { const a = Math.atan2(z - POND.z, x - POND.x); return Math.hypot(x - POND.x, z - POND.z) - .8 * Math.sin(a * 3) - .5 * Math.sin(a * 5 + 1); }; // 池の中心からの、ふちのゆがみを除いた距離
export const floor = (x, z) => STAGE.k === 3 && pondD(x, z) < POND.r + .5 ? Math.max(POND.y, height(x, z)) : RISE.f ? Math.max(RISE.f(x, z), height(x, z)) : height(x, z);
export const weight = (k, x, z) => { if (STAGE.k >= 0) return k === STAGE.k ? 1 : 0; const [a, b] = FIELDS[k].at; return 1 - ss(44, 76, Math.hypot(x - a, z - b) + wob(x, z)); };
export function height(x, z) {
  if (STAGE.k === 1) { const q = 6.283185307 / LOOP; return .55 * Math.sin(q * x + 1) * Math.cos(q * z) + .22 * Math.sin(q * (3 * x + 2 * z)) + .07 * Math.sin(q * (10 * x - 8 * z)) * Math.sin(q * 11 * z); }
  const r = Math.hypot(x, z), hub = ss(4, 24, r); let h = hub * (.55 * Math.sin(x * .052 + 1) * Math.cos(z * .047) + .22 * Math.sin(x * .16 + z * .11) + .07 * Math.sin(x * .55 - z * .4) * Math.sin(z * .6));
  const m = FIELDS[2].at, dm = Math.hypot(x - m[0], z - m[1]) + wob(x, z) * .6, k = 1 - ss(38, 56, dm); h = h * (1 - k) + k * (-.42 + .09 * Math.sin(x * .3) * Math.sin(z * .27)); h += .5 * Math.exp(-(((dm - 60) / 9) ** 2));
  const b = FIELDS[4].at, db = Math.hypot(x - b[0], z - b[1]); h += 7.5 * Math.exp(-((db / 27) ** 2));
  if (STAGE.k === 3) { const d = pondD(x, z), q = 1 - ss(POND.r - .2, POND.r + 7, d); return h * (1 - q) + q * POND.y - 9 * ss(-POND.r, 3 - POND.r, -d); }
  if (STAGE.k >= 0) return h; return h + ss(EDGE - 8, EDGE + 32, r + wob(x, z) * .5) * 22;
}
export const WATER = -.16;
// 忘れ物のまわりは、土がむき出し
const BARE = [];
// 道: 広場から各土地へ、そして隣どうしの土地へ
const segs = []; { const way = (a, b, s, end = 1) => { let p = null; for (let i = 0; i <= 18; i++) { const t = i / 18 * end, dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), o = Math.sin(t * Math.PI) * (Math.sin(t * 7 + s) * 5 + Math.sin(t * 3 + s * 2) * 6), q = [a[0] + dx * t - dz / l * o, a[1] + dz * t + dx / l * o]; if (p) segs.push([...p, ...q]); p = q; } }; FIELDS.forEach((f, i) => { way([0, 0], f.at, i * 1.7); way(f.at, FIELDS[(i + 1) % 5].at, i * 2.3 + 1); }); }
const loops = []; { const q = 6.283185307 / LOOP, A = (t) => [t, 6 * Math.sin(q * t) + 3 * Math.sin(2 * q * t + 1)], B = (t) => [5 * Math.sin(q * t + 2) + 3 * Math.sin(3 * q * t), t]; for (const f of [A, B]) for (let t = -84; t < 84; t += 6) loops.push([...f(t), ...f(t + 6)]); } // ひまわり畑の道。端と端がつながる
export function pathDist(x, z) { let m = 1e9; x = wr(x); z = wr(z); for (const [a, b, c, d] of STAGE.k === 1 ? loops : segs) { const ux = c - a, uz = d - b, t = Math.max(0, Math.min(1, ((x - a) * ux + (z - b) * uz) / (ux * ux + uz * uz))), px = x - a - ux * t, pz = z - b - uz * t, q = px * px + pz * pz; if (q < m) m = q; } return Math.sqrt(m); }
// 障害物（円）
const hash = new Map(), hk = (x, z) => Math.floor(x / 6) * 1000 + Math.floor(z / 6);
// ステージを切り替える前に、前の土地の記録を消す
export function setStage(n) { const k = ORDER[n]; STAGE.k = k; STAGE.n = n; if (k === 1) FIELDS[1].at = [0, 0]; RISE.f = null; hash.clear(); STUMPS.length = HEADS.length = 0; BARE.length = 0; const [x, z] = FIELDS[k].at; if (k !== 3) BARE.push(k ? [x + 1.2, z + 1.6] : [x + 1.6, z - 2]); }
export function block(x, z, r, off) { const o = { x, z, r, off }; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const k = hk(x + i * 6, z + j * 6); if (!hash.has(k)) hash.set(k, []); hash.get(k).push(o); } return o; }
export function collide(p, r) { const X = wr(p.x), Z = wr(p.z); for (const o of hash.get(hk(X, Z)) || []) { if (o.off) continue; const dx = wr(p.x) - o.x, dz = wr(p.z) - o.z, d = Math.hypot(dx, dz), m = o.r + r; if (d < m && d > 1e-4) { p.x += dx / d * (m - d); p.z += dz / d * (m - d); } } }
export const solidAt = (x, z, y = 0) => (hash.get(hk(wr(x), wr(z))) || []).some((o) => !o.off && !(y > o.h) && Math.hypot(o.x - wr(x), o.z - wr(z)) < o.r);
export const clearAt = (x, z, r) => !(STAGE.k === 3 && pondD(x, z) < POND.r + 2 + r) && !(hash.get(hk(x, z)) || []).some((o) => Math.hypot(o.x - x, o.z - z) < o.r + r);

// 幹・枝・葉を1本にまとめる
class Tree {
  constructor() { this.w = [[], [], [], []]; this.l = [[], [], [], []]; }
  add(b, g) { const o = b[0].length / 3; b[0].push(...g.attributes.position.array); b[1].push(...g.attributes.normal.array); b[2].push(...g.attributes.uv.array); for (const i of g.index.array) b[3].push(i + o); }
  limb(pts, r0, r1, seg, rs, root = 0) { const cv = new THREE.CatmullRomCurve3(pts), g = new THREE.TubeGeometry(cv, seg, 1, rs, false), p = g.attributes.position, u = g.attributes.uv, L = cv.getLength(), v = new THREE.Vector3(); for (let s = 0; s <= seg; s++) { const t = s / seg, q = cv.getPointAt(t), y = t * L; for (let k = 0; k <= rs; k++) { const i = s * (rs + 1) + k, a = k / rs * 6.2832, f = (r0 + (r1 - r0) * t) * (1 + root * Math.exp(-y * 1.5) * (.75 + .5 * Math.sin(a * 5 + 1)) + .05 * Math.sin(a * 3 + y * .7)); v.fromBufferAttribute(p, i).sub(q).multiplyScalar(f).add(q); p.setXYZ(i, v.x, v.y, v.z); u.setXY(i, k / rs * (r0 > .3 ? 2 : 1), y / 2.6); } } g.computeVertexNormals(); this.add(this.w, g); return cv; }
  leaf(p, s, r) { const g = new THREE.PlaneGeometry(s, s).translate(0, s * .42, 0); g.applyMatrix4(new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromEuler(new THREE.Euler((r() - .3) * 2.2, r() * 6.28, (r() - .5) * 2)), new THREE.Vector3(1, 1, 1))); const n = g.attributes.normal; for (let i = 0; i < 4; i++) n.setXYZ(i, n.getX(i) * .3, .9, n.getZ(i) * .3); this.add(this.l, g); }
  done() { return [this.w, this.l].map((b) => { const g = new THREE.BufferGeometry(); ['position', 'normal', 'uv'].forEach((k, i) => g.setAttribute(k, new THREE.Float32BufferAttribute(b[i], i === 2 ? 2 : 3))); g.setIndex(b[3]); return g; }); }
}
const P3 = (x, y, z) => new THREE.Vector3(x, y, z);
function wild(near, seed) { // 森の木: 高い幹から、下の枝まで葉をつける
  const t = new Tree(), r = rng(seed); t.limb([P3(0, -.4, 0), P3(.1, 5, .06), P3(-.12, 12, .1), P3(.15, 22, -.1), P3(0, 34, 0)], .5, .16, near ? 22 : 9, near ? 14 : 6, 1);
  for (let k = 0; k < 9; k++) { const y = 4.6 + k * 1.9 + r(), a = k * 2.4 + r(), l = 2.6 + r() * 2.8, c = Math.cos(a), s = Math.sin(a), cv = t.limb([P3(0, y, 0), P3(c * l * .4, y + .5 + r() * .5, s * l * .4), P3(c * l * .75 + r() - .5, y + .8, s * l * .75 + r() - .5), P3(c * l, y + .5 + r() * .8, s * l)], .13, .025, near ? 7 : 3, near ? 6 : 3); const n = near ? 9 : 4; for (let i = 0; i < n; i++) t.leaf(cv.getPointAt(.35 + .65 * (i + r()) / n), (near ? 1.5 : 2.5) + r() * .7, r); }
  if (near) for (let k = 0; k < 6; k++) { const a = k * 1.05 + r() * .6, l = 1 + r() * 1.1, c = Math.cos(a), s = Math.sin(a); t.limb([P3(c * .3, .75, s * .3), P3(c * .75, .2, s * .75), P3(c * (.75 + l * .5) - s * .2, .1, s * (.75 + l * .5) + c * .2), P3(c * (.8 + l), -.12, s * (.8 + l))], .17, .035, 7, 6); } // 地をはう根
  return t.done();
}
// 裂けた皮の幹。cv=幹の曲がり、r0→r1=太さ、RS×HS=細かさ
const H3 = (x, y, z) => { const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return n - Math.floor(n); }, no = (x, y, z) => { const a = Math.floor(x), b = Math.floor(y), c = Math.floor(z), f = (t) => t * t * (3 - 2 * t), l = (p, q, t) => p + (q - p) * t, u = f(x - a), v = f(y - b), w = f(z - c); return l(l(l(H3(a, b, c), H3(a + 1, b, c), u), l(H3(a, b + 1, c), H3(a + 1, b + 1, c), u), v), l(l(H3(a, b, c + 1), H3(a + 1, b, c + 1), u), l(H3(a, b + 1, c + 1), H3(a + 1, b + 1, c + 1), u), v), w); };
function barkGeo(pts, r0, r1, RS, HS, seed) {
  const cv = new THREE.CatmullRomCurve3(pts.map((p) => P3(...p))), len = cv.getLength(), top = 9, n = (RS + 1) * (HS + 1), P = new Float32Array(n * 3), U = new Float32Array(n * 2), K = new Float32Array(n * 3), ix = [], rg = (...p) => 1 - Math.abs(no(...p) * 2 - 1);
  for (let s = 0; s <= HS; s++) { const y = (top + .4) * (s / HS) ** 1.25, c = cv.getPointAt(y / len), t = y / len, end = 1 - ss(.86, 1, s / HS); for (let k = 0; k <= RS; k++) {
    const a = (k % RS) / RS * 6.28319, ca = Math.cos(a), sa = Math.sin(a), f = (r0 + (r1 - r0) * t) * (1 + Math.exp(-y * 1.5) * (.75 + .5 * Math.sin(a * 5 + 1)) + .05 * Math.sin(a * 3 + y * .7)), X = ca * r0 * 10 + seed * 7, Z = sa * r0 * 10, wv = no(X * .5, y * .9, Z * .5) * 1.6, v1 = rg(X * 1.25 + wv, y * .55, Z * 1.25 + wv), v2 = rg(X * 2.7 + wv, y * 1.5 + 9, Z * 2.7), cr = Math.max(0, v1 - .62) / .38, c2 = Math.max(0, v2 - .7) / .3, R = f * (.985 + .06 * end) + (.03 - .085 * cr ** .8 - .03 * c2) * end, i = s * (RS + 1) + k, sh = Math.max(.15, 1 - (.8 * cr + .4 * c2) * end);
    P.set([c.x + ca * R, c.y, c.z + sa * R], i * 3); U.set([k / RS * 2, y / 2.6], i * 2); K.set([sh, sh * .97, sh * .93], i * 3); if (s < HS && k < RS) ix.push(i, i + RS + 1, i + 1, i + 1, i + RS + 1, i + RS + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('color', new THREE.BufferAttribute(K, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
export const STUMPS = []; export const BOUGH = 7.5; export const HEADS = []; // 実のなる木 {x,z:実の位置, tx,tz:幹}
const EXT = 440, MN = 440; const wind = { value: 0 };
const flipFix = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace(/gl_FrontFacing \? 1\.0 : - ?1\.0/, '1.0')); };
export class Pool { // 近くにある個体だけを描くインスタンス群
  constructor(scene, parts, cap) { this.cap = cap; this.m = parts.map(([g, m]) => { const o = new THREE.InstancedMesh(g, m, cap); o.frustumCulled = false; o.count = 0; o.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3); scene.add(o); return o; }); }
  begin() { this.n = 0; } put(M, c) { if (this.n >= this.cap) return; for (const o of this.m) { o.setMatrixAt(this.n, M); if (c) o.setColorAt(this.n, c); } this.n++; }
  end() { for (const o of this.m) { o.count = this.n; o.instanceMatrix.needsUpdate = true; o.instanceColor.needsUpdate = true; } }
}
export class Land {
  // 草を抜いて、土をむき出しにする（顔が抜ける穴のまわり）
  bald(l, r) { const d = this.tA.image.data, H = THREE.DataUtils.toHalfFloat, F = THREE.DataUtils.fromHalfFloat; for (const { x, z } of l) { const c = Math.floor((x / EXT + .5) * MN), e = Math.floor((z / EXT + .5) * MN); for (let j = e - 7; j <= e + 7; j++) for (let i = c - 7; i <= c + 7; i++) { const o = (j * MN + i) * 4 + 1, q = Math.max(0, Math.hypot(((i + .5) / MN - .5) * EXT - x, ((j + .5) / MN - .5) * EXT - z) - r) * .9; d[o] = H(Math.min(F(d[o]), q)); } } this.tA.needsUpdate = true; }
  constructor(scene, low) {
    this.scene = scene; this.low = low; scene.fog = new THREE.Fog(0, .03, 0);
    this.skyU = { lo: { value: C3(0, 0, 0) }, hi: { value: 0 } };
    this.skyM = new THREE.Mesh(new THREE.SphereGeometry(190, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.skyU, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 d;uniform vec3 lo;uniform float hi;${fogGLSL}void main(){gl_FragColor=vec4(skyFog(normalize(d).y,lo,hi),1.);}` })); this.skyM.renderOrder = -5; this.skyM.frustumCulled = false; scene.add(this.skyM);
    this.hemi = new THREE.HemisphereLight(0xd9d2ea, 0x2c3326, .75); this.sun = new THREE.DirectionalLight(0xffffff, 1.05); this.sun.position.set(-5, 11, -7); this.back = new THREE.DirectionalLight(0xb9c7c2, .4); this.back.position.set(4, 5, 9); scene.add(this.hemi, this.sun, this.sun.target, this.back);
    { const s = this.sun, h = s.shadow, R = low ? 15 : 20; s.castShadow = true; h.mapSize.set(low ? 1024 : 2048, low ? 1024 : 2048); Object.assign(h.camera, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 70 }); h.radius = low ? 2 : 3; h.normalBias = .05; h.bias = -.0006; h.intensity = .85; this.sc = R * 2 / h.mapSize.x; }
    this.plan(); this.maps(); this.ground(); this.water(); this.patches(); this.trees(); this.mood = { low: HUB.low.clone(), high: HUB.high.clone(), den: HUB.den, amb: 1, dap: 0, sun: HUB.sun.clone() }; this.w = [0, 0, 0, 0, 0];
  }
  // 影を落とす物と受ける物を決める。地面・草・遠くの板・手元の物は、影を落とさない
  shade(cam) { const no = new Set(cam.children); this.scene.traverse((o) => { if (no.has(o.parent) || no.has(o)) no.add(o); if (!o.isMesh || !o.material.isMeshStandardMaterial) return; o.receiveShadow = o.geometry.type !== 'SphereGeometry'; /* 目玉には、まぶたの影を落とさない */ o.castShadow = !no.has(o) && !o.userData.flat && !o.material.transparent && !(this.low && (o.userData.thin || o.material.map === A.leaf_pine || o.isInstancedMesh && o.instanceMatrix.count > 100)); }); }
  // 使い終わった土地の後片づけ（共有の画像は残す）
  static free(scene, land) { scene.traverse((o) => { o.geometry?.dispose(); for (const m of [o.material].flat()) m?.dispose(); if (o.isInstancedMesh) o.dispose(); }); land.tA.dispose(); land.tB.dispose(); }
  static env(r) { const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 d;void main(){vec3 n=normalize(d);float g=smoothstep(.12,.7,n.y+.12*n.z);vec3 c=mix(vec3(.13,.145,.14),vec3(1.02,.97,1.1),g);c=mix(c,vec3(.05,.052,.045),smoothstep(.05,-.3,n.y));gl_FragColor=vec4(c,1.);}` }))); const p = new THREE.PMREMGenerator(r), t = p.fromScene(s, .03).texture; p.dispose(); return t; }
  plan() { // 顔のなる木と切り株の場所を先に決める
    const [fx, fz] = FIELDS[STAGE.k].at, hr = rng(31 + STAGE.k), forest = STAGE.k === 0;
    for (let i = 0; forest && i < 16000 && HEADS.length < 20; i++) { const x = fx + (hr() - .5) * 90, z = fz + (hr() - .5) * 90, d = pathDist(x, z); if (weight(0, x, z) < .6 || d < 1.9 || d > 4.6 || HEADS.some((o) => Math.hypot(o.x - x, o.z - z) < 7.5)) continue; let b = null; for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283, tx = x + Math.cos(a) * 3.4, tz = z + Math.sin(a) * 3.4, q = pathDist(tx, tz); if (!b || q > b.q) b = { q, tx, tz }; } if (b.q < 3.6 || Math.hypot(b.tx - fx - 1.6, b.tz - fz + 2) < 3 || !clearAt(b.tx, b.tz, 2)) continue; HEADS.push({ x, z, tx: b.tx, tz: b.tz }); block(b.tx, b.tz, .7); }
    for (const o of HEADS) block(o.x, o.z, 1.3, true); // 実の真下には木を生やさない
    for (let i = 0; i < 9000 && STUMPS.length < 11; i++) { const x = fx + (hr() - .5) * 86, z = fz + (hr() - .5) * 86, d = pathDist(x, z); if (d < 1.9 || d > 5 || Math.hypot(x - fx, z - fz) > STAGE.r - 5 || STAGE.k === 4 && Math.hypot(x - fx, z - fz) < 24 || STUMPS.some((o) => Math.hypot(o.x - x, o.z - z) < 11) || !clearAt(x, z, 1.4)) continue; const s = .8 + hr() * .35; STUMPS.push({ x, z, s, y: height(x, z) + .58 * s }); block(x, z, .46 * s); BARE.push([x, z]); }
  }
  maps() { // 地形の情報をテクスチャにし、草のシェーダーから読む
    const a = new Float32Array(MN * MN * 4), b = new Float32Array(MN * MN * 4), H = THREE.DataUtils.toHalfFloat, ha = new Uint16Array(a.length), hb = new Uint16Array(a.length); this.raw = [a, b];
    for (let j = 0; j < MN; j++) for (let i = 0; i < MN; i++) { const x = ((i + .5) / MN - .5) * EXT, z = ((j + .5) / MN - .5) * EXT, o = (j * MN + i) * 4, pd = STAGE.k !== 3 && Math.hypot(x, z) < 230 ? Math.min(20, pathDist(x, z)) : 20; a[o] = height(x, z); a[o + 1] = Math.min(pd, ...BARE.map(([u, v]) => Math.hypot(wr(x - u), wr(z - v)) * .8)); a[o + 2] = weight(0, x, z); a[o + 3] = weight(1, x, z); b[o] = weight(2, x, z); b[o + 1] = weight(3, x, z); b[o + 2] = weight(4, x, z); b[o + 3] = 1; }
    for (let i = 0; i < a.length; i++) { ha[i] = H(a[i]); hb[i] = H(b[i]); }
    [this.tA, this.tB] = [ha, hb].map((d) => { const t = new THREE.DataTexture(d, MN, MN, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; });
  }
  ground() {
    const N = 11, S = EXT / N, q = this.low ? 26 : 36, u = { tD: { value: A.dirt }, tN: { value: A.dirt_n }, tG: { value: A.grass }, tP: { value: A.plaster }, tA: { value: this.tA }, tB: { value: this.tB } };
    const m = new THREE.MeshStandardMaterial({ roughness: 1 }); m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vG;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvG=(modelMatrix*vec4(position,1.)).xz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tD,tN,tG,tP,tA,tB;varying vec2 vG;float wet,pathK,sn;')
        .replace('#include <map_fragment>', `vec2 u=vG*.325;vec3 b=texture2D(tP,vG/10.909091).rgb,b2=texture2D(tP,vG/2.7272727).rgb,b3=texture2D(tP,vG/40.).rgb;/* どの模様も120mで1周 */vec4 ma=texture2D(tA,vG/${EXT}.+.5),mb=texture2D(tB,vG/${EXT}.+.5);
          pathK=(1.-smoothstep(.95,1.95,ma.g+(b2.g-.4)*1.6));sn=smoothstep(.25,.75,mb.g+(b.g-.4)*.9*min(1.,mb.g*4.));
          vec3 d=texture2D(tD,u).rgb*mix(texture2D(tD,u*.3076923).rgb,vec3(.12),.4)*7.,gr=texture2D(tG,u*1.3333333).rgb;d=mix(d,vec3(dot(d,vec3(.33))),.45)*vec3(1.05,.98,1.02);
          float gl=dot(gr,vec3(.33));gr=mix(gr,vec3(gl),.35)*mix(.55,1.35,b.g);gr=mix(gr,vec3(gl)*vec3(2.2,1.65,.85),ma.a*.85);gr=mix(gr,vec3(gl)*vec3(1.15,1.3,1.35),mb.b*.7);
          gr=mix(gr,d*vec3(.85,.8,.55),smoothstep(.45,.75,b2.r*.5+b.g*.5)*(.75-mb.b*.35));gr=mix(gr,d*vec3(.55,.62,.6),mb.r*.8);
          wet=pathK*smoothstep(.42,.62,b2.g*.6+b.g*.5)*(1.-ma.a*.8);wet=max(wet,mb.r*smoothstep(.06,-.12,ma.r));vec3 c=mix(gr*.85,d*1.15+.018,pathK);c*=1.-wet*.5;
          float sp=sn*(1.-pathK*.55*smoothstep(.35,.6,b2.g));c=mix(c,vec3(.63,.62,.69)*(.86+.2*b2.r+.1*b3.r),sp);sn=sp;wet*=1.-sp;diffuseColor.rgb=c;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(mix(.95,.42,wet*wet),.62,sn);')
        .replace('#include <normal_fragment_maps>', `vec2 q=(texture2D(tN,u*mix(1.,.45,sn)).xy*2.-1.)*(1.-wet*.85)*mix(1.,.38,sn);normal=normalize(normal+(viewMatrix*vec4(q.x,0.,-q.y,0.)).xyz*.9);`); };
    this.tiles = []; for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) { const cx = (a + .5) * S - EXT / 2, cz = (b + .5) * S - EXT / 2; if (Math.hypot(cx, cz) > 235) continue; const g = new THREE.PlaneGeometry(S, S, q, q).rotateX(-Math.PI / 2), p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3(), e = .5; for (let i = 0; i < p.count; i++) { const x = p.getX(i) + cx, z = p.getZ(i) + cz; p.setY(i, height(x, z)); v.set(height(x - e, z) - height(x + e, z), 2 * e, height(x, z - e) - height(x, z + e)).normalize(); n.setXYZ(i, v.x, v.y, v.z); } g.computeBoundingSphere(); const o = new THREE.Mesh(g, m); o.position.set(cx, 0, cz); o.userData.flat = true; this.scene.add(o); this.tiles.push(o); }
  }
  water() {
    const [x, z] = FIELDS[2].at, m = new THREE.MeshStandardMaterial({ color: 0x0a1214, roughness: .07, metalness: .1, transparent: true, opacity: .84, envMapIntensity: 1.1 }); m.onBeforeCompile = (s) => { s.uniforms.wT = wind; s.uniforms.tN = { value: A.plaster_n }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vG;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvG=(modelMatrix*vec4(position,1.)).xz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float wT;uniform sampler2D tN;varying vec2 vG;').replace('#include <normal_fragment_maps>', 'vec2 q=(texture2D(tN,vG*.09+wT*.006).xy+texture2D(tN,vG*.13-wT*.008).xy-1.);normal=normalize(normal+(viewMatrix*vec4(q.x,0.,q.y,0.)).xyz*.16);'); };
    const o = this.waterM = new THREE.Mesh(new THREE.CircleGeometry(66, 48).rotateX(-Math.PI / 2), m); o.position.set(x, WATER, z); this.scene.add(o);
  }
  // 草・シダ・落ち葉: プレイヤーの周囲だけを敷き詰め、歩くと前へ回り込む
  patch(geo, mat, n, size, body, seed) {
    const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); const r = rng(seed), o = new Float32Array(n * 4); for (let i = 0; i < o.length; i++) o[i] = r(); g.setAttribute('off', new THREE.InstancedBufferAttribute(o, 4)); g.instanceCount = n;
    mat.onBeforeCompile = (s) => { Object.assign(s.uniforms, { wT: wind, tA: { value: this.tA }, tB: { value: this.tB } }); flipFix(s);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 off;uniform float wT;uniform sampler2D tA,tB;varying vec3 vC;').replace('#include <beginnormal_vertex>', `
        vec2 gp=off.xy*${size.toFixed(1)};gp-=${size.toFixed(1)}*floor((gp-cameraPosition.xz)/${size.toFixed(1)}+.5);vec4 ma=textureLod(tA,gp/${EXT}.+.5,0.),mb=textureLod(tB,gp/${EXT}.+.5,0.);float hub=max(0.,1.-ma.b-ma.a-mb.r-mb.g-mb.b);
        float sc=0.,fade=1.-smoothstep(${(size * .36).toFixed(1)},${(size * .5).toFixed(1)},distance(gp,cameraPosition.xz));vC=vec3(1.);vec3 tl=vec3(0.);float bend=0.;${body}
        sc*=fade*smoothstep(${(EDGE + 25).toFixed(1)},${(EDGE + 5).toFixed(1)},length(gp));float ca=cos(off.z*6.283),sa=sin(off.z*6.283);mat3 rm=mat3(ca,0.,-sa,0.,1.,0.,sa,0.,ca);vec3 objectNormal=rm*normal;`)
        .replace('#include <begin_vertex>', `vec3 transformed=rm*(position+tl*position.y)*sc;transformed.xz+=bend*position.y*position.y*sc*vec2(sin(wT*1.1+gp.x*.5235988+gp.y*.3141593)+.4*sin(wT*3.1+gp.y*1.6755161),.6*sin(wT*.9+gp.x*.7853982));transformed+=vec3(gp.x,ma.r,gp.y);`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vC;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb*=vC;'); };
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.userData.flat = true; this.scene.add(m);
  }
  patches() {
    const D = THREE.DoubleSide, low = this.low, mg = (gs) => { const o = new THREE.BufferGeometry(); let c = 0; const ix = [], b = { position: [], normal: [], uv: [] }; for (const g of gs) { for (const k in b) b[k].push(...g.attributes[k].array); for (const i of g.index.array) ix.push(i + c); c += g.attributes.position.count; } for (const k in b) o.setAttribute(k, new THREE.Float32BufferAttribute(b[k], k === 'uv' ? 2 : 3)); o.setIndex(ix); return o; };
    const bl = []; for (let k = 0; k < 8; k++) { const g = new THREE.PlaneGeometry(.016, 1, 1, 3).translate(0, .5, 0), p = g.attributes.position, a = k * 2.4, o = .1 * Math.sqrt(k), l = .6 + (k * 7 % 5) * .11; for (let i = 0; i < p.count; i++) { const t = p.getY(i), x = p.getX(i) * (1 - t * .85), bnd = t * t * .5; p.setXYZ(i, x * Math.cos(a) + Math.cos(a * 1.7) * o + bnd * Math.sin(a), t * l * (1 - bnd * .3), -x * Math.sin(a) + Math.sin(a * 1.7) * o + bnd * Math.cos(a)); } const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, Math.sin(a) * .3, 1, Math.cos(a) * .3); bl.push(g); }
    const col = (k) => k.map((c) => `vec3(${c.r},${c.g},${c.b})`), [g0, g1, g2, g3, g4, gh] = col([...FIELDS.map((f) => f.gr), HUB.gr]);
    this.patch(mg(bl), new THREE.MeshStandardMaterial({ side: D, roughness: .85, envMapIntensity: .6 }), low ? 4800 : 15000, 40, `float dn=1.;dn*=1.-mb.g*.86;dn*=1.-mb.r*step(ma.r,-.1)*.9;dn*=smoothstep(1.,2.1,ma.g+off.w*.6);sc=step(off.z*.97,dn)*(.2+off.w*.32)*(1.+ma.a*.9+mb.b*.35+hub*.55)*(1.+.7*mb.r);bend=.09;vC=(${g0}*ma.b+${g1}*ma.a+${g2}*mb.r+${g3}*mb.g+${g4}*mb.b+${gh}*hub)*(.24+.5*fract(off.w*7.3))*.8;`, 1);
    const fg = []; for (let k = 0; k < 9; k++) { const g = new THREE.PlaneGeometry(.42, 1, 2, 7).translate(0, .5, 0), p = g.attributes.position, a = k / 9 * 6.28 + (k % 2) * .3, l = .8 + (k * 37 % 10) / 22; for (let i = 0; i < p.count; i++) { const t = p.getY(i), x = p.getX(i), o = Math.sin(t * 1.35) * .95 * l, y = (Math.sin(t * 2.25) * .62 + .02 - Math.abs(x) * .25) * l; p.setXYZ(i, x * Math.cos(a) * l + o * Math.sin(a), y, -x * Math.sin(a) * l + o * Math.cos(a)); } g.computeVertexNormals(); const n = g.attributes.normal; for (let i = 0; i < n.count; i++) { const s = n.getY(i) < 0 ? -1 : 1; n.setXYZ(i, n.getX(i) * s * .5, Math.abs(n.getY(i)) + .5, n.getZ(i) * s * .5); } fg.push(g); }
    if (STAGE.k === 0) this.patch(mg(fg), new THREE.MeshStandardMaterial({ map: A.fern, alphaTest: .45, side: D, roughness: .8, envMapIntensity: .6 }), low ? 480 : 1500, low ? 38 : 48, 'sc=step(off.w,ma.b*.95+hub*.03)*smoothstep(1.7,2.4,ma.g)*(.65+off.z*.85);bend=.04;vC=vec3(.86,.92,.92)*(.5+.6*fract(off.w*7.7));', 2);
    const lf = new THREE.PlaneGeometry(.075, .11, 2, 2).rotateX(-Math.PI / 2), lp = lf.attributes.position; for (let i = 0; i < lp.count; i++) { lp.setY(i, .012 + Math.abs(lp.getX(i)) * .5 + lp.getZ(i) ** 2 * 3); if (Math.abs(lp.getZ(i)) > .04) lp.setX(i, lp.getX(i) * .35); } lf.computeVertexNormals();
    if (STAGE.k < 2) this.patch(lf, new THREE.MeshStandardMaterial({ side: D, roughness: .7 }), low ? 1200 : 2600, STAGE.k === 1 ? 20 : 22, 'sc=step(off.w,ma.b*.9+ma.a*.6+hub*.12)*(.6+off.z*.9);vC=mix(vec3(.10,.055,.03),vec3(.26,.16,.07),fract(off.w*13.));', 3);
  }
  trees() {
    const r = rng(12), low = this.low; this.list = []; this.bush = []; this.trunk = [];
    const [fx, fz] = FIELDS[0].at;
    for (let i = 0; i < 16000; i++) { const x = fx + (r() - .5) * 200, z = fz + (r() - .5) * 200, w = weight(0, x, z); if (r() > w * 1.1 - .1 || pathDist(x, z) < 2.7 || !clearAt(x, z, 2.1) || Math.hypot(x - fx - 1.6, z - fz + 2) < 3) continue; const s = .65 + r() * .55; this.trunk.push({ x, z, y: height(x, z) - .1, r: r() * 6.28, s, rx: (r() - .5) * .1, rz: (r() - .5) * .1, c: new THREE.Color().setHSL(.2 + r() * .1, .05, .55 + r() * .4) }); block(x, z, .62 * s); }
    const spots = FIELDS.map((f) => f.at); for (let i = 0; STAGE.k !== 1 && i < 15000; i++) { const x = (r() - .5) * 420, z = (r() - .5) * 420, d = Math.hypot(x, z); if (d > 208 || d < 24) continue; const w = spots.map((_, k) => weight(k, x, z)), edge = ss(EDGE - 14, EDGE + 2, d), hub = Math.max(0, 1 - w.reduce((a, b) => a + b, 0)); const dn = Math.max(edge * .8, w[0] * .13 + w[3] * .035 + hub * .055 + w[4] * .01 + w[2] * .012); if (r() > dn) continue; if (pathDist(x, z) < 4.2 || (w[4] > .3 && Math.hypot(x - spots[4][0], z - spots[4][1]) < 46) || (w[1] > .4 && !edge) || (w[3] > .3 && Math.hypot(x - spots[3][0], z - spots[3][1]) < 36 && !edge) || height(x, z) < WATER + .05) continue; if (!clearAt(x, z, 1.7)) continue;
      const t = r(), sn = w[3], o = { x, z, y: height(x, z) - .15, r: r() * 6.28, c: new THREE.Color().setHSL(.2 + r() * .1, .05, .5 + r() * .4 + sn * .5), sn };
      if (w[0] > .3 && t < .6 && !edge) { o.s = 1.8 + r() * 2; o.y -= .15; this.bush.push(o); } else { o.s = (edge > .5 ? 15 : 10) + r() * 8; o.k = t < .62 ? 1 : t < .8 ? 0 : t < .95 || sn > .2 ? 2 : 3; this.list.push(o); block(x, z, .35); } }
    // 遠くの低木も板で補う
    const far = (k) => { const g = new THREE.PlaneGeometry(.75, 1).translate(0, .5, 0), u = g.attributes.uv, n = g.attributes.normal; for (let i = 0; i < 4; i++) { u.setX(i, (k + u.getX(i)) / 4); n.setXYZ(i, 0, .8, .6); } return g; }, soft = (m) => { m.onBeforeCompile = (s) => { flipFix(s); s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.3,.6,.1))),.55)*vec3(.31,.36,.25);'); }; return m; }, D = THREE.DoubleSide;
    const fm = soft(new THREE.MeshStandardMaterial({ map: A.far, alphaTest: .42, side: D, roughness: 1, envMapIntensity: .5 })); this.far = [0, 1, 2, 3].map((k) => new Pool(this.scene, [[far(k), fm]], 420));
    const nd = soft(new THREE.MeshStandardMaterial({ map: A.leaf_pine, alphaTest: .4, side: D, roughness: .9, envMapIntensity: .55 })), al = soft(new THREE.MeshStandardMaterial({ map: A.leaf_ash, alphaTest: .4, side: D, roughness: .75, envMapIntensity: .7 })), snow = STAGE.k === 3, mk = [0, -.2, 0, 0, -.06][STAGE.k], ob = mossy(new THREE.MeshStandardMaterial({ map: A.oak, roughness: .85, color: 0xd2ccc2 }), mk, snow), rb = mossy(new THREE.MeshStandardMaterial({ map: A.oak, roughness: .8, color: 0xc4bcae, vertexColors: true }), mk - .03, snow);
    this.near = new Pool(this.scene, [[A.env.ps_bark, mossy(new THREE.MeshStandardMaterial({ map: A.pine, roughness: 1, color: 0x9a9a92 }), mk, snow)], [A.env.ps_leaf, nd]], low ? 4 : 10); this.nearB = new Pool(this.scene, [[A.env.b1_bark, ob], [A.env.b1_leaf, al]], low ? 7 : 16);
    this.trunks = new Pool(this.scene, wild(true, 5).map((g, i) => [g, i ? al : ob]), low ? 34 : 60); this.trunkF = new Pool(this.scene, wild(false, 5).map((g, i) => [g, i ? al : ob]), low ? 260 : 420); for (const P of [...this.far, this.trunkF]) for (const o of P.m) o.userData.flat = true;
    // すぐ近くの幹には、本当に裂けて盛り上がった皮をかぶせる
    this.bark = new Pool(this.scene, [[barkGeo([[0, -.4, 0], [.1, 5, .06], [-.12, 12, .1], [.15, 22, -.1], [0, 34, 0]], .5, .16, low ? 56 : 96, low ? 60 : 110, 3), rb]], low ? 5 : 10); this.barkH = new Pool(this.scene, [[barkGeo([[0, -.4, 0], [.1, 4, .1], [-.1, 9, 0], [.1, 16, 0], [0, 26, 0]], .62, .22, low ? 56 : 104, low ? 60 : 110, 8), rb]], low ? 2 : 5); for (const P of [this.bark, this.barkH]) for (const o of P.m) o.userData.flat = true; this.hung = HEADS.map((o) => { const dx = (o.x - o.tx) / 3.4, dz = (o.z - o.tz) / 3.4; return { x: o.tx, z: o.tz, y: height(o.tx, o.tz), r: Math.atan2(-dz, dx), s: 1, c: new THREE.Color(1, 1, 1) }; });
    // 実のなる木: 太い横枝が、ちゃんと幹から道のほうへ伸びる
    const T = new Tree(), hr2 = rng(8); for (const o of HEADS) { const y = height(o.tx, o.tz), gy = height(o.x, o.z) + BOUGH, dx = (o.x - o.tx) / 3.4, dz = (o.z - o.tz) / 3.4, q = (d, h, s = 0) => P3(o.tx + dx * d - dz * s, h, o.tz + dz * d + dx * s); T.limb([q(0, y - .4), q(.1, y + 4, .1), q(-.1, y + 9), q(.1, y + 16), q(0, y + 26)], .62, .22, 24, 16, 1);
      const cv = T.limb([q(-.1, gy - 1.5), q(1.1, gy - .75, .1), q(2.3, gy - .1, -.1), q(3.4, gy), q(4.8, gy + .15, .3), q(6.4, gy + .9, .1)], .34, .05, 20, 10); for (const e of [-.22, 0, .2]) { const g = new THREE.TorusGeometry(.215 - e * .1, .055, 6, 14); g.applyMatrix4(new THREE.Matrix4().compose(q(3.4 + e, gy + e * .1), new THREE.Quaternion().setFromUnitVectors(P3(0, 0, 1), P3(dx + e, .15, dz).normalize()), P3(1, 1, 1))); T.add(T.w, g); }
      for (let i = 0; i < 16; i++) T.leaf(cv.getPointAt(.68 + .32 * hr2()), 1.1 + hr2() * .7, hr2); for (let k = 0; k < 8; k++) { const a = k * 2.4 + hr2(), h = y + 5.2 + k * 1.5, l = 2.2 + hr2() * 2.4, c = Math.cos(a), s = Math.sin(a); if (k < 3 && c * dx + s * dz > .2) continue; const b = T.limb([P3(o.tx, h, o.tz), P3(o.tx + c * l * .5, h + .7, o.tz + s * l * .5), P3(o.tx + c * l, h + .9, o.tz + s * l)], .15, .03, 6, 6); for (let i = 0; i < 9; i++) T.leaf(b.getPointAt(.35 + .65 * hr2()), 1.4 + hr2() * .8, hr2); } }
    const cap = [], capI = []; for (const o of STUMPS) { const y = height(o.x, o.z), k = o.s; T.limb([P3(o.x, y - .3, o.z), P3(o.x, y + .1, o.z), P3(o.x, o.y, o.z)], .42 * k, .37 * k, 6, 30, .55); const w = T.w[0], c = cap.length / 3; cap.push(o.x, o.y + .004, o.z); for (let i = 0; i <= 30; i++) { const j = w.length - (31 - i) * 3; cap.push(o.x + (w[j] - o.x) * 1.025, o.y + .003, o.z + (w[j + 2] - o.z) * 1.025); if (i < 30) capI.push(c, c + i + 2, c + i + 1); } }
    { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(cap, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(cap.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(capI); const m = new THREE.Mesh(g, tri(A.oak, A.oak_n, .9, { vc: false, bump: .3, dirt: .35, side: D })); m.material.color.set(0xb79a6c); m.frustumCulled = false; this.scene.add(m); this.copies(m); }
    if (HEADS.length) { // 枝からたれる苔と、地面に落ちた枝
      const b = new Build(), q = rng(17), w = new Build(); for (const o of HEADS) { const gy = height(o.x, o.z) + BOUGH, dx = (o.x - o.tx) / 3.4, dz = (o.z - o.tz) / 3.4; for (let i = 0; i < (low ? 9 : 18); i++) { const d = .9 + q() * 5.2, y = d < 3.4 ? gy - .75 * (1 - (d - 1.1) / 2.3) ** 1.4 || gy - .7 : gy + (d - 3.4) * .28, x = o.tx + dx * d, z = o.tz + dz * d; b.straw(low ? 13 : 20, () => P3(x + (q() - .5) * .25, y - .05, z + (q() - .5) * .25), () => P3((q() - .5) * .25, -1, (q() - .5) * .25), .45 + q() * .9, 0x7d8a66, .25, low ? .010 : .007, q); } }
      const m = new THREE.Mesh(b.done(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: D })); m.frustumCulled = false; m.userData.thin = true; this.scene.add(m);
      for (let i = 0; i < (low ? 90 : 200); i++) { const a = q() * 6.28, d = Math.sqrt(q()) * 46, X = fx + Math.sin(a) * d, Z = fz + Math.cos(a) * d, t = q() * 6.28, l = .5 + q() * 2.2, k = .012 + q() ** 3 * .06, pts = []; if (pathDist(X, Z) < 1.4 || !clearAt(X, Z, .6)) continue; for (let j = 0; j < 5; j++) { const e = j / 4 - .5, x = X + Math.cos(t) * l * e + (q() - .5) * .15, z = Z + Math.sin(t) * l * e + (q() - .5) * .15; pts.push([x, height(x, z) + k * .5 + q() * .07, z]); } w.tube(pts, (e) => k * (1.1 - e * .7), 0xffffff, 10, 5); }
      const g = w.done(), p = g.attributes.position, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i) * .9; uv[i * 2 + 1] = p.getZ(i) * .9; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); const f = new THREE.Mesh(g, rb); f.userData.flat = true; this.scene.add(f); }
    T.done().forEach((g, i) => { if (g.index.count) { const m = new THREE.Mesh(g, i ? al : ob); this.scene.add(m); this.copies(m); } }); this.tick = 0;
  }
  // ひまわり畑: 端の向こうに、同じ切り株の写しを置く
  copies(m) { if (STAGE.k === 1) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (i || j) { const c = m.clone(); c.frustumCulled = true; c.position.set(i * LOOP, 0, j * LOOP); this.scene.add(c); } }
  refresh(p) {
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3(), put = (P, o, ry) => { M.compose(v.set(o.x, o.y, o.z), q.setFromEuler(e.set(o.rx || 0, ry, o.rz || 0, 'YXZ')), s.setScalar(o.s)); P.put(M, o.c); }, by = (l, m) => l.map((o) => (o.d = Math.hypot(o.x - p.x, o.z - p.z), o)).filter((o) => o.d < m).sort((a, b) => a.d - b.d);
    const all = [this.near, this.nearB, this.trunks, this.trunkF, this.bark, this.barkH, ...this.far]; all.forEach((a) => a.begin()); let n = 0; for (const o of by(this.list, 105)) if (o.d < 24 && o.k === 1 && n < this.near.cap) { n++; put(this.near, o, o.r); } else put(this.far[o.k], o, Math.atan2(p.x - o.x, p.z - o.z)); for (const o of by(this.bush, 45)) put(this.nearB, o, o.r); let tn = 0; for (const o of by(this.trunk, 66)) { put(o.d < 20 && tn++ < this.trunks.cap ? this.trunks : this.trunkF, o, o.r); if (o.d < 13) put(this.bark, o, o.r); } for (const o of by(this.hung, 16)) put(this.barkH, o, o.r); all.forEach((a) => a.end()); for (const t of this.tiles) t.visible = Math.hypot(t.position.x - p.x, t.position.z - p.z) < 130;
  }
  // 目の前の木。幹の太さ r と、枯れ色に変えられるなら o
  treeAt(p, f, near) { let b = null, m = 1e9; const l = Math.hypot(f.x, f.z) || 1, on = (x, z, r, o) => { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); const e = d - r + 2 * Math.max(0, Math.abs(dx * f.z - dz * f.x) / l - r); if (d - r > near || e > m || (dx * f.x + dz * f.z) / l < d * .72) return; m = e; b = { x, z, r, y: height(x, z), o }; }; for (const o of this.trunk) on(o.x, o.z, .5 * o.s, o); for (const o of this.list) on(o.x, o.z, .26, o); for (const o of HEADS) on(o.tx, o.tz, .55); return b; }
  // 向き a に、手前の木がどれだけ視界をふさいでいるか
  clutter(p, a) { let e = 0; const s = Math.sin(a), c = Math.cos(a), on = (x, z, r) => { const dx = x - p.x, dz = z - p.z, f = dx * s + dz * c, b = Math.abs(dx * c - dz * s) - r; if (f > -.3 && f < 8 && b < .5 + f * .5) e += (8 - f) * (.6 + f * .5 - Math.max(0, b)); }; for (const o of this.trunk) on(o.x, o.z, .5 * o.s); for (const o of this.list) on(o.x, o.z, .26); for (const o of HEADS) on(o.tx, o.tz, .55); return e; }
  update(dt, t, cam) {
    wind.value = t; const p = cam.position; this.skyM.position.copy(p); if ((this.tick -= dt) <= 0) { this.tick = .4; this.refresh(p); }
    FIELDS.forEach((_, k) => { this.w[k] = weight(k, p.x, p.z); }); const sum = this.w.reduce((a, b) => a + b, 0), hub = Math.max(0, 1 - sum), tot = hub + sum, k = this.snap ? 1 : 1 - Math.exp(-1.2 * dt), M = this.mood, mix = (c, key) => { const o = C3(0, 0, 0); FIELDS.forEach((f, i) => { o.r += f[key].r * this.w[i]; o.g += f[key].g * this.w[i]; o.b += f[key].b * this.w[i]; }); o.r = (o.r + HUB[key].r * hub) / tot; o.g = (o.g + HUB[key].g * hub) / tot; o.b = (o.b + HUB[key].b * hub) / tot; c.lerp(o, k); }, num = (key) => { let v = HUB[key] * hub; FIELDS.forEach((f, i) => { v += f[key] * this.w[i]; }); M[key] += (v / tot - M[key]) * k; };
    mix(M.low, 'low'); mix(M.high, 'high'); mix(M.sun, 'sun'); num('den'); num('amb'); num('dap'); this.snap = false; const f = this.scene.fog; f.color.copy(M.low); f.near = Math.round(M.dap) + M.den; { const s = this.sc * 8, t = this.sun.target.position.set(Math.round((p.x - Math.sin(cam.rotation.y) * 6) / s) * s, Math.round(p.y), Math.round((p.z - Math.cos(cam.rotation.y) * 6) / s) * s); this.sun.position.set(-5, 11, -7).multiplyScalar(2.3).add(t); } f.far = packRGB(M.high); this.skyU.lo.value.copy(M.low); this.skyU.hi.value = f.far;
    this.sun.color.copy(M.sun); this.hemi.color.copy(M.high).lerp(C3(1, 1, 1), .3); this.hemi.intensity = .85 * M.amb; this.sun.intensity = 1; this.back.intensity = .3 * M.amb; this.scene.environmentIntensity = M.amb; this.waterM.visible = STAGE.k !== 1 && this.w[2] > 0 || STAGE.k !== 1 && Math.hypot(p.x - this.waterM.position.x, p.z - this.waterM.position.z) < 120;
  }
}
