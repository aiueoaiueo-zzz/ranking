// 環境音はその場で合成し、BGMは曲のファイルを流す。見つかった・つかまったなどを知らせる効果音は、入れない。
let c, out, fx, own, wet, nb; // own: 足音だけの通り道。ほかの音が消えても残る
const BGM = .5, FX = 2.4, LOOP = [76.8, 84, 80, 84]; // 曲の音量と、1周の秒数。FX は環境音の大きさ
const n = () => snd.clock ? snd.clock() : c.currentTime; // clock は動画の書き出し用
function noise(t, d, v, f, q, type = 'bandpass', dest = fx, f2 = f) { const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = nb; s.loop = true; b.type = type; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(f2, t + d); b.Q.value = q; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + d * .25); g.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(b).connect(g).connect(dest); s.start(t, Math.random()); s.stop(t + d + .05); s.onended = () => g.disconnect(); }
function osc(t, d, v, f, f2, type = 'sine', dest = fx, at = .2) { const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + d * at); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(dest); o.start(t); o.stop(t + d + .05); o.onended = () => g.disconnect(); }
function pan(p, v, to = fx) { const g = c.createGain(), s = c.createStereoPanner(); s.pan.value = Math.max(-1, Math.min(1, p)); g.gain.value = v; g.connect(s); s.connect(to); s.connect(wet); if (!snd.clock) setTimeout(() => s.disconnect(), 7000); return g; }
export const snd = {
  muted: false,
  start(off) { if (c) return c.resume(); const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; c = off || new AC(); if (!off) c.resume(); const cp = c.createDynamicsCompressor(); cp.connect(c.destination); out = c.createGain(); out.gain.value = this.muted ? 0 : .9; out.connect(cp); fx = c.createGain(); fx.gain.value = FX; fx.connect(out); own = c.createGain(); own.gain.value = FX; own.connect(out);
    nb = c.createBuffer(1, c.sampleRate * 3, c.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const ir = c.createBuffer(2, c.sampleRate * 4, c.sampleRate); for (let k = 0; k < 2; k++) { const b = ir.getChannelData(k); for (let i = 0; i < b.length; i++) b[i] = (Math.random() * 2 - 1) * (1 - i / b.length) ** 3; } wet = c.createConvolver(); wet.buffer = ir; const wg = c.createGain(); wg.gain.value = .45; wet.connect(wg).connect(fx);
    this.tune = LOOP.map(() => null);
    const bird = () => { if (c.state === 'running' && this.at === 0 && Math.random() < .5) { const t = n() + .1, g = pan(Math.random() * 2 - 1, .045), f = 1700 + Math.random() * 900; for (let i = 0; i < 2 + Math.random() * 3; i++) osc(t + i * .23, .16, .1, f, f * (.8 + Math.random() * .3), 'sine', g); } setTimeout(bird, 5000 + Math.random() * 9000); }; if (!off) bird(); return this.place(this.at); },
  // 曲と環境音の大きさ（ふだんの設計値を1とする）。s は変わりきるまでのおよその秒数。足音は変わらない
  lv: 1, mix(b, e, s = .12, k = s) { this.lv = b; if (!c) return; const g = this.tune?.[this.at]?.g, t = n(); if (g) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(b * BGM, t, s); } fx.gain.cancelScheduledValues(t); fx.gain.setTargetAtTime(e * FX, t, k); },
  // ステージのBGMに切り替える。曲は前後が重なるように書き出してあるので、継ぎ目なくくり返す（tools/build_bgm.py）
  at: 0, place(k) {
    this.at = k; if (!c) return; const t = n(); this.tune.forEach((q, i) => { if (q?.g && i !== k) q.g.gain.setTargetAtTime(0, t, .8); });
    const q = this.tune[k] ||= {}; if (q.g) { q.g.gain.setTargetAtTime(BGM * this.lv, t, 2); return; } return q.wait ||= fetch(new URL(`./assets/bgm${k + 1}.mp3`, import.meta.url)).then((r) => r.arrayBuffer()).then((b) => c.decodeAudioData(b)).then((b) => { const s = c.createBufferSource(); q.g = c.createGain(); q.g.gain.value = 0; s.buffer = b; s.loop = true; s.loopStart = .5; s.loopEnd = .5 + LOOP[k]; s.connect(q.g).connect(out); s.start(n(), .5); q.g.gain.setTargetAtTime(this.at === k ? BGM * this.lv : 0, n(), 2); }).catch(() => { q.wait = null; }); },
  // 高い音が下がっていく音は、鳥の声のように聞こえるので使わない。氷と足音は、短い雑音と低い響きだけで作る
  grit(g, t, d, v, f, k) { for (let i = 0; i < k; i++) { const u = Math.random() ** 1.6; noise(t + u * d, .008 + Math.random() * .022, v * (1 - u * .7) * (.4 + Math.random()), f * (.6 + Math.random() * 1.1), 1.2, 'bandpass', g); } },
  // 雪に杭を突き立てる、重い足音
  hop(p, v) { if (!c) return; const g = pan(p, v, own), t = n(); noise(t, .16, 1.1, 260, .7, 'lowpass', g, 90); osc(t, .15, .55, 74, 44, 'sine', g, .05); noise(t + .015, .17, .5, 1300, .7, 'bandpass', g, 700); this.grit(g, t + .02, .2, .6, 2200, 12); },
  // 氷に杭を突き立てる。木の硬い打撃と、足もとの氷が細かく砕ける音、分厚い氷の低い響き。q は真ん中ほど大きい
  peg(p, v, q) { if (!c) return; const g = pan(p, v, own), t = n(); noise(t, .03, 1.3, 850, 1.1, 'bandpass', g, 420); noise(t, .12, 1.2, 230, .8, 'lowpass', g, 80); osc(t, .3 + q * .35, .5 + q * .3, 66, 41, 'sine', g, .03); this.grit(g, t + .01, .16, .9, 2600, 16); if (q > .3) this.grit(g, t + .15, .5, .35 * q, 1500, 9); },
  // 麻袋が、雪の上を引きずられる音
  haul(v) { if (!c) return; const t = n(); noise(t + .04, .5, v * .8, 520, .6, 'lowpass', fx, 210); noise(t + .06, .42, v * .3, 1900, .7, 'bandpass', fx, 1100); this.grit(fx, t + .05, .4, v * .4, 2100, 14); },
  // 自分が氷をふむ音
  skid(r) { if (!c) return; const fx = own, t = n(), v = r ? .42 : .26; noise(t, .06, v, 380, .8, 'lowpass', fx, 160); this.grit(fx, t, .13, v * .9, 2400, r ? 12 : 8); noise(t + .03, .14, v * .22, 3000, .8, 'bandpass', fx, 2000); },
  // 氷のきしみ / big: 池の氷が割れて、破片が降る
  ice(v, big) { if (!c) return; const t = n(); if (!big) { noise(t, .7, .5 * v, 170, 3, 'bandpass', fx, 90); noise(t + .02, .035, 1.1 * v, 1100, .8, 'bandpass', fx, 500); this.grit(fx, t + .03, .45, .55 * v, 1700, 14); this.grit(wet, t + .05, .3, .5 * v, 900, 5); return; }
    noise(t, .05, 1.3 * v, 1500, .5, 'bandpass', fx, 500); noise(t, .5, 1.2 * v, 420, .6, 'lowpass', fx, 70); osc(t, 1.1, .75 * v, 58, 29, 'sine', fx, .03); for (const [d, a] of [[.09, .8], [.21, .9], [.38, .6], [.62, .45]]) { noise(t + d, .04, a * v, 1250, .7, 'bandpass', fx, 450); noise(t + d, .2, a * .7 * v, 300, .7, 'lowpass', fx, 90); } this.grit(fx, t + .04, 1.0, .8 * v, 1900, 70); this.grit(wet, t + .05, .8, .8 * v, 1100, 16); this.grit(fx, t + .7, 1.5, .5 * v, 3000, 46); noise(t + .4, 1.9, .34 * v, 480, .6, 'bandpass', fx, 230); },
  // 炎。吹き出す低いうなりと、はぜる音
  fire(p, v, d) { if (!c) return; const g = pan(p, v), t = n(); noise(t, d, .95, 260, .5, 'lowpass', g, 420); noise(t + .03, d * .95, .5, 700, .4, 'bandpass', g, 480); noise(t, .35, .8, 180, .6, 'lowpass', g, 500); for (let i = 0; i < d * 7; i++) noise(t + i / 7 + Math.random() * .1, .22, .3, 330 + Math.random() * 300, .8, 'bandpass', g); for (let i = 0; i < d * 20; i++) noise(t + Math.random() * d, .012 + Math.random() * .02, .55, 1500 + Math.random() * 2600, 1.4, 'bandpass', g); },
  // 焼けたカカシが倒れる
  fall(v) { if (!c) return; const t = n(); noise(t, .22, 1.1 * v, 240, .7, 'lowpass', fx, 70); osc(t, .28, .5 * v, 70, 38, 'sine', fx, .04); noise(t, .04, .8 * v, 700, 1, 'bandpass', fx, 350); this.grit(fx, t + .03, .5, .5 * v, 1500, 22); },
  // 首のない人の、重い足音。かかとが落ちる鈍い打撃、体重でしずむ土、少し遅れてつま先。スマホの小さなスピーカーでも重さが出るよう、100〜300Hz にも芯を置く
  tread(p, v) { if (!c) return; const g = pan(p, v, own), t = n(); osc(t, .34, 1.0, 82, 34, 'sine', g, .03); osc(t, .16, .7, 168, 88, 'sine', g, .04); noise(t, .05, 1.5, 300, .7, 'lowpass', g, 140); noise(t + .01, .30, 1.3, 190, .8, 'lowpass', g, 60); this.grit(g, t + .02, .2, .28, 620, 9); osc(t + .15, .18, .4, 74, 42, 'sine', g, .05); noise(t + .14, .17, .75, 240, .7, 'lowpass', g, 90); this.grit(g, t + .15, .16, .16, 900, 6); noise(t + .02, .5, .5, 120, .7, 'lowpass', wet, 60); },
  step(w, r, sn) { if (!c) return; const fx = own, t = n(), v = r ? .42 : .26; if (sn) { noise(t, .2, v * 1.1, 1100, .9, 'bandpass', fx, 700); noise(t + .06, .14, v * .7, 2600, 1.2, 'bandpass', fx); return; } noise(t, .16, v, 320, .8, 'bandpass', fx); noise(t + .02, .12, v * .5, 1900, .7, 'bandpass', fx); if (w) { noise(t + .03, .22, v * .9, 750, 1.6, 'bandpass', fx, 1700); } },
  // 寝息。ふくらんで、しぼむ
  snore(p, v) { if (!c) return; const g = pan(p, v), t = n(); noise(t, 2.2, .7, 230, .7, 'lowpass', g, 420); noise(t + 2.5, 2.9, .9, 300, .6, 'lowpass', g, 130); },
  creak(p, v) { if (!c) return; const g = pan(p, v), t = n(); osc(t, .9, .2, 210, 168, 'sawtooth', g, .4); osc(t + .1, .8, .12, 431, 390, 'triangle', g, .4); noise(t, .9, .25, 900, 8, 'bandpass', g, 700); },
  flick(ok) { if (!c) return; const t = n(); noise(t, .05, .5, 3800, 1.4); noise(t + .05, .03, .4, 5600, 2); if (ok) noise(t + .07, .5, .16, 620, .6, 'bandpass', fx, 340); },
  thud(p, v, metal) { if (!c) return; const g = pan(p, v), t = n();
    if (metal) { for (const [f, d, a] of [[172, 1.1, .55], [177, .95, .4], [284, .8, .34], [431, .55, .2], [663, .3, .1]]) osc(t, d, a * .6, f, f * .985, 'sine', g, .008); noise(t, .06, .9, 520, .8, 'bandpass', g, 200); noise(t, .22, .7, 190, .8, 'lowpass', g, 80); return; } // 空き缶: 胴が鳴る、低くてうつろな響き
    noise(t, .13, .8, 240, 1, 'bandpass', g, 110); },
  // 大きな葉をのぼる。ガサガサとこすれ、体の重みでしなる
  rustle(v) { if (!c) return; const g = pan(0, v), t = n(); noise(t, .26, .5, 1500, .6, 'bandpass', g, 3600); noise(t + .24, .2, .34, 3000, .7, 'bandpass', g, 1700); noise(t + .42, .32, .55, 3400, .6, 'bandpass', g, 1300); noise(t + .1, .5, .5, 260, .7, 'lowpass', g, 130); for (let i = 0; i < 44; i++) { const u = Math.random(), k = .35 + .65 * Math.abs(Math.sin(u * 9.4)); noise(t + u * .78, .012 + Math.random() * .045, (.25 + Math.random() * .6) * k, 1700 + Math.random() * 4300, .9, 'bandpass', g); } },
  // 首をねじ切る。d 秒かけて筋がのび、ぶちぶちと切れていく
  tear(v, d) { if (!c) return; const g = pan(0, v), t = n(); noise(t, d, .5, 170, .8, 'lowpass', g, 420); noise(t + d * .2, d * .8, 1.1, 420, 2.2, 'bandpass', g, 1100); for (let i = 0; i < 46; i++) { const u = Math.random() ** .55; noise(t + u * d, .01 + Math.random() * .03, (.6 + 1.9 * u) * (.4 + Math.random() * .6), 420 + Math.random() * 1500, 1.1, 'bandpass', g); } for (const u of [.34, .55, .7, .82, .91]) { noise(t + u * d, .05, 1.9 * u, 620, .9, 'bandpass', g, 240); osc(t + u * d, .09, .4 * u, 260, 110, 'sine', g, .04); } },
  // 首が、ぶつりと切れて離れる
  rip(v) { if (!c) return; const g = pan(0, v), t = n(); noise(t, .08, 2.6, 1100, .7, 'bandpass', g, 260); osc(t, .26, .45, 128, 48, 'sine', g, .03); osc(t, .15, .5, 270, 105, 'sine', g, .03); noise(t + .02, .3, 1.4, 700, .7, 'bandpass', g, 220); this.grit(g, t + .03, .4, 1.8, 900, 20); },
  // 頭が手をふりほどいて飛び出し、w 秒後にかぶさる
  engulf(v, w) { if (!c) return; const g = pan(0, v), t = n(), h = t + w; noise(t, .16, 1.5, 420, .7, 'bandpass', g, 900); this.grit(g, t, .25, 1.3, 900, 14); noise(h - .3, .34, 1.8, 260, .7, 'bandpass', g, 1100); osc(h, .5, .55, 92, 38, 'sine', g, .02); osc(h, .28, .5, 225, 88, 'sine', g, .02); noise(h, .1, 2.4, 760, .7, 'bandpass', g, 220); noise(h, .55, 1.6, 520, .8, 'bandpass', g, 180); this.grit(g, h + .03, .7, 1.7, 620, 26); noise(h + .22, .6, .8, 330, .9, 'lowpass', g, 150); },
  take() { if (!c) return; const t = n(); noise(t, .1, .22, 1400, .8); noise(t + .07, .07, .12, 2600, 1); },
  toggle() { this.muted = !this.muted; if (out) out.gain.value = this.muted ? 0 : .9; return this.muted; }, suspend() { c?.suspend(); }, resume() { c?.resume(); },
};
