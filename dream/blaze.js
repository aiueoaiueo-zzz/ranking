import * as THREE from 'three';
import { Fire } from './beast.js';
import { snd } from './sound.js';
// 森の木が燃える。幹をなめて、火が上へのぼっていく
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export class Blaze {
  constructor(scene) { this.fire = new Fire(scene); this.fire.u.nw.value.set(1.1, 3.4, .6); this.light = new THREE.PointLight(0xff8438, 0, 34, 1.5); scene.add(this.light); this.tree = null; this.t = 0; }
  get on() { return !!this.tree; }
  start(tree, P) { this.tree = tree; this.t = this.acc = this.snd = 0; this.a = Math.atan2(P.pos.x - tree.x, P.pos.z - tree.z); this.c0 = tree.o?.c.clone(); }
  reset() { if (this.c0) this.tree.o.c.copy(this.c0); this.tree = this.c0 = null; this.light.intensity = 0; this.fire.clear(); }
  // びっくりあり: 飛び出した顔を、下から照らす
  flash(on, P) { if (on) { this.light.color.set(0xfff0dc); this.light.position.set(P.pos.x + P.fwd.x * .1, P.pos.y - 1.2, P.pos.z + P.fwd.z * .1); this.light.intensity = 3.2; } else if (!this.on) this.light.intensity = 0; else this.light.color.set(0xff8438); }
  update(dt, t, P, game) {
    const o = this.tree; if (!o) return; this.t += dt; const C = game.calm, h = Math.min(8, .5 + this.t * (C ? 1.6 : 2.6)), wrap = Math.min(3.14, .5 + this.t * 1.5); this.acc = Math.min(8, this.acc + dt * Math.min(270, 90 + this.t * 160));
    while (this.acc > 1) { this.acc--; const u = Math.random() ** 1.3, a = this.a + (Math.random() * 2 - 1) * wrap, r = o.r * (1.05 - .3 * u) + .05, s = Math.sin(a), c = Math.cos(a); this.fire.add(V(o.x + s * r, o.y + .35 + u * h, o.z + c * r), V(s * .45 + (Math.random() - .5) * .4, 1.1 + Math.random() * 1.7, c * .45 + (Math.random() - .5) * .4), .4 + Math.random() * .6 + u * .3, .65 + Math.random() * .6); }
    { const x = P.pos.x - o.x, z = P.pos.z - o.z, d = Math.hypot(x, z) || 1, k = Math.max(0, 2.6 - d) * (1 - Math.exp(-1.6 * dt)); P.pos.x += x / d * k; P.pos.z += z / d * k; } // 熱さに、後ずさる
    this.c0 && o.o.c.copy(this.c0).multiplyScalar(Math.max(.12, 1 - this.t * .35)); this.light.position.set(o.x + Math.sin(this.a) * 1.3, o.y + 1.2 + h * .35, o.z + Math.cos(this.a) * 1.3); this.light.intensity = Math.min(1, this.t / 1.2) * (46 + 9 * Math.sin(t * 27) + 6 * Math.sin(t * 43)); this.fire.update(dt, t);
    if ((this.snd -= dt) <= 0) { this.snd = 3.4; snd.fire(game.pan(o.x, o.z), (C ? .4 : .6) / (1 + .06 * Math.hypot(o.x - P.pos.x, o.z - P.pos.z)), 4); }
  }
}
