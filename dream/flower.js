import * as THREE from 'three';
import { A, Build, skin } from './assets.js';
import { FIELDS, height, pathDist, rng, block, weight, Pool } from './land.js';
import { snd } from './sound.js';
// ひまわり畑: 太陽ではなく、人のほうを向く。うるさくすると目を開ける。
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export class Flowers {
  constructor(scene, low) {
    const [cx, cz] = FIELDS[1].at, r = rng(21), stem = new Build(), pet = new Build(); this.low = low;
    stem.tube([[0, -.2, 0], [.04, .8, .02], [-.03, 1.7, -.03], [0, 2.18, -.02], [0, 2.3, .06]], (t) => .034 - t * .012, 0x5d5a2c, 16, 7);
    for (let k = 0; k < 7; k++) { const g = new THREE.PlaneGeometry(.34, .5, 4, 6).translate(0, .25, 0), p = g.attributes.position, a = k * 2.4, y0 = .5 + k * .2; for (let i = 0; i < p.count; i++) { const u = p.getY(i) / .5, x = p.getX(i) * Math.sin(Math.min(1, u * 1.1 + .06) * Math.PI) ** .7, o = .03 + u * .36, y = y0 + .12 * Math.sin(u * 2.2) - u * u * .34 - Math.abs(x) * .3 + .02 * Math.sin(u * 14 + k); p.setXYZ(i, x * Math.cos(a) + o * Math.sin(a), y, -x * Math.sin(a) + o * Math.cos(a)); } g.computeVertexNormals(); stem.add(g, k < 3 ? 0x5a4a22 : 0x66632c); }
    for (const [n, R, L, c, z] of [[24, .19, .26, 0xc9861d, .0], [21, .18, .22, 0xdba02c, .03], [17, .17, .15, 0x8a5a1c, .045]]) for (let k = 0; k < n; k++) { const a = k / n * 6.283 + r() * .2, g = new THREE.PlaneGeometry(.075, L * (.8 + r() * .4), 2, 5), p = g.attributes.position, cu = (r() - .35) * .28, dr = r() * .12; for (let i = 0; i < p.count; i++) { const u = p.getY(i) / L + .5, x = p.getX(i) * Math.sin(Math.min(1, u * .9 + .15) * Math.PI) ** .6, q = R + u * L; p.setXYZ(i, x * Math.cos(a) + q * Math.sin(a), -x * Math.sin(a) + q * Math.cos(a) - dr * u * u, z + cu * u * u + Math.abs(x) * .5); } g.computeVertexNormals(); pet.add(g, new THREE.Color(c).multiplyScalar(.6 + r() * .55)); }
    { const g = new THREE.SphereGeometry(.23, 28, 14).scale(1, 1, .34).translate(0, 0, -.045), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + (r() - .5) * .012); g.computeVertexNormals(); pet.add(g, 0x2b1b0d); }
    for (let k = 0; k < 420; k++) { const a = k * 2.39996, q = .125 + .1 * (k / 420); pet.box(.009, .009, .03, Math.cos(a) * q, Math.sin(a) * q * 1.02, .045 - (q - .13) * .4, k % 3 ? 0x1b1008 : 0x2e1d0d, 0, 0, a); }
    const lm = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .85, envMapIntensity: .8 }), mask = (g) => { const q = g.clone(), M = new THREE.Matrix4().compose(V(0, .045, -.035), new THREE.Quaternion(), V(.235, .235, .19)); q.applyMatrix4(M); return q; }, sk = skin({ tint: '.78,.55,.33' });
    const cap = low ? 42 : 130; this.sp = new Pool(scene, [[stem.done(), lm]], cap); this.pp = new Pool(scene, [[pet.done(), lm]], cap); this.shut = new Pool(scene, [[mask(A.shut), sk]], cap); this.open = new Pool(scene, [[mask(A.open), sk]], cap);
    this.l = []; for (let i = -24; i <= 24; i++) for (let j = -24; j <= 24; j++) { const x = cx + i * 2.05 + (r() - .5) * .9, z = cz + j * 2.05 + (r() - .5) * .9, d = Math.hypot(x - cx, z - cz); if (d > 47 || d < 6.5 || pathDist(x, z) < 1.7 || r() < .12) continue; const s = .85 + r() * .45; this.l.push({ x, z, y: height(x, z), s, yaw: r() * 6.28, r: r() * 6.28, w: r(), n: new THREE.Color().setScalar(.75 + r() * .4) }); block(x, z, .1); }
    this.l.push({ x: cx - 1, z: cz - 3, y: height(cx - 1, cz - 3), s: 4.4, yaw: 0, r: 0, w: .5, n: new THREE.Color(1, 1, 1) }); block(cx - 1, cz - 3, .5); this.spot = V(cx + 1.2, 0, cz + 1.6); this.reset();
  }
  reset() { this.noise = 0; this.w = 0; this.all = 0; }
  update(dt, t, P, game) {
    const w = weight(1, P.pos.x, P.pos.z), pools = [this.sp, this.pp, this.shut, this.open]; pools.forEach((p) => p.begin()); if (w < .01 && Math.hypot(P.pos.x - this.spot.x, P.pos.z - this.spot.z) > 90) { pools.forEach((p) => p.end()); return 0; }
    const v = w > .3 ? P.speed : 0; this.noise = Math.max(0, Math.min(1, this.noise + dt * (v > 3 ? .17 : v > .4 ? .012 : -.13))); const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), a = V(), b = V();
    for (const f of this.l) f.d = Math.hypot(f.x - P.pos.x, f.z - P.pos.z); const near = this.l.filter((f) => f.d < 62).sort((x, y) => x.d - y.d);
    for (const f of near) {
      const to = Math.atan2(P.pos.x - f.x, P.pos.z - f.z), k = f.d < 24 ? (.35 + this.noise * 1.6) * (1 - f.d / 30) : .02; f.yaw += Math.atan2(Math.sin(to - f.yaw), Math.cos(to - f.yaw)) * (1 - Math.exp(-k * dt));
      const sw = Math.sin(t * .8 + f.x * .4 + f.z * .3) * .03; M.compose(a.set(f.x, f.y, f.z), q.setFromEuler(e.set(sw, f.yaw, sw * .6)), b.setScalar(f.s)); this.sp.put(M, f.n);
      const hy = f.y + 2.3 * f.s, pit = f.d < 14 ? Math.max(-.2, Math.min(.75, Math.atan2(hy - P.pos.y, f.d))) : .28; M.compose(a.set(f.x + Math.sin(f.yaw) * .12 * f.s, hy, f.z + Math.cos(f.yaw) * .12 * f.s), q.setFromEuler(e.set(pit + sw, f.yaw, Math.sin(f.r) * .25, 'YXZ')), b.setScalar(f.s * 1.25)); this.pp.put(M, f.n); (f.d < 26 && this.noise > .25 + f.w * .6 || f.s > 2 && game.found > 2 ? this.open : this.shut).put(M, f.n);
    }
    pools.forEach((p) => p.end()); if (w < .3) return 0; if ((this.w -= dt) < 0 && near.length) { const f = near[Math.random() * Math.min(8, near.length) | 0]; if (this.noise > .3) { snd.whisper(game.pan(f.x, f.z), .12 + this.noise * .5); this.w = 1.5 - this.noise; } else { snd.rustle(game.pan(f.x, f.z), .1); this.w = 2.5 + Math.random() * 3; } }
    if (this.noise >= 1) { if (game.calm) this.noise = .97; else { game.catch('flower', near[0]); return 1; } } return this.noise * .85;
  }
}
