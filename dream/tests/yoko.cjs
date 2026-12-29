// 横画面の確認。実機と同じ流れ（タイトル→はじめる→歩く→見回す→設定→もどる）を、いろいろな画面の大きさで、本物のタッチとマウスで行う
// 使い方: node yoko.cjs [名前] [画像の保存先]
const { chromium } = require('playwright'), URL_ = 'http://localhost:8123/dream/';
const S = { 'iPhone横': [844, 390, 1], 'iPhone小さい横': [667, 375, 1], 'iPhone縦で開く': [390, 844, 1], 'SteamDeck': [1280, 800, 0], 'PC': [1920, 1080, 0], 'ウルトラワイド': [2560, 1080, 0], '縦長の窓': [700, 900, 0] };
(async () => {
  let bad = 0; const ok = (n, v, x = '') => { console.log(`${v ? '○' : '×'} ${n} ${x}`); if (!v) bad++; }, [, , only, dir] = process.argv;
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const [k, [w, h, t]] of Object.entries(S)) {
    if (only && only !== k) continue; const turn = t && h > w, c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: !!t, isMobile: !!t }), p = await c.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.addInitScript(() => { let v; Object.defineProperty(window, 'dbg', { get: () => v, set: (x) => { v = x; const R = x.post.render.bind(x.post), z = x.post.size.bind(x.post); x.post.size = (a, q) => { x.wh = [a, q]; x.post.scale = .12; z(a, q); if (a > 1300) x.r.setSize(a / 4, q / 4, false); }; } }); });
    await p.goto(URL_ + '?s=4'); await p.waitForFunction(() => window.dbg && !document.querySelector('#go').disabled, null, { timeout: 60000 }); await p.waitForTimeout(800);
    const shot = async (n) => { if (dir) await p.screenshot({ path: `${dir}/yoko_${k}_${n}.png` }); }, inn = (q) => p.evaluate((q) => { const W = innerWidth, H = innerHeight, B = document.body.getBoundingClientRect(), r = [...document.querySelectorAll(q)].filter((e) => e.offsetParent !== null || getComputedStyle(e).position === 'fixed').map((e) => e.getBoundingClientRect()); const o = r.some((a, i) => r.some((c, j) => i < j && Math.min(a.right, c.right) - Math.max(a.left, c.left) > 2 && Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top) > 2)); return { n: r.length, in: r.every((a) => a.left >= B.left - 1 && a.top >= B.top - 1 && a.right <= B.right + 1 && a.bottom <= B.bottom + 1 && a.left >= -1 && a.right <= W + 1 && a.top >= -1 && a.bottom <= H + 1), o }; }, q);
    const a = await p.evaluate(() => ({ as: dbg.cam.aspect, wh: dbg.wh, turn: document.body.classList.contains('turn') })); ok(`［${k} ${w}×${h}］いつも横長`, a.as >= 1.3 && a.turn === !!turn, `${a.wh} 比${a.as.toFixed(2)}${a.turn ? ' 90度回して表示' : ''}`);
    let r = await inn('#title h1,#title button,#pb'); ok('　タイトルの文字とボタンが画面に収まり、重ならない', r.in && !r.o, `${r.n}個`); await shot('title');
    const tap = (q) => (t ? p.tap(q) : p.click(q)); await tap('#go'); await p.waitForFunction(() => dbg.mode === 'play'); await p.waitForTimeout(1200); await shot('play');
    const g = (f) => p.evaluate(f), st = () => g(() => ({ x: dbg.P.pos.x, z: dbg.P.pos.z, yaw: dbg.P.yaw, pitch: dbg.P.pitch }));
    if (t) { // 画面の座標（横持ちの見た目）を、実際の指の座標に直す
      const L = turn ? h : w, M = turn ? w : h, s = (x, y) => (turn ? { x: w - y, y: x } : { x, y }), cdp = await c.newCDPSession(p), go = async (x0, y0, x1, y1, ms) => { const P = (x, y) => [{ ...s(x, y), id: 1 }]; await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: P(x0, y0) }); for (let i = 1; i <= 5; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: P(x0 + (x1 - x0) * i / 5, y0 + (y1 - y0) * i / 5) }); await p.waitForTimeout(ms); await shot('drag' + (x0 < L / 2 ? 'L' : 'R')); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
      let u = await st(); await go(L * .2, M * .7, L * .2, M * .7 - 50, 2500); let v = await st(), f = -(v.x - u.x) * Math.sin(u.yaw) - (v.z - u.z) * Math.cos(u.yaw), q = Math.hypot(v.x - u.x, v.z - u.z); ok('　左の指を上へ: 前に歩く', q > .3 && f > q * .9, `${f.toFixed(1)}m`);
      u = await st(); await go(L * .7, M * .5, L * .7 + 80, M * .5, 200); v = await st(); ok('　右の指を右へ: 右を向く', v.yaw < u.yaw - .15 && Math.abs(v.pitch - u.pitch) < .1, `${((u.yaw - v.yaw) * 57.3).toFixed(0)}度`);
      u = await st(); await go(L * .7, M * .6, L * .7, M * .6 - 60, 200); v = await st(); ok('　右の指を上へ: 上を向く', v.pitch > u.pitch + .1, `${((v.pitch - u.pitch) * 57.3).toFixed(0)}度`);
    } else { let u = await st(); await p.keyboard.down('KeyW'); await p.waitForFunction((u) => Math.hypot(dbg.P.pos.x - u.x, dbg.P.pos.z - u.z) > 1.2, u, { timeout: 30000 }).catch(() => {}); await p.keyboard.up('KeyW'); let v = await st(), q = Math.hypot(v.x - u.x, v.z - u.z); ok('　Wキー: 前に歩く', q > 1, `${q.toFixed(1)}m`); }
    if (t) await tap('#pb'); else await p.keyboard.press('KeyP'); await p.waitForFunction(() => dbg.mode === 'pause'); r = await inn('#pause button,#pause input,#pb'); ok('　設定画面が収まり、重ならない', r.in && !r.o && r.n >= 9, `${r.n}個`); await shot('pause'); await tap('#res'); ok('　もどれる', await g(() => dbg.mode === 'play'));
    await g(() => { document.querySelector('#dead').hidden = false; }); r = await inn('#dead button'); ok('　「もう一度」の画面が収まる', r.in && !r.o && r.n === 2);
    if (t) { await p.setViewportSize({ width: h, height: w }); await p.waitForTimeout(900); const z = await g(() => [dbg.cam.aspect, document.body.classList.contains('turn')]); ok('　途中で本体の向きが変わっても、横長のまま', z[0] > 1.3 && z[1] === !turn); }
    ok('　エラーなし', !errs.length, errs[0]); await c.close();
  }
  await b.close(); console.log(bad ? `失敗 ${bad}` : '全部OK'); process.exit(bad ? 1 : 0);
})();
