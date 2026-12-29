"""丘の寝顔。ICT-FaceKit（MIT）の頭部と個人差の成分から、ヨーロッパ系の若い女性の顔を彫りの深い真顔で作り、assets/hill.json に書き出す。
化粧、眉、まつげ、髪はつけない。骨格と素の肌だけ。
big: 丘そのもの / tiny: まわりの小さな顔。J: 口を開く、E: 目を開く
usage: build_hill.py <ict-facekit/FaceXModel>"""
import build_snow as B
from build_snow import *
who = {0: 2.3, 1: -1.4, 2: -.8, 6: .6, 5: .8}; ID = np.zeros_like(V)
for i, w in who.items(): ID += w * (load(f'identity{i:03d}')[:len(V)] - V)
def onna(P):
    P = P.copy()
    for s in (-1, 1): c = np.array([s * 3.15, 3.5, 9.]); w = G(P, c, (2.2, 1.7, 2.4))[:, None]; P = P + (P - c) * w * np.array([-.14, -.16, -.04])  # 目は小さく
    lo = ss((-1.5 - P[:, 1]) / 6) * ss((P[:, 1] + 11) / 3); P[:, 0] *= 1 - .05 * lo                                                               # あごは、ほとんど細くしない
    # 彫りは、ほどほどに。肉はそのまま、骨の高低差を少しだけつける
    P = push(P, (0, 3.6, 11.2), (.75, 2.0, 1.8), (0, 0, .50), 0); P = push(P, (0, 1.2, 12.6), (.7, 1.5, 1.6), (0, .1, .40), 0)                     # 鼻すじ
    w = G(P, (0, -.2, 12.4), (2.3, 1.5, 2.6)); P[:, 0] *= 1 - .14 * w                                                                            # 小鼻
    P = push(P, (2.7, 5.7, 10.4), (2.7, 1.1, 2.2), (0, -.12, .30)); P = push(P, (0, 5.5, 11.4), (1.1, .9, 2.), (0, 0, .10), 0)                      # 眉の骨
    P = push(P, (2.9, 3.7, 9.6), (2.5, 1.7, 3.0), (0, 0, -.38)); P = push(P, (1.45, 3.7, 9.8), (.75, 1.1, 1.8), (0, 0, -.30))                       # 目もと、目がしら
    P = push(P, (4.7, .9, 8.2), (1.7, 1.1, 2.), (.10, .05, .30)); P = push(P, (4.4, -2.6, 8.), (1.9, 1.8, 2.6), (.14, 0, .25))                      # 頬骨と、肉のある頬
    P = push(P, (0, -7.6, 10.), (1.7, 1.2, 2.), (0, 0, .40), 0); P = push(P, (0, -5.7, 11.), (1.7, .55, 1.4), (0, 0, -.25), 0)                      # あご先と、下くちびるの下のくぼみ
    P = push(P, (0, -1.95, 11.9), (.35, .7, 1.3), (0, 0, -.18), 0); P = push(P, (6.0, -5.6, 3.6), (1.8, 1.8, 2.6), (.20, 0, .05))                   # 人中、えら
    # 真顔: 口のはしを下げ、まっすぐに
    P = push(P, (2.35, -3.6, 10.4), (.95, .9, 1.4), (.18, -.50, -.10)); return P
# まぶたを閉じ合わせる: 正面と斜めから見て、頭の中が見えてしまうすき間を測り、上下のまぶたを寄せる
def seal(P, side, n=8):
    F = F0[(F0 < 11248).all(1)]; e = P[slice(21451, 23021) if side else slice(23021, 24591)]; c = (e.min(0) + e.max(0)) / 2; r = (e.max(0) - e.min(0)).mean() / 2; D = np.zeros_like(P); xs = np.linspace(-1.5, 1.5, 31); ys = np.arange(-1.2, .8, .025)
    for k in range(n):
        Q = P + D; m = trimesh.Trimesh(Q, F, process=False); X, Y = np.meshgrid(xs, ys, indexing='ij'); worst = 0; lo, hi = np.full(31, np.nan), np.full(31, np.nan)
        for t in (-.35, 0, .35):  # 見上げる・正面・見下ろす
            d = np.array([0, t, -1.]); d /= np.linalg.norm(d); o = np.c_[X.ravel() + c[0], Y.ravel() + c[1], np.full(X.size, c[2] + r)] - d * 9; loc, ri, ti = m.ray.intersects_location(o, np.repeat(d[None], len(o), 0), multiple_hits=False)
            bad = np.ones(len(o), bool); bad[ri] = (m.face_normals[ti] @ d > 0) | (((loc - c) ** 2).sum(1) < (r - .25) ** 2) | (loc[:, 2] < c[2]); bad = bad.reshape(X.shape)
            for i in np.where(bad.any(1))[0]: y = ys[bad[i]]; lo[i], hi[i] = np.nanmin([lo[i], y[0]]), np.nanmax([hi[i], y[-1]])
        g = np.where(np.isnan(lo), 0, hi - lo + .03); print('seal', side, k, round(float(g.max()), 3))
        if g.max() < .04: break
        ok = ~np.isnan(lo); mid = np.interp(xs, xs[ok], ((lo + hi) / 2)[ok]); g = np.convolve(np.pad(g, 2, 'edge'), [.15, .2, .3, .2, .15], 'valid'); q = Q - c; f = np.interp(q[:, 0], xs, g, 0, 0); y = q[:, 1] - np.interp(q[:, 0], xs, mid); D[:, 1] -= np.tanh(y / .03) * f * .75 * np.exp(-(y / .75) ** 2) * (q[:, 2] > .2) * (np.arange(len(P)) < 11248)
    return D
rest = ID + mix(eyeBlink=1.04, mouthFrown=.30, mouthStretch=.30); SL = seal(onna(V + rest), 1) + seal(onna(V + rest), 0)
rest, moves = rest + SL, {'J': mix(jawOpen=1.15, mouthFunnel=.25), 'E': mix(eyeBlink=-1.04, eyeWide=.45) - SL}
face('big', onna, rest, 17000, -11.5, moves, None, 1, 1800, apart='E', hole=True); face('tiny', onna, rest, 5200, -11.5, moves, None, 0, 700, apart='E');
for k in ('bigF', 'tinyF'): o, n, _ = acc[k]; blob[o + 1:o + n:4] = bytes(n // 4)  # くちびるの赤みは塗らない
json.dump({'q': 1 / 8000, 'acc': acc, 'eyes': eyes, 'data': base64.b64encode(bytes(blob)).decode()}, open(f'{out}/hill.json', 'w')); print(len(blob) // 1024, 'KB')
