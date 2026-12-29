import * as THREE from 'three';

const cache = new Map();

function wrapText(g, text, x, y, maxWidth, lineHeight) {
  const chars = [...(text || '')];
  let line = '', cy = y;
  for (const ch of chars) {
    if (g.measureText(line + ch).width > maxWidth) { g.fillText(line, x, cy); line = ch; cy += lineHeight; }
    else line += ch;
  }
  if (line) g.fillText(line, x, cy);
  return cy;
}

export function getPageTexture(chapter, side, stamped) {
  const key = `${chapter.id}-${side}-${stamped ? 1 : 0}`;
  if (cache.has(key)) return cache.get(key);

  const W = 1024, H = 1344;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');

  const bg = g.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#F8EDD6');
  bg.addColorStop(0.55, '#F2E3C5');
  bg.addColorStop(1, '#E7D3AE');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);

  for (let i = 0; i < 9000; i++) {
    g.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,.06)' : 'rgba(100,72,40,.045)';
    g.fillRect(Math.random() * W, Math.random() * H, 1.6, 1.6);
  }

  const vg = g.createRadialGradient(W / 2, H / 2, H * 0.28, W / 2, H / 2, H * 0.72);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(92,64,32,.16)');
  g.fillStyle = vg;
  g.fillRect(0, 0, W, H);

  g.strokeStyle = 'rgba(154,111,62,.55)'; g.lineWidth = 5;
  g.strokeRect(46, 46, W - 92, H - 92);
  g.strokeStyle = 'rgba(154,111,62,.28)'; g.lineWidth = 2;
  g.strokeRect(64, 64, W - 128, H - 128);

  g.fillStyle = 'rgba(180,132,72,.7)'; g.font = '32px serif'; g.textAlign = 'center';
  g.fillText('✦', 96, 118);
  g.fillText('✦', W - 96, H - 86);

  g.fillStyle = 'rgba(135,95,52,.75)';
  g.font = '24px "PingFang SC","Microsoft YaHei",sans-serif';
  g.fillText(side === 'left' ? 'A LITTLE LIGHT FOR YOU' : 'FIVE CATS · 2027', W / 2, 140);

  g.fillStyle = '#463323';
  g.font = '700 64px "LXGW WenKai","Kaiti SC","STKaiti",serif';
  const title = side === 'left' ? chapter.title : (chapter.subtitle || '');
  const lines = [];
  let cur = '';
  for (const ch of [...title]) {
    if (g.measureText(cur + ch).width > 820) { lines.push(cur); cur = ch; }
    else cur += ch;
  }
  if (cur) lines.push(cur);
  let ty = 240;
  lines.forEach((ln, i) => g.fillText(ln, W / 2, ty + i * 82));
  ty += lines.length * 82 + 30;

  g.strokeStyle = 'rgba(160,118,68,.42)'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(W * 0.25, ty); g.lineTo(W * 0.75, ty); g.stroke();
  ty += 70;

  g.fillStyle = '#5A4633';
  g.font = '400 36px "LXGW WenKai","Kaiti SC","STKaiti",serif';
  const body = side === 'left' ? (chapter.pageLeft || '') : (chapter.pageRight || '');
  ty = wrapText(g, body, W / 2, ty, 760, 60);

  // 底部夜色 + 小月亮
  g.save();
  g.globalAlpha = 0.22;
  const grad = g.createLinearGradient(0, H - 320, 0, H);
  grad.addColorStop(0, 'rgba(30,55,95,0)');
  grad.addColorStop(1, 'rgba(25,48,86,.9)');
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(0, H); g.lineTo(0, H - 190);
  g.quadraticCurveTo(W * 0.28, H - 270, W * 0.52, H - 180);
  g.quadraticCurveTo(W * 0.78, H - 250, W, H - 170);
  g.lineTo(W, H); g.closePath(); g.fill();

  g.fillStyle = 'rgba(255,224,155,.7)';
  g.beginPath(); g.arc(W * 0.76, H - 250, 44, 0, Math.PI * 2); g.fill();
  g.globalCompositeOperation = 'destination-out';
  g.beginPath(); g.arc(W * 0.79, H - 265, 40, 0, Math.PI * 2); g.fill();
  g.globalCompositeOperation = 'source-over';
  g.restore();

  if (stamped) {
    g.save();
    g.translate(W - 190, H - 190); g.rotate(-0.18);
    g.strokeStyle = 'rgba(186,96,64,.72)';
    g.fillStyle = 'rgba(186,96,64,.72)';
    g.lineWidth = 6;
    g.beginPath(); g.arc(0, 0, 76, 0, Math.PI * 2); g.stroke();
    g.font = '700 32px "LXGW WenKai","Kaiti SC",serif';
    g.textAlign = 'center';
    g.fillText('已点亮', 0, 10);
    g.restore();
  }

  g.fillStyle = 'rgba(120,86,48,.7)';
  g.font = '24px serif'; g.textAlign = 'center';
  g.fillText(side === 'left' ? '—  ·  —' : '2027', W / 2, H - 76);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  cache.set(key, tex);
  return tex;
}