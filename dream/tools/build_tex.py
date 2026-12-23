"""石膏肌とシダのテクスチャを生成。usage: build_tex.py <出力先>"""
import sys, numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter as G, distance_transform_edt
from scipy.spatial import cKDTree
out = sys.argv[1]; n = 1024; r = np.random.default_rng(5)
nz = lambda s: (lambda a: (a - a.mean()) / a.std())(G(r.normal(size=(n, n)), s, mode='wrap'))
yy, xx = np.mgrid[0:n, 0:n]
def cells(k, warp, amp):
    p = r.random((k, 2)) * n; w1, w2 = nz(warp) * amp, nz(warp) * amp
    d, _ = cKDTree(p, boxsize=n).query(np.stack([(yy + w1) % n, (xx + w2) % n], -1).reshape(-1, 2), k=2); return (d[:, 1] - d[:, 0]).reshape(n, n)
crack = np.exp(-(cells(26, 14, 16) / 2.0) ** 2) * np.clip(nz(70) * .9 + .1, 0, 1); fine = np.exp(-(cells(420, 6, 5) / 1.3) ** 2) * np.clip(nz(50) * .8 - .1, 0, 1)
pits = np.clip(nz(2.2) - 2.1, 0, 1); chip = np.clip((nz(26) + .35 * nz(5) - 1.55) * 5, 0, 1)
h = nz(1.2) * .05 + nz(5) * .16 + nz(18) * .5 - crack * 2.6 - fine * .8 - pits * 1.4 - chip * 1.1
dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)); dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)); k = 1.5
N = np.stack([-dx * k, dy * k, np.ones_like(h)], -1); N /= np.linalg.norm(N, axis=-1, keepdims=True)
Image.fromarray(((N * .5 + .5) * 255).astype('u1')).save(f'{out}/plaster_n.jpg', quality=88)
# R:明るさムラ G:汚れ・ひび B:粗さ
v = np.clip(.72 + nz(60) * .07 + nz(12) * .035 + nz(2) * .02 - crack * .45 - fine * .2 - pits * .25 - chip * .16, 0, 1); d = np.clip(.4 + nz(80) * .2 + nz(9) * .13 + crack * .5 + chip * .3, 0, 1); q = np.clip(.62 + nz(30) * .09 - nz(3) * .03 + chip * .2, 0, 1)
Image.fromarray((np.stack([v, d, q], -1) * 255).astype('u1')).save(f'{out}/plaster.jpg', quality=86)
# シダの葉
W, H = 512, 1024; S = 2; im = Image.new('RGBA', (W * S, H * S), (54, 78, 34, 0)); g = ImageDraw.Draw(im)
for i in range(46):
    t = i / 46; y = (H - 30 - t * (H - 60)) * S; L = (np.sin(min(1, t * 1.25 + .14) * np.pi * .94) ** .8) * 225 * S + 6
    for s in (-1, 1):
        a = .28 + t * .55 + r.normal() * .05; c, si = np.cos(a), np.sin(a); m = 22
        for j in range(m):
            u = j / m; px = W * S / 2 + s * L * u * c; py = y - L * u * si + u * u * L * .22; l = L * .125 * (1 - u) ** .7 + 3; b = 78 + int(r.normal() * 9 + 22 * t); col = (int(b * .74), b, int(b * .42), 255)
            for q in (-1, 1): e = (px + s * l * .55 * c + q * l * .2, py + q * l - l * .3); g.polygon([(px - s * 3 * S, py), (px + s * l * .15, py + q * l * .55), e, (px + s * l * .5, py + q * l * .3), (px + s * 4 * S, py)], fill=col)
        g.line([(W * S / 2, y), (W * S / 2 + s * L * .97 * c, y - L * .97 * si + L * .21)], fill=(98, 104, 52, 255), width=3)
g.line([(W * S / 2, H * S), (W * S / 2, 30 * S)], fill=(92, 78, 44, 255), width=8); im = im.resize((W, H), Image.LANCZOS)
a = np.array(im); a[..., :3][a[..., 3] < 8] = (58, 82, 36); Image.fromarray(a).save(f'{out}/fern.webp', quality=86)

# 粗い布（麻袋・コート・シーツ共用）。明るさは中間なので色は材質側でつける
m = 512; yy, xx = np.mgrid[0:m, 0:m]; T = 64; nz2 = lambda s: (lambda a: (a - a.mean()) / a.std())(G(r.normal(size=(m, m)), s, mode='wrap'))
wx, wy = nz2(9) * 1.1, nz2(9) * 1.1; a, b = np.sin((xx + wx) / m * T * 2 * np.pi), np.sin((yy + wy) / m * T * 2 * np.pi); chk = np.sin((xx + wx) / m * T * np.pi) * np.sin((yy + wy) / m * T * np.pi)
h = np.where(chk > 0, np.abs(a) ** .6, np.abs(b) ** .6) * (1 + .25 * nz2(3)) + .5 * nz2(22)
dx, dy = np.roll(h, -1, 1) - np.roll(h, 1, 1), np.roll(h, -1, 0) - np.roll(h, 1, 0); q = np.stack([-dx * .55, dy * .55, np.ones_like(h)], -1); q /= np.linalg.norm(q, axis=-1, keepdims=True); Image.fromarray(((q * .5 + .5) * 255).astype('u1')).save(f'{out}/cloth_n.jpg', quality=86)
v = np.clip(.62 + .12 * h - .06 + nz2(40) * .07 + nz2(6) * .03, 0, 1); d = np.clip(.35 + nz2(48) * .2 + nz2(7) * .1, 0, 1); Image.fromarray((np.stack([v, d, v * 0 + .85], -1) * 255).astype('u1')).save(f'{out}/cloth.jpg', quality=86)
