import * as THREE from 'three';
import { A, Build, tri } from './assets.js';
import { Sleeper } from './hang.js';
import { SITE, STUMPS, Tree, block, height, rng } from './land.js';
import { snd } from './sound.js';
// 森の道のり。10の行動がつながっていて、1つ終えるたびに、森の顔が2つずつ目を開け、二度と閉じない。
// 1 ライター → 2 入口の顔をそっと押す → 3 根を引く → 4 はしご → 5 ランプ → 6 板を閉める → 7 口に顔を入れて取る → 8 空洞をくぐる → 9 まぶたを上げる → 10 食われて、中で火をつける
const V = (x, y, z) => new THREE.Vector3(x, y, z), cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = (t) => { t = cl(t); return t * t * (3 - 2 * t); }, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const { c: C, d: D, gate: G, log: L } = SITE, FLOOR = 2.9, HALF = 1.9, IN = 1.42, DOOR = HALF + .22; // 家の床の高さ、壁までの長さ、歩ける範囲、はしごの位置
const TAKE = [0, 3, 6, 8]; // やり直す場所ごとの、終わっている行動の数
export class Trail {
  constructor(scene, cam, land, heads, things, mouth, low) {
    Object.assign(this, { scene, cam, land, heads, things, mouth, low }); this.y0 = height(C.x, C.z); this.top = this.y0 + FLOOR; this.cp = 0; this.n = 0; this.woken = []; this.lean = V(0, 0, 0); this.dark = 0; this.ray = new THREE.Raycaster();
    this.spot = STUMPS.reduce((a, b) => (Math.hypot(a.x + 13, a.z + 107) < Math.hypot(b.x + 13, b.z + 107) ? a : b));
    const cast = (x, z, yaw, tall, k) => { const h = new Sleeper(scene, heads.length, x, z, yaw, tall, k); h.pose = {}; h.cast = true; h.far = h.home.clone(); heads.push(h); return h; };
    this.gate = cast(G.x, G.z, 0, 1.75); this.watch = [[-6.2, .6], [6.2, -.8], [3.3, 5.4]].map(([x, z]) => { const h = cast(C.x + x, C.z + z, Math.atan2(-x, -z), 4.5); h.pose = null; return h; });
    this.maw = cast(C.x + 6.4, C.z + 4.6, Math.atan2(-6.4, -1.5), 1.5); this.maw.slim *= .6; this.big = cast(D.x + 2.6, D.z - .6, Math.atan2(-L.ux, -L.uz), 2.15, 1.6);
    this.gb = block(G.x, G.z, 1.1); this.bb = block(this.big.home.x, this.big.home.z, 2.3); this.mb = block(this.maw.home.x, this.maw.home.z, 1.0); block(C.x, C.z - HALF - 1, 1.0); for (const s of [-1, 1]) for (const t of [-1, 1]) block(C.x + s * HALF, C.z + t * HALF, .14);
    things.endless = true; this.build(); { const l = [{ x: this.maw.home.x - 1.2, z: this.maw.home.z + 1.4 }, { x: this.rootAt.x, z: this.rootAt.z }, { x: this.big.home.x - 2, z: this.big.home.z + .4 }]; for (let q = -2; q < L.l + 2.5; q += .8) l.push({ x: L.x + L.ux * q, z: L.z + L.uz * q }); land.bald(l, .75); } this.reset();
  }
  build() {
    const r = rng(515), T = new Tree(), land = this.land, P = (x, h, z) => V(x, height(x, z) + h, z);
    // 囲い: 地面から生えて、からみあう太い根
    const ring = (o, holes) => { const n = Math.round(o.r * 6.283 / .62); for (let i = 0; i < n; i++) { const a = (i + r() * .6) / n * 6.283, x = o.x + Math.sin(a) * o.r, z = o.z + Math.cos(a) * o.r; if (holes.some(([u, v, w]) => Math.hypot(x - u, z - v) < w)) continue; block(x, z, .62);
      for (let k = 0; k < 2; k++) { const R = o.r + (k ? .55 : -.05) + (r() - .5) * .5, h = 2.3 + r() * 2.1, l = (r() - .5) * .5, q = (da, h2, dr = 0) => P(o.x + Math.sin(a + da) * (R + dr), h2, o.z + Math.cos(a + da) * (R + dr)); T.limb([q(0, -.4), q(l * .1, h * .3, (r() - .5) * .3), q(l * .35, h * .65, (r() - .5) * .5), q(l * .5, h, (r() - .5) * .8), q(l * .5 + (l < 0 ? -1 : 1) * (.05 + .05 * r()), h + .15, -.5 * r()), q(l * .5 + (l < 0 ? -1 : 1) * (.10 + .09 * r()), h - .35 - r() * .6, -.7 * r())], .13 + r() * .14, .045, 14, 7, .8); } // 先は、たれて曲がる
      if (i % 2) { const R = o.r + (r() - .5) * .5, h = .3 + r() * 1.8, w = .16 + r() * .14, q = (da, e) => P(o.x + Math.sin(a + da) * (R + (r() - .5) * .3), h + e, o.z + Math.cos(a + da) * (R + (r() - .5) * .3)); if (holes.some(([u, v, s]) => Math.hypot(x - u, z - v) < s + 1.6)) continue; T.limb([q(-w, -.5), q(-w * .4, .3), q(w * .4, .45 * r()), q(w, -.4)], .11 + r() * .08, .05, 8, 6); } } };
    const e = [L.x + L.ux * L.l, L.z + L.uz * L.l]; ring(C, [[G.x, G.z, 1.35], [L.x, L.z, 2.3]]); ring(D, [[...e, 2.3]]);
    // 入口の上に、両側からかぶさる枝。顔はここから下がる
    { const g = height(G.x, G.z); for (const s of [-1, 1]) T.limb([V(s * 2.2, g - .5, G.z), V(s * 2.5, g + 3, G.z + .2), V(s * 1.7, g + 6.2, G.z), V(-s * .5, g + 7.6, G.z + s * .15)], .42, .13, 16, 10, .8); }
    // 家を支える大木と、顔の下がる枝
    const tx = C.x, tz = C.z - HALF - 1, ty = height(tx, tz); T.limb([V(tx, ty - .4, tz), V(tx + .15, ty + 5, tz + .1), V(tx - .15, ty + 12, tz), V(tx, ty + 26, tz)], .98, .3, 26, 18, .7);
    const arm = (h, x, z, y) => { const b = h.base, m = V((x + b.x) / 2, Math.max(y, b.y) + .5, (z + b.z) / 2), o = b.clone().add(b.clone().sub(V(x, b.y, z)).setLength(1.3)).add(V(0, .35, 0)); const cv = T.limb([V(x, y, z), m, b, o], .3, .05, 16, 9); for (let i = 0; i < 9; i++) T.leaf(cv.getPointAt(.4 + .6 * r()), 1 + r() * .7, r); };
    for (const h of [...this.watch, this.maw]) arm(h, tx, tz, ty + 7.2);
    { const b = this.big.base, x = D.x + 5.4, z = D.z - 2.6, y = height(x, z); T.limb([V(x, y - .4, z), V(x + .2, y + 4, z), V(x, y + 10, z), V(x, y + 24, z)], .9, .3, 20, 14, .8); block(x, z, 1); T.limb([V(x, y + 5.6, z), V((x + b.x) / 2, b.y + .7, (z + b.z) / 2), V(b.x, b.y, b.z), V(b.x - 1.6, b.y + .4, b.z + .3)], .5, .1, 14, 10); }
    T.done().forEach((g, i) => { if (!g.index.count) return; const m = new THREE.Mesh(g, i ? land.al : land.ob); m.frustumCulled = false; this.scene.add(m); });
    // 倒木の空洞。横からは入れない
    for (let q = .4; q < L.l; q += 1) for (const k of [-2.2, 2.2]) block(L.x + L.ux * q + L.uz * k, L.z + L.uz * q - L.ux * k, .9);
    { const g = new THREE.CylinderGeometry(1, 1, L.l, this.low ? 22 : 40, 26, true).rotateX(Math.PI / 2), p = g.attributes.position, uv = g.attributes.uv, a = Math.atan2(L.ux, L.uz), mk = (R, side, inner) => { const q = g.clone(), u = q.attributes.position; for (let i = 0; i < u.count; i++) { const w = Math.atan2(p.getY(i), p.getX(i)), z = p.getZ(i), E = Math.abs(z) / (L.l / 2), k = R * (1 + .05 * Math.sin(w * 5 + z * .6) + .04 * Math.sin(w * 11 - z * 1.7)) * (inner ? 1 - .06 * Math.sin(z * 1.3) : 1); u.setXYZ(i, Math.cos(w) * k, Math.sin(w) * k, z * (1 + (E > .99 ? .06 * Math.sin(w * 7) + .04 * Math.sin(w * 17) : 0))); q.attributes.uv.setXY(i, uv.getX(i) * 5, z / 2.6); } q.computeVertexNormals(); const m = new THREE.Mesh(q, side); m.position.set(L.x + L.ux * L.l / 2, height(L.x + L.ux * L.l / 2, L.z + L.uz * L.l / 2) + 1.0, L.z + L.uz * L.l / 2); m.rotation.y = a; this.scene.add(m); return m; };
      mk(1.62, land.ob); this.hole = mk(1.42, tri(A.oak, A.oak_n, .7, { vc: false, side: THREE.BackSide, bump: 1, dirt: .8 }), true); this.hole.material.color.set(0x5a4632);
      const b = new Build(); for (const s of [-1, 1]) for (let i = 0; i < 34; i++) { const w = i / 34 * 6.283, k = 1.4 + .24 * r(), l = .08 + r() * .3; b.add(new THREE.ConeGeometry(.07 + r() * .05, l * 2, 5).rotateX(s * Math.PI / 2), 0x4a3a28, new THREE.Matrix4().makeTranslation(Math.cos(w) * k, Math.sin(w) * k, s * (L.l / 2 + l * .5))); } const m = new THREE.Mesh(b.done(), tri(A.oak, A.oak_n, 1.2, { bump: .8 })); m.position.copy(this.hole.position); m.rotation.y = a; this.scene.add(m); }
    // 木の家
    const W = tri(A.oak, A.oak_n, .8, { bump: .7, dirt: .75, rough: .95 }), b = new Build(), col = () => new THREE.Color(0x7d6d58).multiplyScalar(.55 + r() * .5), H = 2.35, h = this.house = new THREE.Group(); h.position.set(C.x, this.top, C.z); this.scene.add(h);
    for (let i = 0; i < 11; i++) b.box(.335, .05, 3.96 + r() * .2, -1.75 + i * .35, -.03, (r() - .5) * .08, col(), 0, (r() - .5) * .012); for (const z of [-1.5, 0, 1.5]) b.box(4.1, .16, .14, 0, -.14, z, col());
    for (const s of [-1, 1]) for (const t of [-1, 1]) { b.box(.17, H + FLOOR + .5, .17, s * HALF, (H - FLOOR - .5) / 2, t * HALF, col(), 0, r()); b.box(.1, 1.7, .1, s * HALF, -.75, t * (HALF - .55), col(), t * .8); }
    const wall = (side, hole) => { const q = Math.round(H / .262); for (let j = 0; j < q; j++) { const y = .13 + j * .262, cut = hole && y > hole[1] && y < hole[2], seg = cut ? [[-HALF, -hole[0]], [hole[0], HALF]] : [[-HALF, HALF]]; for (const [u, v] of seg) { const l = v - u, m = (u + v) / 2, z = (r() - .5) * .025, a = (r() - .5) * .014, y2 = y + (r() - .5) * .02; if (side[1]) b.box(l, .25, .035, m, y2, side[1] * HALF + z, col(), 0, 0, a); else b.box(.035, .25, l, side[0] * HALF + z, y2, m, col(), a); } } };
    wall([0, -1]); wall([-1, 0], [.52, .95, 1.85]); wall([1, 0], [.52, .95, 1.85]); wall([0, 1], [.5, -1, 1.96]);
    for (let i = 0; i < 12; i++) b.box(.40, .04, 4.7 + r() * .3, -2.2 + i * .4, H + .2 + (i % 2) * .03 + .22 * (1 - Math.abs(-2.2 + i * .4) / 2.2), (r() - .5) * .15, col(), 0, (r() - .5) * .03, -Math.sign(i - 5.5) * .1); b.box(.6, .5, .45, 0, .25, -1.5, col());
    h.add(new THREE.Mesh(b.done(), W));
    this.board = [[-1, 0], [1, 0], [0, 1]].map(([sx, sz]) => { const q = new Build(), w = sz ? 1.12 : 1.16, y = sz ? 1.0 : 1.4, t = sz ? 1.98 : 1.02; for (let i = 0; i < 4; i++) q.box(w / 4 - .012, t + (r() - .5) * .05, .035, (i - 1.5) * w / 4, y, 0, col()); for (const e of [-.32, .32]) q.box(w, .09, .03, 0, y + e * t, .03, col()); const m = new THREE.Mesh(q.done(), W), g = new THREE.Group(); g.add(m); g.rotation.y = sz ? Math.PI : sx * -Math.PI / 2; g.position.set(sx * (HALF - .07), 0, sz * (HALF - .07)); h.add(g); return { m, g, s: 0, w, at: V(C.x + sx * HALF, this.top + (sz ? 1.2 : 1.4), C.z + sz * HALF), door: !!sz }; });
    { const q = new Build(), m = new Build(); q.add(new THREE.CylinderGeometry(.07, .085, .05, 20).translate(0, .53, 0), 0x35312c); q.add(new THREE.CylinderGeometry(.05, .06, .03, 20).translate(0, .76, 0), 0x35312c); q.tube([[-.075, .54, 0], [-.09, .66, 0], [-.05, .84, 0], [.05, .84, 0], [.09, .66, 0], [.075, .54, 0]], .005, 0x35312c, 20, 6); m.add(new THREE.CylinderGeometry(.045, .06, .2, 20, 1, true).translate(0, .65, 0), 0xffffff); const g = new THREE.Group(); g.add(new THREE.Mesh(q.done(), tri(A.plaster, A.plaster_n, 3, { rough: .5, metal: .5 }))); this.glass = new THREE.Mesh(m.done(), new THREE.MeshStandardMaterial({ color: 0x9aa09a, transparent: true, opacity: .35, roughness: .15, emissive: 0xff8a30, emissiveIntensity: 0, side: THREE.DoubleSide })); g.add(this.glass); g.position.set(0, 0, -1.5); h.add(g); this.lampAt = V(C.x, this.top + .68, C.z - 1.5); }
    // 縄ばしごと、引く根
    { const q = new Build(), l = FLOOR + .1; for (const s of [-1, 1]) q.tube([[s * .2, 0, 0], [s * .21, -l / 2, .02], [s * .2, -l, 0]], .013, 0x8a7a5a, 10, 6); for (let i = 0; i < 10; i++) q.add(new THREE.CylinderGeometry(.02, .02, .48, 8).rotateZ(Math.PI / 2 + (r() - .5) * .08), 0x6e5a40, new THREE.Matrix4().makeTranslation(0, -.28 - i * .295, 0)); this.ladder = new THREE.Mesh(q.done(), W); this.ladder.position.set(0, .04, HALF + .1); h.add(this.ladder); }
    { const q = new Tree(); this.rootAt = V(C.x - 3.6, 0, C.z + 5); this.rootAt.y = height(this.rootAt.x, this.rootAt.z) + 1.45; const o = V(0, 0, 0); q.limb([V(1.6, 6.6, -3), V(.5, 5.4, -1), V(.05, 3.2, .1), V(-.08, 1.4, -.05), o, V(.1, -.32, .05)], .15, .075, 26, 9); for (let i = 0; i < 6; i++) { const a = i * 1.05; q.limb([V(0, -.12, 0), V(Math.cos(a) * .1, -.35, Math.sin(a) * .1), V(Math.cos(a) * .16, -.62 - r() * .25, Math.sin(a) * .16)], .035, .006, 5, 5); } this.root = new THREE.Mesh(q.done()[0], land.ob); this.root.position.copy(this.rootAt); this.root.frustumCulled = false; this.scene.add(this.root); }
    // 次に行く所へさす、うすい光の筋
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, uniforms: { k: { value: 0 }, t: { value: 0 } }, vertexShader: 'varying vec3 n,v;varying float h;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-p.xyz;h=uv.y;gl_Position=projectionMatrix*p;}', fragmentShader: 'varying vec3 n,v;varying float h;uniform float k,t;void main(){float f=abs(dot(normalize(n.xz+1e-4),normalize(v.xz)));f=f*f*f*(.85+.15*sin(t*.7+h*5.));gl_FragColor=vec4(vec3(.62,.66,.70)*f*k*smoothstep(0.,.25,h)*smoothstep(1.,.45,h)*smoothstep(1.2,4.,length(v)),1.);}' });
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(.5, 1.0, 11, 32, 1, true).translate(0, 5.2, 0), m); this.beam.rotation.set(-.12, 0, -.1); this.beam.renderOrder = 8; this.beam.frustumCulled = false; this.scene.add(this.beam);
  }
  // やり直す場所
  get start() { return [null, V(0, 0, G.z - 2.6), V(1.2, 0, C.z + 5.6), V(L.x + L.ux * (L.l + 1), 0, L.z + L.uz * (L.l + 1))][this.cp]; }
  get yaw() { return [0, 0, Math.atan2(-5.2, 1), Math.atan2(-L.ux, -L.uz)][this.cp]; }
  // 死んだときと、始めるとき。いまの場所の入口から
  reset() {
    this.n = TAKE[this.cp]; const c = this.cp, W = this.things; this.woken.length = Math.min(this.woken.length, this.n * 2); for (const h of this.heads) h.awake = this.woken.includes(h); for (const h of this.heads) if (h.cast) { h.home.copy(h.far); h.reset(); }
    this.lad = -1; this.up = false; this.push = c ? 1 : 0; this.heat = 0; this.tw = 0; this.next = 2.4; this.pull = c ? 1 : 0; this.fall = c ? 1 : 0; this.lamp = 0; this.siege = 0; this.sealed = c > 1 ? 99 : -1; this.board.forEach((b, i) => { b.s = c > 1 && i < 2 ? 1 : 0; }); this.reach = 0; this.gulp = 0; this.wind = false; this.gloom = 0; this.lid = 0; this.rise = 0; this.last = -1; this.lean.set(0, 0, 0); this.dark = 0; this.snore = 0; this.bump = 0; this.t = 0; this.seen = false;
    for (const o of W.l) if (o.kind === 'lighter') { o.g.removeFromParent(); o.st = 'none'; } const l = this.light = W.l.find((o) => o.kind === 'lighter'); W.lit = false;
    for (const o of W.l) if (o !== l && o.st === 'lie' && Math.hypot(o.p.x - this.spot.x, o.p.z - this.spot.z) < 1.5) { o.g.removeFromParent(); o.st = 'none'; } // ライターの切り株には、ほかの物を置かない
    if (!c) W.put(l, this.spot.x, this.spot.y + .005, this.spot.z); else if (c === 2) this.stash(); else { W.lighter = null; W.take(l); }
    this.gate.pose = { blink: 1, look: false }; this.maw.pose = { blink: 1, jaw: 0, look: false }; this.big.pose = { blink: 1, jaw: 0, look: false }; this.show(0, 0);
  }
  // 口に入れられて、中で火をつけた。吐き出されて、進みぐあいはそのまま、入口へもどる
  spit() { const k = this.n; this.reset(); if (k === 7 || k === 1 || k === 2) { this.n = k; this.things.lighter = null; this.things.take(this.light); if (k === 2) this.push = 1; } }
  // ライターは、口の中にある
  stash() { const l = this.light, W = this.things; W.lighter = null; W.lit = false; this.scene.add(l.g); l.st = 'mouth'; l.g.scale.setScalar(l.s * 1.3); }
  // 行動を1つ終えた
  step(k) {
    if (this.n >= k) return; this.n = k; const P = this.P, l = this.heads.filter((h) => !h.guard && !h.away && !h.pose && !this.woken.includes(h)).sort((a, b) => a.home.distanceTo(P.pos) - b.home.distanceTo(P.pos)); for (const h of l.slice(0, k === 9 ? 99 : 2)) { this.woken.push(h); h.awake = true; } this.sway(.35);
    const c = TAKE.indexOf(k); if (c > this.cp) this.cp = c;
  }
  sway(v) { for (const h of this.heads) { h.wv.x += (Math.random() - .5) * v; h.wv.z += (Math.random() < .5 ? 1 : -1) * v * (.6 + Math.random() * .6); } }
  // いま、視線の先にあるもの
  aim(R) {
    const o = R.origin, on = (p, reach, r) => { const v = p.clone().sub(o), d = v.length(); return d < reach && (d < r || R.distanceSqToPoint(p) < r * r); };
    if (this.up) { if (this.lamp <= 0 && this.n < 5 && on(this.lampAt, 2.4, .32)) return 'lamp'; let b = null, m = 1e9; for (const q of this.board) { const d = R.distanceSqToPoint(q.at); if (q.at.distanceTo(o) < 2.6 && d < .75 && d < m && q.at.clone().sub(o).dot(R.direction) > 0) { m = d; b = q; } } return b; }
    if (this.push < 1 && on(this.gate.pos, 3 + 2 * this.push, 1.3)) return 'gate'; if (this.pull < 1 && on(this.rootAt, 2.4, .6)) return 'root'; if (this.n === 6 && on(this.maw.mouthAt(), 2.9, .85)) return 'maw'; if (this.n >= 8 && on(this.big.pos, 5.2, 2.6)) return 'big'; return null;
  }
  touch(R, P, game) { this.P = P; const a = this.aim(R); if (!a) return false; this.tap = a; this.tapped = .22; if (a === 'gate') { this.heat += .3; snd.thud(0, .2, false); } else if (a === 'lamp') this.ignite(); return true; }
  ignite() { const W = this.things; if (!W.lighter) return; if (!W.lit) { W.flick(); return; } this.lamp = 1; W.lit = false; this.light.g.removeFromParent(); this.light.st = 'none'; W.lighter = null; /* 油を使いきって、手ばなす */ this.step(5); }
  // 歩く。dx, dz は行きたい向き
  walk(dt, P, dx, dz, run) {
    this.P = P; this.want = { x: dx, z: dz }; this.running = run && Math.hypot(dx, dz) > .4; const p = P.pos, gy = height(p.x, p.z) + 1.6, lx = C.x, lz = C.z + DOOR;
    if (this.lad >= 0) { const v = -dz * (run ? 1.5 : 1.05), was = Math.floor(this.lad / .295); this.lad += v * dt; p.x = damp(p.x, lx, 9, dt); p.z = damp(p.z, lz + .22, 9, dt); p.y = height(lx, lz) + 1.6 + this.lad; if (Math.floor(this.lad / .295) !== was) snd.creak(0, .16); if (this.lad <= 0 && v < 0) { this.lad = -1; p.z = lz + .5; } else if (this.lad >= FLOOR - .02) { this.lad = -1; this.up = true; p.y = this.top + 1.6; p.z = C.z + IN; this.step(4); } return true; }
    if (this.up) { const out = this.board[2].s < .3 && Math.abs(p.x - lx) < .5 && dz > .3 && p.z > C.z + IN - .03; p.x = cl(p.x, C.x - IN, C.x + IN); p.z = cl(p.z, C.z - IN + .35, C.z + IN); p.y = damp(p.y, this.top + 1.6, 10, dt); if (out) { this.up = false; this.lad = FLOOR - .06; } return true; }
    if (this.fall >= 1 && Math.abs(p.x - lx) < .55 && p.z - lz > -.1 && p.z - lz < .65 && dz < -.3) { this.lad = .02; return true; }
    // 空洞の中は、かがんで進む
    { const u = p.x - L.x, v = p.z - L.z, t = u * L.ux + v * L.uz, s = u * L.uz - v * L.ux; this.tun = t > -.6 && t < L.l + .6 && Math.abs(s) < 1.6 ? t : null; if (this.tun !== null) { const m = cl(s, -.62, .62); p.x = L.x + L.ux * t + L.uz * m; p.z = L.z + L.uz * t - L.ux * m; const k = ease(Math.min(t + .6, L.l + .6 - t) / 1.2); p.y = damp(p.y, gy - .42 * k, 8, dt); return true; } }
    return false;
  }
  get slow() { return this.tun != null ? .55 : this.touching ? .3 : 1; }
  get safe() { return this.up || this.lad >= 0 || this.tun != null || this.reach > 0; }
  get quiet() { return this.sealed >= 0 && this.sealed < 9; } // 板を閉めたあとの静けさ。曲が消える
  // 風。火が消える
  blow() { this.wind = true; if (this.things.lit) this.things.lit = false; snd.fire(0, .25, 1.2); }
  bite(h, game, at) { this.look = at; if (game.provoke(h)) return; }
  // press: 押しつづけている所の画面上の位置（なければ null）
  update(dt, t, P, game, press) {
    this.P = P; this.t += dt; const W = this.things, near = (h) => Math.hypot(h.home.x - P.pos.x, h.home.z - P.pos.z), idle = !game.taken; let hold = null; this.tapped = Math.max(0, (this.tapped || 0) - dt); if (press) { this.cam.updateMatrixWorld(); this.ray.setFromCamera(press, this.cam); hold = this.aim(this.ray.ray); } hold ||= this.tapped > 0 ? this.tap : null; if (!idle) hold = null;
    if (W.lighter && this.n < 1) this.step(1);
    this.show(dt, t); this.bump = Math.max(0, this.bump - dt * 3);
    // 2 入口の顔: 押せば動く。まぶたがふるえたら、手を止める
    { const h = this.gate, d = Math.hypot(h.pos.x - P.pos.x, h.pos.z - P.pos.z), want = this.want, into = want && (want.x * (h.pos.x - P.pos.x) + want.z * (h.pos.z - P.pos.z)) / (d || 1), body = this.push < 1 && d < 1.62 && into > .4, on = idle && this.push < 1 && (body || hold === 'gate'); this.touching = on;
      if (this.push < 1) { this.next -= on ? dt : dt * .3; if (this.next < 0 && this.tw <= 0) { this.tw = 1.5; this.next = 2.3 + Math.random() * 2; } this.tw = Math.max(0, this.tw - dt); const tw = this.tw > 0;
        if (on) { this.push = Math.min(1, this.push + dt * (this.running ? .4 : .13)); this.heat += dt * (this.running ? 1.5 : tw && this.tw < 1.05 ? 1.7 : 0); } else this.push = Math.max(0, this.push - dt * .015); this.heat = Math.max(0, this.heat - dt * (on ? .15 : .5)); if (this.heat > 1 && idle) this.bite(h, game);
        h.pose = { blink: tw ? .80 + .10 * Math.sin(t * 34) : 1 - .25 * Math.min(1, this.heat), look: false, jaw: .06 * this.heat }; if (this.push >= 1) { this.step(2); snd.thud(.4, .25, false); } } else h.pose = { blink: 1, look: false };
      const u = ease(this.push), g = h.far; h.home.set(g.x + 2.15 * ease((u - .25) / .75), g.y + .55 * u, g.z - 1.5 * Math.sin(u * 2.2)); this.gb.x = h.pos.x; this.gb.z = h.pos.z; this.gb.off = this.push >= 1; }
    // 3 根を引く: 森じゅうの顔がゆれて、はしごが落ちる
    if (this.pull < 1) { if (hold === 'root') { if (!this.pull) snd.haul(.5); this.pull += dt / 2.3; if (Math.random() < dt * 4) this.sway(.10); if ((this.cr = (this.cr || 0) - dt) < 0) { this.cr = .7; snd.creak(-.2, .22); } if (this.pull >= 1) { this.pull = 1; this.sway(1.3); snd.fall(.7); this.step(3); } } else this.pull = Math.max(0, this.pull - dt * .4); }
    else if (this.fall < 1) { const was = this.fall; this.fall = Math.min(1, this.fall + dt / .55); if (this.fall >= 1 && was < 1) snd.thud(0, .5, false); }
    this.room(dt, t, P, game, hold); this.deep(dt, t, P, game, hold);
    if ((this.snore -= dt) < 0) { const h = [this.gate, this.maw, this.big].filter((q) => q.state === 'still' && q.pose?.blink > .6 && near(q) < 9).sort((a, b) => near(a) - near(b))[0]; this.snore = 5.6; if (h && !(h === this.gate && this.tw > 0)) snd.snore(game.pan(h.pos.x, h.pos.z), .35 / (1 + near(h) * .12)); }
  }
  // 5, 6 家の中。火をともすと、顔が窓へ集まってくる。板を3つとも閉める
  room(dt, t, P, game, hold) {
    const win = [[-3.05, 0, 1.45], [3.05, 0, 1.45], [0, 3.15, 1.35]], act = this.n === 5 && this.sealed < 0;
    if (act) { this.siege += dt / (game.calm ? 40 : 30); const open = this.board.filter((b) => b.s < 1); if (open.length === 1 && open[0].s > .45 && this.last < 0) { this.last = this.board.indexOf(open[0]); if (!game.calm) { game.jolt(.4); const h = this.watch[this.last], w = win[this.last]; h.pos.set(C.x + w[0] * 1.04, this.top + w[2] - .1, C.z + w[1] * 1.04); h.home.copy(h.pos); } } if (!open.length) { this.sealed = 0; this.step(6); this.stash(); } else if (this.siege >= 1 && !game.taken) { const i = this.board.findIndex((b) => b.s < 1); this.bite(this.watch[i], game, this.board[i].at); } }
    else if (this.sealed >= 0 && this.sealed < 90) { const a = this.sealed, b = this.sealed += dt; for (const [k, v] of [[2.6, 1], [4.3, .6], [6.4, 1.3]]) if (a < k && b >= k) { snd.fall(.35 * v); snd.creak(k > 4 && k < 5 ? -.6 : .5, .4 * v); if (!game.calm) game.punch = Math.max(game.punch, .5 * v); this.bump = v; } if (b > 90) this.sealed = 90; }
    this.lamp = this.n === 5 && this.sealed < 0 ? 1 : Math.max(0, this.lamp - (this.sealed > 1.2 ? dt * 2 : 0));
    for (const b of this.board) if (b === hold) { if (act && b.s < 1) { if (!b.s) snd.haul(.35); b.s = Math.min(1, b.s + dt / 1.15); if (b.s >= 1) snd.thud(0, .55, false); } else if (this.sealed > 8 && b.door && b.s > 0) { if (b.s === 1) snd.creak(0, .5); b.s = Math.max(0, b.s - dt / 1.6); } else if (this.n < 5 && this.tapped > .2) snd.creak(0, .2); }
    this.watch.forEach((h, i) => { const [x, z, y] = win[i], k = act ? ease(.12 + this.siege * 1.05) : this.sealed >= 0 && this.sealed < 8 ? 1 : 0, g = h.far, s = act && this.last === i ? 1.04 : 1.1; if (h.state === 'still') h.home.set(g.x + (C.x + x * s - g.x) * k, g.y + (this.top + y - g.y) * k, g.z + (C.z + z * s - g.z) * k); if (act && !h.awake) { h.awake = true; this.woken.includes(h) || this.woken.push(h); } });
    const shut = this.board.reduce((a, b) => a + b.s, 0) / 3; this.dark = damp(this.dark, this.up ? .42 * shut * shut * (1 - .4 * this.lamp) : this.tun != null ? ease(Math.min(this.tun, L.l - this.tun) / 2) * (this.things.lit ? .18 : .42 + .56 * this.gloom) : this.n >= 9 ? .16 : 0, 4, dt);
  }
  // 7〜10
  deep(dt, t, P, game, hold) {
    const m = this.maw, d = Math.hypot(m.home.x - P.pos.x, m.home.z - P.pos.z), W = this.things;
    if (this.n === 6) { const see = !this.up && d < 7.5 || this.seen; this.seen ||= see; this.gulp -= dt; if (hold === 'maw' && this.gulp < 0) this.next -= dt; if (this.next < 0 && hold === 'maw') { this.gulp = 1.15; this.next = 2.5 + Math.random() * 1.6; } const g = this.gulp > 0; // のどが動いたら、すぐ引く
      this.reach = cl(this.reach + (hold === 'maw' ? dt * .36 : -dt * 2.4)); const u = g ? cl((1.15 - this.gulp) / .8) : 0; m.pose = { blink: g ? .82 + .1 * Math.sin(t * 31) : 1, look: false, jaw: see ? 1.42 * (1 - .22 * this.reach) * (1 - .55 * u * (this.reach > .25 ? 1 : .4)) : 0 }; if (g && this.gulp < .45 && this.reach > .3) { this.reach = 0; this.bite(m, game); }
      else if (this.reach >= 1) { this.reach = 0; W.lighter = null; W.take(this.light); this.step(7); } this.light.g.position.copy(this.inner(.05)); this.light.g.rotation.set(.4, 1, 1.2); this.light.g.visible = m.w.jaw > .3; }
    else m.pose = { blink: 1, look: false, jaw: this.n > 6 ? .12 : 0 };
    { const a = ease(this.reach), v = m.mouthAt().add(V(0, .05, 0)).sub(P.pos), l = v.length(); this.lean.copy(v.setLength(Math.max(0, l - .12) * a * .93)); }
    // 8 空洞: 火がないと、闇に食われる。途中で風が吹く
    if (this.tun != null) { const k = this.tun / L.l; if (!W.lit && k > .1 && k < .93) this.gloom += dt / (game.calm ? 6 : 4.6); else this.gloom = Math.max(0, this.gloom - dt * 1.5); if (this.n === 7 && k > .52 && !this.wind) this.blow(); if (this.gloom >= 1 && !game.taken) { this.gloom = 0; game.swallow(this.big); return; } if (this.tun > L.l + .2 && this.n >= 7) this.step(8); } else this.gloom = 0;
    // 9 まぶたを上げる → 10 口があく。自分から入る
    const b = this.big, bd = Math.hypot(b.home.x - P.pos.x, b.home.z - P.pos.z); if (this.n === 8) { this.lid = cl(this.lid + (hold === 'big' ? dt / 3.4 : -dt * .35)); if (hold === 'big' && (this.cr = (this.cr || 0) - dt) < 0) { this.cr = 1.1; snd.creak(0, .2); } b.pose = { blink: 1 - this.lid * .96, look: this.lid > .72, jaw: 0, wide: .3 * this.lid }; if (this.lid >= 1) { this.step(9); this.rise = 0; if (!game.calm) game.jolt(.45); } }
    else if (this.n >= 9 && b.state === 'still') { this.rise += dt; b.pose = { blink: 0, look: true, wide: .5, jaw: 1.45 * ease((this.rise - 1.8) / 4) }; if (this.rise > 4 && !game.taken && (hold === 'big' || bd < 3.0)) { game.taken = b; b.set('reach'); game.grab(b); } } else if (this.n < 8) b.pose = { blink: 1, look: false, jaw: 0 };
  }
  inner(z) { const m = this.maw; return m.mouthAt().add(V(0, -.12, -.55 + z).multiplyScalar(m.S * .5).applyQuaternion(m.q)); }
  // 形を、いまの状態に合わせる
  show(dt, t) {
    this.root.position.set(this.rootAt.x + (this.pull < 1 ? .02 * Math.sin(t * 27) * this.pull : 0), this.rootAt.y - .38 * ease(this.pull), this.rootAt.z); this.root.rotation.z = .015 * Math.sin(t * .8); this.ladder.scale.y = .1 + .9 * ease(this.fall) ** 2; for (const b of this.board) b.m.position.x = (1 - ease(b.s)) * b.w * .98; this.house.position.x = C.x + .012 * this.bump * Math.sin(t * 60);
    const l = this.mouth?.fl, f = 1 + .1 * Math.sin(t * 17) + .06 * Math.sin(t * 39); this.glass.material.emissiveIntensity = 2.2 * this.lamp * f; if (l) { if (this.lamp > 0) { l.position.copy(this.lampAt); l.intensity = 10 * this.lamp * f; } else if (this.n === 6 && this.maw.w.jaw > .3) { l.position.copy(this.inner(.35)); l.intensity = 1.1 * f; } else l.intensity = 0; }
    const at = [[this.spot.x, this.spot.z], [G.x, G.z + 1.2], [this.rootAt.x, this.rootAt.z], [C.x, C.z + DOOR + .7], null, null, [this.maw.home.x, this.maw.home.z + .4], [L.x - L.ux * 1.2, L.z - L.uz * 1.2], [this.big.home.x - 2.8, this.big.home.z + .5], null][this.n], B = this.beam, u = B.material.uniforms, q = at && !this.up ? 1 : 0; u.t.value = t;
    if (at && (this.bk !== this.n) && u.k.value < .02) { this.bk = this.n; B.position.set(at[0], height(...at), at[1]); } const on = q && this.bk === this.n; u.k.value = damp(u.k.value, on ? .30 : 0, on ? .8 : 3, dt); B.visible = u.k.value > .003;
  }
}
