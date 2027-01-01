import * as THREE from 'three';
import { A, Build, tri } from './assets.js';
import { Sleeper, assign } from './hang.js';
import { SITE, STUMPS, Tree, block, height, inD, rng, solidAt } from './land.js';
import { snd } from './sound.js';
// 森の道のり。文字では何も教えない。
// 1 鍵をさがす 2 家の錠をあける 3 ナイフを取る 4 根を切る 5 大木のふもとでライターをさがす 6 大きな顔の口の中であぶる → 吐き出され、追われる → 倒木の出口
// どこでも共通: 顔はときどき目を開ける。見られているあいだに動くと、襲われる
const V = (x, y, z) => new THREE.Vector3(x, y, z), cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = (x) => { x = cl(x); return x * x * (3 - 2 * x); }, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const { c: C, d: D, in: N, log: L } = SITE, FLOOR = .42, HALF = 1.9, IN = 1.5, GAP = .46; // 家の床の高さ、壁までの長さ、中で歩ける範囲、戸口の半分
const FAR = { x: 0, z: 60 }; // 出口の先の、霧の草地
const SAVE = [0, 1, 3, 4, 5, 6]; // ここを終えていれば、死んでもやり直さない
export class Trail {
  constructor(scene, cam, land, heads, things, mouth, low) {
    Object.assign(this, { scene, cam, land, heads, things, mouth, low }); this.y0 = height(C.x, C.z); this.top = this.y0 + FLOOR; this.cp = 0; this.n = 0; this.lean = V(0, 0, 0); this.dark = 0; this.eye = 0; this.ray = new THREE.Raycaster();
    const cast = (o, yaw, tall, k) => { const h = new Sleeper(scene, heads.length, o.x, o.z, yaw, tall, k); h.cast = true; h.far = h.home.clone(); h.b0 = h.base.clone(); h.r0 = h.q0.clone(); heads.push(h); return h; }, out = (o) => Math.atan2(o.x - D.x, o.z - D.z);
    this.runner = SITE.run.map((o, i) => cast(o, out(o) + (i % 2 ? .5 : -.4), 3.5 + i % 3 * .4)); this.big = cast(SITE.big, out(SITE.big), 2.15, 1.6); this.plug = cast({ x: L.x - L.ux * .2, z: L.z - L.uz * .2 }, Math.atan2(-L.ux, -L.uz), 1.35, .95); this.runner.push(this.plug);
    block(this.big.home.x, this.big.home.z, 1.9); this.pb = block(this.plug.home.x, this.plug.home.z, 1.7); this.bar = [-1.1, 0, 1.1].map((k) => block(N.x + SITE.uz * k, N.z - SITE.ux * k, .75)); block(C.x, C.z - HALF - 1.7, 1.0); block(D.x, D.z, D.t);
    for (const k of ['bush', 'list', 'trunk']) land[k] = land[k].filter((o) => Math.hypot(o.x - FAR.x, o.z - FAR.z) > 15); // 影の顔を、木でかくさない
    things.endless = true; this.build(); { const l = [{ x: this.big.home.x + SITE.ux * 2, z: this.big.home.z + SITE.uz * 2 }]; for (let q = -2; q < L.l + 4; q += .8) l.push({ x: L.x + L.ux * q, z: L.z + L.uz * q }); for (let q = -2; q < 3; q += .8) l.push({ x: N.x + SITE.ux * q, z: N.z + SITE.uz * q }); land.bald(l, .8); const q = []; for (let x = -2; x <= 2; x++) for (let z = -2; z <= 3; z++) q.push({ x: C.x + x, z: C.z + z }); land.bald(q, 1); q.length = 0; for (let x = -9; x <= 9; x += 1.1) for (let z = -9; z <= 9; z += 1.1) if (Math.hypot(x, z) < 1.5 + 1.4 * Math.sin(x * 2 + z * 3) ** 2) q.push({ x: FAR.x + x, z: FAR.z + z }); land.bald(q, .7); } this.reset();
  }
  build() {
    const r = rng(515), T = new Tree(), land = this.land, low = this.low, P = (x, h, z) => V(x, height(x, z) + h, z), mesh = (g, m) => { const o = new THREE.Mesh(g, m); this.scene.add(o); return o; };
    // 千年の大木。太いひだのある幹と、地をはう根
    { const U = low ? 84 : 180, W = low ? 34 : 84, H = 38, p = [], uv = [], ix = [], y0 = height(D.x, D.z); for (let j = 0; j <= W; j++) for (let i = 0; i <= U; i++) { const a = i % U / U * 6.2832, y = -.6 + (H + .6) * (j / W) ** 1.7, w = Math.max(0, y), lobe = Math.abs(Math.sin(a * 4.5 + .5 * Math.sin(a * 2 + 1) + .25 * Math.sin(w * .35))), R = (3.9 - w * .035) * (1 + .13 * (lobe - .5) * Math.exp(-w * .05) + .035 * Math.sin(a * 13 + w * .5) + .02 * Math.sin(a * 29 - w * .9)) + 2.9 * Math.exp(-w * .55) * lobe ** 1.6; p.push(D.x + Math.cos(a) * R + .5 * Math.sin(w * .12), y0 + y, D.z + Math.sin(a) * R + .4 * Math.sin(w * .15)); uv.push(i / U * 11, y / 2.6); if (i < U && j < W) { const o = j * (U + 1) + i; ix.push(o, o + U + 1, o + 1, o + 1, o + U + 1, o + U + 2); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); mesh(g, land.ob).frustumCulled = false;
      for (let i = 0; i < 13; i++) { const a = i / 13 * 6.283 + r() * .3, b = a + (r() - .5) * .5, l = 11 + r() * 4, q = (u, h, w = 0) => { const e = a + (b - a) * u / l + w; return P(D.x + Math.sin(e) * u, h, D.z + Math.cos(e) * u); }; T.limb([q(4.6, 1.5), q(6, .35), q(8, -.10, .05), q(10, -.16, -.03), q(l, -.3)], .62 + r() * .2, .16, low ? 12 : 24, low ? 7 : 12); } // 人がまたげるほど、地面にうまっている
      for (let i = 0; i < 9; i++) { const a = i * 2.4 + r(), h = 10.5 + i * 1.5 + r(), l = 9 + r() * 6, c = Math.sin(a), s = Math.cos(a), q = (u, v) => V(D.x + c * u, y0 + v, D.z + s * u), cv = T.limb([q(2.5, h - 1), q(5, h + .2), q(l * .7, h + .2 + r()), q(l, h + 1.2)], .95, .12, low ? 9 : 18, low ? 7 : 12); for (let k = 0; k < (low ? 18 : 34); k++) T.leaf(cv.getPointAt(.3 + .7 * r()).add(V(r() - .5, r() * .6, r() - .5)), 1.5 + r() * 1.3, r); } }
    // 大木を囲む、からみあった太い根
    { const n = Math.round(D.r * 6.283 / 1.1), cells = new Map(); for (let i = 0; i < n; i++) { const a = (i + r() * .4) / n * 6.283, x = D.x + Math.sin(a) * (D.r + .4), z = D.z + Math.cos(a) * (D.r + .4), u = (x - L.x) * L.ux + (z - L.z) * L.uz, v = Math.abs((x - L.x) * L.uz - (z - L.z) * L.ux); if (Math.hypot(x - N.x, z - N.z) < 1.9 || Math.abs(u) < 4 && v < 2.5) continue; block(x, z, .8).h = 3; if (Math.hypot(x - N.x, z - N.z) < 3.3) continue; const key = i / n * 8 | 0; if (!cells.has(key)) cells.set(key, new Tree()); const t = cells.get(key), q = (da, h, dr) => P(D.x + Math.sin(a + da) * (D.r + dr), h, D.z + Math.cos(a + da) * (D.r + dr));
        for (let k = 0; k < 2; k++) { const h = 2.3 + r() * 2.4, l = (r() - .5) * .34, R = (k ? .9 : .1) + (r() - .5) * .5, e = l < 0 ? -1 : 1; t.limb([q(-l * .3, -.5, R), q(-l * .12, h * .45, R + (r() - .5) * .5), q(l * .14, h * .88, R), q(l * .42, h, R + (r() - .5) * .5), q(l * .74, h * .86, R + .1), q(l * .96, h * .42, R + .15), q(l + e * .05, -.4, R - .1)], .20 + r() * .24, .11, low ? 14 : 24, low ? 7 : 9, .6); } }
      for (const t of cells.values()) mesh(t.done()[0], land.ob); }
    { const q = (k, h, d) => P(N.x + SITE.uz * k + SITE.ux * d, h, N.z - SITE.ux * k + SITE.uz * d); T.limb([q(-3.1, -.5, .1), q(-2.75, 1.4, .05), q(-1.9, 2.75, 0), q(-.3, 3.05, .05), q(1.3, 2.9, -.05), q(2.5, 2.1, .1), q(3.1, -.5, .1)], .36, .24, low ? 22 : 40, low ? 8 : 14, .4); T.limb([q(3.3, -.5, -.3), q(2.7, 1.8, -.25), q(1.2, 3.2, -.2), q(-.8, 3.35, -.2), q(-2.4, 2.5, -.25), q(-3.4, -.5, -.3)], .26, .14, low ? 20 : 34, low ? 7 : 10, .4); } // 入口の上をまたぐ根
    // 顔の下がる枝
    const arm = (h, x, z, y) => { const b = h.b0, m = V((x + b.x) / 2, Math.max(y, b.y) + .6, (z + b.z) / 2), o = b.clone().add(b.clone().sub(V(x, b.y, z)).setLength(1.3)).add(V(0, .35, 0)), cv = T.limb([V(x, y, z), m, b, o], .36, .06, low ? 10 : 16, 8); for (let i = 0; i < 9; i++) T.leaf(cv.getPointAt(.4 + .6 * r()), 1 + r() * .7, r); };
    for (const h of this.runner) if (h !== this.plug) arm(h, D.x, D.z, height(D.x, D.z) + 9); arm(this.big, D.x, D.z, height(D.x, D.z) + 9.4); { const h = this.plug, x = L.x + L.uz * 3.2, z = L.z - L.ux * 3.2, y = height(x, z); T.limb([V(x, y - .4, z), V(x + .15, y + 5, z + .1), V(x - .1, y + 11, z), V(x, y + 24, z)], .7, .25, 18, 12, .8); block(x, z, .8); arm(h, x, z, y + 6.6); }
    { const x = C.x, z = C.z - HALF - 1.7, y = height(x, z); T.limb([V(x, y - .4, z), V(x + .15, y + 5, z + .1), V(x - .15, y + 12, z), V(x, y + 26, z)], .98, .3, 26, 18, .7); }
    T.done().forEach((g, i) => { if (!g.index.count) return; const m = mesh(g, i ? land.al : land.ob); m.frustumCulled = false; if (low) m.userData.thin = true; });
    // 入口をふさぐ、細い根。ナイフで1本ずつ切れる
    const pale = tri(A.oak, A.oak_n, 1.1, { bump: .8, dirt: .4 }), wood = tri(A.oak, A.oak_n, .8, { bump: .7, dirt: .75, rough: .95 });
    this.cord = Array.from({ length: 7 }, (_, i) => { const u = (i - 3) * .47, s = i % 2 ? 1 : -1, b = new Build(), h = 3.0 - .09 * Math.abs(i - 3) ** 1.5, q = (k, y, d) => [SITE.uz * k + SITE.ux * d, y, -SITE.ux * k + SITE.uz * d], g = new THREE.Group(), x = N.x + SITE.uz * u, z = N.z - SITE.ux * u; b.tube([q(0, -.3, 0), q(s * .25, .6, .1 * s), q(-s * .2, 1.3, -.08), q(s * .22, 2.1, .05 * s), q(s * .1, h, 0)], (e) => .085 - .03 * e + .012 * Math.sin(e * 19 + i), 0x8d6f4c, 26, 8); b.tube([q(-s * .5, .3 + r() * .5, .08), q(0, 1 + r() * .4, .14), q(s * .52, 1.3 + r() * .9, .04)], (e) => .042 - .012 * e, 0x7a5d3e, 14, 6); g.add(new THREE.Mesh(b.done(), pale)); g.position.set(x, height(x, z), z); this.scene.add(g); return { g, s: 0, d: s }; });
    // 倒木の空洞。横からは入れない
    for (let q = .4; q < L.l; q += 1) for (const k of [-2.2, 2.2]) block(L.x + L.ux * q + L.uz * k, L.z + L.uz * q - L.ux * k, .9);
    { const g = new THREE.CylinderGeometry(1, 1, L.l, this.low ? 22 : 40, 26, true).rotateX(Math.PI / 2), p = g.attributes.position, uv = g.attributes.uv, a = Math.atan2(L.ux, L.uz), mk = (R, side, inner) => { const q = g.clone(), u = q.attributes.position; for (let i = 0; i < u.count; i++) { const w = Math.atan2(p.getY(i), p.getX(i)), z = p.getZ(i), E = Math.abs(z) / (L.l / 2), k = R * (1 + .05 * Math.sin(w * 5 + z * .6) + .04 * Math.sin(w * 11 - z * 1.7)) * (inner ? 1 - .06 * Math.sin(z * 1.3) : 1); u.setXYZ(i, Math.cos(w) * k, Math.sin(w) * k, z * (1 + (E > .99 ? .06 * Math.sin(w * 7) + .04 * Math.sin(w * 17) : 0))); q.attributes.uv.setXY(i, uv.getX(i) * 5, z / 2.6); } q.computeVertexNormals(); const m = new THREE.Mesh(q, side); m.position.set(L.x + L.ux * L.l / 2, height(L.x + L.ux * L.l / 2, L.z + L.uz * L.l / 2) + 1.0, L.z + L.uz * L.l / 2); m.rotation.y = a; this.scene.add(m); return m; };
      mk(1.62, land.ob); this.hole = mk(1.42, tri(A.oak, A.oak_n, .7, { vc: false, side: THREE.BackSide, bump: 1, dirt: .8 }), true); this.hole.material.color.set(0x5a4632);
      const b = new Build(); for (const s of [-1, 1]) for (let i = 0; i < 34; i++) { const w = i / 34 * 6.283, k = 1.4 + .24 * r(), l = .08 + r() * .3; b.add(new THREE.ConeGeometry(.07 + r() * .05, l * 2, 5).rotateX(s * Math.PI / 2), 0x4a3a28, new THREE.Matrix4().makeTranslation(Math.cos(w) * k, Math.sin(w) * k, s * (L.l / 2 + l * .5))); } const m = new THREE.Mesh(b.done(), tri(A.oak, A.oak_n, 1.2, { bump: .8 })); m.position.copy(this.hole.position); m.rotation.y = a; this.scene.add(m); }
    // 木の家
    const b = new Build(), col = () => new THREE.Color(0xa59c8e).multiplyScalar(1.0 + r() * .6), H = 2.35, h = this.house = new THREE.Group(); h.position.set(C.x, this.top, C.z); this.scene.add(h);
    for (let i = 0; i < 11; i++) b.box(.335, .05, 3.96 + r() * .2, -1.75 + i * .35, -.03, (r() - .5) * .08, col(), 0, (r() - .5) * .012); for (const z of [-1.5, 0, 1.5]) b.box(4.1, .16, .14, 0, -.14, z, col());
    for (const s of [-1, 1]) for (const t of [-1, 1]) b.box(.17, H + FLOOR + .6, .17, s * HALF, (H - FLOOR - .6) / 2, t * HALF, col(), 0, r()); b.box(1.5, .16, .42, 0, -.20, HALF + .34, col()); b.box(1.5, .14, .36, 0, -.36, HALF + .72, col());
    const wall = (side, hole) => { const q = Math.round(H / .262); for (let j = 0; j < q; j++) { const y = .13 + j * .262, cut = hole && y > hole[1] && y < hole[2], seg = cut ? [[-HALF, -hole[0]], [hole[0], HALF]] : [[-HALF, HALF]]; for (const [u, v] of seg) { const l = v - u, m = (u + v) / 2, z = (r() - .5) * .025, a = (r() - .5) * .014, y2 = y + (r() - .5) * .02; if (side[1]) b.box(l, .25, .035, m, y2, side[1] * HALF + z, col(), 0, 0, a); else b.box(.035, .25, l, side[0] * HALF + z, y2, m, col(), a); } } };
    wall([0, -1]); wall([-1, 0], [.52, .95, 1.85]); wall([1, 0], [.52, .95, 1.85]); wall([0, 1], [.5, -1, 1.96]);
    for (let i = 0; i < 12; i++) b.box(.40, .04, 4.7 + r() * .3, -2.2 + i * .4, H + .2 + (i % 2) * .03 + .22 * (1 - Math.abs(-2.2 + i * .4) / 2.2), (r() - .5) * .15, col(), 0, (r() - .5) * .03, -Math.sign(i - 5.5) * .1); b.box(.8, .72, .5, 0, .36, -1.4, col()); h.add(new THREE.Mesh(b.done(), wood));
    { const q = new Build(), w = 1.06, g = this.door = new THREE.Group(); for (let i = 0; i < 4; i++) q.box(w / 4 - .008, 1.98 + (r() - .5) * .03, .04, (i + .5) * w / 4, 1.0, 0, col()); for (const e of [.4, 1.55]) q.box(w, .1, .03, w / 2, e, -.03, col()); g.add(new THREE.Mesh(q.done(), wood)); g.position.set(-w / 2, 0, HALF - .03); h.add(g); }
    const iron = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .75, roughness: .42 }); { const q = new Build(), g = this.lock = new THREE.Group(); q.box(.15, .13, .05, 0, 0, 0, 0xa98a48); q.box(.016, .045, .006, 0, -.012, .027, 0x120c06); q.add(new THREE.CylinderGeometry(.013, .013, .006, 14).rotateX(Math.PI / 2).translate(0, .012, .027), 0x120c06); q.tube([[-.046, .06, 0], [-.046, .13, 0], [-.025, .165, 0], [.025, .165, 0], [.046, .13, 0], [.046, .06, 0]], .011, 0x8f9296, 22, 8); g.add(new THREE.Mesh(q.done(), iron)); h.add(g); const e = new Build(); e.box(.26, .05, .012, .50, 1.16, HALF + .02, 0x6a6660); h.add(new THREE.Mesh(e.done(), iron)); this.lockAt = V(C.x + .43, this.top + 1.0, C.z + HALF + .05); }
    // 鍵とナイフ
    const gear = (q) => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .7, roughness: .36, emissive: 0xffffff, emissiveIntensity: 0 }); return new THREE.Mesh(q.done(), m); };
    { const q = new Build(); q.add(new THREE.TorusGeometry(.021, .0052, 10, 26).translate(0, .082, 0), 0xb8924a); q.add(new THREE.CylinderGeometry(.0048, .0052, .085, 14).translate(0, .020, 0), 0xb8924a); q.add(new THREE.CylinderGeometry(.0078, .0078, .006, 14).translate(0, .056, 0), 0xa17d3c); for (const [y, w] of [[-.016, .021], [-.004, .016]]) q.box(w, .0075, .0045, w / 2, y, 0, 0xa98442); this.key = gear(q); this.key.material.emissive.set(0x8a6420); this.scene.add(this.key); }
    { const q = new Build(), s = new THREE.Shape(); s.moveTo(-.014, 0); s.lineTo(.015, 0); s.lineTo(.016, .10); s.quadraticCurveTo(.013, .155, -.014, .18); s.closePath(); q.add(new THREE.ExtrudeGeometry(s, { depth: .0022, bevelEnabled: true, bevelSize: .0012, bevelThickness: .0012, bevelSegments: 1 }).translate(0, 0, -.0011), 0xc9ccd0); q.box(.040, .008, .012, 0, -.003, 0, 0x6d6a63); q.add(new THREE.CylinderGeometry(.0115, .0135, .105, 14).scale(1, 1, .7).translate(0, -.058, 0), 0x4a2f1b); for (const y of [-.03, -.085]) q.add(new THREE.CylinderGeometry(.003, .003, .021, 10).rotateX(Math.PI / 2).translate(0, y, 0), 0xb0a070); this.knife = gear(q); this.knife.material.emissive.set(0x707880); this.knife.material.metalness = .55; this.scene.add(this.knife); }
  }
  get on() { return this.n < 9; }
  get inside() { return !!this.P && (this.gone || inD(this.P.pos.x, this.P.pos.z, .6) || this.tun != null); }
  get quiet() { return this.gone; }
  // やり直す場所
  get start() { const c = this.cp; return c < 2 ? null : c === 3 ? V(.6, 0, C.z + 4.8) : c === 6 ? V(SITE.big.x + (SITE.big.x - D.x) * .6, 0, SITE.big.z + (SITE.big.z - D.z) * .6) : V(D.x + SITE.ux * 12.6, 0, D.z + SITE.uz * 12.6); }
  get yaw() { const s = this.start, o = this.cp === 3 ? { x: 12, z: -114 } : this.cp === 6 ? SITE.big : D; return Math.atan2(s.x - o.x, s.z - o.z); }
  // 死んだときと、始めるとき
  reset() {
    const c = this.n = this.cp, W = this.things; for (const h of this.heads) { h.isOpen = false; if (h.cast) { h.pose = null; h.home.copy(h.far); h.base.copy(h.b0); h.q0.copy(h.r0); h.reset(); } }
    this.big.pose = { blink: 1, jaw: 1.2, look: false }; this.plug.pose = { blink: 1, jaw: 0, look: false }; for (const k of this.cord) k.s = c >= 4 ? 1 : 0; for (const b of this.bar) b.off = c >= 4; this.pb.off = c >= 6; this.open = c >= 3 ? 1 : 0; this.up = false; this.tun = null; this.run = 0; this.slash = 0; this.shake = 0; this.seenT = this.act = 0; this.eye = 0; this.next = 9; this.look = null; this.lean.set(0, 0, 0); this.dark = 0; this.snore = 0; this.t = 0; this.gone = false; this.flash = 0; if (this.ghost) this.shadow(this.ghost, 1); this.ghost = null; this.mouth.day = false; this.retch = c === 6 ? 2.4 : 0;
    for (const o of W.l) if (o.kind === 'lighter') { o.g.removeFromParent(); o.st = 'none'; } W.lit = false; W.lighter = null; const l = this.light = W.l.find((o) => o.kind === 'lighter'), pick = (a) => a[Math.random() * a.length | 0];
    // 鍵は、毎回ちがう切り株の上。ライターは、大木のまわりの切り株のどれか
    const k = this.spot = pick(STUMPS.filter((o) => !o.d && Math.hypot(o.x - SITE.start.x, o.z - SITE.start.z) > 15)), p = this.pot = pick(STUMPS.filter((o) => o.d)); this.keyAt = V(k.x + .05, k.y + .016, k.z); for (const o of W.l) if (o !== l && o.st === 'lie' && [k, ...STUMPS.filter((s) => s.d)].some((s) => Math.hypot(o.p.x - s.x, o.p.z - s.z) < 1.2)) { o.g.removeFromParent(); o.st = 'none'; }
    if (c >= 5) W.take(l); else W.put(l, p.x, p.y + .005, p.z); this.show(0, 0);
  }
  // 口の中であぶると、吐き出される。そこから、顔たちに追われる
  spit() { if (this.cp < 5) { this.reset(); return; } this.cp = 6; this.reset(); }
  step(k) { if (this.n >= k) return; this.n = k; if (SAVE.includes(k)) this.cp = Math.max(this.cp, k); }
  sway(v) { for (const h of this.heads) { h.wv.x += (Math.random() - .5) * v; h.wv.z += (Math.random() < .5 ? 1 : -1) * v * (.6 + Math.random() * .6); } }
  // いま、視線の先にあるもの
  aim(R) {
    const o = R.origin, on = (p, reach, r) => { const v = p.clone().sub(o), d = v.length(); return d < reach && v.dot(R.direction) > 0 && R.distanceSqToPoint(p) < r * r; };
    if (this.n < 1 && on(this.keyAt, 2.9, .34)) return 'key'; if (this.n < 2 && !this.up && (on(this.lockAt, 2.9, .5) || on(V(C.x, this.top + 1.1, C.z + HALF), 2.7, .75))) return 'door'; if (this.n === 2 && this.up && on(V(C.x, this.top + .78, C.z - 1.4), 3, .5)) return 'knife';
    if (this.n < 4 && Math.hypot(o.x - N.x, o.z - N.z) < 3 && on(V(N.x, height(N.x, N.z) + 1.3, N.z), 3.2, 1.4)) return 'root'; if (this.n >= 4 && this.n < 6 && on(this.big.pos, 5, 2)) return 'big'; return null;
  }
  touch(R, P, game) { this.P = P; const a = this.aim(R); if (!a) return false; this.acted = true; this.tap = a; this.tapped = .25;
    if (a === 'key') { this.step(1); snd.take(); } else if (a === 'knife') { this.step(3); snd.take(); } else if (a === 'door') { if (this.n < 1) { this.shake = .6; snd.thud(0, .3, true); snd.creak(0, .2); } else { this.step(2); this.drop = 0; snd.take(); snd.thud(0, .3, true); } } return true; }
  walk(dt, P, dx, dz, run) {
    this.P = P; this.want = Math.hypot(dx, dz); const p = P.pos, u = p.x - C.x, v = p.z - C.z, R = HALF + .34, door = this.open > .6 && v > 0 && Math.abs(u) < GAP; let gy = height(p.x, p.z) + 1.6;
    // 家の壁。入れるのは戸口だけ
    if (this.up) { if (door && v > IN - .05) { p.x = C.x + cl(u, -GAP + .12, GAP - .12); if (v > HALF + .2) this.up = false; } else { p.x = C.x + cl(u, -IN, IN); p.z = C.z + cl(v, -IN + .62, IN); } gy = this.top + 1.6; }
    else if (Math.abs(u) < R && Math.abs(v) < R) { if (door) { p.x = C.x + cl(u, -GAP + .12, GAP - .12); if (v < HALF + .1) this.up = true; } else if (R - Math.abs(u) < R - Math.abs(v)) p.x = C.x + Math.sign(u) * R; else p.z = C.z + Math.sign(v) * R; }
    if (!this.up && v > 0 && v < HALF + 1 && Math.abs(u) < .8) gy += FLOOR * ease((HALF + 1 - v) / .8);
    // 空洞の中は、かがんで進む
    { const a = p.x - L.x, b = p.z - L.z, t = a * L.ux + b * L.uz, s = a * L.uz - b * L.ux; this.tun = this.n >= 6 && t > -.6 && t < L.l + .6 && Math.abs(s) < 1.6 ? t : null; if (this.tun !== null) { const m = cl(s, -.62, .62); p.x = L.x + L.ux * t + L.uz * m; p.z = L.z + L.uz * t - L.ux * m; gy -= .42 * ease(Math.min(t + .6, L.l + .6 - t) / 1.2); } }
    p.y = damp(p.y, gy, 10, dt); return true;
  }
  get slow() { return this.tun != null ? .7 : 1; }
  get busy() { return false; }
  get safe() { return this.gone || this.up || this.tun != null; }
  // その顔から、自分が見えているか。顔は首を回さないので、うしろや幹のかげは見えない
  sees(h, P, far = 13) { const x = P.pos.x - h.pos.x, z = P.pos.z - h.pos.z, d = Math.hypot(x, z); if (d > far || h.guard || h.away || h.pose || h.state !== 'still') return false; if (d > 1.5 && (x * Math.sin(h.yaw0) + z * Math.cos(h.yaw0)) / d < .15) return false; for (let t = 1.2; t < d - .6; t += .35) if (solidAt(h.pos.x + x / d * t, h.pos.z + z / d * t, 1.5)) return false; return true; }
  // ときどき、どれか1つの顔が目を開ける。見られているあいだに動くと、その顔が来る
  watch(dt, P, game) {
    const C2 = game.calm, free = !game.taken && !this.safe && this.n < 6; for (const h of this.heads) if (h.isOpen && (h.openT -= dt) < 0) h.isOpen = false;
    if (free && (this.next -= dt) < 0) { const l = this.heads.filter((h) => !h.isOpen && this.sees(h, P, 12)); if (l.length) { const h = l[Math.random() * l.length | 0]; h.isOpen = true; h.openT = 3.4 + Math.random() * 2.2; this.next = (C2 ? 19 : 15) + Math.random() * 14; } else this.next = 1.5 + Math.random() * 3; }
    const h = free ? this.heads.filter((q) => q.w.blink < .5 && this.sees(q, P)).sort((a, b) => a.dist - b.dist)[0] : null; this.seen = h || null; this.seenT = h ? this.seenT + dt : 0; const moved = this.want > .25 || this.acted || this.holding; if (!h) this.act = 0; else if (this.seenT > (C2 ? 1.1 : .8) && moved) { this.act += this.acted ? 1 : dt; if (this.act > (C2 ? .5 : .3)) { this.act = 0; game.provoke(h); } }
    this.acted = false; this.eye = damp(this.eye, h || game.taken && game.taken.state === 'glare' ? 1 : 0, h ? 6 : 2.5, dt);
  }
  update(dt, t, P, game, press) {
    this.P = P; this.t += dt; const W = this.things, idle = !game.taken; let hold = null; this.tapped = Math.max(0, (this.tapped || 0) - dt); if (press) { this.cam.updateMatrixWorld(); this.ray.setFromCamera(press, this.cam); hold = this.aim(this.ray.ray); } hold ||= this.tapped > 0 ? this.tap : null; if (!idle) hold = null; this.holding = !!press && hold === 'root';
    if (W.lighter && this.n === 4) this.step(5);
    { const m = this.light.g.children[0].material; m.emissive.setHex(0xb3161a); m.emissiveIntensity = W.lighter ? .12 : .2; }
    if (this.gone) { this.meadow(dt, t, P, game); this.show(dt, t); return; }
    if (this.on) this.watch(dt, P, game); else this.eye = 0;
    if (this.n >= 2 && this.open < 1) { const w = this.open; this.open = Math.min(1, this.open + dt / 1.5); if (!w) snd.creak(0, .35); } this.shake = Math.max(0, this.shake - dt); this.drop = Math.min(1, (this.drop ?? 1) + dt / .5);
    // 根を切る。切るには、ナイフがいる
    if (this.slash > 0) { const w = this.slash; this.slash -= dt; if (w > .24 && this.slash <= .24) { const k = this.cord.find((c) => !c.s); if (k) { k.s = .001; snd.rip(.35); snd.thud((Math.random() - .5) * .4, .25, false); this.shake = .3; } if (!this.cord.some((c) => !c.s)) { for (const b of this.bar) b.off = true; this.step(4); } } } else if (hold === 'root' && this.n < 4) { if (this.n === 3) this.slash = .5; else if (this.shake <= 0) { this.shake = .6; snd.creak(0, .25); } }
    for (const k of this.cord) if (k.s && k.s < 1) k.s = Math.min(1, k.s + dt / .7);
    this.root(dt, t, P, game, hold); this.show(dt, t); this.flash = this.n === 6 && this.tun != null ? 1.9 * ease((this.tun - L.l + 2.6) / 2.6) : damp(this.flash, 0, 3, dt); if (this.tun != null && this.tun > L.l + .1) this.leave(P, game); // 出口の光が、だんだん目の前をおおう
  }
  // 大きな顔の口、そして追いかけっこ
  root(dt, t, P, game, hold) {
    const b = this.big, bd = Math.hypot(b.home.x - P.pos.x, b.home.z - P.pos.z), lit = this.things.lit && bd < 6; this.retch = Math.max(0, this.retch - dt);
    if (b.state === 'still') { b.pose = this.n >= 6 ? { blink: this.retch ? .5 + .4 * Math.sin(t * 27) : 0, look: true, wide: .8, jaw: this.retch ? 1.3 * (.8 + .2 * Math.sin(t * 23)) : .4 } : { blink: lit ? .75 + .2 * Math.sin(t * 19) : 1, look: false, jaw: lit ? 1.05 + .12 * Math.sin(t * 21) : 1.2 + .07 * Math.sin(t * .9) }; /* 口を開けたまま眠っている。火が近いと、ふるえる */
      if (this.n >= 4 && this.n < 6 && !game.taken && (hold === 'big' && bd < 4.6 || bd < 3.0 && this.want > .2 && this.facing(b, P))) { game.taken = b; b.set('reach'); game.grab(b); } }
    if ((this.snore -= dt) < 0) { this.snore = 5.6; if (b.state === 'still' && this.n < 6 && bd < 16) snd.snore(game.pan(b.pos.x, b.pos.z), .4 / (1 + bd * .12)); }
    if (this.n === 6) { this.run += dt; const go = this.run - 2.6, C2 = game.calm; if (go > 0 && !this.pb.off) this.pb.off = true; if (this.run < 2.2 || game.taken && game.taken !== this.big) { if (!game.taken) for (const h of this.runner) { h.pose = { blink: 1 - ease(this.run / .8), look: true, wide: .8, jaw: 0 }; h.yw ??= h.yaw0; } return; }
      this.runner.forEach((h, i) => { // 枝から枝へ、首をのばして追ってくる
        if (h.state !== 'still') return; const wait = i * .35; if (go < wait) return; const a = i * 2.4 + t * .15, R = this.runner.length, tx = P.pos.x + Math.sin(a) * 1.1, tz = P.pos.z + Math.cos(a) * 1.1, x = tx - h.pos.x, z = tz - h.pos.z, d = Math.hypot(x, z) || 1, front = P.speed > 1.2 && d < 9 && -(x * P.fwd.x + z * P.fwd.z) / d / Math.hypot(P.fwd.x, P.fwd.z) > .3, sp = Math.min(C2 ? 4.3 : 4.6, (C2 ? 1.5 : 1.8) + d * .10 + go * (C2 ? .12 : .15)) * ease((go - wait) / 1.6) * (h.lag = damp(h.lag ?? 1, front ? .12 : 1, 3, dt)); /* 行く手の顔は、通りすぎるまで待っている。走れば、ふりきれる速さ */ let px = h.pos.x + x / d * sp * dt, pz = h.pos.z + z / d * sp * dt;
        { const u = px - D.x, v = pz - D.z, q = Math.hypot(u, v) || 1, m = D.t + 1.7; if (q < m) { px = D.x + u / q * m - v / q * sp * dt * Math.sign(u * (tz - D.z) - v * (tx - D.x) || 1) * 1; pz = D.z + v / q * m + u / q * sp * dt * Math.sign(u * (tz - D.z) - v * (tx - D.x) || 1); } } // 大木はまわりこむ
        { const u = px - D.x, v = pz - D.z, q = Math.hypot(u, v); if (q > D.r - .6) { px = D.x + u / q * (D.r - .6); pz = D.z + v / q * (D.r - .6); } } // 根の囲いからは出ない
        for (let j = 0; j < R; j++) { const o = this.runner[j]; if (o === h) continue; const u = px - o.pos.x, v = pz - o.pos.z, q = Math.hypot(u, v); if (q < 2.5 && q > .01) { px += u / q * (2.5 - q) * .5 * dt * 6; pz += v / q * (2.5 - q) * .5 * dt * 6; } }
        h.home.set(px, height(px, pz) + 2.5 + i % 3 * .55 + .2 * Math.sin(t * 3.1 + i), pz); h.pos.x = px; h.pos.z = pz; h.base.x = damp(h.base.x, px + x / d * 1.5, 1.6, dt); h.base.z = damp(h.base.z, pz + z / d * 1.5, 1.6, dt); h.base.y = damp(h.base.y, h.b0.y + 3, 1, dt); h.yaw0 = Math.atan2(P.pos.x - px, P.pos.z - pz); h.q0.setFromEuler(new THREE.Euler(-.12, h.yaw0, Math.PI + .12 * Math.sin(t * 2.3 + i * 2), 'YXZ')); h.q.slerp(h.q0, 1 - Math.exp(-6 * dt)); h.pose = { blink: 0, look: true, wide: 1, jaw: .35 + .7 * cl((7 - d) / 5) + .08 * Math.sin(t * 9 + i) }; h.dirty = 2;
        h.bite = Math.hypot(P.pos.x - px, P.pos.z - pz) < 1.6 ? (h.bite || 0) + dt * (P.speed > 3.6 ? .4 : 1) : 0; if (!game.taken && !this.safe && h.bite > (C2 ? .75 : .65)) { // 下を走りぬけるあいだは、かみつけない
          h.bite = 0; game.taken = h; if (C2) h.set('reach'); else { game.grab(h); h.set('pop'); h.s0 = h.pos.clone(); } game.grab(h); } }); }
  }
  // 口の正面から、顔に向かって進んでいるか
  facing(b, P) { const x = P.pos.x - b.home.x, z = P.pos.z - b.home.z, d = Math.hypot(x, z) || 1, f = Math.hypot(P.fwd.x, P.fwd.z) || 1; return (x * Math.sin(b.yaw0) + z * Math.cos(b.yaw0)) / d > .7 && -(x * P.fwd.x + z * P.fwd.z) / d / f > .75; }
  // 倒木をぬけると、まったく別の場所。向きも足どりもそのままなので、つながって見える。ふり返っても、倒木も森もない
  leave(P, game) {
    this.gone = true; this.g = 0; this.back = 0; this.met = 0; this.eye = 0; this.cp = 0; this.tun = null; this.hy = P.yaw; P.pos.set(FAR.x, height(FAR.x, FAR.z) + 1.3, FAR.z); this.land.snap = true; this.land.tick = 0; this.things.lit = false; game.taken = null;
    for (const h of this.heads) { h.isOpen = false; if (h.cast) { h.pose = { blink: 1, jaw: 0, look: false }; h.home.copy(h.far); h.base.copy(h.b0); h.q0.copy(h.r0); h.reset(); } }
  }
  shadow(h, v) { for (const m of [h.skin, h.neck.material, h.vine.material]) m.color.setScalar(v); }
  // 霧の草地。ふり返って、何もないことに気づいたころ、霧の中に顔の影がひとつ。目が合うと、にやりと笑う
  meadow(dt, t, P, game) {
    this.g += dt; this.flash = damp(this.flash, 0, 1.3, dt); const C2 = game.calm, turn = Math.abs(Math.atan2(Math.sin(P.yaw - this.hy), Math.cos(P.yaw - this.hy))); if (this.g > 1 && turn > 1.9) this.back += dt; let h = this.ghost;
    if (!h && (this.back > 1.1 || this.g > 14)) { // 視界のすぐ外に、もういる
      h = this.ghost = this.runner[0]; const s = Math.sin(P.yaw - this.hy) > 0 ? 1 : -1, half = Math.atan(Math.tan(this.cam.fov * Math.PI / 360) * this.cam.aspect), a = P.yaw + s * (this.back ? half + .16 : .25), d = 9.5, x = P.pos.x - Math.sin(a) * d, z = P.pos.z - Math.cos(a) * d, y = height(x, z); h.home.set(x, y + 2.62, z); h.base.set(x + Math.sin(a) * -1.2, y - .6, z - Math.cos(a) * 1.2); h.yaw0 = Math.atan2(P.pos.x - x, P.pos.z - z); h.reset(); h.q0.setFromEuler(new THREE.Euler(.04, h.yaw0, .12, 'YXZ') /* ここだけは逆さにしない。逆さだと、笑った口がへの字に見える */); h.q.copy(h.q0); if (!this.back) h.pos.y = y - 2; this.g = Math.min(this.g, 14); }
    if (!h) return; const x = h.pos.x - P.pos.x, z = h.pos.z - P.pos.z, d = Math.hypot(x, z) || 1, see = (x * P.fwd.x + z * P.fwd.z) / d / (Math.hypot(P.fwd.x, P.fwd.z) || 1) > .86; if (see || this.met > .45) this.met += dt; else this.met = 0;
    const k = this.met - (C2 ? .9 : .7); h.pose = { blink: this.met > .35 ? 0 : 1, look: true, wide: .5, jaw: k > 0 ? .20 : 0, smile: k > 0 ? 2.1 : 0 }; this.shadow(h, .04 + (this.low ? .5 : .8) * ease((k - .1) / 1.1)); // はじめは影だけ。笑うと、うっすら見えてくる
    h.roll = -1e9; this.grin = k > 0;
    if (k > (C2 ? 2.3 : 1.7)) game.escape(); // 笑いきったところで、ぷつりと暗くなる
  }
  // 形を、いまの状態に合わせる
  show(dt, t) {
    const W = this.things, cam = this.cam, asp = Math.min(.21, .17 * cam.aspect + .02), bob = this.P ? Math.sin(this.P.bob * 3.7) * .004 : 0, sk = this.shake > 0 ? Math.sin(t * 47) * this.shake : 0, K = this.key, F = this.knife, put = (o, hand, f) => { const p = hand ? cam : this.scene; if (o.parent !== p) p.add(o); f(o); };
    this.door.rotation.y = 1.8 * ease(this.open) + .018 * (this.n < 2 ? sk : 0); { const d = this.n >= 2 ? ease(this.drop) : 0; this.lock.position.set(.43 + .1 * d, 1.0 - (1.0 + FLOOR - .05) * d * d, HALF + .05 + .3 * d); this.lock.rotation.set(-1.4 * d, 0, (this.n < 2 ? .25 * sk : 0) + 1.2 * d); this.lock.visible = this.cp < 3; }
    K.visible = this.n < 2; K.material.emissiveIntensity = this.n ? .12 : .25; if (this.n < 1) put(K, false, (o) => { o.scale.setScalar(1.7); o.position.copy(this.keyAt); o.rotation.set(-Math.PI / 2, 0, this.spot.x * 7); }); else put(K, true, (o) => { o.visible = o.visible && !W.held; o.scale.setScalar(1.05); o.position.set(asp, -.19 - bob, -.44); o.rotation.set(.15, -.5, .12); });
    F.visible = this.n < 4 || !W.held; F.material.emissiveIntensity = this.n < 3 ? .14 : .08; if (this.n < 3) put(F, false, (o) => { o.scale.setScalar(1.45); o.position.set(C.x + .06, this.top + .735, C.z - 1.32); o.rotation.set(-Math.PI / 2, 0, 1.1); }); else put(F, true, (o) => { const s = this.slash > 0 ? 1 - this.slash / .5 : 0, e = Math.sin(s * 3.1416); o.visible = !W.held && this.n < 6; o.scale.setScalar(1); o.position.set(asp - .24 * e * s, -.17 - bob + .10 * e * (1 - s), -.42 - .10 * e); o.rotation.set(-.35 - .7 * e, -.45, -.18 + 1.5 * e * (s > .4 ? 1 : -.4)); });
    this.cord.forEach((c, i) => { const e = ease(c.s); c.g.visible = c.s < 1; c.g.rotation.set(c.d * 1.35 * e * SITE.ux, 0, c.d * 1.35 * e * SITE.uz); c.g.position.y = height(c.g.position.x, c.g.position.z) - .5 * e; c.g.rotation.y = .03 * (this.n < 4 ? sk : 0) * (i % 2 ? 1 : -1); });
    const l = this.mouth.fl, p = this.P?.pos; if (!p || this.mouth.g.visible) return; if (this.n < 4 && Math.hypot(p.x - C.x, p.z - C.z) < 9) { l.color.set(0xd8e0e4); l.position.set(C.x + .5, this.top + 1.9, C.z - .7); l.intensity = 2.6; } else if (this.n >= 6) { l.color.set(0xffe6c0); l.position.set(L.x + L.ux * (L.l - .6), height(L.x + L.ux * L.l, L.z + L.uz * L.l) + 1.2, L.z + L.uz * (L.l - .6)); l.intensity = 9; } else l.intensity = 0; // 家の窓からの明かり。追われるときは、空洞のむこうの光
    this.dark = damp(this.dark, 0, 4, dt);
  }
}
