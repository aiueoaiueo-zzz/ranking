"""ひまわり畑の「頭」。ICT-FaceKit（MIT）の頭部を、アジア系の赤ちゃんの骨格へ変形し、距離に応じた3段階の軽い頭
（目を閉じた版・開いた版）と、口を開けた大きな頭を assets/crowd.json に書き出す。
usage: build_crowd.py <ict-facekit/FaceXModel>"""
import sys, json, base64, os, numpy as np, trimesh, fast_simplification as fs
from scipy.spatial import cKDTree
from scipy.interpolate import RBFInterpolator
src = sys.argv[1]; out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets')
def load(n, faces=False):
    v, f = [], []
    for l in open(f'{src}/{n}.obj'):
        if l.startswith('v '): v.append([float(x) for x in l.split()[1:4]])
        elif faces and l.startswith('f '): q = [int(p.split('/')[0]) - 1 for p in l.split()[1:]]; f += [[q[0], q[i], q[i + 1]] for i in range(1, len(q) - 1)]
    return (np.array(v), np.array(f)) if faces else np.array(v)
V, F = load('generic_neutral_mesh', True); LM = json.load(open(f'{src}/vertex_indices.json'))['idx_to_landmark_verts']; L = V[LM]
mix = lambda **k: sum(w * (load(n)[:len(V)] - V) for n, w in k.items())
blink, jaw, wide = mix(eyeBlink_L=1, eyeBlink_R=1), mix(jawOpen=1), mix(eyeWide_L=1, eyeWide_R=1)
# 目印の点の行き先。短い顔、広い頬、低く小さな鼻、小さくふっくらした口、丸いあご
T = L.copy(); half = {0: (-7.5, 3.0, 3.4), 1: (-7.7, 1.2, 3.9), 2: (-7.8, -.7, 4.7), 3: (-7.4, -2.5, 5.6), 4: (-6.4, -4.0, 6.6), 5: (-4.9, -5.1, 7.6), 6: (-3.2, -5.7, 8.7), 7: (-1.5, -5.95, 9.5), 8: (0, -6.0, 9.7),
    17: (-5.6, 5.3, 8.1), 18: (-4.7, 5.8, 9.1), 19: (-3.7, 6.0, 9.8), 20: (-2.5, 5.9, 10.2), 21: (-1.4, 5.6, 10.4), 27: (0, 2.9, 9.75), 28: (0, 1.9, 10.05), 29: (0, .9, 10.7), 30: (0, .05, 11.5),
    31: (-1.25, -.95, 10.3), 32: (-.62, -1.05, 10.75), 33: (0, -1.1, 10.95), 36: (-4.75, 2.45, 8.7), 37: (-4.05, 3.0, 9.35), 38: (-2.9, 3.0, 9.6), 39: (-1.85, 2.3, 9.45), 40: (-2.8, 2.0, 9.5), 41: (-4.0, 2.05, 9.25),
    48: (-1.95, -3.1, 9.95), 49: (-1.3, -2.55, 10.85), 50: (-.55, -2.2, 11.3), 51: (0, -2.3, 11.4), 59: (-1.35, -3.65, 10.6), 58: (-.75, -3.9, 11.0), 57: (0, -4.0, 11.1), 60: (-1.7, -3.1, 9.9), 61: (-.8, -3.0, 10.75), 62: (0, -3.0, 10.95), 67: (-.8, -3.1, 10.7), 66: (0, -3.1, 10.9)}
mir = {**{i: 16 - i for i in range(8)}, **{17 + i: 26 - i for i in range(5)}, 31: 35, 32: 34, 36: 45, 37: 44, 38: 43, 39: 42, 40: 47, 41: 46, 48: 54, 49: 53, 50: 52, 59: 55, 58: 56, 60: 64, 61: 63, 67: 65}
for i, p in half.items():
    T[i] = p
    if i in mir: T[mir[i]] = (-p[0], p[1], p[2])
fix = V[:11248][::37]; fix = fix[(fix[:, 2] < -1) | (fix[:, 1] > 10)]
rbf = RBFInterpolator(np.vstack([L, fix]), np.vstack([T - L, fix * 0]), kernel='linear', smoothing=.02)
ss = lambda x: (lambda t: t * t * (3 - 2 * t))(np.clip(x, 0, 1)); G = lambda P, c, r: np.exp(-(((P - np.array(c)) / np.array(r)) ** 2).sum(1))
C0, R0 = np.array([0, 5.6, .2]), np.array([9.5, 9.7, 10.6])
def baby(P):
    P = P + rbf(P)
    d = P - C0; e = np.sqrt(((d / R0) ** 2).sum(1)); tgt = C0 + d / np.maximum(e, .3)[:, None]      # 大きく丸い頭蓋、張り出したおでこ
    up = ss((P[:, 1] - 5.2) / 4.5); back = ss((2.5 - P[:, 2]) / 7) * ss((P[:, 1] + 4.5) / 8); w = np.maximum(up, back) * (e > .55); P = P + (tgt - P) * w[:, None]
    for s in (-1, 1):
        P = P + G(P, (s * 4.7, -1.7, 8.0), (2.6, 2.4, 3.2))[:, None] * np.array([s * .75, -.15, .95])   # ふっくらした頬
        P = P + G(P, (s * 3.3, 4.15, 9.6), (2.0, .75, 1.6))[:, None] * np.array([0, -.12, .42])         # はれぼったい上まぶた
        P = P + G(P, (s * 1.75, 2.75, 9.6), (.55, .8, 1.2))[:, None] * np.array([0, -.1, .22])          # 目頭のひだ
    n = ss((-4.8 - P[:, 1]) / 3) * ss((8.5 - P[:, 2]) / 6); P[:, 0] *= 1 - .26 * n; P[:, 2] = P[:, 2] * (1 - .2 * n); return P
B0 = baby(V); SC = 1 / 11.07; O = np.array([0, 4.78, 4.95]); norm = lambda P: (P - O) * SC; N0 = 11248
if '-v' in sys.argv: print('lm', norm(B0[LM])[[8, 30, 36, 39, 48, 51, 57]].round(2).tolist(), 'bbox', norm(B0[:N0]).min(0).round(2), norm(B0[:N0]).max(0).round(2))
base = norm(B0)[:N0]; mor = {k: norm(baby(V + d))[:N0] - base for k, d in (('blink', blink), ('jaw', jaw), ('wide', wide))}
F = F[(F < N0).all(1)]; F = F[(base[F][:, :, 1] > -1.02).all(1)]; u = np.unique(F); rm = -np.ones(N0, int); rm[u] = np.arange(len(u)); F = rm[F]; base = base[u]; mor = {k: v[u] for k, v in mor.items()}
eyes = []
for a, b in ((21451, 22221), (23021, 23791)): e = norm(baby(V[a:b])); mn, mx = e.min(0), e.max(0); eyes.append([*((mn + mx) / 2).tolist(), float((mx - mn).mean() / 2)])
def normals(P, F):
    n = np.zeros_like(P); f = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
    for i in range(3): np.add.at(n, F[:, i], f)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
def ao(P, F, n, rays=64):
    m = trimesh.Trimesh(P, F, process=False); r = np.random.default_rng(1); d = r.normal(size=(rays, 3)); d /= np.linalg.norm(d, axis=1, keepdims=True); o = np.zeros(len(P)); w = np.zeros(len(P))
    for v in d: c = n @ v; i = np.where(c > .05)[0]; hit = m.ray.intersects_any(P[i] + n[i] * .004, np.repeat(v[None], len(i), 0)); w[i] += c[i]; o[i] += c[i] * ~hit
    return o / np.maximum(w, 1e-6)
from matplotlib.path import Path
q = norm(B0[LM])[48:60]; ins = Path(q[:, :2]).contains_points(base[:, :2], radius=.004) & (base[:, 2] > q[:, 2].min() - .03); lip = np.clip(1 - cKDTree(base[ins]).query(base)[0] / .02, 0, 1)
blob, acc = bytearray(), {}
def put(k, a, t):
    a = np.ascontiguousarray(a, t)
    while len(blob) % 4: blob.append(0)
    acc[k] = [len(blob), int(a.size), a.dtype.name]; blob.extend(a.tobytes())
def write(name, Q, tris, jw=None):
    N = normals(Q, F); A = ao(Q, F, N); v, f = fs.simplify(Q.astype(np.float32), F.astype(np.int32), 1 - tris / len(F), agg=5 if tris < 2000 else 3); _, j = cKDTree(Q).query(v)
    put(name + 'P', np.round(v * 8000), 'i2'); put(name + 'N', np.round(N[j] * 127), 'i1'); put(name + 'I', f, 'u2'); put(name + 'F', np.stack([A[j] * 255, lip[j] * 255, j * 0, j * 0], 1), 'u1'); print(name, len(v), len(f))
    if jw is not None: put(name + 'J', np.round(jw[j] * 8000), 'i2')
for name, Q in (('shut', base + mor['blink']), ('open', base + mor['wide'] * .35 + mor['jaw'] * .06)):
    for lod, tris in ((0, 4200), (1, 700), (2, 150)): write(f'{name}{lod}', Q, tris)
write('sun', base + mor['blink'], 9000, mor['jaw'])
json.dump({'q': 1 / 8000, 'acc': acc, 'eyes': eyes, 'data': base64.b64encode(bytes(blob)).decode()}, open(f'{out}/crowd.json', 'w')); print(len(blob) // 1024, 'KB', 'eyes', np.round(eyes, 3).tolist())
