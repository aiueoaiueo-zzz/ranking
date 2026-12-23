import * as THREE from 'three';
import { faceTex } from './textures.js';
import { height, HALF } from './world.js';
import { audio } from './audio.js';

// 「ともだち」。危険な個体と無害な個体は、見た目でも動きでも区別できない。
const COLORS = [0xffc2d6, 0xbfe3fa, 0xfff1ac, 0xd4c4f7, 0xc4efd2, 0xfdfaf5];
let faces; const G = {};
function lib() {
  faces = [0, 1, 2].map(faceTex);
  G.body = new THREE.LatheGeometry([[0, 0], [.3, .02], [.43, .2], [.45, .45], [.37, .8], [.24, 1.12], [.12, 1.25], [0, 1.27]].map(([x, y]) => new THREE.Vector2(x, y)), 24);
  G.belly = new THREE.SphereGeometry(.36, 20, 14); G.head = new THREE.SphereGeometry(.47, 28, 20);
  G.face = new THREE.SphereGeometry(.478, 28, 20, Math.PI / 2 - .95, 1.9, Math.PI / 2 - .88, 1.76);
  G.ear = new THREE.CapsuleGeometry(.1, .62, 6, 14); G.arm = new THREE.CapsuleGeometry(.075, 1.05, 6, 12).translate(0, -.56, 0); G.hand = new THREE.SphereGeometry(.13, 14, 10); G.leg = new THREE.CapsuleGeometry(.13, .62, 6, 12).translate(0, -.4, 0); G.finger = new THREE.CapsuleGeometry(.032, .17, 4, 8);
}
const ang = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const turn = (a, b, s) => { const d = ang(b - a); return a + Math.sign(d) * Math.min(Math.abs(d), s); };

export class Friend {
  constructor(scene, world, i, child = false) {
    if (!faces) lib(); this.w = world; this.child = child; this.d = new Int32Array(world.N * world.N);
    const c = child ? 0xfffdf8 : COLORS[i % COLORS.length], m = new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: .08 }), m2 = new THREE.MeshLambertMaterial({ color: 0xfffaf3 });
    const g = this.g = new THREE.Group(), add = (p, geo, mat, x, y, z) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = true; p.add(o); return o; };
    this.torso = new THREE.Group(); this.torso.position.y = .78; g.add(this.torso); add(this.torso, G.body, m, 0, 0, 0); add(this.torso, G.belly, m2, 0, .42, .14).scale.set(.85, 1, .95);
    this.head = new THREE.Group(); this.head.position.y = 1.55; this.torso.add(this.head); add(this.head, G.head, m, 0, .1, 0).scale.set(1, .93, .95);
    this.fm = new THREE.MeshBasicMaterial({ map: faces[0], transparent: true, polygonOffset: true, polygonOffsetFactor: -2 }); const f = new THREE.Mesh(G.face, this.fm); f.position.y = .1; f.scale.set(1, .93, .95); this.head.add(f); this.face = f;
    this.ears = [-1, 1].map((s) => { const e = new THREE.Group(); e.position.set(s * .2, .48, -.02); e.rotation.z = -s * .22; add(e, G.ear, m, 0, .34, 0); this.head.add(e); return e; });
    this.arms = [-1, 1].map((s) => { const a = new THREE.Group(); a.position.set(s * .26, 1.02, 0); a.rotation.z = s * .16; add(a, G.arm, m, 0, 0, 0); const h = new THREE.Group(); h.position.y = -1.2; a.add(h); add(h, G.hand, m2, 0, 0, 0); for (const k of [-1, 0, 1]) add(h, G.finger, m2, k * .075, -.17, 0).rotation.z = k * .22; a.hand = h; this.torso.add(a); return a; });
    this.legs = [-1, 1].map((s) => { const l = new THREE.Group(); l.position.set(s * .19, .88, 0); add(l, G.leg, m, 0, 0, 0); g.add(l); return l; });
    g.scale.setScalar(child ? .58 : 1.12); scene.add(g); this.p = g.position; this.yaw = Math.random() * 6; this.hy = 0; this.reset(false);
  }
  reset(danger) { Object.assign(this, { danger, state: 'idle', sus: 0, t: 0, cool: 0, lost: 0, repath: 0, walk: 0, goal: null, wait: Math.random() * 5, reachA: 0, sp: 0, tilt: 0, humT: 2 + Math.random() * 4, sees: false }); this.setFace(0); }
  setFace(k) { this.fk = k; this.fm.map = faces[k]; }
  place(x, z) { this.p.set(x, height(x, z), z); this.goal = null; }
  set(s) { this.state = s; this.t = 0; this.repath = 0; this.lost = 0; }
  step(tx, tz, speed, dt, face = true) { const dx = tx - this.p.x, dz = tz - this.p.z, d = Math.hypot(dx, dz); if (d < .05) return true; const s = Math.min(speed * dt, d); if (this.w.move(this.p, dx / d * s, dz / d * s, .36)) this.stuck = (this.stuck || 0) + dt; else this.stuck = 0; if (face) this.yaw = turn(this.yaw, Math.atan2(dx, dz), dt * (speed > 3 ? 9 : 3.5)); this.sp = speed; this.walk += s * 2.3; return d < .4; }
  travel(tx, tz, speed, dt) { if (this.w.clear(this.p.x, this.p.z, tx, tz, .4)) return this.step(tx, tz, speed, dt); if ((this.repath -= dt) <= 0) { this.w.flow(tx, tz, this.d); this.repath = .35; } const [x, z] = this.w.next(this.p.x, this.p.z, this.d); this.step(x, z, speed, dt); return Math.hypot(tx - this.p.x, tz - this.p.z) < .8; }
  alert(game, pan) { if (this.state === 'windup' || this.state === 'chase') return; this.sus = 1; this.set('windup'); this.setFace(2); game.onFound(this, pan); }

  update(dt, t, P, game) {
    const dx = P.x - this.p.x, dz = P.z - this.p.z, dist = this.dist = Math.hypot(dx, dz), to = Math.atan2(dx, dz); this.t += dt; this.sp = 0; this.cool -= dt;
    if ((this.look = (this.look || 0) - dt) <= 0) { this.look = .1; this.sees = dist < 45 && this.w.clear(this.p.x, this.p.z, P.x, P.z, 0, P.crouch ? 1.0 : 1.55); }
    const pan = this.pan = (dz * Math.sin(P.yaw) - dx * Math.cos(P.yaw)) / (dist || 1);   // 音の左右
    let headYaw = 0, tilt = 0, arm = 0;
    if (this.child) { headYaw = ang(to - this.yaw); this.yaw = turn(this.yaw, to, dt); arm = game.final ? .55 : 0; this.setFaceOnce(1); this.pose(dt, t, headYaw, 0, arm, dist); return; }
    const noise = P.speed < .3 ? .1 : P.crouch ? .2 : P.speed > 5 ? 1.7 : .6;
    const S = this.state;
    if (S === 'idle' || S === 'notice') {
      const cone = Math.max(0, Math.cos(ang(this.yaw + this.hy - to))), prox = Math.max(0, 1 - dist / 25);
      let r = this.sees ? prox * noise * (.3 + cone) * .78 : 0; if (P.speed > 5 && dist < 11) r += .16; if (P.wet && P.speed > 1 && dist < 16) r += .07;
      if (this.cool > 0) r = 0; this.sus = Math.max(0, Math.min(1, this.sus + (r > .015 ? r : -.11) * dt));
      if (S === 'idle') {
        if (this.sus > .3) { this.set('notice'); game.onNotice(this); }
        else if ((this.wait -= dt) <= 0) { if (!this.goal) { for (let i = 0; i < 8; i++) { const a = Math.random() * 6.28, r2 = 4 + Math.random() * 8, x = this.p.x + Math.cos(a) * r2, z = this.p.z + Math.sin(a) * r2; if (Math.abs(x) < HALF - 2 && Math.abs(z) < HALF - 2 && !this.w.grid[this.w.cell(x, z)] && this.w.clear(this.p.x, this.p.z, x, z, .45)) { this.goal = [x, z]; break; } } if (!this.goal) this.wait = 1; } else if (this.step(...this.goal, 1, dt) || this.stuck > .6) { this.goal = null; this.stuck = 0; this.wait = 3 + Math.random() * 9; } }
        headYaw = Math.sin(t * .25 + this.d.length % 7 + this.p.x) * .25;
      } else { headYaw = ang(to - this.yaw); tilt = this.sus * .3; if (this.sus > .75 && this.t > 1.4) this.set('appraise'); else if (this.sus < .08) { this.set('idle'); this.wait = 1.5; } }
    } else if (S === 'appraise') {
      headYaw = ang(to - this.yaw); tilt = .35; if (this.t > .8) this.yaw = turn(this.yaw, to, dt * 1.6);
      this.lost = this.sees ? 0 : this.lost + dt;
      if (this.t > .7 && P.speed > 5 && dist < 17 && this.sees) this.alert(game, pan);
      else if (this.lost > 3 || dist > 24 || this.t > 24) this.leave(game);
      else if (dist < 1.75) { this.set('reach'); game.onReach(this); }
      else if (this.t > 1.8) this.travel(P.x, P.z, 1.5 + game.found * .1, dt);
    } else if (S === 'reach') {   // 手を出されるか、どうか
      this.yaw = turn(this.yaw, to, dt * 3); tilt = .35 + this.t * .1; arm = Math.min(1, this.t / 2.1);
      if (this.t > .5 && P.speed > .6) { if (this.danger || P.speed > 5) this.alert(game, pan); else if (dist > 3.2) this.leave(game); }
      else if (this.t > 3.6) { if (this.danger && Math.random() < game.found * .07) this.alert(game, pan); else this.leave(game); }
    } else if (S === 'windup') {   // 見つかった瞬間の硬直。逃げ出す猶予でもある
      headYaw = ang(to - this.yaw); tilt = 0; this.yaw = turn(this.yaw, to, dt * 6); arm = .3; if (this.t > .85) this.set('chase');
    } else if (S === 'chase') {
      arm = 1; this.lost = this.sees ? 0 : this.lost + dt; if (this.sees || dist < 6 || game.final) { this.lx = P.x; this.lz = P.z; }
      const sp = game.final ? 5.9 : Math.min(6.4, 5.7 + game.found * .15) - Math.max(0, this.t - 14) * .25;
      this.travel(this.lx, this.lz, Math.max(2, sp), dt);
      if (!this.danger && !game.final) { if (this.t > 2.2 || dist < 2.6) { this.setFace(1); this.cool = 12; this.set('stop'); game.onCalm(); } }
      else if (dist < 1.05) game.onCaught(this);
      else if (!game.final && (this.lost > 3.2 || this.t > 24)) { this.set('search'); this.setFace(1); game.onCalm(); }
    } else if (S === 'search') {
      if (this.t < 7 && !this.travel(this.lx, this.lz, 2.6, dt)) headYaw = 0; else headYaw = Math.sin(this.t * 1.6) * 1.5;
      if (this.sees && dist < 12 && P.speed > .3 && this.t > 1 && !P.crouch) this.alert(game, pan); else if (this.t > 11) this.leave(game, true);
    } else if (S === 'stop') { headYaw = ang(to - this.yaw); tilt = .6; if (this.t > 3.5) this.leave(game, true); }
    else if (S === 'stare') { headYaw = ang(to - this.yaw); tilt = .3; if (this.t > 3.4 + (this.delay || 0)) this.alert(game, pan); }
    if (this.fk !== 2 && (this.state === 'notice' || this.state === 'appraise' || this.state === 'reach' || this.state === 'stare')) this.setFaceOnce(1);
    if ((this.humT -= dt) <= 0) { this.humT = 4 + Math.random() * 5; const v = Math.max(0, 1 - dist / 22); if (v > .05 && this.state !== 'chase' && this.state !== 'windup') audio.hum(pan, v * .55, this.sus > .3); }
    this.pose(dt, t, headYaw, tilt, arm, dist);
  }
  setFaceOnce(k) { if (this.fk !== k) this.setFace(k); }
  leave(game, quiet) { this.set('idle'); this.sus = 0; this.cool = 13; this.setFace(0); this.wait = 0; this.goal = null; if (!quiet) game.onCalm(true); }
  pose(dt, t, headYaw, tilt, arm, dist) {
    const k = Math.min(1, dt * 7), run = this.sp > 4, w = Math.min(1, this.sp / 1.2);
    this.hy += (Math.max(-2.9, Math.min(2.9, headYaw)) - this.hy) * Math.min(1, dt * (this.state === 'windup' ? 14 : 2.3)); this.tilt += (tilt - this.tilt) * k * .5; this.reachA += (arm - this.reachA) * k; this.lean = (this.lean || 0) + ((run ? .32 : this.state === 'reach' ? .16 : 0) - (this.lean || 0)) * k;
    const s = Math.sin(this.walk), target = height(this.p.x, this.p.z); this.p.y += (target - this.p.y) * Math.min(1, dt * 12);
    this.g.rotation.y = this.yaw; this.head.rotation.set(this.state === 'reach' || dist < 3 ? .28 : 0, this.hy, this.tilt); this.torso.rotation.set(this.lean, 0, s * .06 * w); this.torso.position.y = .78 + Math.abs(s) * .05 * w + Math.sin(t * 1.4 + this.p.x) * .008;
    this.legs.forEach((l, i) => { l.rotation.x = (i ? 1 : -1) * s * (run ? .95 : .42) * w; });
    this.arms.forEach((a, i) => { const q = this.state === 'chase' || this.state === 'windup' ? this.reachA : i ? this.reachA : 0; a.rotation.z = (i ? 1 : -1) * (.16 - q * .33); a.rotation.x = -q * 1.32 + (1 - q) * (i ? -1 : 1) * s * .4 * w + (run ? Math.sin(t * 19 + i * 2) * .13 : 0); a.scale.y = 1 + q * (this.state === 'reach' ? -.3 : .12); });
    this.ears.forEach((e, i) => { e.rotation.x = run ? -.7 + Math.sin(t * 16 + i) * .12 : Math.sin(t * .9 + i) * .05 - .12; });
  }
}
