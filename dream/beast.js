import * as THREE from 'three';
import { A, Build, skin } from './assets.js';
import { POND, height, rng } from './land.js';
import { rawHead } from './crowd.js';
import { snd } from './sound.js';
// 池の怪物。氷の下で眠る3つの顔が起き上がり、上に1つ、下に2つの三角形になって、火を吐きながら追って来る。
const V = (x, y, z) => new THREE.Vector3(x, y, z), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), ez = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
export const RANGE = 15, NEAR = 9; const RISE = 2.8, N = 300;
// [氷の下での x, z, 向き], [起きたときの位置], 大きさ
const HEADS = [[[1.5, -2, .4], [0, 5.0, -.35], 1.75], [[-4.6, 3, 2.2], [-1.2, 2.4, .25], 1.42], [[4.4, 4.2, 4], [1.2, 2.4, .25], 1.42]];
// 炎と煙。粒は使い回す
export class Fire {
  constructor(scene) {
    this.i = 0; this.p = Array.from({ length: N }, () => ({ l: 0, m: 1, x: V(0, -99, 0), v: V(0, 0, 0), s: 0, k: 0 })); const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('q', new THREE.BufferAttribute(new Float32Array(N * 4), 4)); this.u = { h: { value: 700 }, t: { value: 0 } };
    this.m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: 'attribute vec4 q;uniform float h;varying vec4 w;varying float z;void main(){vec4 v=viewMatrix*vec4(position,1.);w=q;z=-v.z;gl_Position=projectionMatrix*v;gl_PointSize=q.x>=1.?0.:clamp(h*q.y/max(.3,-v.z),0.,420.);}',
      fragmentShader: `varying vec4 w;varying float z;uniform float t;float h2(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
        void main(){vec2 p=gl_PointCoord-.5;float a=w.w*6.28;p=mat2(cos(a),-sin(a),sin(a),cos(a))*p;float n=ns(p*5.+w.w*40.+vec2(0.,t*1.6))*.6+ns(p*11.+w.w*70.)*.4,r=length(p)*2.,b=smoothstep(1.,.1,r+(n-.5)*1.3)*smoothstep(1.,.7,r);if(b<.01)discard;float l=w.x;
        float f=b*(1.-smoothstep(.35,.85,l))*w.z,sm=b*b*smoothstep(.5,.8,l)*(1.-smoothstep(.8,1.,l))*.2;vec3 c=mix(vec3(3.4,2.3,1.0),vec3(2.2,.62,.10),smoothstep(.05,.45,l+(1.-b)*.4));c=mix(c,vec3(.7,.07,.01),smoothstep(.4,.9,l+(1.-b)*.3));float near=smoothstep(.3,1.2,z);
        gl_FragColor=vec4((c*f*.62+vec3(.10,.08,.09)*sm)*near,(f*.26+sm)*near);}` })); this.m.frustumCulled = false; this.m.renderOrder = 4; scene.add(this.m);
  }
  add(x, v, s, m, k = 1) { const o = this.p[this.i = (this.i + 1) % N]; o.x.copy(x); o.v.copy(v); o.s = s; o.l = 0; o.m = m; o.k = k; o.r = Math.random(); }
  clear() { for (const o of this.p) o.l = 9; this.update(0, 0); }
  update(dt, t) { const a = this.g.attributes.position, q = this.g.attributes.q; this.u.t.value = t; this.u.h.value = innerHeight * 1.1; this.p.forEach((o, i) => { o.l += dt / o.m; if (o.l < 1) { o.v.multiplyScalar(1 - 1.1 * dt); o.v.y += 1.7 * dt; o.x.addScaledVector(o.v, dt); const g = height(o.x.x, o.x.z) + .15; if (o.x.y < g) { o.x.y = g; o.v.y = Math.abs(o.v.y) * .3; } } a.setXYZ(i, o.x.x, o.x.y, o.x.z); q.setXYZW(i, Math.min(1, o.l), o.s * (.35 + 1.1 * Math.min(1, o.l)), o.k, o.r || 0); }); a.needsUpdate = q.needsUpdate = true; }
}
// 水にただよう髪 / 起き上がったあと、ぬれて垂れ下がる髪
function splay(r) { const b = new Build(); for (let i = 0; i < 170; i++) { const a = -.75 + r() * 4.64, L = 1 + r() * 1.5, p = [], w = (Math.sin(a * 5) + r() - .5) * .5, f = r() * 6; for (let k = 0; k < 6; k++) { const u = k / 5, q = a + w * u * u + .16 * Math.sin(u * 6 + f) * u, d = .56 + u * L; p.push([Math.cos(q) * d, .3 + Math.sin(q) * d * 1.1, .12 - u * .1 - .5 * u * (1 - u) + .05 * Math.sin(u * 9 + f)]); } b.tube(p, (t) => .012 * (1 - t * .7), 0xffffff, 10, 3); } return b.done(); }
function drape(r) { const b = new Build(); for (let i = 0; i < 230; i++) { const a = r() * 6.283, back = Math.sin(a) < .25, x = Math.cos(a), z = Math.sin(a), e = .55 + r() * .3; if (z > .55 && Math.abs(x) < .62) continue; const L = (back ? 2.3 : 1.7) * (.7 + r() * .5), f = r() * 6, w = .05 + r() * .07, p = [[x * .12, 1.13, z * .1 - .1], [x * .52, .98, z * .62 - .1], [x * .74, .45, z * .86 - .12]]; for (let k = 1; k < 5; k++) { const u = k / 4; p.push([x * (.77 + .10 * u) + w * Math.sin(u * 5 + f), .45 - L * u, z * (.88 + .05 * u) - .12 - e * .2 * u + w * Math.cos(u * 4 + f)]); } b.tube(p, (t) => (.022 + .012 * Math.sin(f)) * (1 - t * .75), 0xffffff, 12, 3); } return b.done(); }
export class Beast {
  constructor(scene) {
    const r = rng(41), g = rawHead('gaunt'), hot = this.hot = { value: 0 }; this.pos = V(0, 0, 0); this.fire = new Fire(scene);
    const m = skin({ key: 'gaunt', dry: 1, side: THREE.DoubleSide, uniforms: { hot }, fhead: 'uniform float hot;', color: 'if(part<.5)diffuseColor.rgb=mix(vec3(.25,.27,.27),vec3(.66,.655,.62),pl.r)*mix(.2,1.,cav)*(1.-vI.y*.5);else if(part>1.5)diffuseColor.rgb=mix(vec3(.22,.17,.10),vec3(.56,.50,.38),p2.r)*(.3+cav*.7);else diffuseColor.rgb=mix(vec3(.012,.008,.010),vec3(2.6,.75,.12),hot);', rough: 'if(part<.5)roughnessFactor=.42;' });
    const hm = new THREE.MeshStandardMaterial({ color: 0x0b090b, roughness: .38, side: THREE.DoubleSide }), hs = splay(r), hd = drape(r), eg = new THREE.SphereGeometry(1, 20, 14), em = this.em = new THREE.MeshStandardMaterial({ color: 0x050405, roughness: .08, emissive: 0xff7a1e, emissiveIntensity: 0, envMapIntensity: 1.6 });
    this.h = HEADS.map(([s, a, k]) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.morphTargetInfluences = [0, 0, 0]; const q = { o, s, k, at: V(...a), sp: new THREE.Mesh(hs, hm), dr: new THREE.Mesh(hd, hm), lie: new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, s[2])), home: V(POND.x + s[0], POND.y - k * .84 - .04, POND.z + s[1]), yaw: 0, pit: 0 }; q.sp.frustumCulled = q.dr.frustumCulled = false; o.add(q.sp, q.dr); o.scale.setScalar(k); for (const [x, y, z, e] of A.snowEyes.gaunt) { const b = new THREE.Mesh(eg, em); b.position.set(x, y, z - .012); b.scale.setScalar(e * .97); o.add(b); } scene.add(o); return q; });
    // 首から下は、地面を引きずる髪のかたまり
    { const b = new Build(); for (let i = 0; i < 250; i++) { const a = r() * 6.283, x = Math.cos(a), z = Math.sin(a), f = r() * 6, h = 1.6 + r() * 2.4, t = r() * 1.3; b.tube([[x * .75, h, z * .5 - .5], [x * 1.25 + .1 * Math.sin(f), h * .55, z * .8 - .5], [x * 1.5, .22, z * 1.05 - .6], [x * (1.7 + t * .3), .03, z * 1.2 - .8 - t], [x * (1.6 + t * .4) + .3 * Math.sin(f), .02, z * 1.2 - 1.2 - t * 1.9]], (u) => (.05 + .02 * Math.sin(f)) * (1 - u * .8), 0xffffff, 12, 3); } b.add(new THREE.CylinderGeometry(.55, 1.35, 3.2, 20, 6).translate(0, 1.6, -.5), 0xffffff); this.body = new THREE.Mesh(b.done(), hm); this.body.frustumCulled = false; scene.add(this.body); }
    this.light = new THREE.PointLight(0xff8a3a, 0, 26, 1.7); scene.add(this.light); this.reset();
  }
  reset() { this.state = 'sleep'; this.t = 0; this.k = 0; this.stir = 0; this.yaw = 0; this.cool = 2; this.jet = 0; this.jaw = this.smile = this.eye = 0; this.seen = 0; this.hot.value = 0; this.light.intensity = 0; this.pos.set(POND.x, POND.y, POND.z); this.fire.clear(); this.pose(0, 0, null); }
  get up() { return !['sleep', 'gone'].includes(this.state); }
  wake(P) { this.state = 'rise'; this.t = 0; this.yaw = Math.atan2(P.pos.x - this.pos.x, P.pos.z - this.pos.z); snd.ice(1, true); }
  to(p) { return Math.atan2(p.x - this.pos.x, p.z - this.pos.z); }
  turn(p, sp, dt) { const a = wrap(this.to(p) - this.yaw); this.yaw += Math.max(-sp * dt, Math.min(sp * dt, a)); return Math.abs(a); }
  // 炎の線の上に、だれが先に立っているか。手前の1人だけが燃える
  hit(p, r = .5) { const dx = p.x - this.pos.x, dz = p.z - this.pos.z, s = Math.sin(this.yaw), c = Math.cos(this.yaw), a = dx * s + dz * c, b = Math.abs(dx * c - dz * s); return a > .3 && a < this.reach && b < r + a * .085 ? a : 1e9; }
  // 追っている先に立ちふさがっているか
  line(p) { return Math.abs(wrap(this.to(p) - this.yaw)) < .2; }
  // だれかを燃やしたら 'me' か 'santa' を返す
  update(dt, t, P, santa, game) {
    const C = game.calm; this.t += dt; const d = Math.hypot(P.pos.x - this.pos.x, P.pos.z - this.pos.z); let out = null, look = P.pos;
    if (this.state === 'rise') { this.k = Math.min(1, this.t / (RISE * (C ? 1.4 : 1))); this.eye = ez(this.k * 1.6); this.turn(P.pos, 1, dt); if (this.k >= 1 && this.t > RISE * (C ? 1.4 : 1) + (C ? 1.6 : .7)) { this.state = 'chase'; this.t = 0; this.cool = 1; } }
    else if (this.state === 'chase') { this.cool -= dt; const a = this.turn(P.pos, C ? 1.1 : 1.7, dt), e = santa && this.line(santa) ? Math.min(d, Math.hypot(santa.x - this.pos.x, santa.z - this.pos.z)) : d, sp = (d > 22 ? C ? 5 : 6.4 : d > 10 ? C ? 5.2 : 6 : C ? 2.3 : 3.4) * Math.max(.25, 1 - a) * Math.min(1, this.t); this.pos.x += Math.sin(this.yaw) * sp * dt; this.pos.z += Math.cos(this.yaw) * sp * dt; if (d < 1.7) return 'me'; if (e < NEAR && a < .3 && this.cool <= 0) { this.state = 'breath'; this.t = 0; } }
    else if (this.state === 'breath') { // 口をあけて息を吸い、それから吐く
      const w = C ? 1.35 : 1.05, len = C ? 1.6 : 1.9; this.turn(P.pos, this.t < w ? C ? .35 : .5 : .15, dt); { const sp = this.t < w ? 1.8 : .5; this.pos.x += Math.sin(this.yaw) * sp * dt; this.pos.z += Math.cos(this.yaw) * sp * dt; } if (this.t > w && this.jet <= 0) { this.jet = 1; snd.fire(game.pan(this.pos.x, this.pos.z), C ? .35 : .8, len + .5); }
      if (this.t > w) { this.reach = Math.min(RANGE, (this.t - w) * 22); const s = santa ? this.hit(santa, .75) : 1e9, m = this.hit(P.pos, .4); if (s < 1e9 && s < m + .3) out = 'santa'; else if (m < 1e9) out = 'me'; this.blow(dt); }
      if (this.t > w + len) { this.state = 'chase'; this.t = 0; this.cool = C ? 3.6 : 2.4; this.jet = 0; } if (d < 1.4) out = 'me'; }
    else if (this.state === 'watch') { look = santa; this.jet = 0; this.turn(santa, .8, dt); if (this.t > (C ? 3.4 : 2.8)) { this.state = 'grin'; this.t = 0; } } // 燃えるのを見届ける
    else if (this.state === 'grin') { this.turn(P.pos, .9, dt); const f = Math.hypot(P.fwd.x, P.fwd.z) || 1; if (this.t > 1.4 && (-(P.pos.x - this.pos.x) * P.fwd.x - (P.pos.z - this.pos.z) * P.fwd.z) / f / (d || 1) > .82) this.seen += dt; if (this.seen > 1.7 || this.t > 9) { this.state = 'leave'; this.t = 0; this.out = this.to(P.pos) + Math.PI + .5; } } // こちらを見て、にやりとする
    else if (this.state === 'leave') { this.yaw += wrap(this.out - this.yaw) * (1 - Math.exp(-1.3 * dt)); const sp = 4.2 * ez((this.t - .8) / 3); this.pos.x += Math.sin(this.yaw) * sp * dt; this.pos.z += Math.cos(this.yaw) * sp * dt; if (this.t > 7.5) { this.state = 'gone'; return 'left'; } } // 顔だけこちらに向けたまま、霧の中へ去る
    if (this.up) { const e = height(this.pos.x, this.pos.z), y = this.state === 'rise' ? POND.y : Math.max(POND.y, e); this.pos.y += (y - this.pos.y) * (1 - Math.exp(-4 * dt)); } this.pose(dt, t, look); this.fire.update(dt, t); return out;
  }
  pose(dt, t, look) {
    const br = this.state === 'breath', hap = ['grin', 'leave'].includes(this.state), f = (k, v, s) => { this[k] += (v - this[k]) * (1 - Math.exp(-s * dt)); }; f('jaw', br ? 1 : this.state === 'rise' && this.k < .9 ? .7 : .06, br ? 4 : 2); f('smile', hap ? 1 : 0, 1.6); if (this.state === 'sleep') this.eye = this.stir; else if (this.state !== 'rise') f('eye', hap ? .75 : 1, 3); const glow = br ? (this.jet ? 1 : .55 * ez(this.t)) : 0; this.hot.value += (glow - this.hot.value) * (1 - Math.exp(-6 * dt)); this.em.emissiveIntensity = this.up ? .05 + this.hot.value * 1.4 : 0;
    const Y = V(0, 1, 0), body = new THREE.Quaternion().setFromAxisAngle(Y, this.yaw), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'); this.h.forEach((o, i) => {
      const k = this.state === 'sleep' ? 0 : this.state === 'rise' ? ez(this.k * 1.35 - i * .14) : 1, w = o.at.clone().applyQuaternion(body).add(this.pos), sw = Math.sin(t * 1.3 + i * 2); w.x += Math.cos(this.yaw) * sw * .06; w.z -= Math.sin(this.yaw) * sw * .06; w.y += Math.sin(t * 2.1 + i * 1.7) * .07; if (look && dt) { const y = wrap(Math.atan2(look.x - w.x, look.z - w.z) - this.yaw), p = Math.atan2(w.y - look.y - .1, Math.hypot(look.x - w.x, look.z - w.z)), lim = hap ? 3.1 : 1; o.yaw += (Math.max(-lim, Math.min(lim, y)) - o.yaw) * (1 - Math.exp(-(hap ? 2.2 : 4) * dt)); o.pit += (Math.min(.6, p) - o.pit) * (1 - Math.exp(-4 * dt)); }
      q.setFromEuler(e.set(o.pit * (br ? .8 : 1), this.yaw + o.yaw, (hap ? .22 : .06) * Math.sin(t * (hap ? .9 : 1.7) + i * 2.3), 'YXZ')); o.o.position.lerpVectors(o.home, w, k); o.o.position.y += Math.sin(k * Math.PI) * 1.2; o.o.quaternion.slerpQuaternions(o.lie, q, k); o.o.morphTargetInfluences[0] = this.jaw * (br && this.jet ? 1 + .06 * Math.sin(t * 37 + i) : 1); o.o.morphTargetInfluences[1] = this.smile; o.o.morphTargetInfluences[2] = this.eye; o.sp.scale.setScalar(Math.max(.001, 1 - k * 1.3)); o.dr.scale.set(1, Math.max(.001, k), 1); o.sp.visible = k < .77; o.dr.visible = k > .02; o.o.visible = this.state !== 'gone'; });
    this.body.visible = this.up; this.body.position.copy(this.pos); this.body.rotation.y = this.yaw + Math.sin(t * 1.1) * .05; this.body.scale.y = this.state === 'rise' ? Math.max(.01, ez(this.k * 1.2 - .2)) : 1; this.light.position.set(this.pos.x + Math.sin(this.yaw) * 2.2, this.pos.y + 2.4, this.pos.z + Math.cos(this.yaw) * 2.2); this.light.intensity = this.hot.value * (this.jet ? 60 + 14 * Math.sin(t * 29) : 12);
  }
  // 3つの口から、前へ炎
  blow(dt) { this.acc = (this.acc || 0) + dt * 150; const f = V(0, 0, 0), x = V(0, 0, 0), v = V(0, 0, 0); while (this.acc > 1) { this.acc--; const h = this.h[Math.random() * 3 | 0]; x.set(0, -.82, .78).applyMatrix4(h.o.matrixWorld); f.set(this.pos.x + Math.sin(this.yaw) * 9, this.pos.y + 1, this.pos.z + Math.cos(this.yaw) * 9).sub(x).normalize(); v.copy(f).multiplyScalar(13 + Math.random() * 4).add(V((Math.random() - .5) * 2, (Math.random() - .5) * 1.5, (Math.random() - .5) * 2)); this.fire.add(x, v, .75 + Math.random() * .6, .85 + Math.random() * .5); } }
}
