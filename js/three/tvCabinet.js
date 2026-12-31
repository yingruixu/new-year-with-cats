import * as THREE from 'three';
import { addSoftShadow, paint, rng, softBox } from './kyotoRoom.js';
import { buildDecor, weave } from './decorModels.js';

const WIDTH = 3.5;
const DEPTH = 0.6;
const SIDE = 0.07;
const DIVIDER = 0.045;
const LOWER = 0.14;   // 下层格子的底面
const UPPER = 0.72;   // 上层格子的底面
const TOP = 1.34;
const COLUMNS = [0.56, 0.66, 0.78, 0.56, 0.62];

const matte = (color, roughness = 0.85) => new THREE.MeshStandardMaterial({ color, roughness });

function mesh(parent, geometry, material, x, y, z) {
  const object = new THREE.Mesh(geometry, material);
  object.position.set(x, y, z);
  object.castShadow = true;
  object.receiveShadow = true;
  parent.add(object);
  return object;
}

function woodMaterial(base, seed, vertical = false) {
  const rnd = rng(seed);
  const map = paint(512, 512, (g, w, h) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 700; i++) {
      g.strokeStyle = rnd() > 0.35 ? 'rgba(96,54,24,0.3)' : 'rgba(232,188,134,0.24)';
      g.lineWidth = 0.6 + rnd() * 1.8;
      const x = rnd() * w;
      const y = rnd() * h;
      const length = 30 + rnd() * 180;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + length / 2, y + (rnd() - 0.5) * 6, x + length, y);
      g.stroke();
    }
  });
  if (vertical) map.rotation = Math.PI / 2;
  return new THREE.MeshPhysicalMaterial({
    map, roughness: 0.55, clearcoat: 0.18, clearcoatRoughness: 0.4, envMapIntensity: 0.55,
  });
}

/* 藤编收纳筐，y 是底面高度 */
function basket(parent, w, h, d, [light, dark], x, y, z) {
  const woven = new THREE.MeshStandardMaterial({
    map: weave(light, dark, Math.round(w * 5), Math.max(1, Math.round(h * 3))),
    roughness: 0.85,
  });
  softBox(parent, w, h, d, 0.04, woven, x, y + h / 2, z);
  softBox(parent, w + 0.02, 0.05, d + 0.02, 0.022, matte(dark), x, y + h - 0.02, z);
}

/* 一排立着的书，书脊朝外 */
function bookRow(parent, left, width, floor, seed, colors) {
  const rnd = rng(seed);
  const band = matte('#EFE3C6');
  let x = left;
  for (let i = 0; ; i++) {
    const w = 0.04 + rnd() * 0.035;
    if (x + w > left + width) break;
    const h = 0.34 + rnd() * 0.12;
    const d = 0.34 + rnd() * 0.06;
    softBox(parent, w, h, d, 0.008, matte(colors[i % colors.length], 0.75), x + w / 2, floor + h / 2, 0.02);
    if (i % 3 !== 1) softBox(parent, w * 0.8, 0.026, 0.008, 0.003, band, x + w / 2, floor + h * 0.76, 0.02 + d / 2);
    x += w + 0.004;
  }
}

/* 复用贴纸栏里的摆件，去掉它自带的地面阴影 */
function prop(parent, id, scale, x, y, z) {
  const model = buildDecor(id);
  const shadows = [];
  model.traverse((object) => { if (object.userData.softShadow) shadows.push(object); });
  shadows.forEach((object) => object.removeFromParent());
  model.scale.setScalar(scale);
  model.position.set(x, y, z);
  parent.add(model);
  return model;
}

function fillCubbies(group, centers) {
  const [c0, c1, c2, c3, c4] = centers;
  const white = matte('#F4F1EA', 0.5);

  bookRow(group, c0 - 0.25, 0.5, UPPER, 41, ['#9C2F2B', '#33415C', '#6E4B36', '#D9CDB4', '#2F4A42']);
  basket(group, 0.48, 0.38, 0.46, ['#8A5F38', '#4E3220'], c0, LOWER, 0.02);

  basket(group, 0.6, 0.36, 0.46, ['#D8B47E', '#9C7443'], c1, UPPER, 0.02);
  softBox(group, 0.2, 0.05, 0.24, 0.018, matte('#3B3835', 0.6), c1 - 0.13, UPPER + 0.385, 0.04);
  softBox(group, 0.17, 0.08, 0.2, 0.025, white, c1 + 0.14, UPPER + 0.4, 0.04);
  [['#7A8C74', 0.46], ['#C9845C', 0.42], ['#E9DFC8', 0.44]].forEach(([color, w], i) => {
    softBox(group, w, 0.058, 0.34, 0.01, matte(color), c1 + (i - 1) * 0.015, LOWER + 0.03 + i * 0.06, 0.02);
  });
  softBox(group, 0.24, 0.14, 0.24, 0.03, white, c1 - 0.04, LOWER + 0.25, 0.02);

  bookRow(group, c2 - 0.36, 0.72, UPPER, 53,
    ['#2F5D50', '#E8E0CC', '#7C2E36', '#3A5A86', '#D3B16A', '#F2EEE4', '#58734B', '#2B3F63']);
  ['#EDE6D6', '#B9C7C9', '#E6D3B3', '#C98F85', '#F3EEE2'].forEach((color, i) => {
    softBox(group, 0.52 - (i % 2) * 0.04, 0.03, 0.4, 0.008, matte(color), c2 - 0.05 + (i % 3) * 0.02, LOWER + 0.016 + i * 0.032, 0.02);
  });

  basket(group, 0.48, 0.3, 0.44, ['#C99A62', '#865C32'], c3, UPPER, 0.02);
  const jarTop = UPPER + 0.3;
  mesh(group, new THREE.CylinderGeometry(0.07, 0.062, 0.11, 32), white, c3 - 0.15, jarTop + 0.055, 0.04);
  mesh(group, new THREE.CylinderGeometry(0.05, 0.05, 0.02, 32), white, c3 - 0.15, jarTop + 0.12, 0.04);
  softBox(group, 0.17, 0.085, 0.15, 0.035, white, c3 + 0.03, jarTop + 0.043, 0.05);
  softBox(group, 0.11, 0.1, 0.13, 0.012, matte('#A8743F', 0.6), c3 + 0.17, jarTop + 0.05, 0.02);
  basket(group, 0.48, 0.4, 0.46, ['#CDA069', '#8A6035'], c3, LOWER, 0.02);

  prop(group, 'house', 0.82, c4, UPPER, 0.04);
  prop(group, 'pinkBowls', 0.72, c4, LOWER, 0.08);
}

function television() {
  const tv = new THREE.Group();
  tv.name = 'Television';

  const shell = new THREE.MeshStandardMaterial({ color: '#1B1C20', roughness: 0.35 });
  softBox(tv, 2.96, 1.71, 0.075, 0.022, shell, 0, 0.955, 0);

  const glass = paint(1024, 576, (g, w, h) => {
    const base = g.createLinearGradient(0, 0, w, h);
    base.addColorStop(0, '#2C3445');
    base.addColorStop(0.55, '#151A24');
    base.addColorStop(1, '#0E1118');
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    // 两道斜斜的窗光倒影
    [[0.1, 0.22, 0.1], [0.3, 0.06, 0.07]].forEach(([at, band, alpha]) => {
      g.fillStyle = `rgba(196,214,240,${alpha})`;
      g.beginPath();
      g.moveTo(w * (at + 0.2), 0);
      g.lineTo(w * (at + 0.2 + band), 0);
      g.lineTo(w * (at + band), h);
      g.lineTo(w * at, h);
      g.closePath();
      g.fill();
    });
  });
  mesh(tv, new THREE.PlaneGeometry(2.9, 1.63), new THREE.MeshBasicMaterial({ map: glass }), 0, 0.967, 0.0387).name = 'Screen';
  mesh(tv, new THREE.CircleGeometry(0.01, 16), new THREE.MeshBasicMaterial({ color: '#E8694A' }), 0, 0.126, 0.0387);

  // 两只小脚
  [-1.05, 1.05].forEach((x) => {
    softBox(tv, 0.055, 0.1, 0.05, 0.012, shell, x, 0.062, 0);
    softBox(tv, 0.07, 0.026, 0.36, 0.012, shell, x, 0.013, 0.02);
  });
  return tv;
}

/* 柜顶右边手写着 Zen 的收纳盒 */
function zenBox(parent, x, y) {
  softBox(parent, 0.44, 0.27, 0.3, 0.035, matte('#D9D7D2', 0.8), x, y + 0.135, 0);
  const label = paint(512, 300, (g, w, h) => {
    g.fillStyle = '#D9D7D2';
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(66,60,56,0.88)';
    g.font = 'italic 150px "Segoe Script", "Comic Sans MS", cursive';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('Zen', w / 2, h * 0.46);
    g.strokeStyle = 'rgba(66,60,56,0.55)';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(w * 0.24, h * 0.8);
    g.quadraticCurveTo(w * 0.5, h * 0.74, w * 0.78, h * 0.79);
    g.stroke();
  });
  mesh(parent, new THREE.PlaneGeometry(0.36, 0.2),new THREE.MeshStandardMaterial({ map: label, roughness: 0.85 }), x, y + 0.135, 0.151);
}

/* 照片里的木格收纳柜 + 大电视。原点在柜脚底面中心，正面朝 +z */
export function createTvCabinet() {
  const group = new THREE.Group();
  group.name = 'TvCabinet';

  const board = woodMaterial('#A56E3E', 31);
  const upright = woodMaterial('#9A6336', 32, true);

  softBox(group, WIDTH + 0.06, 0.08, DEPTH + 0.03, 0.025, board, 0, TOP - 0.04, 0);
  softBox(group, WIDTH, 0.06, DEPTH, 0.015, board, 0, LOWER - 0.03, 0);
  softBox(group, WIDTH - SIDE * 2, 0.04, DEPTH - 0.03, 0.012, board, 0, UPPER - 0.02, 0);
  softBox(group, WIDTH - 0.04, 1.14, 0.02, 0.006, matte('#EFE4D2', 0.95), 0, 0.695, -DEPTH / 2 + 0.015);
  [-1, 1].forEach((s) => {
    softBox(group, SIDE, 1.19, DEPTH, 0.02, upright, s * (WIDTH - SIDE) / 2, 0.675, 0);
    [-1, 1].forEach((front) => {
      softBox(group, 0.1, 0.09, 0.1, 0.02, upright, s * (WIDTH / 2 - 0.12), 0.045, front * (DEPTH / 2 - 0.1));
    });
  });

  let left = -WIDTH / 2 + SIDE;
  const centers = COLUMNS.map((width, i) => {
    const center = left + width / 2;
    left += width + DIVIDER;
    if (i < COLUMNS.length - 1) {
      softBox(group, DIVIDER, 1.13, DEPTH - 0.03, 0.012, upright, left - DIVIDER / 2, 0.695, 0);
    }
    return center;
  });
  fillCubbies(group, centers);

  const tv = television();
  tv.position.set(-0.26, TOP, -0.05); // 右边给 Zen 盒子留位置
  group.add(tv);
  zenBox(group, 1.5, TOP);

  addSoftShadow(group, WIDTH + 0.5, DEPTH + 0.55, 0.4, 0.006);
  return group;
}
