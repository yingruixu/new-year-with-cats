import * as THREE from 'three';

/* 把照片抠图按轮廓“充气”成有厚度的立体摆件 */
const ROWS = 128;
const NEIGHBORS = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];

/* parts: { outline(图片像素坐标), z, depth, back, flat }，不给 outline 就用整张图的透明轮廓 */
export function createFigurine(url, height, backColor, parts = [{}]) {
    const group = new THREE.Group();
    new THREE.ImageLoader().load(url, (image) => {
        const texture = paddedTexture(image, backColor);
        const front = new THREE.MeshStandardMaterial({
            map: texture, emissive: '#FFFFFF', emissiveMap: texture, emissiveIntensity: 0.14, roughness: 0.55,
        });
        const scale = height / image.height;
        for (const part of parts) {
            const back = new THREE.MeshStandardMaterial({ color: part.back ?? backColor, roughness: 0.6 });
            const mesh = part.flat
                ? new THREE.Mesh(flatShape(image, part.outline, scale), front)
                : new THREE.Mesh(inflate(image, part, scale), [front, back]);
            mesh.position.z = part.z ?? 0;
            mesh.castShadow = true;
            group.add(mesh);
        }
        group.dispatchEvent({ type: 'built' });
    });
    return group;
}

/* 边缘颜色向外扩一圈，侧面才不会出现黑边 */
function paddedTexture(image, fill) {
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const g = canvas.getContext('2d');
    g.drawImage(image, 0, 0);
    g.globalCompositeOperation = 'destination-over';
    for (const r of [3, 7, 12]) {
        for (let a = 0; a < 8; a++) g.drawImage(image, r * Math.cos(a * Math.PI / 4), r * Math.sin(a * Math.PI / 4));
    }
    g.fillStyle = fill;
    g.fillRect(0, 0, image.width, image.height);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    return texture;
}

/* 胡须这类细线保持薄片 */
function flatShape(image, outline, scale) {
    const points = outline.map(([x, y]) => new THREE.Vector2((x - image.width / 2) * scale, (image.height - y) * scale));
    const geometry = new THREE.ShapeGeometry(new THREE.Shape(points));
    const position = geometry.attributes.position, uv = geometry.attributes.uv;
    for (let i = 0; i < position.count; i++) {
        uv.setXY(i, position.getX(i) / (image.width * scale) + 0.5, position.getY(i) / (image.height * scale));
    }
    return geometry;
}

/* 在网格上解泊松方程得到鼓起的厚度：圆形轮廓会正好鼓成球 */
function swell(list, inside, nx, footRow) {
    const h = new Float32Array(inside.length);
    for (let it = 0; it < 400; it++) {
        for (const k of list) {
            // 靠近底部不向下收口，摆件底面才是平稳的
            const below = !inside[k + nx] && k / nx > footRow ? h[k] : h[k + nx];
            h[k] += 1.9 * ((h[k - 1] + h[k + 1] + h[k - nx] + below + 4) / 4 - h[k]);
        }
    }
    let z = h.map(Math.sqrt);
    for (let pass = 0; pass < 2; pass++) {
        const next = z.slice();
        for (const k of list) next[k] = (z[k] * 4 + z[k - 1] + z[k + 1] + z[k - nx] + z[k + nx]) / 8;
        z = next;
    }
    return z;
}

/* bumps: [{ outline, depth }] 只在正面再鼓一层（爪子、脑袋） */
function inflate(image, { outline, depth = 0.85, rows = ROWS, bumps = [] }, scale) {
    const cols = Math.round(rows * image.width / image.height);
    const nx = cols + 2, ny = rows + 2, count = nx * ny;  // 四周留一圈空白
    const canvas = document.createElement('canvas');
    canvas.width = nx;
    canvas.height = ny;
    const g = canvas.getContext('2d', { willReadFrequently: true });
    const fill = (points) => {
        g.beginPath();
        for (const [x, y] of points) g.lineTo(x * cols / image.width + 1, y * rows / image.height + 1);
        g.fill();
    };
    if (outline) {
        fill(outline);
        g.globalCompositeOperation = 'source-in';
    }
    g.drawImage(image, 1, 1, cols, rows);
    const rgba = g.getImageData(0, 0, nx, ny).data;
    const alpha = (k) => rgba[k * 4 + 3];

    const inside = new Uint8Array(count);
    const list = [];
    for (let k = 0; k < count; k++) {
        if (alpha(k) > 127) {
            inside[k] = 1;
            list.push(k);
        }
    }

    const footRow = Math.floor(list[list.length - 1] / nx) - rows * 0.08;
    const z = swell(list, inside, nx, footRow).map((v) => v * depth);
    const face = z.slice();
    g.globalCompositeOperation = 'source-over';
    for (const bump of bumps) {
        g.clearRect(0, 0, nx, ny);
        fill(bump.outline);
        const mask = g.getImageData(0, 0, nx, ny).data;
        const covered = list.filter((k) => mask[k * 4 + 3] > 127);
        const area = new Uint8Array(count);
        for (const k of covered) area[k] = 1;
        const lift = swell(covered, area, nx, Infinity);
        for (const k of covered) face[k] += lift[k] * bump.depth;
    }

    const positions = [], uvs = [];
    const used = new Uint8Array(count), frontId = new Int32Array(count), backId = new Int32Array(count);
    const cell = image.height / rows * scale;
    const add = (x, y, zz) => {
        const u = (x - 0.5) / cols, v = (y - 0.5) / rows;
        positions.push((u - 0.5) * image.width * scale, (1 - v) * image.height * scale, zz * cell);
        uvs.push(u, 1 - v);
        return positions.length / 3 - 1;
    };
    for (let k = 0; k < count; k++) {
        const i = k % nx, j = Math.floor(k / nx);
        let x = i, y = j;
        if (!inside[k]) {
            // 轮廓外的邻点挪到透明度过半的位置，边缘才圆滑
            let n = 0, dx = 0, dy = 0;
            for (const [a, b] of NEIGHBORS) {
                const q = k + a + b * nx;
                if (i + a < 0 || i + a >= nx || j + b < 0 || j + b >= ny || !inside[q]) continue;
                const t = (127.5 - alpha(k)) / (alpha(q) - alpha(k));
                dx += a * t;
                dy += b * t;
                n++;
            }
            if (!n) continue;
            x += dx / n;
            y += dy / n;
        }
        used[k] = 1;
        frontId[k] = add(x, y, face[k]);
        backId[k] = inside[k] ? add(x, y, -z[k]) : frontId[k];
    }

    const front = [], back = [];
    for (let j = 0; j < ny - 1; j++) {
        for (let i = 0; i < nx - 1; i++) {
            const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
            for (const [p, q, r] of [[a, c, b], [b, c, d]]) {
                if (!(used[p] && used[q] && used[r]) || !(inside[p] || inside[q] || inside[r])) continue;
                front.push(frontId[p], frontId[q], frontId[r]);
                back.push(backId[p], backId[r], backId[q]);
            }
        }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(front.concat(back));
    geometry.addGroup(0, front.length, 0);
    geometry.addGroup(front.length, back.length, 1);
    geometry.computeVertexNormals();
    return geometry;
}
