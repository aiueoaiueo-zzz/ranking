import * as THREE from 'three';
import { A, loadAll, skin, Build, tri } from './assets.js';
import { Land, FIELDS, EDGE, WATER, height, pathDist, weight, collide, clearAt, block, rng } from './land.js';
import { Sleeper, setup, assign } from './hang.js';
import { Crows } from './crow.js';
import { Flowers } from './flower.js';
import { Booths } from './booth.js';
import { Beds } from './beds.js';
import { Hub, makeItems, WORDS } from './items.js';
import { Post } from './post.js';
import { snd } from './sound.js';
const $ = (s) => document.querySelector(s), V = (x, y, z) => new THREE.Vector3(x, y, z), touch = matchMedia('(pointer:coarse)').matches, still = matchMedia('(prefers-reduced-motion:reduce)').matches;
document.body.classList.toggle('touch', touch); $('#how').innerHTML = touch ? '左をドラッグで歩く（大きく倒すと走る）<br>右をドラッグで見まわす' : 'WASDで歩く・マウスで見まわす・Shiftで走る';
const r = new THREE.WebGLRenderer({ canvas: $('#view'), antialias: false, powerPreference: 'high-performance' }), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(58, 1, .1, 220); cam.rotation.order = 'YXZ'; const post = new Post(r, touch);
const P = { pos: V(0, 1.6, 5), yaw: 0, pitch: 0, speed: 0, fwd: V(0, 0, -1), bob: 0, hfov: .6 }, keys = {}, joy = { x: 0, y: 0 };
let mode = 'load', T = 0, land, hub, crows, flowers, booths, beds, heads = [], res = [], items = [], walked = 0, wait = 0, dread = 0, hb = 0, black = 1, sens = 1, locked = false, vx = 0, vz = 0, sd = 0, out = 0, lastH = null, hit = null, chime = 3, sayT = 0;
const game = {
  calm: false, bold: false, learned: false, punch: 0, events: 0, found: 0, warned: {},
  pan(x, z) { const a = x - P.pos.x, b = z - P.pos.z; return (a * Math.cos(P.yaw) - b * Math.sin(P.yaw)) / (Math.hypot(a, b) || 1); },
  swallow() { if (mode !== 'play' || this.calm) return; mode = 'eaten'; out = 0; snd.gulp(); navigator.vibrate?.([80, 40, 240]); },
  // 捕まる。どの相手も、はじめの一度は驚かすだけで終わる
  catch(kind, o) { if (mode !== 'play' || this.calm) return; hit = { kind, o, t: 0, soft: !this.warned[kind], y0: P.yaw, p0: P.pitch }; this.warned[kind] = true; mode = 'caught'; this.punch = 1; navigator.vibrate?.([60, 30, 200]); if (kind === 'crow') crows.grab(o, P); snd[{ crow: 'bang', flower: 'shriek', booth: 'roar', bed: 'bang' }[kind]](); },
};
const say = (s) => { const e = $('#say'); e.textContent = s; e.classList.add('on'); sayT = 5.5; };
// 忘れ物: 落ちている → 持っている → 机の上
function put(it, st) { it.state = st; const g = it.g; if (st === 'lost') { scene.add(g); g.position.copy(it.at); g.rotation.set(it.rot[0], it.rot[1], it.rot[2]); g.scale.setScalar(it.s); } else if (st === 'held') cam.add(g); else { const [x, y, z, a] = hub.slots[it.i]; hub.g.add(g); g.position.set(x, y, z); g.rotation.set(0, a, 0); if (it.i === 2) g.rotation.set(.5, .3, .35); g.scale.setScalar(it.s * (it.i === 2 ? .8 : 1)); } game.found = items.filter((q) => q.state !== 'lost').length; }
function carry() { const h = items.filter((i) => i.state === 'held'); h.forEach((it, k) => { const w = Math.min(.34, .2 * cam.aspect); it.g.scale.setScalar(it.s * [.3, .24, .17, .34, .3][it.i]); it.g.position.set(w + k * .02 - k * .15, -.25 + Math.sin(P.bob * 3.7) * .004 + (it.i === 4 ? -.05 : 0), -.62 - k * .03); it.g.rotation.set(.25, -.5 + Math.sin(T * .8) * .06, .1); }); return h; }
function home() { P.pos.set(.4, height(.4, 8.5) + 1.6, 8.5); P.yaw = .07; P.pitch = 0; vx = vz = 0; walked = 0; wait = 8; game.events = 0; game.bold = false; heads.forEach((h) => h.reset()); res.forEach((q) => q.o.reset()); items.forEach((i) => i.state === 'held' && put(i, 'lost')); black = 1; dread = 0; land.snap = true; land.tick = 0; mode = 'play'; }
function fresh() { items.forEach((i) => put(i, 'lost')); hub.door.visible = false; hub.open = 0; game.learned = false; game.warned = {}; home(); }
// 森の采配。はじめは「見られていた気がする」だけ
function director(dt) {
  if (heads.some((h) => ['lean', 'judge', 'rage', 'lunge', 'grin'].includes(h.state))) return; wait -= dt * (P.speed > 3 ? 2 : 1); if (wait > 0) return;
  const c = heads.filter((h) => h.state === 'sleep' && h.full && h.dist < 13).sort((a, b) => a.dist - b.dist); if (!c.length) return; const e = game.events, un = c.find((h) => !h.seen && h.dist < 10), k = game.calm ? .4 : 1, pan = (h) => game.pan(h.base.x, h.z0);
  if (e < 2) { const h = un || c.find((q) => q.dist > 5) || c[0]; h.set('peek'); h.shut = h.seen ? 1 : 0; wait = 5; }
  else if (e === 2) { if (!un) return; un.set('turn'); snd.stone(pan(un), .5 * k); wait = 8; }
  else if (e === 3 || Math.random() < .45) { const h = c.find((q) => q !== lastH && q.dist < 8.5); if (!h) return; lastH = h; h.set('lean'); snd.stone(pan(h), .95 * k); wait = 9; game.bold = true; }
  else { const h = un || c[0]; h.set(Math.random() < .5 ? 'turn' : 'peek'); if (h.state === 'turn') snd.stone(pan(h), .4 * k); wait = 4 + Math.random() * 5; }
  game.events++;
}
const VIS = { peek: .18, turn: .4, lean: .8, judge: 1, grin: .45, rage: 1, lunge: 1, back: .2 };
function dwell(dt) { // 住人たち。返り値は緊張の強さ
  let want = 0; const near = Math.hypot(FIELDS[0].at[0] - P.pos.x, FIELDS[0].at[1] - P.pos.z) < 120; if (near) { if (mode === 'play') director(dt); assign(heads); for (const h of heads) { h.update(dt, T, P, game); h.neck.visible = true; if (mode === 'eaten') return want; want = Math.max(want, VIS[h.state] || 0); } } else for (const h of heads) { h.low.visible = h.neck.visible = false; if (h.full) h.full.g.visible = false; }
  if (near) for (const h of heads) if (h.full) h.full.g.visible = true;
  for (const q of res) { want = Math.max(want, q.o.update(dt, T, P, game)); if (mode === 'caught') return 1; } return want;
}
function play(dt) {
  let mx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + joy.x, mz = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0) + joy.y; const l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; }
  const g0 = height(P.pos.x, P.pos.z), wade = g0 < WATER - .04, run = keys.ShiftLeft || keys.ShiftRight || joy.run, sp = (run ? 5.2 : 2.4) * (wade ? .82 : 1), s = Math.sin(P.yaw), c = Math.cos(P.yaw), a = 1 - Math.exp(-7 * dt); vx += ((mx * c + mz * s) * sp - vx) * a; vz += ((-mx * s + mz * c) * sp - vz) * a;
  const x0 = P.pos.x, z0 = P.pos.z; P.pos.x += vx * dt; P.pos.z += vz * dt; collide(P.pos, .3); const R = Math.hypot(P.pos.x, P.pos.z); if (R > EDGE + 6) { P.pos.x *= (EDGE + 6) / R; P.pos.z *= (EDGE + 6) / R; }
  const d = Math.min(1, Math.hypot(P.pos.x - x0, P.pos.z - z0)); P.speed += (d / dt - P.speed) * (1 - Math.exp(-12 * dt)); walked += d; P.bob += d; sd += d; if (sd > (run ? 1.5 : .85)) { sd = 0; snd.step(wade, run, land.w[3] > .5); }
  const gy = Math.max(height(P.pos.x, P.pos.z), WATER - .34) + 1.6; P.pos.y += (gy - P.pos.y) * (1 - Math.exp(-10 * dt)); P.fwd.set(-Math.sin(P.yaw) * Math.cos(P.pitch), Math.sin(P.pitch), -Math.cos(P.yaw) * Math.cos(P.pitch)); P.hfov = Math.atan(Math.tan(cam.fov * Math.PI / 360) * cam.aspect);
  const want = dwell(dt); if (mode !== 'play') return camera(dt);
  dread += (want - dread) * (1 - Math.exp(-1.6 * dt)); snd.mood(dread * (game.calm ? .5 : 1)); if (dread > .3 && (hb -= dt) < 0) { snd.heart(dread * (game.calm ? .4 : 1)); hb = 1.25 - dread * .65; }
  // 忘れ物は、近づくと小さく鳴る
  let nr = null, nd = 32; for (const i of items) if (i.state === 'lost') { const q = Math.hypot(i.at.x - P.pos.x, i.at.z - P.pos.z); if (q < nd) { nd = q; nr = i; } } if (nr) { if ((chime -= dt) < 0) { snd.chime(game.pan(nr.at.x, nr.at.z), .5 * (1 - nd / 34) ** 1.5); chime = 3.6; } if (nd < 1.55) { put(nr, 'held'); snd.pick(); say(WORDS[nr.i]); } }
  const held = carry(); if (held.length && Math.hypot(P.pos.x, P.pos.z) < 2.5) { held.forEach((i) => put(i, 'desk')); snd.pick(); if (items.every((i) => i.state === 'desk')) { hub.door.visible = true; snd.creak(game.pan(-3.2, -4.2), .8); } }
  if (hub.door.visible && Math.hypot(P.pos.x + 3.2, P.pos.z + 4.2) < 1.1 && hub.open > .4) { mode = 'end'; out = 0; }
  let f = 9; const hd = Math.hypot(P.pos.x, P.pos.z); if (hd < 6) f = Math.max(1.4, hd); if (nr && nd < 6) f = Math.max(1.1, nd); for (const h of heads) { if (h.dist > 25) continue; const q = h.pos.clone().sub(cam.position), m = q.length(); if (q.normalize().dot(P.fwd) > .93 && m - 1 < f + 6) f = Math.max(1.1, m - 1.1); } for (const o of crows.l) if (o.d < 9) { const q = V(o.x - P.pos.x, 0, o.z - P.pos.z).normalize(); if (q.dot(P.fwd) > .95) f = Math.min(f, Math.max(1, o.d)); } for (const o of flowers.l) if (o.d < 10) { const q = V(o.x - P.pos.x, 0, o.z - P.pos.z).normalize(); if (q.dot(P.fwd) > .97) f = Math.min(f, Math.max(1.2, o.d)); } for (const o of beds.l) if (o.d < 6) { const q = V(o.x - P.pos.x, 0, o.z - P.pos.z).normalize(); if (q.dot(P.fwd) > .9) f = Math.min(f, Math.max(1.2, o.d - .3)); } if (booths.at && booths.at.d < 9) f = Math.max(1, booths.at.d - .5); post.u.focus.value += (f - post.u.focus.value) * (1 - Math.exp(-3 * dt));
  camera(dt);
}
function camera(dt) {
  game.punch = Math.max(0, game.punch - dt * .8); const k = still ? 0 : 1, b = P.bob * 3.7, w = Math.min(1, P.speed / 2) * k, n = (q) => Math.sin(T * q) * .6 + Math.sin(T * q * 2.3 + 1) * .4, sh = game.punch * .03 * k;
  cam.position.set(P.pos.x + Math.cos(b) * .02 * w, P.pos.y + Math.sin(b * 2) * .028 * w + n(.7) * .006, P.pos.z); cam.rotation.set(P.pitch + n(.9) * .004 * k + Math.sin(b * 2) * .003 * w + (Math.random() - .5) * sh, P.yaw + n(.6) * .005 * k + (Math.random() - .5) * sh, Math.cos(b) * .004 * w + n(.43) * .004 * k);
  const fv = (cam.aspect < 1 ? 72 : 56) + Math.max(0, P.speed - 2.4) * 2 - dread * 5; cam.fov += (fv - cam.fov) * (1 - Math.exp(-4 * dt)); cam.updateProjectionMatrix();
}
function caught(dt) { // 相手のほうへ顔を向けさせられる
  const h = hit; h.t += dt; P.speed = 0; const o = h.o, tx = h.kind === 'crow' ? o.x : o.x, tz = o.z, ty = { crow: P.pos.y + .06, flower: (o.y || 0) + 2.3 * (o.s || 1), booth: booths.f.position.y, bed: height(o.x, o.z) + 1.5 }[h.kind], dx = tx - P.pos.x, dz = tz - P.pos.z, a = Math.atan2(-dx, -dz), k = 1 - Math.exp(-16 * dt); P.yaw += Math.atan2(Math.sin(a - P.yaw), Math.cos(a - P.yaw)) * k; P.pitch += (Math.atan2(ty - P.pos.y, Math.hypot(dx, dz)) - P.pitch) * k; P.fwd.set(-Math.sin(P.yaw), 0, -Math.cos(P.yaw)); dread = 1; post.u.focus.value += (Math.max(.75, Math.hypot(dx, dz) - .3) - post.u.focus.value) * k;
  if (h.kind === 'booth') { Object.assign(booths.w, { rage: Math.min(1, h.t * 7), jaw: Math.min(1.2, h.t * 7), blink: 0, wide: .5 }); booths.yaw = Math.atan2(-dx, -dz); booths.place(P, Math.min(Math.hypot(dx, dz) - .95, h.t * 5)); }
  if (h.kind === 'bed') { o.up = 1; o.u.bend.value = 1 + Math.min(.35, h.t * 2); }
  if (h.kind === 'flower') flowers.update(dt * 6, T, P, { ...game, calm: true });
  camera(dt); if (h.t > .8) black = Math.min(1, black + dt * 9); if (h.t > 1.05) { if (h.soft) { res.forEach((q) => q.o.reset()); mode = 'play'; black = 1; dread = .4; } else { mode = 'eaten'; out = .4; } }
}
const END = ['忘れものは、五つ。', '五つとも、同じ子のもの。', 'その子だけが、まだ、ここにいた。', '「やっと、見つけた」'];
let fdt = .016;
function step(dt) {
  T += dt; fdt = dt; hub.update(dt, T, cam, items.some((i) => i.state === 'held')); if (sayT > 0 && (sayT -= dt) <= 0) $('#say').classList.remove('on');
  if (mode === 'play') { black = Math.max(0, black - dt * .6); play(dt); } else if (mode === 'caught') caught(dt);
  else if (mode === 'eaten') { out += dt; black = Math.min(1, black + dt * 7); if (out > 2.6) home(); }
  else if (mode === 'end') { const k = Math.floor(out / 4.2); out += dt; black = Math.min(1, black + dt * .8); snd.mood(0); const n = Math.floor(out / 4.2); if (out > 1 && (n !== k || out - dt <= 1)) { if (n < END.length) say(END[n]); else { mode = 'title2'; document.exitPointerLock?.(); $('#fin').hidden = false; document.body.classList.remove('on'); } } }
  else if (mode === 'title') { black = Math.max(0, black - dt * .5); const [x, z] = [crows.spot.x, crows.spot.z], d = 11.5, a = crows.giant.yaw0 + .42 + Math.sin(T * .1) * .05; P.pos.set(crows.giant.x + Math.sin(a) * d, 0, crows.giant.z + Math.cos(a) * d); P.pos.y = height(P.pos.x, P.pos.z) + 1.3; cam.position.copy(P.pos); cam.fov = cam.aspect < 1 ? 74 : 56; cam.updateProjectionMatrix(); cam.lookAt(crows.giant.x, P.pos.y + (cam.aspect < 1 ? 7.2 : 6), crows.giant.z); cam.getWorldDirection(P.fwd); dwell(dt); post.u.focus.value = 11; }
}
function draw() { land.update(fdt, T, cam); post.u.time.value = T % 100; post.u.dread.value = dread; post.u.black.value = black; post.render(scene, cam); }
let last = 0, W = 0, H = 0, slow = .016;
function frame(n) {
  requestAnimationFrame(frame); if (window.dbg?.hold) return; const raw = (n - last) / 1000; last = n; if (innerWidth !== W || innerHeight !== H) { W = innerWidth; H = innerHeight; cam.aspect = W / H; cam.updateProjectionMatrix(); post.size(W, H); }
  if (mode === 'pause' || mode === 'title2') return; step(Math.min(.05, Math.max(.001, raw))); draw(); if (T > 2 && raw < .4) { slow = slow * .96 + raw * .04; if (slow > .027 && post.scale > .45) { post.scale -= .1; slow = .018; post.size(W, H); } }
}
// 操作
const view = $('#view'); function lock() { if (touch) return; try { view.requestPointerLock?.()?.catch?.(() => {}); } catch { /* ドラッグで代用 */ } }
const calmSet = (v) => { game.calm = v; $('#cm').textContent = v ? 'びっくり：なし' : 'びっくり：あり'; }, begin = (v) => { calmSet(v); snd.start(); $('#title').hidden = $('#fin').hidden = true; document.body.classList.add('on'); fresh(); lock(); document.activeElement?.blur(); };
$('#go').onclick = () => begin(false); $('#go2').onclick = () => begin(true); $('#cm').onclick = () => calmSet(!game.calm); $('#again').onclick = () => begin(game.calm);
const pause = () => { if (mode !== 'play') return; mode = 'pause'; for (const k in keys) keys[k] = false; joy.x = joy.y = 0; $('#pause').hidden = false; document.exitPointerLock?.(); snd.suspend(); }; $('#pb').onclick = pause; $('#res').onclick = () => { mode = 'play'; $('#pause').hidden = true; snd.resume(); lock(); document.activeElement?.blur(); }; $('#sens').oninput = (e) => { sens = +e.target.value; }; $('#mute').onclick = (e) => { e.target.textContent = snd.toggle() ? '音を出す' : '音を消す'; };
addEventListener('keydown', (e) => { if (mode === 'play' && /^(Arrow|Space)/.test(e.code)) e.preventDefault(); keys[e.code] = true; if (e.code === 'Escape' || e.code === 'KeyP') pause(); }); addEventListener('keyup', (e) => { keys[e.code] = false; }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; }); document.addEventListener('visibilitychange', () => document.hidden && pause());
document.addEventListener('pointerlockchange', () => { const l = document.pointerLockElement === view; if (locked && !l) pause(); locked = l; });
const look = (dx, dy, s) => { P.yaw -= dx * s * sens; P.pitch = Math.max(-1.3, Math.min(1.3, P.pitch - dy * s * sens)); }; addEventListener('mousemove', (e) => { if (locked && mode === 'play') look(e.movementX, e.movementY, .0019); });
const pt = new Map(); view.addEventListener('pointerdown', (e) => { if (mode !== 'play' || locked) return; if (!touch) lock(); const left = e.pointerType === 'touch' && e.clientX < innerWidth * .45 && ![...pt.values()].some((p) => p.left); pt.set(e.pointerId, { x: e.clientX, y: e.clientY, ox: e.clientX, oy: e.clientY, left }); try { view.setPointerCapture(e.pointerId); } catch { /* 任意 */ } if (left) $('#stick').style.cssText = `display:block;left:${e.clientX}px;top:${e.clientY}px`; });
view.addEventListener('pointermove', (e) => { const p = pt.get(e.pointerId); if (!p || locked) return; if (p.left) { const dx = e.clientX - p.ox, dy = e.clientY - p.oy, d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 44) / d, q = Math.min(1, 60 / d); joy.x = dx * k; joy.y = dy * k; joy.run = d > 68; $('#stick i').style.transform = `translate(${dx * q}px,${dy * q}px)`; } else { if (mode === 'play') look(e.clientX - p.x, e.clientY - p.y, .0048); p.x = e.clientX; p.y = e.clientY; } });
const up = (e) => { if (pt.get(e.pointerId)?.left) { joy.x = joy.y = 0; joy.run = false; $('#stick').style.display = 'none'; $('#stick i').style.transform = ''; } pt.delete(e.pointerId); }; view.addEventListener('pointerup', up); view.addEventListener('pointercancel', up); view.addEventListener('contextmenu', (e) => e.preventDefault());

loadAll((p) => { $('#go').textContent = `${Math.round(p * 100)}%`; }).then(() => new Promise((q) => setTimeout(q, 20))).then(() => {
  scene.environment = Land.env(r); scene.add(cam); land = new Land(scene, touch); hub = new Hub(scene); for (const x of [-1.1, -.4, .4, 1.1]) block(x, 0, .42); block(1.9, -.6, .12);
  setup(scene, touch ? 3 : 5); { // 森: 道の近くの枝に実る
    const [fx, fz] = FIELDS[0].at, q = rng(31), sp = []; for (let i = 0; i < 4000 && sp.length < 15; i++) { const x = fx + (q() - .5) * 84, z = fz + (q() - .5) * 84, d = pathDist(x, z); if (weight(0, x, z) < .6 || d < 2.6 || d > 5.5 || !clearAt(x, z, 2) || sp.some((o) => Math.hypot(o[0] - x, o[1] - z) < 7.5)) continue; sp.push([x, z]); }
    const bough = new Build(); heads = sp.map(([x, z], i) => { const a = q() * 6.28, y = height(x, z) + 17, c = Math.cos(a), s = Math.sin(a); bough.tube([[x - c * 17, y + 2.5, z - s * 17], [x - c * 8, y - .4 + q(), z - s * 8 + q() * 2], [x, y + .1, z], [x + c * 8, y + 1 + q(), z + s * 8 + q() * 2], [x + c * 18, y + 5, z + s * 18]], (t) => .34 - t * .2, 0x8d8a86, 26, 9); return new Sleeper(scene, i, x, z, q() * 6.28, 4.7 + q() * 1.9); }); const bm = new THREE.Mesh(bough.done(), tri(A.oak, A.oak_n, .5, { dirt: .3 })); scene.add(bm);
  }
  crows = new Crows(scene); flowers = new Flowers(scene, touch); booths = new Booths(scene, touch, skin()); beds = new Beds(scene, touch); res = [crows, flowers, booths, beds].map((o) => ({ o }));
  const [fx, fz] = FIELDS[0].at, ya = (x, z, o = 0) => V(x, height(x, z) + o, z), at = [ya(fx + 1.6, fz - 2, .01), ya(flowers.spot.x, flowers.spot.z, .05), V(booths.spot.x, WATER + .1, booths.spot.z), ya(crows.spot.x, crows.spot.z, .05), ya(beds.spot.x, beds.spot.z, .56)], rot = [[1.45, .6, .1], [.12, 0, .1], [1.9, .4, .3], [.05, 2, 0], [-.05, 1, 0]];
  items = makeItems().map((g, i) => ({ g, i, s: g.scale.x, at: at[i], rot: rot[i] })); items.forEach((i) => put(i, 'lost'));
  mode = 'title'; land.snap = true; window.dbg = { P, heads, game, step, draw, post, cam, home, fresh, keys, snd, items, hub, crows, flowers, booths, beds, FIELDS, height, put, r, land, tp(x, z, yaw = 0, pitch = 0) { P.pos.set(x, Math.max(height(x, z), WATER - .34) + 1.6, z); P.yaw = yaw; P.pitch = pitch; land.snap = true; land.tick = 0; }, get mode() { return mode; }, set mode(v) { mode = v; }, set black(v) { black = v; }, set dread(v) { dread = v; }, info: () => r.info.render }; $('#go').disabled = $('#go2').disabled = false; $('#go').textContent = '目をさます'; $('#go2').hidden = false; requestAnimationFrame(frame);
}).catch((e) => { console.error(e); $('#go').textContent = '読み込めませんでした。再読み込みしてください'; });
