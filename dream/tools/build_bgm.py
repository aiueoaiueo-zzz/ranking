"""BGM。すべて合成した自作曲（既存の録音や旋律は使っていない）。古いテープのこもりとゆれを通し、assets/bgm1〜4.mp3 に書き出す。
余韻は曲の頭へ回り込ませてあるので、継ぎ目なくくり返せる。前後に PAD 秒の重なりを足してあり、どこで折り返しても音がつながる。
usage: build_bgm.py [番号...] （ffmpeg が必要。番号を付けると、その曲だけ）"""
import os, subprocess, sys, numpy as np
R, PAD = 44100, .5; out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets'); hz = lambda m: 440 * 2 ** ((m - 69) / 12)
class Track:
    def __init__(s, sec, seed): s.L = int(sec * R); s.dry = np.zeros((2, s.L)); s.wet = np.zeros((2, s.L)); s.r = np.random.default_rng(seed)
    def add(s, t, x, pan=0, send=.5):
        i = (int(t * R) + np.arange(len(x))) % s.L
        for k, g in enumerate((np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4))): np.add.at(s.dry[k], i, x * g * (1 - send * .5)); np.add.at(s.wet[k], i, x * g * send)
    def master(s, tail, lp, hp, wow, hiss, level):
        n = int(R * tail * 1.3); f = np.fft.rfftfreq(s.L, 1 / R); y = np.zeros_like(s.dry)
        for k in range(2):
            ir = s.r.normal(size=n) * np.exp(-6.9 * np.arange(n) / (R * tail)) * np.minimum(1, np.arange(n) / (R * .02)); ir /= np.sqrt((ir ** 2).sum()); w = np.fft.rfft(s.wet[k]) * np.fft.rfft(ir, s.L) / (1 + (f / 2600) ** 2)
            y[k] = np.fft.irfft((np.fft.rfft(s.dry[k]) + w * .8) / np.sqrt(1 + (f / lp) ** 4) * (f / hp) ** 2 / (1 + (f / hp) ** 2), s.L)
        t = np.arange(s.L) / s.L * 2 * np.pi; T = s.L / R; d = wow * (np.sin(t * round(T * .55)) + .45 * np.sin(t * round(T * 1.3) + 1) + .12 * np.sin(t * round(T * 6.1) + 2)); i = np.arange(s.L) + d * R; i0 = np.floor(i).astype(int); u = i - i0  # テープのゆれ
        y = np.array([c[i0 % s.L] * (1 - u) + c[(i0 + 1) % s.L] * u for c in y]); h = s.r.normal(size=(2, s.L)); h = np.fft.irfft(np.fft.rfft(h) * np.exp(-((np.log(np.maximum(f, 1)) - np.log(1500)) / 1.1) ** 2), s.L)
        y /= np.sqrt((y ** 2).mean()); y += h / h.std() * hiss
        for _ in range(int(T * 1.6)): a = s.r.integers(s.L); n = 60; y[:, (a + np.arange(n)) % s.L] += s.r.normal() * hiss * 7 * np.exp(-np.arange(n) / 9) * s.r.choice([-1, 1], n)
        return np.tanh(y * level * 1.15) / 1.15
def piano(m, d, v, r):  # フェルトをかませた、少し調子のずれたピアノ
    n = int(d * R); t = np.arange(n) / R; f = hz(m); x = np.zeros(n)
    for det in (-.0011, .0007, .0016):
        for k in range(1, 9): fk = f * k * np.sqrt(1 + 4e-4 * k * k) * (1 + det); x += np.sin(2 * np.pi * fk * t + r.random() * 6.3) * np.exp(-t * (.55 + .32 * k + f / 900)) / k ** (1.9 - .5 * v) if fk < 9000 else 0
    th = np.convolve(r.normal(size=n), np.ones(60) / 60, 'same') * np.exp(-t * 45) * 1.2; return (x / 3 + th * .25) * v * np.minimum(1, t / .006) * np.minimum(1, (d - t) / .4)
def bell(m, d, v, r):  # チェレスタ
    t = np.arange(int(d * R)) / R; f = hz(m); return v * np.minimum(1, t / .003) * np.minimum(1, (d - t) / .3) * (np.sin(2 * np.pi * f * t) * np.exp(-t * 1.5) + .32 * np.sin(2 * np.pi * f * 4.01 * t) * np.exp(-t * 5) + .12 * np.sin(2 * np.pi * f * 2.003 * t) * np.exp(-t * 2.4) + .05 * np.sin(2 * np.pi * f * 9.8 * t) * np.exp(-t * 14))
def bow(m, d, v, r, bright=5, vib=.004, at=2.5):  # 弦や、遠くの歌声のような持続音
    n = int(d * R); t = np.arange(n) / R; x = np.zeros(n)
    for _ in range(3):
        a, b = r.random(2) * 6.3; ph = 2 * np.pi * hz(m) * np.cumsum(1 + (r.random() - .5) * .006 + vib * np.sin(2 * np.pi * (4.6 + r.random()) * t + a) * np.minimum(1, t / 3) + .0025 * np.sin(2 * np.pi * .13 * t + b)) / R
        for k in range(1, bright + 1): x += np.sin(ph * k + r.random() * 6) / k ** 1.5
    return x / 3 * v * np.minimum(1, t / at) ** 1.5 * np.minimum(1, (d - t) / at) ** 1.5 * (1 + .18 * np.sin(2 * np.pi * .21 * t + r.random() * 6))
def forest():  # 1 森: 霧の中を、ゆっくり昇っては消える分散和音。昇りきった所に細い持続音が残る
    s = Track(76.8, 5); r = s.r
    ch = [([45, 52, 57, 60, 63, 68, 72, 75, 80], 87), ([43, 50, 55, 58, 61, 66, 70, 73, 78], 85), ([41, 48, 53, 56, 60, 64, 68, 72, 76], 84), ([44, 51, 56, 59, 62, 66, 71, 74, 78], 83)]
    for b in range(8):
        ns, top = ch[b % 4]; t = b * 9.6 + .4; drop = b % 3 == 2
        for i, m in enumerate(ns): s.add(t, bell(m + 12, 5, .30 * (.65 + .05 * i) * (.9 + .2 * r.random()), r), -.55 + i * .13, .65); s.add(t, piano(m, 6, .20, r), .3 - i * .06, .4) if i < 4 else None; t += .62 - .045 * i + r.random() * .03
        if not drop: s.add(t + .2, bow(top, 6.4, .075, r, 2, .007, 1.8), .25 * (-1) ** b, .9)
        s.add(b * 9.6, bow(ns[0] - 12, 11.5, .16, r, 6, .001, 3.5), 0, .5); s.add(b * 9.6 + 4, bow(ns[4] - 0, 8, .035, r, 4, .005, 3), -.4, .9)
    return s.master(4.2, 3600, 45, .0016, .035, .10)
def field():  # 2 ひまわり畑: こもったピアノの子守唄。ひと節弾いては、息をするように黙る
    s = Track(84, 8); r = s.r; q = .74; G = 10.5
    ph = [([(0, 74), (1, 77), (2, 75), (3.5, 70), (4.5, 72)], [(0, 43), (0, 50), (2, 58), (3.5, 55)]), ([(0, 72), (1, 75), (2, 74), (3.5, 67), (5, 68)], [(0, 41), (0, 48), (2, 56), (3.5, 51)]),
          ([(0, 70), (.5, 72), (1.5, 74), (3, 79), (4.5, 77)], [(0, 39), (0, 46), (1.5, 55), (3, 58)]), ([(0, 75), (1.5, 74), (3, 66)], [(0, 38), (0, 45), (1.5, 54), (3, 60)]),
          ([(0, 74), (1, 77), (2, 82), (3.5, 81), (5, 77)], [(0, 43), (0, 50), (2, 58), (3.5, 53)]), ([(0, 75), (1, 72), (2, 68), (3.5, 71)], [(0, 41), (0, 48), (2, 56), (3.5, 59)]),
          ([(0, 67), (1, 70), (2, 74), (3.5, 73)], [(0, 39), (0, 46), (2, 55), (3.5, 58)]), ([(0, 74), (2.5, 72.35)], [(0, 43), (0, 50), (1, 55), (2.5, 57)])]
    for b, (mel, bas) in enumerate(ph):
        for u, m in mel: s.add(b * G + u * q + r.random() * .035, piano(m, 6.5, .34 * (.85 + .3 * r.random()), r), .12, .45)
        for u, m in bas: s.add(b * G + u * q + r.random() * .03, piano(m, 7, .27, r), -.2, .4)
        s.add(b * G + 3.5, bow(bas[1][1] + 12, 8.5, .022, r, 3, .004, 3.2), .4, .95)
    return s.master(2.6, 1500, 60, .0030, .055, .105)
def snow():  # 3 雪原: 低い弦の、とけない和音。遠くでオルゴールが、とぎれとぎれに鳴る
    s = Track(80, 13); r = s.r
    for b, c in enumerate([(33, 45, 51, 54, 60), (33, 45, 50, 56, 59), (31, 43, 50, 53, 61), (32, 44, 50, 55, 59), (33, 45, 51, 54, 62)]):
        for i, m in enumerate(c): s.add(b * 16 + i * .7, bow(m, 19.5, (.20, .13, .085, .07, .05)[i], r, 7 - i, .003, 4.5), (-.5, .4, -.2, .55, 0)[i], .6)
    box = [(5, [81, 80, 84]), (13.4, [75, 81]), (24, [80, 78, 74, 75]), (37.5, [84, 83]), (45, [81, 80, 77, 73]), (57, [75, 74]), (66, [81, 84, 80, 75]), (75.5, [74])]
    for t, ns in box:
        for m in ns: s.add(t, bell(m, 4.5, .17 * (.8 + .4 * r.random()), r), .45 * r.random() - .1, .85); t += .78 + .5 * r.random() ** 2
    for t in np.arange(0, 80, 8): s.add(t + .1, piano(21 + (0, 0, -2, -1, 0)[int(t // 16)], 7.5, .30, r), 0, .5)
    return s.master(5.0, 1900, 38, .0024, .045, .11)
def hill():  # 4 丘: 眠っている人の息のように、ふくらんではしぼむ低い和音。子守唄の切れはしが、音をひとつずつ忘れていく
    s = Track(84, 21); r = s.r; B = 10.5
    ch = [(34, 46, 53, 58, 61), (34, 46, 53, 57, 61), (32, 44, 51, 56, 59), (33, 45, 52, 56, 60)]
    tune = [(0, 73), (1.1, 70), (2.2, 73), (3.3, 77), (4.9, 75), (6.0, 70)]
    for b in range(8):
        c = ch[b % 4]
        for i, m in enumerate(c): s.add(b * B + i * .15, bow(m, 9.6, (.24, .15, .09, .07, .045)[i], r, 6 - i, .002, 3.6), (0, -.4, .4, -.2, .3)[i], .55)  # 吸って、吐く
        for k, (u, m) in enumerate(tune):
            if k < 6 - b % 4 * 1.5: s.add(b * B + 1.4 + u * .95 + r.random() * .05, piano(m - (1 if b % 4 == 3 else 0), 6, .20 * (.8 + .3 * r.random()), r), .2, .7)
        s.add(b * B + .1, piano(c[0] - 12 if c[0] > 33 else c[0], 8, .26, r), 0, .4)
    return s.master(4.6, 1700, 40, .0034, .05, .105)
for i, f in enumerate((forest, field, snow, hill), 1):
    if sys.argv[1:] and str(i) not in sys.argv[1:]: continue
    y = f(); p = int(PAD * R); z = np.concatenate([y[:, -p:], y, y[:, :p]], 1); L = y.shape[1]; print(f.__name__, f'{L / R:.2f}s 最大{abs(y).max():.2f} rms{np.sqrt((y ** 2).mean()):.3f} 継ぎ目の段差{abs(y[:, 0] - y[:, -1]).max():.4f} ふだんの段差{abs(np.diff(y)).max():.4f}')
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(R), '-ac', '2', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '80k', f'{out}/bgm{i}.mp3'], input=z.T.astype('<f4').tobytes(), check=True)
