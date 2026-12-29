"""丘の寝顔。ICT-FaceKit（MIT）の頭部と個人差の成分から、ヨーロッパ系の若い女性の顔を作り、assets/hill.json に書き出す。
化粧、眉、まつげ、髪はつけない。骨格と素の肌だけ。
big: 丘そのもの / tiny: まわりの小さな顔。J: あくび、E: 目を開く
usage: build_hill.py <ict-facekit/FaceXModel>"""
import build_snow as B
from build_snow import *
who = {0: 2.3, 1: -1.4, 2: -.8, 6: .6, 5: .8}; ID = np.zeros_like(V)
for i, w in who.items(): ID += w * (load(f'identity{i:03d}')[:len(V)] - V)
def onna(P):
    P = P.copy()
    for s in (-1, 1): c = np.array([s * 3.15, 3.5, 9.]); w = G(P, c, (2.2, 1.7, 2.4))[:, None]; P = P + (P - c) * w * np.array([-.14, -.16, -.04])  # 目は小さく
    P = push(P, (1.1, -3.15, 11.2), (1.1, .55, 1.2), (0, .10, .30)); P = push(P, (0, -4.3, 11), (1.6, .6, 1.2), (0, -.08, .36), 0)                       # 唇
    P = push(P, (4.4, .4, 8.4), (1.5, 1.2, 2.), (.08, .1, .2))
    P = push(P, (2.6, 5.6, 10.2), (2.6, 1.1, 1.8), (0, .1, -.45)); P = push(P, (0, 5.4, 11), (1.6, 1.4, 1.6), (0, 0, -.3), 0)  # 眉の骨をなだらかに
    lo = ss((-1.5 - P[:, 1]) / 6) * ss((P[:, 1] + 11) / 3); P[:, 0] *= 1 - .13 * lo; P = push(P, (5.2, -4.6, 5.6), (2., 2.4, 3.), (-.6, .2, 0)); P[:, 1] += .55 * ss((-5 - P[:, 1]) / 3) * ss((P[:, 2] - 4) / 4)  # 細く短いあご
    w = G(P, (0, .2, 12.4), (2.3, 2.6, 2.6)); P[:, 0] *= 1 - .27 * w; P[:, 2] -= .75 * G(P, (0, .2, 13), (1.6, 1.4, 1.6)); return P                               # 頬骨、小鼻
rest, moves = ID + mix(eyeBlink=1.0, jawOpen=.02), {'J': mix(jawOpen=.95, mouthFunnel=.55, browInnerUp=.8, cheekSquint=.3), 'E': mix(eyeBlink=-1.0, eyeWide=.35)}
face('big', onna, rest, 17000, -11.5, moves, None, 1, 1800); face('tiny', onna, rest, 5200, -11.5, moves, None, 0, 700);
for k in ('bigF', 'tinyF'): o, n, _ = acc[k]; blob[o + 1:o + n:4] = bytes(n // 4)  # くちびるの赤みは塗らない
json.dump({'q': 1 / 8000, 'acc': acc, 'eyes': eyes, 'data': base64.b64encode(bytes(blob)).decode()}, open(f'{out}/hill.json', 'w')); print(len(blob) // 1024, 'KB')
