import * as THREE from 'three';
import { makePaperMaterial } from '../lib.js';

export class BaseChapter {
  constructor(data, index, ctx) {
    this.data = data;
    this.index = index;
    this.ctx = ctx;
    this.group = new THREE.Group();
    this.group.name = `chapter-${data.id}`;
    this.group.position.y = 0.585;
    this.completionPending = false;
    this._fold = 0;
  }
  init() { }
  update() { }
  setFold(amount) {
    const a = Math.max(0, Math.min(1, amount));
    this._fold = a;
    if (this.ctx?.isBookless) {
      this.group.position.y = 0;
      this.group.scale.y = 1;
      this.group.visible = a < 0.98;
      return;
    }
    this.group.position.y = 0.585 - a * 0.55;
    this.group.scale.y = Math.max(0.02, 1 - a * 0.97);
    this.group.visible = a < 0.98;
  }
  beginDrag() { return false; }
  moveDrag() { }
  endDrag() { }
  complete() {
    if (this.completionPending) return;
    this.completionPending = true;
    this.ctx.complete(this.data);
    setTimeout(() => { this.completionPending = false; }, 400);
  }
}

/* 画一个简化纸偶猫贴图 */
export function makeCatTexture(cat) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  const cx = 256, cy = 280;

  g.fillStyle = '#fff8ea';
  g.strokeStyle = '#fff8ea';
  g.lineWidth = 30;
  g.lineJoin = 'round';
  g.beginPath(); g.ellipse(cx, cy + 60, 104, 128, 0, 0, Math.PI * 2); g.fill(); g.stroke();
  g.beginPath(); g.ellipse(cx, cy - 78, 100, 86, 0, 0, Math.PI * 2); g.fill(); g.stroke();
  [-64, 64].forEach(dx => {
    g.beginPath();
    g.moveTo(cx + dx - 30, cy - 128);
    g.lineTo(cx + dx, cy - 188);
    g.lineTo(cx + dx + 30, cy - 128);
    g.closePath(); g.fill(); g.stroke();
  });

  g.fillStyle = cat.color;
  g.strokeStyle = cat.color;
  g.lineWidth = 10;
  g.beginPath(); g.ellipse(cx, cy + 60, 90, 114, 0, 0, Math.PI * 2); g.fill(); g.stroke();
  g.beginPath(); g.ellipse(cx, cy - 78, 86, 72, 0, 0, Math.PI * 2); g.fill(); g.stroke();
  [-54, 54].forEach(dx => {
    g.beginPath();
    g.moveTo(cx + dx - 24, cy - 122);
    g.lineTo(cx + dx, cy - 168);
    g.lineTo(cx + dx + 24, cy - 122);
    g.closePath(); g.fill(); g.stroke();
  });

  g.fillStyle = '#231f26';
  [-32, 32].forEach(dx => {
    g.beginPath(); g.ellipse(cx + dx, cy - 80, 10, 14, 0, 0, Math.PI * 2); g.fill();
  });
  g.fillStyle = '#fff';
  [-28, 36].forEach(dx => {
    g.beginPath(); g.arc(cx + dx, cy - 86, 4, 0, Math.PI * 2); g.fill();
  });
  g.fillStyle = '#e57b78';
  g.beginPath(); g.moveTo(cx, cy - 48); g.lineTo(cx - 8, cy - 38); g.lineTo(cx + 8, cy - 38); g.closePath(); g.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}