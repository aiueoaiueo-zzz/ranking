import * as THREE from 'three';
import { A, Build, skin } from './assets.js';
// 畑に生える頭。ふだんは目を閉じている。開くと黒い目があり、赤い涙を流す
export function crowdHead(name, lod) {
  const { P, N, I, F } = A.crowd[name + lod], o = { p: [...P], n: [...N], i: [...I], ix: [...F] };
  const add = (g, inf) => { const b = o.p.length / 3; o.p.push(...g.attributes.position.array); o.n.push(...g.attributes.normal.array); for (let i = 0; i < g.attributes.position.count; i++) o.i.push(...inf); for (const i of g.index.array) o.ix.push(i + b); };
  if (name === 'open') for (const [x, y, z, r] of A.crowdEyes) add(new THREE.SphereGeometry(r * .97, [16, 8, 4][lod], [12, 6, 3][lod]).translate(x, y, z), [255, 0, 240, 0]);
  add(new THREE.CircleGeometry(1, [20, 10, 6][lod]).rotateX(Math.PI / 2).scale(.52, 1, .56).translate(0, -.93, -.3), [140, 120, 80, 0]); // 首の切り口
  const g = new THREE.BufferGeometry(), f = (a, k) => new THREE.Float32BufferAttribute(a, k); g.setAttribute('position', f(o.p, 3)); g.setAttribute('normal', f(o.n, 3)); g.setAttribute('rest', g.attributes.position); g.setAttribute('restN', g.attributes.normal); g.setAttribute('info', new THREE.BufferAttribute(new Uint8Array(o.i), 4, true)); g.setIndex(o.ix); return g;
}
// 太陽だと思われている大きな頭。口が開く
export const sunHead = () => rawHead('sun');
export function rawHead(name) { const s = A.crowd[name], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(s.P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(s.N, 3)); g.setAttribute('rest', g.attributes.position); g.setAttribute('restN', g.attributes.normal); g.setAttribute('info', new THREE.BufferAttribute(s.I, 4, true)); g.setIndex(new THREE.BufferAttribute(s.F, 1)); const m = ['J', 'S', 'E'].filter((k) => s[k]); if (m.length) { g.morphTargetsRelative = true; g.morphAttributes.position = m.map((k) => new THREE.BufferAttribute(s[k], 3)); } return g; }
// 赤い涙。0 で乾いた顔、1 であごまで流れきる。u があれば1体用、なければ群れ用（個体ごとの属性 iOp）
export function tearSkin(u, lite, shut) {
  const [ex, ey] = A.crowdEyes[0].map((v) => Math.abs(v).toFixed(3)), S = [[-.075, .021, 1, 1.3], [.012, .03, 1.15, 0], [.082, .016, .72, 2.6], [-.03, .013, .85, 4.1]]; // 横のずれ、太さ、速さ、うねり
  return skin({ tint: '1.1,.80,.60', uniforms: u ? { op: u } : null, lite, dry: 1, key: shut ? 'shut' : u ? 'one' : lite ? 'far' : 'crowd', side: THREE.DoubleSide,
    head: `varying float vT;${u ? 'uniform float op;' : 'attribute float iOp;'}`, begin: `vT=${u ? 'op' : 'iOp'};`, fhead: 'varying float vT;float wet=0.;',
    color: `if(vT>.01&&vR.z>0.){float ax=abs(vR.x),sg=vR.x<0.?-1.:1.,dy=-${ey}-vR.y-.05;
      ${S.map(([x, w, v, h]) => `{float L=vT*${(v * .95).toFixed(3)},cx=${ex}+(${x.toFixed(3)})+.016*sin(dy*11.+${h.toFixed(1)}+sg*1.7)+dy*${(x * .5).toFixed(3)},hw=${w.toFixed(3)}*(1.-.35*dy)*(1.+.25*sin(dy*23.+sg))+.012*exp(-pow((dy-L+.02)/.03,2.));wet=max(wet,smoothstep(hw,hw*.55,abs(ax-cx))*step(0.,dy)*smoothstep(L,L-.02,dy));}`).join('\n')}
      vec2 q=vec2((ax-${ex})/.165,(vR.y+${ey}${shut ? '+.055)/.028' : ')/.085'});wet=max(wet,smoothstep(1.15,.8,length(q))*smoothstep(0.,.25,vT)*(part>2.5?.35:.9));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.004,.008),wet*.95);}`,
    rough: 'roughnessFactor=mix(roughnessFactor,.16,wet);' });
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
// 大きな首から張り出す、足場になる葉。めくれた皮膚。+z へのびる
export function leaf(L, W, sd) {
  const U = 28, S = 14, p = [], c = [], ix = [], C0 = new THREE.Color(0xc4a288), C1 = new THREE.Color(0x7a3c30), q = new THREE.Color();
  for (let k = 0; k < 2; k++) for (let i = 0; i <= U; i++) for (let j = 0; j <= S; j++) {
    const u = i / U, v = j / S * 2 - 1, e = Math.abs(v), rag = 1 + .07 * Math.sin(u * 31 + sd + Math.sign(v) * 2) + .05 * Math.sin(u * 67 + sd * 3), w = Math.max(.1, W / 2 * Math.sqrt(Math.max(0, Math.sin(Math.PI * Math.min(1, .06 + u * .94)))) * rag), z = u * L * (1 - .1 * e * e * u + .03 * Math.sin(v * 13 + sd) * u);
    const y = -.32 * (1 - Math.min(1, u / .22)) ** 2 - 7 * L * Math.max(0, u - .82) ** 2 + .1 * Math.max(0, e - .7) / .3 * Math.sin(u * 9 + sd) + .012 * Math.sin(v * 17 + u * 5) + .02 * Math.exp(-((v / .1) ** 2)), t = k ? (.05 + .2 * (1 - u) ** 4) * (1 - e ** 3) : 0;
    p.push(v * w, y - t, z); const r = Math.min(1, Math.max(0, e - .72) * 2.6 + Math.max(0, u - .86) * 4 + (k ? .55 : 0) + .16 * Math.sin(v * 17 + u * 5) ** 2); q.copy(C0).lerp(C1, r); c.push(q.r, q.g, q.b);
    if (i < U && j < S) { const o = k * (U + 1) * (S + 1) + i * (S + 1) + j, n = o + S + 1; if (k) ix.push(o, o + 1, n, n, o + 1, n + 1); else ix.push(o, n, o + 1, o + 1, n, n + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
