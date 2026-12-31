import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  rng, addSoftShadow, paint, softBox,
  createBreadCushion, createMagazineTable, createKeroseneHeater, createLogStump, createCatScratcher,
} from './kyotoRoom.js';
import {
  smin, ellipsoid, capsule, melt, polygon, puff, softGeometry, paintVertices, boxUv, onSurface, taperTube,
} from './softMesh.js';
import { createFigurine } from './figurine.js';

/* 装饰栏里的摆件。约定：原点在底面中心，单位与房间一致（小猫约 0.9 高） */

const std = (color, roughness = 0.75, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, ...extra });

function add(group, geometry, material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

const lathe = (group, points, material, segments = 48) =>
  add(group, new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), segments), material);

const tube = (group, points, radius, material, segments = 32) =>
  add(group, new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z))),
    segments, radius, 8,
  ), material);

/* 一批小零件合成一个 InstancedMesh；place 负责摆放并返回颜色 */
function scatter(group, geometry, count, place, roughness = 0.9, side = THREE.FrontSide) {
  const mesh = new THREE.InstancedMesh(geometry, std('#FFFFFF', roughness, { side }), count);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  for (let i = 0; i < count; i++) {
    dummy.scale.set(1, 1, 1);
    color.set(place(dummy, i));
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, color);
  }
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

const UP = new THREE.Vector3(0, 1, 0);

/* ---------- 复用房间里的家具 ---------- */
function heater() {
  const group = createKeroseneHeater();
  // 多一盏灯就要重新编译全场景着色器，摆件里不放真灯
  group.children.filter((child) => child.isLight).forEach((light) => group.remove(light));
  return group;
}

function toastChair() {
  const group = new THREE.Group();
  const chair = createBreadCushion();
  chair.scale.setScalar(0.72);
  group.add(chair);
  return group;
}

/* ---------- 挂雪圣诞树 + 木桩小栅栏 ---------- */
function christmasTree() {
  const group = new THREE.Group();
  const random = rng(7);
  const wood = std('#B98A58', 0.85);
  const bark = std('#6E4A30', 0.95);

  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2;
    const h = 0.26 + random() * 0.09;
    const stake = add(group, new THREE.CylinderGeometry(0.028, 0.032, h, 10), wood,
      Math.sin(a) * 0.56, h / 2, Math.cos(a) * 0.56);
    stake.rotation.z = (random() - 0.5) * 0.1;
  }
  add(group, new THREE.TorusGeometry(0.56, 0.012, 8, 64), bark, 0, 0.17, 0).rotation.x = Math.PI / 2;
  lathe(group, [[0, 0], [0.2, 0], [0.24, 0.26], [0.2, 0.28], [0, 0.28]], std('#8C5A3C', 0.9));
  add(group, new THREE.CylinderGeometry(0.06, 0.08, 0.3, 12), bark, 0, 0.4, 0);

  // [中心高度, 半径, 层高]
  const tiers = [[0.76, 0.6, 0.6], [1.08, 0.51, 0.56], [1.4, 0.41, 0.52], [1.68, 0.31, 0.46], [1.94, 0.2, 0.4]];
  const core = std('#3A5C43', 0.95);
  tiers.forEach(([y, r, h]) => add(group, new THREE.ConeGeometry(r * 0.72, h * 0.92, 24), core, 0, y, 0));

  const perTier = 230;
  const out = new THREE.Vector3();
  scatter(group, new THREE.ConeGeometry(0.03, 0.14, 5), tiers.length * perTier, (dummy, i) => {
    const [y, r, h] = tiers[Math.floor(i / perTier)];
    const t = random() ** 1.3;
    const a = random() * Math.PI * 2;
    const radial = r * (1 - t) * (0.86 + random() * 0.18) + 0.015;
    dummy.position.set(Math.sin(a) * radial, y - h / 2 + t * h, Math.cos(a) * radial);
    out.set(Math.sin(a), -0.25 + random() * 0.5, Math.cos(a)).normalize();
    dummy.quaternion.setFromUnitVectors(UP, out);
    if (random() < (t < 0.18 ? 0.55 : 0.18)) return '#EAF2EC';
    return random() < 0.5 ? '#47714F' : '#628F67';
  });

  const balls = [std('#C23B3B', 0.3, { metalness: 0.25 }), std('#F6F2EA', 0.35), std('#D8A84B', 0.28, { metalness: 0.65 })];
  for (let i = 0; i < 34; i++) {
    const [y, r, h] = tiers[i % tiers.length];
    const t = 0.06 + random() * 0.4;
    const a = i * 2.4;
    const radial = r * (1 - t) + 0.045;
    add(group, new THREE.SphereGeometry(0.038 + random() * 0.018, 18, 14), balls[i % 3],
      Math.sin(a) * radial, y - h / 2 + t * h, Math.cos(a) * radial);
  }

  const star = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const r = i % 2 ? 0.045 : 0.11;
    star[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r);
  }
  add(group, new THREE.ExtrudeGeometry(star, { depth: 0.03, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 }),
    std('#F2C45A', 0.3, { metalness: 0.5, emissive: new THREE.Color('#7A5310') }), 0, 2.21, -0.015);

  addSoftShadow(group, 1.6, 1.6, 0.4);
  return group;
}

/* ---------- 叶子与花盆 ---------- */
function leafGeometry(length, width, curl = 0.25, fold = 0.3) {
  const geometry = new THREE.PlaneGeometry(1, 1, 8, 14);
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const u = position.getX(i) * 2;
    const v = position.getY(i) + 0.5;
    const half = (width / 2) * Math.sin(Math.PI * (v * 0.94 + 0.03)) ** 0.8;
    position.setXYZ(i, u * half, v * length, Math.abs(u) * half * fold - curl * length * v * v);
  }
  geometry.computeVertexNormals();
  return geometry;
}

const leafVeins = () => paint(256, 512, (g, w, h) => {
  g.fillStyle = '#C6C6C6';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#FFFFFF';
  g.lineWidth = 8;
  g.beginPath();
  g.moveTo(w / 2, h);
  g.lineTo(w / 2, 0);
  g.stroke();
  g.lineWidth = 3;
  for (let y = h - 24; y > 30; y -= 34) {
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(w / 2, y);
      g.quadraticCurveTo(w / 2 + s * w * 0.28, y - 20, w / 2 + s * w * 0.5, y - 66);
      g.stroke();
    }
  }
});

function leafMaterials(colors) {
  const map = leafVeins();
  return colors.map((color) => std(color, 0.55, { map, side: THREE.DoubleSide }));
}

/* 让叶子沿 direction 伸出去，叶面尽量朝上 */
function aimLeaf(mesh, direction) {
  const y = direction.clone().normalize();
  const z = UP.clone().addScaledVector(y, -y.y);
  if (z.lengthSq() < 1e-4) z.set(0, 0, 1);
  z.normalize();
  const x = new THREE.Vector3().crossVectors(y, z);
  mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
}

const polar = (a, elevation) => new THREE.Vector3(
  Math.sin(a) * Math.cos(elevation), Math.sin(elevation), Math.cos(a) * Math.cos(elevation),
);

function soil(group, radius, y) {
  add(group, new THREE.CircleGeometry(radius, 40), std('#4A3426', 1), 0, y, 0).rotation.x = -Math.PI / 2;
}

/* ---------- 白色罗纹盆的高绿植 ---------- */
function tallPlant() {
  const group = new THREE.Group();
  const random = rng(11);
  const enamel = std('#F4F1EA', 0.4);

  const pot = new THREE.CylinderGeometry(0.3, 0.23, 0.56, 168, 1, true);
  const position = pot.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), z = position.getZ(i);
    const k = 1 + 0.07 * Math.abs(Math.sin(Math.atan2(x, z) * 14));
    position.setXYZ(i, x * k, position.getY(i), z * k);
  }
  pot.computeVertexNormals();
  add(group, pot, enamel, 0, 0.28, 0);
  add(group, new THREE.TorusGeometry(0.312, 0.024, 10, 64), enamel, 0, 0.56, 0).rotation.x = Math.PI / 2;
  soil(group, 0.3, 0.53);

  const bark = std('#7A5A3A', 0.95);
  const materials = leafMaterials(['#4E8250', '#68A05A', '#82B466']);
  const leaf = leafGeometry(0.36, 0.25, 0.22);
  const stems = [
    { count: 16, points: [[0, 0.5, 0], [0.04, 0.95, 0.02], [-0.02, 1.4, 0.03], [0.02, 1.76, 0]] },
    { count: 11, points: [[0.07, 0.5, 0.02], [0.19, 0.9, 0.05], [0.25, 1.2, 0.08], [0.29, 1.44, 0.1]] },
    { count: 9, points: [[-0.07, 0.5, -0.02], [-0.17, 0.84, -0.04], [-0.25, 1.1, 0], [-0.29, 1.3, 0.03]] },
  ];
  stems.forEach(({ count, points }, s) => {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    add(group, new THREE.TubeGeometry(curve, 32, 0.022, 8), bark);
    for (let i = 0; i < count; i++) {
      const t = 0.28 + 0.72 * (i / (count - 1));
      const mesh = add(group, leaf, materials[(i + s) % 3]);
      mesh.position.copy(curve.getPoint(t));
      mesh.scale.setScalar(0.8 + random() * 0.35);
      aimLeaf(mesh, polar(i * 2.4 + s * 1.7, 0.05 + random() * 0.5 + t * t * 0.45));
    }
  });
  addSoftShadow(group, 1.1, 1.1, 0.4);
  return group;
}

/* ---------- 藤篮绿植 ---------- */
export const weave = (light, dark, repeatX, repeatY) => {
  const map = paint(256, 256, (g) => {
    g.fillStyle = dark;
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = light;
    for (let row = 0; row < 16; row++) {
      for (let col = -1; col < 8; col++) {
        g.beginPath();
        g.roundRect(col * 32 + (row % 2) * 16 + 2, row * 16 + 2, 28, 12, 6);
        g.fill();
      }
    }
  });
  map.repeat.set(repeatX, repeatY);
  return map;
};

function basketPlant() {
  const group = new THREE.Group();
  const random = rng(23);
  const rattan = std('#FFFFFF', 0.85, { map: weave('#D2A96B', '#8E6638', 6, 2), side: THREE.DoubleSide });
  lathe(group, [[0, 0], [0.25, 0], [0.34, 0.16], [0.35, 0.32], [0.3, 0.46]], rattan, 64);
  add(group, new THREE.TorusGeometry(0.3, 0.03, 10, 64), std('#A8773F', 0.8), 0, 0.46, 0).rotation.x = Math.PI / 2;
  soil(group, 0.29, 0.43);

  const materials = leafMaterials(['#3F7446', '#5C9152', '#86B45F']);
  const leaves = [leafGeometry(0.62, 0.17, 0.42), leafGeometry(0.5, 0.2, 0.3)];
  for (let i = 0; i < 38; i++) {
    const a = i * 2.4;
    const elevation = 0.6 + random() * 0.9;
    const mesh = add(group, leaves[i % 2], materials[i % 3],
      Math.sin(a) * 0.08, 0.42 + random() * 0.14, Math.cos(a) * 0.08);
    mesh.scale.setScalar(0.75 + random() * 0.35);
    aimLeaf(mesh, polar(a, elevation));
  }
  addSoftShadow(group, 1.1, 1.1, 0.4);
  return group;
}

/* ---------- 芭蕉叶 ---------- */
function bananaPlant() {
  const group = new THREE.Group();
  const random = rng(31);
  lathe(group, [[0, 0], [0.22, 0], [0.3, 0.42], [0.32, 0.44], [0.27, 0.46], [0.26, 0.42]], std('#E3D2B4', 0.7), 64);
  soil(group, 0.26, 0.41);

  const stemMaterial = std('#6E8F45', 0.7);
  const materials = leafMaterials(['#4C8A4A', '#6BA653', '#8ABB5E']);
  const leaf = leafGeometry(0.8, 0.38, 0.32, 0.22);
  // [方位角, 叶柄顶端高度, 外伸距离, 叶片仰角]
  [[0.2, 1.36, 0.06, 1.15], [1.6, 1.0, 0.2, 0.55], [2.9, 1.18, 0.14, 0.8], [4.1, 0.9, 0.22, 0.4],
    [5.2, 1.12, 0.17, 0.7], [0.9, 0.78, 0.2, 0.45]].forEach(([a, height, reach, elevation], i) => {
    const tip = new THREE.Vector3(Math.sin(a) * reach, height, Math.cos(a) * reach);
    tube(group, [[0, 0.38, 0], [tip.x * 0.35, height * 0.72, tip.z * 0.35], [tip.x, tip.y, tip.z]], 0.022, stemMaterial, 20);
    const mesh = add(group, leaf, materials[i % 3]);
    mesh.position.copy(tip);
    mesh.scale.setScalar(0.82 + random() * 0.25);
    aimLeaf(mesh, polar(a, elevation));
  });
  addSoftShadow(group, 1.2, 1.2, 0.4);
  return group;
}

/* ---------- 布面与小零件 ---------- */
const fabric = (base, light, dark, seed, repeatX = 1, repeatY = 1) => {
  const map = paint(256, 256, (g) => {
    const random = rng(seed);
    g.fillStyle = base;
    g.fillRect(0, 0, 256, 256);
    g.globalAlpha = 0.4;
    for (let i = 0; i < 5200; i++) {
      g.fillStyle = random() < 0.5 ? light : dark;
      g.fillRect(random() * 256, random() * 256, 2, 2 + random() * 4);
    }
  });
  map.repeat.set(repeatX, repeatY);
  return map;
};

function pompom(group, x, y, z, radius, colors, seed = 3) {
  const random = rng(seed);
  add(group, new THREE.SphereGeometry(radius * 0.72, 18, 14), std(colors[0], 1), x, y, z);
  const out = new THREE.Vector3();
  scatter(group, new THREE.ConeGeometry(radius * 0.17, radius * 0.6, 4), 190, (dummy, i) => {
    out.set(random() - 0.5, random() - 0.5, random() - 0.5).normalize();
    dummy.position.set(x, y, z).addScaledVector(out, radius * 0.74);
    dummy.quaternion.setFromUnitVectors(UP, out);
    return colors[i % colors.length];
  });
}

/* 把压到地面以下的顶点拍平 */
function flatten(geometry, floor) {
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i++) {
    if (position.getY(i) < floor) position.setY(i, floor);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/* ---------- 猫隧道 ---------- */
function catTunnel() {
  const group = new THREE.Group();
  const R = 0.37, LENGTH = 1.7, FLOOR = -0.33;

  const body = new THREE.CylinderGeometry(R, R, LENGTH, 64, 48, true);
  const position = body.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i);
    const k = 1 + 0.035 * Math.abs(Math.sin(y * 9.2));
    position.setXYZ(i, position.getX(i) * k, y, position.getZ(i) * k);
  }
  body.rotateZ(Math.PI / 2);
  flatten(body, FLOOR);
  const cloth = std('#FFFFFF', 0.95, { map: fabric('#8B6448', '#B08A6A', '#6A4A34', 41, 4, 3) });
  add(group, body, cloth, 0, -FLOOR, 0);
  add(group, body, std('#4A3122', 1, { side: THREE.BackSide }), 0, -FLOOR * 0.96, 0).scale.set(1, 0.96, 0.96);

  const binding = std('#5E4130', 0.9);
  for (const x of [-LENGTH / 2, LENGTH / 2]) {
    const rim = new THREE.TorusGeometry(R, 0.035, 12, 64);
    rim.rotateY(Math.PI / 2);
    add(group, flatten(rim, FLOOR - 0.005), binding, x, -FLOOR, 0);
  }

  const ribbon = std('#D9C4A0', 0.9);
  const top = -FLOOR + R;
  tube(group, [[LENGTH / 2 + 0.02, top, 0.04], [LENGTH / 2 + 0.07, top - 0.16, 0.07], [LENGTH / 2 + 0.06, top - 0.34, 0.08]],
    0.009, ribbon, 20);
  pompom(group, LENGTH / 2 + 0.06, top - 0.41, 0.08, 0.085, ['#F5EBD6', '#FFF8EA', '#E9DCBF']);
  addSoftShadow(group, 2.2, 1.1, 0.4);
  return group;
}

/* ---------- 黄圆点抱枕 ---------- */
function dotPillow() {
  const group = new THREE.Group();
  const SIZE = 0.66, THICK = 0.13;
  const map = paint(512, 512, (g) => {
    g.fillStyle = '#EFE8D8';
    g.fillRect(0, 0, 512, 512);
    g.fillStyle = '#D6D0C4';
    g.fillRect(0, 176, 512, 160);
    g.strokeStyle = '#E3BD55';
    g.lineWidth = 28;
    for (let y = 64; y < 512; y += 128) {
      for (let x = 64; x < 512; x += 128) {
        g.beginPath();
        g.arc(x, y, 30, 0, Math.PI * 2);
        g.stroke();
      }
    }
  });
  const cloth = std('#FFFFFF', 0.95, { map });

  const cushion = new THREE.Group();
  for (const side of [1, -1]) {
    const geometry = new THREE.PlaneGeometry(SIZE, SIZE, 32, 32);
    const position = geometry.attributes.position;
    for (let i = 0; i < position.count; i++) {
      const u = (position.getX(i) / SIZE) * 2;
      const v = (position.getY(i) / SIZE) * 2;
      const puff = Math.max(0, (1 - u ** 4) * (1 - v ** 4)) ** 0.45;
      position.setXYZ(i,
        position.getX(i) * (0.93 + 0.07 * v * v),
        position.getY(i) * (0.93 + 0.07 * u * u),
        puff * THICK);
    }
    geometry.computeVertexNormals();
    add(cushion, geometry, cloth).rotation.y = side > 0 ? 0 : Math.PI;
  }
  cushion.position.y = SIZE / 2 * 0.95;
  cushion.rotation.x = -0.22;
  group.add(cushion);
  addSoftShadow(group, 0.9, 0.55, 0.35);
  return group;
}

/* ---------- 红绿格子毯 ---------- */
function plaidBlanket() {
  const group = new THREE.Group();
  const map = paint(512, 512, (g) => {
    g.fillStyle = '#F4EFE6';
    g.fillRect(0, 0, 512, 512);
    const stripes = [[10, 34, 'rgba(170,55,62,0.55)'], [58, 14, 'rgba(48,92,62,0.7)'], [86, 6, 'rgba(170,55,62,0.7)']];
    for (let start = 0; start < 512; start += 128) {
      for (const [offset, width, color] of stripes) {
        g.fillStyle = color;
        g.fillRect(start + offset, 0, width, 512);
        g.fillRect(0, start + offset, 512, width);
      }
    }
  });
  const wool = std('#FFFFFF', 1, { map });
  softBox(group, 1.06, 0.08, 0.72, 0.038, wool, 0, 0.042, 0);
  softBox(group, 1.02, 0.08, 0.69, 0.038, wool, 0.015, 0.116, -0.012).rotation.y = 0.025;
  softBox(group, 0.99, 0.085, 0.66, 0.04, wool, -0.01, 0.192, -0.02).rotation.y = -0.02;

  const fringe = std('#E9DFCB', 1);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 24; i++) {
      const strand = add(group, new THREE.CylinderGeometry(0.006, 0.004, 0.1, 5), fringe,
        side * 0.56, 0.014, -0.33 + i * 0.029);
      strand.rotation.z = Math.PI / 2;
      strand.rotation.y = ((i * 7) % 5 - 2) * 0.07;
    }
  }
  addSoftShadow(group, 1.4, 1.0, 0.35);
  return group;
}

/* ---------- 猫碗 ---------- */
function bowl(group, x, y, z, material, radius = 0.15) {
  const points = [[0, 0], [radius * 0.62, 0], [radius, radius * 0.55], [radius * 0.92, radius * 0.58],
    [radius * 0.6, radius * 0.16], [0, radius * 0.14]];
  lathe(group, points, material, 48).position.set(x, y, z);
}

function kibble(group, x, y, z, spread, seed) {
  const random = rng(seed);
  scatter(group, new THREE.DodecahedronGeometry(0.024), 46, (dummy) => {
    const a = random() * Math.PI * 2;
    const r = Math.sqrt(random()) * spread;
    dummy.position.set(x + Math.sin(a) * r, y + random() * 0.025 * (1 - r / spread), z + Math.cos(a) * r);
    dummy.rotation.set(random() * 3, random() * 3, random() * 3);
    return random() < 0.5 ? '#9A6536' : '#B57F45';
  });
}

function foodStool() {
  const group = new THREE.Group();
  const wood = std('#C69A67', 0.7);
  add(group, new THREE.CylinderGeometry(0.31, 0.3, 0.065, 48), wood, 0, 0.35, 0);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const leg = add(group, new THREE.CylinderGeometry(0.034, 0.027, 0.34, 12), wood,
      Math.sin(a) * 0.2, 0.165, Math.cos(a) * 0.2);
    leg.rotation.set(-Math.cos(a) * 0.14, 0, Math.sin(a) * 0.14);
  }
  bowl(group, 0, 0.384, 0, std('#F7F4EE', 0.3, { side: THREE.DoubleSide }), 0.19);
  kibble(group, 0, 0.425, 0, 0.11, 51);
  addSoftShadow(group, 0.85, 0.85, 0.35);
  return group;
}

function pinkBowls() {
  const group = new THREE.Group();
  const pink = std('#F0A9B4', 0.35, { side: THREE.DoubleSide });
  for (const x of [-0.21, 0.21]) {
    lathe(group, [[0, 0], [0.14, 0], [0.135, 0.025], [0.06, 0.06], [0.055, 0.13], [0.1, 0.17], [0, 0.17]], pink)
      .position.x = x;
    bowl(group, x, 0.165, 0, pink, 0.17);
  }
  kibble(group, -0.21, 0.205, 0, 0.09, 52);
  add(group, new THREE.CircleGeometry(0.13, 36),
    std('#A9D4E6', 0.08, { transparent: true, opacity: 0.85 }), 0.21, 0.226, 0).rotation.x = -Math.PI / 2;
  addSoftShadow(group, 1.0, 0.6, 0.35);
  return group;
}

/* ---------- 黄兔子水壶 ---------- */
function rabbitPitcher() {
  const group = new THREE.Group();
  const glaze = std('#F3CB52', 0.22, { side: THREE.DoubleSide });
  const dark = std('#3C2A20', 0.3);
  const pink = std('#F29C9C', 0.4);
  lathe(group, [[0, 0], [0.12, 0], [0.17, 0.05], [0.18, 0.13], [0.14, 0.23], [0.095, 0.27]], glaze);
  add(group, new THREE.SphereGeometry(0.14, 32, 24), glaze, 0, 0.36, 0).scale.set(1, 0.92, 0.95);
  for (const side of [-1, 1]) {
    add(group, new THREE.CapsuleGeometry(0.036, 0.14, 6, 16), glaze, side * 0.065, 0.565, -0.01).rotation.z = -side * 0.2;
    const inner = add(group, new THREE.CapsuleGeometry(0.018, 0.11, 4, 12), pink, side * 0.065, 0.565, 0.022);
    inner.rotation.z = -side * 0.2;
    inner.scale.z = 0.35;
    add(group, new THREE.SphereGeometry(0.014, 12, 10), dark, side * 0.05, 0.38, 0.128);
    const cheek = add(group, new THREE.SphereGeometry(0.024, 12, 10), pink, side * 0.088, 0.345, 0.106);
    cheek.scale.set(1, 0.65, 0.35);
    cheek.rotation.y = side * 0.65;
  }
  add(group, new THREE.SphereGeometry(0.012, 10, 8), pink, 0, 0.352, 0.134);
  add(group, new THREE.TorusGeometry(0.09, 0.022, 10, 32, Math.PI * 1.15), glaze, 0.155, 0.2, 0)
    .rotation.z = -Math.PI * 0.575;
  addSoftShadow(group, 0.55, 0.55, 0.35);
  return group;
}

/* ---------- 绿门小屋 ---------- */
function littleHouse() {
  const group = new THREE.Group();
  const wall = std('#A9C2A0', 0.85);
  const white = std('#F6F3EA', 0.7);
  const glass = std('#F7D98A', 0.4, { emissive: new THREE.Color('#8A6420') });

  softBox(group, 0.5, 0.34, 0.38, 0.015, wall, 0, 0.17, 0);
  const gable = new THREE.Shape();
  gable.moveTo(-0.25, 0);
  gable.lineTo(0.25, 0);
  gable.lineTo(0, 0.2);
  add(group, new THREE.ExtrudeGeometry(gable, { depth: 0.38, bevelEnabled: false }), wall, 0, 0.34, -0.19);
  for (const side of [-1, 1]) {
    softBox(group, 0.37, 0.04, 0.46, 0.016, white, side * 0.137, 0.457, 0).rotation.z = -side * Math.atan(0.8);
  }
  softBox(group, 0.07, 0.16, 0.07, 0.012, white, 0.13, 0.52, -0.08);

  const door = new THREE.Shape();
  door.moveTo(-0.06, 0);
  door.lineTo(0.06, 0);
  door.lineTo(0.06, 0.11);
  door.absarc(0, 0.11, 0.06, 0, Math.PI);
  door.lineTo(-0.06, 0);
  add(group, new THREE.ExtrudeGeometry(door, { depth: 0.015, bevelEnabled: false }),
    std('#4F7A55', 0.6), -0.07, 0.002, 0.188);
  add(group, new THREE.SphereGeometry(0.01, 10, 8), std('#E2B85A', 0.3, { metalness: 0.7 }), -0.035, 0.08, 0.208);

  softBox(group, 0.11, 0.11, 0.02, 0.006, white, 0.12, 0.17, 0.19);
  add(group, new THREE.BoxGeometry(0.082, 0.082, 0.006), glass, 0.12, 0.17, 0.2);
  add(group, new THREE.BoxGeometry(0.008, 0.082, 0.006), white, 0.12, 0.17, 0.204);
  add(group, new THREE.BoxGeometry(0.082, 0.008, 0.006), white, 0.12, 0.17, 0.204);
  add(group, new THREE.CircleGeometry(0.038, 24), glass, 0, 0.4, 0.192);
  add(group, new THREE.TorusGeometry(0.04, 0.009, 8, 28), white, 0, 0.4, 0.192);
  addSoftShadow(group, 0.8, 0.65, 0.35);
  return group;
}

/* ---------- 松果小树 ---------- */
function pineCones() {
  const group = new THREE.Group();
  const random = rng(61);
  const wood = std('#C99D6C', 0.8);
  const scale = new THREE.SphereGeometry(0.03, 8, 6);
  scale.scale(0.8, 0.35, 1.5);
  // [x, z, 树高]
  [[-0.14, 0, 0.34], [0.1, -0.06, 0.44], [0.13, 0.14, 0.26]].forEach(([x, z, height]) => {
    add(group, new THREE.CylinderGeometry(0.075, 0.085, 0.045, 24), wood, x, 0.022, z);
    add(group, new THREE.ConeGeometry(0.05, height * 0.9, 10), std('#5E4330', 0.95), x, 0.045 + height * 0.45, z);
    const layers = 8, per = 11;
    scatter(group, scale, layers * per, (dummy, i) => {
      const layer = Math.floor(i / per);
      const t = layer / layers;
      const a = ((i % per) / per) * Math.PI * 2 + layer * 0.5;
      const r = 0.085 * (1 - t * 0.85) * (height > 0.3 ? 1.1 : 0.9);
      dummy.position.set(x + Math.sin(a) * r, 0.08 + t * height, z + Math.cos(a) * r);
      dummy.rotation.set(0.35, a, 0, 'YXZ');
      if (random() < 0.22 + t * 0.25) return '#EDE7DA';
      return random() < 0.5 ? '#7B5B3E' : '#5F7A52';
    });
  });
  addSoftShadow(group, 0.65, 0.55, 0.35);
  return group;
}

/* ---------- 藤编毛线篮 ---------- */
function yarnBasket() {
  const group = new THREE.Group();
  const rattan = std('#FFFFFF', 0.85, { map: weave('#C99B5E', '#7F582F', 8, 2), side: THREE.DoubleSide });
  lathe(group, [[0, 0], [0.24, 0], [0.3, 0.05], [0.33, 0.2]], rattan, 56);
  const rim = std('#A1713C', 0.8);
  add(group, new THREE.TorusGeometry(0.33, 0.028, 10, 64), rim, 0, 0.2, 0).rotation.x = Math.PI / 2;
  add(group, new THREE.TorusGeometry(0.33, 0.018, 8, 48, Math.PI), rim, 0, 0.2, 0);

  [['#E58C8A', -0.13, 0.17, 0.04], ['#8FB7C9', 0.12, 0.16, 0.08], ['#F0C667', 0.02, 0.19, -0.12]]
    .forEach(([color, x, y, z], i) => {
      const yarn = std(color, 0.95);
      add(group, new THREE.SphereGeometry(0.105, 24, 18), yarn, x, y, z);
      for (let k = 0; k < 7; k++) {
        add(group, new THREE.TorusGeometry(0.106, 0.008, 6, 36), yarn, x, y, z)
          .rotation.set(k * 1.1 + i, k * 0.7, k * 0.4);
      }
    });
  tube(group, [[-0.13, 0.25, 0.1], [-0.2, 0.24, 0.27], [-0.3, 0.2, 0.33], [-0.38, 0.01, 0.38], [-0.24, 0.01, 0.47]],
    0.008, std('#E58C8A', 0.95));
  addSoftShadow(group, 0.95, 0.95, 0.35);
  return group;
}

/* ---------- 木收音机 ---------- */
function woodRadio() {
  const group = new THREE.Group();
  const map = paint(256, 256, (g) => {
    const random = rng(71);
    g.fillStyle = '#9A6538';
    g.fillRect(0, 0, 256, 256);
    g.globalAlpha = 0.5;
    for (let y = 0; y < 256; y += 4) {
      g.strokeStyle = random() < 0.5 ? '#6F4524' : '#B57D48';
      g.lineWidth = 1 + random() * 2.5;
      g.beginPath();
      g.moveTo(0, y);
      g.bezierCurveTo(80, y + random() * 12 - 6, 170, y + random() * 12 - 6, 256, y);
      g.stroke();
    }
  });
  softBox(group, 0.66, 0.36, 0.24, 0.05, std('#FFFFFF', 0.45, { map }), 0, 0.36, 0);
  const legMaterial = std('#6B4426', 0.6);
  for (const [x, z] of [[-0.25, -0.07], [0.25, -0.07], [-0.25, 0.07], [0.25, 0.07]]) {
    add(group, new THREE.CylinderGeometry(0.022, 0.014, 0.2, 10), legMaterial, x, 0.095, z)
      .rotation.set(-Math.sign(z) * 0.2, 0, Math.sign(x) * 0.2);
  }

  const brass = std('#D9B46A', 0.3, { metalness: 0.75 });
  add(group, new THREE.CircleGeometry(0.12, 40), std('#D9C9A5', 1), -0.15, 0.36, 0.121);
  add(group, new THREE.TorusGeometry(0.12, 0.012, 10, 48), brass, -0.15, 0.36, 0.122);
  for (let i = -3; i <= 3; i++) {
    const half = Math.sqrt(0.11 ** 2 - (i * 0.03) ** 2);
    add(group, new THREE.BoxGeometry(half * 2, 0.007, 0.006), legMaterial, -0.15, 0.36 + i * 0.03, 0.124);
  }
  softBox(group, 0.24, 0.1, 0.012, 0.005, std('#F6EED8', 0.5), 0.15, 0.43, 0.12);
  add(group, new THREE.BoxGeometry(0.006, 0.075, 0.004), std('#C64B3C', 0.5), 0.18, 0.43, 0.128);
  for (const x of [0.09, 0.21]) {
    add(group, new THREE.CylinderGeometry(0.033, 0.036, 0.035, 24), brass, x, 0.29, 0.135).rotation.x = Math.PI / 2;
  }
  tube(group, [[0.24, 0.53, -0.06], [0.33, 0.7, -0.06], [0.42, 0.87, -0.06]], 0.006, brass, 4);
  addSoftShadow(group, 0.9, 0.5, 0.35);
  return group;
}

/* ---------- 暖光落地灯 ---------- */
function floorLamp() {
  const group = new THREE.Group();
  const metal = std('#7A6448', 0.4, { metalness: 0.6 });
  lathe(group, [[0, 0], [0.25, 0], [0.24, 0.03], [0.06, 0.06], [0, 0.06]], metal);
  add(group, new THREE.CylinderGeometry(0.018, 0.018, 1.5, 12), metal, 0, 0.8, 0);
  add(group, new THREE.CylinderGeometry(0.2, 0.34, 0.42, 48, 1, true), std('#FBE7C2', 0.9, {
    emissive: new THREE.Color('#E8A653'), emissiveIntensity: 0.7, side: THREE.DoubleSide,
  }), 0, 1.69, 0);
  for (const [radius, y] of [[0.2, 1.9], [0.34, 1.48]]) {
    add(group, new THREE.TorusGeometry(radius, 0.012, 8, 48), metal, 0, y, 0).rotation.x = Math.PI / 2;
  }
  add(group, new THREE.SphereGeometry(0.08, 20, 16), new THREE.MeshBasicMaterial({ color: '#FFF3D4' }), 0, 1.6, 0);

  // 用光晕贴图代替真灯
  const halo = paint(128, 128, (g) => {
    const gradient = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    gradient.addColorStop(0, 'rgba(255, 214, 140, 0.55)');
    gradient.addColorStop(1, 'rgba(255, 190, 100, 0)');
    g.fillStyle = gradient;
    g.fillRect(0, 0, 128, 128);
  });
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: halo, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  glow.position.set(0, 1.66, 0);
  glow.scale.set(1.3, 1.1, 1);
  glow.userData.softShadow = true;
  group.add(glow);
  addSoftShadow(group, 1.0, 1.0, 0.35);
  return group;
}

/* ---------- 明信片石墙 ---------- */
function postcard(draw) {
  return std('#FFFFFF', 0.8, {
    map: paint(256, 352, (g) => {
      g.fillStyle = '#FBF7EE';
      g.fillRect(0, 0, 256, 352);
      g.lineCap = 'round';
      draw(g);
    }),
  });
}

function oval(g, x, y, rx, ry, angle, color) {
  g.fillStyle = color;
  g.beginPath();
  g.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
  g.fill();
}

function stroke(g, color, width, ...curve) {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.beginPath();
  g.moveTo(curve[0], curve[1]);
  g.quadraticCurveTo(curve[2], curve[3], curve[4], curve[5]);
  g.stroke();
}

const drawBamboo = (g) => {
  for (const [x, top] of [[88, 40], [150, 90]]) {
    for (let y = 320; y > top; y -= 62) stroke(g, '#6E9A55', 16, x, y, x + 2, y - 26, x + 3, Math.max(top, y - 52));
  }
  [[120, 110, -0.6], [62, 160, 0.7], [185, 150, -0.4], [178, 215, 0.5], [55, 90, -0.8]]
    .forEach(([x, y, a]) => oval(g, x, y, 34, 9, a, '#4F8246'));
};

const drawOlive = (g) => {
  stroke(g, '#8A6A45', 6, 60, 310, 120, 200, 200, 50);
  [[70, 250, 0.3], [130, 262, -0.5], [92, 188, 0.6], [164, 190, -0.4], [134, 124, 0.7], [204, 118, -0.3], [176, 70, 0.9]]
    .forEach(([x, y, a]) => oval(g, x, y, 30, 11, a, '#8CA172'));
  [[116, 225], [170, 135], [112, 150]].forEach(([x, y]) => oval(g, x, y, 12, 15, 0.2, '#55613A'));
};

const drawCherries = (g) => {
  stroke(g, '#5F7F3C', 7, 84, 224, 96, 110, 156, 70);
  stroke(g, '#5F7F3C', 7, 178, 238, 186, 140, 156, 70);
  oval(g, 180, 76, 32, 13, 0.35, '#6E9A4A');
  for (const [x, y] of [[84, 246], [178, 260]]) {
    oval(g, x, y, 42, 40, 0, '#C9363F');
    oval(g, x - 14, y - 12, 11, 7, -0.7, 'rgba(255,255,255,0.8)');
  }
};

const drawPudding = (g) => {
  oval(g, 128, 262, 96, 20, 0, '#B9D3DF');
  g.fillStyle = '#F6D56B';
  g.beginPath();
  g.moveTo(52, 256);
  g.lineTo(78, 140);
  g.quadraticCurveTo(128, 118, 178, 140);
  g.lineTo(204, 256);
  g.quadraticCurveTo(128, 284, 52, 256);
  g.fill();
  g.fillStyle = '#9A5626';
  g.beginPath();
  g.moveTo(78, 140);
  g.quadraticCurveTo(128, 112, 178, 140);
  g.quadraticCurveTo(186, 182, 160, 172);
  g.quadraticCurveTo(140, 198, 118, 170);
  g.quadraticCurveTo(84, 196, 78, 140);
  g.fill();
  oval(g, 128, 106, 15, 15, 0, '#C9363F');
};

function stonePanel() {
  const group = new THREE.Group();
  const random = rng(81);
  const speckle = fabric('#D6CFC2', '#EFEAE0', '#ABA294', 82);
  const stones = ['#D9D0C0', '#BFB6A8', '#EDE6D8', '#ADA598'].map((color) => std(color, 0.95, { map: speckle }));

  add(group, new THREE.BoxGeometry(1.38, 1.58, 0.05), std('#7E776C', 1), 0, 0.8, -0.02).userData.stand = true;
  for (let row = 0; row < 8; row++) {
    let x = -0.7;
    while (x < 0.69) {
      let width = 0.24 + random() * 0.24;
      if (0.7 - x - width < 0.16) width = 0.7 - x;
      add(group, new RoundedBoxGeometry(width - 0.012, 0.188, 0.09, 2, 0.03), stones[Math.floor(random() * 4)],
        x + width / 2, row * 0.2 + 0.1, (random() - 0.5) * 0.016).userData.stand = true;
      x += width;
    }
  }
  const wood = std('#A97C4F', 0.8);
  for (const x of [-0.5, 0.5]) add(group, new THREE.BoxGeometry(0.11, 0.07, 0.5), wood, x, 0.035, 0).userData.stand = true;

  const pin = std('#D8A84B', 0.3, { metalness: 0.6 });
  [[drawBamboo, -0.45, 1.16, 0.06], [drawOlive, 0.46, 1.22, -0.05],
    [drawCherries, -0.36, 0.55, -0.07], [drawPudding, 0.38, 0.58, 0.05]].forEach(([draw, x, y, tilt]) => {
    add(group, new THREE.PlaneGeometry(0.28, 0.385), postcard(draw), x, y, 0.064).rotation.z = tilt;
    add(group, new THREE.SphereGeometry(0.018, 12, 10), pin, x, y + 0.17, 0.07);
  });

  // 棉花花环
  const center = new THREE.Vector3(0.01, 0.98, 0.075);
  add(group, new THREE.TorusGeometry(0.19, 0.022, 8, 48), std('#8A6B47', 1), center.x, center.y, center.z);
  const cotton = std('#FBF8F1', 1);
  const leaf = std('#7D9064', 0.8);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const x = center.x + Math.sin(a) * 0.19, y = center.y + Math.cos(a) * 0.19;
    if (i % 3 === 2) {
      for (const side of [-1, 1]) {
        add(group, new THREE.SphereGeometry(0.04, 10, 8), leaf, x + side * 0.025, y, center.z + 0.015)
          .scale.set(0.45, 1.25, 0.25);
      }
      continue;
    }
    for (const [dx, dy] of [[-0.022, 0.006], [0.022, 0.006], [0, -0.022], [0, 0.022]]) {
      add(group, new THREE.SphereGeometry(0.031, 14, 10), cotton, x + dx, y + dy, center.z + 0.022 + random() * 0.01);
    }
  }
  addSoftShadow(group, 1.8, 0.75, 0.35);
  return group;
}

/* ---------- 揣手小猫 ---------- */
const BODY_YAW = 0.92; // 身子斜卧着：屁股在左后，胸口朝右前
const HEAD_YAW = 0.3;
const HEAD_AT = [0.2, 0.288, 0.152];
const HEAD_SIZE = 1;

/* 尖尖的大耳朵：往里凹的薄壳，根部埋进头里 */
function catEar(width, height, faces) {
  const columns = 16, rows = 18;
  return faces.map(({ sign, deep, paint }) => {
    const positions = [], colors = [], index = [];
    const color = new THREE.Color();
    const patch = new THREE.Color();
    for (let j = 0; j <= rows; j++) {
      const v = j / rows;
      const half = (width / 2) * (1 - v ** 1.25) ** 0.85;
      for (let i = 0; i <= columns; i++) {
        const u = (i / columns) * 2 - 1;
        const dome = 1 - u * u;
        positions.push(u * half, v * height, -0.022 * dome * (1 - v * 0.6) - deep * Math.sqrt(dome) * (1 - v * v) - 0.02 * v * v);
        paint(u, v, (hex) => color.set(hex), (hex, weight) => color.lerp(patch.set(hex), weight));
        colors.push(color.r, color.g, color.b);
      }
    }
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < columns; i++) {
        const a = j * (columns + 1) + i, b = a + 1, c = b + columns + 1, d = a + columns + 1;
        if (sign > 0) index.push(a, b, c, a, c, d);
        else index.push(a, c, b, a, d, c);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    return geometry;
  });
}

function loafCat() {
  const group = new THREE.Group();
  const { smoothstep } = THREE.MathUtils;
  const near = (p, x, y, z, radius) => 1 - smoothstep(Math.hypot(p.x - x, p.y - y, p.z - z), radius * 0.5, radius);
  const turn = (angle) => [Math.sin(angle), Math.cos(angle)];
  const [bs, bc] = turn(BODY_YAW);
  const [hs, hc] = turn(HEAD_YAW);
  const [hx, hy, hz] = HEAD_AT;

  // 身子坐标：x 是猫的左手边，z 朝胸口
  const bodyShape = melt([
    [ellipsoid(0, 0.19, -0.13, 0.19, 0.196, 0.18), 0],
    [ellipsoid(0, 0.212, -0.04, 0.184, 0.21, 0.18), 0.08],
    [ellipsoid(0, 0.224, 0.035, 0.152, 0.188, 0.125), 0.07],
    [ellipsoid(0, 0.138, 0.192, 0.126, 0.135, 0.11), 0.06],
    [ellipsoid(0, 0.075, 0.02, 0.166, 0.09, 0.25), 0.05], // 压平的肚皮
    [capsule([0, 0.24, 0.07], [0, 0.25, 0.2], 0.11, 0.08), 0.05],
    [ellipsoid(-0.12, 0.112, -0.11, 0.086, 0.115, 0.135), 0.028],
    [ellipsoid(0.12, 0.112, -0.11, 0.086, 0.115, 0.135), 0.028],
    [ellipsoid(-0.062, 0.026, 0.27, 0.043, 0.029, 0.055), 0.014],
    [ellipsoid(0.062, 0.026, 0.27, 0.043, 0.029, 0.055), 0.014],
    // 尾巴收在背向镜头的一侧
    [capsule([0.03, 0.07, -0.29], [0.14, 0.045, -0.23], 0.042, 0.04), 0.03],
    [capsule([0.14, 0.045, -0.23], [0.19, 0.034, -0.09], 0.04, 0.034), 0.012],
    [capsule([0.19, 0.034, -0.09], [0.17, 0.028, 0.08], 0.034, 0.024), 0.012],
  ]);
  const headShape = melt([
    [ellipsoid(0, 0.006, -0.008, 0.126, 0.112, 0.108), 0],
    [ellipsoid(-0.062, -0.036, 0.018, 0.078, 0.06, 0.074), 0.035],
    [ellipsoid(0.062, -0.036, 0.018, 0.078, 0.06, 0.074), 0.035],
    [ellipsoid(0, -0.048, 0.078, 0.056, 0.042, 0.048), 0.03],
    [ellipsoid(0, -0.082, 0.05, 0.04, 0.028, 0.036), 0.025],
    [capsule([0, 0.02, 0.086], [0, -0.032, 0.11], 0.024, 0.019), 0.025],
  ]);
  const toBody = (x, y, z) => [x * bc - z * bs, y, x * bs + z * bc];
  const toHead = (x, y, z) => [
    ((x - hx) * hc - (z - hz) * hs) / HEAD_SIZE, (y - hy) / HEAD_SIZE, ((x - hx) * hs + (z - hz) * hc) / HEAD_SIZE,
  ];
  const whole = (x, y, z) =>
    Math.max(smin(bodyShape(...toBody(x, y, z)), headShape(...toHead(x, y, z)) * HEAD_SIZE, 0.03), -y);

  const local = new THREE.Vector3();
  const geometry = paintVertices(softGeometry(whole, [-0.44, -0.022, -0.36], [0.44, 0.48, 0.4], 0.0105), '#FBF3E7', (p, blend) => {
    const b = local.set(...toBody(p.x, p.y, p.z));
    // 花斑边缘抖一抖，免得像贴上去的圆点
    const ragged = 0.016 * Math.sin(p.x * 47 + p.y * 23) * Math.sin(p.y * 41 - p.z * 31) + 0.008 * Math.sin((p.x + p.z) * 83);
    const patch = (x, y, z, radius) => near(b, x + ragged, y - ragged, z + ragged, radius);
    blend('#F3D2AC', Math.max(patch(-0.18, 0.28, 0, 0.115), patch(-0.15, 0.35, -0.05, 0.095)) * 0.75);
    blend('#F5DCBD', patch(0.03, 0.4, -0.12, 0.12) * 0.7);
    const h = local.set(...toHead(p.x, p.y, p.z));
    blend('#FFFDF9', near(h, 0, -0.07, 0.11, 0.1));
    blend('#F1D0A9', near(h, 0, 0.115, 0.02, 0.12) * 0.9);
    for (const side of [-1, 1]) {
      blend('#F1CDA2', near(h, side * 0.095, 0.075, 0, 0.085) * 0.85);
      blend('#EBD3B8', near(h, side * 0.056, 0.004, 0.11, 0.04) * 0.6); // 眼窝
    }
    for (const at of [-0.03, 0, 0.03]) {
      const stripe = 1 - smoothstep(Math.abs(h.x - at * (1 + (h.y - 0.05) * 3)), 0.004, 0.011);
      blend('#E2B180', stripe * smoothstep(h.y, 0.032, 0.062) * smoothstep(h.z, 0.02, 0.07) * 0.8);
    }
  });
  const fur = std('#FFFFFF', 0.95, { map: fabric('#F4F1ED', '#FFFFFF', '#E2D9CC', 91), vertexColors: true });
  add(group, boxUv(geometry, 3), fur);

  const head = new THREE.Group();
  head.position.set(...HEAD_AT);
  head.rotation.y = HEAD_YAW;
  head.scale.setScalar(HEAD_SIZE);
  group.add(head);

  const earFur = std('#FFFFFF', 0.95, { vertexColors: true, side: THREE.DoubleSide });
  const ears = catEar(0.12, 0.158, [
    { sign: 1, deep: 0, paint: (u, v, set, mix) => {
      set('#E6AE9C');
      mix('#F3CDB4', smoothstep(v, 0.35, 0.95));
      mix('#F8E8D6', smoothstep(Math.abs(u), 0.45, 0.92));
    } },
    { sign: -1, deep: 0.022, paint: (u, v, set, mix) => {
      set('#F8E7D3');
      mix('#EFC89C', smoothstep(v, 0.15, 0.6));
    } },
  ]);
  for (const side of [-1, 1]) {
    for (const shell of ears) {
      const ear = add(head, shell, earFur, side * 0.074, 0.05, -0.004);
      ear.rotation.set(-0.08, side * 0.3, -side * 0.6, 'YXZ');
    }
  }

  // 五官贴着脸的曲面走
  const face = (x, y, lift = 0.0015) => onSurface(headShape, [x, y, 0], [0, 0, 1], lift);
  const line = (points, radius, color, lift) =>
    add(head, taperTube(points.map(([x, y]) => face(x, y, lift)), (t) => radius * (0.35 + 0.65 * Math.sin(Math.PI * t)), 20), std(color, 0.6));
  for (const side of [-1, 1]) {
    line([[side * 0.028, 0.002], [side * 0.043, -0.007], [side * 0.063, -0.007], [side * 0.086, 0.01]], 0.0042, '#976A4F', 0.002);
    line([[0, -0.052], [side * 0.008, -0.062], [side * 0.018, -0.063], [side * 0.027, -0.056]], 0.0022, '#AD7A60');
    for (const [from, to] of [[[0.032, -0.047], [0.15, -0.035]], [[0.032, -0.055], [0.146, -0.064]]]) {
      const start = face(side * from[0], from[1], 0.001);
      const end = new THREE.Vector3(side * to[0], to[1], start.z - 0.035);
      const bend = start.clone().lerp(end, 0.5).add(new THREE.Vector3(0, 0.006, 0.014));
      add(head, taperTube([start, bend, end], (t) => 0.0011 * (1 - t * 0.7), 12, 5), std('#FFFDF8', 0.5));
    }
  }
  line([[0, -0.04], [0, -0.047], [0, -0.053]], 0.0022, '#AD7A60');
  const nose = add(head, new THREE.SphereGeometry(1, 20, 14), std('#E5998C', 0.45));
  nose.position.copy(face(0, -0.036, 0));
  nose.scale.set(0.017, 0.011, 0.008);

  // 爪子上的趾缝
  const crease = std('#D9C2A6', 0.9);
  for (const side of [-1, 1]) {
    for (const dx of [-0.015, 0.015]) {
      const points = [0.05, 0.034, 0.018].map((y) => {
        const p = onSurface(bodyShape, [side * 0.062 + dx, y, 0.25], [0, 0, 1], 0.0006);
        return new THREE.Vector3(p.x * bc + p.z * bs, p.y, p.z * bc - p.x * bs);
      });
      add(group, taperTube(points, () => 0.0024, 10, 6), crease);
    }
  }

  addSoftShadow(group, 0.9, 0.76, 0.4);
  group.children.forEach(({ position }) => position.set(position.x - 0.04, position.y, position.z - 0.025)); // 头探出去了，整体挪回中心
  return group;
}

/* ---------- 猫咪靠背坐垫椅（黑猫、奶油猫同款） ---------- */
const CHAIR_PLUSH = {
  black: { base: '#232127', light: '#403E49', dark: '#100F14', seed: 17, eye: '#3A3942' },
  cream: { base: '#ECDFC1', light: '#F9F2DE', dark: '#D2C19B', seed: 23, eye: '#1D191E' },
};

/* 一圈超椭圆弧，t 从 from 到 to */
const superArc = (cx, cy, rx, ry, power, from, to, steps = 16) =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const t = from + ((to - from) * i) / steps;
    const bend = (v) => Math.sign(v) * Math.abs(v) ** (2 / power);
    return [cx + rx * bend(Math.cos(t)), cy + ry * bend(Math.sin(t))];
  });

function catChair(kind) {
  const group = new THREE.Group();
  const plush = CHAIR_PLUSH[kind];
  const fur = std('#FFFFFF', 0.96, { map: fabric(plush.base, plush.light, plush.dark, plush.seed) });
  // 越往中间越鼓
  const swell = (edge, base, extra) => base + extra * Math.sqrt(Math.min(1, Math.max(0, -edge / 0.25)));

  // 坐垫：俯视后边平直、前边圆鼓鼓
  const seatEdge = polygon([
    ...superArc(0.36, -0.2, 0.08, 0.08, 2, -Math.PI / 2, 0, 5),
    ...superArc(0, 0.2, 0.44, 0.42, 2.3, 0, Math.PI, 28),
    ...superArc(-0.36, -0.2, 0.08, 0.08, 2, Math.PI, Math.PI * 1.5, 5),
  ]);
  const seat = (x, y, z) => {
    const edge = seatEdge(x, z);
    return puff(edge, y - 0.103, swell(edge, 0.085, 0.018), 0.082);
  };
  add(group, boxUv(softGeometry(seat, [-0.48, -0.025, -0.32], [0.48, 0.24, 0.66], 0.016), 2.5), fur);

  // 靠背：拱形，两只耳朵缝在肩上
  const backEdge = polygon([
    ...superArc(0.36, 0.07, 0.07, 0.07, 2, -Math.PI / 2, 0, 5),
    ...superArc(0, 0.52, 0.43, 0.48, 2.15, 0, Math.PI, 36),
    ...superArc(-0.36, 0.07, 0.07, 0.07, 2, Math.PI, Math.PI * 1.5, 5),
  ]);
  const earEdges = [-1, 1].map((side) => polygon([[side * 0.13, 0.935], [side * 0.325, 0.815], [side * 0.305, 1.045]]));
  const parts = [[(x, y, z) => {
    const edge = backEdge(x, y);
    return puff(edge, z, swell(edge, 0.094, 0.018), 0.09);
  }, 0]];
  for (const ear of earEdges) parts.push([(x, y, z) => puff(ear(x, y) - 0.028, z, 0.054, 0.046), 0.012]);
  if (kind === 'black') {
    // 头顶那撮打卷的毛
    const curl = new THREE.CatmullRomCurve3(
      [[0, 0.96], [-0.02, 1.065], [0.025, 1.122], [0.087, 1.11], [0.096, 1.055]].map(([x, y]) => new THREE.Vector3(x, y, 0)),
    ).getPoints(10).map((p) => p.toArray());
    for (let i = 0; i < 10; i++) parts.push([capsule(curl[i], curl[i + 1], 0.035 - i * 0.0008), 0.006]);
  }
  const backShape = melt(parts);

  const back = new THREE.Group();
  back.position.set(0, 0.022, -0.34);
  back.rotation.x = -0.2;
  group.add(back);
  add(back, boxUv(softGeometry(backShape, [-0.47, -0.025, -0.15], [0.47, 1.19, 0.15], 0.0145), 2.5), fur);

  // 脸：贴着靠背正面摆
  const face = (x, y, lift) => onSurface(backShape, [x, y, 0], [0, 0, 1], lift);
  const ball = new THREE.SphereGeometry(1, 24, 18);
  const bead = (x, y, lift, size, material) => {
    const mesh = add(back, ball, material);
    mesh.position.copy(face(x, y, lift));
    mesh.scale.set(...size);
  };
  const eye = std(plush.eye, 0.3);
  const white = std('#FBFAF6', 0.7);
  const outline = std('#2C2327', 0.7);
  for (const side of [-1, 1]) {
    bead(side * 0.138, 0.71, -0.004, [0.025, 0.033, 0.014], eye);
    bead(side * 0.031, 0.674, -0.004, [0.038, 0.05, 0.022], white);
    if (kind === 'cream') bead(side * 0.031, 0.674, -0.006, [0.046, 0.058, 0.015], outline);
  }
  bead(0, 0.712, 0.015, [0.014, 0.012, 0.01], std('#1B171B', 0.4));

  if (kind === 'cream') {
    // 额头三道橘纹，顺着头顶绕过去
    const orange = std('#EBA63A', 0.85);
    for (const [x, from, to] of [[-0.066, 0.95, 1.6], [0, 0.85, 1.75], [0.066, 0.95, 1.6]]) {
      const points = Array.from({ length: 7 }, (_, i) => {
        const a = from + ((to - from) * i) / 6;
        return onSurface(backShape, [x, 0.75, 0], [0, Math.sin(a), Math.cos(a)], 0.001);
      });
      add(back, taperTube(points, (t) => 0.012 * (0.3 + 0.7 * Math.sin(Math.PI * t)), 24), orange);
    }
  }

  addSoftShadow(group, 1.1, 1.4, 0.45);
  return group;
}

/* ---------- 画架油画 ---------- */
/* 一根从 from 到 to 的木条 */
function strut(group, from, to, width, depth, material) {
  const start = new THREE.Vector3(...from);
  const along = new THREE.Vector3(...to).sub(start);
  const mesh = add(group, new RoundedBoxGeometry(width, along.length(), depth, 2, Math.min(width, depth) * 0.3), material);
  mesh.position.copy(start).addScaledVector(along, 0.5);
  mesh.quaternion.setFromUnitVectors(UP, along.normalize());
  return mesh;
}

/* 木纹材质；vertical 表示纹理顺着高度走 */
function grain(base, seed, vertical = false, dark = '#6B4122', light = '#F0CC98') {
  const map = paint(256, 256, (g) => {
    const random = rng(seed);
    g.fillStyle = base;
    g.fillRect(0, 0, 256, 256);
    for (let at = 2; at < 256; at += 6) {
      g.globalAlpha = 0.2 + random() * 0.25;
      const color = random() < 0.6 ? dark : light;
      const bend = at + random() * 14 - 7;
      if (vertical) stroke(g, color, 1 + random() * 2, at, 0, bend, 128, at, 256);
      else stroke(g, color, 1 + random() * 2, 0, at, 128, bend, 256, at);
    }
  });
  return std('#FFFFFF', 0.55, { map });
}

const paintStillLife = () => paint(384, 490, (g, w, h) => {
  const random = rng(93);
  g.fillStyle = '#E9DBB8';
  g.fillRect(0, 0, w, h);
  g.lineCap = 'round';

  // 右上：花格窗和斜射进来的光
  for (let x = 160; x <= 350; x += 24) stroke(g, '#96493A', 7, x, 26, x + 6, 140, x + 12, 262);
  for (let y = 40; y <= 250; y += 30) stroke(g, '#96493A', 6, 160, y, 260, y + 5, 362, y + 10);
  g.globalAlpha = 0.75;
  for (let k = 0; k < 5; k++) stroke(g, '#F3E8CA', 11, 196 + k * 30, 20, 260 + k * 30, 150, 300 + k * 30, 300);
  g.globalAlpha = 1;

  // 左上：怀表
  oval(g, 98, 40, 13, 15, 0, '#A77B3C');
  oval(g, 98, 118, 68, 68, 0, '#A77B3C');
  oval(g, 98, 118, 56, 56, 0, '#F1E6C6');
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    stroke(g, '#5A3D28', 3, 98 + Math.sin(a) * 44, 118 - Math.cos(a) * 44, 98 + Math.sin(a) * 47, 118 - Math.cos(a) * 47,
      98 + Math.sin(a) * 50, 118 - Math.cos(a) * 50);
  }
  stroke(g, '#3E2A1E', 4, 98, 118, 98, 100, 98, 82);
  stroke(g, '#3E2A1E', 5, 98, 118, 112, 124, 124, 134);

  // 小画框
  g.fillStyle = '#B48A4A';
  g.fillRect(48, 196, 96, 88);
  g.fillStyle = '#8F9C74';
  g.fillRect(58, 206, 76, 68);
  oval(g, 96, 246, 18, 26, 0, '#E5CFA4');

  // 摊开的书
  [[[150, 352], [252, 318], [268, 440], [166, 462]], [[252, 318], [340, 344], [352, 446], [268, 440]]].forEach((page, i) => {
    g.fillStyle = i ? '#E6D2A2' : '#F1E3BC';
    g.beginPath();
    page.forEach(([x, y], k) => g[k ? 'lineTo' : 'moveTo'](x, y));
    g.closePath();
    g.fill();
  });
  for (let k = 0; k < 8; k++) {
    stroke(g, '#9B8259', 2, 166, 362 + k * 11, 206, 350 + k * 11, 248, 338 + k * 11);
    stroke(g, '#9B8259', 2, 268, 340 + k * 11, 300, 348 + k * 11, 334, 358 + k * 11);
  }

  // 右下：深红的枫叶
  [[330, 318, 38], [352, 378, 30], [300, 296, 24]].forEach(([x, y, r]) => {
    g.fillStyle = r > 30 ? '#7E2B2C' : '#9C3A36';
    g.beginPath();
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const at = i % 2 ? r * 0.4 : r;
      g.lineTo(x + Math.sin(a) * at, y - Math.cos(a) * at);
    }
    g.fill();
  });

  // 花束
  for (let i = 0; i < 46; i++) {
    const a = random() * Math.PI * 2, r = random() ** 0.6 * 72;
    oval(g, 150 + Math.cos(a) * r, 316 + Math.sin(a) * r * 0.75, 22, 8, a, ['#56713F', '#6F8A4C', '#3F5A34'][i % 3]);
  }
  [[132, 290], [170, 304], [142, 330], [184, 270], [112, 326]].forEach(([x, y]) => {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      oval(g, x + Math.cos(a) * 11, y + Math.sin(a) * 11, 12, 9, a, '#FBF6E6');
    }
    oval(g, x, y, 6, 6, 0, '#D9A441');
  });

  // 缎带蝴蝶结
  [-1, 1].forEach((s) => {
    g.fillStyle = '#B69344';
    g.beginPath();
    g.moveTo(132, 392);
    g.bezierCurveTo(132 + s * 44, 340, 132 + s * 96, 384, 132 + s * 58, 408);
    g.quadraticCurveTo(132 + s * 30, 416, 132, 392);
    g.fill();
    stroke(g, '#8C6F2E', 11, 132, 396, 132 + s * 16, 430, 132 + s * 48, 458);
  });
  oval(g, 132, 394, 14, 12, 0, '#8C6F2E');

  g.strokeStyle = '#F7F1E2';
  g.lineWidth = 24;
  g.strokeRect(12, 12, w - 24, h - 24);
});

/* 沿几条藤蔓长叶子，crown 是顶上那一簇的中心 */
function ivy(group, strands, crown, seed) {
  const random = rng(seed);
  const vine = std('#5D6B3A', 0.9);
  const curves = strands.map((points) => new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))));
  curves.forEach((curve) => add(group, new THREE.TubeGeometry(curve, 40, 0.006, 6), vine));
  const per = 17, top = 40;
  scatter(group, leafGeometry(0.095, 0.064, 0.2, 0.35), curves.length * per + top, (dummy, i) => {
    const hanging = i < curves.length * per;
    if (hanging) {
      dummy.position.copy(curves[Math.floor(i / per)].getPoint(((i % per) + random()) / per));
      dummy.rotation.set(random() * 0.9 - 0.3, random() * 1.4 - 0.7, Math.PI + random() * 2.4 - 1.2);
    } else {
      dummy.position.set(
        crown[0] + (random() - 0.5) * 0.46, crown[1] + (random() - 0.35) * 0.2, crown[2] + (random() - 0.4) * 0.2);
      dummy.rotation.set(random() * 1.2 - 0.6, random() * 1.6 - 0.8, random() * Math.PI * 2);
    }
    dummy.scale.setScalar(0.7 + random() * 0.6);
    return ['#4E7A48', '#66924F', '#3B6339', '#7FA366'][Math.floor(random() * 4)];
  }, 0.6, THREE.DoubleSide);
}

function easel() {
  const group = new THREE.Group();
  const wood = grain('#CD9A5E', 94, true);
  const rail = grain('#C28E54', 95);
  for (const side of [-1, 1]) strut(group, [side * 0.38, 0.01, 0.3], [side * 0.06, 2.1, -0.02], 0.055, 0.045, wood);
  strut(group, [0, 0.52, 0.215], [0, 2.18, -0.038], 0.05, 0.04, wood);
  strut(group, [0, 1.92, -0.03], [0, 0.01, -0.52], 0.05, 0.04, wood);
  softBox(group, 0.72, 0.05, 0.035, 0.012, rail, 0, 0.52, 0.248);
  softBox(group, 0.92, 0.05, 0.13, 0.014, rail, 0, 0.9, 0.205);
  softBox(group, 0.92, 0.035, 0.025, 0.008, rail, 0, 0.94, 0.262);
  softBox(group, 0.15, 0.065, 0.09, 0.014, rail, 0, 1.96, 0.05);

  const edge = std('#F3ECDD', 0.8);
  const face = std('#FFFFFF', 0.75, { map: paintStillLife() });
  add(group, new THREE.BoxGeometry(0.8, 1.02, 0.045), [edge, edge, edge, edge, face, edge], 0, 1.429, 0.136)
    .rotation.x = -0.151;

  ivy(group, [
    [[0.04, 2.2, 0], [0.24, 2.17, 0.13], [0.36, 1.92, 0.19], [0.32, 1.63, 0.21], [0.39, 1.4, 0.23]],
    [[0, 2.2, 0], [-0.12, 2.18, 0.13], [-0.13, 1.93, 0.16], [-0.04, 1.72, 0.19], [-0.08, 1.56, 0.21]],
    [[0, 2.2, -0.02], [-0.27, 2.22, 0.06], [-0.44, 1.98, 0.1], [-0.47, 1.66, 0.11]],
    [[0, 2.21, -0.03], [0.3, 2.29, 0.01], [0.49, 2.08, 0.03], [0.51, 1.8, 0.07]],
  ], [0.02, 2.21, 0.03], 96);

  addSoftShadow(group, 1.15, 1.15, 0.35).position.z = -0.1;
  return group;
}

/* ---------- 绘本推车 ---------- */
/* 把侧面轮廓挤成一块圆边木板，中心落在 z 上 */
function plank(group, shape, thickness, material, z) {
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: thickness - 0.016, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2, curveSegments: 20,
  });
  return add(group, geometry, material, 0, 0, z - (thickness - 0.016) / 2);
}

function wheel(group, x, y, z, radius, wood, hub) {
  add(group, new THREE.CylinderGeometry(radius, radius, 0.045, 36), wood, x, y, z).rotation.x = Math.PI / 2;
  add(group, new THREE.TorusGeometry(radius - 0.008, 0.009, 8, 36), wood, x, y, z + Math.sign(z) * 0.02);
  add(group, new THREE.CylinderGeometry(radius * 0.2, radius * 0.2, 0.062, 16), hub, x, y, z).rotation.x = Math.PI / 2;
}

function walkerCart() {
  const group = new THREE.Group();
  const white = std('#F6F2E8', 0.55);
  const wood = grain('#C9955A', 97);
  const wheelWood = std('#A8713F', 0.65);
  const hub = std('#6E4626', 0.7);

  // 侧板：后面高高翘起的圆头立柱，前面一截矮帮
  const side = new THREE.Shape();
  side.moveTo(-0.33, 0.13);
  side.lineTo(0.33, 0.13);
  side.quadraticCurveTo(0.39, 0.13, 0.39, 0.2);
  side.lineTo(0.39, 0.33);
  side.quadraticCurveTo(0.39, 0.41, 0.3, 0.41);
  side.lineTo(-0.08, 0.41);
  side.quadraticCurveTo(-0.2, 0.42, -0.2, 0.55);
  side.lineTo(-0.2, 0.66);
  side.absarc(-0.28, 0.66, 0.08, 0, Math.PI);
  side.lineTo(-0.36, 0.19);
  side.quadraticCurveTo(-0.36, 0.13, -0.33, 0.13);

  for (const s of [-1, 1]) {
    plank(group, side, 0.046, white, s * 0.21);
    for (const x of [-0.25, 0.27]) wheel(group, x, 0.095, s * 0.262, 0.095, wheelWood, hub);
  }
  add(group, new THREE.CylinderGeometry(0.021, 0.021, 0.54, 16), wood, -0.28, 0.66, 0).rotation.x = Math.PI / 2;
  for (const s of [-1, 1]) add(group, new THREE.SphereGeometry(0.027, 16, 12), wheelWood, -0.28, 0.66, s * 0.272);

  softBox(group, 0.69, 0.035, 0.39, 0.01, wood, 0.015, 0.168, 0);
  softBox(group, 0.032, 0.15, 0.39, 0.01, wood, 0.355, 0.255, 0);
  softBox(group, 0.032, 0.21, 0.39, 0.01, wood, -0.315, 0.285, 0);

  // [x, 厚, 高, 颜色, 倾斜]
  const pages = std('#F7F1E1', 0.9);
  [[-0.255, 0.058, 0.34, '#B5473C', 0.04], [-0.19, 0.044, 0.29, '#EADFC4', 0], [-0.135, 0.056, 0.32, '#3C506E', -0.03],
    [-0.04, 0.046, 0.28, '#6F8A66', 0.3]].forEach(([x, thickness, height, color, lean]) => {
    const book = new THREE.Group();
    book.position.set(x, 0.185, 0);
    book.rotation.z = lean;
    group.add(book);
    softBox(book, thickness, height, 0.31, 0.008, std(color, 0.75), 0, height / 2, 0);
    softBox(book, thickness * 0.7, 0.008, 0.295, 0.003, pages, 0, height, 0);
  });
  [['#C4584A', 0.212, 0.25], ['#E4D3AE', 0.258, 0.22]].forEach(([color, y, w], i) => {
    softBox(group, w, 0.044, 0.3 - i * 0.02, 0.008, std(color, 0.8), 0.19, y, 0).rotation.y = i * 0.12;
  });

  addSoftShadow(group, 1.05, 0.8, 0.4);
  return group;
}

/* ---------- 木头小拖车 ---------- */
function pullToy() {
  const group = new THREE.Group();
  const cream = std('#EFD9A9', 0.6);
  const wheelWood = std('#8E5530', 0.65);
  const hub = std('#5C371C', 0.7);

  // 圆脑袋、凹下去的背、翘起来的尾巴
  const side = new THREE.Shape();
  side.moveTo(-0.23, 0.09);
  side.lineTo(0.24, 0.09);
  side.quadraticCurveTo(0.29, 0.09, 0.3, 0.14);
  side.lineTo(0.315, 0.31);
  side.quadraticCurveTo(0.32, 0.39, 0.26, 0.37);
  side.bezierCurveTo(0.2, 0.3, 0.16, 0.25, 0.08, 0.255);
  side.bezierCurveTo(-0.02, 0.265, -0.04, 0.41, -0.13, 0.445);
  side.bezierCurveTo(-0.23, 0.48, -0.31, 0.4, -0.31, 0.28);
  side.quadraticCurveTo(-0.31, 0.13, -0.23, 0.09);

  for (const s of [-1, 1]) {
    plank(group, side, 0.046, cream, s * 0.095);
    add(group, new THREE.SphereGeometry(0.017, 14, 10), std('#4A2F1E', 0.5), -0.19, 0.335, s * 0.119).scale.z = 0.5;
    for (const x of [-0.17, 0.18]) wheel(group, x, 0.085, s * 0.147, 0.085, wheelWood, hub);
  }
  softBox(group, 0.52, 0.03, 0.15, 0.008, grain('#C9955A', 98), 0, 0.14, 0);
  addSoftShadow(group, 0.85, 0.5, 0.4);
  return group;
}

/* ---------- 纸巾架 ---------- */
function paperTowel() {
  const group = new THREE.Group();
  const wood = grain('#D3A569', 99, true);
  const paper = std('#FFFFFF', 0.95, { map: fabric('#F9F6EF', '#FFFFFF', '#ECE6D9', 100, 3, 3) });
  lathe(group, [[0, 0], [0.152, 0], [0.162, 0.014], [0.158, 0.034], [0.145, 0.042], [0, 0.042]], wood);
  lathe(group, [[0.03, 0.042], [0.112, 0.042], [0.121, 0.052], [0.121, 0.49], [0.112, 0.5], [0.03, 0.5]], paper);
  add(group, new THREE.TorusGeometry(0.042, 0.007, 8, 32), std('#C4A275', 0.9), 0, 0.501, 0).rotation.x = Math.PI / 2;
  // 纸边
  tube(group, [[0.083, 0.05, 0.09], [0.083, 0.27, 0.09], [0.083, 0.493, 0.09]], 0.0035, std('#E4DCCB', 0.95), 4);

  // 中间的木杆和顶上的小熊头
  add(group, new THREE.CylinderGeometry(0.023, 0.025, 0.55, 16), wood, 0, 0.315, 0);
  const knob = std('#D9AE72', 0.7);
  add(group, new THREE.SphereGeometry(0.047, 24, 18), knob, 0, 0.628, 0).scale.set(1, 1.04, 0.86);
  for (const side of [-1, 1]) {
    add(group, new THREE.SphereGeometry(0.019, 14, 10), knob, side * 0.031, 0.668, 0);
    add(group, new THREE.SphereGeometry(0.0055, 8, 6), std('#5B3E2A', 0.6), side * 0.017, 0.636, 0.04);
  }
  add(group, new THREE.SphereGeometry(0.0065, 8, 6), std('#5B3E2A', 0.6), 0, 0.62, 0.042);
  addSoftShadow(group, 0.48, 0.48, 0.4);
  return group;
}

/* ---------- 梯形书架 ---------- */
/* 一本封面朝外、微微后仰的书 */
function faceOutBook(group, x, y, z, width, height, base, draw) {
  const side = std(base, 0.8);
  const front = draw ? std('#FFFFFF', 0.75, {
    map: paint(256, 340, (g) => {
      g.fillStyle = base;
      g.fillRect(0, 0, 256, 340);
      g.lineCap = 'round';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      draw(g);
    }),
  }) : side;
  add(group, new THREE.BoxGeometry(width, height, 0.045), [side, side, side, side, front, side], x, y + height / 2, z)
    .rotation.x = -0.15;
}

const MINCHO = '"Yu Mincho", "MS Mincho", "Songti SC", SimSun, serif';

const coverCloud = (g) => {
  for (const [x, y, r] of [[196, 96, 52], [160, 128, 40], [214, 150, 46], [190, 196, 34], [230, 214, 30], [70, 270, 14], [96, 282, 10]]) {
    oval(g, x, y, r, r * 0.86, 0, '#F3EFE0');
  }
  g.fillStyle = '#FBF8EE';
  g.fillRect(60, 160, 112, 34);
  stroke(g, '#6E7E8C', 6, 74, 177, 116, 177, 158, 177);
};

const coverSutra = (g) => {
  g.fillStyle = '#F6F2E4';
  g.fillRect(104, 54, 48, 184);
  g.fillStyle = '#2F2A24';
  g.font = `600 36px ${MINCHO}`;
  [...'般若心経'].forEach((char, i) => g.fillText(char, 128, 82 + i * 43));
};

const coverNight = (g) => {
  const random = rng(103);
  for (let i = 0; i < 60; i++) {
    oval(g, random() * 256, random() * 240, 1.6, 1.6, 0, random() < 0.3 ? '#F0D57E' : '#AEBBD6');
  }
  stroke(g, '#8C7B55', 5, 250, 10, 190, 40, 176, 112);
  for (const [x, y, a] of [[212, 36, 0.8], [190, 58, -0.4], [200, 82, 0.6], [172, 92, -0.7]]) oval(g, x, y, 14, 6, a, '#C9B469');
  stroke(g, '#D9C27A', 7, 46, 128, 104, 124, 190, 128);
  stroke(g, '#D9C27A', 4, 130, 154, 160, 152, 196, 154);
  // 坐着看星星的小孩
  oval(g, 76, 222, 24, 24, 0, '#6B4A32');
  oval(g, 82, 228, 18, 18, 0, '#EBC9A6');
  oval(g, 78, 266, 25, 30, -0.2, '#D9B667');
  stroke(g, '#E8E2D2', 17, 86, 282, 130, 252, 144, 286);
  g.fillStyle = '#EDE8DA';
  g.fillRect(0, 298, 256, 42);
  stroke(g, '#6A6458', 4, 56, 319, 128, 319, 200, 319);
};

const coverMaiko = (g) => {
  for (const [x, y] of [[30, 42], [64, 26], [224, 40], [206, 76], [36, 300]]) {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      oval(g, x + Math.cos(a) * 9, y + Math.sin(a) * 9, 9, 7, a, '#E2A6A0');
    }
  }
  oval(g, 126, 104, 42, 36, 0, '#211C1C');
  oval(g, 126, 164, 72, 62, 0, '#211C1C');
  g.fillStyle = '#F2D6B8';
  g.fillRect(108, 210, 36, 66);
  oval(g, 126, 186, 46, 52, 0, '#F2D6B8');
  stroke(g, '#211C1C', 13, 78, 172, 122, 124, 176, 176);
  for (const x of [108, 146]) stroke(g, '#4A3228', 4, x - 10, 188, x, 193, x + 10, 188);
  stroke(g, '#B8433A', 6, 116, 214, 126, 219, 136, 214);
  oval(g, 126, 322, 104, 66, 0, '#8E3B3A');
  stroke(g, '#F7F1E2', 15, 90, 266, 112, 296, 134, 322);
  stroke(g, '#F7F1E2', 15, 164, 266, 146, 290, 126, 312);
};

const coverIkikata = (g) => {
  g.fillStyle = '#1E1B18';
  for (const [char, x, y, size] of [['生', 162, 82, 104], ['き', 122, 166, 62], ['方', 90, 240, 104]]) {
    g.font = `700 ${size}px ${MINCHO}`;
    g.fillText(char, x, y);
  }
  g.fillStyle = '#DDD5C2';
  g.fillRect(0, 300, 256, 40);
  stroke(g, '#7A7264', 4, 40, 320, 128, 320, 216, 320);
};

function ladderShelf() {
  const group = new THREE.Group();
  const post = grain('#7E4C2C', 104, true);
  const board = grain('#8A5634', 105);
  const lean = (y) => 0.09 - 0.1545 * y; // 立柱往后靠
  for (const side of [-1, 1]) strut(group, [side * 0.54, 0.01, lean(0)], [side * 0.54, 2.2, lean(2.2)], 0.06, 0.07, post);

  // [层板顶面高度, 进深]，越往上越浅
  const [low, mid, high] = [[0.3, 0.3], [0.92, 0.26], [1.54, 0.22]].map(([y, depth]) => {
    const z = lean(y) + depth / 2 - 0.06;
    softBox(group, 1.08, 0.045, depth, 0.01, board, 0, y - 0.022, z);
    softBox(group, 1.04, 0.05, 0.025, 0.008, board, 0, y + 0.015, z + depth / 2 - 0.012);
    softBox(group, 1.04, 0.065, 0.022, 0.008, board, 0, y + 0.31, lean(y + 0.31));
    return { y, z };
  });

  faceOutBook(group, -0.26, high.y, high.z, 0.34, 0.43, '#A3C2D4', coverCloud);
  faceOutBook(group, -0.04, high.y, high.z - 0.02, 0.09, 0.45, '#24211F');
  faceOutBook(group, 0.24, high.y, high.z, 0.42, 0.5, '#EEE9D8', coverSutra);

  faceOutBook(group, -0.26, mid.y, mid.z, 0.38, 0.46, '#222C45', coverNight);
  faceOutBook(group, 0.31, mid.y, mid.z - 0.01, 0.3, 0.36, '#F4EDDD', coverMaiko);

  faceOutBook(group, -0.29, low.y, low.z - 0.05, 0.32, 0.4, '#E6DCC4');
  faceOutBook(group, 0.32, low.y, low.z - 0.05, 0.3, 0.37, '#F1EDE2');
  faceOutBook(group, 0.2, low.y, low.z - 0.09, 0.34, 0.45, '#D8CBB0');
  faceOutBook(group, 0.01, low.y, low.z + 0.03, 0.36, 0.46, '#F7F4EC', coverIkikata);

  // 中层的干花小瓶、金色铃铛和小白盒
  const random = rng(106);
  const stem = std('#8A6B45', 0.9);
  add(group, new THREE.CylinderGeometry(0.042, 0.048, 0.12, 24),
    std('#DCEBE7', 0.1, { transparent: true, opacity: 0.45 }), 0.04, mid.y + 0.06, mid.z + 0.03);
  for (let i = 0; i < 9; i++) {
    const x = 0.04 + (random() - 0.5) * 0.2;
    const y = mid.y + 0.22 + random() * 0.17;
    const z = mid.z + 0.03 + (random() - 0.5) * 0.07;
    tube(group, [[0.04, mid.y + 0.02, mid.z + 0.03], [(x + 0.04) / 2, mid.y + 0.15, z], [x, y, z]], 0.0035, stem, 10);
    add(group, new THREE.IcosahedronGeometry(0.017 + random() * 0.012),
      std(['#D9B9A0', '#B9776B', '#EFE3C8', '#9C7A58'][i % 4], 0.95), x, y, z);
  }
  add(group, new THREE.SphereGeometry(0.036, 24, 18), std('#E0B45A', 0.25, { metalness: 0.75 }),
    0.07, mid.y + 0.08, mid.z + 0.085);
  softBox(group, 0.12, 0.05, 0.07, 0.012, std('#F4F1EA', 0.5), 0.11, mid.y + 0.025, mid.z + 0.08);

  addSoftShadow(group, 1.45, 0.75, 0.4);
  return group;
}

/* ---------- 圆形簇绒坐垫 ---------- */
const MAT_R = 0.46;

/* 在拉正的俯视照片上描的点（圆心 320,320，半径 285.7）转到地面坐标，turn 把图案摆正 */
const matPoints = (turn, text) => {
  const a = (turn * Math.PI) / 180;
  const k = MAT_R / 285.7;
  return text.split(' ').map((pair) => {
    const [x, y] = pair.split(',').map((v) => Number(v) - 320);
    return [(x * Math.cos(a) - y * Math.sin(a)) * k, (x * Math.sin(a) + y * Math.cos(a)) * k];
  });
};

/* 一层层小绒球画出毛茸茸的色块 */
function matTexture({ base, rim, shade, regions, paintOn }, seed) {
  return paint(512, 512, (g) => {
    const random = rng(seed);
    const at = (v) => (v / MAT_R / 2 + 0.5) * 512;
    const tuft = (x, y, color, r = 2 + random() * 2.2) => oval(g, x, y, r, r * (0.6 + random() * 0.6), random() * 3, color);

    g.fillStyle = rim;
    g.fillRect(0, 0, 512, 512);
    oval(g, 256, 256, 241, 241, 0, base[0]);
    for (let i = 0; i < 9000; i++) {
      const a = random() * Math.PI * 2;
      const r = Math.sqrt(random()) * 254;
      tuft(256 + Math.sin(a) * r, 256 + Math.cos(a) * r, r > 238 ? (i % 2 ? rim : base[1]) : base[i % base.length]);
    }
    shade?.(g);

    for (const { tones, points } of regions) {
      const outline = points.map(([x, z]) => [at(x), at(z)]);
      g.fillStyle = tones[0];
      g.beginPath();
      outline.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y));
      g.fill();
      const inside = polygon(outline);
      const xs = outline.map((p) => p[0]), ys = outline.map((p) => p[1]);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      for (let i = 0; i < ((x1 - x0) * (y1 - y0)) / 16; i++) {
        const x = x0 + random() * (x1 - x0), y = y0 + random() * (y1 - y0);
        if (inside(x, y) < -2) tuft(x, y, tones[Math.floor(random() * tones.length)]);
      }
      outline.forEach(([ax, ay], i) => {
        const [bx, by] = outline[(i + 1) % outline.length];
        const steps = Math.ceil(Math.hypot(bx - ax, by - ay) / 3);
        for (let s = 0; s < steps; s++) {
          tuft(ax + ((bx - ax) * s) / steps + random() * 5 - 2.5, ay + ((by - ay) * s) / steps + random() * 5 - 2.5, tones[0], 1.5 + random() * 2);
        }
      });
    }
    paintOn?.(g, at, random);
  });
}

/* 剖面扫一圈成圆垫；图案处微微鼓起，再加一层绒面起伏 */
function matGeometry(regions, seed) {
  const H = 0.066, E = 0.042, SEG = 160;
  const profile = [];
  for (let i = 0; i <= 56; i++) profile.push([((MAT_R - E) * i) / 56, H, true]);
  for (let i = 1; i <= 8; i++) {
    const a = (i / 8) * (Math.PI / 2);
    profile.push([MAT_R - E + Math.sin(a) * E, H - E + Math.cos(a) * E, true]);
  }
  profile.push([MAT_R - 0.004, 0.012], [MAT_R - 0.03, 0], [0, 0]);

  const random = rng(seed);
  const table = Array.from({ length: 4096 }, () => random());
  const noise = (x, z) => {
    const u = x / 0.017, v = z / 0.017;
    const i = Math.floor(u), j = Math.floor(v);
    const at = (a, b) => table[((b & 63) << 6) | (a & 63)];
    const s = u - i, t = v - j;
    return (at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t) + (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t - 0.5;
  };
  const raised = regions.map(({ points }) => polygon(points));

  const positions = [], uvs = [], faces = [], rings = [];
  for (const [r, y, fuzzy] of profile) {
    const ring = [];
    for (let j = 0; j < (r ? SEG : 1); j++) {
      const a = (j / SEG) * Math.PI * 2;
      const x = Math.sin(a) * r, z = Math.cos(a) * r;
      let lift = 0;
      if (fuzzy) {
        const edge = Math.min(...raised.map((shape) => shape(x, z)));
        lift = noise(x, z) * 0.012 + 0.009 * THREE.MathUtils.smoothstep(-edge, -0.006, 0.01);
      }
      ring.push(positions.length / 3);
      positions.push(x, y + lift, z);
      uvs.push(x / MAT_R / 2 + 0.5, 0.5 - z / MAT_R / 2);
    }
    rings.push(ring);
  }
  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < SEG; j++) {
      const [a, b] = [rings[i], rings[i + 1]];
      const a0 = a[j % a.length], a1 = a[(j + 1) % a.length];
      const b0 = b[j % b.length], b1 = b[(j + 1) % b.length];
      if (b0 !== b1) faces.push(a0, b0, b1);
      if (a0 !== a1) faces.push(a0, b1, a1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return geometry;
}

function tuftedMat(design, seed) {
  const group = new THREE.Group();
  add(group, matGeometry(design.regions, seed), std('#FFFFFF', 0.96, { map: matTexture(design, seed) }));
  addSoftShadow(group, MAT_R * 2.35, MAT_R * 2.35, 0.34, 0.004);
  return group;
}

/* ---------- 橡子坐垫 ---------- */
function acornMat() {
  const on = (text) => matPoints(-170, text);
  const nut = on('232,93 250,128 290,132 340,135 375,148 405,175 410,195 385,215 345,232 300,250 260,270 215,290 185,308 160,305 143,290 142,250 148,222 170,200 200,170 214,140 222,108');
  const cap = on('180,330 215,310 260,285 300,262 340,240 380,220 415,218 440,235 462,270 478,310 482,350 480,395 470,440 445,480 420,505 385,522 340,522 300,522 270,505 240,470 215,430 195,390 182,355');
  return tuftedMat({
    base: ['#EFE7DA', '#F7F1E6', '#E6DCCB'],
    rim: '#DCD6CB',
    regions: [
      { tones: ['#ECB53F', '#F4C556', '#E0A431'], points: nut },
      { tones: ['#A2744A', '#B28A62', '#8A5F39'], points: cap },
    ],
    // 坐垫靠橡子帽的那一侧底色偏驼
    shade: (g) => {
      const warm = g.createLinearGradient(0, 0, 0, 512);
      warm.addColorStop(0, 'rgba(196,158,108,.62)');
      warm.addColorStop(0.5, 'rgba(196,158,108,0)');
      g.fillStyle = warm;
      g.beginPath();
      g.arc(256, 256, 241, 0, Math.PI * 2);
      g.fill();
    },
    paintOn: (g, at, random) => {
      const px = (points) => points.map(([x, z]) => [at(x), at(z)]);
      g.save();
      g.beginPath();
      px(cap).forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y));
      g.clip();
      g.lineCap = 'round';
      // 帽子上的菱格：一组浅色斜纹，再叠一组淡的
      for (const [from, to, step, alpha, width] of [['150,150', '400,450', 40, 0.9, 6], ['430,160', '290,540', 46, 0.62, 5]]) {
        const [a, b] = px(on(`${from} ${to}`));
        const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const side = [(a[1] - b[1]) / length, (b[0] - a[0]) / length];
        g.globalAlpha = alpha;
        for (let n = -9; n <= 9; n++) {
          const shift = n * step * (256 / 285.7);
          for (let t = -0.4; t < 1.4; t += 4 / length) {
            oval(g, a[0] + (b[0] - a[0]) * t + side[0] * shift + random() * 3 - 1.5, a[1] + (b[1] - a[1]) * t + side[1] * shift + random() * 3 - 1.5,
              width / 2, width / 2.6, random() * 3, '#E8D5B8');
          }
        }
      }
      g.restore();
      // 脸和旁边两小撮碎花
      const k = 256 / 285.7;
      for (const [points, r, color] of [['220,218 282,224', 10.5, '#3B260F'], ['252,213 265,190', 8, '#3B260F'], ['505,185 530,245', 17, '#A8977F']]) {
        for (const [x, y] of px(on(points))) {
          for (let i = 0; i < 26; i++) {
            oval(g, x + (random() - 0.5) * r * 1.2 * k, y + (random() - 0.5) * r * 1.2 * k, r * 0.42 * k, r * 0.38 * k, random() * 3, color);
          }
        }
      }
    },
  }, 111);
}

/* ---------- 黑猫抱毛线球坐垫 ---------- */
function ballCatMat() {
  const on = (text) => matPoints(-120, text);
  const ball = on('135,215 170,160 230,128 290,124 350,135 410,165 440,205 442,262 430,312 400,357 360,392 310,410 260,407 205,392 160,360 135,315 128,265');
  const cat = on('445,190 462,196 468,240 486,208 505,215 520,240 526,272 545,292 562,310 563,330 576,358 600,381 570,385 545,378 530,395 532,430 530,448 505,450 490,448 478,455 465,480 455,495 420,515 390,528 340,535 300,545 280,540 230,520 220,470 235,410 300,408 340,398 385,376 410,352 432,318 442,288 440,250');
  const group = tuftedMat({
    base: ['#F1E5C1', '#F8EFD4', '#E9DBB2'],
    rim: '#EBE6D9',
    regions: [
      { tones: ['#7DA95A', '#94BF6F', '#689449'], points: ball },
      { tones: ['#46281E', '#54332A', '#371D15'], points: cat },
    ],
    paintOn: (g, at, random) => {
      const px = (text) => on(text).map(([x, z]) => [at(x), at(z)]);
      const k = 256 / 285.7;
      // 球上露出来的线头
      g.fillStyle = '#46281E';
      g.beginPath();
      px('258,335 285,321 312,327 320,345 312,357 300,343 290,346 283,375 270,394 256,385 268,369 274,350 264,343')
        .forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y));
      g.fill();
      const [[dx, dy]] = px('306,372');
      oval(g, dx, dy, 8, 8, 0, '#46281E');
      for (const [x, y] of px('519,347 488,400')) {
        for (let i = 0; i < 44; i++) {
          const a = (i / 44) * Math.PI * 2;
          oval(g, x + Math.cos(a) * 14 * k, y + Math.sin(a) * 14 * k, 5 * k, 4.4 * k, random() * 3, i % 3 ? '#93B567' : '#AFC982');
        }
        oval(g, x, y, 7.5 * k, 7.5 * k, 0, '#332A10');
      }
    },
  }, 113);
  // 缝在边上的水洗标
  const [[x, z]] = matPoints(-120, '484,66');
  const tag = softBox(group, 0.1, 0.008, 0.075, 0.003, std('#F7F5EF', 0.85), x * 1.02, 0.016, z * 1.02);
  tag.rotation.y = -Math.atan2(z, x);
  return group;
}

/* ---------- 藤编娃娃推车 ---------- */
function dollPram() {
  const group = new THREE.Group();
  const rattan = std('#C8985A', 0.65);
  const pale = std('#E4C998', 0.7);
  const wheelWood = std('#B57A44', 0.6);
  const hub = std('#EED8AE', 0.7);
  const woven = std('#FFFFFF', 0.8, { map: weave('#D6AB6A', '#97693A', 2, 2), side: THREE.DoubleSide });

  // 车厢上口比底长，两头斜收
  const Z = 0.26;
  const top = { left: -0.58, right: 0.3, y: 0.53 };
  const bottom = { left: -0.53, right: 0.2, y: 0.22 };
  const rod = (from, to, radius, material) => tube(group, [from, to], radius, material, 1);
  for (const [{ left, right, y }, radius] of [[top, 0.022], [bottom, 0.019]]) {
    const corners = [[left, y, -Z], [right, y, -Z], [right, y, Z], [left, y, Z]];
    corners.forEach((corner, i) => {
      rod(corner, corners[(i + 1) % 4], radius, rattan);
      add(group, new THREE.SphereGeometry(radius * 1.15, 12, 10), rattan, ...corner);
    });
  }
  const mix = (a, b, t) => a + (b - a) * t;
  for (const s of [-1, 1]) {
    for (let i = 1; i < 14; i++) {
      rod([mix(bottom.left, bottom.right, i / 14), bottom.y, s * Z], [mix(top.left, top.right, i / 14), top.y, s * Z], 0.0095, pale);
    }
    // 上沿下面再箍一道细藤
    rod([top.left + 0.008, 0.475, s * Z], [top.right - 0.018, 0.475, s * Z], 0.008, rattan);
  }
  for (const end of ['left', 'right']) {
    for (let i = 1; i < 6; i++) rod([bottom[end], bottom.y, mix(-Z, Z, i / 6)], [top[end], top.y, mix(-Z, Z, i / 6)], 0.0095, pale);
  }
  softBox(group, 0.72, 0.03, Z * 2 - 0.03, 0.008, std('#A8743F', 0.8), -0.165, 0.222, 0);

  // 车里叠着的小被子和衣物
  softBox(group, 0.3, 0.14, 0.4, 0.06, std('#F1EBE0', 0.95), -0.33, 0.31, 0);
  softBox(group, 0.22, 0.13, 0.3, 0.05, std('#4A3A36', 0.95), 0.06, 0.3, 0.05);
  softBox(group, 0.26, 0.1, 0.42, 0.045, std('#EFE9DD', 0.95), 0.0, 0.4, -0.02);
  softBox(group, 0.34, 0.06, 0.44, 0.028, std('#E3B4AC', 0.95), 0.01, 0.485, 0).rotation.z = -0.05;
  softBox(group, 0.17, 0.035, 0.3, 0.016, std('#F6F1EA', 0.95), 0.1, 0.525, 0.02).rotation.y = 0.18;

  // 藤编顶篷：以两侧的轴为心往后扫，像能收起来的车篷
  const pivot = [-0.22, 0.54];
  const hoodAt = (u, v) => {
    const phi = THREE.MathUtils.degToRad(mix(66, 178, u));
    const length = mix(mix(0.48, 0.43, Math.min(1, u * 2)), 0.36, Math.max(0, u * 2 - 1));
    const up = Math.sin(v) ** 0.55;
    const across = Math.cos(v);
    return [
      pivot[0] + Math.cos(phi) * length * up,
      pivot[1] + Math.sin(phi) * length * up,
      -Math.sign(across) * Math.abs(across) ** 0.55 * (Z + 0.012),
    ];
  };
  const hood = new THREE.PlaneGeometry(1, 1, 28, 40);
  const uv = hood.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    hood.attributes.position.setXYZ(i, ...hoodAt(uv.getX(i), uv.getY(i) * Math.PI));
  }
  hood.computeVertexNormals();
  add(group, hood, woven);
  for (const [u, radius] of [[0, 0.024], [0.11, 0.01], [1, 0.017]]) {
    tube(group, Array.from({ length: 25 }, (_, i) => hoodAt(u, (i / 24) * Math.PI)), radius, rattan, 48);
  }

  // 弯藤推手
  for (const s of [-1, 1]) {
    const z = s * (Z - 0.02);
    tube(group, [[0.17, 0.53, z], [0.2, 0.68, z], [0.28, 0.785, z], [0.45, 0.822, z], [0.6, 0.865, z]], 0.02, rattan, 40);
    tube(group, [[0.29, 0.42, z], [0.36, 0.64, z], [0.42, 0.75, z], [0.53, 0.82, z]], 0.015, rattan, 24);
    add(group, new THREE.CylinderGeometry(0.03, 0.03, 0.024, 16), wheelWood, pivot[0], pivot[1], s * (Z + 0.028)).rotation.x = Math.PI / 2;
  }
  rod([0.6, 0.865, -Z], [0.6, 0.865, Z], 0.026, wheelWood);
  for (const s of [-1, 1]) add(group, new THREE.SphereGeometry(0.033, 16, 12), wheelWood, 0.6, 0.865, s * Z);

  // 底架和四个木轮
  for (const s of [-1, 1]) rod([-0.5, 0.165, s * (Z - 0.05)], [0.18, 0.165, s * (Z - 0.05)], 0.022, rattan);
  for (const x of [-0.42, 0.11]) {
    rod([x, 0.095, -Z - 0.03], [x, 0.095, Z + 0.03], 0.014, wheelWood);
    for (const s of [-1, 1]) {
      rod([x, 0.095, s * (Z - 0.05)], [x, 0.215, s * (Z - 0.05)], 0.016, rattan);
      wheel(group, x, 0.095, s * (Z + 0.04), 0.095, wheelWood, hub);
    }
  }

  addSoftShadow(group, 1.35, 0.8, 0.4);
  return group;
}

/* ---------- 剑麻猫爬柱 ---------- */
function catPost() {
  const group = new THREE.Group();
  const cream = std('#EDE6D5', 0.72);
  lathe(group, [[0, 0], [0.262, 0], [0.278, 0.016], [0.278, 0.05], [0.262, 0.068], [0, 0.068]], cream, 64);
  const mark = add(group, new THREE.CircleGeometry(0.038, 24), std('#55564E', 0.9), 0.07, 0.0695, 0.2);
  mark.rotation.x = -Math.PI / 2;
  mark.scale.y = 0.5;

  // 每一圈麻绳单独鼓起来
  const turns = 54, from = 0.068, to = 1.28;
  const profile = [];
  for (let i = 0; i <= turns * 4; i++) {
    profile.push([0.11 + Math.abs(Math.sin((i / 4) * Math.PI)) * 0.0075, from + ((to - from) * i) / (turns * 4)]);
  }
  const map = paint(256, 32, (g) => {
    const random = rng(139);
    g.fillStyle = '#C9B08A';
    g.fillRect(0, 0, 256, 32);
    for (let i = 0; i < 420; i++) {
      const x = random() * 256, y = random() * 32;
      stroke(g, ['#A98F6A', '#DDC9A4', '#B79E78'][i % 3], 1.4, x, y, x + 4, y - 3, x + 9, y - 7);
    }
    g.fillStyle = 'rgba(110,84,52,.45)';
    g.fillRect(0, 0, 256, 4);
    g.fillRect(0, 28, 256, 4);
  });
  map.repeat.set(3, turns);
  lathe(group, profile, std('#FFFFFF', 0.95, { map }), 40);

  add(group, new THREE.CylinderGeometry(0.124, 0.124, 0.058, 40), std('#9B978E', 0.85), 0, to + 0.029, 0);
  lathe(group, [[0, 1.338], [0.132, 1.338], [0.145, 1.352], [0.145, 1.392], [0.13, 1.41], [0, 1.41]], cream, 48);
  // 右边伸出来的小挂钩
  const olive = std('#57532F', 0.55);
  tube(group, [[0.1, 1.02, 0.02], [0.2, 1.055, 0.035], [0.3, 1.09, 0.05]], 0.017, olive, 12);
  add(group, new THREE.SphereGeometry(0.031, 18, 14), olive, 0.31, 1.094, 0.052);

  addSoftShadow(group, 0.75, 0.75, 0.42);
  return group;
}

/* ---------- 楼梯下的彩旗墙 ---------- */
/* 照片像素坐标 → 模型坐标 */
const onWall = (u, v, z = 0.064) => [(u - 500) * 0.0062, (390 - v) * 0.0062, z];
const spots = (text, z) => text.split(' ').map((pair) => onWall(...pair.split(',').map(Number), z));

/* 照片里的圆形树画：深色枝条花环，中间一棵圆树 */
function treePicture(group, x, y) {
  const random = rng(151);
  const rx = 0.15, ry = 0.188;
  const map = paint(256, 320, (g) => {
    const sky = g.createLinearGradient(0, 0, 0, 320);
    sky.addColorStop(0, '#E4DED0');
    sky.addColorStop(1, '#C9C1AC');
    g.fillStyle = sky;
    g.fillRect(0, 0, 256, 320);
    oval(g, 128, 312, 190, 110, 0, '#77713F');
    oval(g, 178, 238, 58, 26, -0.2, '#BBA958');
    oval(g, 70, 262, 62, 24, 0.15, '#8D874A');
    g.fillStyle = '#6E5A3E';
    g.fillRect(119, 168, 17, 66);
    for (let i = 0; i < 620; i++) {
      const a = random() * Math.PI * 2, r = Math.sqrt(random());
      oval(g, 128 + Math.cos(a) * r * 84, 128 + Math.sin(a) * r * 74, 7, 6, random() * 3, ['#8C8B66', '#A3A17A', '#77784F'][i % 3]);
    }
  });
  const picture = add(group, new THREE.CircleGeometry(1, 48), std('#FFFFFF', 0.7, { map }), x, y, 0.068);
  picture.scale.set(rx * 0.86, ry * 0.88, 1);
  const bark = [std('#3B2B20', 0.95), std('#54402E', 0.95)];
  const ring = add(group, new THREE.TorusGeometry(1, 0.17, 10, 56), bark[0], x, y, 0.07);
  ring.scale.set(rx * 0.93, ry * 0.93, 0.13);
  for (let strand = 0; strand < 6; strand++) {
    const phase = random() * 6;
    const points = Array.from({ length: 33 }, (_, i) => {
      const a = (i / 32) * Math.PI * 2;
      const out = 0.93 + Math.sin(a * (5 + strand) + phase) * 0.11 + (random() - 0.5) * 0.08;
      return [x + Math.cos(a) * rx * out, y + Math.sin(a) * ry * out, 0.085 + Math.cos(a * 7 + phase) * 0.014];
    });
    tube(group, points, 0.0055, bark[strand % 2], 96);
  }
  scatter(group, new THREE.IcosahedronGeometry(0.0065), 46, (dummy, i) => {
    const a = random() * Math.PI * 2;
    const out = 0.86 + random() * 0.2;
    dummy.position.set(x + Math.cos(a) * rx * out, y + Math.sin(a) * ry * out, 0.098 + random() * 0.008);
    return i % 4 ? '#EFEBE0' : '#CFC8B8';
  });
  softBox(group, 0.04, 0.026, 0.012, 0.004, std('#F6F4EF', 0.6), x + 0.025, y + ry + 0.05, 0.058);
}

function buntingWall() {
  const group = new THREE.Group();
  const shape = new THREE.Shape([[-0.79, 0], [0.79, 0], [0.79, 1.2], [-0.43, 2.51], [-0.79, 2.51]].map(([x, y]) => new THREE.Vector2(x, y)));
  add(group, new THREE.ExtrudeGeometry(shape, { depth: 0.09, bevelThickness: 0.007, bevelSize: 0.007, bevelSegments: 2 }),
    std('#F0EEE9', 0.9), 0, 0, -0.045).userData.stand = true;
  // 楼梯的木斜边、左侧柜门的木框、底座
  const wood = grain('#BE8E5A', 131, true);
  [
    strut(group, [-0.47, 2.56, 0], [0.82, 1.18, 0], 0.11, 0.15, wood),
    strut(group, [-0.47, 2.53, 0], [-0.82, 2.53, 0], 0.08, 0.15, wood),
    strut(group, [-0.815, 0.04, 0], [-0.815, 2.54, 0], 0.07, 0.14, wood),
    softBox(group, 1.72, 0.07, 0.26, 0.015, grain('#BE8E5A', 133), -0.01, 0.035, 0),
  ].forEach((part) => { part.userData.stand = true; });

  const thread = std('#AFA899', 0.9);
  const pin = std('#8D877B', 0.5, { metalness: 0.4 });
  [
    '403,0 420,31 434.5,55.5 446,84 462,106 482.5,133 504,150.5 545.5,180 571,189 590,200',
    '380,190 397,219 414,236 430.5,257 449.5,269 469,275.5 491,276 506,274.5 530.5,263 539.5,255 561,236 588,207',
  ].forEach((line) => {
    const points = spots(line, 0.062);
    tube(group, points, 0.0048, thread, 120);
    for (const at of [points[0], points[points.length - 1]]) add(group, new THREE.SphereGeometry(0.014, 12, 10), pin, ...at);
  });
  // 绳头垂下来的一截
  tube(group, spots('380,190 377,197 376,222 374,248', 0.062), 0.004, thread, 24);
  tube(group, spots('588,207 591,212 591,226 592,240', 0.062), 0.004, thread, 24);

  const cloth = fabric('#FFFFFF', '#FFFFFF', '#B4B4B4', 5, 7, 7);
  [
    ['420,31 434.5,55.5 400.5,71', '#D4A63C'],
    ['446,84 462,106 431,124.5', '#C46C34'],
    ['482.5,133 504,150.5 474,177', '#4A6A52'],
    ['545.5,180 571,189 546,223', '#AA472C'],
    ['397,219 414,236 387,257', '#5C3D31'],
    ['430.5,257 449.5,269 427,297', '#8A5330'],
    ['469,275.5 491,276 480,310', '#C8863A'],
    ['506,274.5 530.5,263 530,305', '#DDA92E'],
    ['539.5,255 561,236 572,275.5', '#CFA972'],
    ['392,-12 408,8 380,14', '#5C3D31'],
  ].forEach(([corners, color]) => {
    const [a, b, c] = spots(corners).map(([x, y]) => new THREE.Vector2(x, y));
    const geometry = new THREE.ExtrudeGeometry(new THREE.Shape([a, b, c]), { depth: 0.006, bevelEnabled: false });
    // 旗尖略微翘离墙面
    const away = new THREE.Vector2(a.y - b.y, b.x - a.x).normalize();
    if (away.dot(c.clone().sub(a)) < 0) away.negate();
    const position = geometry.attributes.position;
    for (let i = 0; i < position.count; i++) {
      const reach = (position.getX(i) - a.x) * away.x + (position.getY(i) - a.y) * away.y;
      position.setZ(i, position.getZ(i) + Math.max(0, reach) * 0.16);
    }
    geometry.computeVertexNormals();
    add(group, geometry, std(color, 0.9, { map: cloth, side: THREE.DoubleSide }), 0, 0, 0.064);
  });

  treePicture(group, ...onWall(407, 154).slice(0, 2));
  addSoftShadow(group, 2.1, 0.55, 0.36);
  return group;
}

/* ---------- 木架白板 ---------- */
/* 照片上的字太糊，只照着版式写了三个标题，其余画成手写的波浪线 */
const paintNotes = () => paint(440, 500, (g) => {
  const random = rng(157);
  g.fillStyle = '#F7F8F8';
  g.fillRect(0, 0, 440, 500);
  g.fillStyle = '#2F3136';
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const word = (text, x, y, size) => {
    g.font = `${size}px "Segoe Print", "Comic Sans MS", cursive`;
    g.fillText(text, x, y);
  };
  const scribble = (x, y, length) => {
    g.strokeStyle = '#3B3D43';
    g.lineWidth = 2.6;
    g.beginPath();
    g.moveTo(x, y);
    for (let at = x; at < x + length; at += 7) {
      if (random() < 0.13) g.moveTo(at + 9, y);
      else g.quadraticCurveTo(at + random() * 6, y - 6 - random() * 11, at + 7, y - random() * 4);
    }
    g.stroke();
  };
  word('Gratitude', 16, 64, 42);
  scribble(224, 66, 130);
  scribble(130, 116, 270);
  word('Saying –', 18, 226, 36);
  scribble(180, 228, 135);
  scribble(130, 275, 150);
  word('Doing –', 24, 388, 36);
  scribble(176, 383, 160);
  scribble(176, 427, 130);
  scribble(172, 470, 190);
});

function whiteboard() {
  const group = new THREE.Group();
  const silver = std('#BFC3C8', 0.35, { metalness: 0.55 });
  const wood = grain('#C08C55', 137, true);
  const W = 0.88, H = 1.0;
  const board = new THREE.Group();
  board.position.set(0, 0.5, 0.03);
  board.rotation.x = board.userData.lean = -0.07;
  group.add(board);

  softBox(board, W, H, 0.03, 0.006, std('#E4E5E6', 0.6), 0, H / 2, 0);
  add(board, new THREE.PlaneGeometry(W - 0.04, H - 0.04), std('#FFFFFF', 0.3, { map: paintNotes() }), 0, H / 2, 0.0162);
  for (const y of [0, H]) softBox(board, W + 0.035, 0.035, 0.055, 0.01, silver, 0, y, 0);
  for (const s of [-1, 1]) softBox(board, 0.035, H, 0.055, 0.01, silver, (s * W) / 2, H / 2, 0);
  softBox(board, W - 0.06, 0.022, 0.085, 0.008, std('#8E9298', 0.45, { metalness: 0.4 }), 0, -0.008, 0.045);
  [['#2B2D33', -0.16], ['#B8393D', 0.06]].forEach(([color, x]) => {
    add(board, new THREE.CylinderGeometry(0.014, 0.014, 0.15, 14), std('#ECEDEE', 0.4), x, 0.019, 0.055).rotation.z = Math.PI / 2;
    add(board, new THREE.CylinderGeometry(0.0155, 0.0155, 0.045, 14), std(color, 0.4), x + 0.095, 0.019, 0.055).rotation.z = Math.PI / 2;
  });

  // 磁贴：u、v 是在照片白板上的相对位置
  const pinned = (u, v, geometry, color, z = 0.028) =>
    add(board, geometry, std(color, 0.55), (u - 0.5) * W, (1 - v) * H, z);
  const dome = (r) => new THREE.SphereGeometry(r, 20, 14);
  pinned(0.165, 0.3, dome(0.05), '#8C6B46').scale.set(1, 1.15, 0.4);
  pinned(0.175, 0.325, dome(0.028), '#D9C29A', 0.045).scale.set(1, 1, 0.45);
  for (const du of [-0.04, 0.04]) pinned(0.165 + du, 0.245, new THREE.ConeGeometry(0.022, 0.045, 10), '#6E5236').scale.z = 0.5;
  pinned(0.86, 0.22, dome(0.052), '#6B5033').scale.z = 0.4;
  pinned(0.855, 0.235, dome(0.027), '#CBAE84', 0.047).scale.z = 0.45;
  pinned(0.645, 0.32, new THREE.ConeGeometry(0.026, 0.06, 12), '#2C3A73').scale.z = 0.5;
  pinned(0.645, 0.375, new THREE.BoxGeometry(0.014, 0.07, 0.012), '#2C3A73');
  pinned(0.85, 0.52, new RoundedBoxGeometry(0.13, 0.18, 0.014, 2, 0.004), '#F3F1EC');
  pinned(0.85, 0.51, new THREE.BoxGeometry(0.1, 0.13, 0.006), '#1D1D22', 0.037);
  pinned(0.52, 0.69, dome(0.017), '#B93B40');
  pinned(0.522, 0.73, new THREE.ConeGeometry(0.022, 0.052, 12), '#B93B40').scale.z = 0.55;
  pinned(0.935, 0.74, dome(0.024), '#6DA45C').scale.z = 0.5;
  pinned(0.955, 0.7, dome(0.017), '#5A7EC2').scale.z = 0.5;
  pinned(0.84, 0.88, dome(0.035), '#E0675C').scale.set(1, 0.85, 0.45);
  pinned(0.9, 0.86, dome(0.022), '#E38C97').scale.z = 0.5;
  pinned(0.2, 0.69, dome(0.022), '#26262A').scale.set(0.8, 1, 0.45);

  // 两根立柱、横撑和落地脚
  for (const s of [-1, 1]) {
    const x = s * (W / 2 + 0.05);
    strut(group, [x, 0.04, 0], [x, 1.14, -0.02], 0.055, 0.055, wood).userData.stand = true;
    softBox(group, 0.07, 0.055, 0.5, 0.018, wood, x, 0.028, 0).userData.stand = true;
    const knob = add(group, new THREE.CylinderGeometry(0.034, 0.034, 0.03, 18), std('#8E6035', 0.6), x + s * 0.035, 1.05, -0.018);
    knob.rotation.z = Math.PI / 2;
    knob.userData.stand = true;
  }
  strut(group, [-W / 2 - 0.05, 0.24, 0], [W / 2 + 0.05, 0.24, 0], 0.045, 0.045, wood).userData.stand = true;

  addSoftShadow(group, 1.3, 0.6, 0.36);
  return group;
}

/* ---------- 空气净化器 ---------- */
function airPurifier() {
  const group = new THREE.Group();
  const white = std('#EFEFEC', 0.36);
  const shade = std('#D6D8D9', 0.45);
  const grey = std('#989CA2', 0.4);
  const slot = std('#73777E', 0.5);
  softBox(group, 0.53, 0.06, 0.38, 0.012, shade, 0, 0.03, 0);
  softBox(group, 0.58, 0.9, 0.43, 0.035, white, 0, 0.505, 0);
  // 顶部出风栅
  softBox(group, 0.47, 0.012, 0.3, 0.005, shade, 0, 0.954, -0.012);
  for (let i = 0; i < 9; i++) add(group, new THREE.BoxGeometry(0.43, 0.008, 0.011), grey, 0, 0.96, -0.14 + i * 0.032);
  // 正面：稍稍鼓出的面板和上沿灰条
  softBox(group, 0.54, 0.78, 0.022, 0.01, white, 0, 0.45, 0.212);
  softBox(group, 0.56, 0.06, 0.016, 0.006, grey, 0, 0.892, 0.213);
  add(group, new THREE.SphereGeometry(0.009, 12, 10), std('#8FD3C0', 0.3, { emissive: new THREE.Color('#2F6B5C') }), 0.21, 0.892, 0.222);
  // 两侧的提手槽
  for (const s of [-1, 1]) {
    softBox(group, 0.012, 0.048, 0.23, 0.005, slot, s * 0.289, 0.72, -0.035);
    softBox(group, 0.02, 0.016, 0.24, 0.006, white, s * 0.292, 0.748, -0.035);
  }
  // 左侧竖着的铭牌
  const label = paint(64, 192, (g) => {
    g.fillStyle = '#F6F6F3';
    g.fillRect(0, 0, 64, 192);
    g.fillStyle = '#7C8087';
    [[12, 14, 40, 9], [12, 34, 30, 4], [12, 46, 42, 4], [12, 58, 36, 4], [12, 82, 40, 26]].forEach((r) => g.fillRect(...r));
    for (let y = 122; y < 178; y += 10) g.fillRect(12, y, 24 + ((y * 7) % 18), 3);
  });
  const sticker = add(group, new THREE.PlaneGeometry(0.065, 0.2), std('#FFFFFF', 0.5, { map: label }), -0.2915, 0.63, 0.13);
  sticker.rotation.y = -Math.PI / 2;

  addSoftShadow(group, 0.85, 0.65, 0.42);
  return group;
}

/* ---------- 橙味汽水 ---------- */
function sodaBottle() {
  const group = new THREE.Group();
  const juice = std('#E59A0A', 0.22, { emissive: new THREE.Color('#3A2200') });
  lathe(group, [[0, 0.028], [0.05, 0.012], [0.098, 0.018], [0.11, 0.046], [0.11, 0.12], [0.103, 0.16], [0.11, 0.2], [0.11, 0.232], [0, 0.232]], juice, 40);
  const pet = std('#DDEDEB', 0.06, { metalness: 0.1, transparent: true, opacity: 0.3, depthWrite: false });
  const curve = new THREE.SplineCurve([
    [0, 0.022], [0.055, 0.002], [0.103, 0.008], [0.12, 0.04], [0.12, 0.12], [0.111, 0.16], [0.12, 0.2],
    [0.12, 0.295], [0.11, 0.35], [0.078, 0.41], [0.047, 0.45], [0.042, 0.495],
  ].map(([r, y]) => new THREE.Vector2(r, y)));
  const shell = lathe(group, curve.getPoints(88).map(({ x, y }) => [x, y]), pet, 48);
  shell.castShadow = false;
  for (const [y, r] of [[0.066, 0.12], [0.094, 0.12], [0.475, 0.047]]) {
    add(group, new THREE.TorusGeometry(r, 0.0035, 8, 48), std('#E8F4F2', 0.08, { transparent: true, opacity: 0.4 }), 0, y, 0).rotation.x = Math.PI / 2;
  }
  // 浅蓝瓶盖
  const blue = std('#8AC3EC', 0.45);
  add(group, new THREE.CylinderGeometry(0.058, 0.058, 0.07, 36), blue, 0, 0.525, 0);
  const ridge = new THREE.BoxGeometry(0.006, 0.042, 0.006);
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * Math.PI * 2;
    add(group, ridge, blue, Math.sin(a) * 0.058, 0.516, Math.cos(a) * 0.058).rotation.y = a;
  }
  const top = paint(128, 128, (g) => {
    g.fillStyle = '#F4F7FA';
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = '#1F4FB4';
    g.beginPath();
    g.moveTo(10, 56);
    g.lineTo(108, 30);
    g.lineTo(120, 68);
    g.lineTo(66, 108);
    g.closePath();
    g.fill();
    g.translate(66, 62);
    g.rotate(-0.18);
    g.fillStyle = '#FFFFFF';
    g.textAlign = 'center';
    g.font = 'bold 33px Arial, sans-serif';
    g.fillText('FANTA', 0, 10);
  });
  add(group, new THREE.CircleGeometry(0.056, 36), std('#FFFFFF', 0.45, { map: top }), 0, 0.5605, 0).rotation.x = -Math.PI / 2;

  addSoftShadow(group, 0.36, 0.36, 0.4);
  return group;
}

/* 两块坐垫下面的长凳：灰色软面 + 深木厚边。照片里看不到凳腿，按同色深木做四条 */
function greyBench() {
  const group = new THREE.Group();
  const wood = std('#4A3327', 0.6);
  softBox(group, 2.3, 0.05, 1.1, 0.02, std('#968E80', 0.92), 0, 0.395, 0);
  softBox(group, 2.3, 0.08, 1.1, 0.012, wood, 0, 0.332, 0);
  for (const x of [-1.04, 1.04]) {
    for (const z of [-0.45, 0.45]) softBox(group, 0.09, 0.3, 0.09, 0.012, wood, x, 0.15, z);
  }
  addSoftShadow(group, 2.7, 1.4, 0.36);
  return group;
}

/* ---------- 照片立牌 ---------- */
/* 要等图片加载完才有网格，所以网格只做一次分给每一个实例，不能走整件克隆 */
function standee(file, height, back, parts, whiskers) {
  let meshes;
  return () => {
    meshes ??= new Promise((resolve) => {
      const figure = createFigurine(`./assets/decor/${file}.png`, height, back, parts);
      figure.addEventListener('built', () => {
        const [body] = figure.children;
        // 正面按照片原色显示：不过房间的色调映射，只留一点灯光明暗
        const [front] = [].concat(body.material);
        Object.assign(front, { toneMapped: false, emissiveIntensity: 0.75, roughness: 1, envMapIntensity: 0.2 });
        front.color.setScalar(0.25);
        resolve(whiskers ? [...figure.children, ...whiskerTubes(body, whiskers, height)] : [...figure.children]);
      });
    });
    const group = new THREE.Group();
    addSoftShadow(group, height * 0.85, height * 0.45, 0.28, 0.004);
    group.userData.ready = meshes.then((list) => { group.add(...list.map((mesh) => mesh.clone())); });
    return group;
  };
}

/* 抠图时丢掉的胡须用细管补回去。每根从尖端到根部（抠图像素），高度贴着根部的脸面 */
function whiskerTubes(body, paths, height) {
  const { width, height: rows } = [].concat(body.material)[0].map.image;
  const scale = height / rows;
  const surface = body.geometry.attributes.position;
  const material = new THREE.MeshBasicMaterial({ color: '#B9B2AC', toneMapped: false });
  return paths.map((path) => {
    const points = path.map(([x, y]) => new THREE.Vector3((x - width / 2) * scale, (rows - y) * scale, 0));
    const root = points[points.length - 1];
    let z = 0;
    for (let i = 0; i < surface.count; i++) {
      if (Math.hypot(surface.getX(i) - root.x, surface.getY(i) - root.y) < 0.012) z = Math.max(z, surface.getZ(i));
    }
    points.forEach((point) => { point.z = body.position.z + z; });
    const curve = new THREE.CatmullRomCurve3(points);
    const geometry = new THREE.TubeGeometry(curve, 16, 0.0012, 5);
    const position = geometry.attributes.position;
    const center = new THREE.Vector3(), vertex = new THREE.Vector3();
    for (let i = 0; i < position.count; i++) {
      const t = Math.floor(i / 6) / 16; // 每圈 6 个顶点，越靠尖端越细
      curve.getPointAt(t, center);
      vertex.fromBufferAttribute(position, i).sub(center).multiplyScalar(0.3 + 0.7 * t).add(center);
      position.setXYZ(i, vertex.x, vertex.y, vertex.z);
    }
    return new THREE.Mesh(geometry, material);
  });
}

const outlinePoints = (text) => text.split(' ').map((pair) => pair.split(',').map(Number));

const bellyCatParts = [{
  depth: 0.55,
  rows: 256,
  bumps: [
    // 脑袋、两只抱在胸前的前爪、两只后脚掌
    { depth: 0.45, outline: outlinePoints('218,88 224,71 237,59 258,53 287,51 311,54 328,65 343,85 337,97 331,115 322,129 305,144 278,150 258,146 237,132 225,115 218,100') },
    { depth: 0.8, outline: outlinePoints('168,112 181,99 199,96 214,101 231,124 236,141 236,165 231,188 219,201 208,203 193,191 181,165 172,141 166,129') },
    { depth: 0.8, outline: outlinePoints('328,115 334,103 343,88 358,78 375,74 393,79 402,94 403,109 393,121 378,124 372,141 358,159 343,163 331,153 325,135 325,121') },
    { depth: 0.5, outline: outlinePoints('9,641 19,623 44,610 75,610 94,629 103,660 100,691 81,716 56,716 31,698 13,673') },
    { depth: 0.5, outline: outlinePoints('469,823 500,810 550,810 588,823 625,854 628,885 606,898 550,898 500,885 475,866 463,841') },
  ],
}];

const blackCatParts = [{
  depth: 0.55,
  rows: 256,
  bumps: [
    // 脑袋、口鼻
    { depth: 0.4, outline: outlinePoints('68,135 95,100 135,80 190,75 235,80 272,100 300,132 310,170 300,215 278,245 235,265 185,268 140,252 105,228 80,195 68,165') },
    { depth: 0.3, outline: outlinePoints('125,200 160,180 200,190 225,215 215,245 185,258 150,255 125,232') },
    // 两只抬起的前爪
    { depth: 0.75, outline: outlinePoints('262,335 295,318 340,315 372,330 375,362 340,378 318,395 305,420 298,452 285,474 262,488 240,486 226,470 221,445 226,415 236,385 246,352') },
    { depth: 0.6, outline: outlinePoints('162,483 124,500 83,515 60,531 47,554 43,583 43,617 37,642 35,663 43,681 58,692 74,690 91,675 97,654 101,629 105,604 116,594 145,592 195,588 215,540 195,496') },
    // 大腿、两只后脚、盘起来的尾巴
    { depth: 0.35, outline: outlinePoints('380,760 420,700 480,670 540,675 595,705 630,760 645,830 635,900 600,940 540,965 480,970 430,955 395,900 375,830') },
    { depth: 0.6, outline: outlinePoints('115,931 123,910 144,900 169,904 198,914 228,923 265,931 286,935 290,964 257,970 215,973 190,983 173,977 148,968 128,958 115,943') },
    { depth: 0.65, outline: outlinePoints('180,1002 190,983 215,975 248,973 298,969 340,964 360,966 340,985 357,1010 315,1027 278,1037 253,1048 232,1050 215,1039 190,1029 178,1016') },
    { depth: 0.5, outline: outlinePoints('142,1035 157,1018 178,1020 198,1035 228,1050 265,1062 307,1073 340,1075 382,1077 423,1068 453,1052 482,1035 540,995 570,955 590,920 640,905 655,940 640,990 610,1040 560,1095 500,1130 430,1148 380,1155 330,1148 280,1130 230,1112 185,1085 150,1058') },
  ],
}];

const blackCatWhiskers = [
  '60,209 68,212 78,216 86,219',
  '36,244 52,238 66,234 80,230 95,225 102,223',
  '50,264 60,256 70,250 84,242 100,233 107,229',
  '57,295 61,285 68,275 76,265 86,255 95,247 105,240 112,236',
  '80,277 82,271 86,263 92,255 99,247 106,242',
  '94,280 97,271 101,263 106,255 112,247 117,241',
  '105,44 110,49 114,54 118,61 121,67 124,74 127,85 128,92',
  '230,43 224,48 219,54 216,60 213,66 210,73 206,84 205,92',
].map(outlinePoints);

const stretchCatParts = [{
  depth: 0.55,
  rows: 224,
  bumps: [
    // 脑袋、两只前爪尖、两条后腿、尾巴
    { depth: 0.45, outline: outlinePoints('245,88 260,78 280,80 295,93 300,105 320,108 332,118 322,125 305,145 283,150 265,138 250,112 240,100') },
    { depth: 0.4, outline: outlinePoints('187,10 197,7 205,14 208,30 212,45 200,55 192,48 188,35 188,20') },
    { depth: 0.4, outline: outlinePoints('262,45 272,42 283,48 287,56 282,65 270,68 258,62 258,52') },
    { depth: 0.55, outline: outlinePoints('120,306 156,306 175,331 181,362 177,394 169,431 156,462 141,494 125,528 106,562 106,581 94,594 78,598 63,588 58,569 78,556 94,528 100,500 108,462 114,431 117,394 120,356') },
    { depth: 0.35, outline: outlinePoints('44,419 59,384 94,391 100,441 100,475 97,497 75,513 44,528 22,547 9,550 6,531 19,519 53,484 53,463 44,441') },
    { depth: 0.3, outline: outlinePoints('184,341 206,353 228,372 239,394 234,416 216,431 194,450 169,462 159,456 166,438 188,425 200,406 200,381 188,363') },
  ],
}];

/* 坐标取自原照片的 5 倍放大图，换算成抠图像素 */
const onGroom = (text) => outlinePoints(text).map(([x, y]) => [0.6 * x - 12, 0.6 * y - 15]);

const groomCatParts = [
  // 后面的小黑猫：脑袋、两只前爪
  {
    depth: 0.6,
    rows: 192,
    back: '#2A211F',
    outline: onGroom('0,760 150,760 230,785 300,780 350,780 400,765 430,735 455,700 470,670 495,645 530,635 565,645 600,675 610,720 605,770 600,810 585,860 570,890 545,935 560,1300 0,1300'),
    bumps: [
      { depth: 0.5, outline: onGroom('145,810 230,800 310,825 355,880 345,960 290,1020 200,1015 160,950 145,880') },
      { depth: 0.55, outline: onGroom('55,1130 90,1100 145,1085 185,1125 170,1178 120,1188 70,1182') },
      { depth: 0.55, outline: onGroom('268,1135 320,1110 380,1125 390,1170 340,1212 295,1212 270,1188') },
    ],
  },
  // 舔毛的白橘猫盖在小黑猫上面
  {
    depth: 0.62,
    rows: 192,
    z: 0.025,
    outline: onGroom('0,0 1060,0 1060,930 545,930 560,890 575,855 590,810 595,770 600,720 590,680 565,655 530,645 495,655 470,680 455,710 430,745 400,775 350,790 300,790 255,775 232,735 200,700 0,700'),
    bumps: [
      { depth: 0.6, outline: onGroom('240,575 300,535 380,528 440,558 472,620 468,690 420,765 330,788 262,765 236,690 232,620') },
    ],
  },
];

/* ---------- 格柜照片里的公共小件 ---------- */
const roundBox = (group, w, h, d, r, material, x = 0, y = 0, z = 0) =>
  add(group, new RoundedBoxGeometry(w, h, d, 2, r), material, x, y, z);

/* 下方上圆的拱形；x 是中线，y 是底边 */
function arch(x, y, width, height, Type = THREE.Shape) {
  const r = width / 2;
  const path = new Type();
  path.moveTo(x - r, y);
  path.lineTo(x + r, y);
  path.lineTo(x + r, y + height - r);
  path.absarc(x, y + height - r, r, 0, Math.PI, false);
  path.lineTo(x - r, y);
  return path;
}

/* 平面轮廓挤成厚板，z 是板厚的中心 */
const slab = (group, shape, depth, material, z) =>
  add(group, new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 16 }), material, 0, 0, z - depth / 2);

/* 按位置做平滑的凹凸，相邻面不会裂开 */
function lumpy(geometry, amount) {
  const position = geometry.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i);
    v.multiplyScalar(1 + amount * (Math.sin(5 * v.x + 1) * Math.sin(7 * v.y + 2) * Math.sin(6 * v.z + 3)
      + 0.5 * Math.sin(11 * v.x) * Math.sin(13 * v.z)));
    position.setXYZ(i, v.x, v.y, v.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/* 照片贴图画到画布上，多个实例共用一张 */
const photos = new Map();
function photoTexture(file) {
  if (!photos.has(file)) {
    photos.set(file, new THREE.ImageLoader().loadAsync(`./assets/decor/${file}.png`).then((image) => {
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      canvas.getContext('2d').drawImage(image, 0, 0);
      const map = new THREE.CanvasTexture(canvas);
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 8;
      return map;
    }));
  }
  return photos.get(file);
}

/* 按照片原色显示：不过房间的色调映射，只留一点灯光明暗 */
function photoMaterial(extra = {}) {
  const material = std('#FFFFFF', 1, {
    emissive: '#FFFFFF', emissiveIntensity: 0.75, envMapIntensity: 0.2, toneMapped: false, ...extra,
  });
  material.color.setScalar(0.25);
  return material;
}

/* ---------- 橡木格柜 ---------- */
/* 左上格：三层小抽屉、拱形胡桃木摆件、一排本子。x 是格子中线，y 是格子底面 */
function shelfBooks(group, x, y) {
  const groove = std('#7A5430', 0.8);
  const hole = std('#3A2618', 0.9);
  roundBox(group, 0.17, 0.5, 0.36, 0.008, std('#B88A5C', 0.6), x - 0.288, y + 0.25, 0.02);
  for (const t of [0.36, 0.68]) add(group, new THREE.BoxGeometry(0.17, 0.006, 0.004), groove, x - 0.288, y + 0.5 * (1 - t), 0.201);
  for (const t of [0.21, 0.52, 0.84]) add(group, new THREE.CircleGeometry(0.018, 20), hole, x - 0.288, y + 0.5 * (1 - t), 0.2015);

  const walnut = grain('#4E3224', 31, true, '#2A160E', '#7A5238');
  slab(group, arch(x - 0.097, y, 0.226, 0.33), 0.06, walnut, 0.08);
  slab(group, arch(x - 0.105, y, 0.19, 0.37), 0.016, walnut, -0.02);
  add(group, new THREE.SphereGeometry(0.025, 20, 14), std('#F2EEE6', 0.3), x - 0.097, y + 0.275, 0.128);

  const books = [
    ['#EFE8D6', 0.05, 0.55], ['#F6F5F1', 0.05, 0.54, true], ['#34383C', 0.05, 0.51, true],
    ['#8E9B8C', 0.055, 0.6], ['#FAF9F6', 0.05, 0.57], ['#3B3532', 0.05, 0.67],
  ];
  const rings = [];
  let left = x - 0.01;
  for (const [color, w, h, spiral] of books) {
    roundBox(group, w - 0.004, h, 0.3, 0.006, std(color, 0.75), left + w / 2, y + h / 2, 0);
    if (spiral) for (let at = 0.03; at < h - 0.02; at += 0.032) rings.push([left + w / 2, y + at]);
    left += w;
  }
  scatter(group, new THREE.TorusGeometry(0.012, 0.0028, 6, 14), rings.length, (dummy, i) => {
    dummy.position.set(rings[i][0], rings[i][1], 0.15);
    dummy.rotation.set(Math.PI / 2, 0, 0);
    return '#B9BCC0';
  }, 0.35);
  roundBox(group, 0.12, 0.686, 0.02, 0.006, std('#D9C7A6', 0.85), x + 0.2, y + 0.343, -0.18);
}

/* 中上格：四层胡桃木抽屉柜，前三层贴着手写标签 */
function walnutDrawers(group, x, y) {
  const wood = (seed) => grain('#6E4A3A', seed, false, '#3D241A', '#9A705A');
  const handle = std('#2E1C14', 0.45);
  const sticker = (w, h, canvasW, canvasH, at, draw) =>
    add(group, new THREE.PlaneGeometry(w, h), std('#FFFFFF', 0.9, { map: paint(canvasW, canvasH, draw) }), x - 0.23, at, 0.2615);
  roundBox(group, 0.71, 0.715, 0.5, 0.012, wood(41), x, y + 0.3575, 0);
  ['途中の手作り', 'メモ用紙', '雑務処理', null].forEach((label, i) => {
    const bottom = y + 0.006 + (3 - i) * 0.177;
    roundBox(group, 0.69, 0.171, 0.014, 0.005, wood(43 + i), x, bottom + 0.0855, 0.254);
    const pull = add(group, new THREE.CapsuleGeometry(0.02, 0.07, 6, 14), handle, x, bottom + 0.171 * 0.64, 0.263);
    pull.rotation.z = Math.PI / 2;
    pull.scale.z = 0.5;
    if (!label) return;
    sticker(0.13, 0.026, 300, 60, bottom + 0.03, (g) => {
      g.fillStyle = '#EFE6D0';
      g.fillRect(0, 0, 300, 60);
      g.fillStyle = '#3A2A20';
      g.font = `36px ${MINCHO}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(label, 150, 32);
    });
  });
  sticker(0.09, 0.036, 130, 52, y + 0.04, (g) => {
    const random = rng(5);
    g.fillStyle = '#F8F7F2';
    g.fillRect(0, 0, 130, 52);
    g.fillStyle = '#222222';
    for (let at = 10; at < 118; at += 4 + Math.floor(random() * 4)) g.fillRect(at, 8, 1 + Math.floor(random() * 3), 36);
  });
}

/* 右上格：斜放的桦木盒和棉绳篮、亚克力盒、几本厚书 */
function catchAll(group, x, y) {
  const birch = new THREE.Group();
  birch.position.set(x - 0.1, y, 0.06);
  birch.rotation.y = 0.28;
  group.add(birch);
  roundBox(birch, 0.41, 0.3, 0.3, 0.01, grain('#DDBF94', 51, false, '#B08A5C', '#F2DEBA'), 0, 0.15, 0);
  add(birch, new THREE.CircleGeometry(0.032, 24), std('#4A3524', 0.9), -0.2055, 0.197, 0).rotation.y = -Math.PI / 2;
  tube(birch, [[-0.05, 0.301, 0.14], [-0.055, 0.27, 0.156], [-0.05, 0.225, 0.155]], 0.0018, std('#7A6A50'), 8);
  const leaf = add(birch, new THREE.SphereGeometry(1, 16, 10), std('#5E7D3A', 0.7), -0.05, 0.2, 0.154);
  leaf.scale.set(0.022, 0.036, 0.004);
  leaf.rotation.z = 0.35;

  const profile = [[0, 0]];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    profile.push([0.17 + 0.05 * t + 0.007 * Math.abs(Math.sin(t * Math.PI * 9)), 0.002 + 0.236 * t]);
  }
  profile.push([0.208, 0.244], [0.198, 0.232], [0.168, 0.03], [0, 0.028]);
  lathe(group, profile, std('#EDE9E0', 0.95)).position.set(x - 0.09, y + 0.3, 0.065);
  add(group, new THREE.CylinderGeometry(0.035, 0.035, 0.14, 20), std('#F7F5EF', 0.9), x - 0.03, y + 0.56, 0.08).rotation.set(0.25, 0, -0.75);
  roundBox(group, 0.09, 0.05, 0.06, 0.012, std('#B93A30', 0.7), x - 0.17, y + 0.538, 0.07).rotation.z = 0.2;
  roundBox(group, 0.08, 0.055, 0.06, 0.018, std('#F4F1EA', 0.8), x - 0.1, y + 0.535, 0.12).rotation.z = -0.15;

  roundBox(group, 0.18, 0.4, 0.09, 0.006, std('#C9B48F', 0.9), x - 0.01, y + 0.2, -0.19);
  roundBox(group, 0.22, 0.21, 0.14, 0.006, std('#E4EEF2', 0.06, { transparent: true, opacity: 0.28, depthWrite: false }), x + 0.076, y + 0.505, -0.17);
  roundBox(group, 0.226, 0.014, 0.146, 0.004, std('#F4F8FA', 0.1), x + 0.076, y + 0.613, -0.17);
  roundBox(group, 0.05, 0.22, 0.2, 0.008, std('#8C9AA6', 0.7), x - 0.3, y + 0.11, -0.16);
  add(group, new THREE.BoxGeometry(0.015, 0.45, 0.22), std('#3A3330', 0.6), x - 0.335, y + 0.226, -0.17).rotation.z = -0.06;

  roundBox(group, 0.06, 0.39, 0.2, 0.006, std('#D8D3C8', 0.8), x + 0.125, y + 0.195, -0.16);
  const leaves = paint(64, 400, (g) => {
    g.fillStyle = '#F1EFE6';
    g.fillRect(0, 0, 64, 400);
    const random = rng(57);
    for (let i = 0; i < 60; i++) {
      oval(g, 8 + random() * 48, 20 + random() * 360, 5 + random() * 5, 11 + random() * 8, random() * 3,
        ['#4F6B45', '#6E8A55', '#3E5638'][i % 3]);
    }
  });
  roundBox(group, 0.064, 0.4, 0.2, 0.006, std('#FFFFFF', 0.75, { map: leaves }), x + 0.19, y + 0.2, -0.16);

  const cover = paint(160, 460, (g) => {
    const random = rng(77);
    g.fillStyle = '#F4F2EC';
    g.fillRect(0, 0, 160, 460);
    for (let at = 45; at < 245; at += 40) {
      for (let k = 0; k < 4; k++) {
        stroke(g, '#2E2C2A', 5, 58 + random() * 44, at + random() * 28, 58 + random() * 44, at + random() * 28, 58 + random() * 44, at + random() * 28);
      }
    }
    stroke(g, '#4A4642', 2, 20, 330, 60, 270, 90, 340);
    stroke(g, '#4A4642', 2, 90, 340, 130, 390, 70, 400);
    stroke(g, '#4A4642', 2, 70, 400, 20, 420, 40, 350);
    stroke(g, '#4A4642', 2, 95, 300, 150, 330, 110, 375);
  });
  const white = std('#F4F2EC', 0.8);
  add(group, new THREE.BoxGeometry(0.155, 0.454, 0.28),
    [white, white, white, white, std('#FFFFFF', 0.8, { map: cover }), white], x + 0.284, y + 0.227, 0.08);
}

/* 底层三只带盖藤箱 */
function rattanBaskets(group) {
  const body = std('#FFFFFF', 0.9, { map: weave('#D0AA82', '#86604A', 4, 2) });
  const lid = std('#FFFFFF', 0.9, { map: weave('#D0AA82', '#86604A', 4, 0.25) });
  for (const x of [-0.782, 0, 0.782]) {
    roundBox(group, 0.68, 0.55, 0.5, 0.03, body, x, 0.33, 0.01);
    roundBox(group, 0.7, 0.05, 0.52, 0.016, lid, x, 0.63, 0.01);
  }
  roundBox(group, 0.64, 0.04, 0.4, 0.01, std('#D9D8D2', 0.8), -0.782, 0.675, 0.01);
}

/* 三列两层、不带背板 */
function cubeShelf() {
  const group = new THREE.Group();
  const oak = grain('#C19262', 5);
  const upright = grain('#BB8B5B', 9, true);
  for (const y of [0.0275, 0.8095, 1.5925]) roundBox(group, 2.4, 0.055, 0.58, 0.008, oak, 0, y, 0);
  for (const x of [-1.1725, -0.391, 0.391, 1.1725]) {
    for (const y of [0.4185, 1.2005]) roundBox(group, 0.055, 0.727, 0.58, 0.006, upright, x, y, 0);
  }
  shelfBooks(group, -0.782, 0.837);
  walnutDrawers(group, 0, 0.837);
  catchAll(group, 0.782, 0.837);
  rattanBaskets(group);
  addSoftShadow(group, 2.8, 1, 0.4);
  return group;
}

/* ---------- 胡桃木摆台 ---------- */
/* 照片像素 → 模型坐标 */
const onShelf = (x, y) => new THREE.Vector2((x - 213) * 0.0031, (563 - y) * 0.0031);

function walnutShelf() {
  const group = new THREE.Group();
  const wood = grain('#5B3325', 61, true, '#2E1812', '#8A5440');
  const flat = grain('#5B3325', 67, false, '#2E1812', '#8A5440');
  const ash = std('#D8AE78', 0.6);
  const gold = std('#D9B04A', 0.3, { metalness: 0.45 });
  const points = (text) => outlinePoints(text).map(([x, y]) => onShelf(x, y));
  const opening = (x0, x1, top, bottom, Type = THREE.Path) => {
    const base = onShelf((x0 + x1) / 2, bottom);
    return arch(base.x, base.y, (x1 - x0) * 0.0031, (bottom - top) * 0.0031, Type);
  };

  // 背板：两扇小拱窗和一扇门是镂空的
  const back = new THREE.Shape(points('101,556 101,360 122,346 160,345 192,335 210,325 235,320 255,320 272,326 285,337 292,352 299,382 299,395 290,401 290,556'));
  back.holes.push(opening(141, 158, 421, 445), opening(230, 247, 425, 444), opening(221, 256, 502, 551));
  slab(group, back, 0.03, wood, -0.07);
  // 顶层拱窗：浅木底外面包一圈鼓起来的胡桃木框
  slab(group, opening(239, 269, 345, 382, THREE.Shape), 0.004, std('#D3A574', 0.6), -0.053);
  const rim = opening(234, 273, 338, 382, THREE.Shape);
  rim.holes.push(opening(239, 269, 345, 380));
  add(group, new THREE.ExtrudeGeometry(rim, { depth: 0.012, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 3, curveSegments: 24 }),
    grain('#6B3D2C', 63, true, '#3A2015', '#9A6248'), 0, 0, -0.049);
  const post = new THREE.Shape(points('290,401 290,553 325,553'));
  post.splineThru(points('328,520 322,470 326,430 315,401'));
  post.holes.push(opening(302, 318, 433, 469));
  slab(group, post, 0.05, wood, 0.03);

  roundBox(group, 0.725, 0.056, 0.2, 0.024, flat, 0.003, 0.533, 0.02);
  roundBox(group, 0.853, 0.03, 0.17, 0.013, flat, -0.014, 0.279, 0.01);
  roundBox(group, 0.87, 0.037, 0.24, 0.016, flat, 0.014, 0.0185, 0.02);

  // 顶层：松树、睡着的小动物、三个木圈、金元宝、挂钩排、金碟
  const top = 0.561;
  lathe(group, [[0, 0], [0.028, 0], [0.004, 0.128], [0, 0.133]], wood, 24).position.set(-0.254, top, 0.02);
  const fur = std('#6E5A45', 0.95);
  add(group, new THREE.SphereGeometry(1, 24, 16), fur, -0.135, top + 0.034, 0).scale.set(0.075, 0.036, 0.048);
  add(group, new THREE.SphereGeometry(0.033, 20, 14), fur, -0.197, top + 0.035, 0.015);
  for (const dx of [-0.016, 0.014]) add(group, new THREE.ConeGeometry(0.011, 0.026, 10), fur, -0.197 + dx, top + 0.069, 0.015);
  add(group, new THREE.TorusGeometry(0.03, 0.009, 8, 20, Math.PI), fur, -0.09, top + 0.012, 0.028).rotation.x = Math.PI / 2;
  for (const x of [-0.118, -0.065, -0.009]) add(group, new THREE.TorusGeometry(0.018, 0.006, 10, 28), ash, x, top + 0.024, 0.075);
  add(group, new THREE.SphereGeometry(1, 24, 14), gold, 0.053, top + 0.016, 0.02).scale.set(0.047, 0.017, 0.026);
  add(group, new THREE.SphereGeometry(1, 20, 12), gold, 0.053, top + 0.029, 0.02).scale.set(0.022, 0.02, 0.019);
  for (const s of [-1, 1]) add(group, new THREE.SphereGeometry(0.012, 14, 10), gold, 0.053 + s * 0.04, top + 0.028, 0.02);
  roundBox(group, 0.167, 0.016, 0.034, 0.004, ash, 0.186, top + 0.008, 0.02);
  for (let i = 0; i < 5; i++) add(group, new THREE.CylinderGeometry(0.006, 0.006, 0.062, 10), ash, 0.186 + (i - 2) * 0.034, top + 0.046, 0.02);
  lathe(group, [[0, 0.002], [0.022, 0], [0.034, 0.016], [0.029, 0.017], [0, 0.009]], gold, 28).position.set(0.308, top, 0.02);

  // 中层：挂钩排、树皮托上的一簇绿金色石头
  const middle = 0.294;
  roundBox(group, 0.12, 0.014, 0.024, 0.004, std('#2E1C14', 0.6), -0.147, middle + 0.007, 0.03);
  for (let i = 0; i < 5; i++) add(group, new THREE.CylinderGeometry(0.005, 0.005, 0.05, 10), ash, -0.147 + (i - 2) * 0.025, middle + 0.038, 0.03);
  add(group, lumpy(new THREE.IcosahedronGeometry(1, 3), 0.35), std('#6F604C', 1), 0.074, middle + 0.021, 0.02).scale.set(0.19, 0.022, 0.048);
  const random = rng(71);
  scatter(group, new THREE.IcosahedronGeometry(0.016, 0), 28, (dummy) => {
    const a = random() * Math.PI * 2, r = Math.sqrt(random());
    dummy.position.set(0.05 + Math.cos(a) * r * 0.06, middle + 0.043 + random() * 0.035 * (1 - r), 0.025 + Math.sin(a) * r * 0.03);
    dummy.rotation.set(random() * 3, random() * 3, 0);
    dummy.scale.setScalar(0.6 + random() * 0.7);
    return ['#7E9B4A', '#B8A84A', '#5E7D3A', '#D2BC62'][Math.floor(random() * 4)];
  }, 0.25);

  // 斜靠在中层板沿上的带槽木铲
  const lean = (y) => 0.104 + ((0.295 - y) / 0.267) * 0.024;
  const paddle = new THREE.ExtrudeGeometry(new THREE.Shape(points('103,469 132,468 156,552 125,554')), { depth: 0.018, bevelEnabled: false });
  const position = paddle.attributes.position;
  for (let i = 0; i < position.count; i++) position.setZ(i, position.getZ(i) - 0.009 + lean(position.getY(i)));
  paddle.computeVertexNormals();
  add(group, paddle, grain('#D09A62', 73, true, '#A06C3C', '#E8BE86'));
  tube(group, [[-0.318, 0.262], [-0.268, 0.105], [-0.245, 0.062], [-0.215, 0.062], [-0.212, 0.11], [-0.266, 0.265]]
    .map(([x, y]) => [x, y, lean(y) + 0.009]), 0.006, std('#B98550', 0.6), 40);

  // 底层：小松锥、花点圆柱
  lathe(group, [[0, 0], [0.025, 0], [0.004, 0.122], [0, 0.127]], wood, 24).position.set(0.251, 0.037, 0.06);
  const speckle = paint(128, 128, (g) => {
    const dots = rng(75);
    g.fillStyle = '#D8C8A8';
    g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 260; i++) oval(g, dots() * 128, dots() * 128, 1 + dots() * 1.5, 1 + dots() * 1.5, 0, i % 3 ? '#8A7458' : '#F3EAD6');
  });
  add(group, new THREE.CylinderGeometry(0.048, 0.048, 0.21, 32), std('#FFFFFF', 0.8, { map: speckle }), 0.4, 0.142, -0.02);
  addSoftShadow(group, 1.1, 0.45, 0.4);
  return group;
}

/* ---------- 圣诞日历屋 ---------- */
function adventHouse() {
  const group = new THREE.Group();
  const body = grain('#D8B886', 81, true, '#A98454', '#EBD2A8');
  const roof = grain('#B98F5E', 83, false, '#7A5430', '#DDBB8C');
  roundBox(group, 0.421, 0.369, 0.14, 0.006, body, -0.0065, 0.1845, 0);
  slab(group, new THREE.Shape([new THREE.Vector2(-0.217, 0.366), new THREE.Vector2(0.204, 0.366), new THREE.Vector2(0.01, 0.599)]), 0.14, body, 0);
  strut(group, [-0.242, 0.382, 0], [0.01, 0.606, 0], 0.022, 0.16, roof);
  strut(group, [0.255, 0.369, 0], [0.01, 0.606, 0], 0.022, 0.16, roof);
  roundBox(group, 0.05, 0.1, 0.05, 0.006, roof, 0.115, 0.535, 0);

  const front = grain('#E6C896', 85, false, '#B89060', '#F4E0B8');
  const knob = std('#5A3A22', 0.5);
  for (let col = 0; col < 4; col++) {
    for (let row = 0; row < 6; row++) {
      const x = -0.197 + (col + 0.5) * 0.0955, y = 0.006 + (row + 0.5) * 0.0627;
      roundBox(group, 0.088, 0.056, 0.012, 0.004, front, x, y, 0.074);
      add(group, new THREE.SphereGeometry(0.008, 12, 10), knob, x, y, 0.084);
    }
  }
  const words = paint(384, 192, (g) => {
    g.fillStyle = g.strokeStyle = '#7A2E28';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = 'bold 54px Georgia, serif';
    g.fillText('MERRY', 192, 92);
    g.font = 'bold 42px Georgia, serif';
    g.fillText('CHRISTMAS', 192, 148);
    g.lineWidth = 5;
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      g.beginPath();
      g.moveTo(192, 34);
      g.lineTo(192 + Math.cos(a) * 28, 34 + Math.sin(a) * 28);
      g.stroke();
    }
  });
  add(group, new THREE.PlaneGeometry(0.24, 0.12), std('#FFFFFF', 0.8, { map: words, alphaTest: 0.35 }), 0.01, 0.46, 0.072);

  // 屋前的淡紫色小盒
  roundBox(group, 0.19, 0.115, 0.1, 0.012, std('#B7A8CF', 0.6), -0.146, 0.0575, 0.14);
  add(group, new THREE.CircleGeometry(0.03, 32), std('#3E3350', 0.5), -0.146, 0.062, 0.1905);
  add(group, new THREE.TorusGeometry(0.019, 0.0025, 6, 28), std('#D9CFE8', 0.5), -0.146, 0.062, 0.1915);
  addSoftShadow(group, 0.62, 0.45, 0.35);
  return group;
}

/* ---------- 瓷罐和藤盘 ---------- */
function jarTray() {
  const group = new THREE.Group();
  lathe(group, [[0, 0], [0.13, 0], [0.18, 0.045], [0.182, 0.09], [0.15, 0.13], [0.11, 0.145], [0.105, 0.17], [0.118, 0.185], [0.095, 0.185], [0, 0.18]],
    std('#DCE3DA', 0.15)).position.x = -0.3;
  const tray = new THREE.Group();
  tray.position.x = 0.19;
  group.add(tray);
  const rattan = std('#FFFFFF', 0.85, { map: weave('#C4925A', '#7A5028', 10, 1), side: THREE.DoubleSide });
  lathe(tray, [[0, 0], [0.27, 0], [0.29, 0.02], [0.295, 0.07], [0.278, 0.07], [0.27, 0.022], [0, 0.02]], rattan, 64).scale.z = 0.6;
  const wood = std('#9A6636', 0.55);
  for (const x of [-0.29, 0.29]) {
    lathe(tray, [[0, 0], [0.015, 0], [0.012, 0.07], [0.018, 0.1], [0, 0.12]], wood, 16).position.set(x, 0.01, 0);
  }
  // 皱玻璃纸和几颗糖
  const film = std('#F4F6F6', 0.2, { transparent: true, opacity: 0.72, flatShading: true });
  add(tray, lumpy(new THREE.IcosahedronGeometry(1, 2), 0.4), film, -0.07, 0.07, 0).scale.set(0.11, 0.055, 0.085);
  add(tray, lumpy(new THREE.IcosahedronGeometry(1, 2), 0.4), film, 0.05, 0.055, 0.03).scale.set(0.07, 0.04, 0.06);
  for (const [x, z, color, turn] of [[0.13, -0.03, '#C8483C', 0.5], [0.18, 0.04, '#E4B54A', -0.4], [0.1, 0.08, '#F2EFE6', 0.1]]) {
    add(tray, new THREE.CapsuleGeometry(0.022, 0.035, 4, 12), std(color, 0.4), x, 0.043, z).rotation.set(0, turn, Math.PI / 2);
  }
  addSoftShadow(group, 1.15, 0.5, 0.35);
  return group;
}

/* ---------- 棕竹盆栽 ---------- */
/* 坐标取自照片的 2 倍放大图：花盆中线为 0，地面为底 */
const onPalm = (x, y, z = 0) => new THREE.Vector3((x / 2 - 94) * 0.00325, (610 - y / 2) * 0.00325, z);

/* 每簇：中心、叶柄起点、各片叶尖、前后位置 */
const PALM_FANS = [
  ['232,115', '170,170', '238,22 300,62 380,85 160,60 75,95 120,130 330,170', -0.04],
  ['345,165', '300,210', '450,58 500,68 430,110 530,190', -0.1],
  ['445,250', '300,290', '540,205 610,300 580,355 530,350 470,390 430,412 395,380 380,300', 0.05],
  ['455,330', '295,400', '630,465 610,440 580,485 560,470 530,460 505,460 465,420 380,410', -0.08],
  ['150,140', '170,180', '35,155 65,128 80,95 130,85 190,90', -0.11],
  ['75,230', '175,320', '20,190 30,240 45,290 35,230', 0.02],
  ['95,390', '150,430', '55,590 75,580 100,580 140,560 60,500', 0.09],
  ['155,300', '180,420', '75,420 90,415 210,430 230,380 60,280', 0.12],
  ['260,300', '182,350', '230,500 250,490 270,505 360,420 390,370 330,420 200,380', 0.14],
  ['215,640', '180,620', '68,610 80,665 105,695 120,600 190,590', 0.1],
  ['345,655', '285,560', '465,642 425,665 420,700 380,715 375,595 300,600 330,730', 0.13],
  ['200,730', '195,700', '85,850 150,840 225,725', 0.08],
];

function ladyPalm() {
  const group = new THREE.Group();
  const random = rng(131);
  const speckle = paint(256, 256, (g) => {
    const dots = rng(133);
    g.fillStyle = '#918E87';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) oval(g, dots() * 256, dots() * 256, 0.8 + dots() * 1.6, 0.8 + dots() * 1.6, 0, i % 3 ? '#605D58' : '#C9C6BE');
  });
  lathe(group, [[0, 0], [0.195, 0], [0.2, 0.02], [0.22, 0.48], [0.222, 0.5], [0.205, 0.5], [0.2, 0.47]], std('#FFFFFF', 0.85, { map: speckle }), 56);
  lathe(group, [[0.2, 0.47], [0.205, 0.6], [0.19, 0.6], [0.182, 0.55]], std('#1E1C1A', 0.6, { side: THREE.DoubleSide }), 48);
  soil(group, 0.186, 0.55);

  const bark = std('#6E5A48', 0.95);
  for (const [path, radius, z] of [
    ['148,905 140,640 152,500 150,420', 0.018, -0.03],
    ['208,905 195,700 180,620 178,480 182,300 170,150', 0.02, 0.03],
    ['250,905 262,760 275,660 290,520 292,380 292,300 300,200', 0.024, 0],
  ]) {
    const curve = new THREE.CatmullRomCurve3(outlinePoints(path).map(([x, y]) => onPalm(x, y, z)));
    add(group, new THREE.TubeGeometry(curve, 32, radius, 10), bark);
    // 茎上一圈圈的节
    for (let t = 0.22; t < 0.95; t += 0.14) {
      const node = add(group, new THREE.TorusGeometry(radius, 0.005, 6, 14), bark);
      node.position.copy(curve.getPointAt(t));
      node.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), curve.getTangentAt(t));
    }
  }

  const materials = leafMaterials(['#2F4A2C', '#3A5A33', '#274022']);
  const stalk = std('#4E6638', 0.8);
  PALM_FANS.forEach(([centreAt, fromAt, tips, z], n) => {
    const centre = onPalm(...outlinePoints(centreAt)[0], z);
    const from = onPalm(...outlinePoints(fromAt)[0], z * 0.3);
    const bend = from.clone().lerp(centre, 0.5).add(new THREE.Vector3(0, 0.025, 0));
    add(group, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([from, bend, centre]), 12, 0.006, 6), stalk);
    outlinePoints(tips).forEach(([x, y], i) => {
      const main = onPalm(x, y, z + (random() - 0.5) * 0.16).sub(centre);
      // 每个叶尖旁再插一片短一些的小叶，叶簇才够密
      const side = main.clone().applyAxisAngle(new THREE.Vector3(0, 0, 1), i % 2 ? 0.2 : -0.2).multiplyScalar(0.82);
      [main, side].forEach((along, k) => {
        const length = along.length();
        along.normalize();
        // 叶面朝前上方
        const face = new THREE.Vector3(0, 0.7, 0.7);
        face.addScaledVector(along, -along.dot(face)).normalize();
        const leaf = add(group, leafGeometry(length * (1.08 - 0.02 * k), 0.033, 0.1 + random() * 0.24, 0.35), materials[(i + n + k) % 3]);
        leaf.position.copy(centre);
        leaf.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(along.clone().cross(face), along, face));
      });
    });
  });
  addSoftShadow(group, 0.75, 0.75, 0.4);
  return group;
}

/* ---------- 玩具草编篮 ---------- */
function toyBasket() {
  const group = new THREE.Group();
  // 一圈圈横向的草辫：每行是一串斜着的草结，上下行斜向相反
  const braid = paint(256, 256, (g) => {
    const tones = ['#D6B88C', '#C7A474', '#E2C79C', '#B59265'];
    g.fillStyle = '#86684A';
    g.fillRect(0, 0, 256, 256);
    for (let row = 0; row < 4; row++) {
      const tilt = row % 2 ? 0.75 : -0.75;
      for (let i = -1; i < 9; i++) {
        const x = i * 32 + 16, y = row * 64 + 32;
        oval(g, x, y, 14, 32, tilt, tones[(row * 3 + i + 8) % 4]);
        oval(g, x - 3, y - 3, 4, 20, tilt, '#EBD5AE');
      }
    }
  });
  braid.repeat.set(9, 5);
  const straw = std('#FFFFFF', 0.95, { map: braid, side: THREE.DoubleSide });
  const cord = std('#C9A064', 0.95);

  // 篮口前低后高；接缝放在背面
  const rimAt = (a) => 0.52 - 0.04 * Math.cos(a);
  const shell = new THREE.LatheGeometry(
    [[0, 0], [0.26, 0], [0.3, 0.03], [0.35, 0.2], [0.375, 0.4], [0.37, 0.5], [0.35, 0.5], [0.34, 0.4], [0.3, 0.06], [0, 0.05]]
      .map(([r, y]) => new THREE.Vector2(r, y)), 96, Math.PI);
  const position = shell.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
    const a = Math.atan2(x, z);
    const k = y > 0.02 ? 1 + 0.012 * Math.sin(a * 24) : 1;
    position.setXYZ(i, x * k, y + THREE.MathUtils.smoothstep(y, 0.2, 0.5) * (rimAt(a) - 0.5), z * k);
    shell.attributes.uv.setY(i, y); // 按高度贴图，每行草辫才一样高
  }
  shell.computeVertexNormals();
  add(group, shell, straw);
  scatter(group, new THREE.CapsuleGeometry(0.017, 0.055, 4, 8), 46, (dummy, i) => {
    const a = (i / 46) * Math.PI * 2;
    dummy.position.set(Math.sin(a) * 0.362, rimAt(a), Math.cos(a) * 0.362);
    dummy.quaternion.setFromUnitVectors(UP, new THREE.Vector3(Math.cos(a), 0.75, -Math.sin(a)).normalize());
    return i % 2 ? '#D9B57A' : '#C39A60';
  }, 0.95);

  // 左后的提环、右前缠着绳的圆环
  const loop = add(group, new THREE.TorusGeometry(0.09, 0.022, 10, 24, Math.PI), cord, Math.sin(-2.36) * 0.37, rimAt(-2.36), Math.cos(-2.36) * 0.37);
  loop.rotation.y = -2.36;
  const ring = new THREE.Group();
  ring.position.set(Math.sin(0.6) * 0.4, 0.34, Math.cos(0.6) * 0.4);
  ring.rotation.y = 0.6;
  group.add(ring);
  add(ring, new THREE.TorusGeometry(0.1, 0.022, 10, 36), cord);
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    add(ring, new THREE.TorusGeometry(0.025, 0.006, 6, 12), cord, Math.cos(a) * 0.1, Math.sin(a) * 0.1, 0)
      .quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(-Math.sin(a), Math.cos(a), 0));
  }
  roundBox(ring, 0.04, 0.09, 0.02, 0.008, cord, 0, 0.13, -0.012);

  // 里面塞着的布和玩具
  add(group, lumpy(new THREE.SphereGeometry(1, 28, 18), 0.16), std('#D8CBB4', 1), 0, 0.42, -0.02).scale.set(0.31, 0.1, 0.3);
  strut(group, [-0.258, 0.45, 0.06], [-0.18, 0.756, 0.02], 0.04, 0.04, std('#F4F1EA', 0.7));
  const stripes = paint(16, 256, (g) => {
    const colors = ['#F4F2EC', '#5C86C4', '#F4F2EC', '#D9655A', '#EDC45A', '#7FA86A', '#5C86C4', '#F4F2EC'];
    for (let i = 0; i < 16; i++) {
      g.fillStyle = colors[i % colors.length];
      g.fillRect(0, i * 16, 16, 16);
    }
  });
  const plush = add(group, new THREE.SphereGeometry(1, 28, 20), std('#FFFFFF', 0.95, { map: stripes }), -0.045, 0.6, 0.05);
  plush.scale.set(0.12, 0.17, 0.1);
  plush.rotation.z = 0.25;
  const white = std('#F5F2EA', 1);
  add(group, new THREE.SphereGeometry(1, 28, 20), white, 0.17, 0.55, 0.08).scale.set(0.12, 0.1, 0.1);
  add(group, taperTube([[0.2, 0.62, 0.1], [0.34, 0.6, 0.19], [0.42, 0.5, 0.28], [0.47, 0.4, 0.3]].map((p) => new THREE.Vector3(...p)),
    (t) => 0.045 - 0.025 * t, 24, 10), white);
  add(group, new THREE.SphereGeometry(0.022, 12, 10), white, 0.47, 0.4, 0.3);
  add(group, new THREE.TorusGeometry(0.076, 0.013, 8, 28), std('#C4483C', 0.8), 0.25, 0.55, 0.08).rotation.y = Math.PI / 2;
  pompom(group, 0.26, 0.41, 0.33, 0.11, ['#7FA24A', '#94B75A', '#6A8C3C'], 9);
  addSoftShadow(group, 0.95, 0.95, 0.4);
  return group;
}

/* ---------- 世界地图墙 ---------- */
/* 几层木片叠出厚度：下面几层压暗当侧边，最上面一层按照片原色 */
function worldMap() {
  const group = new THREE.Group();
  roundBox(group, 3.36, 0.05, 0.3, 0.012, std('#E2DED6', 0.8), 0, 0.025, 0).userData.stand = true;
  roundBox(group, 3.3, 2.25, 0.07, 0.02, std('#F0EEE9', 0.85), 0, 1.175, 0).userData.stand = true;
  const plane = new THREE.PlaneGeometry(3.07, 2.0025);
  const layers = Array.from({ length: 6 }, (_, i) => {
    const material = i < 5 ? std('#7A5A48', 0.8, { alphaTest: 0.5 }) : photoMaterial({ alphaTest: 0.5 });
    material.visible = false;
    const mesh = add(group, plane, material, 0, 1.171, 0.039 + i * 0.0045);
    mesh.castShadow = i === 0;
    mesh.receiveShadow = false;
    return material;
  });
  addSoftShadow(group, 3.5, 0.55, 0.35);
  group.userData.ready = photoTexture('worldmap').then((map) => {
    layers.forEach((material, i) => {
      material.map = map;
      if (i === 5) material.emissiveMap = map;
      material.visible = true;
      material.needsUpdate = true;
    });
  });
  return group;
}

/* ---------- 绿屋挂画 ---------- */
function greenPoster() {
  const group = new THREE.Group();
  const white = std('#F4F2EC', 0.7);
  const front = photoMaterial();
  const frame = new THREE.Group();
  frame.rotation.x = frame.userData.lean = -0.08;
  group.add(frame);
  add(frame, new THREE.BoxGeometry(0.8, 1.11, 0.045), [white, white, white, white, front, white], 0, 0.555, 0);
  strut(group, [0, 0.5, -0.06], [0, 0.02, -0.3], 0.05, 0.02, std('#D9D5CC', 0.8)).userData.stand = true;
  addSoftShadow(group, 0.9, 0.45, 0.35);
  group.userData.ready = photoTexture('poster').then((map) => {
    front.map = front.emissiveMap = map;
    front.needsUpdate = true;
  });
  return group;
}

/* 坐标是近景照片的像素；抠图是放大 5 倍后裁出来的 */
const onSit = (text) => outlinePoints(text).map(([x, y]) => [(x - 345) * 5 - 19, (y - 368) * 5 - 27]);

const sitCatParts = [{
  depth: 0.55,
  rows: 256,
  bumps: [
    // 脑袋、口鼻、胸口、两条前腿、后腿
    { depth: 0.45, outline: onSit('399,399 403,392.5 412,389 422,388 435,388 446,390 455,397 457,406 456,414 452,422 445,429 436,433 424,432 414,427 405,420 400.5,409') },
    { depth: 0.3, outline: onSit('423,420 431,416 440,420 442,426 437,431 428,432 422,427') },
    { depth: 0.3, outline: onSit('405,434 424,430 446,434 451,463 447,495 437,520 421,522 411,500 403,465') },
    { depth: 0.5, outline: onSit('437,488 448,492 448.5,530 449,548 455,556 455,561 438,561.5 435,555 434,530 435,505') },
    { depth: 0.4, outline: onSit('412,502 429,506 431,550 431,560 416,561 412,540') },
    { depth: 0.45, outline: onSit('353,510 362,490 378,480 393,486 401,505 403,530 401,553 386,560 361,560 352,545 350.5,525') },
  ],
}];

/* ---------- 目录 ---------- */
export const DECOR = [
  { id: 'tree', name: '圣诞树', build: christmasTree },
  { id: 'tallPlant', name: '高盆栽', build: tallPlant },
  { id: 'banana', name: '芭蕉叶', build: bananaPlant },
  { id: 'basketPlant', name: '藤篮绿植', build: basketPlant },
  { id: 'heater', name: '煤油暖炉', build: heater },
  { id: 'toast', name: '吐司坐垫', build: toastChair },
  { id: 'stump', name: '树桩凳', build: createLogStump },
  { id: 'scratcher', name: '猫抓盆', build: createCatScratcher },
  { id: 'table', name: '杂志边桌', build: createMagazineTable },
  { id: 'tunnel', name: '猫隧道', build: catTunnel },
  { id: 'pillow', name: '黄点抱枕', build: dotPillow },
  { id: 'blanket', name: '格子毯', build: plaidBlanket },
  { id: 'foodStool', name: '猫饭凳', build: foodStool },
  { id: 'pinkBowls', name: '粉色猫碗', build: pinkBowls },
  { id: 'pitcher', name: '兔子水壶', build: rabbitPitcher },
  { id: 'house', name: '绿门小屋', build: littleHouse },
  { id: 'pineCones', name: '松果小树', build: pineCones },
  { id: 'yarn', name: '毛线篮', build: yarnBasket },
  { id: 'radio', name: '木收音机', build: woodRadio },
  { id: 'lamp', name: '落地灯', build: floorLamp },
  { id: 'panel', name: '明信片石墙', hang: true, build: stonePanel },
  { id: 'loafCat', name: '揣手小猫', build: loafCat },
  { id: 'easel', name: '画架油画', build: easel },
  { id: 'walkerCart', name: '绘本推车', build: walkerCart },
  { id: 'pullToy', name: '木头小拖车', build: pullToy },
  { id: 'paperTowel', name: '纸巾架', build: paperTowel },
  { id: 'ladderShelf', name: '梯形书架', build: ladderShelf },
  { id: 'blackChair', name: '黑猫坐垫', build: () => catChair('black') },
  { id: 'creamChair', name: '奶油猫坐垫', build: () => catChair('cream') },
  { id: 'bellyCat', name: '翻肚皮小猫', live: true, build: standee('cat-belly', 1, '#F8F5EF', bellyCatParts) },
  { id: 'acornMat', name: '橡子坐垫', build: acornMat },
  { id: 'ballCatMat', name: '毛线球猫坐垫', build: ballCatMat },
  { id: 'greyBench', name: '灰面长凳', build: greyBench },
  { id: 'pram', name: '藤编娃娃车', build: dollPram },
  { id: 'catPost', name: '猫爬柱', build: catPost },
  { id: 'bunting', name: '彩旗墙', hang: true, build: buntingWall },
  { id: 'whiteboard', name: '白板', hang: true, build: whiteboard },
  { id: 'purifier', name: '空气净化器', build: airPurifier },
  { id: 'soda', name: '橙味汽水', build: sodaBottle },
  { id: 'groomCats', name: '舔毛小猫', live: true, build: standee('cat-groom', 0.95, '#E8D9C2', groomCatParts) },
  { id: 'blackCat', name: '举爪小黑猫', live: true, build: standee('cat-black', 1.05, '#1D1A1A', blackCatParts, blackCatWhiskers) },
  { id: 'stretchCat', name: '伸懒腰小白猫', live: true, build: standee('cat-stretch', 1.1, '#E6E2DA', stretchCatParts) },
  { id: 'cubeShelf', name: '橡木格柜', build: cubeShelf },
  { id: 'walnutShelf', name: '胡桃木摆台', build: walnutShelf },
  { id: 'adventHouse', name: '圣诞日历屋', build: adventHouse },
  { id: 'jarTray', name: '瓷罐藤盘', build: jarTray },
  { id: 'ladyPalm', name: '棕竹盆栽', build: ladyPalm },
  { id: 'toyBasket', name: '玩具草编篮', build: toyBasket },
  { id: 'worldMap', name: '世界地图墙', hang: true, live: true, build: worldMap },
  { id: 'poster', name: '绿屋挂画', hang: true, live: true, build: greenPoster },
  { id: 'sitCat', name: '端坐小黑猫', live: true, build: standee('cat-sit', 0.8, '#1C1818', sitCatParts) },
];

/* 实体部分的包围盒（不算柔影和光晕） */
export function solidBounds(object) {
  const box = new THREE.Box3();
  object.updateMatrixWorld(true);
  object.traverse((child) => {
    if (child.isMesh && !child.userData.softShadow) box.expandByObject(child);
  });
  return box;
}

const cache = new Map();

/* 每种只生成一次，之后克隆（几何和贴图共用）；立牌（live）每次现拿 */
export function buildDecor(id) {
  const entry = DECOR.find((item) => item.id === id);
  if (!entry) return null;
  if (entry.live) return entry.build();
  if (!cache.has(id)) cache.set(id, entry.build());
  return cache.get(id).clone(true);
}
