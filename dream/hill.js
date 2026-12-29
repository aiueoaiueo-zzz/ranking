import * as THREE from 'three';
import { skin, eyeMat, Build, A } from './assets.js';
import { FIELDS, STAGE, RISE, STUMPS, height, floor, block, clearAt, rng } from './land.js';
import { rawHead } from './crowd.js';
import { snd } from './sound.js';
// ステージ4 丘。丘そのものが、地面から顔の前だけを出して眠っている若い女の人。まわりにも、小さな寝顔がいくつも出ている。
// 顔はどれも、その場から動かない。起き上がりもしない。目だけが、こちらを向く。
// 一つがあくびをすると、近い顔へ、次々とうつる。あくびをした顔は目を開けて、こちらを見る。全員にうつると、最後に丘があくびをする。
// クリア: 丘があくびで口を開けているあいだに、その口へ入る。間に合わないと、丘が目を開けて、こちらを見る。
const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, ez = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), UP = V(0, 1, 0), Z = V(0, 0, 1);
export const S = 17, CUT = .17, s = 2.3, MAX = 11, HOP = 4.2, YAWN = 3, BIG = 8, SEE = 9, ITCH = 22, SELF = 50; // S: 丘の顔の大きさ / HOP: うつるまでの秒数 / BIG: 丘が口を開けている秒数 / SEE: 動くと見とがめられる距離 / ITCH: 丘の上にいられる秒数 / SELF: 放っておいても始まる秒数
const LIP = [0, -.59, .69], TILT = .95, LIFT = .48; // TILT: 小さな顔は、はじめから土に立てかけたように傾いている（髪の形と対。build_hill.py）
const NOSE = [0, -.27, .97], EYES = V(0, -.02, .5);
// 向き: 顔の正面が n、あごが c を向く
const aim = (n, c) => { const y = c.clone().negate().addScaledVector(n, n.dot(c)).normalize(), x = V(0, 0, 0).crossVectors(y, n); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, n)); };
class Face { // 1人ぶん。jaw: あくび、eye: 目の開き
  constructor(scene, geo, mat, k, eyes, eg, em, hg, hm) { this.k = k; this.o = new THREE.Mesh(geo, mat); this.o.morphTargetInfluences = [0, 0]; this.o.scale.setScalar(k); this.o.frustumCulled = false; this.e = eyes.map(([x, y, z, r]) => { const m = new THREE.Mesh(eg, em); m.position.set(x, y, z + .001); m.scale.setScalar(r * .995); this.o.add(m); return m; }); const hr = new THREE.Mesh(hg, hm); hr.frustumCulled = false; this.o.add(hr); scene.add(this.o); this.home = V(0, 0, 0); this.q0 = new THREE.Quaternion(); this.clear(); }
  clear() { this.st = 'sleep'; this.t = 0; this.jaw = this.eye = this.al = this.still = this.heat = 0; }
  lie(x, y, z, yaw, g) { this.x = x; this.z = z; this.yaw = yaw; this.home.set(x, y, z); const c = V(Math.sin(yaw), 0, Math.cos(yaw)); if (g) { this.home.addScaledVector(g, LIFT * this.k); c.addScaledVector(g, -c.dot(g)).normalize(); this.n = g.clone().multiplyScalar(Math.cos(TILT)).addScaledVector(c, Math.sin(TILT)); } else this.n = UP; this.q0.copy(aim(this.n, c)); this.o.position.copy(this.home); this.o.quaternion.copy(this.q0); this.o.updateMatrixWorld(); }
  // まぶたの前の1点（世界の座標）。d は、目からの離れ
  before(d) { return this.o.localToWorld(EYES.clone()).addScaledVector(this.n, d); }
  // 顔は動かさない。目だけが、見る相手を追う
  pose(t, look) {
    const o = this.o; o.morphTargetInfluences[0] = this.jaw; o.morphTargetInfluences[1] = this.eye;
    const inv = this.q0.clone().invert(), v = V(0, 0, 0); for (const e of this.e) { e.visible = this.eye > .02; if (!e.visible || !look) continue; e.getWorldPosition(v); v.subVectors(look, v).normalize().applyQuaternion(inv); const m = v.y < -.3 * Math.abs(v.x) ? .50 : .62, /* まぶたに黒目が隠れない所まで */ b = v.angleTo(Z); if (b > m) { const w = V(v.x, v.y, 0).normalize(); v.set(w.x * Math.sin(m), w.y * Math.sin(m), Math.cos(m)); } e.quaternion.slerp(new THREE.Quaternion().setFromUnitVectors(Z, v), this.eye > .3 ? .3 : 1); }
  }
}
// 肌: 青白い若い女の人。K は頭の座標にもどす倍率。眉、くちびる、頬の赤み、生えぎわを描く
const woman = (key, K) => skin({ tint: '1.0,.95,.93', dry: 1, side: THREE.DoubleSide, key, color: `if(part<.5){vec3 H=vR/${K.toFixed(1)};float ax=abs(H.x);
  vec3 cl=vec3(.64,.555,.53)*(.86+.24*pl.r)*mix(.42,1.,smoothstep(.05,.8,cav));cl=mix(cl,cl*vec3(1.04,.80,.78),.55*exp(-pow((ax-.40)/.16,2.)-pow((H.y+.26)/.13,2.)));diffuseColor.rgb=mix(diffuseColor.rgb,cl,.66);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.10,.10)*(.8+.4*p2.r),.72*smoothstep(.1,.9,vI.y));
  vec2 e=vec2((ax-.26)/.20,(H.y+.02)/.115);diffuseColor.rgb*=mix(vec3(.62,.50,.50),vec3(1.),smoothstep(.75,1.7,length(e)));
  float u=(ax-.10)/.36,by=.165+.075*sin(clamp(u,0.,1.)*2.35)-.03*u,th=.029*(1.-.65*u)*smoothstep(0.,.12,u)*smoothstep(1.,.72,u),st=texture2D(pT,vec2(ax*9.+H.y*7.,H.y*2.2-ax*1.4)).r;
  float br=smoothstep(th+.010,th*.35,abs(H.y-by))*step(0.,u)*step(u,1.)*smoothstep(.40,.72,st+.18);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075,.048,.034),br*.85);
  float hl=H.y+.42*ax*ax+.25*max(0.,ax-.42)+.05*texture2D(pT,H.xy*1.3).g,sc=smoothstep(.53,.60,hl)*step(.0,H.y);sc=max(sc,smoothstep(.60,.70,ax-.25*H.z)*smoothstep(-.05,.2,H.y));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.036,.023,.016)*(.6+.8*st),sc);}`, rough: 'if(part>2.5)roughnessFactor=1.;' });
// 髪: 濡れた栗色の毛束。毛先は細くほどける
function hairMat() {
  const m = new THREE.MeshStandardMaterial({ roughness: .5, side: THREE.DoubleSide, envMapIntensity: .7 }); m.customProgramCacheKey = () => 'hair';
  m.onBeforeCompile = (s) => { s.uniforms.pT = { value: A.plaster }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 info;varying vec4 vI;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvI=info;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vI;uniform sampler2D pT;float hs;').replace('#include <map_fragment>', `
      float a=vI.y,l=vI.z;hs=texture2D(pT,vec2(a*.62+vI.w*3.7,l*.10+vI.w)).r*.65+texture2D(pT,vec2(a*2.1+vI.w*1.3,l*.16)).g*.5;
      float eg=1.-abs(a*2.-1.);if(eg<.10+.55*smoothstep(.62,1.,l)*(1.3-hs)+.9*smoothstep(.10,.0,l)*(1.25-hs)||eg*2.2+hs<.55+.5*smoothstep(.8,1.,l))discard;
      diffuseColor.rgb=mix(vec3(.020,.013,.010),vec3(.115,.070,.042),smoothstep(.45,.95,hs))*vI.x*(.75+.5*vI.w);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.75,.50,smoothstep(.5,.9,hs));').replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); };
  return m;
}
// 寝ている顔の上面の高さ。歩ける地形にする
function relief(P, F) {
  const R = 1.6, n = 230, h = new Float32Array(n * n).fill(-9), at = (v) => (v / R * .5 + .5) * n;
  for (let t = 0; t < F.length; t += 3) { const [a, b, c] = [0, 1, 2].map((k) => { const i = F[t + k] * 3; return [at(P[i]), at(-P[i + 1]), P[i + 2]]; }), D = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]); if (Math.abs(D) < 1e-6) continue; for (let y = Math.floor(Math.min(a[1], b[1], c[1])), y1 = Math.ceil(Math.max(a[1], b[1], c[1])); y <= y1; y++) for (let x = Math.floor(Math.min(a[0], b[0], c[0])), x1 = Math.ceil(Math.max(a[0], b[0], c[0])); x <= x1; x++) { const u = ((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1])) / D, v = ((b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])) / D; if (u < -.02 || v < -.02 || u + v > 1.02) continue; const z = a[2] + u * (b[2] - a[2]) + v * (c[2] - a[2]), i = y * n + x; if (z > h[i]) h[i] = z; } }
  // くちびるやまぶたの細いみぞは、落ちて出られなくならないように埋める
  const pass = (src, f, k) => { const o = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let v = src[y * n + x]; for (let d = -7; d <= 7; d++) { const p = clamp((k ? x : y) + d, 0, n - 1); v = f(v, k ? src[y * n + p] : src[p * n + x]); } o[y * n + x] = v; } return o; };
  h.set(pass(pass(pass(pass(h, Math.max, 0), Math.max, 1), Math.min, 0), Math.min, 1));
  return (x, z) => { const i = at(x), j = at(z), a = Math.floor(i), b = Math.floor(j); if (a < 0 || b < 0 || a > n - 2 || b > n - 2) return -9; const u = i - a, v = j - b, q = (p, r) => h[r * n + p]; return (q(a, b) * (1 - u) + q(a + 1, b) * u) * (1 - v) + (q(a, b + 1) * (1 - u) + q(a + 1, b + 1) * u) * v; };
}
export class Hill {
  constructor(scene, cam, low) {
    this.scene = scene; this.cam = cam; const [cx, cz] = FIELDS[4].at, r = rng(23), eg = new THREE.SphereGeometry(1, 40, 28), em = eyeMat(); this.c = V(cx, 0, cz); this.yaw = .5; this.gy = height(cx, cz) - 4.2; const cs = Math.cos(this.yaw), sn = Math.sin(this.yaw);
    this.loc = (x, z) => { const a = x - cx, b = z - cz; return [a * cs - b * sn, a * sn + b * cs]; }; this.wor = (x, z) => [cx + x * cs + z * sn, cz - x * sn + z * cs];
    const geo = (name, k) => { const g = rawHead(name); g.setAttribute('rest', new THREE.BufferAttribute(g.attributes.position.array.map((v) => v * k), 3)); return g; }, G = geo('big', 5), g = this.g1 = geo('tiny', 1.5), hair = (name) => { const c = A.crowd[name], h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.BufferAttribute(c.P, 3)); h.setAttribute('normal', new THREE.BufferAttribute(c.N, 3)); h.setAttribute('info', new THREE.BufferAttribute(c.I, 4, true)); h.setIndex(new THREE.BufferAttribute(c.F, 1)); return h; }, hm = hairMat(), hb = hair('bighair'), ht = hair('tinyhair'), top = relief(A.crowd.big.P, A.crowd.big.F), bm = woman('hillB', 5), sm = woman('hillS', 1.5);
    this.big = new Face(scene, G, bm, S, A.hillEyes.big, eg, em, hb, hm); this.big.lie(cx, this.gy - CUT * S, cz, this.yaw); RISE.f = (x, z) => { const [a, b] = this.loc(x, z); return (top(a / S, b / S) - CUT) * S + this.gy; };
    { const [x, z] = this.wor(0, -LIP[1] * S); this.lip = V(x, this.gy + (LIP[2] - CUT) * S, z); }
    { const [x, z] = this.wor(38, 5); this.start = V(x, 0, z); this.yaw0 = Math.atan2(x - cx, z - cz); } block(this.start.x, this.start.z, 1.5, true);
    this.g2 = geo('big', 1.5); this.l = []; for (let i = 0; i < 6000 && this.l.length < MAX; i++) { const a = r() * 6.283, d = 19 + r() * 21, x = cx + Math.sin(a) * d, z = cz + Math.cos(a) * d, [u, v] = this.loc(x, z); if ((u / 19) ** 2 + (v / 27) ** 2 < 1 || Math.hypot(x - this.start.x, z - this.start.z) < 9 || this.l.some((o) => Math.hypot(o.x - x, o.z - z) < 8.6) || !clearAt(x, z, 1.5)) continue; if (STUMPS.some((o) => Math.hypot(o.x - x, o.z - z) < 4)) continue; const f = new Face(scene, g, sm, s, A.hillEyes.tiny, eg, em, ht, hm), e = 1.6, n = V(height(x - e, z) - height(x + e, z), 2 * e, height(x, z - e) - height(x, z + e)).normalize(), w = Math.atan2(x - cx, z - cz) + (r() - .5) * 1.5; /* 丘へ登ってくる人のほうを、だいたい向いている */ f.lie(x, height(x, z), z, w, n); this.l.push(f); for (const k of [-1.1, .2, 1.5]) block(x + Math.sin(w) * k, z + Math.cos(w) * k, 1.45); }
    this.spare = new Face(scene, g, sm, s, A.hillEyes.tiny, eg, em, ht, hm); this.spare.lie(cx, -20, cz, 0, UP);
    // 口の奥の明かり。閉じていても、くちびるのすき間からもれる
    this.glow = new THREE.PointLight(0xff8a3c, 0, 26, 1.1); scene.add(this.glow); this.core = new THREE.Mesh(new THREE.SphereGeometry(.17, 20, 14).scale(1.2, .8, .5), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.15, .42), fog: false })); this.core.position.set(0, -.60, .30); this.big.o.add(this.core);
    { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), q = x.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,150,60,1)'); q.addColorStop(.35, 'rgba(255,110,35,.35)'); q.addColorStop(1, 'rgba(255,90,20,0)'); x.fillStyle = q; x.fillRect(0, 0, 64, 64); this.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true })); this.halo.scale.set(13, 9, 1); this.halo.position.copy(this.lip).add(V(0, 1.2, 0)); scene.add(this.halo); }
    // 明かりに集まる、白い蛾
    { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -.04, 0, 0, .05, .10, 0, -.06, .05, 0, .06, 0, 0, -.04, 0, 0, .05, -.10, 0, -.06, -.05, 0, .06], 3)); g.setIndex([0, 1, 2, 1, 3, 2, 4, 6, 5, 5, 6, 7]); g.computeVertexNormals(); const m = new THREE.MeshStandardMaterial({ color: 0xe9e2d2, side: THREE.DoubleSide, roughness: .9, emissive: 0x3a2c1c }); this.moth = new THREE.InstancedMesh(g, m, 46); this.moth.frustumCulled = false; scene.add(this.moth); this.mj = Array.from({ length: 46 }, () => [r(), r(), r(), r()]); }
    this.tufts(low ? 700 : 1600, r); this.slow = 1; this.glare = this.shut = 0; this.focus = 9; this.warm = [...this.big.e, ...this.l.flatMap((f) => f.e), ...this.spare.e]; this.reset();
  }
  // 顔と地面の境目を隠す草。顔の上にも、まばらに生えている
  tufts(n, r) {
    const b = new Build(); for (let k = 0; k < 9; k++) { const a = k * 2.4, l = .5 + r() * .5, x = Math.cos(a) * .1 * r(), z = Math.sin(a) * .1, g = new THREE.PlaneGeometry(.035, 1, 1, 2).translate(0, .5, 0), p = g.attributes.position, m = g.attributes.normal; for (let i = 0; i < p.count; i++) { const t = p.getY(i), w = p.getX(i) * (1 - t * .85); p.setXYZ(i, x + w * Math.cos(a) + t * t * .4 * Math.sin(a), t * l, z - w * Math.sin(a) + t * t * .4 * Math.cos(a)); m.setXYZ(i, .2 * Math.sin(a), 1, .2 * Math.cos(a)); } b.add(g, 0xffffff); }
    const m = new THREE.InstancedMesh(b.done(), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .9, vertexColors: true }), n), M = new THREE.Matrix4(), c = new THREE.Color(); let i = 0; for (let k = 0; k < 90000 && i < n; k++) { let x, z; if (k % 3) { const a = r() * 6.283, d = 10 + r() * 14; x = this.c.x + Math.sin(a) * d; z = this.c.z + Math.cos(a) * d; const hf = RISE.f(x, z) - height(x, z); if (hf > 0 ? r() > Math.exp(-hf * 1.2) : hf < -5 && r() > .15) continue; } else { const f = this.l[k % this.l.length], a = r() * 6.283, d = 1 + r() * .5; const u = Math.cos(a) * 2.15 * d, v = Math.sin(a) * 2.5 * d + .4; x = f.x + u * Math.cos(f.yaw) + v * Math.sin(f.yaw); z = f.z - u * Math.sin(f.yaw) + v * Math.cos(f.yaw); } const q = .35 + r() * .45; m.setMatrixAt(i, M.compose(V(x, floor(x, z) - .04, z), new THREE.Quaternion().setFromAxisAngle(UP, k * 2.4), V(q, q, q))); m.setColorAt(i++, c.setRGB(.42, .47, .44).multiplyScalar(.14 + .3 * r())); } m.count = i; m.frustumCulled = false; this.scene.add(m);
  }
  reset() { this.state = 'calm'; this.st = 0; this.age = 0; this.itch = 0; this.want = 0; this.shut = 0; this.wave = []; this.from = null; this.hit = null; this.last = null; this.br = 0; this.px = null; for (const f of [this.big, this.spare, ...this.l]) f.clear(); this.spare.o.visible = false; this.core.visible = true; this.slam = false; for (const f of [this.spare, ...this.l]) f.o.geometry = this.g1; for (const f of this.l) f.o.visible = true; }
  get g0() { return this.c; }
  // 曲と環境音を消すとき / 曲を大きくするとき（びっくりあり）
  get mum() { return ['judge', 'rise', 'bite'].includes(this.state) || this.l.some((f) => f.al > .35); }
  get chased() { return this.wave.length > 0 || this.big.st === 'yawn'; }
  get quiet() { return false; }
  on(P) { return RISE.f(P.pos.x, P.pos.z) > height(P.pos.x, P.pos.z) + .25; }
  // 急すぎる斜面は登れない。横へは、すべって動ける
  walk(dt, P) {
    if (this.state === 'bite') { this.px = null; return; } // のぞきこんでいる間は、足もとに合わせない
    if (this.px !== null) { const ox = this.px, oz = this.pz, g0 = floor(ox, oz), ok = (x, z) => { const d = Math.hypot(x - ox, z - oz); return floor(x, z) - g0 <= Math.max(.02, d * 1.8); }; if (Math.hypot(P.pos.x - ox, P.pos.z - oz) < 2 && !ok(P.pos.x, P.pos.z)) { const x = P.pos.x, z = P.pos.z, e = .25, a = floor(ox + e, oz) - floor(ox - e, oz), b = floor(ox, oz + e) - floor(ox, oz - e), l = Math.hypot(a, b) || 1, tx = -b / l, tz = a / l, k = (x - ox) * tx + (z - oz) * tz; if (ok(ox + tx * k, oz + tz * k)) { P.pos.x = ox + tx * k; P.pos.z = oz + tz * k; } else { P.pos.x = ox; P.pos.z = oz; } } }
    this.px = P.pos.x; this.pz = P.pos.z; const g = floor(P.pos.x, P.pos.z) + 1.6; P.pos.y += (g - P.pos.y) * (1 - Math.exp(-10 * dt));
  }
  // 眠っている顔を起こす。あくびが始まる
  wake(f) { if (f.st !== 'sleep' || this.state !== 'calm') return false; f.st = 'yawn'; f.t = 0; f.hop = 0; this.wave.push(f); return true; }
  touch(R, P, game) { if (this.state !== 'calm') return false; const c = V(0, 0, 0); for (const f of this.l) { c.copy(f.home).addScaledVector(f.n, .45 * s); if (Math.hypot(f.x - P.pos.x, f.z - P.pos.z) < 5 && R.distanceSqToPoint(c) < 2.6) { snd.thud(0, .25, false); if (f.st === 'open') f.al = Math.max(f.al, .75); else this.wake(f); return true; } } return false; }
  // 物が当たる: 寝ている顔はあくびを始める。開いた目に当てると、目をつぶる
  struck(o) { if (this.state !== 'calm') return false; for (const f of this.l) { const q = f.o.worldToLocal(o.p.clone()); if ((q.x / 1.0) ** 2 + (q.y / 1.35) ** 2 + (q.z / .95) ** 2 < 1.1) { if (f.st === 'open') { f.st = 'shut'; f.t = 0; f.al = 0; } else this.wake(f); return true; } } return false; }
  noise(x, z) { if (this.state !== 'calm') return; if (RISE.f(x, z) > height(x, z)) this.itch += 2.5; const f = this.l.filter((q) => q.st === 'sleep' && Math.hypot(q.x - x, q.z - z) < 5).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0]; if (f) this.wake(f); }
  // 丘のはずれには、もう一つ顔がある。そこを越えて外へ出ようとすると、その目が開く
  edge(P, x, z) { if (this.state !== 'calm') return; const f = this.spare; if (!f.o.visible || Math.hypot(f.x - P.pos.x, f.z - P.pos.z) > 8) this.fence(P.pos.x + x * 4, P.pos.z + z * 4, Math.atan2(-x, -z)); this.hit = f; }
  fence(x, z, w) { const f = this.spare, e = 1.6; f.lie(x, height(x, z), z, w, V(height(x - e, z) - height(x + e, z), 2 * e, height(x, z - e) - height(x, z + e)).normalize()); f.o.visible = true; }
  update(dt, t, P, game) {
    const C = game.calm, B = this.big, H = C ? HOP * 1.35 : HOP, run = P.speed > 3; this.age += dt; this.st += dt; this.want = 0; { const x = P.pos.x - this.c.x, z = P.pos.z - this.c.z, R = Math.hypot(x, z), f = this.spare; if (this.state === 'calm' && R > STAGE.r - 14 && Math.hypot(f.x - P.pos.x, f.z - P.pos.z) > 24) this.fence(this.c.x + x / R * (STAGE.r + 3.5), this.c.z + z / R * (STAGE.r + 3.5), Math.atan2(-x, -z)); } this.look(dt, t, P, C, game);
    if (this.state === 'fall') return this.fall(dt, P); if (this.state === 'bite') return this.bite(dt, P, game); if (this.state === 'rise') return this.stand(dt, t, P, game);
    if (this.state === 'judge') { this.want = 1; if (!C && this.st < .1) game.punch = Math.max(game.punch, .5); if (this.st > (C ? 2.6 : 1.7)) { this.state = 'rise'; this.st = 0; game.hold(); } return null; }
    // あくびのうつり方: うつった顔から、いちばん近い、まだの顔へ
    if (!this.wave.length && this.age > SELF && !this.done && B.st === 'sleep') { const far = this.l.filter((f) => f.st === 'sleep').sort((a, b) => Math.hypot(b.x - P.pos.x, b.z - P.pos.z) - Math.hypot(a.x - P.pos.x, a.z - P.pos.z)); if (far.length) this.wake(far[Math.floor(far.length / 2)]); }
    for (const f of [...this.wave]) if ((f.hop += dt) > H) { this.wave.splice(this.wave.indexOf(f), 1); const n = this.l.filter((q) => q.st === 'sleep').sort((a, b) => Math.hypot(a.x - f.x, a.z - f.z) - Math.hypot(b.x - f.x, b.z - f.z))[0]; if (n) this.wake(n); }
    if (this.done && B.st === 'sleep' && !this.wave.length) { B.st = 'yawn'; B.t = 0; snd.yawn(game.pan(this.lip.x, this.lip.z), C ? .7 : 1, true); }
    for (const f of this.l) {
      const d = Math.hypot(f.x - P.pos.x, f.z - P.pos.z);
      if (f.st === 'sleep') { if (run && d < 5.2) this.wake(f); f.heat = game.lit && d < 4 ? f.heat + dt : 0; if (f.heat > 1.6) this.wake(f); }
      else if (f.st === 'yawn') { if (f.t === 0) snd.yawn(game.pan(f.x, f.z), .55 / (1 + d * .05), false); f.t += dt; if (f.t > YAWN) { f.st = 'open'; f.t = 0; } }
      else if (f.st === 'open') { // 目の前で動くと、見とがめられる。じっとしていれば、また眠る
        f.t += dt; const mv = P.speed > .35; if (d < SEE && f.t > .5) { if (mv) { f.al += dt * (run ? 1.5 : .8) * (1.25 - d / SEE) * (C ? .5 : 1); f.still = 0; } else { f.al = Math.max(0, f.al - dt * .35); f.still += dt; } if (f.still > (C ? 1.6 : 2.2)) { f.st = 'shut'; f.al = 0; } this.want = Math.max(this.want, .3 + f.al * .7); } else { f.al = Math.max(0, f.al - dt * .5); f.still = 0; } if (f.al >= 1) this.hit = f; }
    }
    if (B.st === 'yawn') { B.t += dt; const q = Math.hypot(P.pos.x - this.lip.x, P.pos.z - this.lip.z); this.want = Math.max(this.want, .35); if (q < 2.7 && B.jaw > .4 && this.on(P)) { this.state = 'fall'; this.st = 0; this.o = P.pos.clone(); this.oy = P.pitch; game.hold(); return null; } if (B.t > (C ? BIG * 1.4 : BIG)) this.judge(); }
    // 丘の上に長くいると、くすぐったくて起きる
    if (this.on(P)) { if (B.st !== 'yawn') this.itch += dt * (run ? 2 : P.speed > .4 ? 1 : .6) * (C ? .7 : 1); this.want = Math.max(this.want, clamp(this.itch / ITCH, 0, 1) * .8); if (this.itch > ITCH) this.judge(); } else this.itch = Math.max(0, this.itch - dt * .6);
    if (this.hit && this.state === 'calm') { const f = this.hit; this.state = 'bite'; this.st = 0; f.st = 'strike'; f.o.geometry = this.g2; /* 目の前に来るので、細かい形に替える */ this.o = P.pos.clone(); game.hold(); if (!C) game.jolt(); }
    { let q = clamp(Math.hypot(P.pos.x - this.c.x, P.pos.z - this.c.z) - 9, 6, 13), m = 9; for (const f of this.l) { const d = Math.hypot(f.x - P.pos.x, f.z - P.pos.z) - 1.4; if (d < m && ((f.x - P.pos.x) * P.fwd.x + (f.z - P.pos.z) * P.fwd.z) > .7 * d) { m = d; q = Math.max(1.5, d); } } this.focus = this.on(P) ? 6 : q; } return null;
  }
  get done() { return this.l.every((f) => f.st !== 'sleep' && !(f.st === 'yawn' && f.t < HOP * .6)); }
  // 全員が目を開けて、こちらを見る。一瞬の静けさ
  judge() { this.state = 'judge'; this.st = 0; for (const f of this.l) { f.st = 'open'; f.t = 1; } this.big.st = 'open'; this.big.t = 0; }
  // 顔の動き。look は、ほかの進行中にも呼ばれる
  look(dt, t, P, C, game) {
    const all = ['judge', 'rise'].includes(this.state), hs = 1 + Math.min(4, game?.fails || 0) * .3, B = this.big;
    for (const f of [B, ...this.l]) { if (f.st === 'strike') { f.pose(t, P.pos); continue; } const big = f === B, T = big ? (C ? BIG * 1.4 : BIG) : YAWN, y = f.st === 'yawn' ? ez(f.t / (T * .28)) * (1 - ez((f.t - T * .78) / (T * .22))) : 0; f.jaw = f.st === 'yawn' ? y : damp(f.jaw, 0, 5, dt); let e = f.st === 'open' ? 1 + f.al * .25 : 0;
      if (big && f.st !== 'open') { const u = clamp(this.itch / ITCH, 0, 1); e = u > .45 ? (u > .8 ? .32 : .1) * (.5 + .5 * Math.sin(t * 9) * Math.sin(t * 2.3)) : 0; } // くすぐったいと、まぶたがふるえる
      f.eye = damp(f.eye, e, e > .5 ? (C ? 1.6 : all ? 22 : 9) : 5, dt); if (!big) { const g = Math.hypot(f.x - P.pos.x, f.z - P.pos.z) < 8.5 ? this.g2 : this.g1; if (f.o.geometry !== g) f.o.geometry = g; } f.pose(t, P.pos); }
    if (this.spare.st === 'strike') this.spare.pose(t, P.pos);
    { const g = this.big.jaw, p = this.lip; this.glow.position.set(p.x, p.y - 1.5 + g * 1.2, p.z); this.glow.intensity = (7 + 60 * g + 1.5 * Math.sin(t * 2.1)) * hs * (all ? .4 : 1); this.halo.visible = !all; const q = Math.hypot(P.pos.x - p.x, P.pos.z - p.z); this.halo.material.opacity = Math.min(.8, (.42 + .5 * g) * hs) * clamp((q - 4) / 9, 0, 1); }
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), eu = new THREE.Euler(), jw = this.big.jaw; this.mj.forEach(([a, b, c, d], i) => { const w = t * (.5 + a * .8) + b * 6.283, R = (1 + 2.6 * c) * (1 - jw * .35), y = .5 + 5.5 * d * d + .35 * Math.sin(t * (1.1 + b) + a * 9) - jw * .6, fl = Math.abs(Math.sin(t * (17 + a * 9) + b * 6)); M.compose(V(this.lip.x + Math.sin(w) * R, this.lip.y + y, this.lip.z + Math.cos(w * (1 + .2 * a)) * R), q.setFromEuler(eu.set(.5 * Math.sin(w * 2), w + 1.57, .4)), V((.3 + .7 * fl) * 1.1, 1.1, 1.1)); this.moth.setMatrixAt(i, M); }); this.moth.count = Math.min(46, Math.round(30 * hs)); this.moth.instanceMatrix.needsUpdate = true;
    if (game && (this.br -= dt) < 0) { this.br = 6.4; if (this.state === 'calm' && B.st === 'sleep') { const d = Math.hypot(this.c.x - P.pos.x, this.c.z - P.pos.z); snd.snore(game.pan(this.c.x, this.c.z), .5 / (1 + d * .03)); } }
  }
  // 見とがめられた。顔はそのまま。自分が、その顔をのぞきこんでいる。閉じた目が、開く。びっくりなしでは、ゆっくり
  bite(dt, P, game) {
    const f = this.hit, C = game.calm, T = this.st, [a, b, c] = C ? [2.2, 2.4, 4.6] : [.16, .5, 1.25], k = C ? ez(T / a) : 1 - (1 - clamp(T / a, 0, 1)) ** 3, u = clamp((T - b) / (c - b), 0, 1), E = f.before(0), to = f.before(1.75 - .55 * u); E.lo = -1.4; /* 真上からのぞきこんでよい */
    P.pos.lerpVectors(this.o, to, k); f.jaw = damp(f.jaw, 0, 12, dt); f.eye = T < b ? damp(f.eye, 0, C ? 2 : 30, dt) : damp(f.eye, 1.25, C ? 1.4 : 40, dt); this.want = 1; this.focus = 1.6; game.face(E, C ? 3 : 30); if (!C && T > b && T - dt <= b) game.jolt(1.2); this.shut = C ? clamp((T - c + .8) / .8, 0, 1) : T > c - .04 ? 1 : 0; return T > c ? 'lost' : null;
  }
  // 丘が見る。真っ暗になった一瞬のあと、丘の顔の、鼻の先に立っている。目の前で、池ほどもある両目が開く
  stand(dt, t, P, game) {
    const C = game.calm, B = this.big, T = this.st, dk = C ? .9 : .3, b = dk + (C ? 1.2 : .75), c = b + (C ? 3 : 1.3); this.want = 1; this.focus = 9; if (T < dk) { this.shut = clamp(T / (dk * .5), 0, 1); B.eye = damp(B.eye, 0, 20, dt); return null; }
    if (B.st !== 'strike') { B.st = 'strike'; B.eye = B.jaw = 0; B.o.updateMatrixWorld(); P.pos.copy(B.o.localToWorld(V(...NOSE))); this.px = null; this.gz = B.o.localToWorld(EYES.clone()); const d = this.gz.clone().sub(P.pos); P.yaw = Math.atan2(-d.x, -d.z); P.pitch = Math.atan2(d.y, Math.hypot(d.x, d.z)); }
    this.shut = Math.max(0, 1 - (T - dk) / (C ? .8 : .12)); if (T > b) { B.eye = damp(B.eye, 1.25, C ? 1.3 : 34, dt); if (!C && T - dt <= b) game.jolt(1.4); } if (C) this.shut = Math.max(this.shut, clamp((T - c + .8) / .8, 0, 1)); else if (T > c - .04) this.shut = 1; return T > c ? 'lost' : null;
  }
  // 口の中へ落ちる
  fall(dt, P) { const u = clamp(this.st / 1.15, 0, 1), k = ez(u * 2), d = ez((u - .3) / .7), p = this.lip; P.pos.set(this.o.x + (p.x - this.o.x) * k, this.o.y + (p.y + 1.2 - this.o.y) * k - d * 6, this.o.z + (p.z - this.o.z) * k); P.pitch = this.oy + (-1.25 - this.oy) * k; this.big.t = Math.min(this.big.t, BIG * .6); this.focus = 3; this.core.visible = false; this.glow.intensity *= 1 - .85 * k; this.shut = clamp((u - .42) / .4, 0, 1); return u >= 1 ? 'clear' : null; }
  title(dt, T, P, cam) { const a = .07 * Math.sin(T * .07), [x, z] = this.wor(33 * Math.cos(a), 5 + 33 * Math.sin(a)); cam.position.set(x, floor(x, z) + 5, z); cam.fov = 50; cam.updateProjectionMatrix(); cam.lookAt(this.c.x, this.gy + 5, this.c.z); P.pos.copy(cam.position); this.look(dt, T, P, true); return 24; }
  ready(P) { this.spare.o.visible = true; for (const f of [this.big, this.spare, ...this.l]) f.eye = .5; P.pos.copy(this.start); this.big.st = 'open'; this.l.forEach((f) => { f.st = 'open'; }); this.look(.016, 0, P, true); }
}
