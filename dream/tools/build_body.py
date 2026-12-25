"""ひまわり畑の、首のない大きな女の人。MakeHuman（CC0）の人体を中年の体つきにして首を落とし、木綿の服を布の計算で着せる。
服で隠れる所は書き出さない。assets/body.json に、肌・服・手（つかまれたとき目の前に出る）と骨の位置を入れる。
usage: build_body.py <makehuman/makehuman/data>   約1分"""
import sys, os, json, base64, numpy as np, trimesh, time
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
src = sys.argv[1]; out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets'); t0 = time.time(); rng = np.random.default_rng(5)
# --- 読みこみ
V, F, g = [], [], ''
for l in open(f'{src}/3dobjs/base.obj'):
    if l.startswith('v '): V.append([float(x) for x in l.split()[1:4]])
    elif l.startswith('g '): g = l.split()[1]
    elif l.startswith('f ') and g == 'body': q = [int(p.split('/')[0]) - 1 for p in l.split()[1:]]; F += [[q[0], q[i], q[i + 1]] for i in range(1, len(q) - 1)]
V = np.array(V); F = np.array(F)
def target(n, w):
    for l in open(f'{src}/targets/{n}.target'):
        if l.strip() and l[0] != '#': a = l.split(); V[int(a[0])] += w * np.array([float(x) for x in a[1:4]])
for age, wa in (('young', .35), ('old', .65)):
    target(f'macrodetails/asian-female-{age}', wa)
    for k, w in (('averageweight', .45), ('maxweight', .55)): target(f'macrodetails/universal-female-{age}-averagemuscle-{k}', wa * w)
S = json.load(open(f'{src}/rigs/default.mhskel')); J = {k: V[v].mean(0) for k, v in S['joints'].items()}; W0 = json.load(open(f'{src}/rigs/default_weights.mhw'))['weights']
# --- 骨は、歩くのに要る分だけにまとめる
B = ['hips', 'spine', 'chest', 'armL', 'foreL', 'handL', 'fingL', 'armR', 'foreR', 'handR', 'fingR', 'legL', 'shinL', 'footL', 'toeL', 'legR', 'shinR', 'footR', 'toeR']; PAR = [-1, 0, 1, 2, 3, 4, 5, 2, 7, 8, 9, 0, 11, 12, 13, 0, 15, 16, 17]
def group(b):
    s = b[-1] if b[-2:] in ('.L', '.R') else ''
    for p, n in (('root', 'hips'), ('pelvis', 'hips'), ('special', 'hips'), ('spine05', 'hips'), ('spine04', 'spine'), ('spine03', 'spine'), ('upperarm', 'arm'), ('lowerarm', 'fore'), ('wrist', 'hand'), ('metacarpal', 'hand'), ('finger1-1', 'hand'), ('finger', 'fing'), ('upperleg', 'leg'), ('lowerleg', 'shin'), ('foot', 'foot'), ('toe', 'toe')):
        if b.startswith(p): return n if n in ('hips', 'spine') else n + s
    return 'chest'
W = np.zeros((len(V), len(B)))
for b, l in W0.items():
    a = np.array(l); 
    if len(a): np.add.at(W[:, B.index(group(b))], a[:, 0].astype(int), a[:, 1])
W /= W.sum(1, keepdims=True).clip(1e-6); h = lambda b: J[b + '____head']
P = {'hips': h('spine05'), 'spine': h('spine04'), 'chest': h('spine02')}
for s in 'LR': P.update({'arm' + s: h('upperarm01.' + s), 'fore' + s: h('lowerarm01.' + s), 'hand' + s: h('wrist.' + s), 'fing' + s: (h('finger3-1.' + s) + h('finger4-1.' + s)) / 2, 'leg' + s: h('upperleg01.' + s), 'shin' + s: h('lowerleg01.' + s), 'foot' + s: h('foot.' + s), 'toe' + s: h('toe2-1.' + s)})
P = np.array([P[b] for b in B]); neck = [h('neck01'), h('neck02'), h('neck03')]
used = np.zeros(len(V), bool); used[F] = True; lo = V[used][:, 1].min(); k = .1; V[:, 1] -= lo; P[:, 1] -= lo; neck = [n - [0, lo, 0] for n in neck]; V *= k; P *= k; neck = [n * k for n in neck]
# --- 使う点だけに詰める
ix = np.full(len(V), -1); ix[used] = np.arange(used.sum()); V, W, F = V[used], W[used], ix[F]
def rot(a, b): # a を b へ向ける回転
    a, b = a / np.linalg.norm(a), b / np.linalg.norm(b); v = np.cross(a, b); c = a @ b; K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)
def axis(u, a): u = u / np.linalg.norm(u); K = np.array([[0, -u[2], u[1]], [u[2], 0, -u[0]], [-u[1], u[0], 0]]); return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K
def bake(R): # 骨ごとの回転を、点と骨の位置に焼きこむ
    global V, P
    G = [None] * len(B)
    for i, p in enumerate(PAR):
        A = R.get(B[i], np.eye(3)); M = np.eye(4); M[:3, :3] = A; M[:3, 3] = P[i] - A @ P[i]; G[i] = M if p < 0 else G[p] @ M
    G = np.array(G); H = np.hstack([V, np.ones((len(V), 1))]); V = np.einsum('vb,bij,vj->vi', W, G, H)[:, :3]; P = np.array([(G[i] @ np.append(P[i], 1))[:3] for i in range(len(B))])
I = {b: i for i, b in enumerate(B)}; R = {}
for s, e in (('L', 1), ('R', -1)):
    e = np.sign(P[I['arm' + s]][0]); a, f, hd = P[I['arm' + s]], P[I['fore' + s]], P[I['hand' + s]]; A = rot(f - a, np.array([e * .20, -1, .02])); R['arm' + s] = A; f1 = A @ (hd - f); R['fore' + s] = A.T @ rot(f1, np.array([e * .06, -1, .20])) @ A
bake(R); print('腕', P[I['armL']].round(2), P[I['handL']].round(2))
for s in 'LR':
    e = np.sign(P[I['arm' + s]][0]); R = {}; hd, fg = P[I['hand' + s]], P[I['fing' + s]]; m = W[:, I['fing' + s]] > .9; d = V[m].mean(0) - fg; R['fing' + s] = axis(np.cross(d, [-e, 0, 0]), .32); bake(R)
def loop(V, F, W, n): # なめらかに細分する
    for _ in range(n): v, f = trimesh.remesh.subdivide_loop(np.hstack([V]), F); w = sub_w(W, F, len(V), len(v)); d = cKDTree(V); V, F, W = v, f, near_w(v, d, W)
    return V, F, W
def near_w(v, tree, W): d, i = tree.query(v, 4); q = 1 / (d + 1e-5) ** 2; q /= q.sum(1, keepdims=True); return (W[i] * q[..., None]).sum(1)
def sub_w(*a): return None
def cut(V, F, f, *A): # f<0 の側を残す。切り口は面の途中を通る
    s = f < 0; keep = F[s[F].all(1)]; mix = F[s[F].any(1) & ~s[F].all(1)]; n = len(V); E = {}; nv, na, nf = [], [[] for _ in A], []
    def mid(a, b):
        e = (min(a, b), max(a, b))
        if e not in E: u = f[e[0]] / (f[e[0]] - f[e[1]]); E[e] = n + len(nv); nv.append(V[e[0]] * (1 - u) + V[e[1]] * u); [q.append(x[e[0]] * (1 - u) + x[e[1]] * u) for q, x in zip(na, A)]
        return E[e]
    for t in mix:
        while not (s[t[0]] and not s[t[2]] if s[t].sum() == 1 else s[t[0]] and s[t[1]]): t = np.roll(t, 1)
        if s[t].sum() == 1: nf.append([t[0], mid(t[0], t[1]), mid(t[0], t[2])])
        else: a, b = mid(t[1], t[2]), mid(t[0], t[2]); nf += [[t[0], t[1], a], [t[0], a, b]]
    V = np.vstack([V, nv]) if nv else V; A = [np.vstack([x.reshape(n, -1), np.array(q).reshape(len(nv), -1)]) if nv else x for x, q in zip(A, na)]; F = np.vstack([keep, nf]) if nf else keep
    u = np.unique(F); m = np.full(len(V), -1); m[u] = np.arange(len(u)); return (V[u], m[F], *[x[u] for x in A])
def rims(F): # ふちの輪を、順に並べて返す
    e = np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); k = {tuple(x) for x in e}; nx = {a: b for a, b in e if (b, a) not in k}; o = []
    while nx: a = next(iter(nx)); l = [a]; b = nx.pop(a); [l.append(b) or (b := nx.pop(b)) for _ in iter(lambda: b != a and b in nx, False)]; o.append(l)
    return sorted(o, key=len, reverse=True)
normal = lambda V, F: trimesh.Trimesh(V, F, process=False).vertex_normals
# --- 首を落とす
n0, n1 = neck[0], neck[2]; ax = (n1 - n0) / np.linalg.norm(n1 - n0); at = n0 + (n1 - n0) * .62; wob = lambda v: .006 * np.sin(np.arctan2(v[:, 2] - at[2], v[:, 0]) * 3 + 1) + .003 * np.sin(np.arctan2(v[:, 2] - at[2], v[:, 0]) * 11)
V, F, W = cut(V, F, (V - at) @ ax - wob(V), W); tm = trimesh.graph.connected_components(F[:, [0, 1]]); c = max(trimesh.graph.connected_components(np.vstack([F[:, :2], F[:, 1:]])), key=len); u = np.zeros(len(V), bool); u[c] = True; F = F[u[F].all(1)]; V, F, W = cut(V, F, np.where(u, -1., 1.), W); print('体', len(V), len(F), V.min(0).round(2), V.max(0).round(2), f'{time.time() - t0:.0f}s')
# 布が乗るための体は、細かい凹凸をならしておく。服は体の線を拾わず、ゆったり落ちる
def flat(V, F, w, n):
    e = np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); e = np.vstack([e, e[:, ::-1]]); k = np.bincount(e[:, 0], minlength=len(V)).clip(1)[:, None]; V = V.copy()
    for _ in range(n): q = np.zeros_like(V); np.add.at(q, e[:, 0], V[e[:, 1]]); V += (q / k - V) * .6 * w
    return V
arm = W[:, [I['armL'], I['armR'], I['foreL'], I['foreR'], I['handL'], I['handR'], I['fingL'], I['fingR']]].sum(1)
body = flat(V, F, (np.clip((1.15 - V[:, 1]) / .07, 0, 1) * np.clip(1 - arm * 1.5, 0, 1))[:, None], 60)
# 胴と脚は、高さごとの輪郭をぴんと張った形（凸包）に置きかえる。布は、くぼみに落ちずに外側を渡る
from scipy.spatial import ConvexHull
from scipy.ndimage import gaussian_filter, map_coordinates
HY = np.linspace(.0, 1.16, 59); HA = np.linspace(-np.pi, np.pi, 97)[:-1]; HZ = .035; tor = V[arm < .3]; HR = np.zeros((59, 96))
for i, y in enumerate(HY):
    q = tor[np.abs(tor[:, 1] - max(y, .12)) < .03][:, [0, 2]] - [0, HZ]; hq = ConvexHull(q).equations; den = np.cos(HA)[:, None] * hq[:, 0] + np.sin(HA)[:, None] * hq[:, 1]; HR[i] = np.where(den > 1e-6, -hq[:, 2] / np.where(den > 1e-6, den, 1), 9).min(1)
for i in range(57, -1, -1): HR[i] = np.maximum(HR[i], HR[i + 1] - (.02 if HY[i] > .95 else .004)) # 張り出した所から下へ、ゆるやかに落ちる
HR = gaussian_filter(HR, (2.2, 2.2), mode=('nearest', 'wrap')); hull = lambda y, a: map_coordinates(HR, [np.clip(y / 1.16 * 58, 0, 58), (a + np.pi) / (2 * np.pi) * 96], order=1, mode='grid-wrap')
q = np.clip((1.13 - V[:, 1]) / .08, 0, 1) * np.clip(1 - arm * 2, 0, 1); a = np.arctan2(body[:, 2] - HZ, body[:, 0]); d = np.hypot(body[:, 0], body[:, 2] - HZ); d = d + (np.maximum(d, hull(V[:, 1], a)) - d) * q * (V[:, 1] > .9); body[:, 0] = np.cos(a) * d; body[:, 2] = HZ + np.sin(a) * d; bn = normal(body, F)
yy, aa = [x.ravel() for x in np.meshgrid(np.linspace(.02, 1.06, 90), np.linspace(-np.pi, np.pi, 161)[:-1], indexing='ij')]; q = hull(yy, aa) + .012 * np.clip((.95 - yy) / .1, 0, 1); gp = np.c_[np.cos(aa) * q, yy, HZ + np.sin(aa) * q]; gn = np.c_[np.cos(aa), 0 * aa, np.sin(aa)]; k = (V[:, 1] > 1.05) | (arm > .5); hp, hn_ = np.vstack([body[k], gp]), np.vstack([bn[k], gn]); solid = cKDTree(hp); tree = cKDTree(V)
al = np.zeros(len(V)) # 腕にそった長さ
for s in 'LR': a, b = P[I['arm' + s]], P[I['fore' + s]]; d = b - a; q = (V - a) @ d / (d @ d); m = (np.sign(V[:, 0]) == np.sign(a[0])) & (arm > .5); al[m] = q[m]
# --- 服。胸から腕の形をなぞった身ごろと、腰から下のスカートを、ゆるめの寸法でつないで落とす
crotch = P[I['legL']][1]; waist = 1.03; nb = n0 + np.array([0, .005, .02]); nl = lambda V: 1 - np.sqrt(((V[:, 0] - nb[0]) / .092) ** 2 + ((V[:, 1] - nb[1]) / .075) ** 2 + ((V[:, 2] - nb[2]) / .10) ** 2)
cv, cf, cw, ca = cut(body, F, nl(V), W, al); cv, cf, cw, ca = cut(cv, cf, ca.ravel() - .80, cw, ca); cv, cf, cw = cut(cv, cf, np.where(ca.ravel() > 0, -1, waist - cv[:, 1]), cw)
c = max(trimesh.graph.connected_components(np.vstack([cf[:, :2], cf[:, 1:]])), key=len); u = np.zeros(len(cv), bool); u[c] = True; cv, cf, cw = cut(cv, cf, np.where(u, -1., 1.), cw); r = [l for l in rims(cf) if abs(cv[l][:, 1].mean() - waist) < .01][0]; print('身ごろ', len(cv), 'ふち', [len(l) for l in rims(cf)][:5])
N = 300; ring = cv[r]; L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.vstack([ring, ring[:1]]), axis=0), axis=1))]; hem = .30; rows = 58; hgt = (waist - hem) / rows
# 身ごろを細かくしてから、腰の輪に合わせる
def plane(v, f): # 胸の前は、広い範囲の平均にして一枚の布にする（点の混みぐあいに引っぱられないよう、面積で重みづけ）
    fn = np.linalg.norm(np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]), axis=1); ar = sum(np.bincount(f[:, i], fn, len(v)) for i in range(3)); k = np.where((v[:, 2] > .02) & (np.abs(v[:, 0]) < .2) & (v[:, 1] > .9) & (v[:, 1] < 1.2) & (normal(v, f)[:, 2] > .1))[0]; c = np.where(chest(v) > 0)[0]; w = np.exp(-((v[c, None, :2] - v[None, k, :2]) ** 2).sum(2) / (2 * .024 ** 2)) * ar[k]; q = (w * v[k, 2]).sum(1) / w.sum(1); v = v.copy(); v[c, 2] += (q - v[c, 2]) * chest(v[c]); return v
chest = lambda v: np.clip((1.12 - v[:, 1]) / .04, 0, 1) * np.clip((v[:, 1] - waist - .002) / .01, 0, 1) * np.clip((v[:, 2] - .02) / .03, 0, 1) * np.clip((.15 - np.abs(v[:, 0])) / .03, 0, 1); cv = plane(cv, cf); cv += normal(cv, cf) * .012; cv, cf = trimesh.remesh.subdivide(cv, cf); cw = near_w(cv, cKDTree(body), W); r = [l for l in rims(cf) if abs(cv[l][:, 1].mean() - waist) < .02][0]; m = len(r); ctr = np.array([0, 0, cv[r][:, 2].mean()]); sk = []; cen = cv[r].mean(0)
d = cv[r] - [0, 0, HZ]; a = np.arctan2(d[:, 2], d[:, 0]); q0 = np.hypot(d[:, 0], d[:, 2]); cen = np.array([0, waist, HZ])
for j in range(1, rows + 1):
    y = waist - j * hgt; u = j / rows; e = np.maximum(q0, hull(np.full(m, y), a) + .014) + .03 * u; e *= 1 + u * (.07 * np.sin(a * 7 + 1.1 * np.sin(a * 2) + 1) + .045 * np.sin(a * 12 + 2 * np.sin(a) + 2)); sk.append(np.c_[np.cos(a) * e, np.full(m, y), HZ + np.sin(a) * e])
o = len(cv); cv = np.vstack([cv, *sk]); id = np.vstack([r, o + np.arange(m * rows).reshape(rows, m)]); a, b = id[:-1], id[1:]; a2, b2 = np.roll(a, -1, 1), np.roll(b, -1, 1); q1 = np.stack([a, a2, b], -1).reshape(-1, 3); q2 = np.stack([a2, b2, b], -1).reshape(-1, 3); v = cv[q1[0]]; nn = np.cross(v[1] - v[0], v[2] - v[0]); sf = np.vstack([q1, q2]); sf = sf if nn @ (v[0] - cen) > 0 else sf[:, ::-1]; cf = np.vstack([cf, sf]); print('布', len(cv), len(cf))
def edges(F): e = np.sort(np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1); return np.unique(e, axis=0)
E = edges(cf); rest = np.linalg.norm(cv[E[:, 0]] - cv[E[:, 1]], axis=1); up = (E < o).all(1); mid = cv[E].mean(1); u = np.clip((waist - mid[:, 1]) / (waist - hem), 0, 1); dv = cv[E[:, 0]] - cv[E[:, 1]]; hz = np.abs(dv[:, 1]) < .4 * rest; rest = rest * np.where(up, 1.05, np.where(hz, 1.03 + .05 * u, 1.0))
# 曲げにくさ: となりあう面の、向かいの点どうし
eo = {}; bend = []
for t in cf:
    for i in range(3): kx = (min(t[i], t[(i + 1) % 3]), max(t[i], t[(i + 1) % 3])); w = t[(i + 2) % 3]; bend.append((eo[kx], w)) if kx in eo else eo.__setitem__(kx, w)
bend = np.array(bend); bl = np.linalg.norm(cv[bend[:, 0]] - cv[bend[:, 1]], axis=1); C = np.vstack([E, bend]); RL = np.r_[rest, bl * 1.04]; ST = np.r_[np.full(len(E), .95), np.full(len(bend), .10)]
n = len(cv); deg = np.bincount(C.ravel(), minlength=n); top = [l for l in rims(cf) if cv[l][:, 1].mean() > P[I['chest']][1] + .05 and abs(cv[l][:, 0].mean()) < .05][0]; pin = np.zeros(n, bool); pin[top] = True
rm = cv[top]
for _ in range(30): rm = (np.roll(rm, 1, 0) + np.roll(rm, -1, 0) + 2 * rm) / 4
cv[top] = rm; print('えり', len(top)); X = cv + rng.normal(size=cv.shape) * .0015; Y = X.copy(); X0 = cv.copy(); w = np.where(pin, 0, 1.); wi = w[C]; ws = wi.sum(1).clip(1e-6); dt = 1 / 60; pull = coo_matrix((np.r_[-np.ones(len(C)), np.ones(len(C))], (np.r_[C[:, 0], C[:, 1]], np.r_[np.arange(len(C)), np.arange(len(C))])), shape=(n, len(C))).tocsr()
def hit(X): d, i = solid.query(X, workers=-1); e = ((X - hp[i]) * hn_[i]).sum(1); m = (e < .007) & (d < .09); m &= w > 0; X[m] += hn_[i[m]] * (.007 - e[m])[:, None]; return m
lim = (np.arange(1, rows + 1) * hgt * 1.035)[:, None]; steps = 110; IT = 22
for s in range(steps):
    v = (X - Y) * (.975 if s < steps * .7 else .90); Y = X.copy(); X = X + (v + [0, -9.8 * dt * dt * .55, 0]) * w[:, None]
    for i in range(IT):
        d = X[C[:, 1]] - X[C[:, 0]]; l = np.linalg.norm(d, axis=1).clip(1e-9); c = d * ((l - RL) / l * ST / ws)[:, None]; X -= (pull @ c) * (w / deg.clip(1) * 2.6)[:, None]
        if i % 6 == 5: # スカートは、腰からの長さより伸びない
            q = X[id[1:]]; o_ = X[id[0]][None]; d = q - o_; l = np.linalg.norm(d, axis=2); X[id[1:]] = o_ + d * np.minimum(1, lim / l.clip(1e-6))[..., None]
            d = X[:o] - X0[:o]; l = np.linalg.norm(d, axis=1); X[:o] = X0[:o] + d * np.minimum(1, .022 / l.clip(1e-6))[:, None] # 身ごろは、着たところから大きくずれない
        if i % 8 == 7: m = hit(X); Y[m] = X[m] - (X[m] - Y[m]) * .4
    if time.time() - t0 > 150: print('打ち切り', s); break
X = np.where(np.isfinite(X), X, cv); cv = X; hit(cv); cv = plane(cv, cf); cv = flat(cv, cf, np.exp(-((cv[:, 1] - waist + .008) / .022) ** 2)[:, None] * np.clip((.17 - np.abs(cv[:, 0])) / .03, 0, 1)[:, None], 60); cv = flat(cv, cf, .5, 3); print('布のすそ', cv[id[-1]][:, 1].min().round(3), cv[id[-1]][:, 1].max().round(3), '幅', np.ptp(cv[id[-1]], axis=0).round(2), f'{time.time() - t0:.0f}s')
# えりとそで口に、縁どりの布を縫いつける
for l in rims(cf):
    if len(l) < 20 or cv[l][:, 1].mean() < .5: continue
    c = cv[l]
    for _ in range(14): c = (np.roll(c, 1, 0) + np.roll(c, -1, 0) + 2 * c) / 4
    cv[l] = c; c = c[::2]; T = np.roll(c, -1, 0) - np.roll(c, 1, 0); T /= np.linalg.norm(T, axis=1, keepdims=True); O = c - c.mean(0); O -= (O * T).sum(1, keepdims=True) * T; O /= np.linalg.norm(O, axis=1, keepdims=True); U_ = np.cross(T, O); m_ = len(c); th = np.arange(8) / 8 * 2 * np.pi; t = (c[:, None] + O[:, None] * (np.cos(th) * .0042)[None, :, None] + U_[:, None] * (np.sin(th) * .0085)[None, :, None]).reshape(-1, 3); a = np.arange(m_ * 8).reshape(m_, 8); b = np.roll(a, -1, 0); a2, b2 = np.roll(a, -1, 1), np.roll(b, -1, 1); q = np.vstack([np.stack([a, b, a2], -1).reshape(-1, 3), np.stack([a2, b, b2], -1).reshape(-1, 3)]); nn = np.cross(t[q[0, 1]] - t[q[0, 0]], t[q[0, 2]] - t[q[0, 0]]); q = q if nn @ O[0] > 0 else q[:, ::-1]; cf = np.vstack([cf, q + len(cv)]); cv = np.vstack([cv, t])
n = len(cv)
# 服の重み: 身ごろは体から、スカートは腰と両足から、なめらかに
T0 = arm < .02; cw = np.vstack([cw[:o], near_w(cv[o:], cKDTree(V[T0]), W[T0])]); nt = id.max() + 1; cw[nt:] = cw[cKDTree(cv[:nt]).query(cv[nt:])[1]] # 身ごろの重みは着せる前の体から。スカートは腕に引っぱられない
e = edges(cf); k = np.bincount(e.ravel(), minlength=n).clip(1)[:, None]
for _ in range(14): q = np.zeros_like(cw); np.add.at(q, e[:, 0], cw[e[:, 1]]); np.add.at(q, e[:, 1], cw[e[:, 0]]); cw = (cw + q / k) / 2
y = cv[:, 1]; leg = np.clip((waist - .05 - y) / (waist - hem), 0, 1); ss = lambda x: (lambda t: t * t * (3 - 2 * t))(np.clip(x, 0, 1)); lx = ss(cv[:, 0] * np.sign(P[I['legL']][0]) / .34 + .5); Wk = np.zeros_like(cw); th = ss(leg * 1.25 - .2) * .85; kn = ss((P[I['shinL']][1] + .12 - y) / .35) * .8
Wk[:, 0] = 1 - th
for s, q in (('L', lx), ('R', 1 - lx)): Wk[:, I['leg' + s]] = th * q * (1 - kn); Wk[:, I['shin' + s]] = th * q * kn
f = ss((waist - .02 - y) / .10)[:, None] * (cw[:, [I['armL'], I['armR'], I['foreL'], I['foreR'], I['handL'], I['handR'], I['fingL'], I['fingR']]].sum(1) < .5)[:, None]; sk_ = (np.arange(n) >= o) & (np.arange(n) <= id.max()); f[sk_] = np.maximum(f[sk_], ss((waist - .1 - y[sk_]) / .2)[:, None]); f[~sk_ & (y > waist + .05)] = 0; cw = cw * (1 - f) + Wk * f
# --- 肌: 服から出ている所だけ
hid = np.zeros(len(V)); sv, sf_, sw, sa = V, F, W, al
nk = nl(V) + .22; keep = np.maximum.reduce([nk, np.where(arm > .5, al - .62, -1), (hem + .02 - V[:, 1]) * 8]); keep = np.where((arm < .5) & (V[:, 1] > hem + .02) & (nk < 0), -1, keep); sv, sf_, sw = cut(V, F, -keep, W); q = max([l for l in rims(sf_) if sv[l][:, 1].mean() > neck[0][1]], key=lambda l: sv[l][:, 1].mean())
# 首の断面: めくれた皮膚、暗い肉、背骨、のどの穴
rim = sv[q]
for _ in range(12): rim = (np.roll(rim, 1, 0) + np.roll(rim, -1, 0) + 2 * rim) / 4
sv[q] = rim; cc = rim.mean(0); m = len(q); base = len(sv); add, col, fl = [], [], []; e1 = np.cross(ax, [0, 0, 1.]); e1 /= np.linalg.norm(e1); e2 = np.cross(ax, e1); PR = [(1.0, .0055, 0), (.95, .008, .35), (.88, .002, .7), (.76, -.004, 1), (.60, -.001, 1), (.42, -.006, 1), (.22, -.004, 1), (.07, -.006, 1)]
for s, dy, fk in PR:
    p = cc + (rim - cc) * s; a = np.arctan2((p - cc) @ e2, (p - cc) @ e1); p = p + ax * (dy + (.0035 * np.sin(a * 7 + s * 9) + .0024 * np.sin(a * 17 + s * 31)) * (s < .9) + .0012 * np.sin(a * 9 + 2))[:, None] + rng.normal(size=p.shape) * .0007 * (s < .9); x, z = (p - cc)[:, 0], (p - cc)[:, 2]; sp = np.exp(-(((x) / .017) ** 2 + ((z + .018) / .015) ** 2) ** 2); tr = np.exp(-((x / .011) ** 2 + ((z - .027) / .009) ** 2) ** 2); p += ax * (sp * .012 - tr * .022)[:, None]; add.append(p); col.append(np.c_[np.full(m, fk), sp, tr])
sv = np.vstack([sv, *add, cc[None] - ax * .004]); sw = np.vstack([sw] + [sw[q]] * len(PR) + [sw[q].mean(0, keepdims=True)]); idr = [np.array(q)] + [base + i * m + np.arange(m) for i in range(len(PR))]; tip = len(sv) - 1
for a, b in zip(idr[:-1], idr[1:]): a2, b2 = np.roll(a, -1), np.roll(b, -1); fl += [np.c_[a, b, a2], np.c_[a2, b, b2]]
a = idr[-1]; fl.append(np.c_[a, np.full(m, tip), np.roll(a, -1)]); fl = np.vstack(fl); v = sv[fl[m * 4]]; fl = fl if np.cross(v[1] - v[0], v[2] - v[0]) @ ax > 0 else fl[:, ::-1]; sf_ = np.vstack([sf_, fl])
# --- 肌の色のもと [赤み, 陰, 肉, 骨]
info = np.zeros((len(sv), 4)); info[:, 1] = 1
for s in 'LR':
    for j, rr, k in (('fore', .055, .5), ('hand', .035, .35), ('fing', .032, .8), ('foot', .05, .4), ('toe', .035, .8)): info[:, 0] += k * np.exp(-((sv - P[I[j + s]]) ** 2).sum(1) / rr ** 2)
info[:, 0] += .7 * sw[:, [I['fingL'], I['fingR'], I['toeL'], I['toeR']]].sum(1); info[:base, 1] = 1; ct = cKDTree(cv); d, i = ct.query(sv); info[:, 1] = np.clip(.35 + d / .10, 0, 1); info[(sv - cc) @ ax > -.05, 1] = 1
info[base:base + m * len(PR), 2:4] = np.vstack(col)[:, :2]; info[base:base + m * len(PR), 1] *= 1 - .9 * np.vstack(col)[:, 2]; info[tip] = [0, 1, 1, .3]
# 爪: 指先の、甲の側
bn2 = normal(sv, sf_)
def curv(V, F, n): # くぼみの暗さ
    e = edges(F); a = np.zeros((len(V), 3)); np.add.at(a, e[:, 0], V[e[:, 1]]); np.add.at(a, e[:, 1], V[e[:, 0]]); k = np.bincount(e.ravel(), minlength=len(V)).clip(1); c = ((a / k[:, None] - V) * n).sum(1)
    for _ in range(3): s = np.bincount(e[:, 0], c[e[:, 1]], len(V)) + np.bincount(e[:, 1], c[e[:, 0]], len(V)); c = (c + s / k) / 2
    return c
c = curv(sv, sf_, bn2); info[:, 1] *= np.clip(1 - np.maximum(0, c) * 700, .35, 1); cn = normal(cv, cf); cc_ = curv(cv, cf, cn); cao = np.clip(1 - cc_ * 260, .45, 1.15); cao = (cao - .45) / .7
# --- 手: ひじから先だけの別の部品（右手。左は裏返す）
a, b = P[I['foreL']], P[I['handL']]; HV, HF, HW = loop(V, F, W, 1); hv, hf, hw = cut(HV, HF, np.where(HW[:, [I['foreL'], I['handL'], I['fingL']]].sum(1) > .5, .25 - (HV - a) @ (b - a) / ((b - a) @ (b - a)), 1.), HW); c = max(trimesh.graph.connected_components(np.vstack([hf[:, :2], hf[:, 1:]])), key=len); u = np.zeros(len(hv), bool); u[c] = True; hv, hf, hw = cut(hv, hf, np.where(u, -1., 1.), hw); hn = normal(hv, hf); hi = np.zeros((len(hv), 4)); hi[:, 0] = np.clip(.8 * hw[:, I['fingL']] + .5 * np.exp(-((hv - P[I['fingL']]) ** 2).sum(1) / .03 ** 2), 0, 1); hi[:, 1] = np.clip(1 - np.maximum(0, curv(hv, hf, hn)) * 700, .35, 1); print('手', len(hv), 'そで口から指先', np.ptp(hv, axis=0).round(2))
# --- 書き出し
data, acc = b'', {}
def put(k, a, t):
    global data
    a = np.ascontiguousarray(np.asarray(a).astype({'i2': '<i2', 'u1': 'u1', 'u2': '<u2'}[t])); acc[k] = [len(data), int(a.size), {'i2': 'int16', 'u1': 'uint8', 'u2': 'uint16'}[t]]; data += a.tobytes(); data += b'\0' * (-len(data) % 4)
def mesh(k, v, f, w, inf):
    assert len(v) < 65536; o = np.argsort(-w, 1)[:, :4]; q = np.take_along_axis(w, o, 1); q /= q.sum(1, keepdims=True); put(k + 'P', np.round(v * 16000), 'i2'); put(k + 'I', f, 'u2'); put(k + 'B', o, 'u1'); put(k + 'W', np.round(q * 255), 'u1'); put(k + 'C', np.clip(np.round(inf * 255), 0, 255), 'u1'); print(k, len(v), len(f))
mesh('skin', sv, sf_, sw, np.clip(info, 0, 1)); ci = np.zeros((n, 4)); ci[:, 0] = np.clip(cao, 0, 1); ci[:, 1] = np.clip((hem + .35 - cv[:, 1]) / .35, 0, 1); ci[:, 2] = np.clip(near_w(cv, tree, (np.linalg.norm(V - at, axis=1) < .13)[:, None] * 1.).ravel(), 0, 1); mesh('cloth', cv, cf, cw, ci); mesh('hand', hv, hf, hw, np.clip(hi, 0, 1))
json.dump({'q': 1 / 16000, 'bones': B, 'parent': PAR, 'pos': P.round(4).tolist(), 'neck': cc.round(4).tolist(), 'acc': acc, 'data': base64.b64encode(data).decode()}, open(f'{out}/body.json', 'w'), separators=(',', ':')); print(os.path.getsize(f'{out}/body.json') // 1024, 'KB', f'{time.time() - t0:.0f}s')
