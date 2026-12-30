import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  rng, addSoftShadow, paint, softBox,
  createBreadCushion, createMagazineTable, createKeroseneHeater, createLogStump, createCatScratcher,
} from './kyotoRoom.js';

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
const weave = (light, dark, repeatX, repeatY) => {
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

  add(group, new THREE.BoxGeometry(1.38, 1.58, 0.05), std('#7E776C', 1), 0, 0.8, -0.02);
  for (let row = 0; row < 8; row++) {
    let x = -0.7;
    while (x < 0.69) {
      let width = 0.24 + random() * 0.24;
      if (0.7 - x - width < 0.16) width = 0.7 - x;
      add(group, new RoundedBoxGeometry(width - 0.012, 0.188, 0.09, 2, 0.03), stones[Math.floor(random() * 4)],
        x + width / 2, row * 0.2 + 0.1, (random() - 0.5) * 0.016);
      x += width;
    }
  }
  const wood = std('#A97C4F', 0.8);
  for (const x of [-0.5, 0.5]) add(group, new THREE.BoxGeometry(0.11, 0.07, 0.5), wood, x, 0.035, 0);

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
  { id: 'panel', name: '明信片石墙', build: stonePanel },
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

/* 每种只生成一次，之后克隆（几何和贴图共用） */
export function buildDecor(id) {
  if (!cache.has(id)) {
    const entry = DECOR.find((item) => item.id === id);
    if (!entry) return null;
    cache.set(id, entry.build());
  }
  return cache.get(id).clone(true);
}
