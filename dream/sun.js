import * as THREE from 'three';
import { crowdHead, tearSkin, sunHead, neck, flap, leaf } from './crowd.js';
import { A, Build, skin, tri } from './assets.js';
import { FIELDS, STAGE, STUMPS, height, pathDist, rng, block, clearAt, Pool, LOOP, wr } from './land.js';
import { Man, TALL } from './woman.js';
import { snd } from './sound.js';
// ステージ2: ひまわり畑。花のふりをした頭が生えていて、みな、ひときわ大きな頭を太陽だと思って見ている。
// 大きな頭には、首から張り出した葉をのぼって届く。もぐと下に落ち、それは自分に同化し、次の太陽にされる。30秒で咲いてしまう。
// 首のない人は、もぐ前は首を取りに来る敵。もいだあとは、太陽を引き取ってくれる唯一の相手。
export const BLOOM = 30, GRAB = 1.5; const WALK = 5, HALT = 1.2, EASE = 5; // 首のない人が歩く・止まる秒数 / ふりきったあと気づかれない秒数
const V = (x, y, z) => new THREE.Vector3(x, y, z), Q = THREE.Quaternion, clamp = THREE.MathUtils.clamp, ang = (a) => Math.atan2(Math.sin(a), Math.cos(a)), ease = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const HM = .24, UPP = V(0, .12, -.88), LAP = V(0, -.09, -.80); // 手に持った頭の大きさ、掲げる所、胸の前（カメラから見た位置）
const HS = .4, NT = 1.95, JOINT = [0, .86, .5]; // 頭の大きさ、首の先の高さ、首から頭の中心まで
export class Sun {
  constructor(scene, cam, low, r) {
    const [cx, cz] = this.c = FIELDS[1].at, q = rng(21); this.cam = cam; this.low = low; this.rim = STAGE.r;
    const lm = tri(A.plaster, A.plaster_n, 1.9, { rough: .7, bump: .8, dirt: .5, side: THREE.DoubleSide }), one = this.one = crowdHead('open', 0), solo = () => { const u = { value: 0 }, m = tearSkin(u); m.u = u; return m; };
    // はじめの場所: 太陽を正面に見る道の上。花はみな背中を向けている
    { let b = 1e9; this.start = V(cx, 0, cz + 33); for (let i = 0; i < 720; i++) { const a = i / 720 * 6.283, x = cx + Math.sin(a) * 33, z = cz + Math.cos(a) * 33, d = pathDist(x, z); if (d < b) { b = d; this.start.set(x, 0, z); } } }
    const near = low ? 18 : 44, n1 = low ? 64 : 220, n2 = low ? 1000 : 2200, cm = tearSkin(), cf = tearSkin(null, true); this.near = near; this.n1 = near + n1; const crowd = (v, l, cap) => { const g = l ? crowdHead(v, l) : v === 'open' ? one.clone() : crowdHead(v, 0); g.setAttribute('iOp', new THREE.InstancedBufferAttribute(new Float32Array(cap), 1)); return new Pool(scene, [[g, l === 2 ? cf : cm]], cap); };
    this.hp = [[0, near], [1, n1], [2, n2]].map(([l, cap]) => ['shut', 'open'].map((v) => crowd(v, l, cap))); this.sp = new Pool(scene, [[neck(false), lm]], near); this.sf = new Pool(scene, [[neck(true), lm]], n1 + n2); this.pools = [this.sp, this.sf, ...this.hp.flat()];
    const gx = cx - 1, gz = cz - 3, sx = this.start.x - gx, sz = this.start.z - gz; this.g0 = V(gx, height(gx, gz), gz); block(gx, gz, .5);
    this.l = []; for (let i = 0; i < 72; i++) for (let j = 0; j < 72; j++) { const x = cx + (i - 35.5) * LOOP / 72 + (q() - .5) * .9, z = cz + (j - 35.5) * LOOP / 72 + (q() - .5) * .9, s = .74 + q() * .4, n = new THREE.Color().setScalar(.75 + q() * .4), w = q(), o = { x, z, x0: x, z0: z, y: height(x, z), s, jy: (q() - .5) * .3, r: q() * 6.28, w, n, yaw: 0, d: 0 }; if (Math.hypot(x - gx, z - gz) < 5 || pathDist(x, z) < 1.5 || Math.hypot(x - this.start.x, z - this.start.z) < 2.2 || w < .1 || !clearAt(x, z, .5)) continue; o.col = block(x, z, .09); o.col.h = o.y + 2.2 * s; /* 投げた物は、首より上なら飛びこえる */ this.l.push(o); }
    // ひときわ大きな一輪
    this.giant = new THREE.Group(); this.gh = new THREE.Group(); { const u = { value: 0 }; this.gm = tearSkin(u, false, true); this.gm.u = u; } this.gf = new THREE.Mesh(sunHead(), this.gm); this.gf.position.set(...JOINT).multiplyScalar(.5); this.gf.scale.setScalar(.5); this.gh.position.set(0, NT, 0); this.gh.add(this.gf); this.giant.add(new THREE.Mesh(neck(false), lm), this.gh); scene.add(this.giant);
    // 足場の葉。らせんにのぼり、いちばん上は顔の正面
    { const g = Math.atan2(sx, sz); this.tree = new THREE.Group(); this.tree.position.copy(this.g0); this.leaves = [[.95, 2.1, 1.5], [2.0, 2.1, 1.45], [3.05, 2.1, 1.4], [4.1, 2.2, 1.45], [5.1, 2.6, 1.5], [6.0, 3.9, 1.9]].map(([y, L, W], i) => { const a = g - (5 - i) * 1.08, r = i === 5 ? 3 : i === 4 ? 1.55 : 1.25, m = new THREE.Mesh(leaf(L, W, i * 1.7 + 1), lm); m.position.y = y; m.rotation.order = 'YXZ'; m.rotation.y = a; this.tree.add(m); return { m, y: this.g0.y + y, a, L, W, r, sag: 0, x: gx + Math.sin(a) * r, z: gz + Math.cos(a) * r }; }); scene.add(this.tree); }
    this.core = new THREE.Mesh(new THREE.SphereGeometry(.17, 20, 14).scale(1, 1.25, .8), new THREE.MeshBasicMaterial({ color: 0xffffff })); this.core.position.set(0, -.78, .3); this.gf.add(this.core);
    { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,238,200,1)'); g.addColorStop(.12, 'rgba(255,205,120,.75)'); g.addColorStop(.4, 'rgba(255,160,60,.2)'); g.addColorStop(1, 'rgba(255,140,40,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); this.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); scene.add(this.halo); }
    // 30秒後に咲く、自分
    this.meM = solo(); this.me = new THREE.Group(); { const h = new THREE.Mesh(one, this.meM); h.position.set(...JOINT).multiplyScalar(HS); h.position.y += NT; h.scale.setScalar(HS); this.me.add(new THREE.Mesh(neck(false), lm), h); } scene.add(this.me); this.gy = Math.atan2(sx, sz); this.sunL = new THREE.PointLight(0xffb45a, 0, 34, 1.1); scene.add(this.sunL);
    this.mm = solo(); this.man = new Man(scene, low, one, this.mm);
    // カメラにつく物: もいだ花、つかむ手、視界のふちの花びら
    this.held = new THREE.Group(); { const h = this.hf = new THREE.Mesh(this.gf.geometry, this.gm); h.frustumCulled = false; this.held.add(h); this.ember = new THREE.Mesh(this.core.geometry, new THREE.MeshBasicMaterial({ color: 0xffffff })); this.ember.position.copy(this.core.position); this.ember.scale.setScalar(1.35); h.add(this.ember); } cam.add(this.held); // 大きな頭そのもの
    this.hands = [-1, 1].map((s) => { const g = new THREE.Group(), h = new THREE.Mesh(this.man.hg, this.man.hm); g.add(h); g.scale.set(s, 1, 1); cam.add(g); return g; });
    { const b = new Build(); b.add(new THREE.CylinderGeometry(.066, .084, .9, 24, 10, true).translate(.008, -.625, .004), 0x4a4640); const g = b.done(), m = tri(A.cloth, A.cloth_n, 5.2, { side: THREE.DoubleSide, dirt: .5, bump: .8 }); this.cuffs = this.hands.map((h) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; h.add(o); return o; }); } // 自分の手のときの、そで
    { this.rN = 40; this.ring = new THREE.InstancedMesh(flap(), tri(A.plaster, A.plaster_n, 1.6, { rough: .75, bump: .9, dirt: .25, side: THREE.DoubleSide }), this.rN); this.ring.frustumCulled = false; cam.add(this.ring); this.rj = Array.from({ length: this.rN }, () => [q(), q(), q()]); }
    this.reset();
  }
  // 曲と環境音を消すとき / 曲を大きくするとき（びっくりあり）
  get mum() { return this.state === 'hunt' && !this.on && !this.hi && (this.gap < 7 || this.ph > 0); }
  get chased() { return !this.on && ['hunt', 'grab'].includes(this.state); }
  // もいだ頭を両手で持っている
  get busy() { return !!this.tear || this.on && this.age < this.wear + .2; }
  // もいだ頭に食われて、真っ暗になる瞬間（始まってからの秒数）
  get wear() { return this.calm ? 2.9 : 1.3; }
  get age() { return this.on ? this.t - this.t0 : 0; }
  // 0〜1: どれだけ太陽になったか
  get k() { return this.on && !this.given ? clamp(this.age / BLOOM, 0, 1) : 0; }
  // 足が根になっていく
  get slow() { const a = this.age; return !this.on || a < 10 ? 1 : a < 20 ? 1 - .035 * (a - 10) : Math.max(.08, .65 - .057 * (a - 20)); }
  reset() {
    this.yn = 6; this.man.nk = 0; this.t = 0; this.t0 = 0; this.on = this.given = this.bloomed = false; this.tear = this.hop = null; this.dim = 0; this.woke = []; this.stun = 0; this.stand = -1; this.vy = this.push = this.dark = 0; this.air = this.hi = false; this.tree.visible = this.gh.visible = true; this.gh.position.y = NT; this.man.bow = 0; this.state = 'roam'; this.st = 0; this.lost = 0; this.hear = null; this.glare = 0; this.fade = 0; this.nx = 0; this.foot = 0; this.want = 0; this.focus = this.fz = 7; this.done = null; this.ease = this.ph = this.pt = 0; this.gap = 99; this.snap = false; this.l.forEach((f) => { f.gone = false; f.tk = f.w * .06; f.awake = f.sway = f.part = 0; f.wait = 0; f.op = 0; f.at = null; f.x = f.x0; f.z = f.z0; f.yaw = Math.atan2(this.g0.x - f.x, this.g0.z - f.z) + f.jy; }); this.aim = V(this.g0.x, this.g0.y + 8, this.g0.z);
    this.giant.position.copy(this.g0); this.giant.rotation.y = this.gy; this.giant.scale.setScalar(3.9); this.giant.visible = true; this.me.visible = false; this.droop = 0; this.gm.u.value = this.meM.u.value = this.mm.u.value = 0; const m = this.man; { const a = Math.atan2(this.start.x - this.c[0], this.start.z - this.c[1]) + (Math.random() < .5 ? 1 : -1) * (1.3 + Math.random() * .9), d = 11 + Math.random() * 6; m.pos.set(this.g0.x + Math.sin(a) * d, 0, this.g0.z + Math.cos(a) * d); } m.up = m.wide = 0; m.near = false; m.bloom.visible = false; m.g.visible = true; m.yaw = Math.random() * 6; this.goal = null; this.held.visible = false; this.ring.visible = false; this.hands.forEach((h) => { h.visible = false; });
  }
  dist(P) { return Math.hypot(wr(this.man.pos.x - P.pos.x), wr(this.man.pos.z - P.pos.z)); }
  // タップ。いちばん上の葉からなら大きな頭をもぐ。それ以外は、とどく葉へのぼる・おりる
  touch(R, P, game) {
    if (this.hop || this.tear || this.state === 'grab') return false; const p = V();
    if (this.stand === 5 && !this.on) { this.gf.getWorldPosition(p); if (Math.sqrt(R.distanceSqToPoint(p)) < 2) { this.tear = { t: 0 }; game.hold(); snd.tear(game.calm ? .45 : .9, game.calm ? 1.4 : 1.1); return true; } }
    let b = -1, m = 1e9; const y = P.pos.y - 1.6; this.leaves.forEach((l, i) => { if (i === this.stand || l.y - y > 1.35 || l.y - y < -1.6 || Math.hypot(l.x - P.pos.x, l.z - P.pos.z) > 2.9) return; for (let k = 1; k < 7; k++) { const r = l.L * k / 7; p.set(this.g0.x + Math.sin(l.a) * r, l.y - .03, this.g0.z + Math.cos(l.a) * r); const d = Math.sqrt(R.distanceSqToPoint(p)); if (d < l.W * .42 && d + p.distanceTo(P.pos) * .3 < m) { m = d + p.distanceTo(P.pos) * .3; b = i; } } });
    if (b < 0) return false; this.climb(b, P); return true;
  }
  climb(i, P) { this.hop = { i, t: 0, x: P.pos.x, y: P.pos.y, z: P.pos.z }; this.stand = -1; this.push = 0; snd.rustle(.5); if (i === 0) this.noise(this.g0.x, this.g0.z, P); }
  // 足もと。葉の上、のぼる途中、落ちる途中、地面。wx, wz は進もうとしている向き
  walk(dt, P, wx, wz, run, game) {
    const p = P.pos, g = height(p.x, p.z) + 1.6, w = Math.hypot(wx, wz); this.hi = p.y - g > 2.6; for (const l of this.leaves) { l.sag = damp(l.sag, this.stand >= 0 && l === this.leaves[this.stand] ? 1 : 0, 5, dt); l.m.rotation.x = l.sag * .045; }
    if (this.tear) return;
    if (this.hop) { const h = this.hop, l = this.leaves[h.i]; h.t += dt / .72; const u = Math.min(1, h.t), o = ease((u - .3) / .7), v = l.y + 1.6 > h.y ? ease(u / .75) : ease((u - .25) / .75); p.set(h.x + (l.x - h.x) * o, h.y + (l.y + 1.6 - h.y) * v - .09 * Math.sin(u * 3.14) ** 2, h.z + (l.z - h.z) * o); if (u >= 1) { this.stand = h.i; this.hop = null; snd.step(false, false); } return; }
    const near = (l, far) => { const dx = l.x - p.x, dz = l.z - p.z, d = Math.hypot(dx, dz) || 1; return w > .4 && d < far && (dx * wx + dz * wz) / d / w > .72; };
    if (this.stand >= 0) { // 歩くだけなら落ちない。走ると飛びおりる
      const l = this.leaves[this.stand], s = Math.sin(l.a), c = Math.cos(l.a), dx = p.x - this.g0.x, dz = p.z - this.g0.z, r = dx * s + dz * c, b = dx * c - dz * s, R = clamp(r, .7, l.L * .86), B = clamp(b, -l.W * .36, l.W * .36); if (R !== r || B !== b) { if (run && w > .5) { this.stand = -1; this.air = true; this.vy = 0; return; } p.x = this.g0.x + s * R + c * B; p.z = this.g0.z + c * R - s * B; }
      p.y = damp(p.y, l.y + 1.6 - l.sag * R * .045, 14, dt); const n = this.leaves[this.stand + 1]; if (n && near(n, 3.2)) { this.push += dt; if (this.push > .22) this.climb(this.stand + 1, P); } else this.push = 0; return;
    }
    if (this.air || p.y > g + .5) { this.air = true; this.vy -= 9.8 * dt; p.y += this.vy * dt; if (p.y <= g) { p.y = g; if (this.vy < -4) { snd.thud(0, game.calm ? .3 : .7, false); this.noise(p.x, p.z, P); } this.air = false; this.vy = 0; } return; }
    p.y = damp(p.y, g, 10, dt); if (near(this.leaves[0], 1.7)) { this.push += dt; if (this.push > .22) this.climb(0, P); } else this.push = 0;
  }
  // 首をねじ切る → 両手で掲げる → 暗転 → 下で、その頭を持っている → 頭が食いついてくる
  torn(dt, P, game) {
    const q = this.tear, C = game.calm, t = q.t += dt, A = C ? 1.4 : 1.1, B = A + (C ? 3 : 2.5), E = B + .45, Z = E + (C ? 1.9 : 1.5), turn = (y, p, k) => { k = 1 - Math.exp(-k * dt); P.yaw += ang(y - P.yaw) * k; P.pitch += (p - P.pitch) * k; };
    if (t < A) { const u = t / A, h = this.gf.getWorldPosition(V()); this.gm.u.value = u; this.tug = Math.sin(t * (C ? 5 : 17)) * .16 * u; turn(Math.atan2(P.pos.x - h.x, P.pos.z - h.z), Math.atan2(h.y - .7 - P.pos.y, Math.hypot(h.x - P.pos.x, h.z - P.pos.z)), 5); if (!C) game.punch = Math.max(game.punch, .35 * u); }
    else if (!q.off) { q.off = true; this.tug = 0; if (!C) { game.punch = .6; navigator.vibrate?.(60); } snd.rip(C ? .45 : .9); this.gf.updateWorldMatrix(true, false); this.cam.updateMatrixWorld(); const m = this.cam.matrixWorld.clone().invert().multiply(this.gf.matrixWorld); q.p = V(); q.r = new Q(); q.s = V(); m.decompose(q.p, q.r, q.s); this.gh.visible = false; }
    if (q.off && !q.down) { // もいだ頭が手におさまり、両手で高く掲げる。口の光が消えて、真っ暗になる
      const u = ease((t - A) / (C ? 1.1 : .8)), w = ease((t - A - .35) / .7); turn(P.yaw, .42, 3); this.held.position.copy(q.p).lerp(UPP, u); this.held.position.y += .012 * Math.sin(t * 2.1) * u; this.held.quaternion.copy(q.r).slerp(new Q().setFromEuler(new THREE.Euler(.30, 0, .03 * Math.sin(t * 1.3))), u); this.held.scale.setScalar(q.s.x + (HM - q.s.x) * u); q.L = 1 - ease((t - B + .9) / .7); this.grip(w); }
    this.dark = q.down ? 1 - ease((t - E) / .5) : ease((t - B + .25) / .25);
    if (t >= E && !q.down) { q.down = true; q.L = 0; this.stand = -1; const a = this.gy, p = P.pos; p.set(this.g0.x + Math.sin(a) * 3.6, 0, this.g0.z + Math.cos(a) * 3.6); p.y = height(p.x, p.z) + 1.6; P.yaw = a + Math.PI; P.pitch = -.12; snd.thud(0, C ? .25 : .8, false);
      // 太陽を見失って、みな、あらぬほうを向いている。首のない人は少し離れたところ
      this.l.forEach((f) => { f.wait = 99; f.yaw = Math.atan2(f.x - p.x, f.z - p.z) + (f.w - .5) * 1.6; }); const b = a + (Math.random() < .5 ? 1 : -1) * (.7 + Math.random() * .8), d = 23.5 + Math.random() * 2.5; this.man.pos.set(p.x + Math.sin(b) * d, 0, p.z + Math.cos(b) * d); this.man.yaw = b + Math.PI; }
    if (q.down) { this.held.position.copy(LAP); this.held.position.y += .008 * Math.sin(t * 2.1); this.held.scale.setScalar(HM); this.held.rotation.set(-.42, 0, 0); this.grip(1); }
    if (t >= Z) { this.tear = null; this.dark = 0; game.go(); this.begin(P, game); }
  }
  // 自分の両手で、頭を左右からはさんで持つ。腕は、手前（画面の下のすみの外にある肩）から前へのびる。w: 0 は手を引いたところ
  // at, k, sp: 頭が手から抜けたあと、手だけをその場に残すときの位置、大きさ、ひらき
  grip(w, at = this.held.position, k = this.held.scale.x / HM, sp = 0) { const h = { position: at }; this.hands.forEach((o, i) => { const q = i ? 1 : -1, z = V(-q, 0, .12), y = V(), x = V(), sh = V(q * .50, -.44, -.02); o.visible = w > .01; this.cuffs[i].visible = true; o.position.set(h.position.x + q * (.162 + sp) * k, h.position.y - .03 * k, h.position.z + .10 * k).lerp(sh, .6 * (1 - w)); y.copy(o.position).sub(sh).normalize(); z.addScaledVector(y, -z.dot(y)).normalize(); x.crossVectors(y, z); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); }); }
  // ここから30秒
  begin(P, game) {
    this.on = true; this.bit = this.leapt = this.leapS = this.hit = false; this.t0 = this.t; const C = game.calm; this.calm = C; this.l.forEach((o) => { o.d = Math.hypot(o.x - P.pos.x, o.z - P.pos.z); o.wait = C ? this.wear + o.d * .05 + o.w * .8 : 99; }); this.late = this.wear + .1; this.snap = !C; this.pace = clamp((this.dist(P) - 4) / 32, .5, 1.9); this.state = 'come'; this.st = 0;
  }
  noise(x, z, P) { if (this.on || this.tear || this.dim > 0 || this.state === 'grab') return; const m = this.man.pos; if (Math.hypot(m.x - x, m.z - z) < 26 && !(this.state === 'hunt' && this.dist(P) < 5)) { this.state = 'seek'; this.goal = V(x, 0, z); this.st = 0; } }
  // 投げた物が当たったか。首のない人、大きな頭、そこら辺の頭
  struck(o, P, game) { if (this.hitMan(o, P)) return true; if (this.given || this.bloomed || this.tear || this.state === 'grab') return false; const a = V(), q = V(), e = o.v.clone().multiplyScalar(.034), l2 = e.lengthSq() || 1, d = (c) => q.copy(o.p).sub(e).addScaledVector(e, clamp(a.copy(c).sub(o.p).add(e).dot(e) / l2, 0, 1)).distanceTo(c);
    if (!this.on && d(this.gf.getWorldPosition(V())) < 1.9) { this.dusk(P, game); return true; }
    for (const f of this.l) if (f.at && !f.gone && Math.abs(f.x - o.p.x) + Math.abs(f.z - o.p.z) < 2.5 && d(f.at) < .44 * f.s + .04) { f.sway = 1; this.wake(f, P, game); return true; } return false; }
  // そこら辺の頭が目を覚まして泣く。首のない人は泣き声のほうへ行く。30秒のあいだなら、足を速めて来る
  wake(f, P, game) { const go = (o, d) => { if (!(o.awake > 0)) { o.awake = 9; o.due = d; this.woke.push(o); } }; go(f, 0); f.awake = 9; f.due = 0; if (this.on) { this.pace = Math.min(2.4, this.pace + .5); return; } for (const o of this.l) if (o !== f && Math.hypot(o.x - f.x, o.z - f.z) < 2.6 && o.w > .35) go(o, .5 + o.w); if (this.dim > 0 || this.hi && this.state === 'hunt') return; this.state = 'seek'; this.goal = V(f.x, 0, f.z); this.st = 0; }
  // 大きな頭に当てると、光が消えて畑が陰り、みなが投げた人を見る
  dusk(P, game) { const C = game.calm; if (this.dim <= 0) { this.late = C ? .9 : .55; this.l.forEach((o) => { o.d = Math.hypot(o.x - P.pos.x, o.z - P.pos.z); o.wait = C ? .8 + o.d * .05 + o.w * .8 : .55 + o.d * .012; }); } this.dim = 9; this.state = 'hunt'; this.st = this.lost = 0; }
  hitMan(o, P) { const m = this.man; if (this.state === 'grab' || this.given || Math.hypot(o.p.x - m.pos.x, o.p.z - m.pos.z) > .5 || o.p.y - m.g.position.y > 3.3) return false; this.stun = 1; if (!this.on) { this.state = 'hunt'; this.st = this.lost = 0; } return true; }
  update(dt, t, P, game) {
    this.t += dt; this.st += dt; if (this.tear) this.torn(dt, P, game); this.calm = game.calm; const m = this.man, C = game.calm, D = this.dist(P), pan = game.pan(m.pos.x, m.pos.z); this.want = 0; this.stun = Math.max(0, (this.stun || 0) - dt);
    this.gap = D; this.ease = Math.max(0, this.ease - dt);
    // びっくりあり: 頭をかぶって目の前が真っ暗になった、その一瞬で、全部の頭がこちらを向いている
    if (this.snap && this.age >= this.wear) { this.snap = false; this.l.forEach((f) => { f.wait = 0; f.yaw = Math.atan2(P.pos.x - f.x, P.pos.z - f.z) + f.jy * .25; }); }
    // 花が、いっせいにこちらを見る
    if ((this.on || this.dim > 0) && this.late > 0 && (this.late -= dt) <= 0) { if (!C) { game.punch = 1; navigator.vibrate?.([40, 30, 160]); } }
    this.woke = this.woke.filter((f) => { if (f.due > 0) { f.due -= dt; return true; } const n = f.awake; f.awake -= dt; return f.awake > 0; });
    if (this.dim > 0 && !this.on) { this.dim = this.tear ? 0 : this.dim - dt; this.lost = 0; if (this.dim > 0) this.aim.copy(P.pos); else { this.aim.set(this.g0.x, this.g0.y + 8, this.g0.z); this.l.forEach((f) => { f.wait = f.w * 1.2; }); } }
    if (!this.on && !this.tear) { this.gm.u.value = clamp(this.gm.u.value + dt * (this.dim > 0 ? .4 : -.25), 0, 1); this.dark = damp(this.dark, this.dim > 0 && this.dim < 8.7 ? (C ? .32 : .5) : 0, 4, dt); }
    if (this.on && !this.given && this.state !== 'grab') { this.aim.copy(P.pos); if (this.age >= BLOOM) return 'bloom'; }
    m.pos.x = P.pos.x + wr(m.pos.x - P.pos.x); m.pos.z = P.pos.z + wr(m.pos.z - P.pos.z); if (this.goal) { this.goal.x = m.pos.x + wr(this.goal.x - m.pos.x); this.goal.z = m.pos.z + wr(this.goal.z - m.pos.z); } // くり返す畑では、いちばん近い所にいるものとして扱う
    let sp = 0, to = null, up = 0; const S = this.state;
    if (this.tear) sp = 0; else if (S === 'roam') { if (!this.goal || Math.hypot(this.goal.x - m.pos.x, this.goal.z - m.pos.z) < 1.5 || this.st > 25) { this.st = 0; const far = Math.hypot(this.g0.x - P.pos.x, this.g0.z - P.pos.z) > 13; for (let i = 0; i < 40; i++) { const a = Math.random() * 6.283, d = far ? 8 + Math.random() * 9 : 4 + Math.random() * 16, x = this.g0.x + Math.sin(a) * d, z = this.g0.z + Math.cos(a) * d, e = Math.hypot(x - P.pos.x, z - P.pos.z); if (far || e > (C ? 8 : 4) && e < 17) { this.goal = V(x, 0, z); break; } } } to = this.goal; sp = C ? .8 : .95; }
    // 手がかり: ときどき立ちどまり、光る大きな頭へ両手をのばしてから、頭があったはずの所をさぐる
    if (S === 'roam' && !this.tear) { this.yn -= dt; if (this.yn < 0) { to = this.g0; sp = 0; this.st = Math.min(this.st, 20); up = this.yn > -2.4 ? .95 : 0; if (this.yn < -5) this.yn = Math.max(4, 11 - game.fails * 1.5); } } m.nk = damp(m.nk, S === 'roam' && this.yn < -2.4 ? 1 : 0, 4, dt);
    if (this.tear) sp = 0; else if (S === 'seek') { to = this.goal; sp = C ? 1.2 : 1.8; if (Math.hypot(to.x - m.pos.x, to.z - m.pos.z) < 1) { sp = 0; if (this.st > 9) { this.state = 'roam'; this.goal = null; } } else this.st = Math.min(this.st, 6); }
    else if (S === 'hunt') { to = P.pos; sp = C ? 1.7 : 3.1; up = ease(1 - (D - 2) / 6); if (this.hi && D < 1.5) sp = 0;
      // びっくりあり: 長く歩く → ぴたりと止まる → 急に走って、つかまえに来る
      if (!C && !this.hi) { this.pt += dt; if (this.stun > 0) this.ph = this.pt = 0; if (this.ph === 0 && (this.pt > WALK || D < 2.6) || this.ph === 1 && this.pt > HALT) { this.ph++; this.pt = 0; } sp = [1.5, 0, 7.6][this.ph]; if (this.ph === 1) up = 0; } else this.ph = this.pt = 0;
      this.want = .35 + .65 * clamp(1 - D / 14, 0, 1); if (this.hi || D > (game.lit ? 24 : P.speed > 3 ? 17 : 11)) this.lost += dt; else this.lost = 0; if (this.lost > (this.hi ? 7 : 2)) { this.state = 'roam'; this.goal = null; this.st = 0; if (!C) { this.ease = EASE; const a = Math.atan2(m.pos.x - P.pos.x, m.pos.z - P.pos.z); this.goal = V(m.pos.x + Math.sin(a) * 16, 0, m.pos.z + Math.cos(a) * 16); } } } // ふりきると、しばらくは気づかれない
    else if (S === 'come') { to = P.pos; sp = this.age < this.wear + .1 || this.hi && D < 1.5 ? 0 : this.pace; up = ease(1 - (D - 1.5) / 5); this.want = .25 + .5 * this.k; }
    // 足音と明かりに気づく
    if (!this.tear && !this.hi && (S === 'roam' || S === 'seek')) { const ear = (P.speed > 3 ? 14 : P.speed > .5 ? 5 : 2.6) + (game.lit ? 7 : 0); if (D < ear && !this.ease) { this.state = 'hunt'; this.st = this.lost = 0; } this.want = Math.max(this.want, .5 * clamp(1 - D / 15, 0, 1)); }
    if (this.state !== 'hunt') this.ph = this.pt = 0;
    if (this.stun > 0) sp = 0; if (to && S !== 'grab') { const dx = wr(to.x - m.pos.x), dz = wr(to.z - m.pos.z), l = Math.hypot(dx, dz) || 1; m.yaw += ang(Math.atan2(dx, dz) - m.yaw) * (1 - Math.exp(-3 * dt)); const s = Math.min(sp * dt, l); m.pos.x += dx / l * s; m.pos.z += dz / l * s; m.walk += s; }
    m.up = damp(m.up, up, 4, dt); if (S !== 'grab' && !this.tear && !this.hi && D < 1.25 && this.stun <= 0 && !(this.on && this.age < this.wear + .1)) this.grab(P, game);
    if (this.state === 'grab') this.hold(dt, t, P, game);
    this.fx(dt, t, P, game); this.look(dt, t, P, C); { const w = m.pose(dt, t); if (w && this.state !== 'grab') { snd.tread(pan, (.6 + .6 * w) * clamp(1.15 - D / 26, .05, 1) * (C ? .65 : 1)); if (!this.hi) game.punch = Math.max(game.punch, w * (C ? .12 : .34) * clamp(1 - D / 11, 0, 1) ** 1.5); } } // 近いほど、一歩ごとに地面がゆれる
    this.focus = this.state === 'grab' ? 1.5 : D < 12 && (m.pos.x - P.pos.x) * P.fwd.x + (m.pos.z - P.pos.z) * P.fwd.z > 0 && !this.hi ? Math.max(1.6, D) : this.stand > 3 && (this.g0.x - P.pos.x) * P.fwd.x + (this.g0.z - P.pos.z) * P.fwd.z > 0 ? 1.9 : this.stand >= 0 && P.pitch < .5 && this.leaves.some((l, i) => Math.abs(i - this.stand) === 1 && (l.x - P.pos.x) * P.fwd.x + (l.z - P.pos.z) * P.fwd.z > .6 * Math.hypot(l.x - P.pos.x, l.z - P.pos.z)) ? 2.3 : this.fz; return this.done;
  }
  grab(P, game) { this.state = 'grab'; this.st = 0; this.hop = null; this.stand = -1; game.hold(); if (!game.calm) game.jolt(); this.side = Math.atan2(this.man.pos.x - P.pos.x, this.man.pos.z - P.pos.z); }
  // つかまれた。太陽なら引き取ってもらえる。ただの人なら、自分の首を取られる
  hold(dt, t, P, game) {
    const m = this.man, C = game.calm, s = this.st, T = GRAB, inn = C ? ease(s / .9) : 1 - (1 - Math.min(1, s / .07)) ** 3, D0 = C ? 1.15 : 1.5, far = this.on && s > T ? D0 + (2.65 - D0) * ease((s - T) / .9) : D0; m.bow = damp(m.bow || 0, !C && !(this.on && s > T - .5) ? 1 : 0, s < T - .5 ? 22 : 6, dt); // びっくりあり: 腰を折って、首の切り口を顔に突きつける
    const x = P.pos.x + Math.sin(this.side) * far, z = P.pos.z + Math.cos(this.side) * far, k = 1 - Math.exp(-(C ? 9 : 25) * dt); m.pos.x += (x - m.pos.x) * k; m.pos.z += (z - m.pos.z) * k; m.yaw += ang(this.side + Math.PI - m.yaw) * k;
    const a = ang(Math.atan2(-Math.sin(this.side), -Math.cos(this.side)) - P.yaw); P.yaw += clamp(a * (1 - Math.exp(-(C ? 5 : 32) * dt)), -(C ? 6 : 40) * dt, (C ? 6 : 40) * dt); P.pitch += ((s > T ? .5 : .62) - P.pitch) * (1 - Math.exp(-(C ? 6 : 20) * dt)); this.want = this.given ? 0 : .9;
    const out = this.on ? ease((s - T) / .5) : 0; this.hands.forEach((h, i) => { h.visible = this.on && out < 1; /* かぶる前は、目の前に手を出さない */ this.cuffs[i].visible = false; const q = i ? 1 : -1, f = Math.tan(this.cam.fov * Math.PI / 360) * .4, w = Math.min(.3, f * this.cam.aspect), tw = s > T - .45 ? .012 * Math.sin(s * 60) * (C ? .3 : 1) : 0; h.position.set(q * (w * .98 + .35 * (1 - inn) + out * .3) + tw, -.1 - .3 * (1 - inn) - out * .35 + tw, -.4); h.rotation.set(-.3, q * -1.1, q * (.75 - .2 * (1 - inn))); });
    m.near = this.on && out < 1; const put = out > 0 && s < T + 1.7; m.up = damp(m.up, put ? .95 : this.given ? 0 : .7, 9, dt); m.wide = damp(m.wide || 0, put ? 1 : 0, 9, dt);
    if (!this.on) { if (s >= (C ? T : .85) && !this.done) { this.done = 'lost'; } return; }
    if (s >= T && !this.given) { this.given = true; m.bloom.visible = true; this.l.forEach((f) => { f.wait = 1.1 + (C ? f.w * .8 : f.w * .25); }); this.rang = false; }
    if (this.given) { const u = ease((s - T - .2) / 1); m.bloom.position.set(.02 * u, 2.4 + .62 * u, .1 + .5 * (1 - u)); this.aim.set(m.pos.x, m.g.position.y + 3.5, m.pos.z); if (s > T + 1.1 && !this.rang) { this.rang = true; } this.mm.u.value = clamp((s - T - 1) / 2.6, 0, 1); if (s > T + 4) this.done = 'clear'; }
  }
  fx(dt, t, P, game) { // 同化の見え方。数字は出さない
    const a = this.age, h = this.held; this.shut = this.on && !this.given ? 1 - clamp((Math.abs(a - this.wear) - (this.calm ? .1 : .2)) / (this.calm ? .3 : .05), 0, 1) : this.dark; const eat = this.on && !this.given && a < this.wear; h.visible = !!this.tear?.off || eat; this.ember.material.color.setRGB(7, 4.2, 1.5).multiplyScalar(this.tear?.L ?? 0).addScalar(.004); /* 消えたあとは、まっ暗な口の中 */ this.hf.morphTargetInfluences[0] = 1.0 + .05 * Math.sin(t * 1.9);
    if (eat) { // 手の中の頭が、勝手にふるえて口を開け、手をふりほどいて飛び上がり、こちらの頭へかぶさりに来る。手は、その場に取り残される
      const C = this.calm, W = this.wear, T1 = C ? .9 : .38, T2 = C ? 1.5 : .56, T3 = C ? 1.75 : .80, T4 = W - (C ? .15 : .2), sh = ease(a / T1), up = C ? ease((a - T1) / (T2 - T1)) : 1 - (1 - clamp((a - T1) / (T2 - T1), 0, 1)) ** 3, u = clamp((a - T3) / (T4 - T3), 0, 1) ** 2, k = HM * (1 + .9 * u), jit = (C ? .3 : 1) * sh * (1 - up), e = new THREE.Euler(-.42 + .30 * sh * .4 + .22 * up + .08 * u, .10 * Math.sin(a * 47) * jit, .11 * Math.sin(a * 61) * jit); this.hf.morphTargetInfluences[0] = 1.0 + .3 * sh + .55 * up; h.scale.setScalar(k); h.rotation.copy(e);
      const m = this.core.position, from = m.clone().multiplyScalar(HM).applyEuler(new THREE.Euler(-.42, 0, 0)).add(LAP), hov = V(0, .10, -1.02), q = from.clone().lerp(hov, up); q.y += .10 * Math.sin(up * 3.14) + .02 * sh; q.x += .012 * Math.sin(a * 53) * jit; const v = 1 - (1 - u) ** 3; h.position.set(q.x * (1 - v), q.y * (1 - v) - .01 * v, q.z + (-.27 - q.z) * u).sub(m.clone().multiplyScalar(k).applyEuler(e));
      const at = LAP.clone(); at.y += .015 * jit * Math.sin(a * 53) + .03 * up; this.grip(1 - ease((a - T2) / (T4 - T2)), at, 1, .10 * up); if (!this.bit && a > .02) { this.bit = true; snd.tear(C ? .12 : .3, T1); } if (!this.leapS && a > T1) { this.leapS = true; snd.engulf(C ? .5 : 1, W - .12 - T1); } if (!C && a > T1 && !this.leapt) { this.leapt = true; game.jolt(1.1); } if (!C && a > T4 && !this.hit) { this.hit = true; game.jolt(1.2); } }
    else if (!this.tear && this.state !== 'grab') this.hands.forEach((o) => { o.visible = false; });
    this.glare = damp(this.glare, this.given ? 0 : this.k, this.given ? 3.5 : 4, dt); const c = this.cam, g = this.glare, R = this.ring; R.visible = this.on && g > .005 && a > this.wear; if (!R.visible) return;
    const H = Math.tan(c.fov * Math.PI / 360) * .36, W = H * c.aspect, M = new THREE.Matrix4(), q = new Q(), e = new THREE.Euler(), s = V(), p = V(), n = Math.min(W, H), gr = clamp((a - 1.4) * 1.5, 0, 1), fall = this.given ? ease((this.st - GRAB) / .8) : 0;
    for (let i = 0; i < this.rN; i++) { const [j, l, w] = this.rj[i], an = i * 2.39996 + j * .3, ca = Math.cos(an), sa = Math.sin(an), L = n * (.12 + g * .3 + 1.0 * Math.max(0, g - .42) * (1 + .5 * W / H * Math.abs(ca))) * (.75 + .5 * l) * gr, sq = Math.max(Math.abs(ca), Math.abs(sa)), bx = ca / sq * W * 1.05, by = sa / sq * H * 1.05; p.set(bx, by - fall * (.3 + j * .4), -.36 - i * .0006); e.set(.12 * Math.sin(t * 1.1 + i) - .12, 0, Math.atan2(-bx * -1, -by) + .3 * (w - .5) + .04 * Math.sin(t * .9 + i * 2) + fall * (w - .5) * 4); s.set(n * (.55 + .4 * w) * (.5 + g), L, n * .5); M.compose(p, q.setFromEuler(e), s); R.setMatrixAt(i, M); }
    R.instanceMatrix.needsUpdate = true;
  }
  look(dt, t, P, C, all) { // 花の群れ
    const M = this.M ||= new THREE.Matrix4(), q = this.q ||= new Q(), e = this.e ||= new THREE.Euler(), a = this.a ||= V(), b = this.b ||= V(), A0 = this.aim, on = this.on && !this.given, mp = this.man.pos, cx = this.cam.position.x, cz = this.cam.position.z; this.pools.forEach((p) => p.begin()); this.fz = 7;
    const gaze = on || this.dim > 0, fk = gaze ? (C ? 1.7 : 11) : this.given ? (C ? 1.7 : 6) : 1.2, turn = (f, dt) => { // 向きと涙は、画面の外の頭も進めておく
      const wk = f.wk = f.awake > 0 && !(f.due > 0) && !this.given, A1 = wk ? P.pos : A0, ax = f.ax = wr(A1.x - f.x), az = f.az = wr(A1.z - f.z); f.sway = Math.max(0, (f.sway || 0) - dt * .7); if (f.wait > 0 && !wk) f.wait -= dt; else f.yaw += ang(Math.atan2(ax, az) + f.jy * (gaze || wk ? .25 : 1) - f.yaw) * (1 - Math.exp(-(wk ? (C ? 1.7 : 9) : fk) * (.7 + f.w * .6) * dt)); f.up = wk || f.wait <= 0 && (gaze || this.given); if (f.up && !this.given) f.op = Math.min(1, f.op + dt * (C ? .22 : .55) * (.6 + f.w * .8)); else if (!on && !this.given) f.op = Math.max(0, f.op - dt * .3); };
    const vis = [], fl = Math.hypot(P.fwd.x, P.fwd.z) || 1; this.cam.updateMatrixWorld(); const FR = (this.fr ||= new THREE.Frustum()).setFromProjectionMatrix(M.multiplyMatrices(this.cam.projectionMatrix, this.cam.matrixWorldInverse)), S = this.sph ||= new THREE.Sphere(); for (const f of this.l) { f.x = cx + wr(f.x0 - cx); f.z = cz + wr(f.z0 - cz); f.d = Math.hypot(f.x - cx, f.z - cz); if (f.d < 58 && !f.gone) { if (f.d < 22) turn(f, dt); else if ((f.tk = (f.tk || 0) + dt) > .06) { turn(f, f.tk); f.tk = 0; } /* 遠い頭は、まとめて動かして軽くする */ S.center.set(f.x, f.y + 1.3 * f.s, f.z); S.radius = 1.9 + f.d * .08; if (f.d < 14 || FR.intersectsSphere(S)) vis.push(f); } if (f.d < 6 && ((f.x - cx) * P.fwd.x + (f.z - cz) * P.fwd.z) / fl > f.d * .965) this.fz = Math.min(this.fz, Math.max(1, f.d)); } vis.sort((x, y) => x.d - y.d);
    vis.forEach((f, i) => { const n = i < this.near; const A1 = f.wk ? P.pos : A0, up = f.up, da = Math.max(.6, Math.hypot(f.ax, f.az)), hy = f.y + 2.3 * f.s, sw = Math.sin(t * .8 + f.x0 * .4 + f.z0 * .3) * .03 + Math.sin(f.sway * 22) * f.sway ** 2 * .16; let bx = 0, bz = 0; { const dx = f.x - mp.x, dz = f.z - mp.z, d = Math.hypot(dx, dz); if (d < 1.3 && d > .01) { const k = (1.3 - d) * .5 / d; bx = dx * k; bz = dz * k; } } { const dx = f.x - P.pos.x, dz = f.z - P.pos.z, d = Math.hypot(dx, dz); if (d < 1.25 && d > .01 && P.pos.y - f.y < 3) { const k = (1.25 - d) * .62 / d; bx += dx * k; bz += dz * k; } // 通る人から、首をしならせてよける
        let g = 0; if (this.state === 'grab' && !this.bloomed) { const sx = Math.sin(this.side), sz = Math.cos(this.side), u = clamp(dx * sx + dz * sz, 0, 3.4), n = dx * sz - dz * sx; if (Math.hypot(dx - sx * u, dz - sz * u) < 1.3) { g = 1; f.ps = n < 0 ? -1 : 1; } } f.part = damp(f.part || 0, g, 7, dt); if (f.part > .01) { bx += Math.cos(this.side) * f.ps * f.part * .72; bz -= Math.sin(this.side) * f.ps * f.part * .72; } }
      if (on) { const k = .16 * this.k * clamp(3 / da, 0, 1); bx += f.ax / da * k; bz += f.az / da * k; }
      // 茎を傾け、その先に花をつける
      const tx = sw + bz, tz = sw * .6 - bx, l = n ? 0 : i < this.n1 ? 1 : 2; M.compose(a.set(f.x, f.y, f.z), q.setFromEuler(e.set(tx, f.r, tz, 'XZY')), b.setScalar(f.s)); (n ? this.sp : this.sf).put(M, f.n);
      const s = f.s * HS; a.set(0, NT, 0).applyMatrix4(M); const pit = clamp(Math.atan2(a.y + .3 - A1.y, da), -.6, .7), sy = 1 + .2 * Math.sin(f.r * 5) ** 2; q.setFromEuler(e.set(pit + sw * 2, f.yaw, Math.sin(f.r) * .22 + (on ? .05 * Math.sin(t * 1.4 + f.r) : 0), 'YXZ')); b.set(...JOINT).multiplyScalar(s).applyQuaternion(q); a.add(b); (f.at ||= V()).copy(a); M.compose(a, q, b.set(s * (.92 + .14 * f.w), s * sy, s)); const pool = this.hp[l][up && !this.given ? 1 : 0]; pool.m[0].geometry.attributes.iOp.array[Math.min(pool.n, pool.cap - 1)] = f.op; pool.put(M, f.n); });
    this.pools.forEach((p) => p.end()); for (const l of this.hp) for (const p of l) p.m[0].geometry.attributes.iOp.needsUpdate = true;
    this.droop = damp(this.droop, (this.on || this.tear?.off || this.dim > 0) && !this.bloomed ? 1 : 0, C ? .8 : 1.6, dt); const d = this.droop, G = this.gh; G.rotation.set(.22 + d + .02 * Math.sin(t * .7), .06 * Math.sin(t * .23), .05 * Math.sin(t * .31) + (this.tug || 0)); this.gf.morphTargetInfluences[0] = 1.25 * (1 - d) + .03 * Math.sin(t * 1.9); const lit = (1 - d) * (1 + .06 * Math.sin(t * 2.3)); this.core.visible = d < .97; this.core.material.color.setRGB(7 * lit, 4.2 * lit, 1.5 * lit);
    // 光: 大きな頭の口から。引き取ったあとは、その人の顔から。咲いたあとは、自分から
    const gv = this.given ? ease((this.st - GRAB - 1.2) / .8) : 0, H = this.halo; let I = lit, z = 9, y = this.giant.rotation.y, o = 1.5; if (this.bloomed) { a.set(this.spot.x, this.spot.y + 2.35 * 1.5, this.spot.z); y = this.ba; I = 1; z = 3.4; o = .55; } else if (gv > 0) { a.set(mp.x, this.man.g.position.y + 3.02 * TALL, mp.z); y = this.man.yaw; I = gv; z = 3; o = .5; } else if (this.tear?.off) { this.held.getWorldPosition(a); I = this.tear.L * .16; z = 1.3; o = .02; } else { this.core.getWorldPosition(a); const n = clamp((a.distanceTo(this.cam.position) - 3.5) / 7, 0, 1); o = .2 + 1.3 * n; z = 1.8 + 7.2 * n; I *= .4 + .6 * n; } H.position.set(a.x + Math.sin(y) * o, a.y, a.z + Math.cos(y) * o); H.scale.setScalar(z); if (!this.bloomed && !this.tear?.off) I *= 1 - ease((a.distanceTo(this.cam.position) - 30) / 27); /* 遠ければ、光もうすれて消える */ H.visible = I > .02; H.material.color.setRGB(.9 * I, .75 * I, .55 * I); this.sunL.position.set(a.x + Math.sin(y) * (o + 1.2), a.y + .2, a.z + Math.cos(y) * (o + 1.2)); this.sunL.intensity = (this.tear?.off ? 3 : this.bloomed || gv > 0 ? 6 : 16) * I;
  }
  // 30秒たった。畑の真ん中に、自分が咲いている
  bloom(P) { this.bloomed = true; this.meM.u.value = 1; this.me.visible = true; this.giant.visible = this.tree.visible = false; const y = height(P.pos.x, P.pos.z), a = P.yaw + Math.PI; this.me.position.set(P.pos.x, y, P.pos.z); this.me.rotation.y = a; this.me.scale.setScalar(1.5); this.aim.set(P.pos.x, y + 4, P.pos.z); this.held.visible = this.ring.visible = false; this.spot = V(P.pos.x, y, P.pos.z); this.ba = a; { const dx = Math.sin(a + .25), dz = Math.cos(a + .25); this.l.forEach((f) => { const x = f.x - P.pos.x, z = f.z - P.pos.z, u = clamp(x * dx + z * dz, 0, 5.2); f.gone = Math.hypot(x - dx * u, z - dz * u) < 1.15; }); } this.man.g.visible = false; }
  bloomView(dt, t, u, cam, P, C) { const a = this.ba + .25 + u * .05, d = 4.6 - u * .25; cam.position.set(this.spot.x + Math.sin(a) * d, this.spot.y + 2.5, this.spot.z + Math.cos(a) * d); cam.lookAt(this.spot.x, this.spot.y + 3.1, this.spot.z); cam.fov = 56; cam.updateProjectionMatrix(); this.look(dt, t, P, C); }
}
