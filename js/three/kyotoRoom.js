import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/* =========================================================
   尺寸：适配立体书双页（总宽约 9.1）
   ========================================================= */
const ROOM_W = 10.2;
const ROOM_D = 6.45;
const WALL_H = 3.05;

/* =========================================================
   基础 Canvas / 随机工具（不依赖 lib.js，避免导出报错）
   ========================================================= */
function createCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
}

function makeTexture(canvas, { srgb = false, repeat = null, anisotropy = 8 } = {}) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    if (repeat) tex.repeat.set(repeat[0], repeat[1]);
    tex.anisotropy = anisotropy;
    return tex;
}

function rng(seed = 1) {
    let a = seed >>> 0;
    return () => {
        a |= 0;
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/* 高度图 → 法线贴图 */
function heightToNormalTexture(heightCanvas, strength = 2.2) {
    const w = heightCanvas.width;
    const h = heightCanvas.height;
    const src = heightCanvas.getContext('2d').getImageData(0, 0, w, h).data;

    const out = createCanvas(w, h);
    const ctx = out.getContext('2d');
    const img = ctx.createImageData(w, h);
    const dst = img.data;

    const getHeight = (x, y) => {
        const xx = (x + w) % w;
        const yy = (y + h) % h;
        const i = (yy * w + xx) * 4;
        // 亮度当高度
        return (src[i] * 0.299 + src[i + 1] * 0.587 + src[i + 2] * 0.114) / 255;
    };

    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const hl = getHeight(x - 1, y);
            const hr = getHeight(x + 1, y);
            const hu = getHeight(x, y - 1);
            const hd = getHeight(x, y + 1);

            let nx = (hl - hr) * strength;
            let ny = (hu - hd) * strength;
            let nz = 1.0;
            const len = Math.hypot(nx, ny, nz) || 1;
            nx /= len;
            ny /= len;
            nz /= len;

            const i = (y * w + x) * 4;
            dst[i] = (nx * 0.5 + 0.5) * 255;
            dst[i + 1] = (ny * 0.5 + 0.5) * 255;
            dst[i + 2] = (nz * 0.5 + 0.5) * 255;
            dst[i + 3] = 255;
        }
    }
    ctx.putImageData(img, 0, 0);
    return makeTexture(out, { srgb: false });
}

/* 生成粗糙度贴图（从灰度画布取反/映射） */
function makeRoughnessTexture(drawFn, w = 512, h = 512) {
    const c = createCanvas(w, h);
    const ctx = c.getContext('2d');
    drawFn(ctx, w, h);
    return makeTexture(c, { srgb: false });
}

/* 圆形柔影贴图 */
function makeSoftShadowTexture() {
    const c = createCanvas(256, 256);
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(128, 128, 8, 128, 128, 124);
    g.addColorStop(0, 'rgba(28, 20, 12, .48)');
    g.addColorStop(0.45, 'rgba(28, 20, 12, .22)');
    g.addColorStop(1, 'rgba(28, 20, 12, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    return makeTexture(c, { srgb: true });
}

const softShadowTex = makeSoftShadowTexture();

function addSoftShadow(group, w, d, opacity = 0.45, y = 0.012) {
    const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(w, d),
        new THREE.MeshBasicMaterial({
            map: softShadowTex,
            transparent: true,
            opacity,
            depthWrite: false,
        })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = y;
    mesh.renderOrder = 1;
    group.add(mesh);
    return mesh;
}

/* =========================================================
   PBR 纹理：木地板（颜色 + 法线 + 粗糙度）
   ========================================================= */
function createWoodFloorMaps() {
    const W = 1024;
    const H = 1024;
    const rnd = rng(101);

    const colorC = createCanvas(W, H);
    const heightC = createCanvas(W, H);
    const roughC = createCanvas(W, H);

    const cg = colorC.getContext('2d');
    const hg = heightC.getContext('2d');
    const rg = roughC.getContext('2d');

    cg.fillStyle = '#9A8270';
    cg.fillRect(0, 0, W, H);
    hg.fillStyle = '#808080';
    hg.fillRect(0, 0, W, H);
    rg.fillStyle = '#9A9A9A'; // 0.6 左右粗糙度
    rg.fillRect(0, 0, W, H);

    const plankH = 148;
    for (let y = 0; y < H; y += plankH) {
        const tone = rnd();
        const r = 132 + tone * 28;
        const g = 108 + tone * 25;
        const b = 90 + tone * 22;

        cg.fillStyle = `rgb(${r | 0},${g | 0},${b | 0})`;
        cg.fillRect(0, y, W, plankH - 4);

        // 高度：板面微凸，缝凹
        hg.fillStyle = `rgb(${148 + tone * 20 | 0},${148 + tone * 20 | 0},${148 + tone * 20 | 0})`;
        hg.fillRect(0, y, W, plankH - 5);

        // 粗糙度：板面稍光滑，缝粗糙
        rg.fillStyle = `rgb(${132 + tone * 26 | 0},${132 + tone * 26 | 0},${132 + tone * 26 | 0})`;
        rg.fillRect(0, y, W, plankH - 5);

        // 木纹
        for (let i = 0; i < 120; i++) {
            const yy = y + 6 + rnd() * (plankH - 14);
            const amp = (rnd() - 0.5) * 10;
            const alpha = 0.05 + rnd() * 0.09;

            cg.strokeStyle = rnd() > 0.5
                ? `rgba(68,48,36,${alpha})`
                : `rgba(236,224,210,${alpha * 0.8})`;
            cg.lineWidth = 0.8 + rnd() * 2;
            cg.beginPath();
            cg.moveTo(0, yy);
            cg.bezierCurveTo(W * 0.3, yy + amp, W * 0.7, yy - amp, W, yy + amp * 0.4);
            cg.stroke();

            hg.strokeStyle = `rgba(${rnd() > 0.5 ? 190 : 90},${rnd() > 0.5 ? 190 : 90},${rnd() > 0.5 ? 190 : 90},0.25)`;
            hg.lineWidth = 1 + rnd() * 2;
            hg.beginPath();
            hg.moveTo(0, yy);
            hg.bezierCurveTo(W * 0.3, yy + amp, W * 0.7, yy - amp, W, yy);
            hg.stroke();
        }

        // 板缝
        cg.fillStyle = 'rgba(48, 28, 12, .48)';
        cg.fillRect(0, y + plankH - 4, W, 4);
        hg.fillStyle = '#1a1a1a';
        hg.fillRect(0, y + plankH - 4, W, 4);
        rg.fillStyle = '#E8E8E8';
        rg.fillRect(0, y + plankH - 4, W, 4);

        // 高光沿
        cg.fillStyle = 'rgba(255,242,215,.2)';
        cg.fillRect(0, y + 1, W, 1.5);

        // 端缝
        for (let x = 110 + (y % 296); x < W; x += 420) {
            cg.fillStyle = 'rgba(50,30,14,.36)';
            cg.fillRect(x, y, 3, plankH - 4);
            hg.fillStyle = '#222';
            hg.fillRect(x, y, 3, plankH - 4);
        }
    }

    // 细孔
    for (let i = 0; i < 14000; i++) {
        cg.fillStyle = rnd() > 0.5 ? 'rgba(255,238,208,.035)' : 'rgba(55,32,14,.035)';
        cg.fillRect(rnd() * W, rnd() * H, 1.6, 1.2);
        hg.fillStyle = rnd() > 0.5 ? 'rgba(220,220,220,.12)' : 'rgba(40,40,40,.12)';
        hg.fillRect(rnd() * W, rnd() * H, 1.6, 1.2);
    }

    const normalMap = heightToNormalTexture(heightC, 1.7);
    // Keep fallback normal detail aligned with the color and roughness maps.
    normalMap.repeat.set(1.5, 1.5);

    return {
        map: makeTexture(colorC, { srgb: true, repeat: [1.5, 1.5] }),
        normalMap,
        roughnessMap: makeTexture(roughC, { srgb: false, repeat: [1.5, 1.5] }),
    };
}

/* =========================================================
   PBR 纹理：榻榻米
   ========================================================= */
function createTatamiMaps() {
    const W = 768;
    const H = 512;
    const rnd = rng(202);

    const colorC = createCanvas(W, H);
    const heightC = createCanvas(W, H);
    const roughC = createCanvas(W, H);
    const cg = colorC.getContext('2d');
    const hg = heightC.getContext('2d');
    const rg = roughC.getContext('2d');

    cg.fillStyle = '#D8C58F';
    cg.fillRect(0, 0, W, H);
    hg.fillStyle = '#808080';
    hg.fillRect(0, 0, W, H);
    rg.fillStyle = '#BCBCBC';
    rg.fillRect(0, 0, W, H);

    // 横向蔺草
    for (let y = 0; y < H; y += 4) {
        const bright = y % 8 === 0;
        cg.fillStyle = bright ? 'rgba(255,248,210,.26)' : 'rgba(116,98,52,.22)';
        cg.fillRect(0, y, W, 2);

        hg.fillStyle = bright ? '#B8B8B8' : '#4C4C4C';
        hg.fillRect(0, y, W, 2);

        rg.fillStyle = bright ? '#A8A8A8' : '#D8D8D8';
        rg.fillRect(0, y, W, 2);
    }

    // 纵向编织压线
    for (let x = 0; x < W; x += 26) {
        cg.fillStyle = 'rgba(96,80,40,.18)';
        cg.fillRect(x, 0, 1.6, H);
        hg.fillStyle = '#404040';
        hg.fillRect(x, 0, 1.6, H);
        rg.fillStyle = '#E2E2E2';
        rg.fillRect(x, 0, 1.6, H);
    }

    // 草丝细纹
    for (let i = 0; i < 4500; i++) {
        cg.fillStyle = rnd() > 0.5 ? 'rgba(255,250,224,.14)' : 'rgba(104,88,44,.12)';
        cg.fillRect(rnd() * W, rnd() * H, 7 + rnd() * 16, 1.2);
    }

    return {
        map: makeTexture(colorC, { srgb: true, repeat: [1.1, 2.0] }),
        normalMap: heightToNormalTexture(heightC, 1.4),
        roughnessMap: makeTexture(roughC, { srgb: false, repeat: [1.1, 2.0] }),
    };
}

/* =========================================================
   PBR 纹理：绿色长毛圆毯
   ========================================================= */
function createGreenRugMaps() {
    const S = 1024;
    const rnd = rng(303);
    const cx = S / 2;
    const cy = S / 2;

    const colorC = createCanvas(S, S);
    const heightC = createCanvas(S, S);
    const roughC = createCanvas(S, S);

    const cg = colorC.getContext('2d');
    const hg = heightC.getContext('2d');
    const rg = roughC.getContext('2d');

    const clipCircle = (ctx) => {
        ctx.beginPath();
        ctx.arc(cx, cy, S * 0.47, 0, Math.PI * 2);
        ctx.clip();
    };

    // 颜色
    cg.clearRect(0, 0, S, S);
    cg.save();
    clipCircle(cg);
    const grd = cg.createRadialGradient(cx, cy - 80, 40, cx, cy, S * 0.5);
    grd.addColorStop(0, '#8AC574');
    grd.addColorStop(0.5, '#639D58');
    grd.addColorStop(0.86, '#497C45');
    grd.addColorStop(1, '#3B683A');
    cg.fillStyle = grd;
    cg.fillRect(0, 0, S, S);

    for (let i = 0; i < 16000; i++) {
        const a = rnd() * Math.PI * 2;
        const r = Math.sqrt(rnd()) * S * 0.47;
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r;
        const len = 6 + rnd() * 16;
        const ang = rnd() * Math.PI * 2;

        cg.strokeStyle = rnd() > 0.42
            ? `rgba(182,230,152,${0.15 + rnd() * 0.28})`
            : `rgba(46,94,44,${0.12 + rnd() * 0.24})`;
        cg.lineWidth = 1.2 + rnd() * 2.2;
        cg.lineCap = 'round';
        cg.beginPath();
        cg.moveTo(x, y);
        cg.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
        cg.stroke();
    }
    cg.restore();

    // 边缘透明毛簇
    cg.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 560; i++) {
        const a = (i / 560) * Math.PI * 2;
        const r = S * 0.47 + (rnd() - 0.5) * 16;
        cg.beginPath();
        cg.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 6 + rnd() * 14, 0, Math.PI * 2);
        cg.fill();
    }
    cg.globalCompositeOperation = 'source-over';

    // 高度 / 法线
    hg.fillStyle = '#808080';
    hg.fillRect(0, 0, S, S);
    for (let i = 0; i < 18000; i++) {
        const a = rnd() * Math.PI * 2;
        const r = Math.sqrt(rnd()) * S * 0.47;
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r;
        const len = 5 + rnd() * 14;
        const ang = rnd() * Math.PI * 2;
        const v = 90 + rnd() * 130;
        hg.strokeStyle = `rgba(${v | 0},${v | 0},${v | 0},0.55)`;
        hg.lineWidth = 1.4 + rnd() * 2.4;
        hg.lineCap = 'round';
        hg.beginPath();
        hg.moveTo(x, y);
        hg.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
        hg.stroke();
    }

    // 粗糙度：毛绒几乎全粗糙
    rg.fillStyle = '#ECECEC';
    rg.fillRect(0, 0, S, S);

    return {
        map: makeTexture(colorC, { srgb: true }),
        normalMap: heightToNormalTexture(heightC, 2.2),
        roughnessMap: makeTexture(roughC, { srgb: false }),
    };
}

/* =========================================================
   PBR 纹理：面包靠垫
   ========================================================= */
function createBreadMaps() {
    const S = 512;
    const rnd = rng(404);
    const colorC = createCanvas(S, S);
    const heightC = createCanvas(S, S);
    const roughC = createCanvas(S, S);
    const cg = colorC.getContext('2d');
    const hg = heightC.getContext('2d');
    const rg = roughC.getContext('2d');

    // 面包芯
    cg.fillStyle = '#F8ECCE';
    cg.fillRect(0, 0, S, S);

    const core = cg.createRadialGradient(S * 0.5, S * 0.48, 60, S * 0.5, S * 0.5, 250);
    core.addColorStop(0, '#FFFBF0');
    core.addColorStop(0.55, '#F8E9CA');
    core.addColorStop(1, 'rgba(235, 204, 152, 0)');
    cg.fillStyle = core;
    cg.fillRect(0, 0, S, S);

    // 焦糖边
    const crust = cg.createRadialGradient(S * 0.5, S * 0.5, 170, S * 0.5, S * 0.5, 310);
    crust.addColorStop(0, 'rgba(198, 136, 72, 0)');
    crust.addColorStop(0.58, 'rgba(188, 120, 56, .65)');
    crust.addColorStop(0.86, 'rgba(144, 80, 32, .92)');
    crust.addColorStop(1, 'rgba(108, 56, 20, .98)');
    cg.fillStyle = crust;
    cg.fillRect(0, 0, S, S);

    // 气孔
    for (let i = 0; i < 280; i++) {
        const x = 90 + rnd() * (S - 180);
        const y = 90 + rnd() * (S - 180);
        cg.fillStyle = 'rgba(168, 132, 84, .16)';
        cg.beginPath();
        cg.ellipse(x, y, 2 + rnd() * 6, 1.5 + rnd() * 4, rnd() * Math.PI, 0, Math.PI * 2);
        cg.fill();
    }

    // 高度：面包蓬松微起伏
    hg.fillStyle = '#909090';
    hg.fillRect(0, 0, S, S);
    for (let i = 0; i < 900; i++) {
        const x = rnd() * S;
        const y = rnd() * S;
        const v = 110 + rnd() * 80;
        hg.fillStyle = `rgba(${v | 0},${v | 0},${v | 0},0.3)`;
        hg.beginPath();
        hg.ellipse(x, y, 8 + rnd() * 26, 6 + rnd() * 18, rnd() * Math.PI, 0, Math.PI * 2);
        hg.fill();
    }

    // 粗糙度：像织物+面包软表面
    rg.fillStyle = '#D8D8D8';
    rg.fillRect(0, 0, S, S);

    return {
        map: makeTexture(colorC, { srgb: true }),
        normalMap: heightToNormalTexture(heightC, 1.6),
        roughnessMap: makeTexture(roughC, { srgb: false }),
    };
}

/* =========================================================
   PBR 纹理：和纸墙面
   ========================================================= */
function createWallMaps() {
    const S = 512;
    const rnd = rng(505);
    const colorC = createCanvas(S, S);
    const heightC = createCanvas(S, S);
    const roughC = createCanvas(S, S);
    const cg = colorC.getContext('2d');
    const hg = heightC.getContext('2d');
    const rg = roughC.getContext('2d');

    const bg = cg.createLinearGradient(0, 0, 0, S);
    bg.addColorStop(0, '#F3E8D1');
    bg.addColorStop(1, '#E8D8B9');
    cg.fillStyle = bg;
    cg.fillRect(0, 0, S, S);

    hg.fillStyle = '#808080';
    hg.fillRect(0, 0, S, S);
    rg.fillStyle = '#E0E0E0';
    rg.fillRect(0, 0, S, S);

    for (let i = 0; i < 7000; i++) {
        cg.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,.045)' : 'rgba(118,96,62,.035)';
        cg.fillRect(rnd() * S, rnd() * S, 2 + rnd() * 5, 1.1);

        hg.fillStyle = rnd() > 0.5 ? 'rgba(200,200,200,.18)' : 'rgba(60,60,60,.18)';
        hg.fillRect(rnd() * S, rnd() * S, 3 + rnd() * 6, 1.2);
    }

    for (let i = 0; i < 260; i++) {
        const x = rnd() * S;
        const y = rnd() * S;
        cg.strokeStyle = 'rgba(130,108,74,.08)';
        cg.lineWidth = 1;
        cg.beginPath();
        cg.moveTo(x, y);
        cg.quadraticCurveTo(x + 20, y + (rnd() - 0.5) * 14, x + 48, y + (rnd() - 0.5) * 10);
        cg.stroke();

        hg.strokeStyle = 'rgba(210,210,210,.25)';
        hg.beginPath();
        hg.moveTo(x, y);
        hg.quadraticCurveTo(x + 20, y + (rnd() - 0.5) * 14, x + 48, y + (rnd() - 0.5) * 10);
        hg.stroke();
    }

    return {
        map: makeTexture(colorC, { srgb: true, repeat: [2, 2] }),
        normalMap: heightToNormalTexture(heightC, 1.0),
        roughnessMap: makeTexture(roughC, { srgb: false, repeat: [2, 2] }),
    };
}

/* =========================================================
   PBR 纹理：树皮（猫爬架）
   ========================================================= */
function createBarkMaps() {
    const S = 512;
    const rnd = rng(808);
    const colorC = createCanvas(S, S);
    const heightC = createCanvas(S, S);
    const roughC = createCanvas(S, S);
    const cg = colorC.getContext('2d');
    const hg = heightC.getContext('2d');
    const rg = roughC.getContext('2d');

    cg.fillStyle = '#96704B';
    cg.fillRect(0, 0, S, S);
    hg.fillStyle = '#808080';
    hg.fillRect(0, 0, S, S);
    rg.fillStyle = '#F0F0F0';
    rg.fillRect(0, 0, S, S);

    for (let i = 0; i < 520; i++) {
        const x = rnd() * S;
        const dark = rnd() > 0.45;
        cg.strokeStyle = dark ? 'rgba(64,40,20,.35)' : 'rgba(228,198,152,.22)';
        cg.lineWidth = 1 + rnd() * 2.8;
        cg.beginPath();
        cg.moveTo(x, 0);
        cg.bezierCurveTo(x + 9, 130, x - 9, 320, x + 4, S);
        cg.stroke();

        hg.strokeStyle = dark ? 'rgba(50,50,50,.65)' : 'rgba(200,200,200,.55)';
        hg.lineWidth = 1.2 + rnd() * 3;
        hg.beginPath();
        hg.moveTo(x, 0);
        hg.bezierCurveTo(x + 9, 130, x - 9, 320, x + 4, S);
        hg.stroke();
    }

    return {
        map: makeTexture(colorC, { srgb: true, repeat: [1, 2] }),
        normalMap: heightToNormalTexture(heightC, 2.4),
        roughnessMap: makeTexture(roughC, { srgb: false }),
    };
}

/* =========================================================
   创建 PBR 材质
   ========================================================= */
function makePBR({ map, normalMap, roughnessMap }, opts = {}) {
    const mat = new THREE.MeshPhysicalMaterial({
        map,
        normalMap,
        roughnessMap,
        normalScale: new THREE.Vector2(opts.normalScale ?? 0.85, opts.normalScale ?? 0.85),
        roughness: opts.roughness ?? 1.0,
        metalness: opts.metalness ?? 0.0,
        clearcoat: opts.clearcoat ?? 0.0,
        clearcoatRoughness: opts.clearcoatRoughness ?? 0.2,
        sheen: opts.sheen ?? 0.0,
        sheenRoughness: opts.sheenRoughness ?? 0.8,
        sheenColor: new THREE.Color(opts.sheenColor ?? '#ffffff'),
        envMapIntensity: opts.envMapIntensity ?? 0.9,
        side: opts.side ?? THREE.FrontSide,
        transparent: opts.transparent ?? false,
        alphaTest: opts.alphaTest ?? 0,
    });
    return mat;
}

/* =========================================================
   加载真实扫描 PBR 材质
   将 ambientCG 的 JPG 贴图放入 assets/materials/
   缺少贴图时保留上方程序化纹理作为兜底。
   ========================================================= */
const scannedTextureLoader = new THREE.TextureLoader();

function configureScannedTexture(texture, { srgb = false, repeat = [1, 1], anisotropy = 8 } = {}) {
    texture.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(repeat[0], repeat[1]);
    texture.generateMipmaps = true;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.anisotropy = anisotropy;
    texture.needsUpdate = true;
    return texture;
}

function attachScannedPBR(material, prefix, {
    repeat = [1, 1],
    anisotropy = 8,
    normalScale = 0.85,
} = {}) {
    const basePath = `./assets/materials/${prefix}`;
    const maps = [
        { suffix: '_Color.jpg', property: 'map', srgb: true },
        { suffix: '_NormalGL.jpg', property: 'normalMap', srgb: false },
        { suffix: '_Roughness.jpg', property: 'roughnessMap', srgb: false },
    ];

    maps.forEach(({ suffix, property, srgb }) => {
        scannedTextureLoader.load(
            basePath + suffix,
            (texture) => {
                configureScannedTexture(texture, { srgb, repeat, anisotropy });
                material[property] = texture;
                if (property === 'normalMap') {
                    material.normalScale.setScalar(normalScale);
                }
                material.needsUpdate = true;
            },
            undefined,
            () => {
                // Missing local maps are expected until the user installs the optional CC0 texture packs.
            },
        );
    });
}

/* =========================================================
   榻榻米
   ========================================================= */
function createTatami(maps, w = 2.6, d = 1.85) {
    const group = new THREE.Group();
    const mat = makePBR(maps, {
        roughness: 1.0,
        normalScale: 0.7,
        sheen: 0.25,
        sheenRoughness: 0.9,
        sheenColor: '#E9DCAC',
        envMapIntensity: 0.6,
    });

    const body = new THREE.Mesh(new RoundedBoxGeometry(w, 0.09, d, 4, 0.025), mat);
    body.position.y = 0.045;
    body.receiveShadow = true;
    body.castShadow = true;
    group.add(body);

    // 深绿锦边：用布料 sheen
    const borderMat = new THREE.MeshPhysicalMaterial({
        color: '#2E4938',
        roughness: 0.82,
        metalness: 0,
        sheen: 0.7,
        sheenRoughness: 0.55,
        sheenColor: '#6B9B7A',
        envMapIntensity: 0.5,
    });

    const bw = 0.095;
    const addStrip = (sx, sz, x, z) => {
        const strip = new THREE.Mesh(new RoundedBoxGeometry(sx, 0.102, sz, 2, 0.018), borderMat);
        strip.position.set(x, 0.051, z);
        strip.castShadow = true;
        strip.receiveShadow = true;
        group.add(strip);
    };
    addStrip(bw, d + 0.02, -w / 2 + bw / 2, 0);
    addStrip(bw, d + 0.02, w / 2 - bw / 2, 0);
    addStrip(w + 0.02, bw, 0, -d / 2 + bw / 2);
    addStrip(w + 0.02, bw, 0, d / 2 - bw / 2);

    // 中缝
    const seam = new THREE.Mesh(
        new THREE.BoxGeometry(0.016, 0.096, d - 0.16),
        new THREE.MeshStandardMaterial({ color: '#7C673A', roughness: 1 })
    );
    seam.position.set(0, 0.048, 0);
    group.add(seam);

    return group;
}

/* =========================================================
   绿色长毛圆毯
   ========================================================= */
function createGreenRug(maps, radius = 1.38) {
    const group = new THREE.Group();

    const rugMat = makePBR(maps, {
        roughness: 1.0,
        normalScale: 1.05,
        sheen: 1.0,
        sheenRoughness: 0.72,
        sheenColor: '#A9DA8E',
        envMapIntensity: 0.55,
        transparent: true,
        alphaTest: 0.16,
        side: THREE.DoubleSide,
    });

    // Real scanned woven-green carpet maps replace the procedural fallback when installed.
    attachScannedPBR(rugMat, 'Fabric033_2K-JPG', {
        repeat: [1, 1],
        anisotropy: 8,
        normalScale: 0.72,
    });

    // Thick textile backing. The visible top is raised slightly above the backing.
    const baseMat = new THREE.MeshPhysicalMaterial({
        color: '#3D6B3E',
        roughness: 1,
        sheen: 0.72,
        sheenColor: '#6FA566',
        envMapIntensity: 0.4,
    });
    const base = new THREE.Mesh(
        new THREE.CylinderGeometry(radius * 0.97, radius * 0.985, 0.046, 96),
        baseMat
    );
    base.position.y = 0.023;
    base.receiveShadow = true;
    base.castShadow = true;
    group.add(base);

    const disc = new THREE.Mesh(new THREE.CircleGeometry(radius, 112), rugMat);
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = 0.047;
    disc.receiveShadow = true;
    group.add(disc);

    // Narrow woven binding around the perimeter, visible between the pile and the backing.
    const bindingMat = new THREE.MeshPhysicalMaterial({
        color: '#315B35',
        roughness: 0.94,
        sheen: 0.55,
        sheenColor: '#79A96A',
    });
    const binding = new THREE.Mesh(
        new THREE.TorusGeometry(radius * 0.973, 0.017, 8, 128),
        bindingMat
    );
    binding.rotation.x = Math.PI / 2;
    binding.position.y = 0.043;
    binding.castShadow = true;
    group.add(binding);

    // Instanced tapered fibers create real silhouette and parallax instead of a flat painted circle.
    // Fewer strands on touch devices keep the scene responsive.
    const isCoarsePointer = typeof window !== 'undefined'
        && window.matchMedia?.('(pointer: coarse)').matches;
    const fiberCount = isCoarsePointer ? 7200 : 18000;
    const fiberGeometry = new THREE.ConeGeometry(0.5, 1, 4, 1);
    const fiberMaterial = new THREE.MeshPhysicalMaterial({
        color: '#FFFFFF',
        roughness: 1,
        metalness: 0,
        sheen: 0.95,
        sheenRoughness: 0.84,
        sheenColor: '#A6D18C',
        vertexColors: true,
    });

    const fibers = new THREE.InstancedMesh(fiberGeometry, fiberMaterial, fiberCount);
    fibers.instanceMatrix.setUsage(THREE.StaticDrawUsage);
    fibers.castShadow = false;
    fibers.receiveShadow = false;
    fibers.frustumCulled = true;

    const dummy = new THREE.Object3D();
    const up = new THREE.Vector3(0, 1, 0);
    const direction = new THREE.Vector3();
    const basePosition = new THREE.Vector3();
    const rnd = rng(707);
    const palette = [
        new THREE.Color('#3F713E'),
        new THREE.Color('#4D8246'),
        new THREE.Color('#5C9650'),
        new THREE.Color('#6AA45A'),
        new THREE.Color('#78AD65'),
        new THREE.Color('#8ABB72'),
    ];

    for (let i = 0; i < fiberCount; i++) {
        const angle = rnd() * Math.PI * 2;
        const radial = Math.sqrt(rnd()) * radius * 0.982;
        const x = Math.cos(angle) * radial;
        const z = Math.sin(angle) * radial;
        const height = 0.026 + rnd() * 0.038;
        const lean = 0.12 + rnd() * 0.42;

        direction.set(
            (rnd() - 0.5) * lean,
            1,
            (rnd() - 0.5) * lean
        ).normalize();

        basePosition.set(x, 0.048, z);
        dummy.position.copy(basePosition).addScaledVector(direction, height * 0.5);
        dummy.quaternion.setFromUnitVectors(up, direction);

        const width = 0.0042 + rnd() * 0.0032;
        dummy.scale.set(width, height, width);
        dummy.updateMatrix();
        fibers.setMatrixAt(i, dummy.matrix);

        const tint = palette[Math.floor(rnd() * palette.length)].clone();
        tint.multiplyScalar(0.88 + rnd() * 0.22);
        fibers.setColorAt(i, tint);
    }

    fibers.instanceMatrix.needsUpdate = true;
    if (fibers.instanceColor) fibers.instanceColor.needsUpdate = true;
    group.add(fibers);

    addSoftShadow(group, radius * 2.25, radius * 2.25, 0.32, 0.012);

    group.userData.fibers = fibers;
    group.userData.fiberCount = fiberCount;
    return group;
}

/* =========================================================
   吐司面包靠垫（照片同款：白芯 + 焦糖顶边）
   ========================================================= */
function createBreadCushion(maps) {
    const group = new THREE.Group();

    const breadMat = makePBR(maps, {
        roughness: 0.95,
        normalScale: 0.9,
        sheen: 0.85,
        sheenRoughness: 0.85,
        sheenColor: '#FFF4DC',
        envMapIntensity: 0.55,
    });

    const shape = new THREE.Shape();
    shape.moveTo(-0.58, -0.46);
    shape.quadraticCurveTo(-0.66, -0.46, -0.66, -0.34);
    shape.lineTo(-0.56, 0.34);
    shape.quadraticCurveTo(-0.72, 0.64, -0.42, 0.8);
    shape.quadraticCurveTo(-0.18, 0.92, 0, 0.82);
    shape.quadraticCurveTo(0.18, 0.92, 0.42, 0.8);
    shape.quadraticCurveTo(0.72, 0.64, 0.56, 0.34);
    shape.lineTo(0.66, -0.34);
    shape.quadraticCurveTo(0.66, -0.46, 0.58, -0.46);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
        depth: 0.3,
        bevelEnabled: true,
        bevelThickness: 0.12,
        bevelSize: 0.11,
        bevelSegments: 8,
        curveSegments: 24,
    });
    geo.center();

    const bread = new THREE.Mesh(geo, breadMat);
    bread.position.y = 0.55;
    bread.rotation.x = -0.16;
    bread.castShadow = true;
    bread.receiveShadow = true;
    group.add(bread);

    // 白色面包芯正面
    const coreShape = new THREE.Shape();
    coreShape.moveTo(-0.44, -0.3);
    coreShape.lineTo(0.44, -0.3);
    coreShape.quadraticCurveTo(0.42, 0.25, 0.3, 0.5);
    coreShape.quadraticCurveTo(0.14, 0.64, 0, 0.55);
    coreShape.quadraticCurveTo(-0.14, 0.64, -0.3, 0.5);
    coreShape.quadraticCurveTo(-0.42, 0.25, -0.44, -0.3);
    const coreGeo = new THREE.ExtrudeGeometry(coreShape, {
        depth: 0.045,
        bevelEnabled: true,
        bevelThickness: 0.025,
        bevelSize: 0.03,
        bevelSegments: 4,
    });
    coreGeo.center();

    const coreMat = new THREE.MeshPhysicalMaterial({
        color: '#FFF8EA',
        roughness: 0.96,
        sheen: 0.7,
        sheenColor: '#FFFFFF',
    });
    const core = new THREE.Mesh(coreGeo, coreMat);
    core.position.set(0, 0.55, 0.22);
    core.rotation.x = -0.16;
    group.add(core);

    // 小表情
    const eyeMat = new THREE.MeshBasicMaterial({ color: '#4A392E' });
    [-0.12, 0.12].forEach((x) => {
        const eye = new THREE.Mesh(new THREE.CircleGeometry(0.024, 12), eyeMat);
        eye.position.set(x, 0.59, 0.275);
        eye.rotation.x = -0.16;
        group.add(eye);
    });

    const blushMat = new THREE.MeshBasicMaterial({
        color: '#E7A28A',
        transparent: true,
        opacity: 0.42,
    });
    [-0.26, 0.26].forEach((x) => {
        const blush = new THREE.Mesh(new THREE.CircleGeometry(0.07, 16), blushMat);
        blush.position.set(x, 0.53, 0.27);
        blush.rotation.x = -0.16;
        group.add(blush);
    });

    addSoftShadow(group, 1.55, 0.65, 0.32, 0.012);

    return group;
}

/* =========================================================
   树形猫爬架
   ========================================================= */
function createPlushMaps(base, highlight, shadow, seed = 1) {
    const S = 1024;
    const rnd = rng(seed);
    const color = createCanvas(S, S);
    const height = createCanvas(S, S);
    const rough = createCanvas(S, S);
    const c = color.getContext('2d');
    const h = height.getContext('2d');
    const r = rough.getContext('2d');

    c.fillStyle = base;
    c.fillRect(0, 0, S, S);
    h.fillStyle = '#808080';
    h.fillRect(0, 0, S, S);
    r.fillStyle = '#F5F5F5';
    r.fillRect(0, 0, S, S);

    // Dense, low-contrast loop pile. Fine marks make the fabric read as
    // sherpa/boucle without the spiky silhouettes from individual cones.
    for (let i = 0; i < 22000; i++) {
        const x = rnd() * S;
        const y = rnd() * S;
        const length = 2.2 + rnd() * 7.8;
        const angle = rnd() * Math.PI * 2;
        const side = rnd() > 0.5 ? highlight : shadow;
        const alpha = 0.08 + rnd() * 0.14;
        c.strokeStyle = side;
        c.globalAlpha = alpha;
        c.lineWidth = 0.7 + rnd() * 1.25;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(x, y);
        c.quadraticCurveTo(
            x + Math.cos(angle) * length * 0.45,
            y + Math.sin(angle) * length * 0.45,
            x + Math.cos(angle) * length,
            y + Math.sin(angle) * length
        );
        c.stroke();

        const relief = rnd() > 0.5 ? 150 + rnd() * 48 : 78 + rnd() * 45;
        h.globalAlpha = 0.25;
        h.strokeStyle = `rgb(${relief | 0},${relief | 0},${relief | 0})`;
        h.lineWidth = 0.8 + rnd() * 1.2;
        h.beginPath();
        h.moveTo(x, y);
        h.lineTo(x + Math.cos(angle) * length, y + Math.sin(angle) * length);
        h.stroke();
    }
    c.globalAlpha = 1;
    h.globalAlpha = 1;

    return {
        map: makeTexture(color, { srgb: true, repeat: [2.2, 2.2] }),
        normalMap: heightToNormalTexture(height, 0.55),
        roughnessMap: makeTexture(rough, { srgb: false, repeat: [2.2, 2.2] }),
    };
}

function createCatTree() {
    const group = new THREE.Group();
    group.name = 'PlushTreeCatTower';

    const trunkMaps = createPlushMaps('#D6CABB', '#F2E9DC', '#AFA18E', 1301);
    const greenMaps = createPlushMaps('#3D6336', '#7C9B5D', '#263F29', 1302);

    const trunkMat = makePBR(trunkMaps, {
        roughness: 1,
        normalScale: 0.48,
        sheen: 0.94,
        sheenRoughness: 1,
        sheenColor: '#F4EBDD',
        envMapIntensity: 0.08,
    });
    const greenMat = makePBR(greenMaps, {
        roughness: 1,
        normalScale: 0.43,
        sheen: 0.98,
        sheenRoughness: 1,
        sheenColor: '#A9C18A',
        envMapIntensity: 0.06,
    });

    // Variable-radius, twisted fleece tubes. A low-frequency radius wave runs
    // along the tube to form broad natural fabric folds rather than sharp fur.
    function makeTaperedTube(points, radii, material, {
        tubularSegments = 88,
        radialSegments = 36,
        pleat = 0.045,
        twist = 0.85,
    } = {}) {
        const curve = new THREE.CatmullRomCurve3(
            points.map((p) => new THREE.Vector3(p[0], p[1], p[2])),
            false,
            'centripetal'
        );
        const frames = curve.computeFrenetFrames(tubularSegments, false);
        const positions = [];
        const normals = [];
        const uvs = [];
        const indices = [];

        const radiusAt = (t) => {
            const f = t * (radii.length - 1);
            const i = Math.min(radii.length - 2, Math.floor(f));
            return THREE.MathUtils.lerp(radii[i], radii[i + 1], f - i);
        };

        for (let i = 0; i <= tubularSegments; i++) {
            const t = i / tubularSegments;
            const center = curve.getPointAt(t);
            const baseRadius = radiusAt(t);
            const twistAngle = t * twist + Math.sin(t * Math.PI * 2.4) * 0.035;

            for (let j = 0; j <= radialSegments; j++) {
                const v = j / radialSegments;
                const angle = v * Math.PI * 2 + twistAngle;
                const pleatWave =
                    Math.sin(angle * 8 + t * 1.1) * 0.62 +
                    Math.sin(angle * 13 - t * 1.8) * 0.22 +
                    Math.sin(angle * 5 + t * 3.1) * 0.16;
                const radius = baseRadius * (1 + pleat * pleatWave);
                const normal = frames.normals[i].clone().multiplyScalar(Math.cos(angle))
                    .addScaledVector(frames.binormals[i], Math.sin(angle))
                    .normalize();
                const vertex = center.clone().addScaledVector(normal, radius);
                positions.push(vertex.x, vertex.y, vertex.z);
                normals.push(normal.x, normal.y, normal.z);
                uvs.push(t * 2.4, v * 2.4);
            }
        }

        for (let i = 0; i < tubularSegments; i++) {
            for (let j = 0; j < radialSegments; j++) {
                const a = i * (radialSegments + 1) + j;
                const b = a + radialSegments + 1;
                indices.push(a, b, a + 1, b, b + 1, a + 1);
            }
        }

        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
        geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
        geometry.setIndex(indices);
        geometry.computeBoundingSphere();

        const mesh = new THREE.Mesh(geometry, material);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        return mesh;
    }

    // Main tree-hole trunk: thick at the floor, tapering inward through the
    // middle, twisting over the arch, then broadening slightly near the crown.
    // Its front/back thickness is real geometry, not a flat extruded silhouette.
    const trunk = makeTaperedTube(
        [
            [-0.80, 0.08, 0.03],
            [-0.88, 0.34, 0.02],
            [-0.83, 0.76, 0.02],
            [-0.78, 1.12, 0.04],
            [-0.72, 1.49, 0.08],
            [-0.54, 1.86, 0.10],
            [-0.22, 2.18, 0.07],
            [0.12, 2.28, 0.02],
            [0.43, 2.12, -0.03],
            [0.66, 1.82, -0.07],
            [0.77, 1.43, -0.09],
            [0.81, 1.02, -0.08],
            [0.80, 0.58, -0.08],
            [0.70, 0.12, -0.06],
        ],
        [0.56, 0.55, 0.49, 0.44, 0.405, 0.39, 0.39, 0.40, 0.415, 0.43, 0.45, 0.49, 0.54, 0.57],
        trunkMat,
        { tubularSegments: 112, radialSegments: 48, pleat: 0.052, twist: 1.15 }
    );
    group.add(trunk);

    // Rounded lower roots blend the wide base into the floor. They are covered
    // with the same cream fleece; no wood, rope or sisal is exposed.
    const rootLeft = makeTaperedTube(
        [
            [-0.76, 0.48, -0.04],
            [-0.93, 0.32, -0.03],
            [-1.15, 0.16, -0.02],
            [-1.36, 0.09, -0.01],
        ],
        [0.30, 0.26, 0.17, 0.06],
        trunkMat,
        { tubularSegments: 36, radialSegments: 24, pleat: 0.035, twist: 0.25 }
    );
    const rootRight = makeTaperedTube(
        [
            [0.72, 0.44, -0.08],
            [0.89, 0.28, -0.09],
            [1.08, 0.15, -0.10],
            [1.27, 0.09, -0.10],
        ],
        [0.29, 0.24, 0.15, 0.055],
        trunkMat,
        { tubularSegments: 36, radialSegments: 24, pleat: 0.035, twist: -0.22 }
    );
    group.add(rootLeft, rootRight);

    // End caps are hidden inside the rounded root bulbs.
    for (const [x, y, z, scale] of [
        [-1.30, 0.12, -0.01, [0.38, 0.18, 0.42]],
        [1.22, 0.12, -0.10, [0.36, 0.18, 0.40]],
    ]) {
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), trunkMat);
        bulb.position.set(x, y, z);
        bulb.scale.set(...scale);
        bulb.castShadow = true;
        bulb.receiveShadow = true;
        group.add(bulb);
    }

    // The open arch is deliberately left empty. Its dark back sits well behind
    // the fleece ring, creating a deep tree-hole rather than a painted mark.
    const caveShape = new THREE.Shape();
    caveShape.moveTo(-0.39, 0.43);
    caveShape.lineTo(0.39, 0.43);
    caveShape.lineTo(0.39, 1.38);
    caveShape.bezierCurveTo(0.39, 1.80, 0.18, 2.02, 0, 2.02);
    caveShape.bezierCurveTo(-0.18, 2.02, -0.39, 1.80, -0.39, 1.38);
    caveShape.closePath();

    const caveBack = new THREE.Mesh(
        new THREE.ShapeGeometry(caveShape, 40),
        new THREE.MeshBasicMaterial({
            color: '#171612',
            side: THREE.DoubleSide,
        })
    );
    caveBack.position.set(0, 0, -0.36);
    group.add(caveBack);

    // Inner side walls give the cave visible tunnel depth while staying fully
    // wrapped in cream plush.
    const innerLeft = makeTaperedTube(
        [[-0.39, 0.48, -0.32], [-0.40, 0.90, -0.28], [-0.39, 1.36, -0.20], [-0.29, 1.78, -0.12]],
        [0.10, 0.095, 0.085, 0.065],
        trunkMat,
        { tubularSegments: 36, radialSegments: 20, pleat: 0.025, twist: 0.15 }
    );
    const innerRight = makeTaperedTube(
        [[0.39, 0.48, -0.32], [0.40, 0.90, -0.28], [0.39, 1.36, -0.20], [0.29, 1.78, -0.12]],
        [0.10, 0.095, 0.085, 0.065],
        trunkMat,
        { tubularSegments: 36, radialSegments: 20, pleat: 0.025, twist: -0.15 }
    );
    group.add(innerLeft, innerRight);

    // Deep longitudinal folds on the front face: low rounded ridges in the
    // fleece, blended in rather than decorative ropes or exposed branches.
    const foldCurves = [
        [[-0.73, 0.20, 0.39], [-0.76, 0.64, 0.43], [-0.70, 1.10, 0.45], [-0.57, 1.60, 0.42]],
        [[-0.52, 0.12, 0.49], [-0.50, 0.68, 0.47], [-0.42, 1.20, 0.43], [-0.30, 1.70, 0.39]],
        [[0.54, 0.16, 0.40], [0.58, 0.66, 0.44], [0.58, 1.16, 0.43], [0.46, 1.66, 0.39]],
        [[0.74, 0.20, 0.35], [0.76, 0.62, 0.40], [0.72, 1.10, 0.40], [0.61, 1.54, 0.37]],
    ];
    foldCurves.forEach((points, index) => {
        const fold = makeTaperedTube(
            points,
            [0.028, 0.032, 0.024, 0.012],
            trunkMat,
            { tubularSegments: 32, radialSegments: 10, pleat: 0.015, twist: index * 0.08 }
        );
        group.add(fold);
    });

    // Soft cushion geometry: beveled shape extrusions give the pads a stuffed,
    // fully wrapped volume instead of a hard board with a thin cushion on top.
    function makePillowShape(shape, { depth, bevel = 0.12, x, y, z, name }) {
        const geometry = new THREE.ExtrudeGeometry(shape, {
            depth,
            bevelEnabled: true,
            bevelSegments: 8,
            steps: 2,
            bevelSize: bevel,
            bevelThickness: bevel,
            curveSegments: 32,
        });
        geometry.rotateX(Math.PI / 2);
        geometry.computeVertexNormals();

        const mesh = new THREE.Mesh(geometry, greenMat);
        mesh.name = name;
        mesh.position.set(x, y + depth + bevel, z);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        group.add(mesh);
        return mesh;
    }

    // Top platform: one wide, softly pill-shaped bar extending to the LEFT.
    const topShape = new THREE.Shape();
    topShape.moveTo(-1.48, -0.32);
    topShape.bezierCurveTo(-1.68, -0.32, -1.76, -0.16, -1.76, 0);
    topShape.bezierCurveTo(-1.76, 0.17, -1.63, 0.34, -1.43, 0.34);
    topShape.lineTo(1.43, 0.34);
    topShape.bezierCurveTo(1.66, 0.34, 1.78, 0.18, 1.78, 0);
    topShape.bezierCurveTo(1.78, -0.18, 1.63, -0.34, 1.43, -0.34);
    topShape.closePath();
    const top = makePillowShape(topShape, {
        name: 'long-upper-green-pillow',
        depth: 0.34,
        bevel: 0.13,
        x: -0.48,
        y: 2.28,
        z: 0.08,
    });

    // Middle-left pad is a true droplet: broad rounded outside end, tapered
    // point where the green cushion joins the trunk.
    const dropShape = new THREE.Shape();
    dropShape.moveTo(0.76, 0.00);
    dropShape.bezierCurveTo(0.46, 0.22, 0.14, 0.55, -0.30, 0.48);
    dropShape.bezierCurveTo(-0.78, 0.42, -0.88, -0.28, -0.43, -0.49);
    dropShape.bezierCurveTo(-0.03, -0.64, 0.43, -0.25, 0.76, 0.00);
    dropShape.closePath();
    const middle = makePillowShape(dropShape, {
        name: 'middle-left-droplet-green-pillow',
        depth: 0.32,
        bevel: 0.12,
        x: -1.16,
        y: 1.17,
        z: 0.28,
    });

    // Lower-right pad: compact, broad, round-ended and thick like a small
    // cushioned landing platform.
    const lowerShape = new THREE.Shape();
    lowerShape.moveTo(-0.58, -0.43);
    lowerShape.bezierCurveTo(-0.88, -0.28, -0.86, 0.25, -0.54, 0.43);
    lowerShape.bezierCurveTo(-0.24, 0.58, 0.43, 0.53, 0.66, 0.28);
    lowerShape.bezierCurveTo(0.88, 0.03, 0.82, -0.31, 0.52, -0.45);
    lowerShape.bezierCurveTo(0.22, -0.58, -0.28, -0.57, -0.58, -0.43);
    lowerShape.closePath();
    const lower = makePillowShape(lowerShape, {
        name: 'lower-right-green-pillow',
        depth: 0.34,
        bevel: 0.14,
        x: 1.02,
        y: 0.61,
        z: 0.34,
    });

    // Cream fleece stems grow from the tree trunk into each padded platform.
    const topStem = makeTaperedTube(
        [[-0.18, 2.02, 0.02], [-0.35, 2.20, 0.08], [-0.56, 2.32, 0.13]],
        [0.29, 0.27, 0.22],
        trunkMat,
        { tubularSegments: 30, radialSegments: 22, pleat: 0.045, twist: 0.3 }
    );
    const middleStem = makeTaperedTube(
        [[-0.60, 1.05, 0.08], [-0.83, 1.15, 0.16], [-1.02, 1.22, 0.22]],
        [0.24, 0.20, 0.14],
        trunkMat,
        { tubularSegments: 30, radialSegments: 22, pleat: 0.04, twist: -0.2 }
    );
    const lowerStem = makeTaperedTube(
        [[0.58, 0.78, 0.03], [0.78, 0.72, 0.16], [1.00, 0.72, 0.23]],
        [0.23, 0.19, 0.14],
        trunkMat,
        { tubularSegments: 30, radialSegments: 22, pleat: 0.04, twist: 0.2 }
    );
    group.add(topStem, middleStem, lowerStem);

    // Tight soft contact shadow under the roots, no hard base plate.
    addSoftShadow(group, 3.9, 2.6, 0.24, 0.014);

    group.userData = {
        trunk,
        caveBack,
        topPlatform: top,
        middlePlatform: middle,
        lowerPlatform: lower,
    };
    return group;
}

/* =========================================================
   障子墙 + 卷轴

   =========================================================

   ========================================================= */
function createBackWall(wallMaps) {
    const group = new THREE.Group();

    const wallMat = makePBR(wallMaps, {
        roughness: 1.0,
        normalScale: 0.45,
        sheen: 0.2,
        sheenColor: '#FFF6E0',
        envMapIntensity: 0.35,
    });

    const woodMat = new THREE.MeshPhysicalMaterial({
        color: '#7E5534',
        roughness: 0.72,
        clearcoat: 0.25,
        clearcoatRoughness: 0.35,
        envMapIntensity: 0.7,
    });

    // 主墙
    const wall = new THREE.Mesh(new THREE.BoxGeometry(ROOM_W + 0.4, WALL_H, 0.16), wallMat);
    wall.position.y = WALL_H / 2;
    wall.receiveShadow = true;
    group.add(wall);

    // 地脚线
    const baseboard = new THREE.Mesh(new THREE.BoxGeometry(ROOM_W + 0.4, 0.15, 0.2), woodMat);
    baseboard.position.set(0, 0.075, 0.09);
    baseboard.castShadow = true;
    group.add(baseboard);

    // 横梁
    const topBeam = new THREE.Mesh(new THREE.BoxGeometry(ROOM_W + 0.5, 0.2, 0.28), woodMat);
    topBeam.position.set(0, WALL_H - 0.1, 0.08);
    topBeam.castShadow = true;
    group.add(topBeam);

    const midBeam = new THREE.Mesh(new THREE.BoxGeometry(ROOM_W + 0.4, 0.09, 0.18), woodMat);
    midBeam.position.set(0, 2.1, 0.08);
    group.add(midBeam);

    // 障子窗
    const winW = 2.9;
    const winH = 1.95;
    const winX = 1.3;
    const winY = 1.42;

    // 窗纸自发光
    const shojiC = createCanvas(512, 512);
    const sg = shojiC.getContext('2d');
    const grad = sg.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, '#FFF6DA');
    grad.addColorStop(0.5, '#FFE6B2');
    grad.addColorStop(1, '#F6D18D');
    sg.fillStyle = grad;
    sg.fillRect(0, 0, 512, 512);

    const rnd = rng(606);
    for (let i = 0; i < 5000; i++) {
        sg.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,.08)' : 'rgba(170,120,60,.05)';
        sg.fillRect(rnd() * 512, rnd() * 512, 2, 2);
    }

    const shojiTex = makeTexture(shojiC, { srgb: true });
    const shojiMat = new THREE.MeshStandardMaterial({
        map: shojiTex,
        emissive: new THREE.Color('#FFCB7E'),
        emissiveMap: shojiTex,
        emissiveIntensity: 1.0,
        roughness: 0.9,
    });

    const paper = new THREE.Mesh(new THREE.PlaneGeometry(winW, winH), shojiMat);
    paper.position.set(winX, winY, 0.095);
    group.add(paper);

    // 窗格
    const bar = (w, h, x, y) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.14), woodMat);
        m.position.set(x, y, 0.12);
        m.castShadow = true;
        group.add(m);
    };
    bar(winW + 0.16, 0.095, winX, winY + winH / 2 + 0.048);
    bar(winW + 0.16, 0.095, winX, winY - winH / 2 - 0.048);
    bar(0.095, winH + 0.16, winX - winW / 2 - 0.048, winY);
    bar(0.095, winH + 0.16, winX + winW / 2 + 0.048, winY);
    bar(0.05, winH, winX, winY);

    const cols = 4;
    const rows = 5;
    for (let i = 1; i < cols; i++) {
        const x = winX - winW / 2 + (winW / cols) * i;
        if (Math.abs(x - winX) < 0.06) continue;
        bar(0.032, winH, x, winY);
    }
    for (let j = 1; j < rows; j++) {
        const y = winY - winH / 2 + (winH / rows) * j;
        bar(winW, 0.032, winX, y);
    }

    // 左侧挂轴
    const scroll = new THREE.Group();
    const scrollPaper = new THREE.Mesh(
        new THREE.PlaneGeometry(0.52, 1.25),
        new THREE.MeshPhysicalMaterial({
            color: '#F4E6C6',
            roughness: 0.92,
            sheen: 0.25,
            sheenColor: '#FFF9EA',
        })
    );
    scrollPaper.position.y = 0.08;
    scroll.add(scrollPaper);

    const rodMat = new THREE.MeshPhysicalMaterial({
        color: '#694428',
        roughness: 0.55,
        clearcoat: 0.35,
    });
    const rodTop = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.68, 10), rodMat);
    rodTop.rotation.z = Math.PI / 2;
    rodTop.position.y = 0.72;
    scroll.add(rodTop);

    const rodBottom = rodTop.clone();
    rodBottom.position.y = -0.54;
    scroll.add(rodBottom);

    const inkMat = new THREE.MeshBasicMaterial({
        color: '#4C5947',
        transparent: true,
        opacity: 0.55,
    });
    for (let i = 0; i < 3; i++) {
        const leaf = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.28), inkMat);
        leaf.position.set(-0.11 + i * 0.1, 0.2 - i * 0.15, 0.01);
        leaf.rotation.z = 0.5 - i * 0.4;
        scroll.add(leaf);
    }

    scroll.position.set(-2.25, 1.72, 0.11);
    group.add(scroll);

    return group;
}

/* =========================================================
   茶桌 + 暖灯
   ========================================================= */
function createTeaCorner(floorWoodMaps) {
    const group = new THREE.Group();

    const topMat = makePBR(floorWoodMaps, {
        roughness: 0.8,
        normalScale: 0.5,
        clearcoat: 0.35,
        clearcoatRoughness: 0.28,
        envMapIntensity: 0.85,
    });
    const darkWood = new THREE.MeshPhysicalMaterial({
        color: '#6E4A2C',
        roughness: 0.7,
        clearcoat: 0.25,
        envMapIntensity: 0.7,
    });

    const top = new THREE.Mesh(new RoundedBoxGeometry(1.45, 0.085, 0.95, 4, 0.04), topMat);
    top.position.y = 0.34;
    top.castShadow = true;
    top.receiveShadow = true;
    group.add(top);

    [
        [-0.58, -0.34],
        [0.58, -0.34],
        [-0.58, 0.34],
        [0.58, 0.34],
    ].forEach(([x, z]) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.3, 0.075), darkWood);
        leg.position.set(x, 0.15, z);
        leg.castShadow = true;
        group.add(leg);
    });

    // 茶壶（陶瓷物理材质）
    const potMat = new THREE.MeshPhysicalMaterial({
        color: '#566C5A',
        roughness: 0.34,
        metalness: 0.04,
        clearcoat: 0.75,
        clearcoatRoughness: 0.16,
        envMapIntensity: 1.0,
    });
    const pot = new THREE.Mesh(new THREE.SphereGeometry(0.12, 20, 16), potMat);
    pot.scale.y = 0.84;
    pot.position.set(-0.24, 0.47, 0.02);
    pot.castShadow = true;
    group.add(pot);

    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.015, 0.15, 8), potMat);
    spout.rotation.z = -0.9;
    spout.position.set(-0.35, 0.49, 0.02);
    group.add(spout);

    // 茶杯
    const cupMat = new THREE.MeshPhysicalMaterial({
        color: '#F2E5C8',
        roughness: 0.42,
        clearcoat: 0.6,
        clearcoatRoughness: 0.2,
    });
    [
        [0.14, 0.1],
        [0.27, -0.12],
    ].forEach(([x, z]) => {
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.04, 0.07, 16), cupMat);
        cup.position.set(x, 0.42, z);
        cup.castShadow = true;
        group.add(cup);
    });

    // 行灯小纸灯
    const lamp = new THREE.Group();
    const lampBase = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.035, 0.25), darkWood);
    lampBase.position.y = 0.018;
    lamp.add(lampBase);

    const lampPaper = new THREE.Mesh(
        new THREE.BoxGeometry(0.2, 0.3, 0.2),
        new THREE.MeshStandardMaterial({
            color: '#FFF3D2',
            emissive: new THREE.Color('#FFB95C'),
            emissiveIntensity: 0.28,
            roughness: 0.9,
            transparent: true,
            opacity: 0.94,
        })
    );
    lampPaper.position.y = 0.2;
    lamp.add(lampPaper);

    const lampGlow = new THREE.PointLight('#FFC574', 0.28, 2.1, 2);
    lampGlow.position.set(0, 0.36, 0);
    lamp.add(lampGlow);

    lamp.position.set(0.42, 0.385, 0.0);
    group.add(lamp);

    return group;
}

/* =========================================================
   主构建：京都室内精致立体箱庭
   ========================================================= */
export function createKyotoRoom() {
    const room = new THREE.Group();
    room.name = 'KyotoRoom';

    /* 1. 程序化 PBR 纹理集 */
    const floorMaps = createWoodFloorMaps();
    const tatamiMaps = createTatamiMaps();
    const rugMaps = createGreenRugMaps();
    const breadMaps = createBreadMaps();

    /* 2. Photo-matched timber flooring across the full scene */
    const floorMat = new THREE.MeshStandardMaterial({
        map: floorMaps.map,
        roughness: 0.94,
        metalness: 0,
        envMapIntensity: 0.18,
    });

    // This albedo is cropped from the user's reference photo: neutral warm-grey
    // wood, long horizontal grain and the original plank seams.
    new THREE.TextureLoader().load(
        './assets/materials/wood-floor-reference.svg',
        (texture) => {
            texture.colorSpace = THREE.SRGBColorSpace;
            texture.wrapS = THREE.MirroredRepeatWrapping;
            texture.wrapT = THREE.MirroredRepeatWrapping;
            texture.repeat.set(6.2, 6.0);
            texture.anisotropy = 8;
            texture.generateMipmaps = true;
            texture.minFilter = THREE.LinearMipmapLinearFilter;
            floorMat.map = texture;
            floorMat.needsUpdate = true;
        },
        undefined,
        (error) => console.warn('Reference wood texture failed to load; using procedural fallback.', error)
    );

    // A narrow solid timber edge gives the floor natural thickness, without
    // any book cover, paper stack, page seam or gold trim.
    const floorBase = new THREE.Mesh(
        new RoundedBoxGeometry(ROOM_W + 0.08, 0.055, ROOM_D + 0.08, 4, 0.035),
        new THREE.MeshStandardMaterial({
            color: '#806B59',
            roughness: 0.97,
            metalness: 0,
        })
    );
    floorBase.position.y = -0.03;
    floorBase.receiveShadow = true;
    floorBase.castShadow = false;
    room.add(floorBase);

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, ROOM_D), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.001;
    floor.receiveShadow = true;
    room.add(floor);

    /* 5. 榻榻米：左后 */
    const tatami = createTatami(tatamiMaps, 2.45, 1.75);
    tatami.position.set(-1.95, 0.005, -1.0);
    room.add(tatami);

    /* 6. 绿色长毛圆毯：中右前 */
    const rug = createGreenRug(rugMaps, 1.72);
    rug.position.set(0.72, 0.002, 0.36);
    room.add(rug);

    /* 7. 面包靠垫：右后靠墙 */
    const bread = createBreadCushion(breadMaps);
    bread.position.set(2.42, 0.015, -1.52);
    bread.rotation.y = -0.34;
    bread.scale.setScalar(1.16);
    room.add(bread);

    /* 8. 绒布猫爬架：左前，拱形猫洞 + 绿色绒面平台 */
    const catTree = createCatTree();
    catTree.position.set(-3.0, 0.01, -2.38);
    catTree.rotation.y = -0.035;
    catTree.scale.setScalar(0.92);
    room.add(catTree);

    /* 9. 茶桌 + 暖灯：榻榻米上 */
    const tea = createTeaCorner(floorMaps);
    tea.position.set(-1.98, 0.095, -0.98);
    tea.scale.setScalar(0.88);
    room.add(tea);

    room.userData = {
        floor,
        floorBase,
        tatami,
        rug,
        bread,
        catTree,
        tea,
    };

    return room;
}

/* =========================================================
   每帧微动
   ========================================================= */
export function updateKyotoRoom(room, elapsed) {
    const ud = room?.userData;
    if (!ud) return;

    if (ud.catTree?.userData?.hangingBall) {
        const ball = ud.catTree.userData.hangingBall;
        ball.position.x = 0.5 + Math.sin(elapsed * 1.6) * 0.045;
        ball.position.z = 0.2 + Math.cos(elapsed * 1.25) * 0.028;
    }


}