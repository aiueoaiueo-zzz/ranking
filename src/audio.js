// 音はすべてWebAudioで合成。恐怖の「間」は、環境音を引き算して作る。
let ctx, out, music, wet, noiseBuf, fearGain, tapeLfo;
const now = () => ctx.currentTime;
export const audio = {
  on: false, muted: false,
  start() {
    if (ctx) { ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC(); this.on = true; ctx.resume();
    const comp = ctx.createDynamicsCompressor(); comp.connect(ctx.destination);
    out = ctx.createGain(); out.gain.value = this.muted ? 0 : .85; out.connect(comp);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const ir = ctx.createBuffer(2, ctx.sampleRate * 3.2, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const b = ir.getChannelData(c); for (let i = 0; i < b.length; i++) b[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / b.length, 2.6); }
    wet = ctx.createConvolver(); wet.buffer = ir; const wg = ctx.createGain(); wg.gain.value = .5; wet.connect(wg).connect(out);
    music = ctx.createGain(); music.gain.value = 0; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1500;
    music.connect(lp); lp.connect(out); lp.connect(wet);
    tapeLfo = ctx.createOscillator(); tapeLfo.frequency.value = .43; tapeLfo.start(); // テープの揺れ
    const wind = ctx.createBufferSource(); wind.buffer = noiseBuf; wind.loop = true; const wf = ctx.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 420; wf.Q.value = .5; const wv = ctx.createGain(); wv.gain.value = .06; wind.connect(wf).connect(wv).connect(music); wind.start();
    // 追跡中の低い脈動
    fearGain = ctx.createGain(); fearGain.gain.value = 0; fearGain.connect(out);
    for (const f of [41, 43.6, 61.7]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; const q = ctx.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = 260; o.connect(q).connect(fearGain); o.start(); }
    let bar = 0; const chords = [[53, 60, 64, 69], [50, 57, 60, 65], [55, 59, 62, 69], [48, 55, 59, 64]];
    const step = () => {
      if (ctx.state === 'running' && !document.hidden) {
        const c = chords[bar++ % 4], t = now() + .05;
        c.forEach((n) => this.tone(n, t, 6.5, .045, 'triangle', music, 1.6));
        for (let i = 0; i < 4; i++) if (Math.random() < .6) this.tone(c[Math.random() * 4 | 0] + 24, t + i * 1.1 + Math.random() * .1, 1.6, .035, 'sine', music, .005);
      }
    };
    step(); setInterval(step, 4600);
  },
  tone(note, t, dur, vol, type, dest, attack = .01, slide = 0) {
    const o = ctx.createOscillator(), g = ctx.createGain(), l = ctx.createGain(); o.type = type; const f = 440 * 2 ** ((note - 69) / 12);
    o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(f * slide, t + dur);
    l.gain.value = f * .006; tapeLfo.connect(l).connect(o.frequency);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g).connect(dest); o.start(t); o.stop(t + dur + .05); o.onended = () => { l.disconnect(); g.disconnect(); };
  },
  noise(t, dur, vol, freq, type = 'bandpass', q = 1, dest = out) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noiseBuf; f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(f).connect(g).connect(dest); s.start(t, Math.random()); s.stop(t + dur); s.onended = () => g.disconnect();
  },
  at(pan, vol) { const p = ctx.createStereoPanner(), g = ctx.createGain(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.gain.value = vol; g.connect(p); p.connect(out); p.connect(wet); setTimeout(() => p.disconnect(), 5000); return g; },
  // tension 0..1 : 高いほど環境音が消える / chase 0..1
  mood(tension, chase, playing) { if (!ctx) return; const t = now(); music.gain.setTargetAtTime(playing ? Math.max(0, 1 - tension * 1.25) * (1 - chase) : .8, t, .35); fearGain.gain.setTargetAtTime(chase * .16, t, .08); },
  step(kind, loud) { if (!ctx) return; const t = now(); if (kind === 'water') { this.noise(t, .28, .3 * loud, 900 + Math.random() * 500, 'bandpass', .8); this.noise(t + .06, .2, .12 * loud, 2600, 'bandpass', 2); } else if (kind === 'grass') this.noise(t, .12, .16 * loud, 2100 + Math.random() * 700, 'bandpass', .7); else if (kind === 'carpet') this.noise(t, .1, .3 * loud, 240, 'lowpass'); else { this.noise(t, .07, .26 * loud, 1300, 'bandpass', 1.6); this.noise(t, .3, .07 * loud, 1500, 'bandpass', 2, wet); } },
  heart(v) { if (!ctx) return; const t = now(); this.tone(31, t, .16, .55 * v, 'sine', out, .008, .6); this.tone(28, t + .19, .18, .4 * v, 'sine', out, .008, .6); },
  hum(pan, vol, tense) { if (!ctx) return; const g = this.at(pan, vol), t = now(), m = tense ? [76, 75, 70] : [72, 76, 74]; m.forEach((n, i) => this.tone(n, t + i * .5, .62, .11, 'triangle', g, .12)); },
  chime(pan, vol) { if (!ctx) return; const g = this.at(pan, vol), t = now();[84, 88, 91, 96].forEach((n, i) => this.tone(n, t + i * .17, 1.1, .09, 'sine', g)); },
  // 見つかった瞬間：無音 → 0.3秒後に衝撃
  found(pan) { if (!ctx) return; const t = now(); music.gain.cancelScheduledValues(t); music.gain.setValueAtTime(0, t); const g = this.at(pan * .6, 1), h = t + .3; for (const n of [81, 82, 87, 88, 75.5]) this.tone(n, h, 1.5, .13, 'sawtooth', g, .005, .93); this.tone(33, h, 1.4, .8, 'sine', out, .005, .5); this.noise(h, .5, .5, 1800, 'bandpass', .5); },
  caught() { if (!ctx) return; const t = now(); for (const n of [60, 61, 66, 67, 73, 78.5]) this.tone(n, t, 1.5, .16, 'sawtooth', out, .005, 1.5); this.noise(t, 1.3, .8, 1200, 'bandpass', .4); this.tone(28, t, 1.2, .9, 'sine', out, .005, .5); },
  pick() { if (!ctx) return; const t = now();[72, 76, 79, 84, 88].forEach((n, i) => { this.tone(n, t + i * .13, 2.4, .11, 'sine', out); this.tone(n, t + i * .13, 2.4, .07, 'sine', wet); }); },
  turn() { if (!ctx) return; const t = now(); this.tone(45, t, 5, .4, 'sawtooth', wet, 1.5, .5); this.noise(t, 2.5, .3, 300, 'lowpass', 1, wet); },
  toggle() { this.muted = !this.muted; if (out) out.gain.value = this.muted ? 0 : .85; return this.muted; },
  suspend() { ctx?.suspend(); }, resume() { ctx?.resume(); },
};
