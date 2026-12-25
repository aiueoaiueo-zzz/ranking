import * as THREE from 'three';
import { A, tri } from './assets.js';
import { height } from './land.js';
// 首のない、大きな女の人。本物の人体の形（tools/build_body.py）を骨で動かす。足は地面につき、重い体を一歩ずつ運ぶ。
const V = (x, y, z) => new THREE.Vector3(x, y, z), cl = (x) => Math.max(0, Math.min(1, x)), ss = (x) => { x = cl(x); return x * x * (3 - 2 * x); }, C = (h) => new THREE.Color(h), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const TALL = 1.2; const K = 2.05, ST = .62; // 体の倍率、1周のうち足が地面についている割合
function geo(k, paint) {
  const b = A.body[k], g = new THREE.BufferGeometry(), n = b.P.length / 3, c = new Float32Array(n * 3), q = new THREE.Color(); g.setAttribute('position', new THREE.BufferAttribute(b.P, 3)); g.setIndex(new THREE.BufferAttribute(b.I, 1)); g.computeVertexNormals();
  g.setAttribute('skinIndex', new THREE.BufferAttribute(b.B, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(b.W, 4, true)); for (let i = 0; i < n; i++) { paint(q, b.C[i * 4] / 255, b.C[i * 4 + 1] / 255, b.C[i * 4 + 2] / 255, b.C[i * 4 + 3] / 255, b.P[i * 3], b.P[i * 3 + 1], b.P[i * 3 + 2]); c.set([q.r, q.g, q.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}
const S0 = C(0xc4a084), S1 = C(0xa8604c), S2 = C(0x4a0f0c), S3 = C(0xb59f7a), S4 = C(0x4b3a2a), F0 = C(0x8d8f8c), F1 = C(0x4a3f30), F2 = C(0x4a1a14);
const flesh = (q, red, ao, meat, bone, x, y) => { q.copy(S0).lerp(S1, red * .55).lerp(S4, .75 * cl(1 - y / .075)).lerp(S2, meat).lerp(S3, bone * .8).multiplyScalar(.25 + .75 * ao); };
const dress = (q, ao, hem, near, _, x, y, z) => { q.copy(F0).lerp(F1, hem * hem * .8).lerp(F2, .62 * ss(near * 1.2 + .25 * Math.sin(x * 41) * near - .1) * (z > .0 ? 1 : .5)).multiplyScalar(.16 + .9 * ao); };
export class Man {
  constructor(scene, low, headGeo, hmat) {
    const B = A.body, id = this.id = {}; this.g = new THREE.Group(); this.r = new THREE.Group(); this.r.scale.setScalar(K); this.g.add(this.r); this.p0 = B.pos.map((p) => V(...p));
    this.b = B.bones.map((n, i) => { const b = new THREE.Bone(); id[n] = b; b.rotation.order = 'YXZ'; b.position.copy(this.p0[i]); if (B.parent[i] >= 0) b.position.sub(this.p0[B.parent[i]]); return b; }); this.b.forEach((b, i) => (B.parent[i] < 0 ? this.r : this.b[B.parent[i]]).add(b)); this.hip0 = this.b[0].position.clone();
    const inv = this.p0.map((p) => new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z)), sk = new THREE.Skeleton(this.b, inv);
    this.hm = tri(A.plaster, A.plaster_n, 2.6, { rough: .56, bump: .32, dirt: .22 }); this.cm = tri(A.cloth, A.cloth_n, 5.2, { side: THREE.DoubleSide, dirt: .1, bump: .5, soft: .72 });
    for (const [k, m, f] of [['skin', this.hm, flesh], ['cloth', this.cm, dress]]) { const o = new THREE.SkinnedMesh(geo(k, f), m); o.bind(sk, new THREE.Matrix4()); o.frustumCulled = false; this.r.add(o); }
    // つかまれたときに目の前へ来る手。+y が指先、+z が手のひら、+x が親指
    { const i = (n) => this.p0[B.bones.indexOf(n)], s = i('handL').x > 0 ? 1 : -1, w = i('handL'), y = i('fingL').clone().sub(w).normalize(), z = V(-s, 0, 0).addScaledVector(y, s * y.x).normalize(), x = V(0, 0, 0).crossVectors(z, y).multiplyScalar(-s); if (x.z < 0) x.negate(); const g = geo('hand', flesh), p = g.attributes.position, v = V(0, 0, 0); let t = 0; for (let k = 0; k < p.count; k++) { v.fromBufferAttribute(p, k).sub(w); t = Math.max(t, v.dot(y)); } const e = .21 / t; for (let k = 0; k < p.count; k++) { v.fromBufferAttribute(p, k).sub(w); p.setXYZ(k, v.dot(x) * e, v.dot(y) * e, v.dot(z) * e); }
      if (V(0, 0, 0).crossVectors(x, y).dot(z) < 0) { const a = g.index.array; for (let k = 0; k < a.length; k += 3) [a[k], a[k + 1]] = [a[k + 1], a[k]]; } g.deleteAttribute('skinIndex'); g.deleteAttribute('skinWeight'); g.computeVertexNormals(); this.hg = g; }
    const L = (a, b) => { const d = this.p0[B.bones.indexOf(b)].clone().sub(this.p0[B.bones.indexOf(a)]); return [Math.hypot(d.y, d.z), Math.atan2(d.z, -d.y)]; }; this.leg = ['L', 'R'].map((s) => { const [a, ta] = L('leg' + s, 'shin' + s), [b, tb] = L('shin' + s, 'foot' + s), h = this.p0[B.bones.indexOf('leg' + s)], f = this.p0[B.bones.indexOf('foot' + s)]; return { s, a, b, ta, tb, z: f.z - h.z, y: f.y - h.y }; });
    this.bloom = new THREE.Group(); this.bloom.add(new THREE.Mesh(headGeo, hmat)); this.g.scale.setScalar(TALL); this.bloom.position.set(.02, 3.02, .14); this.bloom.scale.setScalar(.4); this.g.add(this.bloom); scene.add(this.g);
    this.pos = V(0, 0, 0); this.yaw = 0; this.up = 0; this.walk = 0; this.w0 = 0; this.ph = 0; this.go = 0; this.sp = 0; this.jolt = 0;
  }
  // 一歩ふみ出して足がついたら、その重さ（0〜1）を返す
  pose(dt, t) {
    const I = this.id, d = Math.max(0, this.walk - this.w0), PI = Math.PI; this.w0 = this.walk; if (dt > 0) this.sp = damp(this.sp, Math.min(4, d / dt), 6, dt); this.go = damp(this.go, d > 1e-5 ? 1 : 0, d > 1e-5 ? 6 : 3.5, dt || 0); const S = .92 + .17 * this.sp, n0 = Math.floor(this.ph / PI); this.ph += d / S * PI; const hit = Math.floor(this.ph / PI) !== n0, go = this.go, up = this.up, W = this.wide || 0, ph = this.ph, sn = Math.sin(ph), c = (ph / PI) % 1; this.jolt = hit ? 1 : this.jolt * Math.exp(-7 * dt);
    this.g.position.set(this.pos.x, height(this.pos.x, this.pos.z), this.pos.z); this.g.rotation.set(0, this.yaw, 0);
    const br = Math.sin(t * 1.15), sway = go * .024 * sn + .006 * Math.sin(t * .6) * (1 - go), dip = -.012 - go * (.022 + .020 * Math.cos(2 * PI * (c - .16))); I.hips.position.set(this.hip0.x + sway, this.hip0.y + dip, this.hip0.z); I.hips.rotation.set(0, go * .10 * Math.cos(ph), go * .035 * sn);
    I.spine.rotation.set(.03 + go * .05 + up * .05 + .012 * this.jolt, -go * .08 * Math.cos(ph), -go * .055 * sn); I.chest.rotation.set(.015 * br + go * .02 + .02 * this.jolt, -go * .09 * Math.cos(ph), -go * .02 * sn);
    this.leg.forEach((l, i) => { // 足の置き場所を決めてから、ひざを曲げる
      const u = (ph / (2 * PI) + i * .5) % 1, a = go * ST * S / (K * TALL), q = (u - ST) / (1 - ST), z = u < ST ? a * (1 - 2 * u / ST) : a * (2 * ss(q) - 1), lift = u < ST ? 0 : go * .075 * Math.sin(q * PI), pit = u < ST ? go * (.16 * Math.max(0, 1 - u / .07) - .42 * ss((u - ST + .16) / .16)) : go * (-.42 * (1 - ss(q * 1.7)) + .16 * ss(q * 1.5 - .5)); // かかとから着く
      const ty = l.y - dip + lift + go * .05 * Math.max(0, -pit), tz = l.z + z, D = Math.min(Math.hypot(ty, tz), l.a + l.b - .001), th = Math.atan2(tz, -ty) + Math.acos(cl((l.a * l.a + D * D - l.b * l.b) / (2 * l.a * D))), kn = PI - Math.acos(Math.max(-1, Math.min(1, (l.a * l.a + l.b * l.b - D * D) / (2 * l.a * l.b)))), t2 = th - kn; const A1 = I['leg' + l.s], A2 = I['shin' + l.s], A3 = I['foot' + l.s]; A1.rotation.set(-(th - l.ta), -I.hips.rotation.y, -sway / (l.a + l.b) - I.hips.rotation.z); A2.rotation.x = -((t2 - l.tb) - (th - l.ta)); A3.rotation.x = (t2 - l.tb) - pit; I['toe' + l.s].rotation.x = Math.min(0, pit) * .8 * (u < ST ? 1 : .4);
    });
    [['L', 1], ['R', -1]].forEach(([k, s], i) => { const s1 = Math.sign(this.p0[3 + i * 4].x), sw = go * .17 * Math.sin(ph + PI / 2 + i * PI) * (1 - up); I['arm' + k].rotation.set(-up * 1.5 - sw + .01 * br, 0, s1 * (.03 + up * .03 + W * .42)); I['fore' + k].rotation.set(-.06 - up * .16 - W * 1.05 - Math.max(0, -sw) * .5 + .02 * Math.sin(t * 1.3 + i), 0, -s1 * (up * .16 + W * .2)); I['hand' + k].rotation.set(up * .22, 0, -s1 * .05 * up); I['fing' + k].rotation.set(0, 0, -s1 * (.05 + .05 * Math.sin(t * .9 + i * 2) + up * (.12 + .10 * Math.sin(t * 3.1 + i)) + W * .4)); I['hand' + k].scale.setScalar(this.near ? .001 : 1); });
    return hit ? cl(.45 + this.sp / 5) : 0;
  }
}
