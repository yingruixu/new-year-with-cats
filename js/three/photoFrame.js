import * as THREE from 'three';
import { addSoftShadow, paint, rng, softBox } from './kyotoRoom.js';

const RAIL = 0.06;   // 木框宽
const MAT = 0.03;    // 卡纸留白
const LEAN = -0.18;  // 向后仰一点
const PHOTO_RATIO = 2948 / 1251;

function roundedRect(path, w, h, r) {
  const x = -w / 2;
  const y = -h / 2;
  path.moveTo(x + r, y);
  path.lineTo(x + w - r, y);
  path.quadraticCurveTo(x + w, y, x + w, y + r);
  path.lineTo(x + w, y + h - r);
  path.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  path.lineTo(x + r, y + h);
  path.quadraticCurveTo(x, y + h, x, y + h - r);
  path.lineTo(x, y + r);
  path.quadraticCurveTo(x, y, x + r, y);
  return path;
}

/* 立在桌上的木相框：照片完整显示，不抠图也不做动画。原点在底边中点 */
export function makePhotoFrame({ key, imageUrl, frameWidth: width }) {
  const photoW = width - 2 * (RAIL + MAT);
  const photoH = photoW / PHOTO_RATIO;
  const height = photoH + 2 * (RAIL + MAT);
  const openW = width - 2 * RAIL;
  const openH = height - 2 * RAIL;

  const group = new THREE.Group();
  group.name = 'PhotoFrame';
  group.userData.photo = key;
  group.userData.noSurface = true;

  const tilt = new THREE.Group();
  tilt.rotation.x = LEAN;
  tilt.position.y = 0.008;
  group.add(tilt);

  const grain = paint(512, 512, (g, w, h) => {
    const rnd = rng(17);
    g.fillStyle = '#8A5832';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      g.fillStyle = rnd() > 0.4 ? 'rgba(66,36,16,0.28)' : 'rgba(222,176,120,0.25)';
      g.fillRect(rnd() * w, rnd() * h, 20 + rnd() * 140, 1 + rnd() * 2);
    }
  });
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  const wood = new THREE.MeshStandardMaterial({ map: grain, roughness: 0.55 });

  const shape = roundedRect(new THREE.Shape(), width, height, 0.05);
  shape.holes.push(roundedRect(new THREE.Path(), openW, openH, 0.012));
  const rails = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, {
    depth: 0.035, bevelThickness: 0.012, bevelSize: 0.012, bevelOffset: -0.012, bevelSegments: 4, curveSegments: 10,
  }), wood);
  rails.geometry.translate(0, height / 2, -0.0175);
  rails.castShadow = true;
  tilt.add(rails);

  const backing = new THREE.MeshStandardMaterial({ color: '#6B4A30', roughness: 0.9 });
  softBox(tilt, width - 0.04, height - 0.04, 0.016, 0.006, backing, 0, height / 2, -0.024);

  // 卡纸上描两遍歪歪的铅笔线
  const card = paint(1024, Math.round(1024 * openH / openW), (g, w, h) => {
    const rnd = rng(29);
    const jitter = () => (rnd() - 0.5) * 5;
    g.fillStyle = '#FBF3E2';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(112,84,60,0.6)';
    g.lineWidth = 2.5;
    for (let pass = 0; pass < 2; pass++) {
      g.beginPath();
      g.moveTo(15 + jitter(), 15 + jitter());
      g.lineTo(w - 15 + jitter(), 15 + jitter());
      g.lineTo(w - 15 + jitter(), h - 15 + jitter());
      g.lineTo(15 + jitter(), h - 15 + jitter());
      g.closePath();
      g.stroke();
    }
  });
  const mat = new THREE.Mesh(
    new THREE.PlaneGeometry(openW, openH),
    new THREE.MeshStandardMaterial({ map: card, roughness: 0.92 }),
  );
  mat.position.set(0, height / 2, -0.008);
  tilt.add(mat);

  const paper = new THREE.MeshStandardMaterial({ color: '#F5E9D3', roughness: 0.9 });
  const photo = new THREE.Mesh(new THREE.PlaneGeometry(photoW, photoH), paper);
  photo.position.set(0, height / 2, -0.004);
  tilt.add(photo);

  const img = new Image();
  img.onload = () => {
    const map = new THREE.Texture(img);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    map.needsUpdate = true;
    const fit = img.width / img.height / PHOTO_RATIO; // 换了别的比例的照片也不会拉伸
    photo.scale.set(Math.min(1, fit), Math.min(1, 1 / fit), 1);
    paper.map = map;
    paper.color.set('#ffffff');
    paper.needsUpdate = true;
  };
  img.onerror = () => console.warn(`[photoFrame.js] 未找到 ${imageUrl}`);
  img.src = imageUrl;

  // 背后的支脚：从框背斜撑到桌面
  softBox(group, 0.08, 0.344, 0.014, 0.005, backing, 0, 0.163, -0.165).rotation.x = 0.455;
  addSoftShadow(group, width * 1.15, 0.38, 0.32, 0.004).position.z = -0.08;

  return group;
}
