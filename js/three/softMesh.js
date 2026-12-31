/* 毛绒类摆件用：拿几个简单形体融成一整块软乎乎的网格（距离场 + surface nets） */
import * as THREE from 'three';

/* 平滑并集：k 越大，交界越圆润 */
export const smin = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};

export const ellipsoid = (cx, cy, cz, rx, ry, rz) => (x, y, z) => {
  const px = (x - cx) / rx, py = (y - cy) / ry, pz = (z - cz) / rz;
  const k0 = Math.sqrt(px * px + py * py + pz * pz);
  const k1 = Math.sqrt((px / rx) ** 2 + (py / ry) ** 2 + (pz / rz) ** 2);
  return k1 ? (k0 * (k0 - 1)) / k1 : -Math.min(rx, ry, rz);
};

/* 两头粗细可以不同的胶囊 */
export const capsule = ([ax, ay, az], [bx, by, bz], ra, rb = ra) => {
  const ex = bx - ax, ey = by - ay, ez = bz - az;
  const length = ex * ex + ey * ey + ez * ez || 1;
  return (x, y, z) => {
    const t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey + (z - az) * ez) / length));
    const px = x - ax - ex * t, py = y - ay - ey * t, pz = z - az - ez * t;
    return Math.sqrt(px * px + py * py + pz * pz) - ra - (rb - ra) * t;
  };
};

/* parts: [[距离场, 融合半径], ...] */
export const melt = (parts) => (x, y, z) => {
  let d = parts[0][0](x, y, z);
  for (let i = 1; i < parts.length; i++) d = smin(d, parts[i][0](x, y, z), parts[i][1]);
  return d;
};

/* 二维多边形轮廓的距离 */
export const polygon = (points) => (x, y) => {
  let d = Infinity;
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [ax, ay] = points[i];
    const [bx, by] = points[j];
    const ex = bx - ax, ey = by - ay, px = x - ax, py = y - ay;
    const t = Math.max(0, Math.min(1, (px * ex + py * ey) / (ex * ex + ey * ey || 1)));
    d = Math.min(d, (px - ex * t) ** 2 + (py - ey * t) ** 2);
    if ((ay > y) !== (by > y) && x < ax + (ex * (y - ay)) / ey) inside = !inside;
  }
  return inside ? -Math.sqrt(d) : Math.sqrt(d);
};

/* 把轮廓距离挤出成厚度 2 * half 的软垫，边缘圆角 round */
export const puff = (edge, depth, half, round) => {
  const a = edge + round;
  const b = Math.abs(depth) - half + round;
  return Math.min(Math.max(a, b), 0) + Math.hypot(Math.max(a, 0), Math.max(b, 0)) - round;
};

export function softGeometry(sdf, min, max, cell) {
  const [nx, ny, nz] = [0, 1, 2].map((i) => Math.ceil((max[i] - min[i]) / cell) + 1);
  const value = new Float32Array(nx * ny * nz);
  // 先按小方块粗查，离曲面远的整块跳过，只在表面附近逐点算
  const block = 4;
  const half = ((block - 1) * cell) / 2;
  const reach = half * 3;
  for (let k0 = 0; k0 < nz; k0 += block) {
    for (let j0 = 0; j0 < ny; j0 += block) {
      for (let x0 = 0; x0 < nx; x0 += block) {
        const centre = sdf(min[0] + x0 * cell + half, min[1] + j0 * cell + half, min[2] + k0 * cell + half);
        const far = Math.abs(centre) > reach;
        for (let k = k0; k < Math.min(k0 + block, nz); k++) {
          for (let j = j0; j < Math.min(j0 + block, ny); j++) {
            for (let x = x0; x < Math.min(x0 + block, nx); x++) {
              value[x + j * nx + k * nx * ny] = far ? centre : sdf(min[0] + x * cell, min[1] + j * cell, min[2] + k * cell);
            }
          }
        }
      }
    }
  }

  const stride = [1, nx, nx * ny];
  const corners = [0, 1, 2, 3, 4, 5, 6, 7].map((c) => [c & 1, (c >> 1) & 1, (c >> 2) & 1]);
  const offset = corners.map(([a, b, c]) => a + b * nx + c * nx * ny);
  const edges = [];
  for (let c = 0; c < 8; c++) for (const bit of [1, 2, 4]) if (!(c & bit)) edges.push([c, c | bit]);

  const index = new Int32Array(value.length);
  const positions = [];
  const normals = [];
  const faces = [];
  const p = new THREE.Vector3();
  const slope = new THREE.Vector3();
  const e = cell * 0.25;
  const gradient = () => slope.set(
    sdf(p.x + e, p.y, p.z) - sdf(p.x - e, p.y, p.z),
    sdf(p.x, p.y + e, p.z) - sdf(p.x, p.y - e, p.z),
    sdf(p.x, p.y, p.z + e) - sdf(p.x, p.y, p.z - e),
  ).normalize();

  const eachCell = (visit) => {
    for (let k = 0; k < nz - 1; k++) {
      for (let j = 0; j < ny - 1; j++) {
        for (let x = 0; x < nx - 1; x++) visit(x + j * nx + k * nx * ny, x, j, k);
      }
    }
  };

  eachCell((base, x, j, k) => {
    let count = 0, sx = 0, sy = 0, sz = 0;
    for (const [a, b] of edges) {
      const va = value[base + offset[a]], vb = value[base + offset[b]];
      if ((va < 0) === (vb < 0)) continue;
      const t = va / (va - vb);
      sx += corners[a][0] + (corners[b][0] - corners[a][0]) * t;
      sy += corners[a][1] + (corners[b][1] - corners[a][1]) * t;
      sz += corners[a][2] + (corners[b][2] - corners[a][2]) * t;
      count++;
    }
    if (!count) return;
    p.set(min[0] + (x + sx / count) * cell, min[1] + (j + sy / count) * cell, min[2] + (k + sz / count) * cell);
    const off = sdf(p.x, p.y, p.z);
    p.addScaledVector(gradient(), -off); // 再往曲面上贴一步，去掉网格的台阶感
    index[base] = positions.length / 3;
    positions.push(p.x, p.y, p.z);
    normals.push(slope.x, slope.y, slope.z);
  });

  eachCell((base, ...at) => {
    for (let d = 0; d < 3; d++) {
      const u = (d + 1) % 3, w = (d + 2) % 3;
      const inside = value[base] < 0;
      if (!at[u] || !at[w] || inside === value[base + stride[d]] < 0) continue;
      const a = index[base - stride[u] - stride[w]], b = index[base - stride[w]];
      const c = index[base], f = index[base - stride[u]];
      if (inside) faces.push(a, b, c, a, c, f);
      else faces.push(a, c, b, a, f, c);
    }
  });

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setIndex(faces);
  return geometry;
}

/* 顶点着色：tint(p, blend) 里用 blend(颜色, 权重) 叠花斑 */
export function paintVertices(geometry, base, tint) {
  const position = geometry.attributes.position;
  const colors = [];
  const color = new THREE.Color();
  const patch = new THREE.Color();
  const p = new THREE.Vector3();
  const blend = (hex, weight) => color.lerp(patch.set(hex), weight);
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i);
    color.set(base);
    tint(p, blend);
    colors.push(color.r, color.g, color.b);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geometry;
}

/* 按每个面的朝向投影贴图坐标，布纹没有接缝 */
export function boxUv(geometry, scale) {
  const flat = geometry.toNonIndexed();
  const { position, normal } = flat.attributes;
  const uv = new Float32Array(position.count * 2);
  for (let i = 0; i < position.count; i += 3) {
    const lean = [0, 0, 0];
    for (let j = i; j < i + 3; j++) {
      lean[0] += Math.abs(normal.getX(j));
      lean[1] += Math.abs(normal.getY(j));
      lean[2] += Math.abs(normal.getZ(j));
    }
    const axis = lean.indexOf(Math.max(...lean));
    for (let j = i; j < i + 3; j++) {
      uv[j * 2] = position.getComponent(j, (axis + 1) % 3) * scale;
      uv[j * 2 + 1] = position.getComponent(j, (axis + 2) % 3) * scale;
    }
  }
  flat.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return flat;
}

/* 从内部一点沿 direction 找到曲面上的点，再往外抬 lift */
export function onSurface(sdf, from, direction, lift = 0) {
  const origin = new THREE.Vector3(...from);
  const way = new THREE.Vector3(...direction).normalize();
  const p = new THREE.Vector3();
  let near = 0, far = 0.8;
  for (let i = 0; i < 24; i++) {
    const mid = (near + far) / 2;
    p.copy(origin).addScaledVector(way, mid);
    if (sdf(p.x, p.y, p.z) < 0) near = mid;
    else far = mid;
  }
  return origin.addScaledVector(way, near + lift);
}

/* 粗细沿线变化的细管：radius(t)，t 从 0 到 1 */
export function taperTube(points, radius, segments = 24, radial = 8) {
  const curve = new THREE.CatmullRomCurve3(points);
  const geometry = new THREE.TubeGeometry(curve, segments, 1, radial);
  const position = geometry.attributes.position;
  const centre = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    const t = Math.floor(i / (radial + 1)) / segments;
    curve.getPointAt(t, centre);
    v.fromBufferAttribute(position, i).sub(centre).multiplyScalar(radius(t)).add(centre);
    position.setXYZ(i, v.x, v.y, v.z);
  }
  return geometry;
}
