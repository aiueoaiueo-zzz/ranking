import * as THREE from 'three';
import { skin, stoneEye, tri, Build, A } from './assets.js';
import { FIELDS, STAGE, RISE, STUMPS, height, floor, block, collide, clearAt, rng } from './land.js';
import { rawHead } from './crowd.js';
import { snd } from './sound.js';
// ステージ4 丘。丘そのものが、地面から顔の前だけを出して眠っている若い女の人。まわりにも、小さな寝顔がいくつも出ている。
// 顔はどれも、目を閉じて、真顔で眠っている。
// 小さな顔に、物をぶつける・火を近づける・さわると、すぐには何も起きない。離れると、土の中からクモの足が生えて、起き上がり、追いかけてくる。
// クリア（仮）: 追われながら、その顔が埋まっていた穴へ飛びこむ。
const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, ez = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), UP = V(0, 1, 0), Z = V(0, 0, 1);
export const S = 17, CUT = .17, s = 2.3, MAX = 5, FAR = 9.5, ITCH = 22, HUNT = 45, BODY = 3.5, REACH = 3.3; // S: 丘の顔の大きさ / FAR: 怒らせた顔から、これだけ離れると起き上がる / ITCH: 丘の上にいられる秒数 / HUNT: 追ってくる秒数 / BODY: 歩くときの頭の高さ / REACH: つかまる距離
const TILT = 1.2, LIFT = .62; // TILT: 小さな顔は、はじめから土に立てかけたように傾いている
const NOSE = [0, -.27, .97], EYES = V(0, -.02, .5);
// 向き: 顔の正面が n、あごが c を向く
const aim = (n, c) => { const y = c.clone().negate().addScaledVector(n, n.dot(c)).normalize(), x = V(0, 0, 0).crossVectors(y, n); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, n)); };
class Face { // 1人ぶん。eye: 目の開き、jaw: 口の開き
  constructor(scene, geo, mat, k, eyes, eg, em) { this.k = k; this.o = new THREE.Mesh(geo, mat); this.o.morphTargetInfluences = [0, 0]; this.o.scale.setScalar(k); this.o.frustumCulled = false; this.e = eyes.map(([x, y, z, r]) => { const m = new THREE.Mesh(eg, em); m.position.set(x, y, z + .001); m.scale.setScalar(r * .995); this.o.add(m); return m; }); scene.add(this.o); this.home = V(0, 0, 0); this.q0 = new THREE.Quaternion(); this.clear(); }
  clear() { this.st = 'sleep'; this.t = this.eye = this.jaw = this.heat = 0; this.o.position.copy(this.home); this.o.quaternion.copy(this.q0); }
  lie(x, y, z, yaw, g) { this.x = x; this.z = z; this.yaw = yaw; this.home.set(x, y, z); const c = V(Math.sin(yaw), 0, Math.cos(yaw)); if (g) { this.home.addScaledVector(g, LIFT * this.k); c.addScaledVector(g, -c.dot(g)).normalize(); this.n = g.clone().multiplyScalar(Math.cos(TILT)).addScaledVector(c, Math.sin(TILT)); } else this.n = UP; this.q0.copy(aim(this.n, c)); this.o.position.copy(this.home); this.o.quaternion.copy(this.q0); this.o.updateMatrixWorld(); }
  // まぶたの前の1点（世界の座標）。d は、目からの離れ
  before(d) { return this.o.localToWorld(EYES.clone()).addScaledVector(this.n, d); }
  // 目が開いているときは、穴の空いた目玉がこちらを向く
  pose(t, look) {
    const o = this.o; o.morphTargetInfluences[0] = this.jaw; o.morphTargetInfluences[1] = this.eye;
    const inv = this.o.quaternion.clone().invert(), v = V(0, 0, 0); for (const e of this.e) { e.visible = this.eye > .02; if (!e.visible || !look) continue; e.getWorldPosition(v); v.subVectors(look, v).normalize().applyQuaternion(inv); const m = v.y < -.3 * Math.abs(v.x) ? .30 : .62, /* まぶたに黒目が隠れない所まで */ b = v.angleTo(Z); if (b > m) { const w = V(v.x, v.y, 0).normalize(); v.set(w.x * Math.sin(m), w.y * Math.sin(m), Math.cos(m)); } e.quaternion.slerp(new THREE.Quaternion().setFromUnitVectors(Z, v), this.eye > .3 ? .3 : 1); }
  }
}
// 肌: ほかのステージの顔と同じ、素の肌。眉、まつげ、髪、くちびるの色などの飾りは、いっさいつけない（話が通じそうに見えてしまう）
const bare = () => skin({ tint: '.95,.90,.88', dry: 1, side: THREE.DoubleSide, key: 'hill' });
// 寝ている顔の上面の高さ。歩ける地形にする
function relief(P, F) {
  const R = 1.6, n = 230, h = new Float32Array(n * n).fill(-9), at = (v) => (v / R * .5 + .5) * n;
  for (let t = 0; t < F.length; t += 3) { const [a, b, c] = [0, 1, 2].map((k) => { const i = F[t + k] * 3; return [at(P[i]), at(-P[i + 1]), P[i + 2]]; }), D = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]); if (Math.abs(D) < 1e-6) continue; for (let y = Math.floor(Math.min(a[1], b[1], c[1])), y1 = Math.ceil(Math.max(a[1], b[1], c[1])); y <= y1; y++) for (let x = Math.floor(Math.min(a[0], b[0], c[0])), x1 = Math.ceil(Math.max(a[0], b[0], c[0])); x <= x1; x++) { const u = ((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1])) / D, v = ((b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])) / D; if (u < -.02 || v < -.02 || u + v > 1.02) continue; const z = a[2] + u * (b[2] - a[2]) + v * (c[2] - a[2]), i = y * n + x; if (z > h[i]) h[i] = z; } }
  // くちびるやまぶたの細いみぞは、落ちて出られなくならないように埋める
  const pass = (src, f, k) => { const o = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let v = src[y * n + x]; for (let d = -7; d <= 7; d++) { const p = clamp((k ? x : y) + d, 0, n - 1); v = f(v, k ? src[y * n + p] : src[p * n + x]); } o[y * n + x] = v; } return o; };
  h.set(pass(pass(pass(pass(h, Math.max, 0), Math.max, 1), Math.min, 0), Math.min, 1));
  return (x, z) => { const i = at(x), j = at(z), a = Math.floor(i), b = Math.floor(j); if (a < 0 || b < 0 || a > n - 2 || b > n - 2) return -9; const u = i - a, v = j - b, q = (p, r) => h[r * n + p]; return (q(a, b) * (1 - u) + q(a + 1, b) * u) * (1 - v) + (q(a, b + 1) * (1 - u) + q(a + 1, b + 1) * u) * v; };
}
// クモの足。1本は、もも・すね・足先の3つの節。先を地面に置いたまま体が進み、離れすぎた足だけを踏みかえる
const LEGS = 8, SEG = 3, La = 3.1, Lb = 3.0, Lc = 2.1;
function segment(r) { // 長さ1の節。根もとと先がふくらみ、かたい毛が生えている
  const b = new Build(), g = new THREE.CylinderGeometry(1, 1, 1, 14, 18, true).translate(0, .5, 0), p = g.attributes.position, c = []; for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i)), w = (.62 - .22 * y) * (1 + .75 * Math.exp(-(((y - .02) / .06) ** 2)) + .55 * Math.exp(-(((y - .97) / .05) ** 2)) + .10 * Math.sin(a * 5 + y * 9) + .06 * Math.sin(y * 34 + a * 2)); p.setX(i, Math.cos(a) * w); p.setZ(i, Math.sin(a) * w); const k = .55 + .45 * Math.sin(y * 17 + Math.sin(a * 3)) ** 2; c.push(k, k * .97, k * .93); } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); b.add(g);
  for (let i = 0; i < 260; i++) { const y = r(), a = r() * 6.283, w = (.62 - .22 * y) * .95, l = .35 + r() * r() * 1.3, h = new THREE.PlaneGeometry(.007, 1, 1, 1).translate(0, .5, 0), q = h.attributes.position; for (let k = 0; k < 4; k++) if (q.getY(k) > .5) q.setX(k, 0); h.applyMatrix4(new THREE.Matrix4().compose(V(Math.cos(a) * w, y, Math.sin(a) * w), new THREE.Quaternion().setFromUnitVectors(UP, V(Math.cos(a), 0, Math.sin(a))), V(1, l, 1))); b.add(h, 0x2a2622); }
  return b.done();
}
class Spider {
  constructor(f, i) { this.f = f; this.i = i; this.pos = V(0, 0, 0); this.feet = Array.from({ length: LEGS }, (_, k) => { const sd = k % 2 ? 1 : -1, r = k >> 1, a = [.62, 1.22, 1.85, 2.5][r]; return { sd, hip: V(sd * [1.0, 1.35, 1.35, 1.0][r], [-1.0, -.7, -.6, -.7][r], [.35, -.05, -.55, -1.0][r]), to: V(sd * Math.sin(a) * [5.6, 5.4, 5.4, 5.8][r], 0, Math.cos(a) * [5.6, 5.4, 5.4, 5.8][r]), g: (r + (k % 2)) % 2, p: V(0, 0, 0), a: V(0, 0, 0), b: V(0, 0, 0), u: 1 }; }); }
  want(l, out = V(0, 0, 0), ahead = 0) { const c = Math.cos(this.yaw), n = Math.sin(this.yaw), p = this.pos; out.set(p.x + l.to.x * c + l.to.z * n + n * ahead, 0, p.z - l.to.x * n + l.to.z * c + c * ahead); out.y = floor(out.x, out.z); return out; }
  rise(P) { const f = this.f; this.pos.set(f.x, 0, f.z); this.yaw = Math.atan2(P.pos.x - f.x, P.pos.z - f.z); this.v = 0; this.up = 0; this.bob = 0; for (const l of this.feet) { this.want(l, l.p); l.u = 1; } }
  // 体の向き: 顔を前へ、少し下へ向ける
  pose(k, t, shake = 0) { const f = this.f, c = V(Math.sin(this.yaw), 0, Math.cos(this.yaw)), n = c.clone().multiplyScalar(.97).add(V(0, -.24, 0)).normalize(), q = aim(n, V(0, -1, 0)), p = V(this.pos.x, floor(this.pos.x, this.pos.z) + BODY + .12 * Math.sin(this.bob * 2.2), this.pos.z); f.o.position.lerpVectors(f.home, p, k); f.o.quaternion.slerpQuaternions(f.q0, q, k); if (shake) f.o.position.add(V(Math.sin(t * 71), Math.sin(t * 57), Math.sin(t * 63)).multiplyScalar(shake)); f.o.updateMatrixWorld(); }
  // 足の踏みかえ。たがいちがいの4本ずつ
  step(dt, step) { const T = V(0, 0, 0); for (const l of this.feet) { if (l.u < 1) { l.u = Math.min(1, l.u + dt / Math.max(.13, .30 - this.v * .03)); l.p.lerpVectors(l.a, l.b, ez(l.u)); l.p.y += Math.sin(l.u * Math.PI) * 1.25; if (l.u >= 1) step(l); continue; } this.want(l, T, this.v * .28); if (Math.hypot(T.x - l.p.x, T.z - l.p.z) > (this.v > .3 ? 1.3 : .8) && !this.feet.some((o) => o.g !== l.g && o.u < .75)) { l.a.copy(l.p); l.b.copy(T); l.u = 0; } } }
  // 節の置き場所を決める。k: 足ののび具合（0 は土の中）
  draw(mesh, k) {
    const f = this.f, M = new THREE.Matrix4(), Y = V(0, 0, 0), o = this.i * LEGS * SEG; this.feet.forEach((l, i) => {
      const h = f.o.localToWorld(l.hip.clone().multiplyScalar(.52)), F = l.p.clone(), e = clamp(k * 1.5 - (i % 4) * .13, 0, 1); F.y -= (1 - e) * 5.5; const out = V(F.x - h.x, 0, F.z - h.z).normalize(), A0 = F.clone().addScaledVector(out, -.45).add(V(0, Lc * .97, 0)); // 足首
      const d = A0.clone().sub(h), D = Math.min(d.length(), La + Lb - .02), n = d.clone().normalize(); if (d.length() > D) { A0.copy(h).addScaledVector(n, D); F.copy(A0).addScaledVector(out, .45).add(V(0, -Lc * .97, 0)); } const up = UP.clone().addScaledVector(out, .25); up.addScaledVector(n, -up.dot(n)).normalize(); const x = (La * La - Lb * Lb + D * D) / (2 * D), y = Math.sqrt(Math.max(0, La * La - x * x)), K = h.clone().addScaledVector(n, x).addScaledVector(up, y); [[h, K, .30], [K, A0, .215], [A0, F, .135]].forEach(([a, b, r], j) => { Y.subVectors(b, a); const L = Y.length(); M.compose(a, new THREE.Quaternion().setFromUnitVectors(UP, Y.divideScalar(L || 1)), V(r, L, r)); mesh.setMatrixAt(o + i * SEG + j, M); }); });
  }
  hide(mesh) { const M = new THREE.Matrix4().makeScale(0, 0, 0), o = this.i * LEGS * SEG; for (let j = 0; j < LEGS * SEG; j++) mesh.setMatrixAt(o + j, M); }
}
export class Hill {
  constructor(scene, cam, low) {
    this.scene = scene; this.cam = cam; const [cx, cz] = FIELDS[4].at, r = rng(23), eg = new THREE.SphereGeometry(1, 40, 28), em = stoneEye(); this.c = V(cx, 0, cz); this.yaw = .5; this.gy = height(cx, cz) - 4.2; const cs = Math.cos(this.yaw), sn = Math.sin(this.yaw);
    this.loc = (x, z) => { const a = x - cx, b = z - cz; return [a * cs - b * sn, a * sn + b * cs]; }; this.wor = (x, z) => [cx + x * cs + z * sn, cz - x * sn + z * cs];
    const geo = (name, k) => { const g = rawHead(name); g.setAttribute('rest', new THREE.BufferAttribute(g.attributes.position.array.map((v) => v * k), 3)); return g; }, G = geo('big', 5), g = this.g1 = geo('tiny', 1.5), top = relief(A.crowd.big.P, A.crowd.big.F), bm = bare(), sm = bare();
    this.big = new Face(scene, G, bm, S, A.hillEyes.big, eg, em); this.big.lie(cx, this.gy - CUT * S, cz, this.yaw); RISE.f = (x, z) => { const [a, b] = this.loc(x, z); return (top(a / S, b / S) - CUT) * S + this.gy; };
    { const [x, z] = this.wor(38, 5); this.start = V(x, 0, z); this.yaw0 = Math.atan2(x - cx, z - cz); } block(this.start.x, this.start.z, 1.5, true);
    this.g2 = geo('big', 1.5); this.l = []; const a0 = Math.atan2(this.start.x - cx, this.start.z - cz); for (let i = 0; i < 9000 && this.l.length < MAX; i++) { const a = a0 + (this.l.length + .5 + (r() - .5) * .7) / MAX * 6.283, d = 21 + r() * 16, x = cx + Math.sin(a) * d, z = cz + Math.cos(a) * d, [u, v] = this.loc(x, z); if ((u / 20) ** 2 + (v / 28) ** 2 < 1 || Math.hypot(x - this.start.x, z - this.start.z) < 13 || this.l.some((o) => Math.hypot(o.x - x, o.z - z) < 15) || !clearAt(x, z, 2)) continue; if (STUMPS.some((o) => Math.hypot(o.x - x, o.z - z) < 5)) continue; const f = new Face(scene, g, sm, s, A.hillEyes.tiny, eg, em), e = 1.6, n = V(height(x - e, z) - height(x + e, z), 2 * e, height(x, z - e) - height(x, z + e)).normalize(), w = Math.atan2(x - cx, z - cz) + (r() - .5) * 1.5; /* 丘へ登ってくる人のほうを、だいたい向いている */ f.lie(x, height(x, z), z, w, n); f.up = n; f.sp = new Spider(f, this.l.length); this.l.push(f); block(x, z, 2.4, true); }
    this.spare = new Face(scene, g, sm, s, A.hillEyes.tiny, eg, em); this.spare.lie(cx, -20, cz, 0, UP);
    this.legs = new THREE.InstancedMesh(segment(r), tri(A.plaster, A.plaster_n, 2.2, { rough: .62, bump: 1.1, dirt: .7, side: THREE.DoubleSide }), MAX * LEGS * SEG); this.legs.material.color?.setRGB(.34, .31, .30); this.legs.frustumCulled = false; scene.add(this.legs);
    // 顔が抜けたあとの穴
    { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), im = x.createImageData(256, 256); for (let i = 0; i < 65536; i++) { const u = (i % 256) / 128 - 1, v = (i >> 8) / 128 - 1, a = Math.atan2(v, u), q = Math.hypot(u, v) * (1 + .07 * Math.sin(a * 5 + 1) + .05 * Math.sin(a * 11) + .03 * Math.sin(a * 23)), k = clamp((q - .62) / .30, 0, 1), n = .75 + .25 * Math.sin(u * 61 + Math.sin(v * 47) * 2) * Math.sin(v * 53); im.data[i * 4] = 34 * k * n; im.data[i * 4 + 1] = 27 * k * n; im.data[i * 4 + 2] = 21 * k * n; im.data[i * 4 + 3] = 255 * (1 - clamp((q - .84) / .14, 0, 1)); } x.putImageData(im, 0, 0); const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; this.hm = new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
      const lump = new THREE.IcosahedronGeometry(1, 3), lp = lump.attributes.position; for (let i = 0; i < lp.count; i++) { const v = V(0, 0, 0).fromBufferAttribute(lp, i), k = 1 + .22 * Math.sin(v.x * 5 + v.y * 3) * Math.cos(v.z * 4 + v.x) + .08 * Math.sin(v.y * 13 + v.z * 9); lp.setXYZ(i, v.x * k, v.y * k * .7, v.z * k); } lump.computeVertexNormals(); const lg = new Build().add(lump, 0x3a3029).done(), lm = tri(A.plaster, A.plaster_n, 1.8, { rough: 1, bump: 1.2, dirt: .8 });
      for (const f of this.l) { const p = new THREE.PlaneGeometry(6.6, 6.6, 20, 20).rotateX(-Math.PI / 2), q = p.attributes.position; for (let i = 0; i < q.count; i++) { const x = f.x + q.getX(i), z = f.z + q.getZ(i); q.setXYZ(i, x, height(x, z) + .05, z); } f.pit = new THREE.Mesh(p, this.hm); f.rim = new THREE.InstancedMesh(lg, lm, 34); const M = new THREE.Matrix4(); for (let i = 0; i < 34; i++) { const a = i / 34 * 6.283 + r() * .2, d = 2.55 + r() * .75, x = f.x + Math.sin(a) * d, z = f.z + Math.cos(a) * d, k = .14 + r() * .32; f.rim.setMatrixAt(i, M.compose(V(x, height(x, z) + k * .15, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * 6, r() * 6, r() * 6)), V(k, k, k))); } f.pit.frustumCulled = f.rim.frustumCulled = false; scene.add(f.pit, f.rim); } }
    // 白い蛾。顔が抜けた穴の上に集まり、中へ吸いこまれていく
    { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -.04, 0, 0, .05, .10, 0, -.06, .05, 0, .06, 0, 0, -.04, 0, 0, .05, -.10, 0, -.06, -.05, 0, .06], 3)); g.setIndex([0, 1, 2, 1, 3, 2, 4, 6, 5, 5, 6, 7]); g.computeVertexNormals(); const m = new THREE.MeshStandardMaterial({ color: 0xe9e2d2, side: THREE.DoubleSide, roughness: .9, emissive: 0x3a2c1c }); this.moth = new THREE.InstancedMesh(g, m, 46); this.moth.frustumCulled = false; scene.add(this.moth); this.mj = Array.from({ length: 46 }, () => [r(), r(), r(), r()]); }
    this.tufts(low ? 700 : 1600, r); this.slow = 1; this.glare = this.shut = 0; this.focus = 9; this.warm = [...this.big.e, ...this.l.flatMap((f) => f.e), ...this.spare.e]; this.reset();
  }
  // 顔と地面の境目を隠す草。顔の上にも、まばらに生えている
  tufts(n, r) {
    const b = new Build(); for (let k = 0; k < 9; k++) { const a = k * 2.4, l = .5 + r() * .5, x = Math.cos(a) * .1 * r(), z = Math.sin(a) * .1, g = new THREE.PlaneGeometry(.035, 1, 1, 2).translate(0, .5, 0), p = g.attributes.position, m = g.attributes.normal; for (let i = 0; i < p.count; i++) { const t = p.getY(i), w = p.getX(i) * (1 - t * .85); p.setXYZ(i, x + w * Math.cos(a) + t * t * .4 * Math.sin(a), t * l, z - w * Math.sin(a) + t * t * .4 * Math.cos(a)); m.setXYZ(i, .2 * Math.sin(a), 1, .2 * Math.cos(a)); } b.add(g, 0xffffff); }
    const m = new THREE.InstancedMesh(b.done(), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .9, vertexColors: true }), n), M = new THREE.Matrix4(), c = new THREE.Color(); let i = 0; for (let k = 0; k < 90000 && i < n; k++) { let x, z; if (k % 3) { const a = r() * 6.283, d = 10 + r() * 14; x = this.c.x + Math.sin(a) * d; z = this.c.z + Math.cos(a) * d; const hf = RISE.f(x, z) - height(x, z); if (hf > 0 ? r() > Math.exp(-hf * 1.2) : hf < -5 && r() > .15) continue; } else { const f = this.l[k % this.l.length], a = r() * 6.283, d = 1 + r() * .5; const u = Math.cos(a) * 3 * d, v = Math.sin(a) * 3.1 * d; x = f.x + u * Math.cos(f.yaw) + v * Math.sin(f.yaw); z = f.z - u * Math.sin(f.yaw) + v * Math.cos(f.yaw); } const q = .35 + r() * .45; m.setMatrixAt(i, M.compose(V(x, floor(x, z) - .04, z), new THREE.Quaternion().setFromAxisAngle(UP, k * 2.4), V(q, q, q))); m.setColorAt(i++, c.setRGB(.42, .47, .44).multiplyScalar(.14 + .3 * r())); } m.count = i; m.frustumCulled = false; this.scene.add(m);
  }
  reset() { this.state = 'calm'; this.st = this.age = this.itch = this.want = this.shut = this.br = 0; this.hit = this.into = this.px = null; for (const f of [this.big, this.spare, ...this.l]) f.clear(); this.spare.o.visible = false; for (const f of [this.spare, ...this.l]) f.o.geometry = this.g1; for (const f of this.l) { f.pit.visible = f.rim.visible = false; f.sp.hide(this.legs); } this.legs.instanceMatrix.needsUpdate = true; this.legs.visible = this.moth.visible = false; }
  get g0() { return this.c; }
  // 曲と環境音を消すとき / 曲を大きくするとき（びっくりあり）
  get mum() { return ['judge', 'rise', 'bite', 'caught'].includes(this.state) || this.l.some((f) => f.st === 'hatch'); }
  get chased() { return this.l.some((f) => f.st === 'hunt'); }
  get quiet() { return false; }
  on(P) { return RISE.f(P.pos.x, P.pos.z) > height(P.pos.x, P.pos.z) + .25; }
  // 急すぎる斜面は登れない。横へは、すべって動ける
  walk(dt, P) {
    if (this.state !== 'rise') for (const f of this.l) if (f.st === 'sleep' || f.st === 'mad') for (const k of [-1.1, .2, 1.5]) { const x = P.pos.x - f.x - Math.sin(f.yaw) * k, z = P.pos.z - f.z - Math.cos(f.yaw) * k, d = Math.hypot(x, z); if (d < 1.75 && d > .01) { P.pos.x += x / d * (1.75 - d); P.pos.z += z / d * (1.75 - d); } }
    if (this.state === 'bite') { this.px = null; return; } // のぞきこんでいる間は、足もとに合わせない
    if (this.px !== null) { const ox = this.px, oz = this.pz, g0 = floor(ox, oz), ok = (x, z) => { const d = Math.hypot(x - ox, z - oz); return floor(x, z) - g0 <= Math.max(.02, d * 1.8); }; if (Math.hypot(P.pos.x - ox, P.pos.z - oz) < 2 && !ok(P.pos.x, P.pos.z)) { const x = P.pos.x, z = P.pos.z, e = .25, a = floor(ox + e, oz) - floor(ox - e, oz), b = floor(ox, oz + e) - floor(ox, oz - e), l = Math.hypot(a, b) || 1, tx = -b / l, tz = a / l, k = (x - ox) * tx + (z - oz) * tz; if (ok(ox + tx * k, oz + tz * k)) { P.pos.x = ox + tx * k; P.pos.z = oz + tz * k; } else { P.pos.x = ox; P.pos.z = oz; } } }
    this.px = P.pos.x; this.pz = P.pos.z; const g = floor(P.pos.x, P.pos.z) + 1.6; P.pos.y += (g - P.pos.y) * (1 - Math.exp(-10 * dt));
  }
  // 顔を怒らせる。その場では、何も起きない
  anger(f) { if (f.st !== 'sleep' || this.state !== 'calm') return false; f.st = 'mad'; f.t = 0; return true; }
  touch(R, P, game) { if (this.state !== 'calm') return false; const c = V(0, 0, 0); for (const f of this.l) { c.copy(f.home).addScaledVector(f.n, .45 * s); if ((f.st === 'sleep' || f.st === 'mad') && Math.hypot(f.x - P.pos.x, f.z - P.pos.z) < 5 && R.distanceSqToPoint(c) < 2.6) { snd.thud(0, .25, false); this.anger(f); return true; } } return false; }
  struck(o) { if (this.state !== 'calm') return false; for (const f of this.l) { const q = f.o.worldToLocal(o.p.clone()); if ((q.x / 1.0) ** 2 + (q.y / 1.35) ** 2 + (q.z / .95) ** 2 < 1.1) { this.anger(f); return true; } } return false; }
  noise(x, z) { if (this.state === 'calm' && RISE.f(x, z) > height(x, z)) this.itch += 2.5; }
  // 丘のはずれには、もう一つ顔がある。そこを越えて外へ出ようとすると、その目が開く
  edge(P, x, z) { if (this.state !== 'calm') return; const f = this.spare; if (!f.o.visible || Math.hypot(f.x - P.pos.x, f.z - P.pos.z) > 8) this.fence(P.pos.x + x * 4, P.pos.z + z * 4, Math.atan2(-x, -z)); this.hit = f; }
  fence(x, z, w) { const f = this.spare, e = 1.6; f.lie(x, height(x, z), z, w, V(height(x - e, z) - height(x + e, z), 2 * e, height(x, z - e) - height(x, z + e)).normalize()); f.o.visible = true; }
  update(dt, t, P, game) {
    const C = game.calm, B = this.big, run = P.speed > 3; this.age += dt; this.st += dt; this.want = 0; { const x = P.pos.x - this.c.x, z = P.pos.z - this.c.z, R = Math.hypot(x, z), f = this.spare; if (this.state === 'calm' && R > STAGE.r - 14 && Math.hypot(f.x - P.pos.x, f.z - P.pos.z) > 24) this.fence(this.c.x + x / R * (STAGE.r + 3.5), this.c.z + z / R * (STAGE.r + 3.5), Math.atan2(-x, -z)); } this.look(dt, t, P, C, game);
    if (this.state === 'fall') return this.fall(dt, P); if (this.state === 'bite') return this.bite(dt, P, game); if (this.state === 'rise') return this.stand(dt, t, P, game); if (this.state === 'caught') return this.caught(dt, t, P, game);
    if (this.state === 'judge') { this.want = 1; if (this.st > (C ? 2 : 1.1)) { this.state = 'rise'; this.st = 0; game.hold(); } return null; }
    for (const f of this.l) {
      const d = Math.hypot(f.x - P.pos.x, f.z - P.pos.z), S0 = f.sp; f.t += dt;
      if (f.st === 'sleep') { f.heat = game.lit && d < 5 ? f.heat + dt : 0; if (f.heat > 1) this.anger(f); }
      else if (f.st === 'mad') { if (d > FAR && f.t > 1.2 && !this.l.some((q) => q.st === 'hatch')) { f.st = 'hatch'; f.t = 0; S0.rise(P); f.pit.visible = f.rim.visible = true; snd.thud(game.pan(f.x, f.z), C ? .4 : 1, false); } }
      else if (f.st === 'hatch') { this.want = 1; if (f.t > (C ? 3 : 1.5)) { f.st = 'hunt'; f.t = 0; } }
      else if (f.st === 'hunt' || f.st === 'home') this.chase(f, dt, P, game, run);
      // 顔が抜けた穴へ飛びこむ
      if (['hunt', 'home'].includes(f.st) && d < 1.5 && this.state === 'calm') { this.state = 'fall'; this.st = 0; this.o = P.pos.clone(); this.oy = P.pitch; this.into = f; game.hold(); return null; }
    }
    // 丘の上に長くいると、くすぐったくて起きる
    if (this.on(P)) { this.itch += dt * (run ? 2 : P.speed > .4 ? 1 : .6) * (C ? .7 : 1); this.want = Math.max(this.want, clamp(this.itch / ITCH, 0, 1) * .8); if (this.itch > ITCH) this.judge(); } else this.itch = Math.max(0, this.itch - dt * .6);
    if (this.hit && this.state === 'calm') { const f = this.hit; this.state = 'bite'; this.st = 0; f.st = 'strike'; f.o.geometry = this.g2; /* 目の前に来るので、細かい形に替える */ this.o = P.pos.clone(); game.hold(); if (!C) game.jolt(); }
    { let q = clamp(Math.hypot(P.pos.x - this.c.x, P.pos.z - this.c.z) - 9, 6, 13), m = 9; for (const f of this.l) { const d = Math.hypot(f.x - P.pos.x, f.z - P.pos.z) - 1.4; if (d < m && ((f.x - P.pos.x) * P.fwd.x + (f.z - P.pos.z) * P.fwd.z) > .7 * d) { m = d; q = Math.max(1.5, d); } } this.focus = this.on(P) ? 6 : q; } return null;
  }
  // 追いかける。走れば逃げきれるが、少しずつ速くなる。急には曲がれない。長く追うと、あきらめて穴へもどる
  chase(f, dt, P, game, run) {
    const C = game.calm, S0 = f.sp, back = f.st === 'home', gx = back ? f.x : P.pos.x, gz = back ? f.z : P.pos.z, x = gx - S0.pos.x, z = gz - S0.pos.z, d = Math.hypot(x, z), a = Math.atan2(x, z) - S0.yaw, e = Math.atan2(Math.sin(a), Math.cos(a)), m = (C ? 1.1 : 1.7) * dt;
    const top = back ? 2.6 : C ? 3 + Math.min(.8, f.t * .05) : Math.min(5.0, 3.9 + f.t * .09) * (Math.sin(f.t * 1.35) > .93 ? .25 : 1); /* ときどき、ぴたりと止まる */ S0.yaw += clamp(e, -m, m); S0.v = damp(S0.v, top * clamp(1.25 - Math.abs(e) * .55, .2, 1), 3, dt); S0.bob += S0.v * dt; S0.pos.x += Math.sin(S0.yaw) * S0.v * dt; S0.pos.z += Math.cos(S0.yaw) * S0.v * dt;
    for (const q of this.l) if (q !== f) { const o = q.st === 'sleep' || q.st === 'mad' ? q : q.sp.pos, u = S0.pos.x - o.x, w = S0.pos.z - o.z, k = Math.hypot(u, w); if (k < 4.5 && k > .01) { S0.pos.x += u / k * (4.5 - k); S0.pos.z += w / k * (4.5 - k); } } collide(S0.pos, 1.1);
    S0.step(dt, (l) => { const k = Math.hypot(l.p.x - P.pos.x, l.p.z - P.pos.z); snd.thud(game.pan(l.p.x, l.p.z), (C ? .3 : .6) / (1 + k * .10), false); });
    if (back) { if (d < 1.2) { f.st = 'bury'; f.t = 0; } return; } this.want = Math.max(this.want, clamp(1.25 - d / 30, .4, 1)); if (f.t > HUNT && d > 14) { f.st = 'home'; return; } if (d < REACH && this.state === 'calm') { this.state = 'caught'; this.st = 0; this.hit = f; f.st = 'grab'; f.o.geometry = this.g2; this.o = f.o.position.clone(); this.oq = f.o.quaternion.clone(); this.pp = P.pos.clone(); P.yaw += 0; game.hold(); if (!C) game.jolt(1.2); }
  }
  // つかまった。足に囲まれ、目の前に真顔が下りてくる。閉じていた目が開き、口が開く
  caught(dt, t, P, game) {
    const f = this.hit, C = game.calm, T = this.st, [a, b, c, e] = C ? [1.6, 2.4, 3.6, 5] : [.22, .55, .85, 1.25], S0 = f.sp, k = ez(T / a), w = S0.yaw, n = V(Math.sin(w), 0, Math.cos(w)), u = clamp((T - c) / (e - c), 0, 1) ** 2, to = this.pp.clone().addScaledVector(n, -(5.3 - 2.7 * u)).add(V(0, 1.5 - .1 * u, 0)), q = aim(n.clone().add(V(0, -.10, 0)).normalize(), V(0, -1, 0)); this.want = 1; this.focus = 2.6;
    f.o.position.lerpVectors(this.o, to, k); f.o.quaternion.slerpQuaternions(this.oq, q, k); f.o.updateMatrixWorld(); S0.pos.set(f.o.position.x, 0, f.o.position.z); S0.v = 6; S0.step(dt, () => {}); f.eye = T < b ? 0 : damp(f.eye, 1.15, C ? 2 : 40, dt); f.jaw = T < c ? 0 : damp(f.jaw, 1, C ? 2 : 14, dt); if (!C && T > b && T - dt <= b) game.jolt(1.3); game.face(V(f.o.position.x, f.o.position.y - .75, f.o.position.z), C ? 3 : 26); S0.draw(this.legs, 1); this.legs.instanceMatrix.needsUpdate = true;
    this.shut = C ? clamp((T - e + .8) / .8, 0, 1) : T > e - .05 ? 1 : 0; return T > e ? 'lost' : null;
  }
  // 丘が起きる。一瞬の静けさ
  judge() { this.state = 'judge'; this.st = 0; }
  // 顔の動き。look は、ほかの進行中にも呼ばれる
  look(dt, t, P, C, game) {
    const B = this.big; if (B.st !== 'strike') { const u = clamp(this.itch / ITCH, 0, 1); B.eye = damp(B.eye, u > .45 ? (u > .8 ? .32 : .1) * (.5 + .5 * Math.sin(t * 9) * Math.sin(t * 2.3)) : 0, 5, dt); } B.pose(t, P.pos); // くすぐったいと、まぶたがふるえる
    let any = false, pit = null, m = 1e9; for (const f of this.l) { const p = f.o.position, d = Math.hypot(p.x - P.pos.x, p.z - P.pos.z), g = d < 14 ? this.g2 : this.g1; if (f.o.geometry !== g && f.st !== 'grab') f.o.geometry = g;
      if (['hatch', 'hunt', 'home', 'bury', 'grab'].includes(f.st)) { const S0 = f.sp, T = C ? 3 : 1.5; let k = 1; if (f.st === 'hatch') k = clamp(f.t / T, 0, 1); if (f.st === 'bury') { k = 1 - f.t / 2; if (k <= 0) { f.st = 'sleep'; f.t = f.heat = 0; k = 0; f.pit.visible = f.rim.visible = false; f.o.position.copy(f.home); f.o.quaternion.copy(f.q0); S0.hide(this.legs); this.legs.instanceMatrix.needsUpdate = true; continue; } } any = true; if (f.st !== 'grab') { S0.pose(ez((k - .35) / .65), t, k < 1 ? .05 * Math.sin(k * Math.PI) : 0); S0.draw(this.legs, k); } if (f.st !== 'hatch' && d < m) { m = d; pit = f; } }
      if (f.st !== 'grab') { f.eye = damp(f.eye, 0, 5, dt); f.jaw = damp(f.jaw, 0, 5, dt); } f.pose(t, P.pos); }
    if (this.spare.st === 'strike') this.spare.pose(t, P.pos); if (any) this.legs.instanceMatrix.needsUpdate = true; this.legs.visible = any;
    this.moth.visible = !!pit; if (pit) { const M = new THREE.Matrix4(), q = new THREE.Quaternion(), eu = new THREE.Euler(), y0 = height(pit.x, pit.z); this.mj.forEach(([a, b, c, d], i) => { const u = (t * (.10 + .08 * a) + b) % 1, w = t * (.9 + a) + b * 6.283, R = .3 + 2.6 * (1 - u) * (.4 + c), fl = Math.abs(Math.sin(t * (17 + a * 9) + b * 6)); M.compose(V(pit.x + Math.sin(w) * R, y0 + .15 + 3.2 * (1 - u) ** 1.4 + .2 * Math.sin(t * 2 + a * 9), pit.z + Math.cos(w) * R), q.setFromEuler(eu.set(.5 * Math.sin(w * 2), w + 1.57, .4)), V((.3 + .7 * fl) * 1.2, 1.2, 1.2)); this.moth.setMatrixAt(i, M); }); this.moth.count = Math.min(46, 22 + 8 * Math.min(3, game?.fails || 0)); this.moth.instanceMatrix.needsUpdate = true; }
    if (game && (this.br -= dt) < 0) { this.br = 6.4; if (this.state === 'calm' && B.st === 'sleep') { const d = Math.hypot(this.c.x - P.pos.x, this.c.z - P.pos.z); snd.snore(game.pan(this.c.x, this.c.z), .5 / (1 + d * .03)); } }
  }
  // 見とがめられた。顔はそのまま。自分が、その顔をのぞきこんでいる。閉じた目が、開く。びっくりなしでは、ゆっくり
  bite(dt, P, game) {
    const f = this.hit, C = game.calm, T = this.st, [a, b, c] = C ? [2.2, 2.4, 4.6] : [.16, .5, 1.25], k = C ? ez(T / a) : 1 - (1 - clamp(T / a, 0, 1)) ** 3, u = clamp((T - b) / (c - b), 0, 1), E = f.before(0), to = f.before(1.75 - .55 * u); E.lo = -1.4; /* 真上からのぞきこんでよい */
    P.pos.lerpVectors(this.o, to, k); f.eye = T < b ? damp(f.eye, 0, C ? 2 : 30, dt) : damp(f.eye, 1.25, C ? 1.4 : 40, dt); this.want = 1; this.focus = 1.6; game.face(E, C ? 3 : 30); if (!C && T > b && T - dt <= b) game.jolt(1.2); this.shut = C ? clamp((T - c + .8) / .8, 0, 1) : T > c - .04 ? 1 : 0; return T > c ? 'lost' : null;
  }
  // 丘が見る。真っ暗になった一瞬のあと、丘の顔の、鼻の先に立っている。目の前で、池ほどもある両目が開く
  stand(dt, t, P, game) {
    const C = game.calm, B = this.big, T = this.st, dk = C ? .9 : .3, b = dk + (C ? 1.2 : .75), c = b + (C ? 3 : 1.3); this.want = 1; this.focus = 9; if (T < dk) { this.shut = clamp(T / (dk * .5), 0, 1); B.eye = damp(B.eye, 0, 20, dt); return null; }
    if (B.st !== 'strike') { B.st = 'strike'; B.eye = 0; B.o.updateMatrixWorld(); P.pos.copy(B.o.localToWorld(V(...NOSE))); this.px = null; this.gz = B.o.localToWorld(EYES.clone()); const d = this.gz.clone().sub(P.pos); P.yaw = Math.atan2(-d.x, -d.z); P.pitch = Math.atan2(d.y, Math.hypot(d.x, d.z)); }
    this.shut = Math.max(0, 1 - (T - dk) / (C ? .8 : .12)); if (T > b) { B.eye = damp(B.eye, 1.25, C ? 1.3 : 34, dt); if (!C && T - dt <= b) game.jolt(1.4); } if (C) this.shut = Math.max(this.shut, clamp((T - c + .8) / .8, 0, 1)); else if (T > c - .04) this.shut = 1; return T > c ? 'lost' : null;
  }
  // 穴の中へ落ちる
  fall(dt, P) { const u = clamp(this.st / 1.15, 0, 1), k = ez(u * 2.2), d = ez((u - .25) / .75), f = this.into, y = height(f.x, f.z) + 1.6; P.pos.set(this.o.x + (f.x - this.o.x) * k, this.o.y + (y - this.o.y) * k - d * 3.2, this.o.z + (f.z - this.o.z) * k); P.pitch = this.oy + (-1.35 - this.oy) * k; this.focus = 6; this.shut = clamp((u - .3) / .22, 0, 1); return u >= 1 ? 'clear' : null; }
  title(dt, T, P, cam) { const a = .07 * Math.sin(T * .07), [x, z] = this.wor(33 * Math.cos(a), 5 + 33 * Math.sin(a)); cam.position.set(x, floor(x, z) + 5, z); cam.fov = 50; cam.updateProjectionMatrix(); cam.lookAt(this.c.x, this.gy + 5, this.c.z); P.pos.copy(cam.position); this.look(dt, T, P, true); return 24; }
  ready(P) { this.spare.o.visible = this.legs.visible = this.moth.visible = true; for (const f of [this.big, this.spare, ...this.l]) f.eye = .5; for (const f of this.l) { f.pit.visible = f.rim.visible = true; f.st = 'hunt'; f.sp.rise(P); } P.pos.copy(this.start); this.look(.016, 0, P, true); }
}
