"""ICT-FaceKit（MIT）の頭部を、石膏像のような巨大な顔に加工して head.bin / head.json を書き出す。
usage: build_head.py <ict-facekit/FaceXModel> <出力先>"""
import sys, json, numpy as np, trimesh, fast_simplification as fs
from scipy.spatial import cKDTree
src, out = sys.argv[1:3]
def load(name, faces=False):
    v, f = [], []
    for l in open(f'{src}/{name}.obj'):
        if l.startswith('v '): v.append([float(x) for x in l.split()[1:4]])
        elif faces and l.startswith('f '):
            q = [int(p.split('/')[0]) - 1 for p in l.split()[1:]]
            for i in range(1, len(q) - 1): f.append([q[0], q[i], q[i + 1]])
    return (np.array(v), np.array(f)) if faces else np.array(v)
V, F = load('generic_neutral_mesh', True)
N = 21451                                    # 眼球より前＝顔・頭・口内・歯
F = F[(F < N).all(1)]
mix = lambda **k: sum(w * (load(n)[:len(V)] - V) for n, w in k.items())
M = {'blink': mix(eyeBlink_L=1, eyeBlink_R=1), 'jaw': mix(jawOpen=1.0), 'smile': mix(mouthSmile_L=1, mouthSmile_R=1, cheekSquint_L=.5, cheekSquint_R=.5),
     'wide': mix(eyeWide_L=1, eyeWide_R=1, browInnerUp_L=.6, browInnerUp_R=.6), 'rage': mix(browDown_L=1, browDown_R=1, noseSneer_L=1, noseSneer_R=1, mouthUpperUp_L=.8, mouthUpperUp_R=.8, mouthLowerDown_L=.8, mouthLowerDown_R=.8, mouthStretch_L=.7, mouthStretch_R=.7)}
eyeL, eyeR = V[21451:22221], V[23021:23791]
brow = V[[2199, 3272]][:, 1].mean() if False else max(eyeL[:, 1].max(), eyeR[:, 1].max()) + 1.2
top, chin = V[:11248, 1].max(), V[1507, 1]
cz = V[:11248, 2].mean()
sk0 = V[:11248]; at = sk0[abs(sk0[:, 1] - brow - 1) < .8]; C0 = np.array([0, brow - .5, (at[:, 2].min() + at[:, 2].max()) / 2 + .1])
R0 = np.array([np.abs(at[:, 0]).max() * 1.1, (top - C0[1]) * 1.25, (at[:, 2].max() - at[:, 2].min()) / 2 * 1.12])
def deform(P):
    """眉から上と後頭部を大きな楕円体へ寄せ、幼い像のような丸い頭にする。目鼻口は歪めない"""
    P = P.copy(); d = P - C0; e = np.sqrt(((d / R0) ** 2).sum(1)); tgt = C0 + d / np.maximum(e, .3)[:, None]
    ss = lambda x: (lambda t: t * t * (3 - 2 * t))(np.clip(x, 0, 1))
    up = ss((P[:, 1] - brow + .6) / ((top - brow) * .5)); back = ss((C0[2] + 2 - P[:, 2]) / 7) * ss((P[:, 1] - (brow - 9)) / 9)
    w = np.maximum(up, back) * (e > .6); return P + (tgt - P) * w[:, None]
D0 = deform(V)
D = {k: deform(V + d) - D0 for k, d in M.items()}
S = 1 / (top - chin); c = np.array([0, (brow + chin) / 2, cz])
norm = lambda P: (P - c) * S
pos = norm(D0)[:N]; CUT = -1.02; F = F[(pos[F][:, :, 1] > CUT).all(1)]   # 肩を落とし、首の筒につなぐ
mor = {k: d[:N] * S for k, d in D.items()}
def normals(P, F):
    n = np.zeros_like(P); fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
    for i in range(3): np.add.at(n, F[:, i], fn)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
def ao(P, F, n, rays=96):
    m = trimesh.Trimesh(P, F, process=False); r = np.random.default_rng(1); d = r.normal(size=(rays, 3)); d /= np.linalg.norm(d, axis=1, keepdims=True); o = np.zeros(len(P)); w = np.zeros(len(P))
    for v in d:
        c_ = n @ v; i = np.where(c_ > .05)[0]; hit = m.ray.intersects_any(P[i] + n[i] * .004, np.repeat(v[None], len(i), 0)); w[i] += c_[i]; o[i] += c_[i] * ~hit
    return o / np.maximum(w, 1e-6)
# 部位: 0=肌 1=口内 2=歯
part = np.zeros(N, np.uint8); part[11248:13294] = 1; part[14062:17039] = 1; part[17039:21451] = 2
nr = normals(pos, F); A = ao(pos, F, nr)
def lipmask(P):  # 唇: Multi-PIE 48-59 の輪郭内
    from matplotlib.path import Path
    ids = [5708, 5695, 2081, 0, 4275, 6200, 6213, 6346, 6461, 5518, 5957, 5841]; q = norm(D0)[ids]; inside = Path(q[:, :2]).contains_points(P[:, :2], radius=.004) & (P[:, 2] > q[:, 2].min() - .03)
    d, _ = cKDTree(P[inside]).query(P); return np.clip(1 - d / .018, 0, 1)
lip = np.where(part == 0, lipmask(pos), 0)
eyes = []
for e in (eyeL, eyeR):
    e = norm(deform(e)); mn, mx = e.min(0), e.max(0); eyes.append([*((mn + mx) / 2).tolist(), float((mx - mn)[:2].mean() / 2)])
used = np.unique(F); remap = -np.ones(N, int); remap[used] = np.arange(len(used)); F2 = remap[F]; P2 = pos[used]
# 遠景用: 目を閉じた軽量版
q = (pos + mor['blink'])[:11248]; f = F[(F < 11248).all(1)]; u = np.unique(f); rm = -np.ones(N, int); rm[u] = np.arange(len(u)); lp, lf = fs.simplify(q[u].astype(np.float32), rm[f].astype(np.int32), .72); ln = normals(lp, lf); la = ao(lp, lf, ln, 64); _, ix = cKDTree(q).query(lp); ll = lip[ix]
blob, meta = bytearray(), {'eyes': eyes, 'morphs': list(M), 'acc': {}}
def put(name, a, t):
    a = np.ascontiguousarray(a, t)
    while len(blob) % 4: blob.append(0)
    meta['acc'][name] = [len(blob), int(a.size), a.dtype.name]; blob.extend(a.tobytes())
# 花・電話などに使う「お面」: 目を閉じた版と、目を開けた版（眼球つき）
def mask(P, keep, ball):
    f = F[(F < 9409).all(1)]; f = f[(((P[f][:, :, 0] / .64) ** 2 + ((P[f][:, :, 1] + .22) / .74) ** 2 < 1) & (P[f][:, :, 2] > -.2)).all(1)]; u = np.unique(f); rm = -np.ones(N, int); rm[u] = np.arange(len(u))
    v, g = fs.simplify(P[u].astype(np.float32), rm[f].astype(np.int32), keep); _, j = cKDTree(P[:9409]).query(v); inf = np.stack([A[j] * 255, lip[j] * 255, j * 0, j * 0], 1)
    if ball:
        for x, y, z, r in eyes: b = trimesh.creation.icosphere(2, r * .97); g = np.vstack([g, b.faces + len(v)]); v = np.vstack([v, b.vertices + (x, y, z)]); inf = np.vstack([inf, np.tile([255, 0, 240, 0], (len(b.vertices), 1))])
    return v, g, inf
ms = {'shut': mask(pos + mor['blink'], .84, 0), 'open': mask(pos + mor['wide'] * .8 + mor['jaw'] * .35, .84, 1)}
# シーツ越しの顔に使う奥行き
from scipy.interpolate import griddata
gx, gy = np.meshgrid(np.linspace(-.85, .85, 72), np.linspace(-.95, 1.15, 88)); fr = pos[:11248] + mor['blink'][:11248]; fr = fr[nr[:11248, 2] > -.1]; dep = griddata(fr[:, :2], fr[:, 2], (gx, gy), fill_value=-.5); dep = np.nan_to_num(dep, nan=-.5)
Q = 1 / 8000; meta['q'] = Q; i16 = lambda a: np.clip(np.round(a / Q), -32767, 32767)
put('pos', i16(P2), 'i2'); put('idx', F2, 'u2'); put('info', np.stack([A[used] * 255, lip[used] * 255, part[used] * 80, np.zeros(len(used))], 1), 'u1')
for k in M: put('m_' + k, i16(mor[k][used]), 'i2')
put('lpos', i16(lp), 'i2'); put('lidx', lf, 'u2'); put('linfo', np.stack([la * 255, ll * 255, la * 0, la * 0], 1), 'u1')
for k, (v, g, i) in ms.items(): put(k + 'P', i16(v), 'i2'); put(k + 'I', g, 'u2'); put(k + 'F', i, 'u1')
meta['depth'] = [72, 88, [round(float(x), 3) for x in dep.ravel()]]
import base64; meta['data'] = base64.b64encode(bytes(blob)).decode()   # 公開リンクでも配信されるようJSONに含める
json.dump(meta, open(f'{out}/head.json', 'w'))
print({k: len(v[1]) for k, v in ms.items()}); print('verts', len(P2), 'tris', len(F2), 'low', len(lp), len(lf), 'KB', len(blob) // 1024, 'eyes', eyes, 'bbox', P2.min(0), P2.max(0))


