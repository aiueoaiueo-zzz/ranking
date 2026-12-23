import * as THREE from 'three';
import { A, Build, skin } from './assets.js';
// 畑に生える頭。ふだんはただの頭。割れると、顔が花びらになって開き、中に歯が種のように並ぶ
const K = 6, ZC = -.04, CY = -.12, RX = .66, RY = .84; // 花びらの枚数、割れる面、中心、ふち
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const wave = (a, r) => a + .16 * Math.sin(r * 9 + a * 2) + .05 * Math.sin(r * 31);
export function splitHead(name, lod) {
  const src = A.crowd[name + lod], o = { p: [], n: [], i: [], f: [], ix: [] }, key = new Map();
  const vert = (p, n, inf, fl) => { o.p.push(...p); o.n.push(...n); o.i.push(...inf); o.f.push(...fl); return o.p.length / 3 - 1; };
  const sector = (x, y) => { const X = x / RX, Y = (y - CY) / RY, r = Math.hypot(X, Y); let a = wave(Math.atan2(Y, X), r) + Math.PI / 2 + Math.PI / K; a = (a / 6.28318 % 1 + 1) % 1; return Math.min(K - 1, Math.floor(a * K)); }, mid = (s) => s / K * 6.28318 - Math.PI / 2;
  const { P, N, I, F } = src, at = (a, i, k) => [a[i * k], a[i * k + 1], a[i * k + 2]];
  const emit = (i, s, inn) => { const k = (s + 1) * 2 + (inn ? 1 : 0) + ':' + i; if (key.has(k)) return key.get(k); const p = at(P, i, 3), n = at(N, i, 3), a = mid(s), d = s < 0 ? 0 : Math.max(0, Math.min(1.2, 1 - (Math.cos(a) * p[0] / RX + Math.sin(a) * (p[1] - CY) / RY))); const v = inn ? vert(p.map((c, j) => c - n[j] * .045), n.map((c) => -c), [165, 165, 0, 0], [a, 1, d, s]) : vert(p, n, [I[i * 4], I[i * 4 + 1], 0, 0], [a, s < 0 ? 0 : 1, d, s]); key.set(k, v); return v; };
  for (let t = 0; t < F.length; t += 3) { const a = F[t], b = F[t + 1], c = F[t + 2], m = [0, 1, 2].map((j) => (P[a * 3 + j] + P[b * 3 + j] + P[c * 3 + j]) / 3), front = m[2] > ZC && Math.hypot(m[0] / RX, (m[1] - CY) / RY) < 1.12, s = front ? sector(m[0], m[1]) : -1; o.ix.push(emit(a, s), emit(b, s), emit(c, s)); if (front) o.ix.push(emit(a, s, 1), emit(c, s, 1), emit(b, s, 1)); }
  const addGeo = (g, inf, fl) => { const p = g.attributes.position, n = g.attributes.normal, b = o.p.length / 3; for (let i = 0; i < p.count; i++) vert([p.getX(i), p.getY(i), p.getZ(i)], [n.getX(i), n.getY(i), n.getZ(i)], inf, fl); if (g.index) for (const i of g.index.array) o.ix.push(i + b); else for (let i = 0; i < p.count; i++) o.ix.push(i + b); };
  if (name === 'open') for (const [x, y, z, r] of A.crowdEyes) { const s = sector(x, y), a = mid(s); addGeo(new THREE.SphereGeometry(r * .97, [16, 8, 4][lod], [12, 6, 3][lod]).translate(x, y, z), [255, 0, 240, 0], [a, 1, Math.max(0, 1 - (Math.cos(a) * x / RX + Math.sin(a) * (y - CY) / RY)), s]); }
  addGeo(new THREE.CircleGeometry(1, [20, 10, 6][lod]).rotateX(Math.PI / 2).scale(.52, 1, .56).translate(0, -.93, -.3), [140, 120, 80, 0], [0, 0, 0, 9]);
  // 中のくぼみと、うずまきに並ぶ歯
  { const g = new THREE.CircleGeometry(1, [30, 14, 8][lod], 0, 6.2832), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getX(i), p.getY(i)); p.setXYZ(i, p.getX(i) * RX * 1.02, CY + p.getY(i) * RY * 1.02, ZC - .02 - .3 * (1 - r * r)); } g.computeVertexNormals(); addGeo(g, [150, 0, 80, 0], [0, 0, 0, 7]); }
  const n = [84, 20, 8][lod]; for (let k = 0; k < n; k++) { const a = k * 2.39996, r = Math.sqrt((k + .6) / n) * .93, h = (.17 + .07 * Math.sin(k * 5.1)) * (lod === 2 ? 1.7 : 1), w = .052 * Math.sqrt(84 / n) * (lod ? .8 : 1), g = new THREE.CylinderGeometry(w * .35, w, h, [5, 3, 3][lod], 1, true).translate(0, h / 2, 0), dir = V(-Math.cos(a) * r * .55, -Math.sin(a) * r * .55, 1).normalize(); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir)).translate(Math.cos(a) * r * RX, CY + Math.sin(a) * r * RY, ZC - .05 - .28 * (1 - r * r)); addGeo(g, [215, 0, 160, 0], [a, 2, r, 8]); }
  const g = new THREE.BufferGeometry(), f = (a, k) => new THREE.Float32BufferAttribute(a, k); g.setAttribute('position', f(o.p, 3)); g.setAttribute('normal', f(o.n, 3)); g.setAttribute('rest', g.attributes.position); g.setAttribute('restN', g.attributes.normal); g.setAttribute('info', new THREE.BufferAttribute(new Uint8Array(o.i), 4, true)); g.setAttribute('fl', f(o.f, 4)); g.setIndex(o.ix); return g;
}
// 太陽だと思われている大きな頭。口が開く
export function sunHead() { const s = A.crowd.sun, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(s.P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(s.N, 3)); g.setAttribute('rest', g.attributes.position); g.setAttribute('restN', g.attributes.normal); g.setAttribute('info', new THREE.BufferAttribute(s.I, 4, true)); g.setIndex(new THREE.BufferAttribute(s.F, 1)); g.morphTargetsRelative = true; g.morphAttributes.position = [new THREE.BufferAttribute(s.J, 3)]; return g; }
// op=0 で閉じた頭、1で満開
export function splitSkin(u, lite) {
  return skin({ tint: '1.1,.80,.60', uniforms: u ? { op: u } : null, lite, dry: 1, key: u ? 'one' : lite ? 'far' : 'crowd', side: THREE.DoubleSide,
    head: `attribute vec4 fl;${u ? 'uniform float op;' : 'attribute float iOp;'}
      vec3 flip(vec3 v,float a,float w){vec2 rd=vec2(cos(a),sin(a));float r=dot(v.xy,rd),z=v.z,c=cos(w),s=sin(w);return vec3(v.xy+rd*(r*c+z*s-r),-r*s+z*c);}`,
    normal: `float OP=${u ? 'op' : 'iOp'};float fw=OP*(1.75+.95*fl.z+.22*sin(fl.w*2.3+1.));vec3 hg=vec3(cos(fl.x)*${RX.toFixed(2)},${CY.toFixed(2)}+sin(fl.x)*${RY.toFixed(2)},${ZC.toFixed(2)});
      if(fl.y>.5&&fl.y<1.5)objectNormal=flip(objectNormal,fl.x,fw);`,
    begin: 'if(fl.y>.5&&fl.y<1.5)transformed=hg+flip(position-hg,fl.x,fw)*(1.+OP*.28*fl.z);else if(fl.y>1.5)transformed.z+=(OP-1.)*.12;' });
}
// 地面から伸びる、すじばった首
export function neck(low) {
  const b = new Build(), S = low ? 7 : 26, R = low ? 6 : 16, p = [], c = [], ix = [], C0 = new THREE.Color(0xc0a184), C1 = new THREE.Color(0x7d5a48); const H = 1.94;
  for (let s = 0; s <= S; s++) for (let k = 0; k <= R; k++) { const t = s / S, a = k / R * 6.2832, x = .05 * Math.sin(t * 3.1) - .03 * Math.sin(t * 6.3), z = -.05 * Math.sin(t * 2.6), rad = (.044 + .06 * Math.exp(-t * 8) + .068 * Math.max(0, (t - .7) / .3) ** 2.2) * (1 + .13 * Math.sin(a * 4 + t * 5) * Math.sin(t * 3.14) + .05 * Math.sin(t * 60)); p.push(x + Math.cos(a) * rad, -.15 + t * (H + .15), z + Math.sin(a) * rad); const q = C0.clone().lerp(C1, Math.max(0, .75 - t * 1.6) + .22 * Math.sin(a * 4 + t * 5) ** 2); c.push(q.r, q.g, q.b); if (s < S && k < R) { const o = s * (R + 1) + k; ix.push(o, o + R + 1, o + 1, o + 1, o + R + 1, o + R + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals(); b.add(g);
  b.add(new THREE.CircleGeometry(.085, low ? 6 : 16).rotateX(-Math.PI / 2).translate(0, H - .02, 0), 0x4a1c18); // もぎ口
  // 葉のかわりに、めくれて垂れた皮膚
  for (let k = 0; k < (low ? 2 : 5); k++) { const y0 = .55 + k * (low ? .6 : .27), a = k * 2.4 + 1, L = .3 + .1 * Math.sin(k * 3), q = new THREE.PlaneGeometry(.2, L, low ? 1 : 5, low ? 2 : 8).translate(0, L / 2, 0), v = q.attributes.position; for (let i = 0; i < v.count; i++) { const u = v.getY(i) / L, x = v.getX(i) * (1 - .55 * u) * (1 + .25 * Math.sin(u * 17 + k)), o = .055 + .16 * Math.sin(u * 2.4), y = y0 + .06 * Math.sin(u * 3) - u * u * L * .85 + (u > .9 ? .03 * Math.sin(x * 70) : 0); v.setXYZ(i, x * Math.cos(a) + o * Math.sin(a) + .04, y, -x * Math.sin(a) + o * Math.cos(a) - .04); } q.computeVertexNormals(); b.add(q, k % 2 ? 0xa58068 : 0xb8977c); }
  return b.done();
}
// 視界のふちにめくれてくる、自分の皮膚
export function flap() { const g = new THREE.PlaneGeometry(.62, 1, 9, 14).translate(0, .5, 0), p = g.attributes.position, c = []; for (let i = 0; i < p.count; i++) { const u = p.getY(i), x = p.getX(i), e = Math.max(.02, 1 - u ** 2.2) ** .6; p.setXYZ(i, x * e * (1 + .13 * Math.sin(u * 23 + x * 9)), u + .05 * Math.sin(x * 26) * u, .12 * Math.sin(u * 3) - Math.abs(x) * .35 + .025 * Math.sin(x * 40 + u * 6) + .1 * Math.max(0, u - .7)); const r = Math.max(0, (u - .5) * 1.5 + Math.abs(x) - .1), k = .75 + .25 * Math.sin(x * 40 + u * 6); c.push(k * (.86 + .1 * r), k * (.62 - .3 * r), k * (.46 - .22 * r)); } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); return g; }
