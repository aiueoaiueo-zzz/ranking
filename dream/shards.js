import * as THREE from 'three';
import { A, Build, tri } from './assets.js';
// 池の氷が割れる: ひび、穴、割れて飛ぶ氷の板。板は割れる前の氷の面から始まり、氷に落ちて止まるか、水に浮く
const V = (x, y, z) => new THREE.Vector3(x, y, z), KIND = 5, CAP = 64; export const HOLE = 4.1;
const jag = (a) => HOLE * (1 + .07 * Math.sin(a * 5 + 1) + .05 * Math.sin(a * 11 + 2) + .03 * Math.sin(a * 23) + .015 * Math.sin(a * 47 + 1));
// 割れ口の欠けた、厚みのある氷。半径1
function slab(r, seg, th) {
  const n = 5 + (r() * 3 | 0), cs = Array.from({ length: n }, (_, i) => { const a = (i + (r() - .5) * .6) / n * 6.283, d = .75 + r() * .3; return [Math.cos(a) * d, Math.sin(a) * d]; }), rim = []; for (let i = 0; i < seg; i++) { const u = i / seg * n, k = u | 0, f = u - k, p = cs[k], q = cs[(k + 1) % n], e = 1 + (r() - .5) * .07; rim.push([(p[0] + (q[0] - p[0]) * f) * e, (p[1] + (q[1] - p[1]) * f) * e]); }
  const pos = [], col = [], ix = [], ring = (s, y, c, j) => { const o = pos.length / 3; for (const [x, z] of rim) { const k = s + (r() - .5) * j; pos.push(x * k, y + (r() - .5) * j * th, z * k); const v = 1 + (r() - .5) * .12; col.push(c[0] * v, c[1] * v, c[2] * v); } return o; }, join = (a, b) => { for (let i = 0; i < seg; i++) { const j = (i + 1) % seg; ix.push(a + i, a + j, b + i, b + i, a + j, b + j); } };
  const W = [.80, .84, .90], F = [.62, .74, .82], D = [.24, .38, .46], cap = (y, c, up) => { const o = pos.length / 3; pos.push(0, y, 0); col.push(...c); const a = ring(.5, y, c, .05), b = ring(.93, y, c, .02); for (let i = 0; i < seg; i++) { const j = (i + 1) % seg; up ? ix.push(o, a + j, a + i) : ix.push(o, a + i, a + j); } up ? join(a, b) : join(b, a); };
  cap(th / 2, W, true); const e = [ring(.93, th / 2, W, .02), ring(1, th * .34, [.92, .95, 1], .05), ring(.985, th * .05, F, .07), ring(1.01, -th * .25, F, .07), ring(.94, -th / 2, D, .04)]; for (let i = 0; i < 4; i++) join(e[i], e[i + 1]); cap(-th / 2, D, false);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
// 枝分かれするひび
function cracks(r) {
  const c = document.createElement('canvas'), S = c.width = c.height = 1024, x = c.getContext('2d'), k = S / 2 / 2.3; x.translate(S / 2, S / 2); x.lineCap = 'round';
  const go = (a, d, w, n) => { let px = Math.cos(a) * d, py = Math.sin(a) * d, t = a; for (let i = 0; i < n; i++) { t += (r() - .5) * .7; t += (a - t) * .25; const l = k * (.03 + r() * .06), qx = px + Math.cos(t) * l, qy = py + Math.sin(t) * l, f = 1 - i / n; if (Math.hypot(qx, qy) > S * .49) break; x.strokeStyle = `rgba(236,240,250,${.12 * f})`; x.lineWidth = w * 7 * f + 1; x.beginPath(); x.moveTo(px, py); x.lineTo(qx, qy); x.stroke(); x.strokeStyle = `rgba(240,244,252,${.35 + .55 * f})`; x.lineWidth = Math.max(.7, w * f); x.stroke(); if (w > .8 && r() < .2) go(t + (r() < .5 ? -1 : 1) * (.4 + r() * .7), Math.hypot(qx, qy), w * .55, n * f * .6 | 0); px = qx; py = qy; } };
  for (let i = 0; i < 46; i++) { const a = i / 46 * 6.283 + r() * .12; go(a, k * jag(a) / HOLE * .97, .9 + r() * r() * 3.4, 10 + r() * 24 | 0); }
  for (let i = 0; i < 2600; i++) { const a = r() * 6.283, d = k * (.95 + r() * r() * 1.1), s = .4 + r() * 1.3; x.fillStyle = `rgba(240,243,250,${.15 + r() * .5})`; x.fillRect(Math.cos(a) * d, Math.sin(a) * d, s, s); } // 氷の粉
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
export class Shards {
  constructor(scene, at, r) {
    this.at = at; this.on = false; this.l = []; const g = this.g = new THREE.Group(); g.position.copy(at); scene.add(g);
    const N = 220, disc = new THREE.CircleGeometry(1, N).rotateX(-Math.PI / 2), p = disc.attributes.position; for (let i = 1; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), d = jag(a); p.setXYZ(i, Math.cos(a) * d, 0, Math.sin(a) * d); } disc.translate(0, .010, 0);
    const water = new THREE.Mesh(disc, new THREE.MeshStandardMaterial({ color: 0x04090c, roughness: .05, envMapIntensity: .75 })), marks = new THREE.Mesh(new THREE.PlaneGeometry(HOLE * 4.6, HOLE * 4.6).rotateX(-Math.PI / 2).translate(0, .016, 0), new THREE.MeshStandardMaterial({ map: cracks(r), transparent: true, depthWrite: false, roughness: .7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); marks.renderOrder = 1;
    const m = tri(A.plaster, A.plaster_n, 2.6, { rough: .22, bump: .45, dirt: 0 }); m.envMapIntensity = 1.25;
    // 穴のふち: 白く欠けた割れ口
    { const S = 420, pos = [], col = [], ix = []; for (let i = 0; i <= S; i++) { const a = i / S * 6.283, d = jag(a), e = i % S, h = .5 + .5 * Math.sin(e * 12.9898) * Math.sin(e * 4.1), w = .05 + .16 * h; for (const [q, y, c] of [[d + w, .017, [.80, .84, .90]], [d + .02, .035 + .03 * h, [.93, .96, 1]], [d - .05 - .06 * h, .014, [.42, .56, .64]], [d - .16 - .12 * h, .011, [.10, .17, .21]]]) { pos.push(Math.cos(a) * q, y, Math.sin(a) * q); col.push(...c); } if (i < S) for (let k = 0; k < 3; k++) { const o = i * 4 + k; ix.push(o, o + 1, o + 4, o + 4, o + 1, o + 5); } } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); q.setIndex(ix); q.computeVertexNormals(); g.add(new THREE.Mesh(q, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .3, side: THREE.DoubleSide }))); }
    g.add(water, marks); this.m = Array.from({ length: KIND }, (_, i) => { const o = new THREE.InstancedMesh(slab(r, i < 3 ? 44 : 18, i < 3 ? .17 : .42), m, CAP); o.frustumCulled = false; g.add(o); return o; }); this.reset();
  }
  reset() { this.on = false; this.g.visible = false; this.l = []; for (const o of this.m) o.count = 0; }
  // [枚数, 大きさ, ばらつき, 形]。大きい板はその場でせり上がり、小さいほど高く遠くへ飛ぶ
  go(from) {
    this.on = this.g.visible = true; this.l = []; const n = Array(KIND).fill(0), R = Math.random; for (const [k, s0, s1, a0, ks] of [[30, .5, .45, 0, 3], [62, .16, .24, 0, 3], [120, .035, .09, 3, 2]]) for (let i = 0; i < k; i++) {
      const a = R() * 6.283, d = Math.sqrt(R()) * HOLE * .96, x = Math.cos(a) * d, z = Math.sin(a) * d, s = s0 + R() * s1, kind = a0 + i % ks; let e = 9; for (const h of from) e = Math.min(e, Math.hypot(h.x - this.at.x - x, h.z - this.at.z - z)); const up = (s > .5 ? 1.1 : s > .15 ? 2.3 : 3.4) * (.45 + R()) * (1.25 - Math.min(1, e * .16)), o = s > .5 ? .5 : 1.1;
      this.l.push({ kind, i: n[kind]++, s, p: V(x, .02, z), v: V(Math.cos(a) * o * (.4 + R()), up, Math.sin(a) * o * (.4 + R())), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, R() * 6.283, 0)), w: V(R() - .5, (R() - .5) * .6, R() - .5).multiplyScalar(s > .5 ? 1.6 : 9), late: e * .05, rest: 0, f: R() * 6 }); }
    this.m.forEach((o, i) => { o.count = n[i]; }); this.update(0, 0);
  }
  update(dt, t) {
    if (!this.on) return; const M = new THREE.Matrix4(), dq = new THREE.Quaternion(), e = V(0, 0, 0), S = V(0, 0, 0), up = V(0, 1, 0);
    for (const b of this.l) {
      if (b.rest === 1) continue; if (b.late > 0) b.late -= dt; else if (!b.rest) { b.v.y -= 9.8 * dt; b.p.addScaledVector(b.v, dt); const w = b.w.length(); if (w > .01) b.q.premultiply(dq.setFromAxisAngle(e.copy(b.w).divideScalar(w), w * dt)); const a = Math.atan2(b.p.z, b.p.x), wet = Math.hypot(b.p.x, b.p.z) < jag(a) - b.s * .3;
        if (b.p.y < .02 && b.v.y < 0) { if (!wet && b.v.y < -1.2) { b.p.y = .02; b.v.y *= -.22; b.v.x *= .5; b.v.z *= .5; b.w.multiplyScalar(.45); } else { b.rest = wet ? 3 : 2; b.k = 0; b.q0 = b.q.clone(); const y = Math.atan2(2 * (b.q.w * b.q.y + b.q.x * b.q.z), 1 - 2 * (b.q.y * b.q.y + b.q.x * b.q.x)), l = b.s > .5 && !wet ? .28 : .09; b.q1 = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.sin(b.f) * l, y, Math.cos(b.f * 3) * l)); } } }
      else { b.k = Math.min(1, b.k + dt * (b.rest === 3 ? 1.6 : 5)); b.q.slerpQuaternions(b.q0, b.q1, b.k); b.p.y = b.rest === 3 ? -.02 * b.s - .25 * b.s * Math.sin(b.k * Math.PI) + .012 * Math.sin(t * 1.3 + b.f) : .02 + b.s * .07; if (b.rest === 3) b.q.multiply(dq.setFromAxisAngle(e.set(1, 0, 0), .03 * Math.sin(t * 1.1 + b.f))); else if (b.k >= 1) b.rest = 1; }
      this.m[b.kind].setMatrixAt(b.i, M.compose(b.p, b.q, S.setScalar(b.s)));
    }
    for (const o of this.m) o.instanceMatrix.needsUpdate = true;
  }
}
