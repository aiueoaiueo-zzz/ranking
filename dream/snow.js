import * as THREE from 'three';
import { A, Build, tri, skin, eyeMat } from './assets.js';
import { FIELDS, STAGE, POND, pondD, height, floor, block, solidAt, clearAt, pathDist, rng } from './land.js';
import { rawHead } from './crowd.js';
import { santa } from './santa.js';
import { Beast } from './beast.js';
import { Shards } from './shards.js';
import { snd } from './sound.js';
// ステージ3 雪原。サンタのカカシは、目も耳もない。自分が雪につけた足あとだけを、1歩につき1歩、たどって来る。
// 池の怪物（beast.js）を起こしてしまったら、追われながらサンタに石を当てて、怪物の狙いをサンタに押しつける。
const V = (x, y, z) => new THREE.Vector3(x, y, z), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const GAP = 14, REACH = 1.25, GRAB = 1.6, CALLS = 3, STAY = 10, MID = 5, DRAG = 3.4; const CAP = 420, HOP = .24, UP = V(0, 1, 0);
const onIce = (x, z) => pondD(x, z) < POND.r + .3;
// 雪のくぼみ。kind 0:靴あと 1:杭のあと
function dent(kind) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), blob = (cx, cy, rx, ry, col, soft) => { x.save(); x.translate(cx, cy); x.scale(rx, ry); const g = x.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, col); g.addColorStop(soft, col); g.addColorStop(1, col.replace(/[\d.]+\)$/, '0)')); x.fillStyle = g; x.beginPath(); x.arc(0, 0, 1, 0, 7); x.fill(); x.restore(); };
  if (kind) { blob(64, 64, 58, 58, 'rgba(250,240,250,.55)', .5); blob(64, 64, 38, 38, 'rgba(38,30,52,.95)', .62); } else { blob(64, 42, 36, 42, 'rgba(250,240,250,.5)', .6); blob(64, 96, 30, 30, 'rgba(250,240,250,.5)', .6); blob(64, 42, 26, 34, 'rgba(44,34,64,.95)', .6); blob(64, 97, 21, 22, 'rgba(38,28,56,.95)', .6); for (let i = 0; i < 6; i++) { x.fillStyle = 'rgba(150,138,170,.35)'; x.fillRect(46, 18 + i * 10, 36, 3); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function lumpy() { const g = new THREE.SphereGeometry(.07, 20, 14), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) * 60, y = p.getY(i) * 60, z = p.getZ(i) * 60, k = 1 + .16 * Math.sin(x + 1) * Math.sin(y * 1.2) + .1 * Math.sin(z * 2.3 + y) + .06 * Math.sin(x * 4.1 + z * 3); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } g.computeVertexNormals(); return g; }
class Marks { // 雪に残るあと
  constructor(scene, kind, w, l) { const m = this.m = new THREE.InstancedMesh(new THREE.PlaneGeometry(w, l).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: dent(kind), transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), CAP); m.frustumCulled = false; m.renderOrder = 1; m.count = 0; this.i = 0; scene.add(m); }
  clear() { this.m.count = this.i = 0; }
  put(x, z, a) { const e = .15, n = onIce(x, z) ? UP : V(height(x - e, z) - height(x + e, z), 2 * e, height(x, z - e) - height(x, z + e)).normalize(), q = new THREE.Quaternion().setFromUnitVectors(UP, n).multiply(new THREE.Quaternion().setFromAxisAngle(UP, a)); this.m.setMatrixAt(this.i % CAP, new THREE.Matrix4().compose(V(x, floor(x, z) + (onIce(x, z) ? .014 : .045), z), q, V(1, 1, 1))); this.i++; this.m.count = Math.min(CAP, this.i); this.m.instanceMatrix.needsUpdate = true; }
}
class Santa {
  constructor(scene) {
    const G = santa(), mesh = ([g, m]) => new THREE.Mesh(g, m); this.g = new THREE.Group(); G.body.forEach((p) => this.g.add(mesh(p))); this.pack = mesh(G.pack); this.sling(); this.h = new THREE.Group(); this.h.position.set(0, 2.5, .04); G.head.forEach((p) => this.h.add(mesh(p)));
    const f = this.face = new THREE.Mesh(rawHead('old'), G.face); f.scale.setScalar(G.H); f.morphTargetInfluences = [0]; this.h.add(f); this.beard = mesh(G.beard); this.h.add(this.beard); this.g.add(this.h); this.g.traverse((o) => { o.frustumCulled = false; }); scene.add(this.g); this.pos = V(0, 0, 0); this.jaw = 0; this.burnt = G.burnt; this.mats = [...new Set([...G.body, ...G.head, G.beard].map((q) => q[1]))];
  }
  // 袋を背負いなおす
  sling() { this.g.add(this.pack); this.pack.position.set(.12, 1.5, -.52); this.pack.quaternion.identity(); this.pack.scale.setScalar(1); }
  char(k) { this.burnt.value = k; for (const m of this.mats) m.color.setScalar(1 - .94 * k); }
  // 根もとから、横へ倒れる
  topple(k) { this.fall = k; if (!k) return; const a = k * k * 1.5; this.g.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(V(Math.cos(this.fa), 0, -Math.sin(this.fa)), a)); this.g.position.y += .3 * k * k; }
  pose(t, C) { this.beard.position.set(0, -this.jaw * .17, -this.jaw * .03); this.beard.rotation.x = this.jaw * .25; const k = this.k < 1 ? this.k : 1, up = Math.sin(k * Math.PI); this.g.position.set(this.pos.x, this.pos.y + up * .34, this.pos.z); this.g.rotation.set(.05 + up * .16, this.yaw, this.tilt * (1 - up * .5), 'YXZ'); this.h.rotation.set(.12 + up * .3 - this.jaw * .25, 0, this.tilt * 3.4 + Math.sin(t * .7) * .03); if (this.kick > 0) { const q = this.kick, w = .85 * Math.sin(Math.min(1, (1 - q) * 3.2) * 1.571) * q ** .6; this.g.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(V(this.kz, 0, -this.kx), w)); this.g.position.y += .22 * Math.sin(Math.min(1, (1 - q) * 2.5) * 3.14); this.h.rotation.x -= w * .7; } this.h.position.set(0, 2.5 + this.jaw * .1, .04 + this.jaw * .3); this.face.morphTargetInfluences[0] = this.jaw * (1 + (C ? 0 : .12 * Math.sin(t * 31))); }
}
// 陶器の人形の顔。描いた眉とまつげ、頬紅。op が 0→1 で、当たった所から黒い穴とひびが広がる
const porcelain = (op) => skin({ key: 'doll', dry: 1, sleek: 1, uniforms: { op }, fhead: `uniform float op;vec2 h2(vec2 p){return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5);}
    float crk(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(float(x),float(y));float d=length(g+h2(i+g)-f);if(d<a){b=a;a=d;}else b=min(b,d);}return b-a;}`, color: `float ax=abs(vR.x);vec3 d=vec3(.86,.80,.755)*mix(.45,1.,cav);d=mix(d,vec3(.80,.26,.22),.6*exp(-pow((ax-.43)/.15,2.)-pow((vR.y+.33)/.13,2.))*step(.2,vR.z));d=mix(d,vec3(.50,.03,.03),smoothstep(.45,.8,vI.y));
    if(vR.z>.3){float br=vR.y-(.285-1.1*pow(ax-.30,2.));d=mix(d,vec3(.10,.05,.03),smoothstep(.022,.010,abs(br))*smoothstep(.12,.17,ax)*smoothstep(.52,.45,ax));vec2 e=vec2((ax-.29)/.185,(vR.y+.01)/.15);float el=length(e),an=atan(e.y,e.x);d=mix(d,vec3(.07,.035,.03),smoothstep(1.22,1.02,el)*step(.0,1.35-el));d=mix(d,vec3(.07,.035,.03),smoothstep(.55,.9,sin(an*26.))*smoothstep(1.5,1.35,el)*step(1.,el));}
    vec3 q=vR-vec3(.26,.52,.60);float r=length(q),w=tri(pT,1.1).r+.5*tri(pT,2.9).g;vec2 cp=vR.xy*2.3+vR.z*.7+(w-.9)*.35;float ln=min(crk(cp),crk(cp*2.1+4.)*1.6+.4*smoothstep(.5,1.1,r));float on=smoothstep(op*1.5,op*1.5-.12,r);d=mix(d,vec3(.03,.02,.018),smoothstep(.045,.012,ln)*on);float ho=r+.12*(w-.9);d=mix(d,vec3(.35,.31,.28),smoothstep(.215,.20,ho)*step(.02,op));d=mix(d,vec3(.004),smoothstep(.185,.175,ho)*step(.02,op));diffuseColor.rgb=d;`, rough: 'roughnessFactor=.17;' });
function snowman(scene, x, z, r, mats) {
  const s = .85 + r() * .4, g = new THREE.Group(), b = new Build(), lump = (rad, y, k) => { const q = new THREE.SphereGeometry(rad, 32, 22), p = q.attributes.position, v = V(0, 0, 0); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = v.clone().normalize(), f = 1 + .05 * Math.sin(n.x * 5 + k) * Math.sin(n.y * 4 + k * 2) + .025 * Math.sin(n.z * 13 + n.y * 9 + k); p.setXYZ(i, v.x * f, v.y * f * .9, v.z * f); } q.computeVertexNormals(); return q.translate(0, y, 0); };
  b.add(lump(.52, .36, r() * 9), 0xe6e2ee); b.add(lump(.36, .98, r() * 9), 0xe6e2ee); for (const e of [-1, 1]) b.tube([[e * .3, 1.02, 0], [e * .55, 1.14 + r() * .1, .05], [e * .82, 1.1 + r() * .3, .02]], .016, 0x2b2119, 6, 5); g.add(new THREE.Mesh(b.done(), mats.snow));
  const h = new THREE.Group(); h.position.y = 1.5; const c = new Build(); c.add(lump(.31, 0, r() * 9), 0xe6e2ee); for (const e of [-1, 1]) c.add(new THREE.SphereGeometry(.03, 10, 8).translate(e * .1, .05, .285), 0x0c0b0c); for (let i = 0; i < 6; i++) { const u = (i - 2.5) / 2.5; c.add(new THREE.SphereGeometry(.014, 7, 6).translate(u * .1, -.1 + u * u * .035, .285 - u * u * .02), 0x0c0b0c); }
  const shell = new THREE.Mesh(c.done(), mats.snow), u = { value: 0 }, face = new THREE.Mesh(mats.head, porcelain(u)); for (const [x, y, z, q] of A.snowEyes.doll) { const e = new THREE.Mesh(mats.eye, mats.iris); e.position.set(x, y, z - .01); e.scale.setScalar(q); face.add(e); } face.frustumCulled = false; face.scale.setScalar(.285); face.visible = false; h.add(shell, face); g.add(h); g.scale.setScalar(s); const y = height(x, z) - .06; g.position.set(x, y, z); g.rotation.y = r() * 6.28; scene.add(g); block(x, z, .5 * s);
  return { g, h, shell, face, u, x, y, z, s, yaw: g.rotation.y, hy: 0, open: 0 };
}
export class Snow {
  constructor(scene, cam, low) {
    this.scene = scene; this.cam = cam; const [cx, cz] = FIELDS[3].at, r = rng(77); this.c = [cx, cz]; this.g0 = V(POND.x, POND.y, POND.z);
    // はじまり: 池から離れた所。行く手にサンタ、その向こうに池
    { let b = 1e9; for (let i = 0; i < 72; i++) { const a = i / 72 * 6.283, x = POND.x + Math.sin(a) * 33, z = POND.z + Math.cos(a) * 33; if (Math.hypot(x - cx, z - cz) > STAGE.r - 7 || !clearAt(x, z, 1.5)) continue; let e = 0; for (let d = 3; d < 20; d += 1.5) { const px = x - Math.sin(a) * d, pz = z - Math.cos(a) * d; if (!clearAt(px, pz, 1)) e += 3; e += Math.max(0, height(px, pz) - height(x, z) - .4); } if (e < b) { b = e; this.start = V(x, 0, z); this.a0 = a; } } }
    const s = Math.sin(this.a0), c = Math.cos(this.a0); this.yaw0 = this.a0 + .1; this.post = V(this.start.x - s * 11 - c * 1.7, 0, this.start.z - c * 11 + s * 1.7); this.post.y = height(this.post.x, this.post.z); block(this.post.x, this.post.z, 1.6, true); block(this.start.x, this.start.z, 1.5, true);
    this.man = new Santa(scene); this.steps = new Marks(scene, 0, .4, .58); this.holes = new Marks(scene, 1, .5, .5);
    const mats = { snow: tri(A.plaster, A.plaster_n, 1.7, { rough: .75, bump: .5, dirt: .12 }), head: rawHead('doll'), eye: new THREE.SphereGeometry(1, 24, 16), iris: eyeMat() }; this.l = [];
    for (let i = 0; i < 4000 && this.l.length < 11; i++) { const a = r() * 6.28, d = 15 + r() * 24, x = POND.x + Math.sin(a) * d, z = POND.z + Math.cos(a) * d; if (Math.hypot(x - cx, z - cz) > STAGE.r - 3 || !clearAt(x, z, 1.4) || this.l.some((o) => Math.hypot(o.x - x, o.z - z) < 8)) continue; this.l.push(snowman(scene, x, z, r, mats)); }
    this.relic(scene); this.pond(r); this.flakes(low ? 500 : 1100); this.bag();
    { const m = this.bits = new THREE.InstancedMesh(lumpy(), new THREE.MeshStandardMaterial({ color: 0xdcd8e6, roughness: .8 }), 26); m.frustumCulled = false; m.count = 0; scene.add(m); this.bit = []; }
    this.slow = .85; this.glare = this.shut = 0; this.focus = 9; this.beast = new Beast(scene); this.glow = new THREE.PointLight(0xff7a2a, 0, 16, 1.8); scene.add(this.glow); const B = this.beast; this.warm = [this.ice0.g, this.bits, this.sack, this.tube, B.body, ...B.h.flatMap((o) => [o.sp, o.dr]), ...this.l.map((o) => o.face)]; this.reset();
  }
  // はじまりからは見えない、池の向こうの奥で黒く焼けて傾いている、別のカカシ。歩き回って見つける手がかり。池からのびた焼けあとと、そばの石
  relic(scene) {
    let q = null, m = 1e9; const [cx, cz] = this.c; for (let i = 0; i < 160; i++) { const a = this.a0 + (i % 2 ? 1 : -1) * (1.5 + (i % 40) * .04), d = POND.r + 10 + (i >> 2 & 3) * 2.5 + (i / 40 | 0), x = POND.x + Math.sin(a) * d, z = POND.z + Math.cos(a) * d; if (Math.hypot(x - cx, z - cz) > STAGE.r - 6) continue; const e = (solidAt(x, z) || !clearAt(x, z, 2) ? 99 : 0) + (this.l.some((o) => Math.hypot(o.x - x, o.z - z) < 4) ? 99 : 0) + Math.abs(Math.hypot(x - this.start.x, z - this.start.z) - 46) + 2 * Math.max(0, 30 - Math.hypot(x - this.post.x, z - this.post.z)); if (e < m) { m = e; q = { x, z, a }; } }
    const o = this.old = new Santa(scene); o.pos.set(q.x, height(q.x, q.z) - .1, q.z); o.yaw = q.a + Math.PI; o.tilt = 0; o.k = 1; o.jaw = .9; o.pose(0, true); o.fa = -q.a; o.topple(.56); o.char(.95); o.pack.visible = false; o.g.traverse((q) => { q.frustumCulled = true; }); /* 動かないので、画面の外では描かない */ block(q.x, q.z, .4); this.rq = q;
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); for (let i = 0; i < 90; i++) { const u = Math.random(), w = 10 + 26 * u, px = 64 + (Math.random() - .5) * w * 1.6, py = 24 + u * 80, g = x.createRadialGradient(px, py, 0, px, py, 8 + 12 * Math.random()); g.addColorStop(0, 'rgba(14,9,10,.5)'); g.addColorStop(1, 'rgba(16,11,12,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }
    const g = new THREE.PlaneGeometry(4.6, 6.4, 14, 18).rotateX(-Math.PI / 2), p = g.attributes.position, s = Math.sin(q.a), k = Math.cos(q.a); for (let i = 0; i < p.count; i++) { const u = p.getX(i), v = p.getZ(i) - 1.4, X = q.x + u * k + v * s, Z = q.z - u * s + v * k; p.setXYZ(i, X, floor(X, Z) + .05, Z); } g.computeVertexNormals(); const h = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 })); scene.add(h);
  }
  lay(things) { const q = this.rq; things.l.filter((o) => o.kind === 'stone').slice(-2).forEach((o, i) => { const a = q.a + (i ? 1.9 : -1.6), x = q.x + Math.sin(a) * (1.1 + i * .3), z = q.z + Math.cos(a) * (1.1 + i * .3); things.put(o, x, floor(x, z), z); }); }
  pond(r) {
    const N = 96, ring = (f, y) => { const g = new THREE.CircleGeometry(1, N).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), d = Math.hypot(p.getX(i), p.getZ(i)) * f(a); p.setXYZ(i, Math.cos(a) * d, y, Math.sin(a) * d); } return g; };
    const m = new THREE.MeshStandardMaterial({ color: 0x5d7486, roughness: .16, transparent: true, opacity: .36, envMapIntensity: .9 }); m.onBeforeCompile = (s) => { s.uniforms.tP = { value: A.plaster }; s.uniforms.tN = { value: A.plaster_n }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vG;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvG=(modelMatrix*vec4(position,1.)).xz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tP,tN;varying vec2 vG;float ic;').replace('#include <map_fragment>', `vec3 a=texture2D(tP,vG*.11).rgb,b=texture2D(tP,vG*.37).rgb;float cr=0.;for(int i=0;i<4;i++){float f=float(i),an=f*1.3+.4;vec2 d=vec2(cos(an),sin(an));float q=dot(vG,d)*.21+f*.37+.5*sin(dot(vG,d.yx)*.33+f)+.12*sin(dot(vG,d.yx)*1.9+f*2.);cr=max(cr,smoothstep(.012,.0,abs(fract(q)-.5))*.8);}
        ic=smoothstep(.60,.80,a.g*.7+b.r*.35);diffuseColor.rgb=mix(diffuseColor.rgb*(.55+.6*b.g),vec3(.72,.70,.78),max(ic,cr*.75));diffuseColor.a=mix(diffuseColor.a,1.,max(ic,cr*.6));`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness,.75,ic);').replace('#include <normal_fragment_maps>', 'vec2 q=texture2D(tN,vG*.21).xy*2.-1.;normal=normalize(normal+(viewMatrix*vec4(q.x,0.,q.y,0.)).xyz*.10);'); };
    const ice = new THREE.Mesh(ring((a) => POND.r + 1.1 + .8 * Math.sin(a * 3) + .5 * Math.sin(a * 5 + 1), 0), m); ice.position.copy(this.g0); this.scene.add(ice);
    this.ice0 = new Shards(this.scene, this.g0, r);
  }
  flakes(n) { const g = new THREE.BufferGeometry(), p = new Float32Array(n * 3); for (let i = 0; i < p.length; i++) p[i] = Math.random(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); this.fu = { t: { value: 0 }, h: { value: 300 } }; const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: this.fu, transparent: true, depthWrite: false, fog: false, vertexShader: 'uniform float t,h;varying float a;void main(){vec3 s=vec3(22.,12.,22.),q=position*s+vec3(sin(t*.5+position.y*40.)*.5+t*.35,-t*(.55+position.x*.4),cos(t*.4+position.x*30.)*.5);q-=s*floor((q-cameraPosition)/s+.5);vec4 v=viewMatrix*vec4(q,1.);a=smoothstep(11.,6.,length(v))*smoothstep(.5,1.6,-v.z);gl_Position=projectionMatrix*v;gl_PointSize=clamp(h*.02/-v.z,1.,9.);}', fragmentShader: 'varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(.86,.80,.90),a*.6*smoothstep(.5,.15,d));}' })); m.frustumCulled = false; m.renderOrder = 3; this.scene.add(m); }
  bag() { const g = new THREE.CylinderGeometry(.42, .5, 1.5, 40, 16, true), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + .07 * Math.sin(a * 9 + p.getY(i) * 3) + .03 * Math.sin(a * 23); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } g.computeVertexNormals(); const m = tri(A.cloth, A.cloth_n, 5, { bump: 1.3, dirt: .7, side: THREE.DoubleSide, vc: false }); m.color.set(0xa58455); m.emissive.set(0x2a2013); this.sack = new THREE.Mesh(g, m); this.sack.frustumCulled = false; this.cam.add(this.sack); this.tunnel(); }
  reset() {
    this.looks = this.off = 0; this.lim = 2; this.close = 99; const m = this.man; m.kick = 0; m.pos.copy(this.post); m.yaw = this.a0; m.tilt = .05; m.k = 1; m.jaw = 0; m.char(0); m.g.visible = true; m.sling(); this.fly = null; this.glow.color.set(0xff7a2a); this.sack.scale.setScalar(1); this.sack.material.color.set(0xa58455); this.sack.material.emissive.set(0x2a2013); this.beast.reset(); this.gaze = false; this.calls = 0; this.mid = 0; this.on = false; this.acc = 0; this.glow.intensity = 0; this.trail = []; this.i = -1; this.q = 0; this.wait = 0; this.runs = 0; this.still = 0; this.extra = true; this.idle = 0; this.mad = 0; this.state = 'post'; this.st = 0; this.side = 1; this.far = false; this.sting = 0; this.was = true; this.want = 0; this.shut = 0; this.broke = null; this.ice = false;
    this.steps.clear(); this.holes.clear(); this.sack.visible = this.tube.visible = false; m.pack.visible = true; m.kick = 0; m.h.rotation.y = 0; this.ice0.reset(); this.man.fall = 0; this.bit = []; this.bits.count = 0; for (const o of this.l) { o.shell.visible = true; o.face.visible = false; o.u.value = 0; o.open = o.hy = 0; o.h.rotation.y = 0; }
  }
  get gap() { return this.trail.length - 1 - this.i; }
  dist(P) { return Math.hypot(this.man.pos.x - P.pos.x, this.man.pos.z - P.pos.z); }
  seen(x, z, P, m = .1) { const dx = x - P.pos.x, dz = z - P.pos.z, d = Math.hypot(dx, dz) || 1, f = Math.hypot(P.fwd.x, P.fwd.z) || 1, a = Math.atan(Math.tan(this.cam.fov * Math.PI / 360) * this.cam.aspect); return (dx * P.fwd.x + dz * P.fwd.z) / d / f > Math.cos(Math.min(3, a + m + .4 / d)); }
  touch() { return false; }
  noise() {}
  edge(P) { if (this.far || this.state !== 'trail') return; this.far = true; this.i = Math.max(this.i, this.trail.length - 7); const o = this.trail[this.i]; this.land(o); snd.hop(0, .8); } // 外へ出ようとすると、すぐ後ろにいる
  // 自分が1歩ふむたびに呼ばれる
  imprint(P, run) {
    const x = P.pos.x, z = P.pos.z, a = P.speed > .2 && this.last ? Math.atan2(this.last.x - x, this.last.z - z) : P.yaw, s = this.side *= -1, o = { x: x + Math.cos(a) * .1 * s, z: z - Math.sin(a) * .1 * s, a }; this.last = { x, z }; this.trail.push(o); this.steps.put(o.x, o.z, a); this.still = 0; this.extra = false; this.idle = 0;
    if (this.state === 'trail' && this.mad <= 0) { this.q += run && !this.beast.up && ++this.runs % 4 === 0 ? 2 : 1; if (this.q === 1) this.wait = .2; }
    const ice = onIce(x, z); if (ice && (!this.ice || Math.random() < .08)) snd.ice(.22); this.ice = ice; return ice;
  }
  walk(dt, P) { const g = floor(P.pos.x, P.pos.z) + 1.6; P.pos.y += (g - P.pos.y) * (1 - Math.exp(-10 * dt)); if (Math.hypot(P.pos.x - this.c[0], P.pos.z - this.c[1]) < STAGE.r - 3) this.far = false; }
  land(o) { const m = this.man; m.pos.set(o.x, floor(o.x, o.z), o.z); m.k = 1; this.holes.put(o.x, o.z, 0); }
  // 物が当たったか
  struck(o, P, game) {
    const m = this.man, at = (x, y, z, r) => { for (let i = 0; i < 4; i++) { const k = i * .012; if (Math.hypot(o.p.x - o.v.x * k - x, (o.p.y - o.v.y * k - y) * .8, o.p.z - o.v.z * k - z) < r) return true; } return false; };
    if (['post', 'trail'].includes(this.state) && [.9, 1.5, 2.1, 2.6].some((h) => at(m.pos.x, m.pos.y + h, m.pos.z, .55))) { if (['rise', 'chase', 'breath', 'rage'].includes(this.beast.state)) this.fling(game); else this.enrage(P, game); this.knock(o, P, game); return true; }
    { const B = this.beast; if (B.up) for (const h of B.h) if (at(h.o.position.x, h.o.position.y - .1 * h.k, h.o.position.z, .92 * h.k)) { B.taunt(); return true; } }
    for (const s of this.l) if (!s.open && at(s.x, s.y + 1.5 * s.s, s.z, .6)) { s.open = .001; s.shell.visible = false; s.face.visible = true; for (let i = 0; i < 26; i++) { const a = Math.random() * 6.28; this.bit[i] = { p: V(s.x + Math.cos(a) * .2, s.y + (1.3 + Math.random() * .5) * s.s, s.z + Math.sin(a) * .2), v: V(Math.cos(a) * (.4 + Math.random()), 1 + Math.random() * 1.6, Math.sin(a) * (.4 + Math.random())), s: .5 + Math.random() * 1.2 }; } if (!game.calm) game.punch = .35; return true; }
    return [.4, .98].some((h) => this.l.some((s) => at(s.x, s.y + h * s.s, s.z, .5 * s.s)));
  }
  enrage(P, game) { this.mad = game.calm ? 4 : 7; if (this.state === 'post') this.join(P); this.q = 0; this.wait = game.calm ? 1.2 : .55; if (!game.calm) { game.punch = .5; } }
  // 物が当たると、のけぞって後ろへ飛ばされ、積もった雪がはじける
  knock(o, P, game) {
    const m = this.man, x = m.pos.x - P.pos.x, z = m.pos.z - P.pos.z, d = Math.hypot(x, z) || 1; m.k = 1; m.kick = 1; m.kx = x / d; m.kz = z / d; this.wait = Math.max(this.wait, game.calm ? 1.2 : .75);
    for (let i = 0; i < 14; i++) { const a = Math.random() * 6.28; this.bit[i] = { p: V(m.pos.x - m.kx * .25 + Math.cos(a) * .25, m.pos.y + 1.6 + Math.random() * .9, m.pos.z - m.kz * .25 + Math.sin(a) * .25), v: V(Math.cos(a) * 1.3 + m.kx, 1.2 + Math.random() * 1.8, Math.sin(a) * 1.3 + m.kz), s: .25 + Math.random() * .4 }; }
  }
  recoil(dt) { const m = this.man; if (!(m.kick > 0)) return; const v = 5.2 * m.kick ** 2 * dt, x = m.pos.x + m.kx * v, z = m.pos.z + m.kz * v; m.kick = Math.max(0, m.kick - dt * 1.7); if (!solidAt(x, z)) { m.pos.x = x; m.pos.z = z; } m.pos.y = floor(m.pos.x, m.pos.z); if (!m.kick) this.holes.put(m.pos.x, m.pos.z, 0); }
  // 怪物に追われているときに物を当てると、サンタがきりきり舞いして、背中の袋がまんなかの顔へ飛んでいく
  fling(game) { const m = this.man, B = this.beast; this.state = 'doomed'; this.st = 0; this.q = 0; m.k = 1; m.pos.y = floor(m.pos.x, m.pos.z); this.fly = { t: -.28, y: m.yaw, hit: 0 }; B.state = 'stay'; B.t = 0; B.jet = 0; if (!game.calm) game.punch = Math.max(game.punch, .4); }
  flying(dt, t, P, game) {
    const f = this.fly, m = this.man, B = this.beast, b = m.pack, C = game.calm, R = .34, h = B.h[0].o.position; f.t += dt;
    if (f.t < 0) { game.hold(); game.face(m.g.position.clone().add(V(0, 1.8, 0)), C ? 4 : 9); return; } if (f.t < .62) { const u = f.t / .62; m.yaw = f.y + 6.283 * (1 - (1 - u) ** 2); m.tilt = .42 * Math.sin(u * 9) * (1 - u); } else { m.yaw += wrap(B.to(m.pos) + Math.PI - m.yaw) * (1 - Math.exp(-3 * dt)); m.tilt = .05 + (B.foe ? .035 * Math.sin(t * 27) : 0); m.jaw += ((B.foe ? .9 : .25) - m.jaw) * (1 - Math.exp(-2 * dt)); }
    if (f.t > R && !f.from) { this.scene.attach(b); f.from = b.position.clone(); f.T = Math.max(.75, Math.min(1.5, f.from.distanceTo(h) / 15)) * (C ? 1.25 : 1); f.v = V(0, 0, 0); }
    if (f.from && !f.hit) { const u = Math.min(1, (f.t - R) / f.T), to = V(m.pos.x - h.x, 0, m.pos.z - h.z).normalize().multiplyScalar(1.2).add(h); b.position.lerpVectors(f.from, to, u); b.position.y += Math.sin(u * Math.PI) * 2.4; b.rotation.x += dt * 7; b.rotation.z += dt * 5; b.scale.setScalar(1 + .5 * Math.min(1, u * 2)); if (u >= 1) { f.hit = f.t; B.knock = 1; f.v.set(m.pos.x - h.x, 0, m.pos.z - h.z).normalize().multiplyScalar(1.6); snd.thud(game.pan(h.x, h.z), C ? .5 : .9, false); game.punch = Math.max(game.punch, C ? .1 : .45); } }
    else if (f.hit) { const y = floor(b.position.x, b.position.z) + .52; f.v.y -= 9.8 * dt; b.position.addScaledVector(f.v, dt); if (b.position.y < y) { if (f.v.y < -3) snd.thud(game.pan(b.position.x, b.position.z), .5, false); b.position.y = y; f.v.multiplyScalar(0); b.scale.lerp(V(1.65, 1.2, 1.65), .3); } else if (f.v.y) b.rotation.x += dt * 3; }
    // 飛んでいく袋と、当たった顔を、かならず見る。そのあと、3つの顔がサンタのほうを向く
    const s = f.hit ? f.t - f.hit : 0, end = C ? 2.6 : 2.1; if (f.hit && s > (C ? 1 : .8) && !B.foe) { B.foe = true; B.state = 'chase'; B.t = 0; B.cool = 1.1; } if (s < end) { game.hold(); game.face(f.hit ? s < .5 ? h : V(h.x, h.y - .8, h.z) : f.from ? b.position : m.g.position.clone().add(V(0, 1.8, 0)), C ? 4 : 9); } else if (!f.done) { f.done = true; game.go(); }
  }
  // すぐ後ろに立つ
  snug(P, d) { const a = P.yaw, m = this.man; m.pos.x = P.pos.x + Math.sin(a) * d; m.pos.z = P.pos.z + Math.cos(a) * d; m.pos.y = floor(m.pos.x, m.pos.z); m.k = 1; m.yaw = a + Math.PI; this.i = Math.max(0, this.trail.length - 1 - Math.round(d / .85)); this.q = 0; }
  // 足あとに気づいて、たどり始める
  join(P, back) { const n = this.trail.length; if (back) { this.i = Math.max(0, n - 1 - GAP); this.land(this.trail[this.i]); } else { let b = 1e9; this.trail.forEach((o, i) => { const d = Math.hypot(o.x - this.man.pos.x, o.z - this.man.pos.z); if (d < b) { b = d; this.i = i - 1; } }); } this.state = 'trail'; this.st = 0; this.face(P); }
  face(P) { const o = this.trail[this.i + 1] || P.pos, m = this.man; if (Math.hypot(o.x - m.pos.x, o.z - m.pos.z) > .05) m.yaw = Math.atan2(o.x - m.pos.x, o.z - m.pos.z); }
  hop(P) {
    const m = this.man; let j = this.i + 1; const n = this.trail.length, c = this.trail[this.i]; if (c) for (let k = n - 1; k > this.i + 5; k--) if (Math.hypot(this.trail[k].x - c.x, this.trail[k].z - c.z) < .7) { j = k; break; } // 足あとが交わると、新しいほうへ乗り移る
    this.i = Math.min(j, n - 1); const o = j < n ? this.trail[j] : { x: P.pos.x, z: P.pos.z }; m.from = m.pos.clone(); m.to = V(o.x, floor(o.x, o.z), o.z); const d = m.to.distanceTo(m.from); if (j >= n && d > .9) m.to.lerpVectors(m.from, m.to, Math.min(1, .9 / d)).setY(floor(m.to.x, m.to.z)); if (d > .05) m.yaw = Math.atan2(m.to.x - m.from.x, m.to.z - m.from.z); m.k = 0; m.tilt = (this.i % 2 ? 1 : -1) * (.04 + Math.random() * .05);
  }
  update(dt, t, P, game) {
    const m = this.man, C = game.calm, d = this.dist(P); this.st += dt; this.sting -= dt; const see = this.seen(m.pos.x, m.pos.z, P);
    if (this.state === 'post') { const n = this.trail.length; if (d < 9 && !this.seen(m.pos.x, m.pos.z, P, .3)) m.yaw = Math.atan2(P.pos.x - m.pos.x, P.pos.z - m.pos.z); // 目を離すと、こちらを向いている
      if ((n > GAP || this.st > 25 && n > 2) && (d > 5 && !this.seen(m.pos.x, m.pos.z, P, .3) || n > 60)) this.join(P, true); }
    if (this.state === 'trail') {
      this.still = P.speed < .2 ? this.still + dt : 0; if (this.still > .4 && !this.extra) { this.extra = true; this.q++; this.wait = .1; } // 止まると、1歩だけ多く聞こえる
      if (this.still > (C ? 6 : 4)) { this.idle += dt; if (this.idle > (C ? 4 : 2.6)) { this.idle = 0; this.q++; } }
      if (this.mad > 0) { this.mad -= dt; if (this.wait <= 0 && this.q < 1) { this.q = 1; this.wait = C ? .25 : .02; } } m.jaw += ((this.mad > 0 ? 1 : 0) - m.jaw) * (1 - Math.exp(-(C ? 1.5 : 6) * dt));
      if (m.k >= 1) { this.wait -= dt; if (this.q > 0 && this.wait <= 0) { this.q--; this.hop(P); } }
      else { m.k = Math.min(1, m.k + dt / (this.mad > 0 ? HOP * .8 : HOP)); m.pos.lerpVectors(m.from, m.to, m.k); if (m.k >= 1) { this.holes.put(m.pos.x, m.pos.z, 0); { const g = game.pan(m.pos.x, m.pos.z), v = (C ? .5 : 1) / (1 + d * .1), q = 1 - pondD(m.pos.x, m.pos.z) / POND.r; if (q > 0) snd.peg(g, v, q); else snd.hop(g, v); } // 真ん中へ来るほど、大きくきしむ
        if (this.dist(P) < REACH && !(this.beast.up && (C || ['breath', 'rage'].includes(this.beast.state)))) this.grab(P, game); } }
      if (see && !this.was && d < 5.5 && this.sting <= 0 && !C && this.state === 'trail') { this.sting = 9; game.punch = Math.max(game.punch, d < 3.6 ? .7 : .3); }
    }
    this.close = d; if (!C && this.state === 'trail' && !this.beast.up) { // びっくりあり: ふり返ると遠い、また遠い、と思わせて、次は目の前
      if (see && !this.was) this.looks++; this.off = see ? 0 : this.off + dt; if (this.looks >= this.lim && this.off > .9) { this.looks = 0; this.lim = 2 + Math.floor(Math.random() * 4); this.snug(P, 2.5); } }
    this.recoil(dt); if (this.state === 'doomed') this.flying(dt, t, P, game);
    this.was = see; m.pose(t, C);
    // 池から顔が起き上がるあいだは、足が止まり、目がそちらへ向く。にやりとするときも、見のがさない
    { const B = this.beast, up = B.state === 'rise' && B.t < 2.7 && !['grab', 'doomed', 'drag'].includes(this.state); if (up) { if (!this.gaze && !game.calm) game.jolt(.8); game.hold(); game.face(B.h[0].o.position, game.calm ? 3 : 26); } else if (this.gaze && !['grab', 'doomed', 'drag'].includes(this.state)) game.go(); this.gaze = up; if (B.state === 'grin' && B.seen < .6 && B.t > .2) game.face(B.h[0].o.position, 3); }
    if (this.state === 'grab') return this.hold(dt, t, P, game); if (this.state === 'drag') return this.drag(dt, t, P, game); if (this.state === 'burn') this.burn(dt, t, C); if (this.state === 'scorch') { this.beast.update(dt, t, P, null, game); this.look(dt, t, P, C); return this.scorch(dt, P, game); }
    { const e = this.fight(dt, t, P, game); if (e) return e; }
    this.want = this.state === 'trail' ? Math.max(this.mad > 0 ? .7 : 0, Math.min(1, 1.15 - d / 13)) * (d < 18 ? 1 : .6) : 0; this.want = Math.max(0, this.want); this.focus = see && d < 14 ? Math.max(1.2, d - .3) : 9; { const B = this.beast, q = Math.hypot(B.pos.x - P.pos.x, B.pos.z - P.pos.z); if (['rise', 'chase', 'breath', 'rage'].includes(B.state)) this.want = Math.max(this.want, Math.min(1, 1.25 - q / 24)); if (B.up && this.seen(B.pos.x, B.pos.z, P)) this.focus = Math.max(1.4, q - .6); } for (const o of this.l) { const q = Math.hypot(o.x - P.pos.x, o.z - P.pos.z); if (q < Math.min(7, this.focus) && this.seen(o.x, o.z, P, -.35)) this.focus = Math.max(1.1, q - .2); } if (P.pitch < -.22) this.focus = Math.min(this.focus, 1.6 / Math.sin(-P.pitch)); this.look(dt, t, P, C); return null;
  }
  // 池の怪物を起こすもの: 岸から氷へ3回のる（CALLS）か、真ん中（MID）に10秒いる。近づくほど、薄く目を開けていく
  pondWatch(dt, P, game) {
    const D = pondD(P.pos.x, P.pos.z), B = this.beast; if (B.state !== 'sleep' ) return; const on = D < POND.r - .3;
    if (on && !this.on) { this.on = true; this.calls++; if (this.calls > 1) snd.ice(.3 + this.calls * .15); } else if (!on && D > POND.r + .8) this.on = false; // ふちで足ぶみしても、1回と数える
    this.mid = D < MID ? this.mid + dt : Math.max(0, this.mid - dt * .5); if (D < MID && Math.floor(this.mid / 3) !== Math.floor((this.mid - dt) / 3)) snd.ice(.2 + this.mid * .05); const sd = pondD(this.man.pos.x, this.man.pos.z), s = Math.min(1, Math.max(this.mid / STAY, (this.calls - 1) / CALLS, this.state === 'trail' && sd < POND.r + 7 ? .6 + .1 * Math.min(3, game.fails) : 0)); // サンタが近くへ来ると、氷の下の目が開く
    B.stir += (s * .8 - B.stir) * (1 - Math.exp(-2 * dt)); if (this.calls >= CALLS || this.mid >= STAY) { B.wake(P); this.burst(); if (!game.calm) game.punch = .6; }
  }
  // 顔が起き上がった所の氷が割れて、破片が飛ぶ
  burst() { const B = this.beast; this.ice0.go(B.h.map((o) => o.home)); for (let i = 0; i < 70; i++) { const h = B.h[i % 3].home, a = Math.random() * 6.28, d = Math.random() * 1.8; B.fire.add(V(h.x + Math.cos(a) * d, POND.y + .1, h.z + Math.sin(a) * d), V(Math.cos(a) * (.5 + Math.random()), 1 + Math.random() * 2.4, Math.sin(a) * (.5 + Math.random())), .5 + Math.random() * .9, .9 + Math.random() * 1.2, -1); } }
  // サンタが燃える。黒くこげて、横へ倒れる。倒れる向きは、怪物を見る目をさえぎらないほう
  ignite(P, game) { const m = this.man, a = Math.atan2(m.pos.x - P.pos.x, m.pos.z - P.pos.z), B = this.beast.pos, s = (B.x - m.pos.x) * Math.cos(a) - (B.z - m.pos.z) * Math.sin(a) > 0 ? -1 : 1; this.state = 'burn'; this.st = 0; this.q = 0; m.k = 1; m.fa = a + s * 1.45; m.pos.y = floor(m.pos.x, m.pos.z); this.broke = m.pos.clone(); this.want = 0; this.down = false; snd.fire(game.pan(m.pos.x, m.pos.z), game.calm ? .6 : .9, 5); }
  burn(dt, t, C) {
    const m = this.man, f = this.beast.fire, T = C ? 2.8 : 2.2, k = Math.max(0, Math.min(1, (this.st - T) / 1)), heat = Math.min(1, this.st * 1.4) * (1 - .8 * Math.max(0, Math.min(1, (this.st - T - .6) / 1.2))) * Math.max(0, 1 - Math.max(0, this.st - 9) / 5); m.char(Math.min(1, this.st / T)); m.jaw += ((this.st < T ? 1 : .35) - m.jaw) * (1 - Math.exp(-4 * dt)); m.tilt = .05 + (k ? 0 : (C ? .04 : .11) * Math.sin(t * 9) * heat); m.pose(t, C); m.topple(k);
    if (k >= 1 && !this.down) { this.down = true; snd.fall(C ? .4 : .6); }
    this.acc = Math.min(9, (this.acc || 0) + dt * 75 * heat); const p = V(0, 0, 0), low = k > .5 ? .55 : 1; while (this.acc > 1) { this.acc--; const a = Math.random() * 6.28, h = Math.random(), r = .45 - h * .2; p.set(Math.cos(a) * r, .5 + h * 2.3, Math.sin(a) * r).applyQuaternion(m.g.quaternion).add(m.g.position); f.add(p, V(0, (.8 + Math.random()) * low, 0), (.55 + Math.random() * .5) * low, (.7 + Math.random() * .6) * low); }
    this.glow.position.set(0, 1.6, 0).applyQuaternion(m.g.quaternion).add(m.g.position); this.glow.position.y += .4; this.glow.intensity = heat * (38 + 9 * Math.sin(t * 23) + 6 * Math.sin(t * 37));
  }
  // 自分が燃える。炎が目の前をおおい、暗くなる
  scorch(dt, P, game) { const f = this.beast.fire, C = game.calm; this.acc = Math.min(6, (this.acc || 0) + dt * (C ? 18 : 60)); while (this.acc > 1) { this.acc--; const a = P.yaw + (Math.random() - .5) * 1.5, d = 1.3 + Math.random(); f.add(V(P.pos.x - Math.sin(a) * d, P.pos.y - .9 + Math.random() * .7, P.pos.z - Math.cos(a) * d), V(0, 1.6, 0), .8 + Math.random() * .6, .7); } this.shut = Math.max(0, (this.st - (C ? .8 : .5)) / (C ? 1.2 : .8)); return this.st > (C ? 2 : 1.3) ? 'lost' : null; }
  // 怪物の番。だれかが燃えたか、去っていったか
  fight(dt, t, P, game) {
    this.pondWatch(dt, P, game); const B = this.beast, e = B.update(dt, t, P, ['post', 'trail', 'burn', 'doomed'].includes(this.state) ? this.man.pos : null, game);
    if (e === 'santa' && this.state !== 'burn') { this.ignite(P, game); B.foe = false; B.state = 'watch'; B.t = 0; } else if (e === 'me' && this.state !== 'burn') { this.state = 'scorch'; this.st = 0; this.acc = 0; game.hold(); if (!game.calm) { game.punch = 1; navigator.vibrate?.([60, 30, 200]); } } else if (e === 'left') return 'clear'; return null;
  }
  // びっくりあり: 追いつかれた瞬間、目の前に顔が出る。のみこまれて暗くなったら、袋の中で引きずられていく
  inside(dt, t, P, game) {
    const m = this.man, a = this.st, r = (q) => (Math.random() - .5) * q; P.pitch += (0 - P.pitch) * (1 - Math.exp(-40 * dt)); if (a >= .74) { this.pull(P); return null; }
    if (!this.popped) { this.popped = true; for (let i = 0; i < 25; i++) { const y = P.yaw + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .26; if (![.9, 1.6, 2.2].some((d) => solidAt(P.pos.x - Math.sin(y) * d, P.pos.z - Math.cos(y) * d))) { P.yaw = y; break; } } }
    this.gy = P.yaw; m.yaw = this.gy; const e = 1 - (1 - Math.min(1, a / .05)) ** 2, q = Math.min(1, Math.max(0, a - .34) / .3) ** 2, D = 1.86 - q * .72; this.shut = Math.max(0, (a - .62) / .08);
    m.pos.set(P.pos.x - Math.sin(this.gy) * D + r(.03), P.pos.y - 1.6 - .9 + q * .26 - (1 - e) * 1.3 + r(.03), P.pos.z - Math.cos(this.gy) * D + r(.03)); m.tilt = .09 * Math.sin(t * 47); m.jaw = Math.min(1, a / .08) * (1.05 + q * .35); m.pose(t, false); this.focus = D - .82; this.glow.color.set(0xffe9d2); this.glow.position.set(P.pos.x - Math.sin(this.gy) * .25, P.pos.y - .55, P.pos.z - Math.cos(this.gy) * .25); this.glow.intensity = 1.5 - q * .7;
    this.want = 1; this.look(dt, t, P, false); return null;
  }
  // 袋の口から外が見える。c が 0→1 で、口がしぼられて閉じる
  tunnel() { const U = 72, W = 26, g = new THREE.BufferGeometry(), ix = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((U + 1) * (W + 1) * 3), 3)); for (let j = 0; j < W; j++) for (let i = 0; i < U; i++) { const o = j * (U + 1) + i; ix.push(o, o + 1, o + U + 1, o + 1, o + U + 2, o + U + 1); } g.setIndex(ix); this.tube = new THREE.Mesh(g, this.sack.material); this.tube.frustumCulled = false; this.cinch(0, 0); this.cam.add(this.tube); }
  cinch(c, t) { const U = 72, W = 26, p = this.tube.geometry.attributes.position; for (let j = 0; j <= W; j++) for (let i = 0; i <= U; i++) { const v = j / W, a = i / U * 6.2832, u = Math.max(0, (v - .55) / .45), lip = u * u, up = Math.max(0, Math.sin(a)), fold = (.022 + .012 * lip) * Math.sin(a * 13 + Math.sin(v * 5) * 1.4 + Math.sin(a * 2) * 1.6) + (.014 + .012 * lip) * Math.sin(a * 5 + v * 4 + 1) + .008 * Math.sin(a * 31 + v * 9), r = (.5 + .03 * Math.sin(v * 9 + t * 5 + a * 2) + fold) * (1 - (.12 + .86 * c) * lip); p.setXYZ(j * (U + 1) + i, Math.cos(a) * r, Math.sin(a) * r * .95 + lip * (.05 + .1 * up), .5 - v * 1.5 - lip * .1 * up); } p.needsUpdate = true; this.tube.geometry.computeVertexNormals(); }
  // 引きずっていく向き。障害物のない、広いほうへ
  pull(P) {
    const m = this.man, B = this.beast; let b = -1e9; for (let i = 0; i < 48; i++) { const y = i * .131, s = -Math.sin(y), c = -Math.cos(y); let e = Math.cos(y - P.yaw); for (let d = .5; d < 10; d += .5) { const x = P.pos.x + s * d, z = P.pos.z + c * d; if ([-.6, 0, .6].some((q) => solidAt(x + c * q, z - s * q))) e -= 12 - d; e -= Math.max(0, Math.hypot(x - this.c[0], z - this.c[1]) - STAGE.r) * .3; if (B.up) e -= Math.max(0, 5 - Math.hypot(x - B.pos.x, z - B.pos.z)); } if (e > b) { b = e; this.gy = y; } }
    this.state = 'drag'; this.st = 0; this.o = P.pos.clone(); this.far1 = 0; this.hopN = -1; this.glow.intensity = 0; B.fire.clear(); m.yaw = this.gy + Math.PI; m.jaw = 0; m.pack.visible = false; this.sack.material.color.set(0x7d6440); this.sack.material.emissive.set(0x1c140b);
  }
  // 袋に入れられ、ひと跳びごとに、ぐいと引きずられる。さいごにこちらをふり返り、口がしぼられる
  drag(dt, t, P, game) {
    const m = this.man, s = this.st - .45, T = .62, n = Math.floor(s / T), u = s / T - n, fs = -Math.sin(this.gy), fc = -Math.cos(this.gy), pull = (x) => { const k = Math.floor(x), f = x - k; return k + 1 - (1 - Math.min(1, f / .7)) ** 2.4; }; this.shut = Math.max(0, 1 - this.st / .45 * .95 - (s > 0 ? 1 : 0)); if (s > DRAG) this.shut = Math.min(1, (s - DRAG) / .3);
    const go = s > 0 ? pull(s / T) * .85 : 0, lead = s > 0 ? (n + Math.min(1, u * 1.6)) * .85 : 0; if (s > 0 && n !== this.hopN) { this.hopN = n; if (n) this.holes.put(m.pos.x, m.pos.z, 0); snd.hop(0, .55); snd.haul(.8); game.punch = Math.max(game.punch, .32); }
    P.pos.x = this.o.x + fs * go; P.pos.z = this.o.z + fc * go; P.pos.y = floor(P.pos.x, P.pos.z) + .52 + .05 * Math.exp(-u * 6) * Math.sin(u * 40); P.yaw = this.gy + .05 * Math.sin(s * 5.1); P.pitch = .15 + .03 * Math.sin(u * 6.28);
    m.pos.set(this.o.x + fs * (lead + 3.7), 0, this.o.z + fc * (lead + 3.7)); m.pos.y = floor(m.pos.x, m.pos.z); m.k = s > 0 ? Math.min(1, u * 1.6) : 1; m.tilt = (n % 2 ? 1 : -1) * .07; m.yaw = this.gy + Math.PI; m.pose(t, true); m.k = 1; const back = Math.max(0, Math.min(1, (s - DRAG + 1.75) / .8)); m.h.rotation.y = 3.0 * back * back * (3 - 2 * back); if (back > .5) m.h.rotation.x = -(back - .5) * 1.1;
    const c = Math.max(0, Math.min(1, (s - DRAG + .75) / .75)); this.tube.visible = true; this.sack.visible = false; this.cinch(c * c, s); this.focus = 3; this.want = .5; this.look(dt, t, P, true); return s > DRAG + .35 ? 'lost' : null;
  }
  // 曲と環境音を消すとき / 曲を大きくするとき（びっくりあり）
  get mum() { return this.beast.gulp || this.state === 'trail' && this.close < 2.7; }
  get chased() { return ['rise', 'chase', 'breath', 'rage'].includes(this.beast.state) || this.state === 'grab'; }
  get quiet() { return this.state === 'drag'; }
  grab(P, game) { this.popped = false; this.state = 'grab'; this.st = 0; this.want = 1; game.hold(); this.q = 0; const m = this.man; this.gy = Math.atan2(P.pos.x - m.pos.x, P.pos.z - m.pos.z); if (!game.calm) game.jolt(1.5); }
  // つかまる: 顔が目の前で開き、袋をかぶせられる
  hold(dt, t, P, game) {
    if (!game.calm) return this.inside(dt, t, P, game);
    const m = this.man, C = true, L = GRAB * 1.7, k = Math.min(1, this.st), want = Math.atan2(-(m.pos.x - P.pos.x), -(m.pos.z - P.pos.z)); P.yaw += wrap(want - P.yaw) * (1 - Math.exp(-4 * dt)); P.pitch += (.04 - P.pitch) * (1 - Math.exp(-8 * dt)); m.yaw = this.gy;
    const near = Math.min(1, this.st / (L * .55)) ** 2, D = 1.85 - near * .42, x = P.pos.x - Math.sin(this.gy) * D, z = P.pos.z - Math.cos(this.gy) * D; m.pos.x += (x - m.pos.x) * k; m.pos.z += (z - m.pos.z) * k; m.pos.y = floor(P.pos.x, P.pos.z) - (.86 - near * .22) * k; m.tilt = .07 * Math.sin(t * 3); m.jaw = Math.max(m.jaw, Math.min(1, this.st / 1.6)); m.pose(t, C); this.focus = D - .72; this.want = 1; this.look(dt, t, P, C);
    const u = (this.st - L * .55) / (L * .4); if (u > 0) { this.sack.visible = true; this.sack.position.set(0, 1.35 - 1.35 * Math.min(1, u), 0); this.shut = Math.max(0, u - 1) * 6; } return this.st > L ? 'lost' : null;
  }
  // 雪だるまと、降る雪。見ていない間に、頭だけがこちらを向く。サンタが燃えたら、みなそれを見る
  look(dt, t, P, C) {
    this.fu.t.value = t; this.fu.h.value = innerHeight; for (const o of this.l) { const a = this.broke || P.pos, see = this.seen(o.x, o.z, P, .15), v = Math.max(-2.6, Math.min(2.6, wrap(Math.atan2(a.x - o.x, a.z - o.z) - o.yaw))); if (!see || o.open) o.hy += wrap(v - o.hy) * (1 - Math.exp(-(o.open ? C ? 1 : 3 : 2) * dt)); o.h.rotation.y = o.hy; if (o.open) { o.open += dt; o.u.value = Math.min(1, o.open / (C ? 7 : 3)); } }
    if (this.bit.length) { const M = new THREE.Matrix4(); this.bits.count = this.bit.length; this.bit.forEach((b, i) => { b.v.y -= 9.8 * dt; b.p.addScaledVector(b.v, dt); const y = floor(b.p.x, b.p.z) + .03; if (b.p.y < y) { b.p.y = y; b.v.set(0, 0, 0); } this.bits.setMatrixAt(i, M.compose(b.p, b.q ||= new THREE.Quaternion().setFromEuler(new THREE.Euler(i * 1.7, i * 2.3, i)), V(b.s, b.s * .8, b.s))); }); this.bits.instanceMatrix.needsUpdate = true; }
    this.ice0.update(dt, t);
  }
  title(dt, T, P, cam) { const a = this.a0 + .1 + Math.sin(T * .08) * .07, p = this.post, s = Math.sin(this.a0), c = Math.cos(this.a0); cam.position.set(p.x + Math.sin(a) * 6.2 - c * -.9, 0, p.z + Math.cos(a) * 6.2 + s * -.9); cam.position.y = height(cam.position.x, cam.position.z) + 1.5; cam.fov = 56; cam.updateProjectionMatrix(); cam.lookAt(p.x, p.y + 2.1, p.z); P.pos.copy(cam.position); this.man.pose(T, true); this.look(dt, T, P, true); return 6; }
  // 描画プログラムの準備用に、隠してある物をすべて出す
  ready(P) { for (const o of this.warm) o.visible = true; this.bits.count = 1; for (const o of this.ice0.m) o.count = 1; this.steps.put(this.start.x, this.start.z, 0); this.holes.put(this.start.x, this.start.z, 0); P.pos.copy(this.start); this.look(.016, 0, P, true); }
}
