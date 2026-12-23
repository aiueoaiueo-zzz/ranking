import * as THREE from 'three';
import { A, loadAll } from './assets.js';
import { Scenery, L, height, pathX } from './scenery.js';
import { Sleeper, setup, assign, SIZE } from './sleeper.js';
import { Post } from './post.js';
import { snd } from './sound.js';
const $ = (s) => document.querySelector(s), touch = matchMedia('(pointer:coarse)').matches, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
document.body.classList.toggle('touch', touch); $('#how').innerHTML = touch ? '左をドラッグで歩く（大きく倒すと走る）<br>右をドラッグで見まわす' : 'WASDで歩く・マウスで見まわす・Shiftで走る';
const r = new THREE.WebGLRenderer({ canvas: $('#view'), antialias: false, powerPreference: 'high-performance' }), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(58, 1, .1, 200); cam.rotation.order = 'YXZ'; const post = new Post(r, touch);
const P = { pos: new THREE.Vector3(0, 1.6, 0), yaw: 0, pitch: 0, speed: 0, fwd: new THREE.Vector3(0, 0, -1), bob: 0 }, keys = {}, joy = { x: 0, y: 0 };
let mode = 'load', T = 0, world, heads = [], walked = 0, wait = 0, dread = 0, hb = 0, black = 1, sens = 1, locked = false, vx = 0, vz = 0, sd = 0, eaten = 0, lastH = null;
const game = { bold: false, learned: false, punch: 0, events: 0, swallow(h) { if (mode !== 'play') return; mode = 'eaten'; eaten = 0; snd.gulp(); navigator.vibrate?.([80, 40, 240]); } };
function wake() { P.pos.set(pathX(8), 1.6, 8); P.yaw = 0; P.pitch = 0; vx = vz = 0; walked = 0; wait = 9; game.events = 0; game.bold = false; heads.forEach((h) => { h.off = 1e9; h.reset(); }); black = 1; mode = 'play'; }
// 何が起きるかの采配。はじめは「見られていた気がする」だけ
function director(dt) {
  if (heads.some((h) => ['lean', 'judge', 'rage', 'lunge', 'grin'].includes(h.state))) return; wait -= dt * (P.speed > 3 ? 2 : 1); if (wait > 0 || walked < 9) return;
  const c = heads.filter((h) => h.state === 'sleep' && h.full && h.dist < 13).sort((a, b) => a.dist - b.dist); if (!c.length) return; const e = game.events, un = c.find((h) => !h.seen && h.dist < 10), pan = (h) => { const x = h.base.x - P.pos.x, z = h.z0 + h.off - P.pos.z; return (x * Math.cos(P.yaw) - z * Math.sin(P.yaw)) / (h.dist || 1); };
  if (e < 2) { const h = un || c.find((q) => q.dist > 5) || c[0]; h.set('peek'); h.shut = h.seen ? 1 : 0; wait = 5; }
  else if (e === 2) { if (!un) return; un.set('turn'); snd.stone(pan(un), .5); wait = 8; }
  else if (e === 3 || Math.random() < .45) { const h = c.find((q) => q !== lastH && q.dist < 8.5); if (!h) return; lastH = h; h.set('lean'); snd.stone(pan(h), .95); wait = 9; game.bold = true; }
  else { const h = un || c[0]; h.set(Math.random() < .5 ? 'turn' : 'peek'); if (h.state === 'turn') snd.stone(pan(h), .4); wait = 4 + Math.random() * 5; }
  game.events++;
}
function play(dt) {
  let mx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + joy.x, mz = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0) + joy.y; const l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; }
  const run = keys.ShiftLeft || keys.ShiftRight || joy.run, sp = run ? 4.9 : 2, s = Math.sin(P.yaw), c = Math.cos(P.yaw), a = 1 - Math.exp(-7 * dt); vx += ((mx * c + mz * s) * sp - vx) * a; vz += ((-mx * s + mz * c) * sp - vz) * a;
  const x0 = P.pos.x, z0 = P.pos.z; P.pos.x += vx * dt; P.pos.z += vz * dt; const off = P.pos.x - pathX(P.pos.z), lim = 4.4; if (Math.abs(off) > lim) P.pos.x = pathX(P.pos.z) + Math.sign(off) * lim; // 茂みで進めない
  for (const h of heads) { const dx = P.pos.x - h.base.x, dz = P.pos.z - h.z0 - h.off, d = Math.hypot(dx, dz); if (d < 1.5 && d > .01) { P.pos.x += dx / d * (1.5 - d); P.pos.z += dz / d * (1.5 - d); } }
  const d = Math.hypot(P.pos.x - x0, P.pos.z - z0); P.speed += (d / dt - P.speed) * (1 - Math.exp(-12 * dt)); walked += d; P.bob += d; sd += d; if (sd > (run ? 1.5 : .85)) { sd = 0; snd.step(Math.abs(off) < 1.1, run); }
  const gy = height(P.pos.x, P.pos.z) + 1.6; P.pos.y += (gy - P.pos.y) * (1 - Math.exp(-10 * dt)); P.fwd.set(-Math.sin(P.yaw) * Math.cos(P.pitch), Math.sin(P.pitch), -Math.cos(P.yaw) * Math.cos(P.pitch));
  director(dt); assign(heads); let want = 0, foc = null; for (const h of heads) { h.update(dt, T, P, game); if (mode !== 'play') break; const v = { peek: .18, turn: .4, lean: .8, judge: 1, grin: .45, rage: 1, lunge: 1, back: .2 }[h.state] || 0; if (v > want) { want = v; foc = h; } }
  dread += (want - dread) * (1 - Math.exp(-1.6 * dt)); snd.mood(dread); if (dread > .3 && (hb -= dt) < 0) { snd.heart(dread); hb = 1.25 - dread * .65; }
  // ピント: 視線の先の顔に合わせる
  let f = 9; for (const h of heads) { const q = new THREE.Vector3(h.pos.x, h.pos.y, h.pos.z + h.off).sub(cam.position), m = q.length(); if (q.normalize().dot(P.fwd) > .93 && m - 1 < f + 6) f = Math.max(1.1, m - 1.1); } post.u.focus.value += (f - post.u.focus.value) * (1 - Math.exp(-3 * dt));
  camera(dt);
}
function camera(dt) {
  game.punch = Math.max(0, game.punch - dt * .8); const k = calm ? 0 : 1, b = P.bob * 3.7, w = Math.min(1, P.speed / 2) * k, n = (q) => Math.sin(T * q) * .6 + Math.sin(T * q * 2.3 + 1) * .4, sh = game.punch * .03 * k;
  cam.position.set(P.pos.x + Math.cos(b) * .02 * w, P.pos.y + Math.sin(b * 2) * .028 * w + n(.7) * .006, P.pos.z); cam.rotation.set(P.pitch + n(.9) * .004 * k + Math.sin(b * 2) * .003 * w + (Math.random() - .5) * sh, P.yaw + n(.6) * .005 * k + (Math.random() - .5) * sh, Math.cos(b) * .004 * w + n(.43) * .004 * k);
  const fv = (cam.aspect < 1 ? 72 : 56) + Math.max(0, P.speed - 2.4) * 2 - dread * 5; cam.fov += (fv - cam.fov) * (1 - Math.exp(-4 * dt)); cam.updateProjectionMatrix();
}
function step(dt) {
  T += dt; if (mode === 'play') { black = Math.max(0, black - dt * .45); play(dt); }
  else if (mode === 'eaten') { eaten += dt; black = Math.min(1, black + dt * 7); if (eaten > 2.6) wake(); }
  else if (mode === 'title') { black = Math.max(0, black - dt * .5); P.pos.set(pathX(11.2) + .5, 1.45, 11.2); P.fwd.set(-.35, .12, -1).normalize(); cam.position.copy(P.pos); cam.position.x += Math.sin(T * .2) * .12; cam.fov = cam.aspect < 1 ? 70 : 50; cam.updateProjectionMatrix(); cam.rotation.set(.13, cam.aspect < 1 ? .5 : .3 + Math.sin(T * .15) * .02, 0); assign(heads); heads.forEach((h) => h.update(dt, T, P, game)); post.u.focus.value = 8; }
}
function draw() { world.update(T, cam); post.u.time.value = T % 100; post.u.dread.value = dread; post.u.black.value = black; post.render(scene, cam); }
let last = 0, W = 0, H = 0, slow = .016;
function frame(n) {
  requestAnimationFrame(frame); if (window.dbg?.hold) return; const raw = (n - last) / 1000; last = n; if (innerWidth !== W || innerHeight !== H) { W = innerWidth; H = innerHeight; cam.aspect = W / H; cam.updateProjectionMatrix(); post.size(W, H); }
  if (mode === 'pause') return; step(Math.min(.05, Math.max(.001, raw))); draw(); if (T > 2 && raw < .4) { slow = slow * .96 + raw * .04; if (slow > .027 && post.scale > .45) { post.scale -= .1; slow = .018; post.size(W, H); } }
}
// 操作
const view = $('#view'); function lock() { if (touch) return; try { view.requestPointerLock?.()?.catch?.(() => {}); } catch { /* ドラッグで代用 */ } }
$('#go').onclick = () => { snd.start(); $('#title').hidden = true; document.body.classList.add('on'); wake(); lock(); document.activeElement?.blur(); };
const pause = () => { if (mode !== 'play') return; mode = 'pause'; for (const k in keys) keys[k] = false; joy.x = joy.y = 0; $('#pause').hidden = false; document.exitPointerLock?.(); snd.suspend(); }; $('#pb').onclick = pause; $('#res').onclick = () => { mode = 'play'; $('#pause').hidden = true; snd.resume(); lock(); document.activeElement?.blur(); }; $('#sens').oninput = (e) => { sens = +e.target.value; }; $('#mute').onclick = (e) => { e.target.textContent = snd.toggle() ? '音を出す' : '音を消す'; };
addEventListener('keydown', (e) => { if (mode === 'play' && /^(Arrow|Space)/.test(e.code)) e.preventDefault(); keys[e.code] = true; if (e.code === 'Escape' || e.code === 'KeyP') pause(); }); addEventListener('keyup', (e) => { keys[e.code] = false; }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; }); document.addEventListener('visibilitychange', () => document.hidden && pause());
document.addEventListener('pointerlockchange', () => { const l = document.pointerLockElement === view; if (locked && !l) pause(); locked = l; });
const look = (dx, dy, s) => { P.yaw -= dx * s * sens; P.pitch = Math.max(-1.3, Math.min(1.3, P.pitch - dy * s * sens)); }; addEventListener('mousemove', (e) => { if (locked && mode === 'play') look(e.movementX, e.movementY, .0019); });
const pt = new Map(); view.addEventListener('pointerdown', (e) => { if (mode !== 'play' || locked) return; if (!touch) lock(); const left = e.pointerType === 'touch' && e.clientX < innerWidth * .45 && ![...pt.values()].some((p) => p.left); pt.set(e.pointerId, { x: e.clientX, y: e.clientY, ox: e.clientX, oy: e.clientY, left }); try { view.setPointerCapture(e.pointerId); } catch { /* 任意 */ } if (left) $('#stick').style.cssText = `display:block;left:${e.clientX}px;top:${e.clientY}px`; });
view.addEventListener('pointermove', (e) => { const p = pt.get(e.pointerId); if (!p || locked) return; if (p.left) { const dx = e.clientX - p.ox, dy = e.clientY - p.oy, d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 44) / d, q = Math.min(1, 60 / d); joy.x = dx * k; joy.y = dy * k; joy.run = d > 68; $('#stick i').style.transform = `translate(${dx * q}px,${dy * q}px)`; } else { look(e.clientX - p.x, e.clientY - p.y, .0048); p.x = e.clientX; p.y = e.clientY; } });
const up = (e) => { if (pt.get(e.pointerId)?.left) { joy.x = joy.y = 0; joy.run = false; $('#stick').style.display = 'none'; $('#stick i').style.transform = ''; } pt.delete(e.pointerId); }; view.addEventListener('pointerup', up); view.addEventListener('pointercancel', up); view.addEventListener('contextmenu', (e) => e.preventDefault());

loadAll((p) => { $('#go').textContent = `${Math.round(p * 100)}%`; }).then(() => new Promise((q) => setTimeout(q, 20))).then(() => {
  scene.environment = Scenery.env(r); world = new Scenery(scene, touch); setup(scene, touch ? 3 : 5);
  // 道の左に並び、右にも少しだけいる
  const side = [-1, -1, -1, 1, -1, -1, -1, -1, 1, -1]; heads = side.map((s, i) => { const z = 38 - i * 8.4, x = pathX(z) + s * (4.7 + (i * 7 % 5) * .14); return new Sleeper(scene, i, x, z, s < 0 ? .95 + (i * 3 % 4) * .1 : -1.0, 4.35 + (i * 5 % 7) * .11); });
  mode = 'title'; window.dbg = { P, heads, game, step, draw, post, cam, wake, keys, snd, get mode() { return mode; }, set black(v) { black = v; }, set dread(v) { dread = v; }, info: () => r.info.render }; $('#go').disabled = false; $('#go').textContent = '目をさます'; requestAnimationFrame(frame);
}).catch((e) => { console.error(e); $('#go').textContent = '読み込めませんでした。再読み込みしてください'; });
