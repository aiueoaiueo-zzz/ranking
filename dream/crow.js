import * as THREE from 'three';
import { A, tri, Build } from './assets.js';
import { FIELDS, height, pathDist, rng, block, weight, clearAt } from './land.js';
import { snd } from './sound.js';
// 雪原: サンタのカカシ。見ていない間だけ動く。
const V = (x, y, z) => new THREE.Vector3(x, y, z), RED = 0x8c1a17, FUR = 0xcfc7b8, STRAW = 0xb58f4e;
let G;
function make() {
  const r = rng(4), wood = new Build(), cloth = new Build(), straw = new Build(), hat = new Build(), beard = new Build();
  wood.tube([[0, -.4, 0], [.02, 1, 0], [-.01, 2.35, 0]], .055, 0x8a7a68, 8, 8); wood.tube([[-1.18, 1.93, 0], [0, 2.0, .02], [1.16, 2.07, 0]], .042, 0x8a7a68, 8, 7);
  // コート: 布の襞をつけた回転体
  { const U = 72, W = 40, p = [], c = [], ix = [], R = new THREE.Color(RED), F = new THREE.Color(FUR), K = new THREE.Color(0x17130f); for (let j = 0; j <= W; j++) for (let i = 0; i <= U; i++) { const v = j / W, a = i / U * Math.PI * 2, s = Math.sin(a), co = Math.cos(a), sh = Math.min(1, v * 7), wa = Math.exp(-(((v - .42) / .09) ** 2)), fl = Math.max(0, v - .42), fold = (Math.sin(a * 9 + Math.sin(v * 5) * 1.3) * .5 + Math.sin(a * 17 + 2) * .25) * (.012 + fl * .1); let rx = .07 + .25 * Math.sqrt(sh) + fl * .42 - wa * .05 + fold, rz = .06 + .14 * Math.sqrt(sh) + fl * .4 - wa * .02 + fold; rx += .012 * Math.sin(v * 38 + a * 3); const y = 2.16 - v * 1.5 - (v > .97 ? .02 * Math.sin(a * 5) + .015 * Math.sin(a * 11) : 0); const trim = v > .92 || (co > .982 && v > .05), fr = trim ? .025 + .012 * Math.sin(a * 60 + v * 90) : 0; p.push(s * (rx + fr), y, co * (rz + fr)); const q = (trim ? F : wa > .55 ? K : R).clone().multiplyScalar(.75 + .25 * Math.sin(a * 9 + Math.sin(v * 5) * 1.3) * (v > .42 ? 1 : .3)); c.push(q.r, q.g, q.b); if (i < U && j < W) { const o = j * (U + 1) + i; ix.push(o, o + U + 1, o + 1, o + 1, o + U + 1, o + U + 2); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals(); cloth.add(g); }
  cloth.box(.17, .13, .03, 0, 1.53, .25, 0x8d7430);
  for (const s of [-1, 1]) { cloth.tube([[s * .16, 2.05, 0], [s * .5, 1.98 + s * .03, .02], [s * .8, 1.9 + s * .03, .01], [s * .98, 1.93 + s * .04, 0]], (t) => .115 + t * .05 + .014 * Math.sin(t * 26), RED, 26, 16); cloth.tube([[s * .95, 1.93 + s * .04, 0], [s * 1.06, 1.95 + s * .04, 0]], (t) => .185 + .012 * Math.sin(t * 9), FUR, 5, 16);
    straw.straw(70, (r) => V(s * 1.02, 1.95 + s * .04 + (r() - .5) * .16, (r() - .5) * .2), (r) => V(s * (1.2 + r()), (r() - .75) * 1.2, (r() - .5) * .9), .34, STRAW, .5, .005, r); }
  straw.straw(150, (r) => { const a = r() * 6.28; return V(Math.cos(a) * .4, .72, Math.sin(a) * .36); }, (r, o) => V(o.x * .7, -1.4, o.z * .7), .42, STRAW, .4, .006, r); straw.straw(80, (r) => { const a = r() * 6.28; return V(Math.cos(a) * .12, 2.14, Math.sin(a) * .1); }, (r, o) => V(o.x * 5, .25 - r(), o.z * 5), .2, STRAW, .6, .005, r);
  // 帽子: 折れて垂れる
  hat.tube([[0, .13, -.03], [0, .3, -.05], [.05, .46, -.09], [.17, .53, -.12], [.29, .47, -.12], [.35, .36, -.11]], (t) => .285 * (1 - t) ** .8 + .03 + .012 * Math.sin(t * 30), RED, 26, 20);
  { const t = new THREE.TorusGeometry(.285, .06, 12, 60).rotateX(Math.PI / 2 + .1).translate(0, .13, -.03), p = t.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + (r() - .5) * .018, p.getY(i) + (r() - .5) * .02, p.getZ(i) + (r() - .5) * .018); t.computeVertexNormals(); hat.add(t, FUR); const b = new THREE.IcosahedronGeometry(.075, 3), q = b.attributes.position; for (let i = 0; i < q.count; i++) { const k = 1 + (r() - .5) * .2; q.setXYZ(i, q.getX(i) * k, q.getY(i) * k, q.getZ(i) * k); } b.translate(.36, .3, -.11); hat.add(b, FUR); }
  // 顔: 麻袋の下に誰かの顔。目はボタン、口は粗い縫い目
  const fc = new Build(); { const g = A.headLow.clone(); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = .012 * Math.sin(y * 31 + x * 9) * Math.sin(x * 23); p.setXYZ(i, x * (1 + n) * .9, y, z * .92 + n); } g.scale(.36, .36, .36); g.computeVertexNormals(); fc.add(g, 0xa08a66); }
  const ex = .099, ey = -.04, ez = .232, bt = new Build(); for (const s of [-1, 1]) { const g = new THREE.CylinderGeometry(.05, .053, .016, 24).rotateX(Math.PI / 2).rotateY(s * .25).translate(s * ex, ey, ez); bt.add(g, 0x0c0b0b); for (const a of [.8, 2.35]) bt.box(.052, .007, .006, s * ex, ey, ez + .012, 0x9a8a6c, 0, s * .25, a); }
  for (let i = 0; i < 9; i++) { const u = (i - 4) / 4, x = u * .115, y = -.232 + u * u * .035; bt.box(.007, .05, .008, x, y, .243 - u * u * .05, 0x2a1d14, 0, u * .5, u * .25); } bt.tube([[-.12, -.196, .195], [-.06, -.222, .232], [0, -.232, .244], [.06, -.222, .232], [.12, -.196, .195]], .005, 0x2a1d14, 14, 5);
  { const g = new THREE.TorusGeometry(.17, .018, 8, 30).rotateX(Math.PI / 2).translate(0, -.36, -.08); bt.add(g, 0x8b7850); }
  beard.straw(230, (r) => { const u = r() * 2 - 1; return V(u * .2, -.225 - (1 - u * u) * .05 - r() * .06, .19 - u * u * .16); }, (r, o) => V(o.x * 1.2, -1.2, .3 - r() * .4), .3, 0xcdbf9a, .4, .006, r); beard.straw(40, (r) => V((r() - .5) * .16, -.175, .245), (r, o) => V(Math.sign(o.x) * 1.2, -.6, .2), .11, 0xcdbf9a, .4, .005, r);
  const cm = tri(A.cloth, A.cloth_n, 1.5, { side: THREE.DoubleSide, dirt: .65, bump: .8 }), sm = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .8 });
  G = { body: [[wood.done(), tri(A.oak, A.oak_n, .9, { dirt: .2 })], [cloth.done(), cm], [straw.done(), sm]], head: [[fc.done(), tri(A.cloth, A.cloth_n, 2.6, { bump: 1.2, dirt: .6 })], [hat.done(), cm], [bt.done(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .35 })], [beard.done(), sm]] };
}
class One {
  constructor(scene, x, z, yaw, s = 1) { this.g = new THREE.Group(); G.body.forEach(([g, m]) => this.g.add(new THREE.Mesh(g, m))); this.h = new THREE.Group(); this.h.position.set(0, 2.47, .02); G.head.forEach(([g, m]) => this.h.add(new THREE.Mesh(g, m))); this.g.add(this.h); this.g.scale.setScalar(s); scene.add(this.g); this.x0 = x; this.z0 = z; this.yaw0 = yaw; this.s = s; this.col = block(x, z, .35 * s); this.reset(); }
  reset() { this.x = this.x0; this.z = this.z0; this.yaw = this.yaw0; this.hy = 0; this.hz = ((this.x0 * 7.3) % 1) * .3; this.moved = 0; this.pose(); }
  pose() { this.g.position.set(this.x, height(this.x, this.z), this.z); this.g.rotation.set(Math.sin(this.x0) * .06, this.yaw, Math.sin(this.z0 * 2) * .07); this.h.rotation.set(.06, this.hy, this.hz); this.col.x = this.x; this.col.z = this.z; }
}
export class Crows {
  constructor(scene) {
    make(); const [cx, cz] = FIELDS[3].at, r = rng(9); this.c = [cx, cz]; this.l = [];
    // 畑の畝のように、ゆがんだ列で立つ
    for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { const x = cx + i * 10.5 + (r() - .5) * 5 + (j % 2) * 4, z = cz + j * 10.5 + (r() - .5) * 5; if (Math.hypot(x - cx, z - cz) < 9 || pathDist(x, z) < 1.8 || r() < .22) continue; this.l.push(new One(scene, x, z, r() * 6.28)); }
    this.giant = new One(scene, cx + 3, cz - 7, Math.atan2(-cx, -cz) + .1, 5.2); this.spot = V(cx + 3 + Math.sin(this.giant.yaw0) * 3.4, 0, cz - 7 + Math.cos(this.giant.yaw0) * 3.4); this.snd = 0; this.rest = 0;
  }
  reset() { this.l.forEach((o) => o.reset()); this.rest = 14; }
  update(dt, t, P, game) {
    const w = weight(3, P.pos.x, P.pos.z); for (const o of [...this.l, this.giant]) { o.d = Math.hypot(o.x - P.pos.x, o.z - P.pos.z); o.g.visible = o.d < (o.s > 1 ? 150 : 75); } if (w < .02) { if (this.awake) { this.awake = false; this.reset(); } return 0; } this.awake = true;
    // 巨大なカカシは、目を離すたびに少しだけこちらを向く
    const gz = this.giant, seenG = this.seen(gz, P, 0); if (!seenG) { const a = Math.atan2(P.pos.x - gz.x, P.pos.z - gz.z) - gz.yaw; gz.hy = Math.max(-1.1, Math.min(1.1, Math.atan2(Math.sin(a), Math.cos(a)))); gz.h.rotation.set(.42, gz.hy, gz.hz * .5); }
    this.rest -= dt; let ten = 0, step = false; const act = this.l.filter((o) => o.d < 26).sort((a, b) => a.d - b.d).slice(0, 3 + game.found);
    for (const o of act) {
      const see = this.seen(o, P, 1), stop = game.calm ? 6.5 : 1.25; if (!see && o.unseen > .25 && this.rest <= 0 && o.d > stop && w > .35) { const dx = P.pos.x - o.x, dz = P.pos.z - o.z, sp = (game.calm ? .9 : 1.5 + game.found * .08) * dt; const nx = o.x + dx / o.d * sp, nz = o.z + dz / o.d * sp; if (!this.l.some((q) => q !== o && Math.hypot(q.x - nx, q.z - nz) < 1.6)) { o.x = nx; o.z = nz; o.moved += sp; step = true; } const a = Math.atan2(dx, dz) - o.yaw; o.yaw += Math.atan2(Math.sin(a), Math.cos(a)) * Math.min(1, dt * 3); o.hy = 0; o.hz = Math.sin(o.moved * 1.9 + o.x0) * .42; o.pose(); }
      o.unseen = see ? 0 : (o.unseen || 0) + dt; if (o.moved > .5) ten = Math.max(ten, .75 * Math.max(0, 1 - o.d / 13));
      if (!game.calm && !see && o.moved > 1 && o.d < 1.45) { game.catch('crow', o); return 1; }
    }
    if ((this.snd -= dt) < 0 && step) { const o = act[0]; snd.rustle(game.pan(o.x, o.z), .28 * Math.max(.15, 1 - o.d / 20), 1100); this.snd = .75; }
    return ten;
  }
  seen(o, P, y) { const dx = o.x - P.pos.x, dz = o.z - P.pos.z, d = Math.hypot(dx, dz) || 1, f = Math.hypot(P.fwd.x, P.fwd.z) || 1; return (dx * P.fwd.x + dz * P.fwd.z) / d / f > Math.cos(Math.max(P.hfov, .72) + .12 + .5 / d) ; }
  grab(o, P) { // 捕まる瞬間: 目の前に顔
    const y = Math.atan2(-P.fwd.x, -P.fwd.z); o.yaw = y; o.x = P.pos.x + Math.sin(y + Math.PI) * .82; o.z = P.pos.z + Math.cos(y + Math.PI) * .82; o.hz = .35; o.pose(); o.g.position.y = P.pos.y - 2.42; o.g.rotation.set(0, y, 0);
  }
}
