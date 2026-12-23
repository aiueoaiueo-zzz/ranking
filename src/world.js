import * as THREE from 'three';
import { tex, canvasTex, eyeTex, glowTex, rng } from './textures.js';

export const HALF = 80;                       // 遊べる範囲は ±80m
export const ZONES = { pool: [-26, 26, -76, -32], hall: [-24, 24, 32, 76], town: [30, 78, -34, 34], play: [-78, -30, -25, 25] };
const SM = THREE.MathUtils.smoothstep;
const PASTEL = [0xffb9cf, 0xfff0a8, 0xb5e3f7, 0xcdbcf2, 0xbdeccb, 0xffd2ad];

const POOL = [
  '##########################', '#........#......#........#', '#.~~~~~~.#.~~~~.#.~~~~~~.#', '#.~~~~~~...~~~~...~~~~~~.#',
  '#.~~o~~~.#.~~~~.#.~~~o~~.#', '#.~~~~~~.#.~~~~.#.~~~~~~.#', '#.~~~~~~.#......#.~~~~~~.#', '#........###..###........#',
  '###..#####......#####..###', '#......#....oo....#......#', '#.o..o.#.~~~~~~~~.#.o..o.#', '#........~~~~~~~~........#',
  '#........~~~~~~~~........#', '#.o..o.#.~~~~~~~~.#.o..o.#', '#......#..........#......#', '####.###.o......o.###.####',
  '#........................#', '#.~~~~.#..........#.~~~~.#', '#.~~~~.#.o......o.#.~~~~.#', '#.~~~~..............~~~~.#',
  '#......#..........#......#', '#########...##...#########'];
const poolCell = (x, z) => { const i = Math.floor((x + 26) / 2), j = Math.floor((z + 76) / 2); return POOL[j]?.[i] ?? ' '; };
export const inWater = (x, z) => poolCell(x, z) === '~';

export function height(x, z) {
  if (inWater(x, z)) return -.62;
  let m = SM(Math.hypot(x, z), 5, 16);
  for (const k in ZONES) { const [a, b, c, d] = ZONES[k]; m *= SM(Math.hypot(Math.max(a - x, 0, x - b), Math.max(c - z, 0, z - d)), 1.5, 11); }
  const r = Math.max(Math.abs(x), Math.abs(z));
  return m * (1.25 * Math.sin(x * .11 + 1) * Math.cos(z * .13) + .8 * Math.sin(x * .06 + z * .08)) + SM(r, 84, 150) * (13 + 9 * Math.sin(x * .035) + 8 * Math.cos(z * .041 + x * .01));
}
export function surface(x, z) {
  const c = poolCell(x, z); if (c === '~') return 'water'; if (c !== ' ') return 'tile';
  const h = ZONES.hall; if (x > h[0] && x < h[1] && z > h[2] && z < h[3]) return 'carpet';
  const p = ZONES.play; if (x > p[0] && x < p[1] && z > p[2] && z < p[3]) return 'tile';
  return Math.abs(x - 54) < 4 && Math.abs(z) < 34 ? 'tile' : 'grass';
}

export class World {
  constructor(scene) {
    this.scene = scene; this.solids = []; this.bat = {}; this.rand = rng(20261); this.anim = [];
    this.mats = {}; const lam = (k, map, o = {}) => { this.mats[k] = new THREE.MeshLambertMaterial({ map, vertexColors: true, ...o }); };
    lam('tile', tex.tile(), { emissive: 0x6f8c92, emissiveIntensity: .75 }); lam('aqua', tex.aqua(), { emissive: 0x2c7a80, emissiveIntensity: .5 }); lam('wall', tex.wallpaper(), { emissive: 0x6a5a22, emissiveIntensity: .8 }); lam('carpet', tex.carpet());
    lam('ceil', tex.ceiling(), { emissive: 0x8a8264, emissiveIntensity: .8 }); lam('rubber', tex.rubber()); lam('siding', tex.siding()); lam('shingle', tex.shingle()); lam('road', tex.road()); lam('flat', null);
    lam('lamp', null, { emissive: 0xfff6d0, emissiveIntensity: 1.5 }); lam('black', null, { color: 0x15121b });
    this.uvs = { tile: 2, aqua: 2, wall: 1.6, carpet: 2.6, ceil: 2.4, rubber: 8, siding: 1.6, shingle: 2, road: 4 };
    this.light(); this.sky(); this.ground(); this.pool(); this.hall(); this.town(); this.play(); this.meadow(); this.flush(); this.buildGrid();
  }
  // --- 静的ジオメトリはマテリアルごとに1メッシュへまとめる
  geo(g, mat, color, pos, rot = 0) {
    g = g.index ? g.toNonIndexed() : g; if (rot) g.rotateY(rot); g.translate(...pos);
    const p = g.attributes.position, n = g.attributes.normal, b = this.bat[mat] ||= { p: [], n: [], u: [], c: [] }, s = this.uvs[mat] || 1, c = new THREE.Color(color);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i);
      b.p.push(x, y, z); b.n.push(nx, ny, nz); b.c.push(c.r, c.g, c.b);
      if (Math.abs(ny) > .8) b.u.push(x / s, z / s); else if (Math.abs(nx) > Math.abs(nz)) b.u.push(z / s, y / s); else b.u.push(x / s, y / s);
    }
  }
  solid(x0, x1, z0, z1, top = 9) { this.solids.push({ x0, x1, z0, z1, top }); }
  box(x, y, z, w, h, d, mat, color = 0xffffff, solid = false) {
    this.geo(new THREE.BoxGeometry(w, h, d), mat, color, [x, y + h / 2, z]);
    if (solid) this.solid(x - w / 2, x + w / 2, z - d / 2, z + d / 2, y + h);
  }
  flush() {
    for (const k in this.bat) {
      const b = this.bat[k], g = new THREE.BufferGeometry();
      for (const [n, a, s] of [['position', b.p, 3], ['normal', b.n, 3], ['uv', b.u, 2], ['color', b.c, 3]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, s));
      const m = new THREE.Mesh(g, this.mats[k]); m.castShadow = m.receiveShadow = true; this.scene.add(m);
    }
    this.bat = {};
  }
  light() {
    this.scene.fog = new THREE.Fog(0xd3ecfa, 25, 175);
    this.hemi = new THREE.HemisphereLight(0xe2f1ff, 0xc9d3b4, 2.0); this.sun = new THREE.DirectionalLight(0xfff0cf, 3.1);
    const s = this.sun.shadow; this.sun.castShadow = true; s.mapSize.set(2048, 2048); const c = s.camera; c.left = c.bottom = -42; c.right = c.top = 42; c.near = 5; c.far = 190; s.bias = -.0004; s.normalBias = .05;
    this.scene.add(this.hemi, this.sun, this.sun.target);
  }
  sky() {
    this.skyU = { time: { value: 0 }, dusk: { value: 0 } };
    const m = new THREE.Mesh(new THREE.SphereGeometry(330, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.skyU,
      vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 d;uniform float time,dusk;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      float f(vec2 p){float a=0.,s=.5;for(int i=0;i<5;i++){a+=s*n(p);p=p*2.03+7.;s*=.5;}return a;}
      void main(){vec3 q=normalize(d);float y=max(q.y,0.);
        vec3 day=mix(vec3(.70,.87,.96),vec3(.11,.40,.86),pow(y,.55)),eve=mix(vec3(1.,.55,.50),vec3(.33,.22,.55),pow(y,.6));
        vec3 c=mix(day,eve,dusk);vec2 p=q.xz/(y+.16)*1.25+time*.006;
        float k=f(p),k2=f(p+vec2(.09,.13));float a=smoothstep(.47,.66,k)*smoothstep(0.,.12,q.y);
        vec3 w=mix(vec3(1.),vec3(1.,.72,.72),dusk)*(1.-clamp((k2-.45)*.7,0.,.28));
        gl_FragColor=vec4(mix(c,w*1.05,a),1.);}` }));
    m.renderOrder = -2; m.frustumCulled = false; this.skyMesh = m; this.scene.add(m);
    // 忘れものを拾うほど開いていく、空の目
    this.eyes = [0, .25, .5, .78, 1].map(eyeTex); this.eyeMat = new THREE.MeshBasicMaterial({ map: this.eyes[0], transparent: true, opacity: .0, fog: false, depthWrite: false });
    this.eye = new THREE.Mesh(new THREE.PlaneGeometry(110, 55), this.eyeMat); this.eye.renderOrder = -1; this.scene.add(this.eye);
  }
  stage(n) { this.eyeMat.map = this.eyes[Math.min(n, 4)]; this.eyeGoal = n ? .2 + n * .12 : 0; this.duskGoal = n >= 5 ? 1 : n * .09; }
  ground() {
    const g = new THREE.PlaneGeometry(400, 400, 200, 200).rotateX(-Math.PI / 2), p = g.attributes.position, Z = ZONES.pool;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, x > Z[0] && x < Z[1] && z > Z[2] && z < Z[3] ? -3 : height(x, z)); }
    g.computeVertexNormals(); const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, p.getX(i) / 5, p.getZ(i) / 5);
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: tex.grass() })); m.receiveShadow = true; this.scene.add(m);
    // 草
    const b = new THREE.BufferGeometry(), v = [], c = [], r = this.rand, col = new THREE.Color();
    for (let i = 0; i < 70000; i++) {
      const x = (r() * 2 - 1) * 90, z = (r() * 2 - 1) * 90; if (surface(x, z) !== 'grass') continue;
      const y = height(x, z), a = r() * 6.28, h = .1 + r() * .17, s = .028, dx = Math.cos(a) * s, dz = Math.sin(a) * s, fl = r() < .03;
      v.push(x - dx, y, z - dz, x + dx, y, z + dz, x + (r() - .5) * .2, y + h, z + (r() - .5) * .2);
      if (fl) { const q = .06, t = y + h; v.push(x - q, t, z, x + q, t, z, x, t + q * 1.7, z); }
      col.setHSL(.27 + r() * .04, .5, .36); for (let k = 0; k < 2; k++) c.push(col.r, col.g, col.b); col.setHSL(.25, .55, .55); c.push(col.r, col.g, col.b);
      if (fl) { col.set([0xffffff, 0xffa8c5, 0xfff08a][r() * 3 | 0]); for (let k = 0; k < 3; k++) c.push(col.r, col.g, col.b); }
    }
    b.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); b.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    const n = new Float32Array(v.length); for (let i = 1; i < n.length; i += 3) n[i] = 1; b.setAttribute('normal', new THREE.BufferAttribute(n, 3));
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    mat.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace(/gl_FrontFacing \? 1\.0 : - ?1\.0/, '1.0')); };   // 裏面が黒くならないように
    const gm = new THREE.Mesh(b, mat); gm.receiveShadow = true; this.scene.add(gm);
  }
  pool() {
    const H = 5, cell = (i, j) => POOL[j]?.[i] ?? '#';
    const water = [];
    POOL.forEach((row, j) => [...row].forEach((c, i) => {
      const x = -25 + i * 2, z = -75 + j * 2;
      if (c === '#') { this.box(x, -.1, z, 2, H + .1, 2, 'tile', 0xffffff, true); this.box(x, H, z, 2, .3, 2, 'tile'); return; }
      if (c === '~') {
        this.box(x, -.72, z, 2, .1, 2, 'aqua'); water.push([x, z]);
        for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (cell(i + a, j + b) !== '~') this.box(x + a * .97, -.7, z + b * .97, a ? .06 : 2, .7, b ? .06 : 2, 'aqua');
        return;
      }
      this.box(x, -.1, z, 2, .1, 2, 'tile'); this.box(x, H, z, 2, .3, 2, 'tile', 0xeef8f8);
      if (c === 'o') { this.geo(new THREE.CylinderGeometry(.5, .5, H, 14), 'tile', 0xffffff, [x, H / 2, z]); this.solid(x - .42, x + .42, z - .42, z + .42); }
    }));
    // 水中に立つ柱
    for (const [i, j] of [[4, 4], [21, 4]]) { const x = -25 + i * 2, z = -75 + j * 2; this.geo(new THREE.CylinderGeometry(.5, .5, 6, 14), 'aqua', 0xffffff, [x, 2.2, z]); }
    const g = new THREE.BufferGeometry(), v = []; for (const [x, z] of water) v.push(x - 1, -.2, z - 1, x - 1, -.2, z + 1, x + 1, -.2, z + 1, x - 1, -.2, z - 1, x + 1, -.2, z + 1, x + 1, -.2, z - 1);
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    this.waterU = { time: { value: 0 }, dusk: this.skyU.dusk };
    this.scene.add(new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.waterU,
      vertexShader: 'varying vec3 w;void main(){w=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 w;uniform float time,dusk;
      float c(vec2 p){float t=time*.7;vec2 i=p;float a=0.;for(int n=0;n<4;n++){float q=t*(1.-.3/float(n+1));i=p+vec2(cos(q-i.x)+sin(q+i.y),sin(q-i.y)+cos(q+i.x));a+=1./length(vec2(p.x/(sin(i.x+q)/.012),p.y/(cos(i.y+q)/.012)));}return pow(abs(1.17-pow(a/4.*1.,1.4)),8.);}
      void main(){vec3 e=normalize(cameraPosition-w);float f=pow(1.-max(e.y,0.),3.);vec2 p=mod(w.xz*1.7,6.28318)-250.;float k=clamp(c(p),0.,1.);
      vec3 s=mix(vec3(.50,.80,.95),vec3(1.,.6,.6),dusk);gl_FragColor=vec4(mix(vec3(.18,.68,.74),s,f)+k*.45*(1.-f),.42+f*.45+k*.2);}` })));
    // すべり台（登れない）
    this.box(-1, 0, -60.5, .2, 3.6, .2, 'flat', 0xffffff); this.box(1, 0, -60.5, .2, 3.6, .2, 'flat', 0xffffff);
    const sl = new THREE.BoxGeometry(1.7, .15, 5.4); sl.rotateX(.62); this.geo(sl, 'flat', 0xffc0d6, [0, 1.75, -58.2]); this.solid(-1, 1, -61, -56.4, 2);
  }
  hall() {
    const N = 12, M = 11, S = 4, X = -24, Z = 32, H = 3, r = rng(77), id = (i, j) => j * N + i, open = new Set(), seen = new Set([0]), st = [[0, 0]], key = (a, b) => a < b ? a + '-' + b : b + '-' + a;
    while (st.length) { const [i, j] = st[st.length - 1], o = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [i + a, j + b]).filter(([a, b]) => a >= 0 && b >= 0 && a < N && b < M && !seen.has(id(a, b))); if (!o.length) { st.pop(); continue; } const q = o[r() * o.length | 0]; open.add(key(id(i, j), id(...q))); seen.add(id(...q)); st.push(q); }
    const wall = (x, z, w, d) => { this.box(x, 0, z, w, H, d, 'wall', 0xffffff, true); this.box(x, 0, z, w + .04, .16, d + .04, 'flat', 0xf5e9c8); };
    for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) {
      const x = X + i * S + 2, z = Z + j * S + 2;
      if (i < N - 1 && !open.has(key(id(i, j), id(i + 1, j))) && r() > .42) wall(x + 2, z, .2, S + .2);
      if (j < M - 1 && !open.has(key(id(i, j), id(i, j + 1))) && r() > .42) wall(x, z + 2, S + .2, .2);
      if ((i + j) % 2 === 0) this.box(x, H - .06, z, 1.5, .08, .5, 'lamp', 0xffffff);
      if (j === 0 && ![2, 6, 10].includes(i)) wall(x, Z, S + .2, .25); if (j === M - 1) wall(x, Z + M * S, S + .2, .25);
      if (i === 0) wall(X, z, .25, S + .2); if (i === N - 1) wall(X + N * S, z, .25, S + .2);
    }
    this.box(0, .01, Z + M * S / 2, N * S, .04, M * S, 'carpet'); this.box(0, H, Z + M * S / 2, N * S + .4, .3, M * S + .4, 'ceil');
    this.box(0, H + .3, Z - .1, 48.6, .5, .3, 'flat', 0xffc6d6);
  }
  town() {
    this.box(54, .0, 0, 7, .05, 68, 'road'); for (const s of [-1, 1]) this.box(54 + s * 4.1, 0, 0, 1.2, .12, 68, 'flat', 0xe9e4ee);
    for (let z = -30; z <= 30; z += 4) this.box(54, .05, z, .18, .02, 2, 'flat', 0xffffff);
    const cols = [0xffc3d3, 0xfff0b5, 0xbfe5f6, 0xd8c9f6]; let n = 0;
    for (const s of [-1, 1]) for (const z of [-25.5, -8.5, 8.5, 25.5]) {
      const x = 54 + s * 13.5, f = x - s * 4.5, c = cols[n % 4];
      this.box(x, 0, z, 9, 4.2, 9.5, 'siding', c, true);
      const sh = new THREE.Shape([new THREE.Vector2(-5.3, 0), new THREE.Vector2(5.3, 0), new THREE.Vector2(0, 3.3)]), ro = new THREE.ExtrudeGeometry(sh, { depth: 10, bevelEnabled: false }); ro.translate(0, 0, -5); ro.rotateY(Math.PI / 2);
      this.geo(ro, 'shingle', [0xe58aa5, 0xe8b56a, 0x7fb4d8, 0xa48bd6][n % 4], [x, 4.2, z]);
      this.box(f - s * .04, 0, z, .12, 2.3, 1.2, 'flat', 0xffffff); this.box(f - s * .1, .1, z, .1, 2.1, 1, 'flat', 0xf08aa8); this.box(f - s * .18, 1, z + .35, .08, .1, .1, 'flat', 0xffe28a);
      for (const o of [-3, 3]) { this.box(f - s * .04, 1.1, z + o, .12, 1.6, 1.7, 'flat', 0xffffff); this.box(f - s * .1, 1.2, z + o, .06, 1.4, 1.5, n === 2 || n === 5 ? 'lamp' : 'flat', n === 2 || n === 5 ? 0xffe9a0 : 0x86b7d6); this.box(f - s * .14, 1.2, z + o, .05, 1.4, .08, 'flat', 0xffffff); }
      if (n === 2 || n === 5) { this.geo(new THREE.CapsuleGeometry(.24, .7, 4, 10), 'black', 0xffffff, [f - s * .12, 1.7, z + 3]); }   // 窓の人影
      this.box(x + s * 2, 5.5, z - 2, .8, 2.4, .8, 'flat', 0xf7efe6);
      // 生け垣が視線を切る
      this.box(x, 0, z + 7.6, 6, 1.9, .9, 'flat', 0x6fb765, true); this.box(f - s * 3.2, 0, z - 5, .7, 1.1, 5, 'flat', 0x7dc271, true);
      this.box(f - s * 3.4, 0, z + 1.6, .1, 1, .1, 'flat', 0xffffff); this.box(f - s * 3.4, 1, z + 1.6, .3, .3, .5, 'flat', 0xf08aa8);
      n++;
    }
    for (const z of [-17, 0, 17]) for (const s of [-1, 1]) { this.box(54 + s * 4, 0, z + s * 2, .14, 5, .14, 'flat', 0xfaf7ff, true); this.geo(new THREE.SphereGeometry(.34, 12, 8), 'lamp', 0xffffff, [54 + s * 4, 5.2, z + s * 2]); }
  }
  play() {
    const r = rng(31), P = PASTEL; this.box(-54, 0, 0, 48, .05, 50, 'rubber');
    const blocks = [[-70, -17, 4, 3], [-62, -8, 3, 5], [-46, -18, 5, 3], [-38, -9, 3, 4], [-70, 5, 5, 3], [-60, 14, 3, 6], [-46, 12, 6, 3], [-37, 18, 3, 3], [-49, -5, 3, 3], [-39, 6, 3, 4], [-72, 18, 3, 3], [-56, -20, 3, 3]];
    blocks.forEach(([x, z, w, d], i) => { this.box(x, 0, z, w, 2.6 + (i % 3) * .7, d, 'flat', P[i % 6], true); if (i % 2) this.geo(new THREE.ConeGeometry(1.5, 1.8, i % 4 === 1 ? 4 : 20), 'flat', P[(i + 2) % 6], [x, 3.5 + (i % 3) * .7, z]); else this.geo(new THREE.SphereGeometry(.95, 18, 12), 'flat', P[(i + 3) % 6], [x, 3.4 + (i % 3) * .7, z]); });
    // 虹のアーチ
    for (const [x, z, a] of [[-31.5, 0, Math.PI / 2], [-54, 21, 0]]) ['#ff9dbb', '#ffd49a', '#fff3a3', '#b9ecc6', '#a9d9f7', '#cdb9f3'].forEach((c, i) => this.geo(new THREE.TorusGeometry(4.6 - i * .32, .17, 8, 40, Math.PI), 'flat', c, [x, 0, z], a));
    // きのこ・ばね遊具
    for (let i = 0; i < 9; i++) { const x = -74 + r() * 40, z = -22 + r() * 44; if (this.solids.some((s) => x > s.x0 - 1.8 && x < s.x1 + 1.8 && z > s.z0 - 1.8 && z < s.z1 + 1.8)) continue; this.geo(new THREE.CylinderGeometry(.22, .32, 1, 12), 'flat', 0xfffaf0, [x, .5, z]); this.geo(new THREE.SphereGeometry(.85, 18, 9, 0, 7, 0, 1.6), 'flat', [0xff8fa9, 0xb79cf0][i % 2], [x, .9, z]); for (let k = 0; k < 5; k++) this.geo(new THREE.SphereGeometry(.12, 8, 6), 'flat', 0xffffff, [x + Math.cos(k * 1.26) * .58, 1.5, z + Math.sin(k * 1.26) * .58]); this.solid(x - .4, x + .4, z - .4, z + .4, 1); }
    // すべり台つきの塔
    this.box(-54, 0, -1, 3, .2, 3, 'flat', P[3]); for (const a of [-1.3, 1.3]) for (const b of [-1.3, 1.3]) this.box(-54 + a, 0, -1 + b, .25, 4.2, .25, 'flat', P[1]);
    this.box(-54, 2.2, -1, 3, .2, 3, 'flat', P[2]); this.geo(new THREE.ConeGeometry(2.6, 1.9, 4), 'flat', P[0], [-54, 5.1, -1], Math.PI / 4); const s = new THREE.BoxGeometry(1.3, .14, 4.6); s.rotateX(.5); this.geo(s, 'flat', 0xffe07d, [-54, 1.2, 2.4]); this.solid(-55.5, -52.5, -2.5, 4.4, 3);
    // 誰も来なかった誕生日会
    this.box(-66, .75, -2, 5, .1, 1.5, 'flat', 0xffffff, true); for (const a of [-2.2, 2.2]) this.box(-66 + a, 0, -2, .1, .75, 1.2, 'flat', 0xffffff);
    this.geo(new THREE.CylinderGeometry(.42, .42, .32, 20), 'flat', 0xffc0d3, [-66, 1.0, -2]); this.geo(new THREE.CylinderGeometry(.3, .3, .22, 20), 'flat', 0xfffaf2, [-66, 1.26, -2]); for (let k = 0; k < 7; k++) { const x = -66 + Math.cos(k * .9) * .2, z = -2 + Math.sin(k * .9) * .2; this.box(x, 1.37, z, .025, .16, .025, 'flat', 0x9fd4f3); this.box(x, 1.53, z, .035, .06, .035, 'lamp', 0xffd070); }
    for (let i = 0; i < 6; i++) this.box(-68 + (i % 3) * 2, 0, i < 3 ? -3.5 : -.5, .6, .5, .6, 'flat', P[i]);
  }
  meadow() {
    const r = this.rand;
    // 扉
    this.door = new THREE.Group(); const M = (c) => new THREE.MeshLambertMaterial({ color: c }), add = (p, w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = true; p.add(o); return o; };
    const wh = M(0xfffdf8); add(this.door, .16, 2.5, .25, wh, -.63, 1.25, 0); add(this.door, .16, 2.5, .25, wh, .63, 1.25, 0); add(this.door, 1.42, .16, .25, wh, 0, 2.5, 0);
    this.leaf = new THREE.Group(); this.leaf.position.x = -.55; this.door.add(this.leaf); const pk = M(0xf28cab); add(this.leaf, 1.1, 2.4, .08, pk, .55, 1.2, 0); for (const y of [.7, 1.75]) for (const s of [-1, 1]) add(this.leaf, .74, .8, .03, M(0xffb0c6), .55, y, s * .045); for (const s of [-1, 1]) { const k = new THREE.Mesh(new THREE.SphereGeometry(.05, 12, 8), M(0xffdf7a)); k.position.set(.98, 1.15, s * .09); this.leaf.add(k); }
    this.portal = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 2.4), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.7, 2.2), side: THREE.DoubleSide, fog: false })); this.portal.position.y = 1.2; this.portal.visible = false; this.door.add(this.portal); this.door.position.y = height(0, 0); this.scene.add(this.door);
    this.doorSolid = { x0: -.72, x1: .72, z0: -.12, z1: .12, top: 2.5 }; this.solids.push(this.doorSolid);
    // もこもこの木
    for (let i = 0; i < 74; i++) {
      const x = (r() * 2 - 1) * 76, z = (r() * 2 - 1) * 76; if (Math.hypot(x, z) < 12 || Object.values(ZONES).some(([a, b, c, d]) => x > a - 5 && x < b + 5 && z > c - 5 && z < d + 5)) continue;
      const y = height(x, z), s = .8 + r() * .7, c = [0x8ccf7a, 0xa5da85, 0xf7bcd3, 0x7cc48b][r() * 4 | 0];
      this.geo(new THREE.CylinderGeometry(.2 * s, .32 * s, 2.4 * s, 10), 'flat', 0xb48a6c, [x, y + 1.1 * s, z]);
      for (const [a, b, d, q] of [[0, 3.2, 0, 1.5], [.9, 2.7, .3, 1], [-.8, 2.8, -.4, 1.1], [.1, 2.7, .9, 1], [0, 4.2, -.2, 1]]) this.geo(new THREE.IcosahedronGeometry(q * s, 2), 'flat', c, [x + a * s, y + b * s, z + d * s]);
      this.solid(x - .34 * s, x + .34 * s, z - .34 * s, z + .34 * s, 5);
    }
    // 視線を切る、意味のない壁と生け垣
    for (const [x, z, w, d] of [[-15, -15, 7, .8], [16, -17, .8, 7], [17, 14, 7, .8], [-16, 17, .8, 7], [-40, -42, 9, 1], [44, -48, 1, 9], [42, 48, 9, 1], [-44, 46, 1, 9], [-58, -58, 8, 1], [60, 60, 8, 1], [-60, 58, 1, 8], [60, -60, 1, 8]]) this.box(x, height(x, z) - .8, z, w, 3, d, 'flat', 0x74bb68, true);
    // 白い柵
    for (let a = -80; a < 80; a += 1) for (const s of [-1, 1]) { const o = a + .5; for (const [x, z] of [[o, s * 80], [s * 80, o]]) this.box(x, height(x, z) - .2, z, .14, 1.4, .14, 'flat', 0xffffff); if (a % 4 === 0) { this.box(a + 2, height(a + 2, s * 80) + .75, s * 80, 4.2, .12, .06, 'flat', 0xffffff); this.box(s * 80, height(s * 80, a + 2) + .75, a + 2, .06, .12, 4.2, 'flat', 0xffffff); } }
    // 空に浮かぶもの
    const fl = (geo, c, x, y, z, k) => { const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: c })); m.position.set(x, y, z); m.rotation.set(k, k * 2, k * .5); this.scene.add(m); this.anim.push((t) => { m.position.y = y + Math.sin(t * .3 + k * 9) * .8; m.rotation.y = k * 2 + t * .04; }); };
    fl(new THREE.TorusGeometry(5, 1.7, 14, 40), 0xffb3cb, -30, 27, -46, .5); fl(new THREE.BoxGeometry(5, 5, 5), 0xfff0a0, 34, 25, -44, .7); fl(new THREE.SphereGeometry(3.4, 24, 16), 0xc3b0f2, -36, 23, 42, .2); fl(new THREE.ConeGeometry(3.4, 6, 24), 0xa8dcf5, 30, 28, 44, .9);
    for (let i = 0; i < 11; i++) this.box(-12 + i * .9, 9 + i * .55, -26, .95, .25, 3, 'flat', 0xffffff);   // どこにも着かない階段
    this.box(-1.6, 15, -26, 1.2, 2.3, .15, 'flat', 0xf28cab);
    this.spark = glowTex();
  }
  // --- 経路探索・当たり判定
  buildGrid() {
    const N = this.N = HALF * 2, g = this.grid = new Uint8Array(N * N), m = .45;
    for (const s of this.solids) for (let j = Math.max(0, Math.floor(s.z0 - m + HALF - .5)); j <= Math.min(N - 1, Math.ceil(s.z1 + m + HALF - .5)); j++) for (let i = Math.max(0, Math.floor(s.x0 - m + HALF - .5)); i <= Math.min(N - 1, Math.ceil(s.x1 + m + HALF - .5)); i++) { const x = i - HALF + .5, z = j - HALF + .5; if (x > s.x0 - m && x < s.x1 + m && z > s.z0 - m && z < s.z1 + m) g[j * N + i] = 1; }
    for (let i = 0; i < N; i++) g[i] = g[(N - 1) * N + i] = g[i * N] = g[i * N + N - 1] = 1;
    this.queue = new Int32Array(N * N); this.reach = this.flow(3.5, 3.5, new Int32Array(N * N));
    this.free = []; for (let k = 0; k < N * N; k++) if (this.reach[k] >= 0) this.free.push(k);
    // 当たり判定用の空間分割
    this.B = 4; this.BN = Math.ceil(HALF * 2 / 4) + 2; this.buckets = Array.from({ length: this.BN ** 2 }, () => []);
    for (const s of this.solids) for (let j = this.bi(s.z0 - .6); j <= this.bi(s.z1 + .6); j++) for (let i = this.bi(s.x0 - .6); i <= this.bi(s.x1 + .6); i++) this.buckets[j * this.BN + i].push(s);
  }
  bi(v) { return Math.max(0, Math.min(this.BN - 1, Math.floor((v + HALF) / 4) + 1)); }
  cell(x, z) { const i = Math.max(0, Math.min(this.N - 1, Math.floor(x + HALF))), j = Math.max(0, Math.min(this.N - 1, Math.floor(z + HALF))); return j * this.N + i; }
  pos(k) { return [k % this.N - HALF + .5, (k / this.N | 0) - HALF + .5]; }
  nearFree(x, z) { let k = this.cell(x, z); if (!this.grid[k]) return k; const [cx, cz] = this.pos(k); let b = k, bd = 99; for (let a = -3; a <= 3; a++) for (let c = -3; c <= 3; c++) { const q = this.cell(cx + a, cz + c), d = a * a + c * c; if (!this.grid[q] && d < bd) { bd = d; b = q; } } return b; }
  flow(x, z, d) {   // 目標地点からの距離場（BFS）
    d.fill(-1); const q = this.queue, N = this.N, g = this.grid; let h = 0, t = 0; const s = this.nearFree(x, z); d[s] = 0; q[t++] = s;
    while (h < t) { const k = q[h++], v = d[k] + 1; for (const o of [1, -1, N, -N]) { const n = k + o; if (d[n] < 0 && !g[n]) { d[n] = v; q[t++] = n; } } } return d;
  }
  next(x, z, d) { // 距離場を下る方向
    const k = this.nearFree(x, z), N = this.N; let b = k, bv = d[k] < 0 ? 1e9 : d[k];
    for (let n = 0; n < 3; n++) { let c = b; for (const o of [1, -1, N, -N, N + 1, N - 1, -N + 1, -N - 1]) { const q = b + o; if (d[q] < 0 || d[q] >= bv) continue; const diag = Math.abs(o) !== 1 && Math.abs(o) !== N; if (diag) { const v = o > 0 ? N : -N; if (this.grid[b + v] || this.grid[b + o - v]) continue; } bv = d[q]; c = q; } if (c === b || n && !this.clear(x, z, ...this.pos(c), .4)) break; b = c; }
    return this.pos(b);
  }
  move(p, dx, dz, r) { // 円 vs AABB。軸ごとに押し戻してすべらせる
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / .2)); let hit = false;
    for (let i = 0; i < n; i++) { p.x += dx / n; p.z += dz / n;
      for (const s of this.buckets[this.bi(p.z) * this.BN + this.bi(p.x)]) { if (s.off) continue; const cx = Math.max(s.x0, Math.min(p.x, s.x1)), cz = Math.max(s.z0, Math.min(p.z, s.z1)); let ax = p.x - cx, az = p.z - cz, d = Math.hypot(ax, az); if (d >= r) continue; hit = true; if (d < 1e-5) { const l = p.x - s.x0, R = s.x1 - p.x, a = p.z - s.z0, b = s.z1 - p.z, m = Math.min(l, R, a, b); if (m === l) p.x = s.x0 - r; else if (m === R) p.x = s.x1 + r; else if (m === a) p.z = s.z0 - r; else p.z = s.z1 + r; } else { p.x = cx + ax / d * r; p.z = cz + az / d * r; } }
      p.x = Math.max(-79.4, Math.min(79.4, p.x)); p.z = Math.max(-79.4, Math.min(79.4, p.z)); }
    return hit;
  }
  clear(x0, z0, x1, z1, pad = 0, eye = 0) { // eyeより低い物は視線をさえぎらない
    const dx = x1 - x0, dz = z1 - z0;
    for (const s of this.solids) { if (s.off || s.top < eye) continue; let a = 0, b = 1; const X0 = s.x0 - pad, X1 = s.x1 + pad, Z0 = s.z0 - pad, Z1 = s.z1 + pad;
      if (Math.abs(dx) < 1e-6) { if (x0 < X0 || x0 > X1) continue; } else { let p = (X0 - x0) / dx, q = (X1 - x0) / dx; if (p > q) [p, q] = [q, p]; a = Math.max(a, p); b = Math.min(b, q); if (a > b) continue; }
      if (Math.abs(dz) < 1e-6) { if (z0 < Z0 || z0 > Z1) continue; } else { let p = (Z0 - z0) / dz, q = (Z1 - z0) / dz; if (p > q) [p, q] = [q, p]; a = Math.max(a, p); b = Math.min(b, q); if (a > b) continue; }
      return false; }
    return true;
  }
  spot(ok, tries = 400) { for (let i = 0; i < tries; i++) { const p = this.pos(this.free[Math.random() * this.free.length | 0]); if (ok(...p)) return p; } return null; }
  inZone(z, x, y, m = 0) { const q = ZONES[z]; return x > q[0] + m && x < q[1] - m && y > q[2] + m && y < q[3] - m; }
  openDoor(o) { this.portal.visible = o; this.doorOpen = o; this.doorSolid.off = o; }
  update(dt, t, cam) {
    const D = this.skyU.dusk; D.value += ((this.duskGoal || 0) - D.value) * Math.min(1, dt * .5); const k = D.value;
    this.skyU.time.value = this.waterU.time.value = t; this.skyMesh.position.copy(cam.position);
    this.eyeMat.opacity += ((this.eyeGoal || 0) - this.eyeMat.opacity) * Math.min(1, dt * .6);
    this.eye.position.set(cam.position.x + 70, 118, cam.position.z - 215); this.eye.lookAt(cam.position);
    this.leaf.rotation.y += ((this.doorOpen ? -1.9 : 0) - this.leaf.rotation.y) * Math.min(1, dt * 2);
    this.sun.target.position.set(cam.position.x, 0, cam.position.z); this.sun.position.set(cam.position.x + 48 + k * 18, 82 - k * 48, cam.position.z + 34);
    this.sun.color.setRGB(1, .93 - k * .33, .78 - k * .4); this.hemi.color.setRGB(.87 - k * .02, .94 - k * .24, 1 - k * .12); this.hemi.intensity = 2 - k * .35;
    this.scene.fog.color.setRGB(.66 + k * .3, .84 - k * .4, .95 - k * .55); this.scene.fog.far = 175 - k * 60;
    for (const f of this.anim) f(t);
  }
}
