"""丘の寝顔。ICT-FaceKit（MIT）の頭部と個人差の成分から、ヨーロッパ系の若い女性の顔を作り、assets/hill.json に書き出す。
big: 丘そのもの / tiny: まわりの小さな顔。J: あくび、E: 目を開く / bighair, tinyhair: 髪（真ん中で分けて、毛先は地面に広がる）
usage: build_hill.py <ict-facekit/FaceXModel>"""
import build_snow as B
from build_snow import *
who = {0: 1.75, 1: -1.4, 2: -.9, 6: .8, 5: 1.0}; ID = np.zeros_like(V)
for i, w in who.items(): ID += w * (load(f'identity{i:03d}')[:len(V)] - V)
LM = json.load(open(f'{src}/vertex_indices.json'))['idx_to_landmark_verts']
def onna(P):
    P = P.copy()
    for s in (-1, 1): c = np.array([s * 3.15, 3.5, 9.]); w = G(P, c, (2.1, 1.6, 2.4))[:, None]; P = P + (P - c) * w * np.array([.12, .14, .04])  # 目を少し大きく
    P = push(P, (1.1, -3.15, 11.2), (1.1, .55, 1.2), (0, .06, .20)); P = push(P, (0, -4.3, 11), (1.6, .6, 1.2), (0, -.05, .25), 0)                       # 唇
    P = push(P, (4.4, .4, 8.4), (1.5, 1.2, 2.), (.08, .1, .2)); w = G(P, (0, .2, 12.4), (2.3, 2.6, 2.6)); P[:, 0] *= 1 - .20 * w; P[:, 2] -= .35 * G(P, (0, .2, 13), (1.6, 1.4, 1.6)); return P                               # 頬骨、小鼻
rest, moves = ID + mix(eyeBlink=1.0, jawOpen=.02), {'J': mix(jawOpen=.95, mouthFunnel=.55, browInnerUp=.8, cheekSquint=.3), 'E': mix(eyeBlink=-1.0, eyeWide=.85)}
def lashes(n):  # 上まぶたのまつげ。まぶたと一緒に動く
    P0 = onna(V + rest); M = [onna(V + rest + m) - P0 for m in moves.values()]; o = []; r = np.random.default_rng(2)
    for s, idx in ((-1, LM[36:40]), (1, LM[42:46])):
        a = P0[idx]; op = a + M[1][idx]; t = np.clip(np.linspace(.03, .97, n) + r.normal(size=n) * .006, .01, .99); out = t if a[-1, 0] * s > a[0, 0] * s else 1 - t
        cv = lambda q: np.stack([np.interp(np.linspace(0, 1, 40), np.linspace(0, 1, 4), q[:, k]) for k in range(3)], 1)
        def spl(q, u):  # なめらかな曲線
            q = np.vstack([2 * q[0] - q[1], q, 2 * q[-1] - q[-2]]); x = u * 3; i = min(int(x), 2); f = x - i; A, B_, C, D = q[i:i + 4]; return .5 * (2 * B_ + (C - A) * f + (2 * A - 5 * B_ + 4 * C - D) * f * f + (3 * B_ - A - 3 * C + D) * f ** 3)
        for u, w in zip(t, out):
            p, q, j = spl(a, u), spl(op, u), spl(a + M[0][idx], u); L = (.34 + .34 * w) * (.6 + .6 * r.random()); side = s * (w - .35) * 1.2 + r.normal() * .22
            shut = np.array([side, -.75, .75]) * L; opn = np.array([side, .62, .85]) * L; h = np.array([.017, 0, 0]); f = np.array([0, 0, .07])
            o.append((np.array([p - h + f, p + h + f, p + f + shut * .55 + [0, -.10, 0], p + f + shut]), np.array([[j - p] * 4, [q - p, q - p, q - p + (opn - shut) * .55 + [0, .04, 0], q - p + opn - shut]])))
    return o
def lips(P, Fv):  # くちびるの赤みを、輪郭（外まわりの12点）の内側だけに、なめらかに塗る
    q = ((onna(V + rest)[LM[48:60]] - O) * SC)[:, :2]; p = P.reshape(-1, 3) / 8000; F = Fv.reshape(-1, 4); a, b = q, np.roll(q, -1, 0); x = p[:, None, :2]; d = b - a; t = np.clip(((x - a) * d).sum(2) / (d * d).sum(1), 0, 1); r = np.linalg.norm(x - a - t[..., None] * d, axis=2).min(1)
    c = (a[:, 1] > x[..., 1]) != (b[:, 1] > x[..., 1]); ins = (c & (x[..., 0] < d[:, 0] * (x[..., 1] - a[:, 1]) / np.where(d[:, 1] == 0, 1e-9, d[:, 1]) + a[:, 0])).sum(1) % 2 == 1; F[:, 1] = np.where((F[:, 2] == 0) & (p[:, 2] > .35), 255 * ss((np.where(ins, r, -r) + .012) / .03), 0)
def add_lash(name, n):  # まつげを、できあがった顔の形に足す（part 3 = 黒）
    get = lambda k: np.frombuffer(bytes(blob), acc[name + k][2], acc[name + k][1], acc[name + k][0]); P, N, I, Fv, J, E = [get(k).copy() for k in 'PNIFJE']; lips(P, Fv); b = len(P) // 3; ex, tr = [[] for _ in range(5)], []
    for v, m in lashes(n):
        ex[0].append((v - O) * SC * 8000); ex[1].append(np.tile([0, 90, 90], (4, 1))); ex[2].append(np.tile([255, 0, 240, 0], (4, 1))); ex[3].append(m[0] * SC * 8000); ex[4].append(m[1] * SC * 8000); tr += [[b, b + 1, b + 2], [b, b + 2, b + 3], [b + 1, b + 3, b + 2]]; b += 4
    for k, a, e, t in (('P', P, ex[0], 'i2'), ('N', N, ex[1], 'i1'), ('F', Fv, ex[2], 'u1'), ('J', J, ex[3], 'i2'), ('E', E, ex[4], 'i2')): put(name + k, np.concatenate([a, np.round(np.vstack(e)).ravel()]), t)
    put(name + 'I', np.concatenate([I, np.array(tr).ravel()]), 'u2')
def hair(name, tilt, d0, n, seg, vol=1, seed=3):  # 頭の丸みにそって流れる毛束。地面（傾き tilt、高さ d0）まで落ちたら、草の上に広がる
    P = (onna(V + rest) - O) * SC; f = F0[(F0 < 11248).all(1)]; f = f[(P[f][:, :, 1] > -1.2).all(1)]; m = trimesh.Trimesh(P, f, process=False); C = np.array([0, .22, -.05]); g = np.array([0, np.sin(tilt), np.cos(tilt)]); r = np.random.default_rng(seed)
    vP, vN, vI, tr = [], [], [], []; un = lambda a: a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-9); dirs = []; meta = []; K = 34
    for i in range(n):
        s = -1 if i % 2 else 1; v = ((i // 2) + r.random()) / (n / 2); v = v ** 1.25; al = np.radians(35 + 98 * v + r.normal() * 1.5); w = r.random(); lay = r.random()
        c = un(np.array([[.012, np.sin(al), np.cos(al)], [.55, .86 * np.sin(al + .06), .80 * np.cos(al + .10)], [1.0, .50 - .16 * v, .50 - .95 * v], [1.0, .02 - .1 * v, .20 - .62 * v], [.92, -.62, .02 - .50 * v], [.80, -1.25, -.05 - .4 * v]])); t = np.linspace(0, 5, K); q = np.stack([np.interp(t, range(6), c[:, k]) for k in range(3)], 1)
        for _ in range(5): q[1:-1] = (q[:-2] + 2 * q[1:-1] + q[2:]) / 4
        q = un(q); q[:, 0] *= s; dirs.append(q); meta.append((s, v, w, lay))
    D = np.vstack(dirs); loc, ri, _ = m.ray.intersects_location(np.repeat(C[None], len(D), 0), D, multiple_hits=True); R = np.zeros(len(D)); np.maximum.at(R, ri, np.linalg.norm(loc - C, axis=1)); R = R.reshape(n, K)
    for i, (s, v, w, lay) in enumerate(meta):
        rr = np.where(R[i] > 0, R[i], .8); rr = np.minimum(rr, 1.02)
        for _ in range(3): rr = np.maximum(rr, np.convolve(np.pad(rr, 2, 'edge'), np.ones(5) / 5, 'valid'))
        q = dirs[i]; rise = ss(np.linspace(0, 1, K) * 6); off = .010 + vol * .085 * lay * rise + vol * .03 * rise * np.sin(np.linspace(0, 7, K) + w * 9) * lay; p = C + q * (rr + off)[:, None]; h = p @ g - d0; e = np.where(h < .015)[0]; e = e[0] if len(e) else K - 1; e = max(e, 4); p = p[:e + 1].copy(); base = p[-1] - g * (p[-1] @ g - d0 - .012 - .02 * lay)
        out = un(np.array([s * (.75 + .5 * w), -.35 + .9 * (r.random() - .3), 0.])); out -= g * (out @ g); out = un(out); L = .18 + .5 * r.random(); u = np.linspace(0, 1, 9)[1:, None]; sw = np.cross(g, out); tail = base + out * L * u + sw * .10 * np.sin(u * (3 + 3 * w) + w * 6) * u + g * (-.04 * u ** 2 + .012 * lay); p = np.vstack([p, tail])
        for _ in range(3): p[1:-1] = (p[:-2] + 2 * p[1:-1] + p[2:]) / 4
        l = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]); tt = np.linspace(0, l[-1], seg + 1); p = np.stack([np.interp(tt, l, p[:, k]) for k in range(3)], 1); T = un(np.gradient(p, axis=0)); nn = un(p - C); nn = np.where((p @ g - d0 < .06)[:, None], g[None], nn); S_ = un(np.cross(T, nn)); nn = un(np.cross(S_, T)); W = (.022 + .030 * r.random()) * (.55 + .45 * np.sin(np.linspace(.25, 1, seg + 1) * 2.6))
        b = sum(map(len, vP)); a = np.linspace(0, 1, seg + 1); vP.append(np.stack([p - S_ * W[:, None], p + S_ * W[:, None]], 1).reshape(-1, 3)); vN.append(np.stack([un(nn - S_ * .45), un(nn + S_ * .45)], 1).reshape(-1, 3)); vI.append(np.stack([np.stack([np.full(seg + 1, 90 + 165 * lay), a * 0, a * 255, np.full(seg + 1, w * 255)], 1), np.stack([np.full(seg + 1, 90 + 165 * lay), a * 0 + 255, a * 255, np.full(seg + 1, w * 255)], 1)], 1).reshape(-1, 4))
        for k in range(seg): tr += [[b + 2 * k, b + 2 * k + 1, b + 2 * k + 2], [b + 2 * k + 1, b + 2 * k + 3, b + 2 * k + 2]]
    p = np.vstack(vP); print(name, len(p), len(tr), p.min(0).round(2), p.max(0).round(2)); put(name + 'P', np.round(p * 8000), 'i2'); put(name + 'N', np.round(np.vstack(vN) * 127), 'i1'); put(name + 'I', np.array(tr), 'u2'); put(name + 'F', np.round(np.vstack(vI)), 'u1')
TILT, D0 = .95, -.48
face('big', onna, rest, 17000, -11.5, moves, None, 1, 1800); face('tiny', onna, rest, 5200, -11.5, moves, None, 0, 700); blob2 = blob; add_lash('big', 90); add_lash('tiny', 46)
hair('bighair', 0, .17, 520, 15, .25); hair('tinyhair', TILT, D0, 240, 13)
# 使っていない古い区画をのぞいて詰めなおす
raw = {k: bytes(blob[o:o + n * np.dtype(t).itemsize]) for k, (o, n, t) in acc.items()}; meta = {k: a[1:] for k, a in acc.items()}; blob.clear(); acc.clear()
for k, b in raw.items():
    while len(blob) % 4: blob.append(0)
    acc[k] = [len(blob), *meta[k]]; blob.extend(b)
json.dump({'q': 1 / 8000, 'tilt': TILT, 'd0': D0, 'acc': acc, 'eyes': eyes, 'data': base64.b64encode(bytes(blob)).decode()}, open(f'{out}/hill.json', 'w')); print(len(blob) // 1024, 'KB')
