import * as THREE from 'three';
import { loadAll } from './assets.js';
import { Land, FIELDS, STAGE, ORDER, HEADS, setStage, height, pathDist, collide, clearAt, rng, LOOP } from './land.js';
import { Sleeper, setup, assign, RANGE } from './hang.js';
import { Blaze } from './blaze.js';
import { Things } from './things.js';
import { Mouth } from './mouth.js';
import { Sun } from './sun.js';
import { Snow } from './snow.js';
import { Hill } from './hill.js';
import { Trail } from './trail.js';
import { Post } from './post.js';
import { snd } from './sound.js';
// 進行役。ステージ1: 森（hang.js, mouth.js）、ステージ2: ひまわり畑（sun.js）、ステージ3: 雪原（snow.js）、ステージ4: 丘（hill.js）。field は、いまのステージ2〜4。目的は画面に出さない。
const $ = (s) => document.querySelector(s), V = (x, y, z) => new THREE.Vector3(x, y, z), touch = matchMedia('(pointer:coarse)').matches, still = matchMedia('(prefers-reduced-motion:reduce)').matches;
document.body.classList.toggle('touch', touch);
const r = new THREE.WebGLRenderer({ canvas: $('#view'), antialias: false, powerPreference: 'high-performance' }), cam = new THREE.PerspectiveCamera(58, 1, .1, 220); cam.rotation.order = 'YXZ'; const post = new Post(r, touch); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = false; let shadeN = 0;
const P = { pos: V(0, 1.6, 5), yaw: 0, pitch: 0, speed: 0, fwd: V(0, 0, -1), bob: 0, hfov: .6 }, keys = {}, joy = { x: 0, y: 0 };
let trail = null, press = null; // trail: 森の道のり。press: 押しつづけている所
let scene = null, envT = null, blaze = null, gaze = null, aimed = false, warm = 0, back = null, field = null, FX = 0, FZ = 0, mode = 'load', T = 0, land, heads = [], guard, things, mouth, dread = 0, black = 1, sens = 1, locked = false, vx = 0, vz = 0, sd = 0, out = 0, eater = null, frozen = false, used = false, doomed = false, spark = -9, start = V(0, 0, 0), yaw0 = 0;
const DIE = 2.2; // 口に入ってから、のみこまれるまでの秒数。そのあいだに、少しずつ暗くなって、真っ暗になる
const game = {
  calm: false, punch: 0, fails: 0, // fails: いまのステージで死んだ回数。多いほど、まわりの様子が手がかりを多く見せる
  taken: null, get lit() { return things.lit; }, get safe() { return !!trail?.safe; }, get heads() { return heads; }, mode: () => mode,
  pan(x, z) { const a = x - P.pos.x, b = z - P.pos.z; return (a * Math.cos(P.yaw) - b * Math.sin(P.yaw)) / (Math.hypot(a, b) || 1); },
  get aspect() { return cam.aspect; },
  // 顔が飛び出してくるときは、かならずそちらを向く。q は顔の位置、k は速さ
  face(q, k) { gaze = { q, k }; },
  provoke(h) { if (mode !== 'play' || this.taken || blaze?.on || frozen || !h.provoke()) return false; this.taken = h; return true; },
  stare: 0, next: 30, // びっくりあり: ときどき、目を離したすきに、近くの顔が全部こちらを向く（残り秒数と、次までの秒数）
  inView(q) { const x = q.x - P.pos.x, z = q.z - P.pos.z; return -(x * Math.sin(P.yaw) + z * Math.cos(P.yaw)) / (Math.hypot(x, z) || 1) > Math.cos(Math.atan(Math.tan(cam.fov * Math.PI / 360) * cam.aspect) + .15); },
  // びっくりあり: 画面が跳ねる
  jolt(k = 1) { this.punch = Math.max(this.punch, 2 * k); navigator.vibrate?.([90, 20, 260]); if (!still) cam.fov -= 13 * k; },
  grab(h, mob) {
    if (this.calm) return; frozen = true; P.speed = 0; free(); this.jolt(); P.pitch = .16; // 顔が来る瞬間だけ、向きを決める。目の前に木があれば、開いたほうへ
    if (mob) P.yaw = Math.atan2(P.pos.x - h.home.x, P.pos.z - h.home.z); else for (let i = 0; i < 25; i++) { const y = P.yaw + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .26; if (!land.treeAt(P.pos, V(-Math.sin(y), 0, -Math.cos(y)), 2.6)) { P.yaw = y; break; } } if (trail?.up && trail.look) { P.yaw = Math.atan2(P.pos.x - trail.look.x, P.pos.z - trail.look.z); trail.look = null; } P.fwd.set(-Math.sin(P.yaw), 0, -Math.cos(P.yaw));
  },
  // 畑と雪原から呼ばれるもの
  noise(x, z) { field?.noise(x, z, P); }, struck(o) { return field?.struck(o, P, game); }, hold() { frozen = true; P.speed = 0; free(); }, go() { frozen = false; },
  // 食われる。風で火は消える。真っ暗になるまでに火をつければ助かる。ただし、森の木を燃やしたあとは、火花しか出ず、助からない
  swallow(h) { eater = h; mode = 'mouth'; used = false; doomed = !!blaze?.on; spark = -9; things.lit = false; mouth.enter(cam); },
};
function home(spat) { game.mx = null; press = null; game.stare = 0; game.next = 25 + Math.random() * 25; P.pos.copy(start); P.yaw = yaw0; P.pitch = .03; vx = vz = 0; frozen = false; eater = game.taken = gaze = null; aimed = false; warm = 0; blaze?.reset(); if (field) { field.reset(); } else { heads.forEach((h) => h.reset()); guard.away = true; guard.state = 'still'; mouth.leave(); } things.reset(); field?.lay?.(things); if (trail) { if (spat) trail.spit(); else trail.reset(); if (trail.start) { P.pos.copy(trail.start); P.pos.y = height(P.pos.x, P.pos.z) + 1.6; P.yaw = trail.yaw; } else P.yaw += .2; /* 家の明かりのほう */ } post.u.sun.value = 0; black = 1; dread = 0; land.snap = true; land.tick = 0; mode = 'play'; }
// さわる・使う。さわれる物かどうかは、表示しない
const ray = new THREE.Raycaster();
function touchAt(x, y, second) {
  if (mode === 'mouth') { if (doomed) { if (things.lighter && mouth.t - spark > .12) { spark = mouth.t; snd.flick(false); } } else if (!used && things.lighter) { used = things.flick(); if (used) { game.punch = game.calm ? .3 : 1; } } return; }
  if (mode !== 'play' || frozen) return; if (second) { things.flick(); return; } cam.updateMatrixWorld(); ray.setFromCamera({ x, y }, cam); const R = ray.ray;
  if (things.lighter && touch) { const p = things.lighter.g.getWorldPosition(V(0, 0, 0)).project(cam); if (Math.abs(p.x - x) * cam.aspect < .26 && Math.abs(p.y - y) < .26) { things.flick(); return; } }
  const o = things.aim(R, 2.7); if (o && things.take(o)) return; if (trail?.touch(R, P, game)) return; if (field && !things.held) { if (field.touch(R, P, game)) return; } const wood = things.lit && blaze && land.treeAt(P.pos, R.direction, 1.7); if (wood && Math.abs((wood.x - P.pos.x) * R.direction.z - (wood.z - P.pos.z) * R.direction.x) < wood.r * Math.hypot(R.direction.x, R.direction.z)) { burn(wood); return; } let h = null; for (const q of heads) { if (q.away || q.pos.distanceTo(P.pos) > 5.2) continue; if (R.distanceSqToPoint(q.pos) < 2.4) h = q; }
  if (h) { if (things.lit) { game.provoke(h); return; } if (!things.held) { h.stir = 3; snd.thud(0, .25, false); if (++h.poke > 2) game.provoke(h); return; } }
  if (wood) { burn(wood); return; }
  if (things.held) things.throwIt(R); else if (things.lighter && touch) things.flick();
}
// 木に火をつけると、森じゅうの顔がいっせいにこちらを見て、いっせいに来る
function burn(t) { if (blaze.on || game.taken || frozen) return; blaze.start(t, P); }
const clearWay = (a, b) => { for (let i = 1; i < 6; i++) { const q = a.clone().lerp(b, i / 6), g = q.clone(); collide(g, .3); if (Math.hypot(g.x - q.x, g.z - q.z) > .01) return false; } return true; };
function woods(dt) {
  if (!blaze.on) { warm = things.lit && !game.taken && land.treeAt(P.pos, P.fwd, .85) ? warm + dt : 0; if (warm > 1.2) burn(land.treeAt(P.pos, P.fwd, .85)); return; }
  blaze.update(dt, T, P, game); if (!game.taken && blaze.t > (game.calm ? .6 : .3)) { // 幹にさえぎられず、顔の群れと向き合える場所をさがす
    const l = heads.filter((h) => !h.away).sort((a, b) => a.dist - b.dist); let m = 1e9, top = l[0]; back = P.pos.clone(); for (let i = 0; i < 73; i++) { const r = i ? 1.4 + (i % 4) * 1.4 : 0, a = i * .37, p = V(P.pos.x + Math.sin(a) * r, 0, P.pos.z + Math.cos(a) * r), g = p.clone(); collide(g, .5); if (i && (g.distanceTo(p) > .01 || !clearWay(P.pos, p) || Math.hypot(p.x - blaze.tree.x, p.z - blaze.tree.z) < 2.2)) continue; for (const h of l.slice(0, 9)) { const d = Math.hypot(h.pos.x - p.x, h.pos.z - p.z), e = land.clutter(p, Math.atan2(h.pos.x - p.x, h.pos.z - p.z)) + Math.max(0, d - 10) * .5 + Math.max(0, 5 - d) * 2 + r * .5; if (e < m) { m = e; top = h; back.copy(p); } } }
    l.splice(l.indexOf(top), 1); l.unshift(top); l.forEach((h, i) => h.rage(i)); game.taken = top; frozen = true; P.speed = 0; }
  else if (game.taken?.state === 'glare' && back) { const k = 1 - Math.exp(-(game.calm ? 4 : 8) * dt); P.pos.x += (back.x - P.pos.x) * k; P.pos.z += (back.z - P.pos.z) * k; }
}
function turn(dt) {
  aimed = !!gaze; if (!gaze) return; const { q, k } = gaze, x = q.x - P.pos.x, z = q.z - P.pos.z, a = Math.atan2(-x, -z) - P.yaw, u = 1 - Math.exp(-k * dt), m = k * dt, cl = THREE.MathUtils.clamp; P.yaw += cl(Math.atan2(Math.sin(a), Math.cos(a)) * u, -m, m); P.pitch += cl((cl(Math.atan2(q.y - P.pos.y, Math.max(q.lo ? .1 : 1, Math.hypot(x, z))), q.lo ?? -.5, 1.2) - P.pitch) * u, -m, m); gaze = null;
}
// 音の波（びっくりあり）: 曲はふだん半分、追われると1.5倍。襲われる直前は、曲も環境音も消えて、足音だけになる
function volume() {
  const C = game.calm, h = game.taken, hush = !C && trail?.quiet, st = !C && (!!field?.mum || heads.some((q) => q.state === 'lurk' && !q.guard) || !!h?.mob && h.state === 'glare' && h.t > .12), hot = field ? field.chased : !!h && !['back', 'still'].includes(h.state), b = C ? 1 : st || hush || field?.quiet ? 0 : hot ? 1.5 : field?.on ? 1 : .5, k = `${b} ${st}`;
  if (k !== game.mx) { snd.mix(b, st ? 0 : 1, !b ? .1 : hot && snd.lv === 0 ? .03 : .5, st ? .08 : .03); game.mx = k; }
}
// 畑の端をこえたら、反対側の端へ移す。カメラも影も同時に動かすので、見た目はつながったまま
function around() { const x = LOOP * Math.round(P.pos.x / LOOP), z = LOOP * Math.round(P.pos.z / LOOP); if (!x && !z) return; P.pos.x -= x; P.pos.z -= z; cam.position.x -= x; cam.position.z -= z; land.tick = 0; shadeN = 0; }
function play(dt) {
  let mx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + joy.x, mz = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0) + joy.y; const l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; } if (frozen) mx = mz = 0;
  const run = keys.ShiftLeft || keys.ShiftRight || joy.run, slow = field ? field.slow : game.taken?.state === 'reach' ? .45 : trail?.slow ?? 1, sp = (run ? 5.2 : 2.4) * slow, s = Math.sin(P.yaw), c = Math.cos(P.yaw), a = 1 - Math.exp(-(frozen ? 14 : 7) * dt); vx += ((mx * c + mz * s) * sp - vx) * a; vz += ((-mx * s + mz * c) * sp - vz) * a;
  const x0 = P.pos.x, z0 = P.pos.z; P.pos.x += vx * dt; P.pos.z += vz * dt; collide(P.pos, .3); const d = Math.min(1, Math.hypot(P.pos.x - x0, P.pos.z - z0)); P.speed += (Math.min(6, d / dt) - P.speed) * (1 - Math.exp(-12 * dt)); P.bob += d; sd += d; if (sd > (run ? 1.5 : .85)) { sd = 0; const ice = field?.imprint?.(P, run); if (ice) snd.skid(run); else snd.step(ice === undefined && pathDist(P.pos.x, P.pos.z) < 1.1, run, ice === false); }
  if (field) field.walk(dt, P, mx * c + mz * s, -mx * s + mz * c, run, game); else if (!trail?.walk(dt, P, mx * c + mz * s, -mx * s + mz * c, run)) { const gy = height(P.pos.x, P.pos.z) + 1.6; P.pos.y += (gy - P.pos.y) * (1 - Math.exp(-10 * dt)); } P.fwd.set(-Math.sin(P.yaw) * Math.cos(P.pitch), Math.sin(P.pitch), -Math.cos(P.yaw) * Math.cos(P.pitch)); { const h = game.taken, S = h?.state;
    if ((game.calm ? ['glare', 'rush', 'reach', 'hold', 'short'] : ['rush', 'pop', 'short']).includes(S) && !(S === 'pop' && h.t < .07)) game.face(h.mob && S === 'rush' && h.t > .12 ? P.pos.clone().addScaledVector(P.fwd, 5) /* 囲まれるあいだは、向きを保つ */ : S === 'pop' ? h.pos.clone().lerp(h.mouthAt(), .6) : h.pos, game.calm ? (h.mob ? 7 : 3.5) : 16); else if (frozen && !field) P.pitch += (.04 - P.pitch) * (1 - Math.exp(-8 * dt)); }
  turn(dt); if (blaze) woods(dt); if (trail) { trail.update(dt, T, P, game, keys.KeyE ? { x: 0, y: 0 } : press); if (mode !== 'play') return; }
  if (STAGE.k === 1) around(); // ひまわり畑に端はない
  // ステージの外へ出ようとすると、霧の中から番人が下りてくる
  else { const ox = P.pos.x - FX, oz = P.pos.z - FZ, R = Math.hypot(ox, oz); if (R > STAGE.r && field) field.edge(P, ox / R, oz / R); else if (R > STAGE.r && guard.away && !game.taken) { guard.appear(P, P.pos.x + ox / R * 8, P.pos.z + oz / R * 8); game.taken = guard; } if (R > STAGE.r + 9) { P.pos.x = FX + ox / R * (STAGE.r + 9); P.pos.z = FZ + oz / R * (STAGE.r + 9); } }
  let want = 0, f = 9; if (field) { const e = field.update(dt, T, P, game); want = field.want; f = field.beast?.lunge ? 3.4 : field.focus; post.u.sun.value = field.glare * .95; if (e) { mode = { bloom: 'white', lost: 'eaten', clear: 'clear' }[e]; out = 0; free(); if (e === 'lost') { navigator.vibrate?.(240); if (field.beast || field.big) black = Math.max(black, Math.min(1, field.shut)); } return; } } assign(heads); for (const h of heads) { h.update(dt, T, P, game); if (mode !== 'play') return; if (game.calm && ['hold', 'gulp'].includes(h.state)) frozen = true; if (h.away) continue; want = Math.max(want, h.state === 'still' ? (h.w.blink < .5 && h.dist < 14 ? .22 : 0) : h.state === 'back' ? .3 : h.state === 'lurk' ? 0 : 1); } volume(); if (!field && !game.calm && !blaze?.on) { if (game.stare > 0) game.stare -= dt; else if ((game.next -= dt) < 0) { game.stare = 9; game.next = 25 + Math.random() * 25; } } if (blaze && !game.calm) blaze.flash(['rush', 'pop', 'gulp'].includes(game.taken?.state), P); if (game.taken && ['back', 'still'].includes(game.taken.state)) game.taken = null;
  things.busy = !!field?.busy; things.update(dt, T, P, game, P.bob); if (mode !== 'play') return;
  dread += (want - dread) * (1 - Math.exp(-(want > .5 ? 3 : 1.4) * dt));
  for (const h of heads) { if (h.away || h.dist > 25 && h.state === 'still') continue; const q = h.pos.clone().sub(cam.position), m = q.length(); if (q.normalize().dot(P.fwd) > .93 && m - 1 < f + 6) f = Math.max(1.1, m - 1.1); } for (const o of things.l) if (o.st === 'lie') { const q = o.p.clone().sub(cam.position), m = q.length(); if (m < 4 && q.normalize().dot(P.fwd) > .95) f = Math.min(f, Math.max(1.1, m)); } if (['pop', 'gulp'].includes(game.taken?.state) && !game.calm) f = Math.max(1.1, game.taken.mouthAt().distanceTo(cam.position) - .15); if (field?.tear?.off) f = 6; /* 手に持った頭 */ if (!frozen) f = Math.max(f, 6); /* 自分で動ける間は、近くの物に寄っても、遠くをぼかさない */ post.u.focus.value += (f - post.u.focus.value) * (1 - Math.exp(-(!game.calm && game.punch > .6 ? 45 : frozen ? 12 : 3) * dt));
  camera(dt);
}
function camera(dt) {
  game.punch = Math.max(0, game.punch - dt * .8); const k = still ? 0 : 1, b = P.bob * 3.7, w = Math.min(1, P.speed / 2) * k, n = (q) => Math.sin(T * q) * .6 + Math.sin(T * q * 2.3 + 1) * .4, sh = game.punch * (game.calm ? .03 : .06) * k;
  cam.position.set(P.pos.x + Math.cos(b) * .02 * w, P.pos.y + Math.sin(b * 2) * .028 * w + n(.7) * .006, P.pos.z); if (trail) cam.position.add(trail.lean); cam.rotation.set(P.pitch + n(.9) * .004 * k + Math.sin(b * 2) * .003 * w + (Math.random() - .5) * sh, P.yaw + n(.6) * .005 * k + (Math.random() - .5) * sh, Math.cos(b) * .004 * w + n(.43) * .004 * k);
  const fv = 56 + Math.max(0, P.speed - 2.4) * 2 - dread * 5; cam.fov += (fv - cam.fov) * (1 - Math.exp(-4 * dt)); cam.updateProjectionMatrix();
}
function inside(dt) {
  things.hand(dt, T, P.bob); { mouth.update(dt, used, doomed ? .5 * Math.exp(-(mouth.t - spark) * 16) : 0); /* 火花が出るのは、自分でこすったときだけ */ } mouth.view(cam, mouth.t, still); dread = .35; post.u.focus.value = 1.5; { const u = Math.max(0, Math.min(1, (mouth.t - .35) / (DIE - .35))); black = used ? Math.max(0, black - dt * 5) : u * u * (3 - 2 * u); } game.punch = Math.max(0, game.punch - dt * .8); if (!still) { cam.rotation.x += (Math.random() - .5) * game.punch * .035; cam.rotation.z += (Math.random() - .5) * game.punch * .035; }
  if (used) { if (mouth.lit > 1.5 && trail && trail.n < 9) home(true); /* まだ途中。吐き出される */ else if (mouth.lit > 1.5) { out = 0; if (mouth.day && trail) { mouth.leave(); trail.wake(P); land.snap = true; land.tick = 0; post.u.sun.value = 1.9; mode = 'dawn'; } else mode = 'clear'; } if (mouth.day) post.u.sun.value = Math.max(0, mouth.lit - .7) * 2.4; } else if (mouth.t >= DIE) { mode = 'eaten'; out = 0; navigator.vibrate?.(240); }
}
let fdt = .016;
function step(dt) {
  T += dt; fdt = dt;
  if (mode === 'play') { { const h = game.taken, dim = h?.mob && ['rush', 'pop', 'reach', 'hold'].includes(h.state) ? (game.calm ? .35 : .5) : trail?.dark || 0; black = dim > black ? Math.min(dim, black + dt * (game.calm ? .5 : 6)) : Math.max(dim, black - dt * .6); } /* 全員が来るとき、森がすっと暗くなる */ play(dt); } else if (mode === 'mouth') inside(dt);
  else if (mode === 'white') { // 真っ白になり、畑に自分が咲いている
    out += dt; const L = out - 1.1; if (L < 0) { post.u.sun.value = .95 + out * 1.3; field.look(dt, T, P, game.calm); camera(dt); } else { if (!field.bloomed) { field.bloom(P); } post.u.sun.value = Math.max(0, 2.2 - L * 2.4); dread = 0; post.u.focus.value = 4.6; field.bloomView(dt, T, L, cam, P, game.calm); black = Math.max(0, Math.min(1, (L - 3) * 1.3)); if (L > 4) { mode = 'dead'; game.fails++; end(); $('#dead').hidden = false; } }
  }
  else if (mode === 'eaten') { out += dt; if (field) { P.pos.y += dt * 1.1; cam.position.y = P.pos.y; cam.rotation.z += dt * .9; } black = Math.min(1, black + dt * 14); if (out > 1.3) { mode = 'dead'; game.fails++; end(); $('#dead').hidden = false; } }
  else if (mode === 'dawn') { out += dt; post.u.sun.value = Math.max(.10, 1.9 - out * .75); dread = 0; black = Math.max(0, Math.min(1, (out - 6.2) / 1.1)); trail.morning(dt, T, P, game, out); post.u.focus.value = 9; P.speed = 0; camera(dt); things.hand(dt, T, P.bob); if (out > 7.5) { post.u.sun.value = 0; mode = 'clear'; out = 1.6; mouth.enter(cam); } }
  else if (mode === 'clear') { out += dt; if (field) { field.look(dt, T, P, game.calm); camera(dt); } else { things.hand(dt, T, P.bob); mouth.update(dt, true); mouth.view(cam, mouth.t, still); } black = Math.min(1, black + dt * 1.6); if (out > 1.6) { if (STAGE.n < ORDER.length - 1) { build(STAGE.n + 1); home(); } else { save(0); mode = 'title2'; end(); $('#fin').hidden = false; } } }
  else if (mode === 'title' && field?.title) { black = Math.max(0, black - dt * .5); post.u.focus.value = field.title(dt, T, P, cam); }
  else if (mode === 'title' && field) { black = Math.max(0, black - dt * .5); const a = Math.atan2(field.start.x - field.g0.x, field.start.z - field.g0.z) + .12 + Math.sin(T * .08) * .1, d = 17; cam.position.set(field.g0.x + Math.sin(a) * d, 0, field.g0.z + Math.cos(a) * d); cam.position.y = height(cam.position.x, cam.position.z) + 2.9; cam.fov = 56; cam.updateProjectionMatrix(); cam.lookAt(field.g0.x, field.g0.y + 4.6, field.g0.z); P.pos.copy(cam.position); field.look(dt, T, P, true); field.man.g.visible = false; post.u.focus.value = 14; }
  else if (mode === 'title') { black = Math.max(0, black - dt * .5); const h = heads[title], o = HEADS[title], a = Math.atan2(h.home.x - o.tx, h.home.z - o.tz) + .35 + Math.sin(T * .1) * .06, d = 8; P.pos.set(h.home.x + Math.sin(a) * d, 0, h.home.z + Math.cos(a) * d); P.pos.y = height(P.pos.x, P.pos.z) + 1.5; cam.position.copy(P.pos); cam.fov = 56; cam.updateProjectionMatrix(); cam.lookAt(h.home.x, P.pos.y + 2.1, h.home.z); cam.getWorldDirection(P.fwd); assign(heads); heads.forEach((q) => { q.roll = 0; q.update(dt, T, P, game); }); post.u.focus.value = 7; }
}
let title = 0; const end = () => { free(); document.exitPointerLock?.(); document.body.classList.remove('on'); };
function draw() { post.rays = land.hi && post.scale > .55 && !mouth?.g.visible ? land.sun : null; if (mouth?.g.visible) mouth.light(scene, land); else { land.update(fdt, T, cam); if (shadeN++ % (post.scale < .8 || touch ? 4 : 2) === 0 || window.dbg?.hold) r.shadowMap.needsUpdate = true; } post.u.time.value = T % 100; post.u.dread.value = dread; post.u.black.value = Math.max(black, mode === 'play' && field ? field.shut : 0); post.render(scene, cam); }
// 横画面だけ。縦のまま開いた端末では、ゲームごと90度回して描く（本体を横に持てば、そのまま遊べる）。縦長の窓では、上下に黒い帯をつける
let last = 0, W = 0, H = 0, iw = 0, ih = 0, turned = false, slow = .016; const at = (e) => (turned ? [e.clientY, iw - e.clientX] : [e.clientX, e.clientY - (ih - H) / 2]);
function fit() { if (W && innerWidth === iw && innerHeight === ih) return; /* ステージを作った直後（W = 0）は、必ず元の大きさにもどす */ iw = innerWidth; ih = innerHeight; const t = ih > iw && (touch || 'ontouchstart' in window); if (t !== turned) free(); turned = t; W = turned ? ih : iw; H = turned ? iw : Math.min(ih, Math.round(iw * .75)); const b = document.body; b.classList.toggle('turn', turned); b.style.width = W + 'px'; b.style.height = H + 'px'; b.style.top = turned ? 0 : (ih - H) / 2 + 'px'; b.style.setProperty('--h', H / 100 + 'px'); cam.aspect = W / H; cam.updateProjectionMatrix(); post.size(W, H); }
function frame(n) {
  requestAnimationFrame(frame); if (window.dbg?.hold) return; const raw = (n - last) / 1000; last = n; fit();
  if (mode === 'pause' || mode === 'title2' || mode === 'dead') return; step(Math.min(.05, Math.max(.001, raw))); draw(); if (T > 2 && raw < .4) { slow = slow * .96 + raw * .04; if (slow > .027 && post.scale > .45) { post.scale -= .1; slow = .018; post.size(W, H); } }
}
// 操作
const view = $('#view'); function lock() { if (touch) return; try { view.requestPointerLock?.()?.catch?.(() => {}); } catch { /* ドラッグで代用 */ } }
const save = (k) => { try { localStorage.setItem('wasuremono.stage', k); } catch { /* 保存できなくても遊べる */ } };
const calmSet = (v) => { game.calm = v; $('#cm').textContent = v ? 'びっくり：なし' : 'びっくり：あり'; }, begin = (v) => { calmSet(v); snd.start(); $('#title').hidden = $('#fin').hidden = true; document.body.classList.add('on'); home(); lock(); document.activeElement?.blur(); };
$('#go').onclick = () => begin(false); $('#go2').onclick = () => begin(true); $('#cm').onclick = () => calmSet(!game.calm); $('#again').onclick = () => { if (STAGE.n) build(0); begin(game.calm); };
for (const [i, id] of ['#s1', '#s2', '#s3', '#s4'].entries()) $(id).onclick = () => { $('#pause').hidden = true; snd.start(); snd.resume(); if (STAGE.n !== i) build(i); begin(game.calm); };
const again = (v) => { calmSet(v); $('#dead').hidden = true; document.body.classList.add('on'); home(); lock(); document.activeElement?.blur(); }; $('#re').onclick = () => again(false); $('#re2').onclick = () => again(true);
let from = 'play'; const pause = () => { if (mode !== 'play' && mode !== 'title' || frozen) return; from = mode; mode = 'pause'; free(); $('#title').hidden = true; $('#pause').hidden = false; document.exitPointerLock?.(); snd.suspend(); }; const resume = () => { mode = from; $('#pause').hidden = true; snd.resume(); if (from === 'title') $('#title').hidden = false; else lock(); document.activeElement?.blur(); }; $('#res').onclick = resume; $('#pb').onclick = () => (mode === 'pause' ? resume() : pause()); $('#sens').oninput = (e) => { sens = +e.target.value; }; $('#mute').onclick = (e) => { e.target.textContent = snd.toggle() ? '音を出す' : '音を消す'; };
addEventListener('keydown', (e) => { if (mode === 'play' && /^(Arrow|Space)/.test(e.code)) e.preventDefault(); if (e.code === 'KeyF' && !e.repeat) touchAt(0, 0, true); keys[e.code] = true; if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) $('#pb').onclick(); }); addEventListener('keyup', (e) => { keys[e.code] = false; }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; }); document.addEventListener('visibilitychange', () => document.hidden && mode === 'play' && pause());
document.addEventListener('pointerlockchange', () => { const l = document.pointerLockElement === view; if (locked && !l) pause(); locked = l; });
const look = (dx, dy, s) => { if (Math.hypot(dx, dy) > 260 || aimed) return; // 端末が時々出す異常な移動量
  P.yaw -= dx * s * sens; P.pitch = Math.max(-1.3, Math.min(1.3, P.pitch - dy * s * sens)); }; addEventListener('mousedown', (e) => { if (!locked || !['play', 'mouth'].includes(mode)) return; if (e.button === 0) press = { x: 0, y: 0 }; touchAt(0, 0, e.button === 2); }); addEventListener('mouseup', () => { press = null; }); addEventListener('mousemove', (e) => { if (locked && mode === 'play') look(e.movementX, e.movementY, .0019); });
const pt = new Map(); function free() { press = null; for (const k in keys) keys[k] = false; pt.clear(); joy.x = joy.y = 0; joy.run = false; $('#stick').style.display = 'none'; $('#stick i').style.transform = ''; }
// 指が全部離れたら、取りこぼした指の情報も消す（移動の指が視点操作に化けるのを防ぐ）
for (const n of ['touchend', 'touchcancel']) addEventListener(n, (e) => { if (!e.touches.length) free(); });
view.addEventListener('pointerdown', (e) => { if (mode === 'mouth' && e.pointerType === 'touch') { touchAt(0, 0); return; } if (mode !== 'play' || locked) return; if (!touch) lock(); const [ex, ey] = at(e), left = e.pointerType === 'touch' && ex < W * .45 && ![...pt.values()].some((p) => p.left); pt.set(e.pointerId, { x: ex, y: ey, ox: ex, oy: ey, at: performance.now(), left }); try { view.setPointerCapture(e.pointerId); } catch { /* 任意 */ } if (!left) press = { x: ex / W * 2 - 1, y: 1 - ey / H * 2 }; if (left) $('#stick').style.cssText = `display:block;left:${ex}px;top:${ey}px`; });
view.addEventListener('pointermove', (e) => { const p = pt.get(e.pointerId); if (!p || locked) return; const [ex, ey] = at(e); if (p.left) { const dx = ex - p.ox, dy = ey - p.oy, d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 44) / d, q = Math.min(1, 60 / d); joy.x = dx * k; joy.y = dy * k; joy.run = d > 68; $('#stick i').style.transform = `translate(${dx * q}px,${dy * q}px)`; } else { if (mode === 'play') look(ex - p.x, ey - p.y, .0048); p.x = ex; p.y = ey; if (press) press = { x: ex / W * 2 - 1, y: 1 - ey / H * 2 }; } });
const up = (e) => { const q = pt.get(e.pointerId), [ex, ey] = at(e); if (e.type === 'pointerup' && e.pointerType === 'touch' && q && performance.now() - q.at < 320 && Math.hypot(ex - q.ox, ey - q.oy) < 14) touchAt(ex / W * 2 - 1, 1 - ey / H * 2); if (pt.get(e.pointerId)?.left) { joy.x = joy.y = 0; joy.run = false; $('#stick').style.display = 'none'; $('#stick i').style.transform = ''; } else press = null; pt.delete(e.pointerId); }; view.addEventListener('pointerup', up); view.addEventListener('pointercancel', up); view.addEventListener('contextmenu', (e) => e.preventDefault());

// ステージを1つ作る。前のステージは片づける
function build(k) {
  if (scene) { Land.free(scene, land); for (const o of [...cam.children]) { o.traverse((q) => { q.geometry?.dispose(); q.material?.dispose(); }); cam.remove(o); } }
  game.fails = 0; snd.place(k); setStage(k); [FX, FZ] = FIELDS[STAGE.k].at; scene = new THREE.Scene(); scene.environment = envT ||= Land.env(r); scene.add(cam); land = new Land(scene, touch); heads = []; guard = field = mouth = blaze = trail = null; things = null; game.taken = null; post.u.sun.value = 0;
  if (k >= 2) { field = new (k === 2 ? Snow : Hill)(scene, cam, touch); start.copy(field.start); start.y = height(start.x, start.z) + 1.6; yaw0 = field.yaw0; if (field.big) land.bald(field.l, 2.2); } else if (k) { field = new Sun(scene, cam, touch, r); start.copy(field.start); start.y = height(start.x, start.z) + 1.6; yaw0 = Math.atan2(start.x - field.g0.x, start.z - field.g0.z); } else forest();
  things = new Things(scene, cam); things.sx = start.x; things.sz = start.z; things.reset(); if (!k) trail = new Trail(scene, cam, land, heads, things, mouth, touch); land.shade(cam);
  // 切り替わる瞬間に固まらないよう、描画プログラムを先に準備しておく
  const f = things.fire; f.visible = true; post.size(64, 64); land.snap = true; land.update(.016, 0, cam); r.setRenderTarget(post.a); r.compile(scene, cam); r.setRenderTarget(null);
  if (field?.ready) { field.ready(P); P.pos.y = start.y; cam.position.copy(P.pos); r.setRenderTarget(post.a); r.compile(scene, cam); r.setRenderTarget(null); r.shadowMap.needsUpdate = true; draw(); field.reset(); draw(); }
  else if (field) { for (const o of [field.held, field.ring, field.man.bloom, field.me, ...field.hands]) o.visible = true; P.pos.copy(field.start); field.on = true; field.t0 = -12; field.look(.016, 0, P, true); r.setRenderTarget(post.a); r.compile(scene, cam); r.setRenderTarget(null); draw(); field.reset(); field.look(.016, 0, P, true); draw(); }
  else { mouth.enter(cam); r.setRenderTarget(post.a); r.compile(scene, cam); mouth.update(0, true); mouth.view(cam, 0, true); draw(); mouth.leave(); }
  f.visible = false; W = H = 0; fit(); land.snap = true; land.tick = 0; save(k);
}
function forest() {
  setup(scene, touch ? 3 : 7, touch); blaze = new Blaze(scene);
  const q = rng(32); heads = HEADS.map((o, i) => new Sleeper(scene, i, o.x, o.z, Math.atan2(o.x - o.tx, o.z - o.tz) + (q() - .5) * 1.6, 3.95 + q() * .7)); guard = new Sleeper(scene, heads.length, FX, FZ, 0, 4); guard.guard = guard.away = true; heads.push(guard);
  { let b = 1e9; for (let i = 0; i < 6000; i++) { const a = q() * 6.28, d = 20 + q() * 20, x = FX + Math.sin(a) * d, z = FZ + Math.cos(a) * d, near = Math.min(...HEADS.map((h) => Math.hypot(h.x - x, h.z - z))); if (pathDist(x, z) > .9 || near < 4.5) continue; const c = Math.atan2(x - FX, z - FZ); for (let k = -6; k <= 6; k++) { const y = c + k * .12; let e = Math.abs(k) * .12 + Math.max(0, 9 - near) * .15 + Math.abs(d - 32) * .03; for (const s of [3, 6, 9, 12, 15]) e += pathDist(x - Math.sin(y) * s, z - Math.cos(y) * s) * .4; if (e < b) { b = e; start.set(x, height(x, z) + 1.6, z); yaw0 = y; } } } }
  mouth = new Mouth(scene); title = heads.findIndex((h, i) => !h.guard && [3, 5, 7].every((d) => clearAt(h.home.x + (h.home.x - HEADS[i].tx) / 3.4 * d, h.home.z + (h.home.z - HEADS[i].tz) / 3.4 * d, .8))); if (title < 0) title = 0;
}
const first = (() => { const u = new URLSearchParams(location.search).get('s'); const pick = (v) => Math.min(ORDER.length - 1, Math.max(0, v | 0)); if (u) return pick(u - 1); try { return pick(localStorage.getItem('wasuremono.stage')); } catch { return 0; } })();
loadAll((p) => { $('#go').textContent = `${Math.round(p * 100)}%`; }).then(() => new Promise((q) => setTimeout(q, 20))).then(() => {
  build(first);
  mode = 'title'; land.snap = true; window.dbg = { P, V, get scene() { return scene; }, get heads() { return heads; }, get guard() { return guard; }, get things() { return things; }, get mouth() { return mouth; }, get land() { return land; }, get sun() { return field; }, get blaze() { return blaze; }, get trail() { return trail; }, get press() { return press; }, set press(v) { press = v; }, build, game, step, draw, post, cam, home, keys, snd, FIELDS, STAGE, ORDER, height, r, start, touchAt, get yaw0() { return yaw0; }, get frozen() { return frozen; }, get used() { return used; }, tp(x, z, yaw = 0, pitch = 0) { P.pos.set(x, height(x, z) + 1.6, z); P.yaw = yaw; P.pitch = pitch; land.snap = true; land.tick = 0; }, get mode() { return mode; }, set mode(v) { mode = v; }, get black() { return black; }, set black(v) { black = v; }, set dread(v) { dread = v; }, info: () => r.info.render }; $('#go').disabled = $('#go2').disabled = false; $('#go').textContent = 'びっくりあり'; $('#go2').hidden = false; requestAnimationFrame(frame);
}).catch((e) => { console.error(e); $('#go').textContent = '読み込めませんでした。再読み込みしてください'; });
