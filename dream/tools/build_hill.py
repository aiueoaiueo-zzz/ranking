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
    P = push(P, (4.4, .5, 8.4), (1.5, 1.1, 2.), (.15, .15, .55))                                                                                # 張った頬骨
    lo = ss((-1.5 - P[:, 1]) / 6) * ss((P[:, 1] + 11) / 3); P[:, 0] *= 1 - .13 * lo; P[:, 1] += .3 * ss((-5 - P[:, 1]) / 3) * ss((P[:, 2] - 4) / 4)  # 細いあご
    w = G(P, (0, .2, 12.4), (2.3, 2.6, 2.6)); P[:, 0] *= 1 - .30 * w; P[:, 2] -= .35 * G(P, (0, .2, 13), (1.6, 1.4, 1.6))                          # 細い鼻
    # 彫りを深く: せり出した眉の骨、落ちくぼんだ目、こけた頬とこめかみ、深いほうれい線
    P = push(P, (2.7, 5.9, 10.4), (2.6, .85, 2.2), (0, -.25, .55)); P = push(P, (0, 5.6, 11.4), (1.2, 1.0, 2.), (0, -.1, .30), 0)
    P = push(P, (2.9, 3.6, 9.6), (2.3, 1.7, 2.4), (0, 0, -1.25)); P = push(P, (1.35, 3.7, 9.8), (.8, 1.1, 1.8), (0, 0, -.7))
    P = push(P, (4.3, -3.0, 8.2), (1.5, 2.3, 2.6), (-.6, 0, -.75)); P = push(P, (6.4, 4.6, 6.0), (1.6, 2.4, 2.8), (-.6, 0, -.3)); P = push(P, (2.55, -1.6, 10.4), (.42, 1.7, 1.5), (0, 0, -.22))
    P = push(P, (2.7, -1.6, 10.2), (.5, 1.8, 1.4), (0, 0, -.08))
    # 真顔: 口のはしを下げ、くちびるを薄く、まっすぐに
    P = push(P, (2.35, -3.6, 10.4), (.95, .9, 1.4), (.28, -.50, -.05)); P = push(P, (0, -3.2, 11.6), (1.5, .45, 1.2), (0, .10, -.28), 0); P = push(P, (0, -4.5, 11.4), (1.6, .5, 1.2), (0, 0, -.34), 0); return P
rest, moves = ID + mix(eyeBlink=1.08, mouthFrown=.30, mouthStretch=.30), {'J': mix(jawOpen=1.15, mouthFunnel=.25), 'E': mix(eyeBlink=-1.08, eyeWide=.45)}
face('big', onna, rest, 17000, -11.5, moves, None, 1, 1800); face('tiny', onna, rest, 5200, -11.5, moves, None, 0, 700);
for k in ('bigF', 'tinyF'): o, n, _ = acc[k]; blob[o + 1:o + n:4] = bytes(n // 4)  # くちびるの赤みは塗らない
json.dump({'q': 1 / 8000, 'acc': acc, 'eyes': eyes, 'data': base64.b64encode(bytes(blob)).decode()}, open(f'{out}/hill.json', 'w')); print(len(blob) // 1024, 'KB')
