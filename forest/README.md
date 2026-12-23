# 森の試作

霧の森の道と、首の長い巨大な顔。リアル路線の質感と怖さを確かめるための1場面。リポジトリ直下で `python3 -m http.server 8000` を実行し、`/forest/` を開く。

- `sleeper.js` 顔のふるまい（眠る → 薄目 → 振り向く → 首をのばす → 見つめる → 笑う / 襲う）
- `scenery.js` 森（84mで繰り返し、終わらない） / `assets.js` 素材と石膏肌 / `post.js` 映画風の映像処理 / `sound.js` 音の合成
- `tools/` 素材の生成スクリプト

## 素材

- 頭部: [ICT-FaceKit](https://github.com/USC-ICT/ICT-FaceKit)（MIT）を変形
- 木・樹皮・葉・地面: [ez-tree](https://github.com/dgreenheck/ez-tree) 1.1.0（MIT。樹皮の一部は Poly Haven / TextureCan 由来）
- three.js 0.180.0（MIT） / 石膏・シダ・音: 自作
