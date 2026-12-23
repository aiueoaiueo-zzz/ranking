import * as THREE from 'three';
import { A, skin, eyeMat } from './assets.js';
import { L, height, pathX } from './scenery.js';
import { snd } from './sound.js';
// 眠る巨大な顔。長い首は、地面と頭をつなぐ曲線として毎フレーム作る。
export const SIZE = 2.15;
const RS = 26, SEG = 64, V = (x, y, z) => new THREE.Vector3(x, y, z), NECK = V(0, -.86, -.27);
let mSkin, mEye, gEye; const pool = [];
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
class Full { // 表情つきの高精細な頭（近くの数体だけが使う）
  constructor(scene) {
    this.g = new THREE.Group(); this.m = new THREE.Mesh(A.head, mSkin); this.m.frustumCulled = false; this.g.add(this.m); this.g.scale.setScalar(SIZE);
    this.eyes = A.eyes.map(([x, y, z, r]) => { const e = new THREE.Mesh(gEye, mEye); e.position.set(x, y, z - .004); e.scale.setScalar(r * .985); this.g.add(e); return e; }); scene.add(this.g);
  }
}
export function setup(scene, n) { mSkin = skin(); mEye = eyeMat(); gEye = new THREE.SphereGeometry(1, 48, 32); for (let i = 0; i < n; i++) pool.push(new Full(scene)); }
export function assign(list) { const s = [...list].sort((a, b) => a.dist - b.dist), keep = s.slice(0, pool.length); for (const h of list) if (h.full && !keep.includes(h)) { h.full.g.visible = false; h.full.owner = null; h.full = null; } for (const h of keep) if (!h.full && h.dist < 26) { const f = pool.find((p) => !p.owner); if (f) { f.owner = h; h.full = f; f.g.visible = true; } } }

export class Sleeper {
  constructor(scene, i, x, z, yaw, tall) {
    this.i = i; this.z0 = z; this.base = V(x, height(x, z) - .5, z); this.yaw0 = yaw; this.home = V(x + Math.sin(yaw) * .75, tall, z + Math.cos(yaw) * .75);
    this.low = new THREE.Mesh(A.headLow, mSkin); this.low.scale.setScalar(SIZE); scene.add(this.low);
    const g = this.ng = new THREE.BufferGeometry(), n = (RS + 1) * (SEG + 1), rest = new Float32Array(n * 3), rn = new Float32Array(n * 3), inf = new Uint8Array(n * 4), ix = [];
    for (let s = 0; s <= SEG; s++) for (let k = 0; k <= RS; k++) { const a = k / RS * Math.PI * 2, o = (s * (RS + 1) + k), t = s / SEG; rest.set([Math.cos(a) * .55 + i * 3.7, t * 3.4 - 4.4, Math.sin(a) * .55], o * 3); rn.set([Math.cos(a), 0, Math.sin(a)], o * 3); const rib = .5 + .5 * Math.cos(t * 23 * Math.PI + Math.sin(t * 19 + i) * .7); inf[o * 4] = 255 * Math.min(1, .36 + .4 * Math.sqrt(rib)) * Math.min(1, .3 + t * 6) * (1 - .4 * Math.max(0, t - .9) * 10); if (s < SEG && k < RS) ix.push(o, o + RS + 1, o + 1, o + 1, o + RS + 1, o + RS + 2); }
    this.np = new THREE.BufferAttribute(new Float32Array(n * 3), 3); this.nn = new THREE.BufferAttribute(new Float32Array(n * 3), 3); g.setAttribute('position', this.np); g.setAttribute('normal', this.nn); g.setAttribute('rest', new THREE.BufferAttribute(rest, 3)); g.setAttribute('restN', new THREE.BufferAttribute(rn, 3)); g.setAttribute('info', new THREE.BufferAttribute(inf, 4, true)); g.setIndex(ix);
    this.neck = new THREE.Mesh(g, mSkin); this.neck.frustumCulled = false; scene.add(this.neck);
    this.pos = this.home.clone(); this.q = new THREE.Quaternion(); this.w = { blink: 1, jaw: 0, smile: 0, wide: 0, rage: 0 }; this.eye = V(0, 0, 1); this.off = 0; this.reset();
  }
  reset() { this.state = 'sleep'; this.t = 0; this.pos.copy(this.home); this.q.setFromEuler(new THREE.Euler(.12, this.yaw0, (this.i * 1.7 % 1 - .5) * .16, 'YXZ')); this.q0 = this.q.clone(); this.sp = 0; Object.assign(this.w, { blink: 1, jaw: 0, smile: 0, wide: 0, rage: 0 }); this.dirty = 2; }
  set(s) { this.state = s; this.t = 0; }
  // dt, 時刻, プレイヤー{pos,speed,fwd}, game
  update(dt, t, P, game) {
    this.t += dt; const nz = Math.round((P.pos.z - this.z0) / L) * L; if (nz !== this.off) { this.off = nz; this.dirty = 2; if (this.state !== 'sleep') this.reset(); }
    const S = this.state, me = V(this.pos.x, this.pos.y, this.pos.z + nz), to = P.pos.clone().sub(me); this.dist = Math.hypot(this.base.x - P.pos.x, this.z0 + nz - P.pos.z); this.seen = -to.clone().normalize().dot(P.fwd) > .62;
    const w = { blink: 1, jaw: 0, smile: 0, wide: 0, rage: 0 }; let goal = this.home.clone(), qk = 1.1, pk = .9, face = false, look = false;
    goal.y += Math.sin(t * .55 + this.i * 2) * .035;
    if (S === 'peek') { // 薄目。見ると閉じる
      look = true; const shut = this.seen && this.t > .5 && !game.bold; this.shut = damp(this.shut || 0, shut ? 1 : 0, shut ? 9 : 1.4, dt); w.blink = .52 + .48 * this.shut; if (this.t > 9 || this.dist > 19) this.set('sleep');
    } else if (S === 'turn') { look = face = true; qk = .8; w.blink = Math.max(.2, .8 - this.t * .25); if (this.t > 10 || this.dist > 20) this.set('sleep'); }
    else if (S === 'lean' || S === 'judge') { // 首をのばし、目の前まで来る
      look = face = true; w.blink = 0; w.wide = Math.min(1, this.t * .4); qk = 1.8; pk = S === 'lean' ? .95 : 1.6; const d = V(me.x - P.pos.x, 0, me.z - P.pos.z).normalize(), f = V(P.fwd.x, 0, P.fwd.z).normalize(); d.lerp(f, .55).normalize(); const gap = S === 'judge' ? 3.75 - Math.min(.7, this.t * .16) : 3.8;
      goal.set(P.pos.x + d.x * gap, P.pos.y + .85, P.pos.z + d.z * gap - nz); w.jaw = .06 + .05 * Math.sin(t * 1.3); if (S === 'lean' && this.t > 1 && (this.pos.distanceTo(goal) < .5 || this.t > 7)) { this.set('judge'); snd.breath(); }
      if (P.speed > (S === 'lean' ? 3.4 : 1.1) && this.t > .6) { this.set('rage'); snd.roar(); game.punch = 1; }
      else if (S === 'judge' && this.t > 4.2) { this.set('grin'); snd.hum(); }
      if (this.dist > 13) this.set('back');
    } else if (S === 'grin') { look = face = true; w.smile = 1; w.blink = Math.min(1, .25 + this.t * .12); w.jaw = .04; goal.copy(this.pos); if (this.t > 2.8) this.set('back'); }
    else if (S === 'rage') { look = face = true; qk = 7; w.blink = 0; w.wide = .5; w.rage = 1; w.jaw = 1; goal.copy(this.pos); if (this.t > .75) this.set('lunge'); }
    else if (S === 'lunge') { look = face = true; qk = 8; pk = 7; w.blink = 0; w.rage = 1; w.jaw = 1.25; const d = to.clone().setY(0).normalize(); goal.copy(P.pos).addScaledVector(d, .3); goal.z -= nz; goal.y += .55; const miss = !game.learned; if (miss) goal.copy(P.pos).addScaledVector(d, -2.7).setZ(P.pos.z - d.z * 2.7 - nz); if (this.t > .55 && miss) { game.learned = true; this.set('back'); snd.stone(1); } else if (!miss && (me.distanceTo(P.pos) < 1.35 || this.t > .6)) { if (this.dist < 11) game.swallow(this); else this.set('back'); } }
    else if (S === 'back') { pk = .75; w.blink = Math.min(1, this.t * .4); if (this.t > 5) this.set('sleep'); }
    // 頭の位置と向き
    this.sp = damp(this.sp, pk, 2.5, dt); this.pos.x = damp(this.pos.x, goal.x, this.sp * 1.6, dt); this.pos.y = damp(this.pos.y, goal.y, this.sp * 1.6, dt); this.pos.z = damp(this.pos.z, goal.z, this.sp * 1.6, dt);
    let tq = this.q0; if (face) { const f = P.pos.clone().sub(me); tq = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.atan2(-f.y, Math.hypot(f.x, f.z)), Math.atan2(f.x, f.z), Math.sin(t * .7 + this.i) * .05 + (S === 'judge' ? Math.min(.3, this.t * .08) : 0), 'YXZ')); }
    this.q.slerp(tq, 1 - Math.exp(-qk * dt)); for (const k in w) this.w[k] = damp(this.w[k], w[k], S === 'rage' || S === 'lunge' ? 13 : k === 'blink' ? 5 : 2.4, dt);
    const near = this.dist < 26, g = this.full?.g; this.low.visible = !g;
    const o = g || this.low; o.position.set(this.pos.x, this.pos.y, this.pos.z + nz); o.quaternion.copy(this.q);
    if (g) { const m = this.full.m.morphTargetInfluences; m[0] = this.w.blink; m[1] = this.w.jaw; m[2] = this.w.smile; m[3] = this.w.wide; m[4] = this.w.rage;
      const e = look ? P.pos.clone().sub(me).normalize().applyQuaternion(this.q.clone().invert()) : V(0, -.25, 1); e.z = Math.max(e.z, .35); e.x = Math.max(-.62, Math.min(.62, e.x)); e.y = Math.max(-.4, Math.min(.35, e.y)); this.eye.lerp(e.normalize(), 1 - Math.exp(-7 * dt)); for (const s of this.full.eyes) s.quaternion.setFromUnitVectors(V(0, 0, 1), this.eye.clone().normalize()); }
    if (near || this.dirty > 0) { this.dirty--; this.buildNeck(); } this.neck.position.z = nz;
  }
  buildNeck() {
    const b = this.base, j = NECK.clone().multiplyScalar(SIZE).applyQuaternion(this.q).add(this.pos), up = V(0, 1, 0).applyQuaternion(this.q), reach = Math.max(1.6, j.distanceTo(b)), end = j.clone().addScaledVector(up, .5), c1 = V(b.x, b.y + reach * .62, b.z), c2 = end.clone().addScaledVector(up, -reach * .42).add(V(0, .12 * Math.max(0, reach - 5), 0));
    const P = this.np.array, N = this.nn.array, p = V(), d = V(), n = V(1, 0, 0), bi = V(), pd = null; let o = 0; const Y = V(), X = V(1, 0, 0).applyQuaternion(this.q);
    for (let s = 0; s <= SEG; s++) {
      const t = s / SEG, m = 1 - t; for (const a of ['x', 'y', 'z']) { p[a] = m * m * m * b[a] + 3 * m * m * t * c1[a] + 3 * m * t * t * c2[a] + t * t * t * end[a]; d[a] = 3 * m * m * (c1[a] - b[a]) + 6 * m * t * (c2[a] - c1[a]) + 3 * t * t * (end[a] - c2[a]); } d.normalize(); if (p.y < height(p.x, p.z) + .35 && t > .25) p.y = height(p.x, p.z) + .35;
      n.lerp(X, t * .2).addScaledVector(d, -n.dot(d)).normalize(); bi.crossVectors(d, n);
      const ph = t * 23 * Math.PI + Math.sin(t * 19 + this.i) * .7, fade = t > .84 ? Math.max(0, (1 - t) / .16) : 1, rib = Math.sqrt(.5 + .5 * Math.cos(ph)) * .07 * fade * (.7 + .3 * Math.sin(t * 31 + this.i * 2)), slope = -Math.sin(ph) * .34 * fade, rad0 = (.86 - .2 * Math.min(1, t * 2.2) + .42 * Math.exp(-t * 11) + (t > .8 ? (t - .8) * 2.0 * (SIZE * .5 - .66) : 0)) * (reach > 6 ? 1 - Math.min(.2, (reach - 6) * .03) * Math.sin(t * Math.PI) : 1) + rib;
      for (let k = 0; k <= RS; k++) { const a = k / RS * Math.PI * 2, c = Math.cos(a), q = Math.sin(a); Y.set(0, 0, 0).addScaledVector(n, c).addScaledVector(bi, q); const rad = rad0 * (1 + .035 * Math.sin(a * 3 + t * 9 + this.i) + .02 * Math.sin(a * 7 - t * 23)); P[o] = p.x + Y.x * rad; P[o + 1] = p.y + Y.y * rad; P[o + 2] = p.z + Y.z * rad; Y.addScaledVector(d, -slope).normalize(); N[o] = Y.x; N[o + 1] = Y.y; N[o + 2] = Y.z; o += 3; }
    }
    this.np.needsUpdate = this.nn.needsUpdate = true;
  }
}
