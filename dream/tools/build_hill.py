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
    # 彫りを深く: 肉はそのまま、骨の高低差をつける。高い鼻すじ、せり出した眉の骨、奥まった目もと、はっきりした頬骨・くちびる・あご
    P = push(P, (0, 3.6, 11.2), (.75, 2.0, 1.8), (0, 0, 1.15), 0); P = push(P, (0, 1.2, 12.6), (.7, 1.5, 1.6), (0, .1, .75), 0)                    # 鼻すじ
    w = G(P, (0, -.2, 12.4), (2.3, 1.5, 2.6)); P[:, 0] *= 1 - .20 * w                                                                            # 小鼻
    P = push(P, (2.7, 5.7, 10.4), (2.7, .9, 2.2), (0, -.30, .95)); P = push(P, (0, 5.5, 11.4), (1.1, .9, 2.), (0, 0, .35), 0)                       # 眉の骨
    P = push(P, (2.9, 3.7, 9.6), (2.3, 1.5, 2.4), (0, 0, -1.15)); P = push(P, (1.45, 3.7, 9.8), (.75, 1.1, 1.8), (0, 0, -1.1))                      # 目もと、目がしら
    P = push(P, (4.7, .9, 8.2), (1.7, 1.1, 2.), (.20, .10, .60)); P = push(P, (4.4, -2.6, 8.), (1.9, 1.8, 2.6), (.22, 0, .38))                      # 頬骨と、肉のある頬
    P = push(P, (0, -7.6, 10.), (1.7, 1.2, 2.), (0, 0, .70), 0); P = push(P, (0, -5.7, 11.), (1.7, .55, 1.4), (0, 0, -.45), 0)                      # あご先と、下くちびるの下のくぼみ
    P = push(P, (0, -1.95, 11.9), (.35, .7, 1.3), (0, 0, -.30), 0); P = push(P, (6.0, -5.6, 3.6), (1.8, 1.8, 2.6), (.35, 0, .1))                    # 人中、えら
    # 真顔: 口のはしを下げ、まっすぐに
    P = push(P, (2.35, -3.6, 10.4), (.95, .9, 1.4), (.18, -.50, -.10)); return P
rest, moves = ID + mix(eyeBlink=1.08, mouthFrown=.30, mouthStretch=.30), {'J': mix(jawOpen=1.15, mouthFunnel=.25), 'E': mix(eyeBlink=-1.08, eyeWide=.45)}
face('big', onna, rest, 17000, -11.5, moves, None, 1, 1800); face('tiny', onna, rest, 5200, -11.5, moves, None, 0, 700);
for k in ('bigF', 'tinyF'): o, n, _ = acc[k]; blob[o + 1:o + n:4] = bytes(n // 4)  # くちびるの赤みは塗らない
json.dump({'q': 1 / 8000, 'acc': acc, 'eyes': eyes, 'data': base64.b64encode(bytes(blob)).decode()}, open(f'{out}/hill.json', 'w')); print(len(blob) // 1024, 'KB')
