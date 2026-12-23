import * as THREE from 'three';
// 画像ファイルを使わず、すべてcanvasで描く。
export function rng(seed) { return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function canvasTex(w, h, draw, repeat = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
function speckle(g, w, h, n, a, r = rng(7)) {
  for (let i = 0; i < n; i++) { g.fillStyle = r() < .5 ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a})`; g.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3); }
}
export const tex = {
  tile: () => canvasTex(256, 256, (g, w) => {
    g.fillStyle = '#b9cfd0'; g.fillRect(0, 0, w, w); const r = rng(3), s = w / 8;
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const v = 236 + r() * 16 | 0; g.fillStyle = `rgb(${v - 5},${v},${v - 1})`; g.fillRect(i * s + 1.5, j * s + 1.5, s - 3, s - 3); }
  }),
  aqua: () => canvasTex(256, 256, (g, w) => {
    g.fillStyle = '#d6f3f0'; g.fillRect(0, 0, w, w); const r = rng(5), s = w / 8;
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { g.fillStyle = `hsl(${178 + r() * 8},52%,${70 + r() * 8}%)`; g.fillRect(i * s + 1.5, j * s + 1.5, s - 3, s - 3); }
  }),
  grass: () => canvasTex(512, 512, (g, w) => {
    g.fillStyle = '#69b545'; g.fillRect(0, 0, w, w); const r = rng(11);
    for (let i = 0; i < 9000; i++) { g.strokeStyle = `hsla(${88 + r() * 26},${48 + r() * 20}%,${34 + r() * 24}%,.5)`; const x = r() * w, y = r() * w; g.beginPath(); g.moveTo(x, y); g.lineTo(x + r() * 6 - 3, y - 4 - r() * 8); g.stroke(); }
  }),
  wallpaper: () => canvasTex(256, 256, (g, w) => {
    g.fillStyle = '#ecd98a'; g.fillRect(0, 0, w, w); g.fillStyle = '#e2ca72';
    for (let i = 0; i < 8; i += 2) g.fillRect(i * 32, 0, 32, w);
    g.fillStyle = 'rgba(190,140,60,.35)';
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = i * 64 + 48, y = j * 64 + (i % 2 ? 48 : 16); for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(x + Math.cos(k * 1.257) * 6, y + Math.sin(k * 1.257) * 6, 4, 0, 7); g.fill(); } }
    speckle(g, w, w, 500, .03);
  }),
  carpet: () => canvasTex(256, 256, (g, w) => {
    g.fillStyle = '#b4566a'; g.fillRect(0, 0, w, w); g.strokeStyle = '#d98a86'; g.lineWidth = 7;
    for (let i = 0; i <= 2; i++) for (let j = 0; j <= 2; j++) for (const q of [46, 24]) { g.beginPath(); g.arc(i * 128, j * 128, q, 0, 7); g.stroke(); }
    g.fillStyle = '#ecc6a0'; for (const [x, y] of [[64, 64], [192, 64], [64, 192], [192, 192]]) { g.beginPath(); g.arc(x, y, 12, 0, 7); g.fill(); }
    speckle(g, w, w, 5000, .05);
  }),
  ceiling: () => canvasTex(256, 256, (g, w) => { g.fillStyle = '#f0ead6'; g.fillRect(0, 0, w, w); speckle(g, w, w, 1800, .06); g.strokeStyle = '#c9c1a6'; g.lineWidth = 4; g.strokeRect(0, 0, 128, 128); g.strokeRect(128, 128, 128, 128); g.strokeRect(0, 0, w, w); }),
  rubber: () => canvasTex(512, 512, (g, w) => {
    const c = ['#ffc4d8', '#fff1b8', '#bfe6f7', '#d9c9f5'], s = w / 4;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = c[(i + j * 2 + (j >> 1)) % 4]; g.fillRect(i * s, j * s, s, s); }
    speckle(g, w, w, 9000, .05);
  }),
  siding: () => canvasTex(128, 128, (g, w) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, w); for (let i = 0; i < 8; i++) { g.fillStyle = 'rgba(70,60,90,.22)'; g.fillRect(0, i * 16 + 13, w, 3); } }),
  shingle: () => canvasTex(128, 128, (g, w) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, w); const r = rng(2); for (let j = 0; j < 8; j++) for (let i = -1; i < 5; i++) { g.fillStyle = `rgba(40,30,60,${.08 + r() * .2})`; g.fillRect(i * 32 + (j % 2) * 16 + 1, j * 16 + 1, 30, 14); } }),
  road: () => canvasTex(256, 256, (g, w) => { g.fillStyle = '#9a9aa8'; g.fillRect(0, 0, w, w); speckle(g, w, w, 7000, .07); }),
};

// 「ともだち」の顔。0:無関心 1:気づいた 2:発見
export function faceTex(kind) {
  return canvasTex(512, 512, (g) => {
    g.lineCap = 'round'; g.strokeStyle = g.fillStyle = '#17131c';
    const eye = (x) => {
      if (kind === 0) { g.lineWidth = 15; g.beginPath(); g.arc(x, 215, 38, Math.PI * 1.12, Math.PI * 1.88); g.stroke(); }
      else if (kind === 1) { g.beginPath(); g.ellipse(x, 200, 25, 33, 0, 0, 7); g.fill(); }
      else { g.beginPath(); g.ellipse(x, 175, 66, 82, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, 178, 13, 0, 7); g.fill(); g.fillStyle = '#17131c'; }
    };
    eye(160); eye(352);
    if (kind < 2) {
      g.lineWidth = 13; g.beginPath(); g.arc(256, 235, 105, Math.PI * .2, Math.PI * .8); g.stroke();
      g.fillStyle = 'rgba(255,120,140,.42)'; for (const x of [95, 417]) { g.beginPath(); g.ellipse(x, 285, 42, 26, 0, 0, 7); g.fill(); }
    } else {
      g.beginPath(); g.moveTo(70, 285); g.quadraticCurveTo(256, 345, 442, 285); g.quadraticCurveTo(425, 505, 256, 508); g.quadraticCurveTo(87, 505, 70, 285); g.fill();
      g.fillStyle = '#f6efe2';
      for (let i = 0; i < 11; i++) { const t = (i + .5) / 11, x = 78 + t * 356, y = 288 + Math.sin(t * Math.PI) * 28; g.beginPath(); g.roundRect(x - 14, y, 28, 40, 9); g.fill(); }
    }
  }, false);
}
export function eyeTex(open) {
  return canvasTex(512, 256, (g) => {
    const h = 6 + open * 100;
    g.beginPath(); g.moveTo(20, 128); g.quadraticCurveTo(256, 128 - h * 2, 492, 128); g.quadraticCurveTo(256, 128 + h * 2, 20, 128); g.closePath();
    g.save(); g.fillStyle = 'rgba(255,255,255,.95)'; g.fill(); g.clip();
    const q = g.createRadialGradient(256, 128, 20, 256, 128, 88); q.addColorStop(0, '#3e7fc2'); q.addColorStop(.75, '#8fd0ee'); q.addColorStop(1, '#2c5f96');
    g.fillStyle = q; g.beginPath(); g.arc(256, 128, 86, 0, 7); g.fill(); g.fillStyle = '#0d0f1c'; g.beginPath(); g.arc(256, 128, 38, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(280, 102, 13, 0, 7); g.fill(); g.restore();
    g.strokeStyle = '#5b6d9a'; g.lineWidth = 6; g.stroke();
  }, false);
}
export const glowTex = () => canvasTex(128, 128, (g) => { const q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(.25, 'rgba(255,250,210,.55)'); q.addColorStop(1, 'rgba(255,240,200,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); }, false);
