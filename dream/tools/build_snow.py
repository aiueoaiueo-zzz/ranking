"""雪原の3つの顔。ICT-FaceKit（MIT）の頭部を変形し、assets/snow.json に書き出す。
old: しわだらけの老人（サンタ。歯があり、あごが開く） / doll: 陶器の人形（雪だるまの中） / gaunt: 口を開けた面長の女（氷の下）
usage: build_snow.py <ict-facekit/FaceXModel>"""
import sys, json, base64, os, numpy as np, trimesh, fast_simplification as fs
from scipy.spatial import cKDTree
src = sys.argv[1]; out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets')
def load(n, faces=False):
    v, f = [], []
    for l in open(f'{src}/{n}.obj'):
        if l.startswith('v '): v.append([float(x) for x in l.split()[1:4]])
        elif faces and l.startswith('f '): q = [int(p.split('/')[0]) - 1 for p in l.split()[1:]]; f += [[q[0], q[i], q[i + 1]] for i in range(1, len(q) - 1)]
    return (np.array(v), np.array(f)) if faces else np.array(v)
V, F0 = load('generic_neutral_mesh', True)
def mix(**k):
    d = np.zeros_like(V)
    for n, w in k.items():
        for m in ([n] if os.path.exists(f'{src}/{n}.obj') else [n + '_L', n + '_R']): d += w * (load(m)[:len(V)] - V)
    return d
ss = lambda x: (lambda t: t * t * (3 - 2 * t))(np.clip(x, 0, 1)); G = lambda P, c, r: np.exp(-(((P - np.array(c)) / np.array(r)) ** 2).sum(1))
def push(P, c, r, d, sym=True):
    for s in ((-1, 1) if sym else (1,)): P = P + G(P, (c[0] * s, c[1], c[2]), r)[:, None] * np.array([d[0] * s, d[1], d[2]])
    return P
def old(P):
    P = P.copy(); lo = ss(-P[:, 1] / 6); P[:, 1] -= lo * 1.1
    P = push(P, (0, 1.2, 12.2), (1.5, 2.2, 1.9), (0, -.5, 1.5), 0); P = push(P, (0, -.2, 12.6), (1.5, 1.1, 1.5), (0, -1.3, .5), 0); P = push(P, (0, 3.2, 11.2), (.9, 1.1, 1.2), (0, 0, .8), 0)  # 鷲鼻
    P = push(P, (1.5, -.7, 10.9), (.9, .9, 1.1), (.55, .1, .15)); P = push(P, (3.1, 6.1, 9.9), (2.3, .9, 1.6), (0, -.35, 1.0))   # 小鼻、張り出した眉
    P = push(P, (4.9, 1.0, 8.6), (1.5, 1.0, 1.8), (.55, .1, .75)); P = push(P, (5.0, -2.9, 7.6), (1.9, 2.3, 2.6), (-1.35, 0, -1.0))  # 頬骨と、こけた頬
    P = push(P, (0, -8.4, 10.2), (1.7, 1.3, 1.8), (0, -.6, 1.5), 0); P = push(P, (6.4, 5.0, 6.0), (1.6, 2.0, 2.2), (-.7, 0, -.3)); return P
def wrinkle(P):
    x, y, z = P.T; ax = abs(x); fr = ss((z - 4) / 3); w = np.zeros(len(P))
    w += .13 * np.sin(y * 5.2 + .7 * np.sin(x * .8) + .25 * np.sin(x * 2.7)) * ss((y - 6.4) / .8) * ss((12.3 - y) / 2) * ss((6.8 - ax) / 2)              # ひたい
    w += .16 * -np.exp(-((ax - .45 - .1 * np.sin(y * 3)) / .16) ** 2) * ss((y - 5.2) / .5) * ss((7.8 - y) / 1)                                            # 眉間
    a, r = np.arctan2(y - 3.4, ax - 4.6), np.hypot(y - 3.4, ax - 4.6); w += .11 * np.sin(a * 13 + r) * ss((1.35 - abs(a)) / .4) * ss((r - .4) / .5) * ss((3.2 - r) / 1.4)  # 目じり
    r = np.hypot((ax - 3.2) / 1.25, y - 3.6); w += .15 * np.sin(r * 6.5) * ss((3.2 - y) / .5) * ss((r - 1.1) / .3) * ss((2.9 - r) / .8)                   # 目の下のたるみ
    c = 1.9 + 1.75 * ss((.2 - y) / 5) ** .8; w += -.34 * np.exp(-((ax - c) / .24) ** 2) * ss((.4 - y) / .8) * ss((y + 7.0) / 1.5) + .16 * np.exp(-((ax - c - .55) / .4) ** 2) * ss((.2 - y) / 1) * ss((y + 6.6) / 2)  # ほうれい線
    w += .10 * np.sin(ax * 4.6 - y * 1.1 + .5 * np.sin(y * 1.7)) * ss((ax - 3.9) / .7) * ss((.2 - y) / 1.4) * ss((y + 8.5) / 2)                            # 頬の縦じわ
    m = ss((ax - 2.5) / -.6) * (np.exp(-((y + 2.1) / .55) ** 2) + np.exp(-((y + 6.2) / .7) ** 2)); w += .09 * np.sin(x * 7.5) * m                         # 口のまわり
    n = sum(np.sin(P @ np.array(k) + p) for k, p in (((3.1, 1.7, 2.2), 0), ((-2.3, 3.6, 1.1), 1), ((1.4, -2.9, 3.3), 2), ((4.7, 3.9, -2.6), 3))); return w * fr + .018 * n
def doll(P):
    P = P.copy()
    for s in (-1, 1): c = np.array([s * 3.15, 3.5, 9.0]); w = G(P, c, (2.3, 2.0, 2.6))[:, None]; P = P + (P - c) * w * np.array([.34, .42, .2]) + w * np.array([s * .1, -.25, .25])  # 大きな目
    P = push(P, (0, 1.0, 12.4), (1.5, 2.2, 1.8), (0, .1, -1.35), 0); P = push(P, (1.4, -.8, 11), (.8, .8, 1), (-.45, .1, 0)); w = G(P, (0, -3.4, 11), (2.6, 1.5, 2.2)); P[:, 0] *= 1 - .46 * w; P[:, 2] += .3 * w  # 小さな鼻と口
    P = push(P, (4.6, -2.0, 7.8), (2.2, 2.2, 3), (.7, .2, .9)); lo = ss((-3 - P[:, 1]) / 5) * ss((P[:, 2] - 2) / 5); P[:, 0] *= 1 - .22 * lo; P[:, 1] += 1.3 * lo * ss((P[:, 2] - 4) / 4)  # 丸い頬、短いあご
    d = P - np.array([0, 5.8, 1]); e = np.sqrt(((d / np.array([8.7, 9.0, 10.0])) ** 2).sum(1)); t = np.array([0, 5.8, 1]) + d / np.maximum(e, .3)[:, None]; w = np.maximum(ss((P[:, 1] - 6.3) / 3), ss((2.5 - P[:, 2]) / 6) * ss((P[:, 1] + 3) / 6)) * (e > .55); return P + (t - P) * w[:, None]
def gaunt(P):
    P = P.copy(); P[:, 1] = 3.4 + (P[:, 1] - 3.4) * (1 + .28 * ss((3.4 - P[:, 1]) / 6) + .12); P[:, 0] *= .84
    P = push(P, (4.1, -4, 7.6), (1.7, 3.6, 2.8), (-1.3, 0, -.9)); P = push(P, (4.2, 1.3, 8.6), (1.4, .9, 1.8), (.4, 0, .5)); P = push(P, (2.7, 3.6, 9.4), (1.6, 1.3, 1.4), (0, 0, -.7)); P = push(P, (0, 1, 12.4), (1.0, 2.6, 1.6), (0, -.4, .3), 0); return P
def normals(P, F):
    n = np.zeros_like(P); f = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
    for i in range(3): np.add.at(n, F[:, i], f)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
def ao(P, F, n, rays=56):
    m = trimesh.Trimesh(P, F, process=False); r = np.random.default_rng(1); d = r.normal(size=(rays, 3)); d /= np.linalg.norm(d, axis=1, keepdims=True); o = np.zeros(len(P)); w = np.zeros(len(P))
    for v in d: c = n @ v; i = np.where(c > .05)[0]; hit = m.ray.intersects_any(P[i] + n[i] * .004, np.repeat(v[None], len(i), 0)); w[i] += c[i]; o[i] += c[i] * ~hit
    return o / np.maximum(w, 1e-6)
blob, acc, eyes = bytearray(), {}, {}
def put(k, a, t):
    a = np.ascontiguousarray(a, t)
    while len(blob) % 4: blob.append(0)
    acc[k] = [len(blob), int(a.size), a.dtype.name]; blob.extend(a.tobytes())
SC, O = 1 / 11.07, np.array([0, 3.6, 3.2]); LIP = [i for i in json.load(open(f'{src}/vertex_indices.json'))['idx_to_landmark_verts'][48:68]]
PART = np.zeros(len(V)); PART[11248:17039] = 80; PART[13294:14062] = 0; PART[17039:21451] = 160  # 口の中、歯
def face(name, warp, expr, tris, cut, moves=None, wr=None, fine=0, teeth=0, mouth=True, apart=None, hole=False):  # apart: 形を軽くするとき、この動きで開いておく（閉じた上下のまぶたが、つながらないように） / hole: 口を開けたとき内がわを向く壁に印をつける（真っ黒に塗る）
    keep = np.zeros(len(V), bool); keep[:11248] = True; keep[11248:13294] = mouth; keep[14062:21451] = teeth > 0
    P0 = warp(V + expr); moves = moves or {}; J0 = np.hstack([np.zeros((len(V), 0))] + [warp(V + expr + m) - P0 for m in moves.values()]); part = PART.copy(); lipP = P0[LIP]
    for a, b in ((21451, 23021), (23021, 24591)): e = (P0[a:b] - O) * SC; mn, mx = e.min(0), e.max(0); eyes.setdefault(name, []).append([*((mn + mx) / 2).tolist(), float((mx - mn).mean() / 2)])
    F = F0[(F0 < 21451).all(1)]; F = F[keep[F].all(1)]; F = F[(P0[F][:, :, 1] > cut).all(1)]; groups = [(F[(F < 17039).all(1)], tris)] + ([(t, teeth // 2) for t in (lambda T, u: (T[~u], T[u]))(F[(F >= 17039).all(1)], np.abs(J0[F[(F >= 17039).all(1)]]).max((1, 2)) > .3)] if teeth else []); oP, oN, oI, oF, oJ = [], [], [], [], []; base = 0
    for g, (Fg, nt) in enumerate(groups):
        u = np.unique(Fg); rm = -np.ones(len(V), int); rm[u] = np.arange(len(u)); f = rm[Fg]; D = np.hstack([P0[u], J0[u], part[u][:, None]])
        if g == 0:
            for _ in range(fine):  # しわを刻めるよう、顔の前面だけ細かくする
                c = D[f][:, :, :3].mean(1); sel = np.where((c[:, 2] > 4) & (D[f][:, :, -1].max(1) == 0))[0]; D, f = sub(D, f, sel)
            if wr: n = normals(D[:, :3], f); D[:, :3] += n * (wr(D[:, :3]) * (D[:, -1] == 0))[:, None]
        Q = (D[:, :3] - O) * SC; N = normals(Q, f); A = ao(Q, f, N) if g == 0 else np.full(len(Q), .85); lip = np.clip(1 - cKDTree((lipP - O) * SC).query(Q)[0] / .05, 0, 1)
        W = np.zeros(len(Q))
        if hole and g == 0: K = D[:, 3:6] * SC; lo = (lipP + J0[LIP][:, :3] - O) * SC; c = (lo.min(0) + lo.max(0)) / 2; r = (lo.max(0) - lo.min(0)) / 2; q = (Q + K - c)[:, :2]; W = np.clip((1.3 - np.linalg.norm(q / r[:2], axis=1)) / .25, 0, 1) * ss(((normals(Q + K, f)[:, :2] * -q).sum(1) / np.maximum(np.linalg.norm(q, axis=1), 1e-6) - .10) / .45) * (Q[:, 2] > .2)
        S = D[:, 3 + 3 * list(moves).index(apart):][:, :3] * SC * .7 if apart else 0 * Q
        v, t = fs.simplify((Q + S).astype(np.float32), f.astype(np.int32), max(0, 1 - nt / len(f)), agg=3); j = cKDTree(Q + S).query(v)[1]; v = v - S[j]
        oP.append(v); oN.append(N[j]); oI.append(t + base); base += len(v); oF.append(np.stack([A[j] * 255, lip[j] * 255, np.round(D[j, -1] / 80) * 80, W[j] * 255], 1)); oJ.append(D[j, 3:-1] * SC)
    v, t = np.vstack(oP), np.vstack(oI); print(name, len(v), len(t), 'bbox', v.min(0).round(2), v.max(0).round(2), 'eyes', np.round(eyes[name], 2).tolist(), 'lip', ((lipP.mean(0) - O) * SC).round(2))
    put(name + 'P', np.round(v * 8000), 'i2'); put(name + 'N', np.round(np.vstack(oN) * 127), 'i1'); put(name + 'I', t, 'u2'); put(name + 'F', np.vstack(oF), 'u1')
    for i, k in enumerate(moves): put(name + k, np.round(np.vstack(oJ)[:, i * 3:i * 3 + 3] * 8000), 'i2')
def sub(D, f, sel):  # 選んだ三角形を4分割。境目に穴があかないよう、隣は辺で割る
    s = np.zeros(len(f), bool); s[sel] = True; e = np.sort(np.vstack([f[s][:, [0, 1]], f[s][:, [1, 2]], f[s][:, [2, 0]]]), 1); ue = np.unique(e, axis=0); mid = {tuple(k): len(D) + i for i, k in enumerate(ue)}; D = np.vstack([D, D[ue].mean(1)]); o = []
    for a, b, c in f:
        m = [mid.get((min(p, q), max(p, q))) for p, q in ((a, b), (b, c), (c, a))]; k = sum(x is not None for x in m)
        if k == 3: o += [[a, m[0], m[2]], [m[0], b, m[1]], [m[2], m[1], c], m]
        elif k == 0: o.append([a, b, c])
        else:
            poly = [a] + ([m[0]] if m[0] is not None else []) + [b] + ([m[1]] if m[1] is not None else []) + [c] + ([m[2]] if m[2] is not None else []); r = next(i for i, x in enumerate(poly) if x >= len(D) - len(ue)); poly = poly[r:] + poly[:r]; o += [[poly[0], poly[i], poly[i + 1]] for i in range(1, len(poly) - 1)]
    return D, np.array(o)
if __name__ == '__main__':
    face('old', old, mix(eyeWide=1.1, browDown=.5, browInnerUp=.5, mouthSmile=.75, mouthUpperUp=.55, mouthLowerDown=.6, noseSneer=.5, jawOpen=.13), 13000, -9.6, {'J': mix(jawOpen=1.05, mouthSmile=-.5, mouthFunnel=.2)}, wrinkle, 1, 2600)
    face('doll', doll, mix(eyeWide=.7, mouthPucker=.35), 5200, -9.2, mouth=False)
    # J:口を開く S:にやりと笑う E:目を開く
    face('gaunt', gaunt, mix(eyeBlink=1, browInnerUp=.7, jawOpen=.06), 8000, -13, {'J': mix(jawOpen=1.35, mouthFunnel=.6, browDown=.5), 'S': mix(mouthSmile=2.1, mouthUpperUp=.75, mouthLowerDown=.75, mouthStretch=.7, cheekSquint=.9, cheekPuff=.3, jawOpen=.10, browInnerUp=-.7, browDown=.5, browOuterUp=1), 'E': mix(eyeBlink=-1, eyeWide=.9)}, None, 0, 2200)
    json.dump({'q': 1 / 8000, 'acc': acc, 'eyes': eyes, 'data': base64.b64encode(bytes(blob)).decode()}, open(f'{out}/snow.json', 'w')); print(len(blob) // 1024, 'KB')
