"""ez-tree（MIT）の木・写真テクスチャを軽量化してまとめる。usage: build_env.py <ez-tree/src> <木のjson/pngの場所> <出力先>"""
import sys, json, numpy as np
from PIL import Image
src, tr, out = sys.argv[1:4]; blob, meta = bytearray(), {}
def put(name, p, n, u, i):
    m = {}
    for k, a, t in (('position', p, 'f4'), ('normal', np.clip(np.round(np.array(n) * 127), -127, 127), 'i1'), ('uv', u, 'f4'), ('index', i, 'u4')):
        a = np.asarray(a).reshape(-1).astype(t)
        if k == 'index' and a.max() < 65535: a = a.astype('u2')
        while len(blob) % 4: blob.append(0)
        m[k] = [len(blob), int(a.size), a.dtype.name]; blob.extend(a.tobytes())
    meta[name] = m
for t in ('ps', 'b1'):
    d = json.load(open(f'{tr}/{t}.json')); h = d['box'][1]['y']
    for part, k in (('br', 'bark'), ('lf', 'leaf')): q = d[part]; put(f'{t}_{k}', np.array(q['p']) / h, q['n'], q['u'], q['i'])
import base64; json.dump({'acc': meta, 'data': base64.b64encode(bytes(blob)).decode()}, open(f'{out}/env.json', 'w'))
for a, b, s in (('lib/assets/bark/pine_color_1k.jpg', 'pine.jpg', 512), ('lib/assets/bark/oak_color_1k.jpg', 'oak.jpg', 1024), ('lib/assets/bark/oak_normal_1k.jpg', 'oak_n.jpg', 1024), ('app/public/dirt_color.jpg', 'dirt.jpg', 1024), ('app/public/dirt_normal.jpg', 'dirt_n.jpg', 1024), ('app/public/grass.jpg', 'grass.jpg', 1024)): Image.open(f'{src}/{a}').convert('RGB').resize((s, s), Image.LANCZOS).save(f'{out}/{b}', quality=82)
def bleed(im):
    a = np.array(im.convert('RGBA')); m = a[..., 3] > 40; a[..., :3][~m] = a[..., :3][m].mean(0); return Image.fromarray(a)
for n in ('pine', 'ash'): bleed(Image.open(f'{src}/lib/assets/leaves/{n}_color.png').resize((512, 512), Image.LANCZOS)).save(f'{out}/leaf_{n}.webp', quality=82)
at = Image.new('RGBA', (2048, 1024))   # 遠景の木 4種
for i, n in enumerate(('pm', 'ps', 'pl', 'am')): at.paste(bleed(Image.open(f'{tr}/{n}.png').resize((512, 1024), Image.LANCZOS)), (i * 512, 0))
at.save(f'{out}/far.webp', quality=80); print(len(blob) // 1024, 'KB', list(meta))
