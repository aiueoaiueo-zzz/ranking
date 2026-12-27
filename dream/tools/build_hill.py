"""丘の寝顔。ICT-FaceKit（MIT）の頭部を変形し、assets/hill.json に書き出す。はれぼったい、ふとった大人の寝顔。
big: 丘そのもの / tiny: まわりの小さな顔。J: あくび、E: 目を開く
usage: build_hill.py <ict-facekit/FaceXModel>"""
from build_snow import *
def nemuri(P):
    P = P.copy(); P[:, 0] *= 1.10
    P = push(P, (4.6, -2.6, 8.2), (2.6, 2.8, 3.0), (.9, -.7, 1.0)); P = push(P, (3.1, 3.9, 10.0), (2.0, 1.2, 1.6), (0, -.1, .75)); P = push(P, (3.1, 1.9, 9.8), (1.9, .8, 1.5), (0, -.2, .45))  # ふくれた頬、はれたまぶた
    P = push(P, (0, 1.0, 12.4), (1.9, 1.7, 1.8), (0, -.2, -.35), 0); P = push(P, (1.5, -.6, 11), (1, .9, 1.1), (.4, 0, .1)); P = push(P, (0, -3.4, 11.4), (2.4, 1.3, 1.8), (0, -.1, .5), 0); P = push(P, (0, -9.4, 8), (3.4, 1.8, 3), (0, -.7, .9), 0); return P
def crease(P):
    x, y, z = P.T; ax = abs(x); return .55 * wrinkle(P) - .10 * np.exp(-((y - 5.3 + .12 * (ax - 3.2) ** 2) / .16) ** 2) * ss((5 - ax) / 1) * ss((ax - 1.2) / .8) * ss((z - 5) / 2)
rest, moves = mix(eyeBlink=1.0, jawOpen=.10, mouthLowerDown=.05), {'J': mix(jawOpen=1.35, mouthFunnel=.45, browInnerUp=.9, cheekSquint=.6, noseSneer=.3), 'E': mix(eyeBlink=-1.0, eyeWide=.9)}
face('big', nemuri, rest, 17000, -11.5, moves, crease, 1, 1800); face('tiny', nemuri, rest, 5200, -11.5, moves, crease, 0, 700)
json.dump({'q': 1 / 8000, 'acc': acc, 'eyes': eyes, 'data': base64.b64encode(bytes(blob)).decode()}, open(f'{out}/hill.json', 'w')); print(len(blob) // 1024, 'KB')
