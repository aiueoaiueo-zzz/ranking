import * as THREE from 'three';
import { A, eyeMat } from './assets.js';
import { flesh } from './flesh.js';
import { height, BOUGH } from './land.js';
import { snd } from './sound.js';
// 森: 枝からぶら下がって実る逆さの顔。その場から動かず、ときどき目を開け閉めする。
// 怒らせる・外へ出ようとする・運が悪い（10秒ごとに1%）と、目を見開き、枝を伸ばして食べに来る。
export const RANGE = 11;
export const SIZE = 1.75;
let RS = 26, SEG = 64; const V = (x, y, z) => new THREE.Vector3(x, y, z), NECK = V(0, -.86, -.27);
let mEye, gEye, lite = false; const mDark = new THREE.MeshStandardMaterial({ color: 0x050303, roughness: 1, envMapIntensity: .2 }); export const MOUTH = V(0, -.6, .5), JAW = 1.45; /* 開いた口の中心（頭の座標） */ const pool = [];
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
class Full { // 表情つきの高精細な頭（近くの数体だけが使う）
  constructor(scene) {
    this.g = new THREE.Group(); this.m = new THREE.Mesh(A.head); this.m.frustumCulled = false; this.g.add(this.m); this.g.scale.setScalar(SIZE);
    this.eyes = A.eyes.map(([x, y, z, r]) => { const e = new THREE.Mesh(gEye, mEye); e.position.set(x, y, z - .004); e.scale.setScalar(r * .985); this.g.add(e); return e; }); scene.add(this.g); this.g.visible = false;
  }
}
const NK = () => ({ uniforms: { tO: { value: A.oak }, tM: { value: A.grass } }, fhead: 'uniform sampler2D tO,tM;', color: `{float bk=1.-smoothstep(.36,.60,vI.x);vec2 q=vec2(vR.x*1.6+vR.z,vR.y*.42);vec3 o=texture2D(tO,q).rgb*vec3(.62,.57,.50);float g=smoothstep(.46,.66,texture2D(pT,vR.xy*.5+vR.z).g);o=mix(o,vec3(.22,.27,.09)*(dot(texture2D(tM,q*2.).rgb,vec3(.33))*3.4+.1),g*.8);diffuseColor.rgb=mix(diffuseColor.rgb,o,bk);}` });
export function setup(scene, n, low) { bite(); pool.length = 0; lite = low; RS = low ? 14 : 26; SEG = low ? 36 : 64; { const p = A.head.attributes.position, f = A.head.attributes.info, j = A.head.morphAttributes.position[1], b = new THREE.Box3(), v = V(); for (let i = 0; i < p.count; i++) if (f.getY(i) > .5) b.expandByPoint(v.set(p.getX(i) + j.getX(i) * JAW, p.getY(i) + j.getY(i) * JAW, p.getZ(i) + j.getZ(i) * JAW)); b.getCenter(MOUTH); MOUTH.z = b.max.z - .04; } mEye = eyeMat(); gEye = new THREE.SphereGeometry(1, 48, 32); calmN = n; for (let i = 0; i < n + (low ? 2 : 7); i++) pool.push(new Full(scene)); }
let calmN = 3, gLow = null, gBite = null;
// 遠くの顔が口を大きく開けた形。細かい頭の「あごを開く動き」を、いちばん近い点からうつす
function bite() { if (gBite) return gBite; const g = A.open.clone(), p = g.attributes.position = g.attributes.position.clone(), n = g.attributes.normal, h = A.head, hp = h.attributes.position, hn = h.attributes.normal, j = h.morphAttributes.position[1]; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); let b = 0, m = 1e9; for (let k = 0; k < hp.count; k++) { const d = (hp.getX(k) - x) ** 2 + (hp.getY(k) - y) ** 2 + (hp.getZ(k) - z) ** 2; if (d > .01 || d > m) continue; const e = d + .004 * (1 - hn.getX(k) * n.getX(i) - hn.getY(k) * n.getY(i) - hn.getZ(k) * n.getZ(i)); if (e < m) { m = e; b = k; } } if (m < 1) p.setXYZ(i, x + j.getX(b) * JAW, y + j.getY(b) * JAW, z + j.getZ(b) * JAW); } g.computeVertexNormals(); return gBite = g; }
 const lowEye = () => gLow ||= new THREE.SphereGeometry(1, 14, 10);
export function assign(list) { const key = (h) => h.mob ? h.mob - 99 : h.state === 'still' ? h.dist : -1, s = list.filter((h) => !h.away).sort((a, b) => key(a) - key(b)), keep = s.slice(0, s[0]?.mob ? pool.length : calmN); for (const h of list) if (h.full && !keep.includes(h)) { h.full.g.visible = false; h.full.owner = null; h.full = null; } for (const h of keep) if (!h.full && (h.dist < 26 || h.mob)) { const f = pool.find((p) => !p.owner); if (f) { f.owner = h; h.full = f; f.m.material = h.skin; f.m.customDepthMaterial = h.dep; f.g.visible = true; } } }

// 頭にからむツタ: 首の後ろから出て、横顔をはい、ひたいの横で終わる。形は4種類を使い回す
const vines = {};
function vine(k, low) {
  const key = k + (low ? 'L' : ''); if (vines[key]) return vines[key]; let sd = k * 977 + 13; const r = () => (sd = sd * 16807 % 2147483647) / 2147483647; const m = new THREE.Mesh(A.headLow, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), rc = new THREE.Raycaster(), P = [], N = [], R = [], C = [], I = []; m.updateMatrixWorld();
  const hit = (a, y) => { const d = V(Math.sin(a), 0, Math.cos(a)); rc.set(V(d.x * 3, y, d.z * 3 - .1), d.clone().negate()); const h = rc.intersectObject(m)[0]; return h && { p: h.point.clone(), n: h.face.normal.clone().multiplyScalar(h.face.normal.dot(d) < 0 ? -1 : 1) }; };
  const add = (p, n, s, c) => { P.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z); R.push(s.x, s.y, s.z); C.push(c.r, c.g, c.b); return P.length / 3 - 1; };
  const run = (a0, y0, a1, y1, w, leaf) => { const n = low ? 16 : 34, S = [], q0 = r() * 6; for (let i = 0; i <= n; i++) { const t = i / n, h = hit(a0 + (a1 - a0) * t + .16 * Math.sin(t * 7 + q0) + .05 * Math.sin(t * 19 + q0), y0 + (y1 - y0) * t + .07 * Math.sin(t * 9 + q0 * 2)); if (h) S.push(h); } if (S.length < 4) return; const Q = low ? 4 : 6, bark = new THREE.Color(0x4a3f28).multiplyScalar(.7 + r() * .4); let prev = -1;
    S.forEach((h, i) => { const d = S[Math.min(i + 1, S.length - 1)].p.clone().sub(S[Math.max(i - 1, 0)].p).normalize(), b = d.clone().cross(h.n).normalize(), rad = w * (1 - .7 * i / S.length), c = h.p.clone().addScaledVector(h.n, rad * .55), o = P.length / 3; for (let j = 0; j <= Q; j++) { const e = j / Q * 6.2832, nn = b.clone().multiplyScalar(Math.cos(e)).addScaledVector(h.n, Math.sin(e)); add(c.clone().addScaledVector(nn, rad), nn, h.p, bark); if (i && j < Q) I.push(prev + j, o + j, prev + j + 1, prev + j + 1, o + j, o + j + 1); } prev = o;
      if (leaf && i > 1 && r() < (low ? .8 : .62)) { const g = new THREE.Color().setHSL(.22 + r() * .07, .36 + r() * .15, .15 + r() * .13), s = .062 + r() * .06, sd2 = r() < .5 ? 1 : -1, ax = b.clone().multiplyScalar(sd2).addScaledVector(d, r() * 1.2 - .6).addScaledVector(h.n, .25 + r() * .4).normalize(), sx = ax.clone().cross(h.n).normalize(), up = sx.clone().cross(ax).normalize(), at = c.clone().addScaledVector(ax, w), pt = (u, v, z) => add(at.clone().addScaledVector(ax, u * s).addScaledVector(sx, v * s).addScaledVector(up, z * s), up.clone().multiplyScalar(up.dot(h.n) < 0 ? -1 : 1), h.p, z ? g : g.clone().multiplyScalar(.6)); // ツタの葉: 5つに割れた形、まんなかで折れる
        const o2 = pt(.15, 0, 0), T = [[0, .35], [.35, .85], [.62, .42], [1.05, .62], [1.0, .28], [1.65, 0]]; for (const v of [1, -1]) { let l = -1; for (const [x, y] of T) { const q = pt(x, y * v, .16 * y + .02 - x * .09); if (l >= 0) I.push(o2, l, q); l = q; } } } }); };
  const s = k % 2 ? 1 : -1; run(s * 2.4, -.95, s * .62, .42 + r() * .15, .040, true); run(s * 1.9, -.85, s * 1.25, .78, .030, true); run(s * 1.35, -.62, s * .75, -.36 + r() * .06, .020, true); run(-s * 2.2, -.9, -s * (.85 + r() * .2), .30 + r() * .3, .034, true); if (!low) { run(s * 2.0, -.2, s * .95, .66, .016, true); run(-s * 2.9, -.5, -s * 1.5, .62, .022, true); run(s * 2.9, -.7, s * 2.3, .7, .02, true); }
  const g = new THREE.BufferGeometry(); for (const [n, a] of [['position', P], ['normal', N], ['rest', R], ['color', C]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, 3)); g.setIndex(I); g.computeBoundingSphere(); return vines[key] = g;
}
export class Sleeper {
  constructor(scene, i, x, z, yaw, tall, k = 1) {
    this.S = SIZE * k;
    const gy = height(x, z), f = flesh(i, lite); this.i = i; this.skin = f.m; this.dep = f.d; this.slim = f.slim; const mSkin = this.skin; this.z0 = z; this.base = V(x, gy + BOUGH, z); this.yaw0 = yaw; this.home = V(x, gy + tall, z);
    this.low = new THREE.Mesh(A.headLow, mSkin); this.low.scale.setScalar(this.S); this.low.customDepthMaterial = this.dep; scene.add(this.low);
    this.lowO = new THREE.Mesh(A.open, mSkin); this.lowO.scale.setScalar(this.S); this.lowO.visible = false; this.lowO.customDepthMaterial = this.dep; for (const [x, y, z, r] of A.eyes) { const e = new THREE.Mesh(lowEye(), mEye); e.position.set(x, y, z - .004); e.scale.setScalar(r * .985); this.lowO.add(e); } { const d = this.dark = new THREE.Mesh(lowEye(), mDark); d.position.set(0, -.62, .02); d.scale.set(.34, .42, .36); this.lowO.add(d); } /* 口の奥は暗い */ scene.add(this.lowO); // 遠くの顔が、目を開けたときの形
    this.vine = new THREE.Mesh(vine(i % 4, lite), f.v); this.vine.userData.flat = true; this.low.add(this.vine);
    const g = this.ng = new THREE.BufferGeometry(), n = (RS + 1) * (SEG + 1), rest = new Float32Array(n * 3), rn = new Float32Array(n * 3), inf = new Uint8Array(n * 4), ix = [];
    for (let s = 0; s <= SEG; s++) for (let k = 0; k <= RS; k++) { const a = k / RS * Math.PI * 2, o = (s * (RS + 1) + k), t = s / SEG; rest.set([Math.cos(a) * .3 + i * 3.7, t * 9, Math.sin(a) * .3], o * 3); rn.set([Math.cos(a), 0, Math.sin(a)], o * 3); inf[o * 4] = 255 * (.28 + .4 * Math.max(0, (t - .75) * 4)); if (s < SEG && k < RS) ix.push(o, o + RS + 1, o + 1, o + 1, o + RS + 1, o + RS + 2); }
    this.np = new THREE.BufferAttribute(new Float32Array(n * 3), 3); this.nn = new THREE.BufferAttribute(new Float32Array(n * 3), 3); g.setAttribute('position', this.np); g.setAttribute('normal', this.nn); g.setAttribute('rest', new THREE.BufferAttribute(rest, 3)); g.setAttribute('restN', new THREE.BufferAttribute(rn, 3)); g.setAttribute('info', new THREE.BufferAttribute(inf, 4, true)); g.setIndex(ix);
    this.neck = new THREE.Mesh(g, flesh(i, lite, NK())); this.neck.frustumCulled = false; this.neck.userData.thin = true; scene.add(this.neck);
    this.pos = this.home.clone(); this.q = new THREE.Quaternion(); this.w = { blink: 1, jaw: 0, smile: 0, wide: 0, rage: 0 }; this.eye = V(0, 0, 1); this.off = 0; this.wob = V(0, 0, 0); this.wv = V(0, 0, 0); this.lp = this.home.clone(); this.lv = V(0, 0, 0); this.dq = this.q.clone(); this.reset();
  }
  reset() { this.state = 'still'; this.t = 0; this.pos.copy(this.home); this.q.setFromEuler(new THREE.Euler(-.1, this.yaw0, Math.PI + (this.i * 1.7 % 1 - .5) * .3, 'YXZ')); this.q0 = this.q.clone(); Object.assign(this.w, { blink: 1, jaw: 0, smile: 0, wide: 0, rage: 0 }); this.dirty = 2; this.isOpen = false; this.next = 3 + Math.random() * 22; this.roll = Math.random() * 10; this.stir = 0; this.poke = 0; this.heat = 0; this.grow = 1; this.mob = 0; this.ring = false; }
  set(s) { if (s === 'glare') this.wv.set((Math.random() - .5) * .8, 0, Math.random() < .5 ? 1.1 : -1.1); this.state = s; this.t = 0; this.s0 = this.pos.clone(); this.qs = this.q.clone(); }
  provoke() { if (this.state === 'still') { this.set('glare'); return true; } }
  // 木を燃やされた。全員がいっせいに見て、いっせいに来る。rank 0 が食べる役
  rage(rank) { this.mob = rank + 1; this.set('glare'); }
  // 全員の口が、自分をぐるりと囲む位置。k が1になるまで、さらにせばまる
  maw(P, game, k) { const i = this.mob - 1, n = Math.min(1, Math.max(.6, game.aspect * .6)), S = [[0, .3, 2.6], [-1.65, .95, 2.2], [1.65, 1.05, 2.2], [-2.5, -.35, 1.7], [2.5, -.25, 1.7], [-3.6, 1.3, 3.2], [3.6, 1.4, 3.2]], [x, h, d] = S[i] || [((i * 2.399) % 1 * 2 - 1) * 5.5, 1 + (i * 1.618 % 1) * 3.2, 4.6 + i % 4 * .7], c = 1 - .3 * k, g = this.front(P, d * c, h * c), l = Math.hypot(P.fwd.x, P.fwd.z) || 1; g.x += -P.fwd.z / l * x * n * c; g.z += P.fwd.x / l * x * n * c; return g; }
  front(P, d, h) { const l = Math.hypot(P.fwd.x, P.fwd.z) || 1; return V(P.pos.x + P.fwd.x / l * d, P.pos.y + h, P.pos.z + P.fwd.z / l * d); }
  facing(P, roll = 0) { const f = P.pos.clone().sub(this.pos); return new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.atan2(-f.y, Math.hypot(f.x, f.z)), Math.atan2(f.x, f.z), Math.PI + roll, 'YXZ')); }
  update(dt, t, P, game) {
    this.t += dt; const S = this.state, C = game.calm, w = { blink: 1, jaw: 0, smile: 0, wide: 0, rage: 0 }; this.dist = Math.hypot(this.base.x - P.pos.x, this.base.z - P.pos.z); let look = false, wk = 2.4, bk = 4; const swing = V(Math.sin(t * .4 + this.i * 2) * .1, 0, Math.sin(t * .33 + this.i) * .09);
    if (S === 'still') {
      this.pos.x = damp(this.pos.x, this.home.x + swing.x, 1.5, dt); this.pos.y = damp(this.pos.y, this.home.y, 1.5, dt); this.pos.z = damp(this.pos.z, this.home.z + swing.z, 1.5, dt); this.q.slerp(this.q0, 1 - Math.exp(-1.2 * dt));
      if (game.stare > 0 && !C && !this.guard && !this.pose && this.dist < 26) { if (!this.peek && !game.inView(this.pos)) { this.peek = true; this.w.blink = 0; } if (this.peek) this.stir = .5; /* 首は動かさない。目だけ */ } else this.peek = false;
      if (!game.rule && (this.next -= dt) < 0) { this.isOpen = !this.isOpen; this.next = this.isOpen ? 2.5 + Math.random() * 4.5 : 7 + Math.random() * 18; } this.stir = Math.max(0, this.stir - dt); const near = this.dist < RANGE; if (near && game.lit && (!game.rule || this.dist < 5)) this.stir = Math.max(this.stir, .6);
      if (this.isOpen || this.stir > 0) { w.blink = this.stir > 0 ? .05 : game.rule ? 0 : .22; look = true; w.wide = this.stir > 0 ? .25 : game.rule ? 1 : 0; } bk = this.stir > 0 ? 7 : 3; if (this.peek) { w.blink = 0; w.wide = .5; }
      if (this.pose) { Object.assign(w, this.pose); if (this.pose.look !== undefined) look = this.pose.look; delete w.look; }
      if (!game.taken && !this.guard && !this.pose && !game.safe) { if ((this.roll += dt) > 10) { this.roll -= 10; if (near && Math.random() < .01) game.provoke(this); } // 運
        this.heat = near && game.lit && this.pos.distanceTo(P.pos) < 5 ? this.heat + dt : 0; if (this.heat > 1.6) game.provoke(this); } // 火を近づけつづける
    } else if (S === 'glare') { // 目を見開く
      look = true; w.blink = 0; w.wide = Math.min(C ? .8 : 1.7, this.t * 6); wk = C ? 2.5 : 14; bk = C ? 2.5 : 20; if (this.mob) { this.q.slerp(this.facing(P), 1 - Math.exp(-(C ? 5 : 16) * dt)); if (this.t > (C ? .9 : .45)) { this.set('rush'); if (this.mob === 1) game.grab(this, true); } } else if (this.guard) this.pos.y = damp(this.pos.y, this.home.y, 3.2, dt); if (this.guard) this.q.slerp(this.facing(P), 1 - Math.exp(-3.4 * dt)); /* 見るときは、目だけ。首の向きは変えない */
      if (!C && !this.mob && this.t > (this.guard ? .5 : .95)) { this.near = this.dist < RANGE + 1; this.set('lurk'); this.wait = this.guard ? .3 + Math.random() * .6 : 1 + Math.random() * 7; } else if (!this.mob && this.t > (C ? 1.4 : .95)) { if (this.dist < RANGE + 1 || this.guard) { this.set('reach'); game.grab(this); } else { this.set('short'); } }
    } else if (S === 'lurk') { // びっくりありだけ: すっと枝の上へ引っこむ。視点は自由なまま、いつ来るか分からない間があく
      for (const a of ['x', 'z']) this.pos[a] = damp(this.pos[a], this.home[a], 3, dt); this.pos.y = damp(this.pos.y, this.home.y + 11, 2.6, dt); look = true; w.blink = .1;
      if (this.t > this.wait) { if (this.near || this.guard) { game.grab(this); this.set('pop'); this.s0 = this.front(P, 3, 3.4); this.q.copy(this.facing(P)); } else this.set('short'); }
    } else if (S === 'pop') { // いきなり目の前。口があいて、そのまま食う
      look = true; const e = Math.min(1, this.t / .06), u = Math.min(1, this.t / (this.mob ? .16 : .2)); w.blink = 0; w.wide = 1.7; w.rage = .5; w.jaw = .35 + (JAW - .35) * Math.min(1, u * 1.6); wk = 60; bk = 60; this.q.slerp(new THREE.Quaternion().setFromEuler(new THREE.Euler(-.12, Math.atan2(-P.fwd.x, -P.fwd.z), Math.PI + Math.sin(t * 61) * .05, 'YXZ')), 1 - Math.exp(-50 * dt));
      const g = this.front(P, 3.05 - 1 * u * u, .72 - .36 * u).sub(MOUTH.clone().multiplyScalar(this.S).applyQuaternion(this.q)); g.x += Math.sin(t * 73) * .03; g.y += Math.sin(t * 67) * .03; this.pos.lerpVectors(this.s0, g, e); if (u >= 1) this.set('gulp');
    } else if (S === 'rush') { // 口を開けたまま、全員がひとつの動きで、いちどに閉じてくる。止まらず、ゆれず、引き返さない（もみ合わせると、こっけいに見える）
      look = true; const T = C ? 1.5 : .4, u = Math.min(1, this.t / T), e = C ? u * u * (3 - 2 * u) : u * u, off = MOUTH.clone().multiplyScalar(this.S), g = this.maw(P, game, Math.min(1, Math.max(0, this.t - T) / (C ? 1.4 : .3)));
      if (!this.ring) { this.ring = true; if (!C || !game.inView(this.s0)) { const o = this.maw(P, game, 0), p = P.pos; this.pos.set(p.x + (o.x - p.x) * 3.4, p.y + (o.y - p.y) * 1.7 + (this.mob === 1 ? 2.6 : 1.4), p.z + (o.z - p.z) * 3.4); this.q.copy(this.facing(P)); this.pos.sub(off.clone().applyQuaternion(this.q)); this.s0.copy(this.pos); this.w.jaw = .5; } } // 横や後ろから横切ると乱れて見えるので、視線が向いた先の闇に、輪になってそろう
      this.q.slerp(this.facing(P), 1 - Math.exp(-(C ? 5 : 40) * dt));
      g.sub(off.applyQuaternion(this.q)); const k = this.s0.clone().lerp(g, .5); this.pos.set(0, 0, 0).addScaledVector(this.s0, (1 - e) ** 2).addScaledVector(k, 2 * e * (1 - e)).addScaledVector(g, e * e);
      w.blink = 0; w.wide = C ? .5 : 1.7; w.rage = C ? 0 : .8; w.jaw = JAW * Math.min(1, u * 1.4); wk = C ? 6 : 30; bk = 20; if (this.mob === 1 && u >= 1) this.set(C ? 'reach' : 'pop');
    } else if (S === 'reach' || S === 'hold' || S === 'gulp') { // 枝がのびて、目の前へ
      look = true; const T = { reach: C || this.S > 2 ? .9 : .3, hold: C ? .25 : .3, gulp: C ? .5 : .09 }[S], u = Math.min(1, this.t / T), e = C ? u * u * (3 - 2 * u) : 1 - (1 - u) ** 3;
      const straight = new THREE.Quaternion().setFromEuler(new THREE.Euler(-.12, Math.atan2(-P.fwd.x, -P.fwd.z), Math.PI + Math.sin(t * 1.3) * .04, 'YXZ')); this.q.slerp(straight, 1 - Math.exp(-(C ? 7 : 16) * dt)); // 口を真正面に向ける
      w.blink = 0; w.wide = C ? .5 : 1.7; w.smile = C ? .3 : 0; wk = C ? 6 : 22; bk = 20; w.jaw = S === 'reach' ? (C ? .5 : .8) * u : JAW;
      // 口の位置を基準に動かす。のびてくる → 口を開ける → 口のほうから、かぶさってくる
      const far = C ? 2.7 : 2.2, m = MOUTH.clone().multiplyScalar(this.S * (this.grow = S === 'gulp' ? 1 + .7 * u * u : 1)).applyQuaternion(this.q), mouth = (d, h) => this.front(P, d, h).sub(m);
      if (S === 'reach') { const g = mouth(far, .75), k = this.s0.clone().lerp(g, .5); k.y = Math.max(this.s0.y, g.y) + 1.2; this.pos.set(0, 0, 0).addScaledVector(this.s0, (1 - e) ** 2).addScaledVector(k, 2 * e * (1 - e)).addScaledVector(g, e * e); if (u >= 1) this.set('hold'); }
      else if (S === 'hold') { this.pos.copy(mouth(far - .15 * u, .75 - .45 * u * u)); if (u >= 1) this.set('gulp'); } else { const k = u * u * (1.6 - .6 * u); this.pos.copy(mouth(far - .15 - (far + .1) * k, .3 * (1 - Math.min(1, u * 1.7)))); if (u >= 1) { game.swallow(this); return; } }
    } else if (S === 'short') { // 届かない。のびきって、もどる
      look = true; const d = P.pos.clone().sub(this.base).setY(0).normalize(), g = V(this.base.x + d.x * (RANGE - 2.5), P.pos.y + .3, this.base.z + d.z * (RANGE - 2.5)), k = C ? 1.2 : 13; w.blink = 0; w.wide = 1; w.jaw = this.t > .4 ? .9 + .1 * Math.sin(t * 30) : .2; w.rage = C ? 0 : .7; wk = 8; for (const x of ['x', 'y', 'z']) this.pos[x] = damp(this.pos[x], g[x], k, dt); this.q.slerp(this.facing(P), 1 - Math.exp(-5 * dt)); if (this.t > 2.2) this.set('back');
    } else { look = true; w.blink = Math.min(1, .1 + this.t * .22); w.wide = 0; for (const x of ['x', 'y', 'z']) this.pos[x] = damp(this.pos[x], this.home[x], .9, dt); this.q.slerp(this.q0, 1 - Math.exp(-.9 * dt)); if (this.t > 5) { this.state = 'still'; this.next = 6; this.isOpen = false; } }
    for (const k in w) this.w[k] = damp(this.w[k], w[k], k === 'blink' ? bk : wk, dt);
    { // 頭の重さ: 動きだすとおくれ、止まるとゆりもどす。食いつくときは、まっすぐ
      const h = Math.max(dt, 1e-3), v = this.pos.clone().sub(this.lp).divideScalar(h), a = v.clone().sub(this.lv).multiplyScalar(Math.min(1, dt * 60)), W = this.wob, U = this.wv, free = ['still', 'glare', 'lurk', 'short', 'back'].includes(this.state) && !this.mob; this.lp.copy(this.pos); this.lv.copy(v); if (a.length() > 3) a.setLength(3);
      a.applyQuaternion(this.q.clone().invert()); if (free) { U.x += -a.z * .16; U.z += a.x * .16; for (const k of ['x', 'z']) { U[k] += (-6.5 * W[k] - .85 * U[k]) * dt; W[k] = Math.max(-.22, Math.min(.22, W[k] + U[k] * dt)); } W.y = .09 * Math.sin(t * .21 + this.i * 1.9) + .05 * Math.sin(t * .37 + this.i); } else { W.multiplyScalar(Math.exp(-14 * dt)); U.set(0, 0, 0); }
      this.dq.setFromEuler(new THREE.Euler(W.x, W.y, W.z)).premultiply(this.q);
    }
    const g = this.full?.g; const op = !!this.mob && this.state !== 'still'; this.low.visible = !g && !this.away && !op; this.lowO.visible = !g && !this.away && op; if (op) { this.dark.visible = this.w.jaw > .6; this.lowO.geometry = this.dark.visible ? bite() : A.open; } this.neck.visible = !this.away; if (this.away) return; const o = g || (op ? this.lowO : this.low); o.position.copy(this.pos); o.quaternion.copy(this.dq); if (this.vine.parent !== o) o.add(this.vine); this.vine.visible = !this.nov && this.dist < (lite ? 24 : 45);
    if (g) { g.visible = true; g.scale.setScalar(this.S * this.grow); const m = this.full.m.morphTargetInfluences; m[0] = this.w.blink; m[1] = this.w.jaw; m[2] = this.w.smile; m[3] = this.w.wide; m[4] = this.w.rage; const e = look ? P.pos.clone().sub(this.pos).normalize().applyQuaternion(this.dq.clone().invert()) : V(0, -.25, 1); e.z = Math.max(e.z, .35); e.x = Math.max(-.62, Math.min(.62, e.x)); e.y = Math.max(-.4, Math.min(.35, e.y)); this.eye.lerp(e.normalize(), 1 - Math.exp(-7 * dt)); for (const s of this.full.eyes) { s.material = this.eyeM || mEye; } for (const s of this.full.eyes) s.quaternion.setFromUnitVectors(V(0, 0, 1), this.eye.clone().normalize()); }
    if (this.mob || this.dirty > 0 || this.state !== 'still' || this.dist < 32 && (this.dist < 12 || (this.nf = (this.nf ?? this.i) + 1) % 4 === 0)) { /* 遠くの首は、4コマに1回だけ作り直す */ this.dirty--; this.buildNeck(); }
  }
  // 番人: 外へ出ようとする人の前へ、霧の上から下りてくる
  appear(P, x, z) { const y = height(x, z); this.away = false; this.base.set(x, y + 11, z); this.home.set(x, y + 3.4, z); this.yaw0 = Math.atan2(P.pos.x - x, P.pos.z - z); this.reset(); this.pos.y = y + 9; this.dist = 9; this.set('glare'); }
  mouthAt() { return MOUTH.clone().multiplyScalar(this.S * this.grow).applyQuaternion(this.q).add(this.pos); }
  buildNeck() {
    const b = this.base, j = NECK.clone().multiplyScalar(this.S).applyQuaternion(this.dq).add(this.pos), up = V(0, 1, 0).applyQuaternion(this.dq), reach = Math.max(1.6, j.distanceTo(b)), end = j.clone().addScaledVector(up, .5), c1 = V(b.x, b.y - reach * .34, b.z), c2 = end.clone().addScaledVector(up, -reach * .42).add(V(0, .12 * Math.max(0, reach - 5), 0));
    const P = this.np.array, N = this.nn.array, p = V(), d = V(), n = V(1, 0, 0), bi = V(), pd = null; let o = 0; const Y = V(), X = V(1, 0, 0).applyQuaternion(this.dq);
    for (let s = 0; s <= SEG; s++) {
      const t = s / SEG, m = 1 - t; for (const a of ['x', 'y', 'z']) { p[a] = m * m * m * b[a] + 3 * m * m * t * c1[a] + 3 * m * t * t * c2[a] + t * t * t * end[a]; d[a] = 3 * m * m * (c1[a] - b[a]) + 6 * m * t * (c2[a] - c1[a]) + 3 * t * t * (end[a] - c2[a]); } d.normalize(); 
      n.lerp(X, t * .2).addScaledVector(d, -n.dot(d)).normalize(); bi.crossVectors(d, n);
      const tw = t * 9 + this.i, slope = -.25 * Math.max(0, t - .8), rad0 = (.13 + .1 * Math.exp(-t * 9) + .5 * Math.max(0, (t - .8) / .2) ** 2.2 * this.S * .92 * this.slim) * (1 + .1 * Math.sin(t * 70 + this.i));
      for (let k = 0; k <= RS; k++) { const a = k / RS * Math.PI * 2, c = Math.cos(a), q = Math.sin(a); Y.set(0, 0, 0).addScaledVector(n, c).addScaledVector(bi, q); const ph = 2.5 * a + tw * 1.4, gv = 1 - .75 * Math.max(0, t - .8) * 5, sn = Math.sin(ph), rad = rad0 * (1 + (.46 * Math.abs(sn) - .24) * gv), sl = 1.0 * Math.cos(ph) * Math.sign(sn) * gv; /* 太い根が5本、ねじれてからみあう */ P[o] = p.x + Y.x * rad; P[o + 1] = p.y + Y.y * rad; P[o + 2] = p.z + Y.z * rad; Y.addScaledVector(n, q * sl).addScaledVector(bi, -c * sl).addScaledVector(d, -slope).normalize(); N[o] = Y.x; N[o + 1] = Y.y; N[o + 2] = Y.z; o += 3; }
    }
    this.np.needsUpdate = this.nn.needsUpdate = true;
  }
}
