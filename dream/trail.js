import * as THREE from 'three';
import { A, Build, eyeMat, skin, tri } from './assets.js';
import { Sleeper, assign } from './hang.js';
import { SITE, STUMPS, Tree, block, edge, height, rng, walls } from './land.js';
import { snd } from './sound.js';
// 森の物語。文字では言わない。軸は1つ: この森の顔は、明かりを食べる。
// 日が暮れる。明かりは、奥の木の家にだけある → 石像をどけて入る → 縄を引いて、のぼる → 風でランプが消えるので、つける → 明かりに顔が集まるので、板を閉める
// → 顔が戸を破り、火とライターを食べる → その口から取りもどす → 光のもれる空洞をくぐる → 一番大きな顔が、昼の光を飲んでいる → わざと食われ、中で火をつけて、吐かせる → 朝が来る
const V = (x, y, z) => new THREE.Vector3(x, y, z), cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = (t) => { t = cl(t); return t * t * (3 - 2 * t); }, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const { c: C, d: D, gate: G, log: L, hole: E } = SITE, FLOOR = 2.9, HALF = 1.9, IN = 1.42, DOOR = HALF + .22; // 家の床の高さ、壁までの長さ、歩ける範囲、はしごの位置
const TAKE = [0, 3, 6, 8]; // やり直す場所ごとの、終わっている行動の数
export class Trail {
  constructor(scene, cam, land, heads, things, mouth, low) {
    Object.assign(this, { scene, cam, land, heads, things, mouth, low }); this.y0 = height(C.x, C.z); this.top = this.y0 + FLOOR; this.cp = 0; this.n = 0; this.lean = V(0, 0, 0); this.dark = 0; this.ray = new THREE.Raycaster();
    this.spot = STUMPS[0]; this.open = false;
    const cast = (x, z, yaw, tall, k) => { const h = new Sleeper(scene, heads.length, x, z, yaw, tall, k); h.pose = {}; h.cast = true; h.far = h.home.clone(); heads.push(h); return h; };
    this.watch = [[-6.2, .6], [6.2, -.8], [3.3, 5.4]].map(([x, z]) => { const h = cast(C.x + x, C.z + z, Math.atan2(-x, -z), 4.5); h.pose = null; return h; });
    this.maw = cast(SITE.maw.x, SITE.maw.z, Math.atan2(-.5, .85), .72); this.maw.slim *= .6; this.big = cast(D.x - 1.1, D.z + 2.3, Math.atan2(-L.ux, -L.uz), 2.15, 1.6); this.maw.b0 = this.maw.base.clone();
    this.lure = cast(SITE.lure.x, SITE.lure.z, Math.atan2(.35, 1), 1.0); this.lure.slim *= .6; block(SITE.lure.x, SITE.lure.z, 1); // にせの明かり: ランプをくわえた顔
    this.gb = block(G.x, G.z, 1.15); this.bb = block(this.big.home.x, this.big.home.z, 2.3); this.mb = block(this.maw.home.x, this.maw.home.z, 1.0); block(C.x, C.z - HALF - 1, 1.0); for (const s of [-1, 1]) for (const t of [-1, 1]) block(C.x + s * HALF, C.z + t * HALF, .14);
    things.endless = true; this.build(); { const l = [{ x: this.maw.home.x - .8, z: this.maw.home.z + 1.6 }, { x: C.x + .6, z: C.z + 2.6 }, { x: this.big.home.x - L.ux * 2, z: this.big.home.z - L.uz * 2 }]; for (let q = -2; q < L.l + 2.5; q += .8) l.push({ x: L.x + L.ux * q, z: L.z + L.uz * q }); land.bald(l, .75); } this.reset();
  }
  build() {
    const r = rng(515), T = new Tree(), land = this.land, P = (x, h, z) => V(x, height(x, z) + h, z);
    // 囲い: 地面から生えて、からみあう太い根
    this.wall = []; this.brk = []; this.gone = []; { const low = this.low, gap = low ? 1.0 : .85, cells = new Map(), B = new Tree(), S = new Tree(), pt = (o, u, h, v = 0) => P(o.x + o.tx * u + o.tz * v, h, o.z + o.tz * u - o.tx * v);
      for (const o of walls(gap)) { const key = Math.floor(o.x / 14) + '_' + Math.floor(o.z / 14); if (!cells.has(key)) cells.set(key, { t: new Tree(), x: (Math.floor(o.x / 14) + .5) * 14, z: (Math.floor(o.z / 14) + .5) * 14 }); const T = o.b ? B : cells.get(key).t, bl = block(o.x, o.z, .62); bl.h = 2.2; /* 投げた物は、上を越える */ if (o.b) this.brk.push(bl);
        const peep = Math.abs(o.x) < 3 && o.z > -97.5 && o.z < -92; // のぞき穴のところだけ、低くて、すき間がある
        for (let k = 0; k < (peep ? 1 : 2); k++) { const h = (peep ? 1.0 : 2.3) + r() * (peep ? .5 : 2.1), l = (r() - .5) * (o.s ? 1 : 5), g2 = o.s ? .35 : 1, v = (k ? .5 : -.05) + (r() - .5) * .5, s = l < 0 ? -1 : 1; T.limb([pt(o, 0, -.4, v), pt(o, l * .1, h * .3, v + (r() - .5) * .3), pt(o, l * .35, h * .65, v + (r() - .5) * .5), pt(o, l * .5, h, v + (r() - .5) * .8), pt(o, l * .5 + s * g2 * (.5 + .5 * r()), h + .15 - .3 * r(), v), pt(o, l * .5 + s * g2 * (1 + .9 * r()), h - .35 - r() * .6, v)], .13 + r() * .15, .045, low ? 6 : 14, low ? 5 : 7, .8); }
        if (r() < .5 && !o.s) { const h = .3 + r() * 1.8, w = 1.6 + r() * 1.4, v = (r() - .5) * .5; T.limb([pt(o, -w, h - .5, v), pt(o, -w * .4, h + .3, v + (r() - .5) * .3), pt(o, w * .4, h + .3, v + (r() - .5) * .3), pt(o, w, h - .4, v)], .11 + r() * .08, .05, low ? 5 : 8, low ? 5 : 6); }
        if (o.b && Math.abs(o.z - E.z) > .7) for (let k = 0; k < 2; k++) { const a = r() * 1.2 - .6, h = .25 + r() * .5; S.limb([pt(o, 0, -.4), pt(o, .1, h * .6), pt(o, .1 + a * .3, h, -.4 - r() * .5), pt(o, a, h * .5 + .1, -1.1 - r() * .9)], .16 + r() * .1, .05, 6, 6, .8); } } // 外へ折れて倒れた根
      const mk = (t) => { const g = t.done()[0], m = new THREE.Mesh(g, land.ob); if (low) m.userData.thin = true; this.scene.add(m); return m; }; for (const c of cells.values()) if (c.t.w[0].length) this.wall.push({ m: mk(c.t), x: c.x, z: c.z }); this.brkM = mk(B); this.stubM = mk(S); }
    // 入口の上に、両側からかぶさる枝。顔はここから下がる
    { const g = height(G.x, G.z); for (const s of [-1, 1]) T.limb([V(s * 2.2, g - .5, G.z), V(s * 2.5, g + 3, G.z + .2), V(s * 1.7, g + 6.2, G.z), V(-s * .5, g + 7.6, G.z + s * .15)], .42, .13, 16, 10, .8); }
    // 家を支える大木と、顔の下がる枝
    const tx = C.x, tz = C.z - HALF - 1, ty = height(tx, tz); T.limb([V(tx, ty - .4, tz), V(tx + .15, ty + 5, tz + .1), V(tx - .15, ty + 12, tz), V(tx, ty + 26, tz)], .98, .3, 26, 18, .7);
    const arm = (h, x, z, y) => { const b = h.base, m = V((x + b.x) / 2, Math.max(y, b.y) + .5, (z + b.z) / 2), o = b.clone().add(b.clone().sub(V(x, b.y, z)).setLength(1.3)).add(V(0, .35, 0)); const cv = T.limb([V(x, y, z), m, b, o], .3, .05, 16, 9); for (let i = 0; i < 9; i++) T.leaf(cv.getPointAt(.4 + .6 * r()), 1 + r() * .7, r); };
    for (const h of this.watch) arm(h, tx, tz, ty + 7.2); for (const [h, dx, dz] of [[this.maw, 2.4, -2.6], [this.lure, -1.6, -3]]) { const x = h.home.x + dx, z = h.home.z + dz, y = height(x, z); T.limb([V(x, y - .4, z), V(x + .15, y + 5, z + .1), V(x - .1, y + 11, z), V(x, y + 24, z)], .7, .25, 18, 12, .8); block(x, z, .8); arm(h, x, z, y + 6.4); }
    { const b = this.big.base, x = D.x - 4.6, z = D.z + 4.2, y = height(x, z); T.limb([V(x, y - .4, z), V(x + .2, y + 4, z), V(x, y + 10, z), V(x, y + 24, z)], .9, .3, 20, 14, .8); block(x, z, 1); T.limb([V(x, y + 5.6, z), V((x + b.x) / 2, b.y + .7, (z + b.z) / 2), V(b.x, b.y, b.z), V(b.x + 1.4, b.y + .4, b.z - .7)], .5, .1, 14, 10); }
    T.done().forEach((g, i) => { if (!g.index.count) return; const m = new THREE.Mesh(g, i ? land.al : land.ob); m.frustumCulled = false; if (this.low) m.userData.thin = true; this.scene.add(m); });
    // 入口の石像。地面に、あごまで埋まっている
    { const g = this.gate = new THREE.Group(), m = new THREE.Mesh(A.head, skin({ key: 'idol', color: 'diffuseColor.rgb=vec3(dot(diffuseColor.rgb,vec3(.33)))*vec3(.50,.52,.49);{float ms=smoothstep(.50,.72,texture2D(pT,vR.xy*.55+vR.z*.3).g*.8+texture2D(pT,vR.xz*1.7).r*.3+.10*vR.y);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.16,.07),ms*.75);}', rough: 'roughnessFactor=.95;' })); m.frustumCulled = false; g.add(m); const em = eyeMat(), eg = new THREE.SphereGeometry(1, 24, 16); this.ge = A.eyes.map(([x, y, z, q]) => { const e = new THREE.Mesh(eg, em); e.position.set(x, y, z - .004); e.scale.setScalar(q * .985); g.add(e); return e; }); this.gm = m; g.scale.setScalar(1.75); this.gy = height(G.x, G.z) + 1.42; g.position.set(G.x, this.gy, G.z); g.rotation.y = Math.PI; this.scene.add(g); }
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
    for (let i = 0; i < 12; i++) b.box(.40, .04, 4.7 + r() * .3, -2.2 + i * .4, H + .2 + (i % 2) * .03 + .22 * (1 - Math.abs(-2.2 + i * .4) / 2.2), (r() - .5) * .15, col(), 0, (r() - .5) * .03, -Math.sign(i - 5.5) * .1); b.box(.6, .5, .45, 0, .25, -1.5, col()); for (let i = 0; i < 27; i++) { const q = i / 5 | 0, k = i % 5; b.box(.012, k === 4 ? .30 : .17, .01, -1.45 + q * .24 + (k === 4 ? .066 : k * .044), 1.55 + (r() - .5) * .02, -HALF + .045, 0xcfc4ae, 0, 0, k === 4 ? 1.0 : (r() - .5) * .12); } // 誰かが数えた、夜の数
    h.add(new THREE.Mesh(b.done(), W));
    this.board = [[-1, 0], [1, 0], [0, 1]].map(([sx, sz]) => { const q = new Build(), w = sz ? 1.12 : 1.16, y = sz ? 1.0 : 1.4, t = sz ? 1.98 : 1.02; for (let i = 0; i < 4; i++) q.box(w / 4 - .012, t + (r() - .5) * .05, .035, (i - 1.5) * w / 4, y, 0, col()); for (const e of [-.32, .32]) q.box(w, .09, .03, 0, y + e * t, .03, col()); const m = new THREE.Mesh(q.done(), W), g = new THREE.Group(); g.add(m); g.rotation.y = sz ? Math.PI : sx * -Math.PI / 2; g.position.set(sx * (HALF - .07), 0, sz * (HALF - .07)); h.add(g); return { m, g, s: 0, w, at: V(C.x + sx * HALF, this.top + (sz ? 1.2 : 1.4), C.z + sz * HALF), door: !!sz }; });
    { const q = new Build(), m = new Build(); q.add(new THREE.CylinderGeometry(.07, .085, .05, 20).translate(0, .53, 0), 0x35312c); q.add(new THREE.CylinderGeometry(.05, .06, .03, 20).translate(0, .76, 0), 0x35312c); q.tube([[-.075, .54, 0], [-.09, .66, 0], [-.05, .84, 0], [.05, .84, 0], [.09, .66, 0], [.075, .54, 0]], .005, 0x35312c, 20, 6); m.add(new THREE.CylinderGeometry(.045, .06, .2, 20, 1, true).translate(0, .65, 0), 0xffffff); const g = new THREE.Group(); g.add(new THREE.Mesh(q.done(), tri(A.plaster, A.plaster_n, 3, { rough: .5, metal: .5 }))); this.glass = new THREE.Mesh(m.done(), new THREE.MeshStandardMaterial({ color: 0x9aa09a, transparent: true, opacity: .35, roughness: .15, emissive: 0xff8a30, emissiveIntensity: 0, side: THREE.DoubleSide })); g.add(this.glass); g.position.set(0, 0, -1.5); h.add(g); this.lampAt = V(C.x, this.top + .68, C.z - 1.5); }
    // 縄ばしごと、引く根
    { const q = new Build(), l = FLOOR + .1; for (const s of [-1, 1]) q.tube([[s * .2, 0, 0], [s * .21, -l / 2, .02], [s * .2, -l, 0]], .013, 0x8a7a5a, 10, 6); for (let i = 0; i < 10; i++) q.add(new THREE.CylinderGeometry(.02, .02, .48, 8).rotateZ(Math.PI / 2 + (r() - .5) * .08), 0x6e5a40, new THREE.Matrix4().makeTranslation(0, -.28 - i * .295, 0)); this.ladder = new THREE.Mesh(q.done(), W); this.ladder.position.set(0, .04, HALF + .1); h.add(this.ladder); }
    { const q = new Build(); this.rootAt = V(C.x + .62, this.top - 1.55, C.z + HALF + .42); q.tube([[-.25, 4.0, -.36], [-.1, 4.02, -.1], [0, 3.8, 0], [.015, 2, 0], [-.01, .9, .01], [0, .05, 0]], .021, 0xa08a5c, 40, 8); for (let i = 0; i < 26; i++) q.add(new THREE.TorusGeometry(.021, .006, 5, 9).rotateX(1.2), 0x7d6a44, new THREE.Matrix4().makeTranslation(.005, .1 + i * .14, 0)); q.add(new THREE.SphereGeometry(.06, 14, 10), 0x94804f); q.straw(40, () => V((Math.random() - .5) * .05, -.04, (Math.random() - .5) * .05), () => V((Math.random() - .5) * .3, -1, (Math.random() - .5) * .3), .2, 0x9c8858, .3, .004); this.root = new THREE.Mesh(q.done(), tri(A.cloth, A.cloth_n, 6, { rough: 1, side: THREE.DoubleSide, dirt: .4 })); this.root.position.copy(this.rootAt); this.root.frustumCulled = false; this.scene.add(this.root); }
    { const b = new Build(); b.add(new THREE.CylinderGeometry(.07, .09, .3, 16), 0xffffff); this.fake = new THREE.Mesh(b.done(), new THREE.MeshBasicMaterial({ color: 0xffb060, fog: false })); this.scene.add(this.fake); }
    // 明かりのにじみ。家の窓、食べられた火、大きな顔の中の昼
    this.halo = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.mouth.halo, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true, opacity: 0, depthTest: i !== 2 })); h.visible = false; h.renderOrder = 7; this.scene.add(h); return h; });
    this.eyeM = new THREE.MeshBasicMaterial({ color: 0xfff0cf, fog: false }); this.big.eyeM = this.eyeM; // まぶたの下は、目玉ではなく、光
  }
  // やり直す場所
  get start() { return [null, V(1.5, 0, C.z + 7), V(1.2, 0, C.z + 5.6), V(L.x + L.ux * (L.l + 1), 0, L.z + L.uz * (L.l + 1))][this.cp]; }
  get yaw() { return [0, 0, -1.75, Math.atan2(-L.ux, -L.uz)][this.cp]; }
  // 死んだときと、始めるとき。いまの場所の入口から
  reset() {
    this.n = TAKE[this.cp]; const c = this.cp, W = this.things; this.mq ||= this.maw.q0.clone(); this.maw.q0.copy(this.mq); for (const h of this.heads) if (h.cast) { h.home.copy(h.far); h.reset(); } this.maw.base.copy(this.maw.b0); this.fled = c > 1; this.flee = 0; this.in = null; this.crack(c > 1);
    this.lad = -1; this.up = false; this.push = c === 1 ? 1 : 0; this.heat = 0; this.lidG = c > 1 ? 0 : 1; this.wink = 2; this.pull = c ? 1 : 0; this.fall = c ? 1 : 0; this.out = c > 1; this.inT = 0; this.lamp = c > 1 ? 0 : 1; this.siege = 0; this.sealed = c > 1 ? 99 : -1; this.board.forEach((b, i) => { b.s = c > 1 && i < 2 ? 1 : 0; }); this.reach = 0; this.gulp = 0; this.next = 2.4; this.wind = false; this.gloom = 0; this.lid = 0; this.rise = 0; this.last = -1; this.lean.set(0, 0, 0); this.dark = 0; this.snore = 0; this.bump = 0; this.t = 0; this.seen = false; this.retch = 0; this.dawn = 0; this.night = this.dusk(); this.mouth.day = false; this.drag = 0; this.held = false;
    for (const o of W.l) if (o.kind === 'lighter') { o.g.removeFromParent(); o.st = 'none'; } const l = this.light = W.l.find((o) => o.kind === 'lighter'); W.lit = false;
    for (const o of W.l) if (o !== l && o.st === 'lie' && Math.hypot(o.p.x - this.spot.x, o.p.z - this.spot.z) < 1.5) { o.g.removeFromParent(); o.st = 'none'; } // ライターの切り株には、ほかの物を置かない
    if (!c) W.put(l, this.spot.x, this.spot.y + .005, this.spot.z); else if (c === 2) this.stash(); else if (this.own || c > 2) { W.lighter = null; W.take(l); } else W.put(l, this.spot.x, this.spot.y + .005, this.spot.z);
    this.maw.pose = { blink: 1, jaw: 0, look: false }; this.big.pose = { blink: 1, jaw: 0, look: false }; this.show(0, 0);
  }
  // 口に入れられて、中で火をつけた。吐き出されて、進みぐあいはそのまま、入口へもどる
  spit() { const k = this.n; this.reset(); if (k === 7) this.n = 7; else if (!this.cp) { this.n = Math.max(1, k); if (k > 1) this.push = 1; } else return; this.things.lighter = null; this.things.take(this.light); } // 吐き出されたなら、ライターは手にある
  // ライターは、口の中にある
  stash() { const l = this.light, W = this.things; W.lighter = null; W.lit = false; this.scene.add(l.g); l.st = 'mouth'; l.g.scale.setScalar(l.s * 1.3); }
  // 行動を1つ終えた
  step(k) {
    if (this.n >= k) return; this.n = k;
    const c = TAKE.indexOf(k); if (c > this.cp) { this.cp = c; this.own = !!this.things.lighter; }
  }
  // 東の囲いが破れる
  crack(v) { this.open = v; for (const b of this.brk) b.off = v; this.brkM.visible = !v; this.stubM.visible = v; }
  // 日の暮れぐあい。はじめは夕ぐれで、進むほど暗い
  dusk() { return this.dawn ? this.night : (this.low ? .88 : 1) * (this.n < 2 ? .84 + .06 * Math.min(1, this.t / 60) : this.n < 4 ? .92 : this.n === 4 ? (this.out ? 1.02 : .94) : this.n < 8 ? 1 : .96); /* スマホの画面では暗くしずむので、少しだけ明るく */ }
  sway(v) { for (const h of this.heads) { h.wv.x += (Math.random() - .5) * v; h.wv.z += (Math.random() < .5 ? 1 : -1) * v * (.6 + Math.random() * .6); } }
  // いま、視線の先にあるもの
  aim(R) {
    const o = R.origin, on = (p, reach, r) => { const v = p.clone().sub(o), d = v.length(); return d < reach && (d < r || R.distanceSqToPoint(p) < r * r); };
    if (this.up) { if (this.out && this.n < 5 && on(this.lampAt, 2.6, .42)) return 'lamp'; let b = null, m = 1e9; for (const q of this.board) { const d = R.distanceSqToPoint(q.at); if (q.at.distanceTo(o) < 2.6 && d < .75 && d < m && q.at.clone().sub(o).dot(R.direction) > 0) { m = d; b = q; } } return b; }
    if (this.push < 1 && on(this.gate.position, 3 + 2 * this.push, 1.4)) return 'gate'; if (this.pull < 1 && (on(this.rootAt, 3.4, .75) || on(this.rootAt.clone().setY(this.rootAt.y + 1.1), 3.4, .6))) return 'root'; if (on(this.lure.mouthAt(), 3.4, .95)) return 'lure'; if (this.n === 6 && this.fled && on(this.maw.mouthAt(), 2.9, .85)) return 'maw'; if (this.n >= 8 && on(this.big.pos, 5.2, 2.6)) return 'big'; return null;
  }
  touch(R, P, game) { this.P = P; const a = this.aim(R); if (!a) return false; this.tap = a; this.tapped = .22; if (a === 'lamp') this.ignite(); if (a === 'lure') this.bite(this.lure, game); return true; }
  ignite() { const W = this.things; if (!W.lighter) return; if (!W.lit) { W.flick(); return; } this.lamp = 1; W.lit = false; this.step(5); }
  // 歩く。dx, dz は行きたい向き
  walk(dt, P, dx, dz, run) {
    this.P = P; this.want = { x: dx, z: dz }; this.running = run && Math.hypot(dx, dz) > .4; const p = P.pos, gy = height(p.x, p.z) + 1.6, lx = C.x, lz = C.z + DOOR;
    if (this.lad >= 0) { const v = -dz * (run ? 1.5 : 1.05), was = Math.floor(this.lad / .295); this.lad += v * dt; p.x = damp(p.x, lx, 9, dt); p.z = damp(p.z, lz + .22, 9, dt); p.y = height(lx, lz) + 1.6 + this.lad; if (Math.floor(this.lad / .295) !== was) snd.creak(0, .16); if (this.lad <= 0 && v < 0) { this.lad = -1; p.z = lz + .5; } else if (this.lad >= FLOOR - .02) { this.lad = -1; this.up = true; p.y = this.top + 1.6; p.z = C.z + IN; this.step(4); } return true; }
    if (this.up) { const out = this.board[2].s < .3 && Math.abs(p.x - lx) < .5 && dz > .3 && p.z > C.z + IN - .03; p.x = cl(p.x, C.x - IN, C.x + IN); p.z = cl(p.z, C.z - IN + .35, C.z + IN); p.y = damp(p.y, this.top + 1.6, 10, dt); if (out) { this.up = false; this.lad = FLOOR - .06; } return true; }
    if (this.fall >= 1 && Math.abs(p.x - lx) < .55 && p.z - lz > -.1 && p.z - lz < .65 && dz < -.3) { this.lad = .02; return true; }
    // 空洞の中は、かがんで進む
    { const u = p.x - L.x, v = p.z - L.z, t = u * L.ux + v * L.uz, s = u * L.uz - v * L.ux; this.tun = t > -.6 && t < L.l + .6 && Math.abs(s) < 1.6 ? t : null; if (this.tun !== null) { const m = cl(s, -.62, .62); p.x = L.x + L.ux * t + L.uz * m; p.z = L.z + L.uz * t - L.ux * m; const k = ease(Math.min(t + .6, L.l + .6 - t) / 1.2); p.y = damp(p.y, gy - .42 * k, 8, dt); return true; } }
    // 根の壁の内側から出ない
    { const k = (x, z) => edge(x, z, this.open), a = this.in; if (a && Math.hypot(p.x - a.x, p.z - a.z) < 1.5) { for (let i = 0; i < 4; i++) { const v = k(p.x, p.z) + .32; if (v <= 0) break; const e = .05, gx = k(p.x + e, p.z) - k(p.x - e, p.z), gz = k(p.x, p.z + e) - k(p.x, p.z - e), l = Math.hypot(gx, gz) || 1; p.x -= gx / l * v; p.z -= gz / l * v; } if (k(p.x, p.z) > .1) { p.x = a.x; p.z = a.z; } } this.in = k(p.x, p.z) < .1 ? { x: p.x, z: p.z } : null; }
    return false;
  }
  get slow() { return this.tun != null ? .55 : this.touching ? .3 : 1; }
  get busy() { return this.sealed >= 7.8 && this.sealed < 13; } // 顔が、火を食べに来ている
  get safe() { return this.up || this.lad >= 0 || this.tun != null || this.reach > 0; }
  get quiet() { return this.sealed >= 0 && this.sealed < 13; } // 板を閉めたあとの静けさ。曲が消える
  // 風。火が消える
  blow() { this.wind = true; if (this.things.lit) this.things.lit = false; snd.fire(0, .25, 1.2); }
  bite(h, game, at) { this.look = at; if (game.provoke(h)) return; }
  // press: 押しつづけている所の画面上の位置（なければ null）
  update(dt, t, P, game, press) {
    this.P = P; this.t += dt; const W = this.things, near = (h) => Math.hypot(h.home.x - P.pos.x, h.home.z - P.pos.z), idle = !game.taken; let hold = null; this.tapped = Math.max(0, (this.tapped || 0) - dt); if (press) { this.cam.updateMatrixWorld(); this.ray.setFromCamera(press, this.cam); hold = this.aim(this.ray.ray); } hold ||= this.tapped > 0 ? this.tap : null; if (!idle) hold = null;
    if (W.lighter && this.n < 1) this.step(1);
    if (this.cp && W.lighter) this.own = true; this.night = damp(this.night, this.dusk(), .5, dt); this.land.night = this.night; W.gk = 1 + 1.6 * Math.max(0, this.night); W.glow.distance = 7 + 5 * Math.max(0, this.night); { const m = this.light.g.children[0].material, k = Math.max(0, this.night); m.emissive.setHex(0xb3161a); m.emissiveIntensity = (W.lighter ? .22 : .45) * k; } // 手の物は、暗くても見える
   
    this.show(dt, t); this.bump = Math.max(0, this.bump - dt * 3);
    // 2 入口の石像: 目をつむっているあいだに、押す。開いているときに動かすと、まわりの顔が来る
    { const g = this.gate, p = g.position, d = Math.hypot(p.x - P.pos.x, p.z - P.pos.z), want = this.want, into = want && (want.x * (p.x - P.pos.x) + want.z * (p.z - P.pos.z)) / (d || 1), on = idle && this.push < 1 && (d < 1.72 && into > .4 || hold === 'gate'); this.touching = on; const shut = this.n >= 6;
      if (shut) this.lidG = 0; else if (this.push < 1 && d < 7) { if ((this.wink -= dt) < 0) { this.lidG = this.lidG ? 0 : 1; this.wink = this.lidG ? 2.2 + Math.random() * 1.6 : 1.5 + Math.random() * 1.1; snd.creak(0, .16); } } else this.lidG = 1;
      const m = this.gm.morphTargetInfluences; m[0] = damp(m[0], this.lidG, this.lidG ? 9 : 5, dt); const open = m[0] < .55; if (on) { if (open || shut) this.heat += dt; else { this.heat = 0; } if (!shut) this.push = Math.min(1, this.push + dt * .17); if ((this.drag -= dt) < 0) { this.drag = .95; snd.haul(.28); } } else this.heat = Math.max(0, this.heat - dt);
      if (this.heat > (game.calm ? .7 : .45) && idle) { this.heat = 0; const h = this.heads.filter((q) => !q.guard && !q.away && !q.cast).sort((a, b) => a.dist - b.dist)[0]; game.provoke(h); }
      if (this.push >= 1 && this.n < 2) { this.step(2); snd.thud(.4, .3, false); } if (shut) this.push = 0;
      const u = ease(this.push), q = V(G.x + 2.2 * ease((u - .2) / .8), 0, G.z + 1.3 * Math.sin(u * 2.3)); p.set(q.x, this.gy + height(q.x, q.z) - height(G.x, G.z), q.z); g.rotation.set(0, Math.PI + .5 * u + (on && this.push < 1 ? .008 * Math.sin(t * 31) : 0), 0); this.gb.x = p.x; this.gb.z = p.z; this.gb.off = this.push >= 1; const e = P.pos.clone().sub(p).applyAxisAngle(V(0, 1, 0), -g.rotation.y).normalize(); e.z = Math.max(e.z, .35); e.x = cl(e.x, -.62, .62); for (const o of this.ge) o.quaternion.setFromUnitVectors(V(0, 0, 1), e.clone().normalize()); }
    // 3 巻き上げられたはしごの縄を引く: 森じゅうの顔がゆれて、はしごが落ちる
    if (this.pull < 1) { if (hold === 'root') { if (!this.pull) snd.haul(.5); this.pull += dt / 1.3; if (Math.random() < dt * 4) this.sway(.10); if ((this.cr = (this.cr || 0) - dt) < 0) { this.cr = .7; snd.creak(-.2, .22); } if (this.pull >= 1) { this.pull = 1; this.sway(1.3); snd.fall(.7); this.step(3); } } }
    else if (this.fall < 1) { const was = this.fall; this.fall = Math.min(1, this.fall + dt / .55); if (this.fall >= 1 && was < 1) snd.thud(0, .5, false); }
    this.room(dt, t, P, game, hold); this.deep(dt, t, P, game, hold);
    if ((this.snore -= dt) < 0) { const h = [this.maw, this.big].filter((q) => q.state === 'still' && q.pose?.blink > .6 && near(q) < 9).sort((a, b) => near(a) - near(b))[0]; this.snore = 5.6; if (h && !this.busy) snd.snore(game.pan(h.pos.x, h.pos.z), .35 / (1 + near(h) * .12)); }
  }
  // 5, 6 家の中。火をともすと、顔が窓へ集まってくる。板を3つとも閉める
  room(dt, t, P, game, hold) {
    const win = [[-3.05, 0, 1.45], [3.05, 0, 1.45], [0, 3.15, 1.35]], act = this.n === 5 && this.sealed < 0;
    if (this.up && this.n === 4 && !this.out && (this.inT += dt) > 1.3) { this.out = true; this.lamp = 0; this.things.lit = false; snd.fire(0, .4, 1.6); this.bump = .6; } // 入ったとたん、風で消える
    if (act) { this.siege += dt / (game.calm ? 40 : 30); const open = this.board.filter((b) => b.s < 1); if (open.length === 1 && open[0].s > .45 && this.last < 0) { this.last = this.board.indexOf(open[0]); if (!game.calm) { game.jolt(.4); const h = this.watch[this.last], w = win[this.last]; h.pos.set(C.x + w[0] * 1.04, this.top + w[2] - .1, C.z + w[1] * 1.04); h.home.copy(h.pos); } } if (!open.length) { this.sealed = 0; this.step(6); } else if (this.siege >= 1 && !game.taken) { const i = this.board.findIndex((b) => b.s < 1); this.bite(this.watch[i], game, this.board[i].at); } }
    else if (this.sealed >= 0 && this.sealed < 90) this.feast(dt, t, P, game);
    if (!act && this.n < 5) this.lamp = this.out ? 0 : 1; if (this.sealed >= 90) this.lamp = 0;
    for (const b of this.board) if (b === hold) { if (act && b.s < 1) { if (!b.s) snd.haul(.35); b.s = Math.min(1, b.s + dt / 1.15); if (b.s >= 1) snd.thud(0, .55, false); } else if (this.n < 5 && this.tapped > .2) snd.creak(0, .2); }
    this.watch.forEach((h, i) => { const [x, z, y] = win[i], k = act ? ease(.12 + this.siege * 1.05) : this.sealed >= 0 && this.sealed < 6 && i < 2 ? 1 : 0, g = h.far, s = act && this.last === i ? 1.04 : 1.1; if (h.state === 'still') h.home.set(g.x + (C.x + x * s - g.x) * k, g.y + (this.top + y - g.y) * k, g.z + (C.z + z * s - g.z) * k); if (act) h.stir = Math.max(h.stir, .5); /* 明かりを、見つめる */ });
    const shut = this.board.reduce((a, b) => a + b.s, 0) / 3; this.dark = damp(this.dark, this.up ? .15 * shut * (1 - this.lamp) : this.tun != null ? ease(Math.min(this.tun, L.l - this.tun) / 2) * (this.things.lit ? .08 : .25 + .73 * this.gloom) : 0, 4, dt);
  }
  // 顔が戸を破り、ランプの火と、手のライターを食べる。だから次は、その口の中へ取りに行く
  feast(dt, t, P, game) {
    const a = this.sealed, b = this.sealed += dt, W = this.things, m = this.maw, l = this.light, C2 = game.calm, on = (k) => a < k && b >= k;
    for (const [k, v] of [[2.6, 1], [4.3, .6], [6.4, 1.3]]) if (on(k)) { snd.fall(.35 * v); snd.creak(k > 4 && k < 5 ? -.6 : .5, .4 * v); if (!C2) game.punch = Math.max(game.punch, .5 * v); this.bump = v; }
    const front = V(C.x, this.top - .12, C.z + HALF + 1.42), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-.1, Math.PI, Math.PI, 'YXZ')), hv = V(C.x + 7.2, this.y0 + 2.5, C.z + 2.8), d = this.board[2]; if (on(1)) { m.base.set(C.x + 3, this.y0 + 10.5, C.z + 7.5); m.pos.copy(m.base).add(V(2, -1, 1)); m.home.copy(m.pos); }
    if (b < 11.9) { if (b > 1) { m.home.copy(b > 4.6 ? front : m.pos); if (b > 5) { m.pos.lerp(front, 1 - Math.exp(-4 * dt)); } m.q0.copy(q); m.q.slerp(q, 1 - Math.exp(-3 * dt)); } } else { const u = ease((b - 11.9) / 2.3); m.home.lerpVectors(front, hv, u); m.home.z += 1.4 * Math.sin(u * 3.14); m.pos.copy(m.home); m.base.set(C.x + 5, this.y0 + 10.5, C.z + 8); m.q0.setFromEuler(new THREE.Euler(-.1, -2.5, Math.PI, 'YXZ')); }
    if (on(7.8)) { game.hold(); if (!C2) game.jolt(.5); snd.thud(0, .8, false); snd.creak(0, .5); } if (b > 7.8) d.s = Math.max(0, d.s - dt / (C2 ? .9 : .14)); if (this.busy) { P.pos.z += (C.z - .3 - P.pos.z) * (1 - Math.exp(-3 * dt)); P.pos.x += (C.x - P.pos.x) * (1 - Math.exp(-3 * dt)); game.face(b < 12 ? m.mouthAt().setX(C.x) : V(C.x, this.top + 1.2, C.z + 4), C2 ? 5 : 9); }
    const jaw = b < 8.3 ? 0 : b < 10.7 ? 1.35 * ease((b - 8.3) / 1.1) : .5 + .85 * (1 - ease((b - 10.7) / .25)); m.pose = { blink: b < 11.6 ? 0 : 1, wide: .4, jaw, look: b < 11.6 };
    if (on(9.2)) { W.lit = false; if (W.lighter) { this.from = l.g.getWorldPosition(V(0, 0, 0)); this.fq = l.g.getWorldQuaternion(new THREE.Quaternion()); W.lighter = null; } else this.from = this.lampAt.clone(); l.g.removeFromParent(); this.scene.add(l.g); l.st = 'mouth'; l.g.visible = true; snd.fire(0, .5, 1.5); } // 吸いこまれる
    const e = ease((b - 9.2) / 1.35), to = this.inner(.05); this.fly = b >= 9.2 && b < 10.7 ? e : b >= 10.7 ? 1 : 0; this.lamp = 1; if (this.fly > 0) { l.g.position.copy(this.from).lerp(to, e * e); l.g.position.y += .25 * Math.sin(e * 3.14); l.g.rotation.set(t * 7 * (1 - e), 1, 1.2); l.g.scale.setScalar(1 + (l.s * 1.3 - 1) * e); }
    if (on(10.75)) snd.fall(.5); if (on(13)) game.go(); if (b > 14.4) { this.sealed = 99; this.stash(); this.lamp = 0; this.fly = 0; }
  }
  // 火をくわえた顔が、囲いを破って、東の森へ逃げる。こちらが地面に下りるのを見とどけてから
  bolt(dt, t, P, game) {
    const m = this.maw, was = this.flee; if (!this.up && this.lad < 0) this.flee += dt; const a = this.flee, h = this.y0, path = [V(C.x + 7.2, h + 2.5, C.z + 2.8), V(C.x + 8.6, h + 2.4, C.z + .8), V(E.x + 3, h + 2.3, E.z - .6), V(C.x + 17, h + 2.7, C.z - 4), V(C.x + 17, h + 3, C.z - 15), V(C.x + 13, h + 3.4, C.z - 24)], u = cl((a - 1.5) / 4.4), cv = this.way ||= new THREE.CatmullRomCurve3(path);
    m.home.copy(cv.getPoint(u ** 1.25)); m.home.y += .12 * Math.sin(t * 2.1); m.pos.copy(m.home); m.base.set(m.pos.x + .6, h + 10.5, m.pos.z + .8); const y = Math.atan2(P.pos.x - m.pos.x, P.pos.z - m.pos.z); m.q0.setFromEuler(new THREE.Euler(-.1, y, Math.PI, 'YXZ')); m.pose = { blink: 0, wide: .3, look: true, jaw: .62 + .06 * Math.sin(t * 3) };
    if (!this.open && m.pos.x > E.x - 1.4) { this.crack(true); snd.fall(.9); snd.thud(.6, .6, false); snd.creak(.6, .5); this.sway(.7); if (!game.calm) game.punch = Math.max(game.punch, .7); }
    if (u >= 1) { this.fled = true; m.home.copy(m.far); m.pos.copy(m.far); m.base.copy(m.b0); m.q0.copy(this.mq); m.q.copy(this.mq); m.dirty = 2; }
    this.light.g.position.copy(this.inner(.05)); this.light.g.rotation.set(.4, 1, 1.2); this.light.g.visible = true;
  }
  // 7〜10
  deep(dt, t, P, game, hold) {
    { const q = this.lure, e = Math.hypot(q.home.x - P.pos.x, q.home.z - P.pos.z); if (q.state === 'still') q.pose = { blink: e < 6 && !this.up ? 0 : 1, look: e < 6, jaw: .8, wide: .2 }; this.fake.position.copy(V(0, -.10, -.42).multiplyScalar(q.S * .5).applyQuaternion(q.q).add(q.mouthAt())); this.fake.visible = q.state === 'still'; } // 近づくと、目があいている
    const m = this.maw, d = Math.hypot(m.home.x - P.pos.x, m.home.z - P.pos.z), W = this.things;
    if (this.n === 6 && this.sealed < 90) { /* まだ、家で火を食べている */ } else if (this.n === 6 && !this.fled) this.bolt(dt, t, P, game); else if (this.n === 6) { const see = !this.up && d < 7.5 || this.seen; this.seen ||= see; this.gulp -= dt; if (hold === 'maw' && this.gulp < 0) this.next -= dt; if (this.next < 0 && hold === 'maw') { this.gulp = 1.15; this.next = 2.5 + Math.random() * 1.6; } const g = this.gulp > 0; // のどが動いたら、すぐ引く
      this.reach = cl(this.reach + (hold === 'maw' ? dt * .36 : -dt * 2.4)); const u = g ? cl((1.15 - this.gulp) / .8) : 0; m.pose = { blink: g ? .82 + .1 * Math.sin(t * 31) : 1, look: false, jaw: see ? 1.42 * (1 - .22 * this.reach) * (1 - .55 * u * (this.reach > .25 ? 1 : .4)) : .55 }; if (g && this.gulp < .45 && this.reach > .3) { this.reach = 0; this.bite(m, game); }
      else if (this.reach >= 1) { this.reach = 0; W.lighter = null; W.take(this.light); this.step(7); this.retch = 1.6; snd.fire(0, .5, 1.4); this.bump = 1; } this.light.g.position.copy(this.inner(.05)); this.light.g.rotation.set(.4, 1, 1.2); this.light.g.visible = m.w.jaw > .3; }
    else if (this.retch > 0) { this.retch -= dt; m.pose = { blink: .7 + .25 * Math.sin(t * 27), look: false, jaw: 1.45 * Math.min(1, this.retch) * (.85 + .15 * Math.sin(t * 23)) }; } /* 火をのんだ顔は、えずいて、吐く */ else m.pose = { blink: 1, look: false, jaw: this.n > 6 ? .12 : 0 };
    { const a = ease(this.reach), v = m.mouthAt().add(V(0, .05, 0)).sub(P.pos), l = v.length(); this.lean.copy(v.setLength(Math.max(0, l - .12) * a * .93)); }
    // 8 空洞: 火がないと、闇に食われる。途中で風が吹く
    if (this.tun != null) { const k = this.tun / L.l; if (!W.lit && k > .1 && k < .93) this.gloom += dt / (game.calm ? 6 : 4.6); else this.gloom = Math.max(0, this.gloom - dt * 1.5); if (this.n === 7 && k > .52 && !this.wind) this.blow(); if (this.gloom >= 1 && !game.taken) { this.gloom = 0; game.swallow(this.maw); return; } if (this.tun > L.l + .2 && this.n >= 7) this.step(8); } else this.gloom = 0;
    // 9 まぶたを上げる → 10 口があく。自分から入る
    const b = this.big, bd = Math.hypot(b.home.x - P.pos.x, b.home.z - P.pos.z); if (this.n === 8) { this.lid = cl(this.lid + (hold === 'big' ? dt / 3.4 : -dt * .35)); if (hold === 'big' && (this.cr = (this.cr || 0) - dt) < 0) { this.cr = 1.1; snd.creak(0, .2); } b.pose = { blink: 1 - this.lid * .96, look: this.lid > .72, jaw: 0, wide: .3 * this.lid }; if (this.lid >= 1) { this.step(9); this.rise = 0; if (!game.calm) game.jolt(.45); this.sway(.5); } }
    else if (this.n >= 9 && b.state === 'still') { this.rise += dt; b.pose = { blink: 0, look: true, wide: .5, jaw: 1.45 * ease((this.rise - 1.8) / 4) }; if (this.rise > 4 && !game.taken && (hold === 'big' || bd < 3.0)) { this.mouth.day = true; game.taken = b; b.set('reach'); game.grab(b); } } else if (this.n < 8) b.pose = { blink: 1, look: false, jaw: 0 };
  }
  // 光を吐いて、朝になる。食われた所のすぐ外で、目をさます
  wake(P) { this.dawn = 1; this.cp = 3; this.n = 9; const s = this.start, b = this.big; P.pos.set(s.x + L.ux * 1.5, height(s.x + L.ux * 1.5, s.z + L.uz * 1.5) + 1.0, s.z + L.uz * 1.5); P.yaw = Math.atan2(P.pos.x - b.home.x, P.pos.z - b.home.z) + .12; P.pitch = .02; this.P = P; this.lean.set(0, 0, 0); this.night = -1; this.land.night = -1; for (const h of this.heads) if (!h.guard) { h.reset(); h.next = 99; } this.things.lit = false; }
  morning(dt, t, P, game, u) { P.pos.y = damp(P.pos.y, height(P.pos.x, P.pos.z) + 1.6, .9, dt); P.pitch = damp(P.pitch, u > 3 ? .34 : .10, .7, dt); this.big.pose = { blink: 1, jaw: 1.1, look: false }; this.show(dt, t); assign(this.heads); for (const h of this.heads) { h.roll = -1e9; h.next = 99; h.update(dt, t, P, game); } }
  inner(z) { const m = this.maw; return m.mouthAt().add(V(0, -.12, -.55 + z).multiplyScalar(m.S * .5).applyQuaternion(m.q)); }
  // 形を、いまの状態に合わせる
  show(dt, t) {
    this.root.position.set(this.rootAt.x + (this.pull < 1 ? .02 * Math.sin(t * 27) * this.pull : 0), this.rootAt.y - .38 * ease(this.pull), this.rootAt.z); this.root.rotation.z = .015 * Math.sin(t * .8); this.ladder.scale.y = .1 + .9 * ease(this.fall) ** 2; for (const b of this.board) b.m.position.x = (1 - ease(b.s)) * b.w * .98; this.house.position.x = C.x + .012 * this.bump * Math.sin(t * 60);
    { const p = this.cam.position; for (const w of this.wall) w.m.visible = Math.hypot(w.x - p.x, w.z - p.z) < (this.low ? 40 : 60); }
    const l = this.mouth.fl, L2 = this.lampAt, f = 1 + .1 * Math.sin(t * 17) + .06 * Math.sin(t * 39), day = this.n >= 7, mw = this.n === 6 && this.sealed >= 90 && this.maw.w.jaw > .15, B = this.big; this.glass.material.emissiveIntensity = 2.2 * this.lamp * f * (1 - (this.fly || 0));
    const near = this.P && !this.up && Math.hypot(this.P.pos.x - this.lure.home.x, this.P.pos.z - this.lure.home.z) < 15; if (near) { l.color.set(0xff9d4c); l.position.copy(this.lure.mouthAt()).add(V(0, .1, .9)); l.intensity = 3.2 * f; } else if (this.lamp > 0) { l.color.set(0xff9d4c); l.position.copy(L2); if (this.fly > 0) l.position.lerp(this.inner(.35), this.fly); l.intensity = 10 * this.lamp * f * (1 - .75 * (this.fly || 0)); } else if (mw) { l.color.set(0xff9d4c); l.position.copy(this.inner(.35)); l.intensity = 2.6 * f; } else if (day && !this.dawn) { l.color.set(0xffdcaa); l.position.copy(B.pos).add(V(-L.ux, 0, -L.uz).multiplyScalar(3.4)); l.position.y += .9; l.intensity = 2.2 + 5 * this.lid + (this.n >= 9 ? 6 * ease(this.rise / 3) : 0); } else l.intensity = 0;
    const H = this.halo, ey = this.cam.getWorldPosition(V(0, 0, 0)), put = (i, p, s, o) => { if (i > 2 && !this.up) { const n = cl((ey.distanceTo(p) - 1) / 6); o *= .22 + .78 * n; s *= .45 + .55 * n; } /* 近づいても、白くつぶれない */ H[i].visible = o > .01; if (o > .01) { H[i].position.copy(p).addScaledVector(ey.clone().sub(p).normalize(), i > 2 ? Math.min(.9, ey.distanceTo(p) * .4) : 0); /* 顔に切られないよう、手前へ */ H[i].scale.setScalar(s); H[i].material.opacity = o; } }, far = this.up || !this.P ? 0 : cl((Math.hypot(this.P.pos.x - C.x, this.P.pos.z - C.z) - 4) / 8), a = this.lamp * (this.n < 5 ? 1 : 0) * f;
    put(0, V(C.x - HALF - .1, this.top + 1.4, C.z), 1.7, a * far); put(1, V(C.x, this.top + 1.2, C.z + HALF + .1), 2.6, a * far); { const far2 = (v, a, b) => this.P ? cl((Math.hypot(this.P.pos.x - v.x, this.P.pos.z - v.z) - a) / b) : 0, c = V(C.x, this.top + 1.5, C.z + 1), m = this.inner(.5); // 遠くからは、木ごしにもにじんで見える
      if (this.up || !this.P) put(2, c, 12, 0); else if (this.n < 5) put(2, c, 12, a * .42 * far2(c, 15, 9)); else if (mw) put(2, m, 7, .40 * f * far2(m, 8, 8)); else put(2, c, 12, 0); }
    put(7, this.lure.mouthAt().add(V(0, 0, .3)), 2.4, this.up || this.lure.state !== 'still' ? 0 : .8 * f); put(3, mw ? this.inner(.5) : L2, mw ? 1.7 : .8, mw ? .7 * f : this.up && !this.fly ? this.lamp * .5 : 0);
    A.eyes.forEach(([x, y, z, r], i) => put(i ? 6 : 4, V(x, y, z + r * 1.25).multiplyScalar(B.S).applyQuaternion(B.dq).add(B.pos), 1.3 + 2.6 * this.lid, this.n >= 6 && !this.dawn && !this.up && !this.mouth.g.visible ? (.62 + .08 * Math.sin(t * 1.3)) + .3 * this.lid : 0)); // 閉じたまぶたから、光がもれる
    put(5, B.mouthAt(), 4.2, this.n >= 9 && !this.dawn ? .8 * ease((this.rise - 1.8) / 3) : 0);
  }
}
