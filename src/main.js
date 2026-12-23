import * as THREE from 'three';
import { World, height, surface, ZONES } from './world.js';
import { Friend } from './friend.js';
import { Post } from './post.js';
import { audio } from './audio.js';
import { ITEMS, BALLOON, ENDINGS } from './story.js';

const $ = (s) => document.querySelector(s), touch = matchMedia('(pointer:coarse)').matches, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const store = { get: (k) => { try { return localStorage.getItem('wasuremono.' + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('wasuremono.' + k, v); } catch { /* 保存できなくても遊べる */ } } };
document.body.classList.toggle('touch', touch);
$('#how').innerHTML = (touch ? ['左側をドラッグで歩く', '大きく倒すと走る', '右側をドラッグで見まわす'] : ['WASD 歩く', 'マウス 見まわす', 'Shift 走る', 'C しゃがむ']).map((s) => `<li>${s}</li>`).join('');

const ICON = {
  boot: ['#ffd84a', '<path d="M8 3h8v11l5 2.5V20H8z"/><path d="M8 7h8"/>'], key: ['#e8b94a', '<circle cx="8" cy="8" r="5"/><path d="M11.5 11.5 20 20M16 16l3-3"/>'],
  bear: ['#c58a5e', '<circle cx="6" cy="6" r="3"/><circle cx="18" cy="6" r="3"/><circle cx="12" cy="13" r="8"/><path d="M9 12v.1M15 12v.1M10 16q2 1.5 4 0"/>'], tag: ['#ffffff', '<rect x="3" y="8" width="18" height="12" rx="2"/><path d="M9 8V4h6v4M7 14h10"/>'],
  balloon: ['#f04a5e', '<ellipse cx="12" cy="9" rx="6.5" ry="7.5"/><path d="M12 16.5v6"/>'],
};
const renderer = new THREE.WebGLRenderer({ canvas: $('#view'), antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.info.autoReset = true;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(72, 1, .06, 420); cam.rotation.order = 'YXZ';
const post = new Post(renderer); if (touch) post.scale = .8;

// ---- 忘れもののモデル
function model(id) {
  const g = new THREE.Group(), L = (c) => new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: .25 }), a = (geo, c, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, L(c)); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
  const S = (r) => new THREE.SphereGeometry(r, 20, 14), C = (r, q, h) => new THREE.CylinderGeometry(r, q, h, 20);
  if (id === 'boot') { a(C(.15, .14, .42), 0xffd53a, 0, .16); a(S(.15), 0xffd53a, 0, -.06, .12).scale.set(1, .75, 1.6); a(new THREE.BoxGeometry(.28, .05, .46), 0xf4f0e0, 0, -.17, .09); a(new THREE.TorusGeometry(.152, .022, 8, 24), 0xf4f0e0, 0, .37).rotation.x = Math.PI / 2; }
  else if (id === 'key') { a(new THREE.TorusGeometry(.13, .035, 10, 24), 0xf0c04a, 0, .24); a(new THREE.BoxGeometry(.055, .42, .05), 0xf0c04a, 0, -.08); a(new THREE.BoxGeometry(.13, .055, .05), 0xf0c04a, .08, -.24); a(new THREE.BoxGeometry(.1, .055, .05), 0xf0c04a, .07, -.14); a(new THREE.BoxGeometry(.05, .3, .015), 0xf0567a, -.05, .46).rotation.z = .3; a(new THREE.BoxGeometry(.05, .3, .015), 0xf0567a, .06, .46).rotation.z = -.3; }
  else if (id === 'bear') { const c = 0xc58a5e; a(S(.2), c, 0, -.1); a(S(.17), c, 0, .2); for (const s of [-1, 1]) { a(S(.065), c, s * .13, .34); a(S(.08), c, s * .19, -.03, .04); a(S(.09), c, s * .12, -.27, .08); a(S(.02), 0x1b1216, s * .06, .23, .155); } a(S(.07), 0xf0d4b0, 0, .16, .13); a(S(.025), 0x1b1216, 0, .18, .2); a(S(.12), 0xf0d4b0, 0, -.1, .11); }
  else if (id === 'tag') { a(new THREE.BoxGeometry(.5, .32, .03), 0xffffff); a(new THREE.BoxGeometry(.5, .08, .034), 0xf58aa8, 0, .13); a(new THREE.BoxGeometry(.3, .03, .036), 0x4a5578, 0, -.02); a(new THREE.BoxGeometry(.2, .03, .036), 0x4a5578, -.03, -.09); a(new THREE.BoxGeometry(.07, .12, .03), 0xb8c0cc, 0, .22); }
  else { const b = a(S(1.7), 0xf0364e, 0, 13); b.scale.y = 1.18; a(new THREE.ConeGeometry(.25, .35, 12), 0xf0364e, 0, 10.9); a(C(.02, .02, 11), 0xffffff, 0, 5.3); a(S(.16), 0xffffff, 0, 0); }
  return g;
}
let world, friends = [], child, items = [], spark;
const P = { x: 0, z: 5, y: 0, yaw: 0, pitch: 0, speed: 0, crouch: false, wet: false, stam: 1, tired: false, h: 1.6, bob: 0 };
const keys = {}, joy = { on: false, x: 0, y: 0 };
let mode = 'title', T = 0, fear = 0, chaseV = 0, heartT = 0, chimeT = 2, dirT = 8, punch = 0, foundAt = -9, handT = 0, locked = false, sens = +(store.get('sens') || 1), seen = {}, catcher = null, catchT = 0;
const game = {
  found: 0, final: false, time: 0, lives: 3,
  // 遊びかたは文字で教えない。最初の接触だけは必ず無害にして、体験で覚えてもらう
  onNotice() {}, onCalm() {},
  onReach(f) { if (!seen.reach) { seen.reach = 1; f.danger = false; } },
  onFound(f, pan) { if (!seen.found && !game.final) { seen.found = 1; f.danger = false; } if (T - foundAt > 1.2) audio.found(pan); foundAt = T; punch = 1; },
  onCaught(f) { if (mode !== 'play') return; mode = 'caught'; catcher = f; catchT = 0; f.setFace(2); audio.caught(); navigator.vibrate?.([60, 30, 220]); },
};
let memTimers = [];
function memory(lines, sec = 6) { memTimers.forEach(clearTimeout); const m = $('#mem'); m.innerHTML = lines.map((l) => `<p>${l}</p>`).join(''); m.classList.add('on'); memTimers = [setTimeout(() => m.classList.remove('on'), sec * 1000)]; }

function hud() {
  // 1つ目で持ち物が現れ、2つ目で「まだある」と分かる
  const got = items.filter((i) => i.got), best = seen.max = Math.max(seen.max || 0, got.length), slots = best > 1 ? Math.max(4, got.length) : got.length;
  $('#bag').innerHTML = Array.from({ length: slots }, (_, i) => { const d = got[i]?.def; return d ? `<div class="got" style="--c:${ICON[d.id][0]}"><svg viewBox="0 0 24 24">${ICON[d.id][1]}</svg></div>` : '<div class="none"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/></svg></div>'; }).join('');
  $('#lives').hidden = game.lives === 3; $('#lives').innerHTML = [0, 1, 2].map((i) => `<i class="${i < game.lives ? '' : 'x'}"></i>`).join('');
  drawDoor();
}
// 扉の落書き。拾ったものだけ色がつく
let doorTex, doorCtx; const art = {};
function drawDoor() {
  if (!doorCtx) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 1024; doorCtx = c.getContext('2d'); doorTex = new THREE.CanvasTexture(c); doorTex.colorSpace = THREE.SRGBColorSpace;
    for (const z of [-.066, .066]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(.74, 1.48), new THREE.MeshLambertMaterial({ map: doorTex, transparent: true, depthWrite: false })); m.position.set(.55, 1.225, z); if (z < 0) m.rotation.y = Math.PI; world.leaf.add(m); }
    for (const d of ITEMS) for (const on of [0, 1]) { const im = new Image(), [col, path] = ICON[d.id]; im.onload = drawDoor; im.src = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="220" height="220" viewBox="0 0 24 24" fill="${on ? col : 'none'}" stroke="#4a2436" stroke-opacity="${on ? 1 : .5}" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`); art[d.id + on] = im; }
  }
  doorCtx.clearRect(0, 0, 512, 1024);
  ITEMS.forEach((d, i) => { const im = art[d.id + (items.some((q) => q.def === d && q.got) ? 1 : 0)]; if (!im.complete) return; doorCtx.save(); doorCtx.translate(i % 2 ? 380 : 132, i < 2 ? 210 : 800); doorCtx.rotate([-.12, .1, .08, -.09][i]); doorCtx.drawImage(im, -105, -105); doorCtx.restore(); }); doorTex.needsUpdate = true;
}
function putItem(it) {
  const z = it.def.zone; let p;
  if (z) p = world.spot((x, y) => world.inZone(z, x, y, 2) && Math.hypot(x, y) > (z === 'pool' || z === 'hall' ? 44 : 42) && Math.hypot(x - P.x, y - P.z) > 14);
  else p = world.spot((x, y) => Math.abs(x) > 48 && Math.abs(y) > 46 && Math.abs(x) < 72 && Math.abs(y) < 72 && Math.hypot(x - P.x, y - P.z) > 30);
  p ||= [z ? (ZONES[z][0] + ZONES[z][1]) / 2 : 56, 54]; it.g.position.set(p[0], height(...p) + 1, p[1]); it.y = it.g.position.y; it.g.visible = true; it.got = false;
}
function addItem(def) { const g = model(def.id), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: world.spark, color: 0xfff3c0, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .6 })); s.scale.setScalar(2.2); g.add(s); scene.add(g); const it = { def, g, got: false }; items.push(it); putItem(it); return it; }
function placeFriend(f, min, max, hidden) {
  const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
  const p = world.spot((x, z) => { const dx = x - P.x, dz = z - P.z, d = Math.hypot(dx, dz); if (d < min || d > max || friends.some((o) => o !== f && o.g.visible && Math.hypot(o.p.x - x, o.p.z - z) < 9)) return false; if (!hidden) return true; return (dx * fx + dz * fz) / d < .2 || !world.clear(x, z, P.x, P.z); });
  if (p) { f.place(...p); f.yaw = Math.random() * 6.28; } return !!p;
}
function reset() {
  items.forEach((i) => { scene.remove(i.g); }); items = [];
  Object.assign(P, { x: 1.5, z: 13, yaw: 0, pitch: 0, speed: 0, crouch: false, stam: 1, tired: false, y: height(1.5, 13) });
  Object.assign(game, { found: 0, final: false, time: 0, lives: 3 }); seen = {}; handT = 0; fear = chaseV = 0; catcher = null;
  world.stage(0); world.skyU.dusk.value = 0; world.openDoor(false); child.g.visible = false; $('#crouch').classList.remove('on');
  friends.forEach((f, i) => { f.reset(i % 5 !== 1 && i % 5 !== 3); f.g.visible = i < 5; if (i < 5) placeFriend(f, 26 + i * 3, 48 + i * 6); });
  ITEMS.forEach(addItem); hud();
}
function pick(it) {
  it.got = true; it.g.visible = false; game.found++; audio.pick(); memory(it.def.memory, it.def === BALLOON ? 5 : 6.5);
  world.stage(game.found); friends.forEach((f) => { if (f.state !== 'chase' && f.state !== 'windup') f.leave(game, true); f.cool = Math.max(f.cool, 7); });
  if (it.def === BALLOON) return finale();
  const f = friends.find((x) => !x.g.visible); if (f) { f.g.visible = true; f.reset(Math.random() < .65); placeFriend(f, 24, 48, true); }
  if (game.found === 4 && !items.some((i) => i.def === BALLOON)) { addItem(BALLOON); }
  hud();
}
function finale() {
  game.final = true; audio.turn(); world.openDoor(true); hud(); child.g.visible = true; child.place(-4.5, -5.5); stare(5);
}
function stare(wait) { friends.forEach((f, i) => { f.g.visible = true; f.reset(true); placeFriend(f, 15, 52); f.set('stare'); f.t = 3.4 - wait; f.delay = i * .35; }); }
function afterCaught() {
  game.lives--; if (game.lives <= 0) return ending('lost');
  if (game.final) { const p = world.spot((x, z) => { const d = Math.hypot(x, z); return d > 42 && d < 52; }) || [0, 28]; P.x = p[0]; P.z = p[1]; P.yaw = Math.atan2(P.x, P.z); stare(4); }
  else {
    const got = items.filter((i) => i.got); P.x = 0; P.z = 5; P.yaw = 0; if (got.length) { const l = got[got.length - 1]; const b = items.find((i) => i.def === BALLOON); if (b) { scene.remove(b.g); items.splice(items.indexOf(b), 1); } putItem(l); game.found--; world.stage(game.found); }
    friends.forEach((f) => { if (f.g.visible) { f.reset(f.danger); placeFriend(f, 26, 65); f.cool = 5; } });
  }
  P.pitch = 0; P.stam = 1; P.y = height(P.x, P.z); catcher = null; mode = 'play'; hud(); $('#fade').style.opacity = 0;
}
function ending(k) {
  mode = 'end'; document.exitPointerLock?.(); const e = ENDINGS[k], t = game.time | 0; $('#hud').hidden = true; $('#end').className = k; $('#end').hidden = false; $('#fade').style.opacity = 0; $('#gaze').style.opacity = 0;
  $('#end h2').textContent = e.title; $('#endL').innerHTML = e.lines.map((l) => `<p>${l}</p>`).join(''); $('#endF').textContent = e.foot;
  const f = (s) => `${s / 60 | 0}分${String(s % 60).padStart(2, '0')}秒`; let s = ''; if (k !== 'lost') { const b = +(store.get('best') || 0); if (!b || t < b) store.set('best', t); s = `眠っていた時間 ${f(t)}` + (b && b <= t ? `（最短 ${f(b)}）` : ''); } $('#endT').textContent = s; audio.mood(0, 0, false); if (k !== 'lost') audio.pick(); $('#again').focus();
}

// ---- 操作
const view = $('#view');
function lock() { if (touch) return; try { const r = view.requestPointerLock?.(); r?.catch?.(() => {}); } catch { /* ドラッグ操作で代用 */ } }
function begin() { audio.start(); reset(); $('#title').hidden = $('#end').hidden = true; $('#hud').hidden = false; $('#fade').style.transition = 'none'; $('#fade').style.background = '#fff'; $('#fade').style.opacity = 1; setTimeout(() => { $('#fade').style.transition = ''; $('#fade').style.opacity = 0; }, 700); mode = 'play'; lock(); view.focus?.(); document.activeElement?.blur(); }
function pause() { if (mode !== 'play') return; mode = 'pause'; for (const k in keys) keys[k] = false; joy.on = false; $('#pause').hidden = false; document.exitPointerLock?.(); audio.suspend(); }
function resume() { mode = 'play'; $('#pause').hidden = true; audio.resume(); lock(); document.activeElement?.blur(); }
$('#start').onclick = begin; $('#again').onclick = begin; $('#resume').onclick = resume; $('#pauseB').onclick = pause;
$('#quit').onclick = () => { audio.resume(); $('#pause').hidden = true; begin(); };
$('#mute').onclick = (e) => { e.target.textContent = audio.toggle() ? '音を出す' : '音を消す'; };
$('#sens').value = sens; $('#sens').oninput = (e) => { sens = +e.target.value; store.set('sens', sens); };
const crouch = (v) => { P.crouch = v; $('#crouch').classList.toggle('on', v); };
$('#crouch').onclick = () => crouch(!P.crouch);
addEventListener('keydown', (e) => { if (mode === 'play' && /^(Arrow|Space|Tab)/.test(e.code)) e.preventDefault(); if (e.repeat) return; keys[e.code] = true; if (mode === 'play') { if (e.code === 'KeyC') crouch(!P.crouch); if (e.code === 'KeyP' || e.code === 'Escape') pause(); } });
addEventListener('keyup', (e) => { keys[e.code] = false; }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; }); document.addEventListener('visibilitychange', () => document.hidden && pause());
document.addEventListener('pointerlockchange', () => { const l = document.pointerLockElement === view; if (locked && !l && mode === 'play') pause(); locked = l; });
const look = (dx, dy, s) => { P.yaw -= dx * s * sens; P.pitch = Math.max(-1.45, Math.min(1.45, P.pitch - dy * s * sens)); };
addEventListener('mousemove', (e) => { if (locked && mode === 'play') look(e.movementX, e.movementY, .0021); });
const ptr = new Map();
view.addEventListener('pointerdown', (e) => { if (mode !== 'play' || locked) return; if (!touch) lock(); const left = e.pointerType === 'touch' && e.clientX < innerWidth * .45 && !joy.on; ptr.set(e.pointerId, { x: e.clientX, y: e.clientY, left }); try { view.setPointerCapture(e.pointerId); } catch { /* なくても動く */ } if (left) { Object.assign(joy, { on: true, id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 }); const s = $('#stick'); s.style.cssText = `display:block;left:${e.clientX}px;top:${e.clientY}px`; } });
view.addEventListener('pointermove', (e) => { const p = ptr.get(e.pointerId); if (!p || locked) return; if (p.left) { const dx = e.clientX - joy.ox, dy = e.clientY - joy.oy, d = Math.hypot(dx, dy), k = Math.min(1, d / 46) / (d || 1); joy.x = dx * k; joy.y = dy * k; joy.run = d > 66; $('#stick').classList.toggle('run', joy.run); const q = Math.min(1, 62 / (d || 1)); $('#stick i').style.transform = `translate(${dx * q}px,${dy * q}px)`; } else { look(e.clientX - p.x, e.clientY - p.y, .0052); p.x = e.clientX; p.y = e.clientY; } });
const up = (e) => { const p = ptr.get(e.pointerId); ptr.delete(e.pointerId); if (p?.left) { joy.on = joy.run = false; joy.x = joy.y = 0; $('#stick').style.display = 'none'; $('#stick i').style.transform = ''; } }; view.addEventListener('pointerup', up); view.addEventListener('pointercancel', up);
view.addEventListener('contextmenu', (e) => e.preventDefault());

// ---- プレイヤー
let vx = 0, vz = 0, stepD = 0;
function player(dt) {
  let mx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + joy.x, mz = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0) + joy.y; const l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; }
  const want = (keys.ShiftLeft || keys.ShiftRight || joy.run) && l > .5; if (want && P.crouch) crouch(false);
  if (P.stam <= 0) P.tired = true; if (P.stam > .35) P.tired = false; const run = want && !P.tired;
  P.stam = Math.max(0, Math.min(1, P.stam + dt * (run ? (game.final ? -.07 : -.15) : l > .1 ? .12 : .2)));
  const surf = surface(P.x, P.z); P.wet = surf === 'water'; const sp = (P.crouch ? 1.7 : run ? 7 : 3.5) * (P.wet ? .78 : 1), s = Math.sin(P.yaw), c = Math.cos(P.yaw), tx = (mx * c + mz * s) * sp, tz = (-mx * s + mz * c) * sp, a = Math.min(1, dt * 11);
  vx += (tx - vx) * a; vz += (tz - vz) * a; const ox = P.x, oz = P.z; world.move(P, vx * dt, vz * dt, .34); const d = Math.hypot(P.x - ox, P.z - oz); P.speed += (d / dt - P.speed) * Math.min(1, dt * 14);
  P.y += (height(P.x, P.z) - P.y) * Math.min(1, dt * 13); P.h += ((P.crouch ? .95 : 1.6) - P.h) * Math.min(1, dt * 9);
  stepD += d; P.bob += d * 1.9; if (stepD > (run ? 2.3 : 1.65)) { stepD = 0; audio.step(surf, P.crouch ? .3 : run ? 1 : .6); }
  $('#stam').style.opacity = P.stam < .98 ? 1 : 0; $('#stam i').style.transform = `scaleX(${P.stam})`; $('#stam i').style.background = P.tired ? '#ef7fa3' : '#fff';
}
function director(dt) { // 遠くの個体を、見えていない場所へそっと移す
  if (game.final || (dirT -= dt) > 0) return; dirT = 9 + Math.random() * 8;
  if (friends.some((f) => f.g.visible && f.dist < 24)) return; const f = friends.filter((q) => q.g.visible && q.state === 'idle' && q.dist > 42).sort((a, b) => b.dist - a.dist)[0]; if (f && placeFriend(f, 17, 32, true)) { f.cool = 2; f.sus = 0; }
}
function play(dt) {
  game.time += dt; player(dt); let tension = 0, chase = 0, watch = null;
  for (const f of friends) { if (!f.g.visible) continue; f.update(dt, T, P, game); if (mode !== 'play') return; const v = f.state === 'chase' || f.state === 'windup' ? 1 : f.state === 'reach' ? 1 : f.state === 'appraise' ? .75 : f.state === 'stare' ? .9 : f.state === 'notice' ? .3 + f.sus * .4 : f.state === 'search' ? .5 : 0; if (f.state === 'chase') chase = 1; if (v > tension) { tension = v; watch = f; } }
  if (child.g.visible) { child.update(dt, T, P, game); if (child.dist < 1.9) { handT += dt; if (handT > 1.3) return finish('hand'); } else handT = 0; }
  if (game.final && Math.abs(P.x) < .6 && Math.abs(P.z) < .45) return finish('wake');
  fear += ((chase ? 1 : tension * .62) - fear) * Math.min(1, dt * 3.5); chaseV += (chase - chaseV) * Math.min(1, dt * 5); audio.mood(tension, chase, true);
  if (tension > .25 && (heartT -= dt) <= 0) { audio.heart(.35 + tension * .65); heartT = 1.15 - tension * .68; }
  // 視界の外から見られている方向に、影がにじむ
  const g = $('#gaze'); if (watch) { const dx = watch.p.x - P.x, dz = watch.p.z - P.z, r = dx * Math.cos(P.yaw) - dz * Math.sin(P.yaw), f = -dx * Math.sin(P.yaw) - dz * Math.cos(P.yaw), q = Math.hypot(r, f) || 1, off = f / q < .7; g.style.opacity = off ? Math.min(.85, tension * .8) : 0; if (off) g.style.background = `radial-gradient(circle at ${50 + r / q * 54}% ${50 - f / q * 54}%,rgba(24,14,40,.95),transparent 38%)`; } else g.style.opacity = 0;
  director(dt); let near = null, nd = 60;
  for (const it of items) { if (it.got) continue; const d = Math.hypot(it.g.position.x - P.x, it.g.position.z - P.z); if (d < 1.5) { pick(it); break; } if (d < nd) { nd = d; near = it; } }
  if ((chimeT -= dt) <= 0 && near) { chimeT = 1.7 + nd * .035; const dx = near.g.position.x - P.x, dz = near.g.position.z - P.z; audio.chime((dx * Math.cos(P.yaw) - dz * Math.sin(P.yaw)) / nd, Math.pow(1 - nd / 60, 1.7) * (1 - chase * .8)); }
  punch = Math.max(0, punch - dt * 1.5); const b = calm ? 0 : Math.min(1, P.speed / 5) * .045, sh = calm ? 0 : chaseV * .008 + (punch > .6 ? .02 : 0);
  cam.position.set(P.x, P.y + P.h + Math.sin(P.bob) * b, P.z); cam.rotation.set(P.pitch + (Math.random() - .5) * sh, P.yaw + (Math.random() - .5) * sh, Math.cos(P.bob * .5) * b * .16);
  const fov = 72 + Math.max(0, P.speed - 4) * 3.2 - Math.sin(punch * Math.PI) * 17; cam.fov += (fov - cam.fov) * Math.min(1, dt * 9); cam.updateProjectionMatrix();
}
function finish(k) { if (mode !== 'play') return; mode = 'out'; $('#fade').style.background = k === 'hand' ? '#ffd9e4' : '#fff'; $('#fade').style.opacity = 1; audio.mood(0, 0, false); setTimeout(() => ending(k), 1500); }
function caught(dt) {
  const f = catcher; catchT += dt; fear = 1; const a = Math.min(1, dt * 16);   // 顔を目の高さまで下ろし、ゆっくり近づける
  const ty = Math.atan2(P.x - f.p.x, P.z - f.p.z), gap = 1.25 - Math.min(.3, catchT * .3); f.yaw = ty; f.sp = 0; f.lean = 0; f.reachA = .8; f.pose(dt, T, 0, Math.sin(T * 34) * .12, .8, 9); f.lean = 0;
  f.p.set(P.x - Math.sin(ty) * gap, P.y + P.h - 2.72, P.z - Math.cos(ty) * gap); P.yaw += Math.atan2(Math.sin(ty - P.yaw), Math.cos(ty - P.yaw)) * a; P.pitch += (0 - P.pitch) * a; cam.position.set(P.x, P.y + P.h, P.z);
  const s = calm ? 0 : .025; cam.rotation.set(P.pitch + (Math.random() - .5) * s, P.yaw + (Math.random() - .5) * s, 0); cam.fov += (48 - cam.fov) * Math.min(1, dt * 4); cam.updateProjectionMatrix();
  if (catchT > .95) { $('#fade').style.background = '#fff'; $('#fade').style.opacity = 1; } if (catchT > 2) { chaseV = 0; audio.mood(0, 0, true); afterCaught(); }
}
let last = performance.now(), slow = 0, W = 0, HH = 0;
function frame(n) {
  requestAnimationFrame(frame); if (window.game?.hold) return; const raw = (n - last) / 1000, dt = Math.min(.05, Math.max(.001, raw)); last = n;
  if (innerWidth !== W || innerHeight !== HH) { W = innerWidth; HH = innerHeight; cam.aspect = W / HH; cam.updateProjectionMatrix(); post.size(W, HH); }
  if (mode === 'pause') return; T += dt;
  if (mode === 'play') play(dt); else if (mode === 'caught') caught(dt);
  else if (mode === 'title') { cam.position.set(Math.sin(T * .12) * .5, height(0, 5) + 1.5, 6.2); cam.rotation.set(.07, (W > HH ? .2 : 0) + Math.sin(T * .1) * .03, 0); titleF.pose(dt, T, Math.sin(T * .2) * .1, .1 + Math.sin(T * .35) * .1, 0, 9); }
  for (const it of items) if (!it.got) { it.g.rotation.y = T * .9; it.g.position.y = it.y + Math.sin(T * 1.7) * .1; }
  world.update(dt, T, cam); post.u.time.value = T; post.u.fear.value = mode === 'end' || mode === 'title' ? 0 : fear; post.u.dusk.value = world.skyU.dusk.value; post.render(scene, cam);
  // 重い端末では内部解像度を下げる
  if (T > 3 && raw < .5) { slow = slow * .97 + raw * .03; if (slow > .026 && post.scale > .5) { post.scale -= .12; slow = .016; post.size(W, HH); } }
}
let titleF;
requestAnimationFrame(() => setTimeout(() => {
  world = new World(scene); friends = Array.from({ length: 9 }, (_, i) => new Friend(scene, world, i)); child = new Friend(scene, world, 0, true); child.g.visible = false;
  friends.forEach((f) => { f.g.visible = false; }); titleF = friends[0]; titleF.g.visible = true; titleF.place(-1.9, -3.2); titleF.yaw = .3; titleF.setFace(1);
  window.game = { game, P, world, friends, child, items, pick, get items_() { return items; }, get mode() { return mode; }, BALLOON, post, keys,
    tick(dt) { T += dt; if (mode === 'play') play(dt); else if (mode === 'caught') caught(dt); }, draw() { world.update(5, T, cam); post.u.time.value = T; post.u.fear.value = fear; post.render(scene, cam); } }; // 動作確認用
  $('#start').disabled = false; $('#start').textContent = 'ねむる'; requestAnimationFrame(frame);
}, 30));
