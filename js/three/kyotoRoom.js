import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createFigurine } from './figurine.js';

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
    mesh.userData.softShadow = true;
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
   PBR 纹理：嫩草绿短绒圆毯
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

    // 底色 + 成片的深浅斑
    cg.save();
    cg.beginPath();
    cg.arc(cx, cy, S * 0.462, 0, Math.PI * 2);
    cg.clip();
    cg.fillStyle = '#8DB06E';
    cg.fillRect(0, 0, S, S);
    for (let i = 0; i < 240; i++) {
        const x = rnd() * S;
        const y = rnd() * S;
        const r = 30 + rnd() * 80;
        const tone = rnd() > 0.5 ? '184,214,146' : '104,140,78';
        const blot = cg.createRadialGradient(x, y, 0, x, y, r);
        blot.addColorStop(0, `rgba(${tone},.36)`);
        blot.addColorStop(1, `rgba(${tone},0)`);
        cg.fillStyle = blot;
        cg.fillRect(x - r, y - r, r * 2, r * 2);
    }
    cg.restore();

    // 一根根弯绒毛；最外圈伸出底色之外，形成毛边
    const tones = ['#688F4E', '#7FA463', '#95B877', '#ABCB8B', '#C2DBA2'];
    hg.fillStyle = '#707070';
    hg.fillRect(0, 0, S, S);
    cg.lineCap = 'round';
    hg.lineCap = 'round';
    for (let i = 0; i < 24000; i++) {
        const a = rnd() * Math.PI * 2;
        const r = Math.sqrt(rnd()) * S * 0.474;
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r;
        const dir = rnd() * Math.PI * 2;
        const len = 7 + rnd() * 15;
        const bend = (rnd() - 0.5) * 0.9;
        const mx = x + Math.cos(dir + bend) * len * 0.55;
        const my = y + Math.sin(dir + bend) * len * 0.55;
        const ex = x + Math.cos(dir) * len;
        const ey = y + Math.sin(dir) * len;
        const width = 1.2 + rnd() * 2;

        cg.strokeStyle = tones[Math.floor(rnd() * tones.length)];
        cg.globalAlpha = 0.4 + rnd() * 0.45;
        cg.lineWidth = width;
        cg.beginPath();
        cg.moveTo(x, y);
        cg.quadraticCurveTo(mx, my, ex, ey);
        cg.stroke();

        const v = Math.floor(90 + rnd() * 150);
        hg.strokeStyle = `rgba(${v},${v},${v},.6)`;
        hg.lineWidth = width;
        hg.beginPath();
        hg.moveTo(x, y);
        hg.quadraticCurveTo(mx, my, ex, ey);
        hg.stroke();
    }
    cg.globalAlpha = 1;

    // 粗糙度：毛绒几乎全粗糙
    rg.fillStyle = '#ECECEC';
    rg.fillRect(0, 0, S, S);

    return {
        map: makeTexture(colorC, { srgb: true }),
        normalMap: heightToNormalTexture(heightC, 1.8),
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
   嫩草绿短绒圆毯
   ========================================================= */
// 一撮毛：6 根带弯度的细绒，根部偏暗、毛尖偏亮
function createTuftGeometry() {
    const rnd = rng(909);
    const positions = [];
    const normals = [];
    const colors = [];
    const indices = [];

    for (let s = 0; s < 6; s++) {
        const azimuth = (s / 6) * Math.PI * 2 + rnd() * 0.8;
        const tilt = s === 0 ? 0.15 : 0.35 + rnd() * 0.6;
        const dx = Math.cos(azimuth);
        const dz = Math.sin(azimuth);
        const root = [dx * 0.1, 0, dz * 0.1];
        const mid = [
            root[0] + dx * Math.sin(tilt) * 0.55,
            Math.cos(tilt) * 0.55,
            root[2] + dz * Math.sin(tilt) * 0.55,
        ];
        const tip = [
            mid[0] + dx * Math.sin(tilt + 0.55) * 0.45,
            mid[1] + Math.cos(tilt + 0.55) * 0.45,
            mid[2] + dz * Math.sin(tilt + 0.55) * 0.45,
        ];
        // 法线统一朝上偏外，避免细丝受光发黑发花
        const n = new THREE.Vector3(dx * 0.45, 1, dz * 0.45).normalize();
        const base = positions.length / 3;

        [[root, -0.07, 0.68], [root, 0.07, 0.68], [mid, -0.048, 0.94], [mid, 0.048, 0.94], [tip, 0, 1.18]]
            .forEach(([p, side, shade]) => {
                positions.push(p[0] - dz * side, p[1], p[2] + dx * side);
                normals.push(n.x, n.y, n.z);
                colors.push(shade, shade, shade);
            });
        // 每个三角形正反各一份：背面也可见，又不会像 DoubleSide 那样翻转法线变黑
        [[0, 1, 3], [0, 3, 2], [2, 3, 4]].forEach(([a, b, c]) => {
            indices.push(base + a, base + b, base + c, base + a, base + c, base + b);
        });
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    return geometry;
}

function createGreenRug(maps, radius = 1.38) {
    const group = new THREE.Group();

    const rugMat = makePBR(maps, {
        roughness: 1.0,
        normalScale: 0.9,
        sheen: 0.7,
        sheenRoughness: 0.72,
        sheenColor: '#CDE8AC',
        envMapIntensity: 0.55,
        transparent: true,
        alphaTest: 0.16,
    });

    const disc = new THREE.Mesh(new THREE.CircleGeometry(radius, 112), rugMat);
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = 0.022;
    disc.receiveShadow = true;
    group.add(disc);

    // 实例化的毛撮撑起蓬松轮廓；触屏设备少放一些、每撮放大一点
    const isCoarsePointer = typeof window !== 'undefined'
        && window.matchMedia?.('(pointer: coarse)').matches;
    const pileCount = isCoarsePointer ? 5000 : 11000;
    const fringeCount = isCoarsePointer ? 500 : 900;
    const fiberCount = pileCount + fringeCount;
    const sizeBoost = isCoarsePointer ? 1.25 : 1;

    const fiberMaterial = new THREE.MeshPhysicalMaterial({
        color: '#FFFFFF',
        roughness: 1,
        metalness: 0,
        sheen: 0.6,
        sheenRoughness: 0.84,
        sheenColor: '#CDE8AC',
        envMapIntensity: 0.55,
        vertexColors: true,
    });
    const fibers = new THREE.InstancedMesh(createTuftGeometry(), fiberMaterial, fiberCount);
    fibers.instanceMatrix.setUsage(THREE.StaticDrawUsage);
    fibers.receiveShadow = true;

    const dummy = new THREE.Object3D();
    const up = new THREE.Vector3(0, 1, 0);
    const direction = new THREE.Vector3();
    const spin = new THREE.Quaternion();
    const rnd = rng(707);
    const deep = new THREE.Color('#6F9852');
    const pale = new THREE.Color('#B4D391');
    const tint = new THREE.Color();
    // 边缘轻微起伏，不像圆规画出来的
    const edge = (a) => radius * 0.945 * (1 + 0.012 * Math.sin(a * 5 + 0.7) + 0.008 * Math.sin(a * 13 + 2.1));

    // lean 是整撮朝 angle 方向倒下的角度
    const place = (i, x, z, y, lean, angle, size) => {
        direction.set(Math.cos(angle) * Math.sin(lean), Math.cos(lean), Math.sin(angle) * Math.sin(lean));
        dummy.position.set(x, y, z);
        dummy.quaternion.setFromUnitVectors(up, direction)
            .multiply(spin.setFromAxisAngle(up, rnd() * Math.PI * 2));
        dummy.scale.setScalar(size * sizeBoost);
        dummy.updateMatrix();
        fibers.setMatrixAt(i, dummy.matrix);

        // 成片深浅 + 单撮抖动 = 照片里的斑驳绒面
        const patch = 0.5 + 0.25 * Math.sin(x * 4.1 + Math.sin(z * 2.7) * 1.8)
            + 0.25 * Math.sin(z * 5.3 - x * 2.2 + 1.7);
        tint.copy(deep).lerp(pale, THREE.MathUtils.clamp(patch + (rnd() - 0.5) * 0.5, 0, 1));
        fibers.setColorAt(i, tint);
    };

    // 黄金角铺开，保证均匀不露底
    const spacing = radius / Math.sqrt(pileCount);
    for (let i = 0; i < pileCount; i++) {
        const angle = i * 2.39996;
        const r = Math.sqrt((i + 0.5) / pileCount) * (edge(angle) - 0.03);
        const x = Math.cos(angle) * r + (rnd() - 0.5) * spacing * 1.6;
        const z = Math.sin(angle) * r + (rnd() - 0.5) * spacing * 1.6;
        place(i, x, z, 0.022, rnd() * 0.28, rnd() * Math.PI * 2, 0.05 + rnd() * 0.022);
    }

    // 外圈毛撮向外倒，毛边散到地板上
    for (let i = 0; i < fringeCount; i++) {
        const angle = ((i + rnd() * 0.8) / fringeCount) * Math.PI * 2;
        const r = edge(angle) - 0.012 - rnd() * 0.04;
        place(pileCount + i, Math.cos(angle) * r, Math.sin(angle) * r, 0.016,
            0.8 + rnd() * 0.5, angle, 0.048 + rnd() * 0.022);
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
function createBreadCushion() {
    const group = new THREE.Group();
    group.name = 'ToastFloorChair';

    const velvet = (base, highlight, shadow, seed) => new THREE.MeshPhysicalMaterial({
        ...createPlushMaps(base, highlight, shadow, seed),
        normalScale: new THREE.Vector2(0.25, 0.25),
        roughness: 1,
        sheen: 0.4,
        sheenRoughness: 0.85,
        sheenColor: new THREE.Color(highlight),
    });
    const tan = velvet('#C08A57', '#D6A573', '#A87444', 31);
    const crust = velvet('#A9683B', '#C38456', '#8F532C', 32);
    const cream = velvet('#F3E6CC', '#FBF2DF', '#E5D2B0', 33);

    // 挤出并加大倒角，得到鼓鼓的软垫轮廓
    const puff = (shape, depth, bevel, material) => {
        const geometry = new THREE.ExtrudeGeometry(shape, {
            depth, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel,
            bevelSegments: 10, curveSegments: 32,
        });
        const mesh = new THREE.Mesh(geometry, material);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        group.add(mesh);
        return mesh;
    };

    // 坐垫（俯视圆角形）
    const plan = (w, d, r) => {
        const s = new THREE.Shape(), x = w / 2, y = d / 2;
        s.moveTo(-x + r, -y);
        s.lineTo(x - r, -y);
        s.quadraticCurveTo(x, -y, x, -y + r);
        s.lineTo(x, y - r);
        s.quadraticCurveTo(x, y, x - r, y);
        s.lineTo(-x + r, y);
        s.quadraticCurveTo(-x, y, -x, y - r);
        s.lineTo(-x, -y + r);
        s.quadraticCurveTo(-x, -y, -x + r, -y);
        return s;
    };
    const seat = puff(plan(1.6, 1.25, 0.36), 0.08, 0.14, tan);
    seat.rotation.x = -Math.PI / 2;
    seat.position.set(0, 0.14, 0.12);
    const seatTop = puff(plan(1.38, 1.02, 0.32), 0.01, 0.06, cream);
    seatTop.rotation.x = -Math.PI / 2;
    seatTop.position.set(0, 0.36, 0.14);

    // 靠背下段
    const lower = new THREE.Shape();
    lower.moveTo(-0.69, 0.08);
    lower.lineTo(0.69, 0.08);
    lower.lineTo(0.66, 0.82);
    lower.lineTo(-0.66, 0.82);
    const lowerBack = puff(lower, 0.12, 0.11, tan);

    // 靠背上段：三个圆鼓的吐司顶
    const toast = new THREE.Shape();
    toast.moveTo(-0.64, 0.72);
    toast.lineTo(0.64, 0.72);
    toast.bezierCurveTo(0.86, 0.84, 0.9, 1.3, 0.46, 1.28);
    toast.bezierCurveTo(0.36, 1.53, -0.36, 1.53, -0.46, 1.28);
    toast.bezierCurveTo(-0.9, 1.3, -0.86, 0.84, -0.64, 0.72);
    const top = puff(toast, 0.12, 0.11, crust);

    // 奶白色吐司芯
    const face = new THREE.Shape();
    face.moveTo(-0.58, 0.32);
    face.lineTo(0.58, 0.32);
    face.lineTo(0.57, 0.8);
    face.bezierCurveTo(0.76, 0.9, 0.76, 1.23, 0.4, 1.2);
    face.bezierCurveTo(0.32, 1.42, -0.32, 1.42, -0.4, 1.2);
    face.bezierCurveTo(-0.76, 1.23, -0.76, 0.9, -0.57, 0.8);
    const core = puff(face, 0.03, 0.08, cream);

    // 背面同样是奶白吐司芯，四周露出面包边
    const rear = new THREE.Shape();
    rear.moveTo(-0.55, 0.12);
    rear.lineTo(0.55, 0.12);
    rear.lineTo(0.57, 0.8);
    rear.bezierCurveTo(0.76, 0.9, 0.76, 1.23, 0.4, 1.2);
    rear.bezierCurveTo(0.32, 1.42, -0.32, 1.42, -0.4, 1.2);
    rear.bezierCurveTo(-0.76, 1.23, -0.76, 0.9, -0.57, 0.8);
    const rearCore = puff(rear, 0.03, 0.08, cream);

    // 靠背整体绕坐垫后缘略微后仰
    const back = new THREE.Group();
    group.add(back);
    for (const mesh of [lowerBack, top]) mesh.position.z = -0.06;
    core.position.z = 0.1;
    top.position.z = -0.066;
    rearCore.position.z = -0.14;
    back.add(lowerBack, top, core, rearCore);
    back.position.z = -0.4;
    back.rotation.x = -0.16;

    addSoftShadow(group, 1.9, 1.5, 0.3, 0.012);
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
    group.name = 'PlushCatTower';

    // 短绒布：颜色取自参考图，用低对比纹理和柔光泽表现绒感
    const plush = (base, highlight, shadow, sheen, seed) => {
        const maps = createPlushMaps(base, highlight, shadow, seed);
        return new THREE.MeshPhysicalMaterial({
            ...maps,
            normalScale: new THREE.Vector2(0.45, 0.45),
            roughness: 1,
            sheen: 0.45,
            sheenRoughness: 0.9,
            sheenColor: new THREE.Color(sheen),
        });
    };
    const creamMat = plush('#D8C2A2', '#EAD9BE', '#BFA684', '#F3E3C8', 2201);
    const greenMat = plush('#8FA56C', '#A8BC84', '#748A55', '#BCCD99', 2202);

    function addMesh(geometry, material, name, position) {
        const mesh = new THREE.Mesh(geometry, material);
        mesh.name = name;
        mesh.position.set(position[0], position[1], position[2]);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        group.add(mesh);
        return mesh;
    }

    // ── 几何：按参考图建模。单位先按“米”描述，再乘 S 放进场景 ──
    const S = 3.0, R = 0.165, DOOR_W = 0.075;
    const DOORS = [[0, 0.63, 0.83], [90, 0.39, 0.59]]; // [角度, 门底, 门顶]
    const at = (deg, y, r) => {
        const t = THREE.MathUtils.degToRad(deg);
        return new THREE.Vector3(Math.sin(t) * r, y, Math.cos(t) * r).multiplyScalar(S);
    };
    const inDoor = (deg, y) => DOORS.some(([d, lo, hi]) => {
        const x = THREE.MathUtils.degToRad(((deg - d + 540) % 360) - 180) * R;
        const s = hi - DOOR_W;
        return Math.abs(x) < DOOR_W && y > lo && (y < s || Math.hypot(x, y - s) < DOOR_W);
    });

    // 圆柱树干，门洞处直接挖空
    const trunkGeometry = new THREE.CylinderGeometry(R * S, R * S, 0.85 * S, 180, 100, true);
    trunkGeometry.translate(0, 0.475 * S, 0);
    const p = trunkGeometry.attributes.position, idx = trunkGeometry.index.array, kept = [];
    for (let i = 0; i < idx.length; i += 3) {
        let x = 0, y = 0, z = 0;
        for (let k = 0; k < 3; k++) {
            x += p.getX(idx[i + k]) / 3; y += p.getY(idx[i + k]) / 3; z += p.getZ(idx[i + k]) / 3;
        }
        if (!inDoor(THREE.MathUtils.radToDeg(Math.atan2(x, z)), y / S)) kept.push(idx[i], idx[i + 1], idx[i + 2]);
    }
    trunkGeometry.setIndex(kept);
    const tower = addMesh(trunkGeometry, creamMat, 'cat-tree-trunk', [0, 0, 0]);

    const hollow = new THREE.Mesh(
        new THREE.CylinderGeometry((R - 0.03) * S, (R - 0.03) * S, 0.84 * S, 64, 1, true),
        new THREE.MeshBasicMaterial({ color: '#3A2B1F', side: THREE.DoubleSide })
    );
    hollow.position.y = 0.475 * S;
    group.add(hollow);

    function addTube(points, radius, name, material = creamMat, closed = false) {
        const curve = new THREE.CatmullRomCurve3(points, closed, 'centripetal');
        const mesh = addMesh(
            new THREE.TubeGeometry(curve, 96, radius * S, 14, closed), material, name, [0, 0, 0]
        );
        if (!closed) {
            for (const end of [points[0], points[points.length - 1]]) {
                addMesh(new THREE.SphereGeometry(radius * S, 14, 10), material, name + '-cap', end.toArray());
            }
        }
        return mesh;
    }

    const trims = [];
    for (const [d, lo, hi] of DOORS) {
        const s = hi - DOOR_W, r = R + 0.01;
        const deg = (x) => d + THREE.MathUtils.radToDeg(x / R);
        const pts = [at(deg(-DOOR_W), lo, r), at(deg(-DOOR_W), (lo + s) / 2, r)];
        for (let i = 0; i <= 8; i++) {
            const a = Math.PI * (1 - i / 8);
            pts.push(at(deg(Math.cos(a) * DOOR_W), s + Math.sin(a) * DOOR_W, r));
        }
        pts.push(at(deg(DOOR_W), (lo + s) / 2, r), at(deg(DOOR_W), lo, r));
        trims.push(addTube(pts, 0.022, 'door-frame'));
    }

    // 树藤：[角度, 高度] 控制点；0 度为正面，90 度为右侧
    const VINES = [
        [[-52, .05], [-45, .3], [-55, .52], [-38, .7], [-40, .83], [-22, .89]],
        [[-30, .05], [-35, .22], [-20, .42], [-38, .6], [-55, .75], [-60, .89]],
        [[-10, .05], [-20, .25], [-42, .42], [-70, .55], [-75, .89]],
        [[12, .05], [5, .2], [-15, .4], [-28, .55], [-31, .65]],
        [[36, .05], [25, .2], [8, .38], [-12, .5], [-30, .62]],
        [[58, .05], [48, .18], [35, .35], [38, .52], [52, .66], [37, .78], [40, .89]],
        [[30, .6], [45, .63], [62, .7], [90, .69], [120, .66], [135, .5], [122, .33], [90, .31], [58, .35], [45, .48], [30, .6]],
        [[72, .05], [80, .18], [68, .31]],
        [[105, .05], [100, .2], [128, .34], [145, .6], [135, .89]],
        [[90, .69], [84, .78], [86, .89]],
        [[-90, .05], [-105, .35], [-95, .6], [-115, .89]],
        [[150, .05], [170, .4], [155, .89]],
    ];
    for (const vine of VINES) {
        trims.push(addTube(vine.map(([d, y]) => at(d, y, R + 0.012)), 0.022, 'vine'));
    }

    const box = (w, h, d, radius) => new RoundedBoxGeometry(w * S, h * S, d * S, 8, radius * S);

    const foot = addMesh(new THREE.CylinderGeometry(0.235 * S, 0.24 * S, 0.06 * S, 96), creamMat, 'round-base', [0, 0.03 * S, 0]);
    const topPlatform = addMesh(box(0.58, 0.06, 0.54, 0.028), greenMat, 'top-pad', [0, 0.915 * S, 0]);
    const rimPts = [];
    for (let i = 0; i < 48; i++) {
        const a = (i / 48) * Math.PI * 2;
        const q = (v) => Math.sign(v) * Math.abs(v) ** 0.25;
        rimPts.push(new THREE.Vector3(q(Math.sin(a)) * 0.278, 0.955, q(Math.cos(a)) * 0.258).multiplyScalar(S));
    }
    const rim = addTube(rimPts, 0.042, 'top-rim', greenMat, true);

    const steps = [[0, 0.61], [90, 0.37], [-80, 0.175]].map(([deg, y], i) => {
        const step = addMesh(box(0.27, 0.07, 0.19, 0.033), greenMat, 'step-' + i, at(deg, y, R + 0.085).toArray());
        step.rotation.y = THREE.MathUtils.degToRad(deg);
        trims.push(addTube([at(deg, y - 0.105, R - 0.015), at(deg, y - 0.03, R + 0.08)], 0.033, 'step-support'));
        return step;
    });

    addSoftShadow(group, 2.0, 2.0, 0.22, 0.012);
    group.userData = { foot, tower, topPlatform, steps };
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
/* 日式暖桌：圆角长方台面 + 下层薄板 + 四条圆角桌腿（带脚套） */
function createTeaCorner() {
    const group = new THREE.Group();
    group.name = 'KotatsuTable';

    const woodTexture = (base, seed, vertical) => {
        const rnd = rng(seed);
        const canvas = createCanvas(1024, 1024);
        const g = canvas.getContext('2d');
        g.fillStyle = base;
        g.fillRect(0, 0, 1024, 1024);
        for (let i = 0; i < 2600; i++) {
            g.strokeStyle = rnd() > 0.35 ? '#7A4B28' : '#E2B483';
            g.globalAlpha = 0.05 + rnd() * 0.16;
            g.lineWidth = 0.6 + rnd() * 1.8;
            const x = rnd() * 1024, y = rnd() * 1024, len = 40 + rnd() * 260;
            g.beginPath();
            g.moveTo(x, y);
            g.quadraticCurveTo(x + len / 2, y + (rnd() - 0.5) * 8, x + len, y);
            g.stroke();
        }
        const t = makeTexture(canvas, { srgb: true, repeat: [0.45, 0.9] });
        if (vertical) t.rotation = Math.PI / 2;
        return t;
    };
    const wood = (base, seed, vertical = false) => new THREE.MeshPhysicalMaterial({
        map: woodTexture(base, seed, vertical),
        roughness: 0.55,
        clearcoat: 0.18,
        clearcoatRoughness: 0.4,
        envMapIntensity: 0.55,
    });
    const topMat = wood('#B27A48', 11);
    const underMat = wood('#965F38', 12);
    const legMat = wood('#C49563', 13, true);

    // 圆角矩形挤出体，y 为底面高度
    const slab = (w, d, h, r, material, x, y, z) => {
        const b = Math.min(0.015, h / 3);
        const hw = w / 2 - b, hd = d / 2 - b, c = r - b;
        const s = new THREE.Shape();
        s.moveTo(-hw + c, -hd);
        s.lineTo(hw - c, -hd);
        s.quadraticCurveTo(hw, -hd, hw, -hd + c);
        s.lineTo(hw, hd - c);
        s.quadraticCurveTo(hw, hd, hw - c, hd);
        s.lineTo(-hw + c, hd);
        s.quadraticCurveTo(-hw, hd, -hw, hd - c);
        s.lineTo(-hw, -hd + c);
        s.quadraticCurveTo(-hw, -hd, -hw + c, -hd);
        const geometry = new THREE.ExtrudeGeometry(s, {
            depth: h - 2 * b, bevelThickness: b, bevelSize: b, bevelSegments: 4, curveSegments: 16,
        });
        geometry.rotateX(-Math.PI / 2);
        geometry.translate(0, b, 0);
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.set(x, y, z);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        group.add(mesh);
        return mesh;
    };

    const W = 3.2, D = 1.6, H = 0.93;
    slab(W, D, 0.11, 0.24, topMat, 0, H - 0.11, 0);
    slab(W - 0.07, D - 0.07, 0.05, 0.22, underMat, 0, H - 0.16, 0);
    for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
            const x = sx * (W / 2 - 0.27), z = sz * (D / 2 - 0.23);
            slab(0.2, 0.2, 0.12, 0.075, legMat, x, 0, z);            // 脚套
            slab(0.19, 0.19, 0.01, 0.07, underMat, x, 0.118, z);     // 接缝
            slab(0.2, 0.2, H - 0.285, 0.075, legMat, x, 0.126, z);   // 桌腿
        }
    }
    addSoftShadow(group, W * 1.1, D * 1.1, 0.25, 0.012);
    const setting = createTableSetting();
    setting.position.y = H;
    group.add(setting);
    return group;
}

/* 暖桌上的摆设：草莓酸奶奶茶、OSAKA / KYOTO 马克杯、龙猫立牌、橡果；y = 0 即桌面 */
function createTableSetting() {
    const set = new THREE.Group();
    set.name = 'TableSetting';

    const matte = (color, roughness = 0.75) => new THREE.MeshStandardMaterial({ color, roughness });
    const glaze = (color) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.25 });
    const put = (parent, geometry, material, x = 0, y = 0, z = 0) => {
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.set(x, y, z);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        parent.add(mesh);
        return mesh;
    };
    const at = (x, z, rotY = 0) => {
        const g = new THREE.Group();
        g.position.set(x, 0, z);
        g.rotation.y = rotY;
        set.add(g);
        return g;
    };
    const lathe = (points) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), 40);
    const disc = (parent, radius, material, y) => {
        put(parent, new THREE.CircleGeometry(radius, 40), material, 0, y).rotation.x = -Math.PI / 2;
    };

    const loader = new THREE.TextureLoader();
    const photo = (name) => {
        const texture = loader.load(`./assets/decor/${name}.png`);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = 8;
        return texture;
    };
    // 照片材质带一点自发光，夜景灯光下颜色不发灰
    const lit = (map, options) => new THREE.MeshStandardMaterial({
        map, emissive: '#FFFFFF', emissiveMap: map, emissiveIntensity: 0.14, ...options,
    });

    // 草莓酸奶奶茶：果泥层外罩一层透明杯，奶盖不插吸管
    const boba = at(0.98, 0.12);
    boba.scale.setScalar(0.78);
    const wrap = photo('boba-wrap');
    wrap.wrapS = THREE.MirroredRepeatWrapping;
    wrap.repeat.x = 2;
    put(boba, new THREE.CylinderGeometry(0.182, 0.144, 0.5, 48, 1, true, -Math.PI / 2), lit(wrap, { roughness: 0.25 }), 0, 0.262);
    const clear = (opacity) => new THREE.MeshPhysicalMaterial({
        color: '#F4F8FF', roughness: 0.03, clearcoat: 1, envMapIntensity: 1.6, transparent: true, opacity, depthWrite: false,
    });
    put(boba, new THREE.CylinderGeometry(0.193, 0.154, 0.55, 48, 1, true), clear(0.16), 0, 0.276).castShadow = false;
    for (const [radius, y] of [[0.193, 0.55], [0.155, 0.008]]) {
        const ring = put(boba, new THREE.TorusGeometry(radius, 0.008, 8, 64), clear(0.6), 0, y);
        ring.rotation.x = Math.PI / 2;
        ring.castShadow = false;
    }
    const cream = lathe([[0.184, 0], [0.18, 0.026], [0.15, 0.052], [0.105, 0.064], [0.07, 0.09], [0.03, 0.1], [0, 0.114]]);
    const vertex = cream.attributes.position;
    for (let i = 0; i < vertex.count; i++) {
        const x = vertex.getX(i), y = vertex.getY(i), z = vertex.getZ(i);
        const wave = y > 0.001 ? 1 + 0.09 * Math.sin(3 * Math.atan2(x, z) + y * 110) : 1;  // 奶盖的旋纹
        vertex.setXYZ(i, x * wave, y, z * wave);
    }
    cream.computeVertexNormals();
    put(boba, cream, matte('#FBF6EE', 0.55), 0, 0.51);

    // 两只城市马克杯：叠放杯脚、D 形把手、釉面图案
    const mug = (name, x, z, rotY) => {
        const g = at(x, z, rotY);
        const ceramic = glaze('#F1ECDF');
        put(g, lathe([[0, 0], [0.118, 0], [0.128, 0.006], [0.13, 0.024], [0.145, 0.03], [0.15, 0.046], [0.15, 0.322], [0.147, 0.331], [0.139, 0.331], [0.135, 0.322], [0.133, 0.05], [0, 0.046]]), ceramic);
        disc(g, 0.134, matte('#6B3F28', 0.2), 0.28);
        const art = new THREE.MeshPhysicalMaterial({
            map: photo(name), transparent: true, depthWrite: false, roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.25,
        });
        put(g, new THREE.CylinderGeometry(0.1515, 0.1515, 0.276, 48, 1, true, -1.36, 2.72), art, 0, 0.182).castShadow = false;
        const curve = new THREE.CatmullRomCurve3([[0.146, 0.232], [0.19, 0.226], [0.234, 0.206], [0.26, 0.174], [0.264, 0.14], [0.25, 0.102], [0.222, 0.074], [0.184, 0.06], [0.146, 0.052]]
            .map(([px, py]) => new THREE.Vector3(px, py, 0)));
        put(g, new THREE.TubeGeometry(curve, 48, 0.02, 14), ceramic);
    };
    mug('mug-kyoto', -0.42, 0.3, 0.1);
    mug('mug-osaka', 0.42, 0.32, -0.1);

    // 龙猫摆件：照片按轮廓鼓成立体
    const figure = (name, height, x, z, backColor, parts) => {
        const g = at(x, z, 0.18);
        g.add(createFigurine(`./assets/decor/${name}.png`, height, backColor, parts));
        addSoftShadow(g, height, height * 0.55, 0.28, 0.004);
    };
    // 花盆组分前后几层；坐标取自参考图（放大两倍），减去抠图左上角
    const area = (text) => text.split(' ').map((pair) => pair.split(',').map(Number)).map(([x, y]) => [x - 60, y - 159]);
    figure('standee-planter', 0.72, -0.92, -0.3, '#BFA07A', [
        { z: 0, depth: 2, back: '#A9895E', outline: area('85,1075 88,1025 110,1010 160,1030 230,1050 360,1060 520,1040 620,1010 800,1000 1000,990 1100,990 1180,1040 1272,1045 1296,1075 1303,1115 1281,1126 1262,1149 1215,1156 1180,1171 1100,1186 1000,1197 880,1186 760,1186 620,1186 480,1189 340,1188 245,1166 160,1149 108,1136 92,1095') },
        { z: -0.07, depth: 0.5, outline: area('440,310 490,305 560,318 660,340 770,330 840,322 920,335 1030,322 1085,334 1141,355 1162,420 1159,455 1153,520 1157,545 1141,590 1145,640 1130,680 1110,800 1108,895 1120,945 1120,1000 1080,1040 900,1045 700,1050 520,1040 480,1000 455,800 440,500') },
        { z: 0.03, depth: 0.85, back: '#6F706C', outline: area('169,210 176,164 183,161 196,168 236,230 253,285 249,299 285,299 320,297 340,255 362,245 372,212 403,181 416,187 437,250 441,290 431,322 445,328 495,375 545,470 585,600 600,730 598,860 575,970 520,1045 430,1082 300,1082 160,1050 105,975 70,860 62,770 66,680 85,615 130,520 146,488 155,400 186,340 208,318 188,280') },
        { z: 0.13, depth: 0.6, back: '#B4646A', outline: area('1033,585 1055,605 1072,645 1072,672 1100,685 1120,705 1165,715 1176,735 1170,752 1122,752 1097,795 1080,805 1085,830 1108,885 1105,910 1070,925 1068,970 1078,1030 1062,1040 1060,1085 1015,1075 1018,1040 1005,1000 985,925 962,922 975,855 940,800 932,775 945,762 962,765 985,800 1000,790 992,735 1025,682 1045,672 1045,645 1030,605') },
        { z: 0.09, depth: 0.8, back: '#4F78A6', outline: area('1201,849 1216,832 1236,818 1241,835 1239,862 1262,840 1280,823 1284,845 1263,895 1277,940 1284,1005 1272,1045 1235,1062 1170,1060 1140,1040 1128,1000 1135,950 1153,915 1165,890 1180,869') },
        { z: 0.14, depth: 0.7, back: '#8B98A6', outline: area('1137,950 1155,940 1180,945 1200,1000 1198,1040 1185,1065 1192,1080 1185,1100 1130,1106 1080,1095 1062,1045 1080,1030 1110,1012 1135,1005') },
        { z: 0.1, flat: true, outline: area('84,411 88,406 158,445 155,450') },
        { z: 0.1, flat: true, outline: area('79,453 150,460 150,467 79,459') },
        { z: 0.1, flat: true, outline: area('80,470 147,485 146,491 80,476') },
    ]);
    figure('standee-big', 0.62, -0.1, -0.38, '#9A9B8F');
    figure('standee-mid', 0.38, 0.26, -0.28, '#5B93B4');
    figure('standee-small', 0.29, 0.52, -0.2, '#E8E2D4');

    // 大叶子上的橡果
    const sphereGeo = new THREE.SphereGeometry(1, 28, 20);
    const nook = at(-1.14, 0.3, 0.3);
    const leafShape = new THREE.Shape();
    leafShape.moveTo(-0.32, 0);
    leafShape.quadraticCurveTo(-0.08, 0.26, 0.32, 0);
    leafShape.quadraticCurveTo(-0.08, -0.26, -0.32, 0);
    put(nook, new THREE.ShapeGeometry(leafShape, 24), matte('#6F9A4C', 0.8), 0, 0.006).rotation.x = -Math.PI / 2;
    put(nook, new THREE.CylinderGeometry(0.009, 0.004, 0.7, 8), matte('#4F7236'), -0.05, 0.012).rotation.z = Math.PI / 2;
    const shell = glaze('#B9793F');
    const cap = matte('#6B4A2C', 0.95);
    for (const [x, z, tilt] of [[-0.08, -0.04, 0.5], [0.06, 0.05, -0.9], [0.14, -0.05, 0.15]]) {
        const g = new THREE.Group();
        g.position.set(x, 0.065, z);
        g.rotation.z = tilt;
        nook.add(g);
        put(g, sphereGeo, shell).scale.set(0.055, 0.068, 0.055);
        put(g, new THREE.SphereGeometry(0.063, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.45), cap, 0, 0.022);
        put(g, new THREE.CylinderGeometry(0.008, 0.01, 0.04, 8), cap, 0, 0.09);
    }
    return set;
}

/* 共用：画布贴图 */
function paint(w, h, draw) {
    const c = createCanvas(w, h);
    draw(c.getContext('2d'), w, h);
    return makeTexture(c, { srgb: true });
}
function softBox(parent, w, h, d, r, material, x, y, z) {
    const mesh = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 8, r), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
}

/* 带书架的小边桌 */
function createMagazineTable() {
    const group = new THREE.Group();
    group.name = 'MagazineSideTable';
    const oak = new THREE.MeshStandardMaterial({
        roughness: 0.6,
        map: paint(512, 512, (g) => {
            const rnd = rng(91);
            g.fillStyle = '#AD7F50';
            g.fillRect(0, 0, 512, 512);
            for (let i = 0; i < 900; i++) {
                g.fillStyle = rnd() > 0.35 ? 'rgba(96,60,32,0.22)' : 'rgba(225,188,138,0.2)';
                g.fillRect(rnd() * 512, rnd() * 512, 20 + rnd() * 140, 1 + rnd() * 2);
            }
        }),
    });
    // 两侧弧形的台面
    const s = new THREE.Shape();
    s.moveTo(-0.44, -0.3);
    s.lineTo(0.44, -0.3);
    s.quadraticCurveTo(0.6, 0, 0.44, 0.3);
    s.lineTo(-0.44, 0.3);
    s.quadraticCurveTo(-0.6, 0, -0.44, -0.3);
    const top = new THREE.Mesh(new THREE.ExtrudeGeometry(s, {
        depth: 0.05, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 4, curveSegments: 24,
    }), oak);
    top.rotation.x = -Math.PI / 2;
    top.position.y = 0.99;
    top.castShadow = true;
    group.add(top);

    for (const x of [-0.42, 0.42]) {
        for (const z of [-0.22, 0.22]) softBox(group, 0.055, 0.98, 0.075, 0.012, oak, x, 0.49, z);
        softBox(group, 0.055, 0.07, 0.44, 0.012, oak, x, 0.075, 0);
        softBox(group, 0.07, 0.06, 0.54, 0.012, oak, x, 0.95, 0);
    }
    softBox(group, 0.84, 0.07, 0.04, 0.01, oak, 0, 0.945, -0.2);
    softBox(group, 0.8, 0.035, 0.34, 0.01, oak, 0, 0.2, 0.08);
    softBox(group, 0.92, 0.1, 0.045, 0.012, oak, 0, 0.24, 0.27);

    const book = (w, h, x, z, cover) => {
        const edge = new THREE.MeshStandardMaterial({ color: '#EEE8DC', roughness: 0.9 });
        const front = new THREE.MeshStandardMaterial({ map: paint(512, Math.round(512 * h / w), cover), roughness: 0.75 });
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.045), [edge, edge, edge, edge, front, edge]);
        mesh.position.set(x, 0.218 + h / 2, z);
        mesh.castShadow = true;
        group.add(mesh);
    };
    const text = (g, str, x, y, size, color) => {
        g.fillStyle = color;
        g.font = `bold ${size}px serif`;
        g.textAlign = 'center';
        g.fillText(str, x, y);
    };
    book(0.42, 0.55, -0.18, 0.07, (g, w, h) => {
        g.fillStyle = '#8CC4E4';
        g.fillRect(0, 0, w, h);
        text(g, '2023', w * 0.35, 70, 56, '#C63B3B');
        text(g, '日帰り旅', w / 2, 180, 112, '#1F4E9B');
    });
    book(0.34, 0.42, -0.1, 0.17, (g, w, h) => {
        g.fillStyle = '#F5F3EE';
        g.fillRect(0, 0, w, h);
        g.strokeStyle = '#9A9A9A';
        g.lineWidth = 3;
        for (let r = 16; r < 165; r += 12) {
            g.beginPath();
            g.ellipse(w / 2, h * 0.47, r * 0.8, r, 0, 0, Math.PI * 1.85);
            g.stroke();
        }
        text(g, '人类简史', w / 2, h * 0.5, 100, '#D23A32');
    });
    book(0.44, 0.52, 0.19, 0.14, (g, w, h) => {
        g.fillStyle = '#C6A0CB';
        g.fillRect(0, 0, w, h);
        text(g, 'Premium', 110, 62, 40, '#222');
        text(g, 'Kyoto', 340, 80, 76, '#111');
        text(g, 'まだまだ知らない京都、街歩きガイド。', w / 2, 145, 27, '#222');
        const colors = ['#E8766A', '#F2D38A', '#7FB8A4', '#FFF4E0', '#8D6E63'];
        for (let i = 0; i < 35; i++) {
            g.fillStyle = colors[(i * 3) % 5];
            g.beginPath();
            g.arc(55 + (i % 7) * 67, 215 + Math.floor(i / 7) * 80, 24, 0, Math.PI * 2);
            g.fill();
        }
    });
    addSoftShadow(group, 1.2, 0.8, 0.25, 0.012);
    return group;
}

/* 双人灯芯绒沙发 + 抱枕 + 格纹毯 */
function createSofa() {
    const group = new THREE.Group();
    group.name = 'CorduroySofa';
    // 灯芯绒：细密竖条，颜色取自参考图
    const ribs = (draw) => {
        const texture = paint(512, 512, draw);
        texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
        texture.repeat.set(1.5, 1.5);
        return texture;
    };
    const stripes = (g, base, dark, light) => {
        g.fillStyle = base;
        g.fillRect(0, 0, 512, 512);
        for (let x = 0; x < 512; x += 16) {
            g.fillStyle = dark;
            g.fillRect(x, 0, 5, 512);
            g.fillStyle = light;
            g.fillRect(x + 7, 0, 5, 512);
        }
    };
    const height = createCanvas(512, 512);
    stripes(height.getContext('2d'), '#808080', '#505050', '#B0B0B0');
    const bump = heightToNormalTexture(height, 1.2);
    bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
    bump.repeat.set(1.5, 1.5);
    const fabric = new THREE.MeshPhysicalMaterial({
        map: ribs((g) => stripes(g, '#AD9873', 'rgba(70,52,28,0.2)', 'rgba(240,222,185,0.14)')),
        normalMap: bump,
        normalScale: new THREE.Vector2(0.6, 0.6),
        roughness: 1,
        sheen: 0.18,
        sheenColor: new THREE.Color('#C9B48C'),
    });
    softBox(group, 3.1, 0.32, 1.25, 0.08, fabric, 0, 0.18, 0);
    softBox(group, 2.9, 0.62, 0.28, 0.12, fabric, 0, 0.6, -0.5);
    for (const side of [-1, 1]) {
        softBox(group, 0.36, 0.5, 1.15, 0.17, fabric, side * 1.37, 0.6, -0.04);
        softBox(group, 1.53, 0.25, 0.95, 0.11, fabric, side * 0.775, 0.45, 0.22);
        const back = softBox(group, 1.18, 0.72, 0.34, 0.16, fabric, side * 0.6, 0.93, -0.28);
        back.rotation.x = -0.14;
    }

    // 按实际尺寸重排 UV，让各个部件的条纹一样密
    for (const mesh of group.children) {
        const { position: p, normal: n, uv } = mesh.geometry.attributes;
        for (let i = 0; i < p.count; i++) {
            const side = Math.abs(n.getX(i)) > 0.7;
            uv.setXY(i, side ? p.getZ(i) : p.getX(i), p.getY(i) + p.getZ(i));
        }
    }

    const pillowTex = paint(512, 320, (g, w, h) => {
        g.fillStyle = '#EFE8D8';
        g.fillRect(0, 0, w, h);
        g.fillStyle = '#D6D0C4';
        g.fillRect(0, 132, w, 56);
        g.strokeStyle = '#E3BD55';
        g.lineWidth = 30;
        for (let x = 62; x < w; x += 128) {
            for (const y of [68, 252]) {
                g.beginPath();
                g.arc(x, y, 32, 0, Math.PI * 2);
                g.stroke();
            }
        }
    });
    const pillow = softBox(group, 0.82, 0.5, 0.22, 0.1,
        new THREE.MeshStandardMaterial({ map: pillowTex, roughness: 1 }), -1.08, 0.86, 0.02);
    pillow.rotation.set(-0.25, 0.3, -0.5);

    const plaid = paint(512, 512, (g) => {
        g.fillStyle = '#F4EFE6';
        g.fillRect(0, 0, 512, 512);
        for (let p = 0; p < 512; p += 128) {
            for (const [off, width, color] of [[10, 34, 'rgba(170,55,62,0.55)'], [58, 14, 'rgba(48,92,62,0.7)'], [86, 6, 'rgba(170,55,62,0.7)']]) {
                g.fillStyle = color;
                g.fillRect(p + off, 0, width, 512);
                g.fillRect(0, p + off, 512, width);
            }
        }
    });
    // 毯子：从靠背搭到坐垫，再垂到地面，叠加褶皱
    const path = new THREE.CatmullRomCurve3([
        [0.25, 1.3, -0.2], [0.05, 0.9, -0.03], [-0.12, 0.66, 0.2], [-0.2, 0.65, 0.55],
        [-0.28, 0.56, 0.75], [-0.36, 0.25, 0.8], [-0.42, 0.04, 0.98],
    ].map((v) => new THREE.Vector3(...v)));
    const geometry = new THREE.PlaneGeometry(1, 1, 60, 90);
    const pos = geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
        const u = pos.getX(i), v = 0.5 - pos.getY(i);
        const c = path.getPoint(Math.min(1, Math.max(0, v)));
        const width = 0.45 + 0.6 * Math.sin(Math.PI * (0.15 + 0.7 * v));
        const fold = Math.sin(u * 22 + v * 7) * 0.035 + Math.sin(u * 9 - v * 19) * 0.03;
        pos.setXYZ(i, c.x + u * width, c.y + Math.abs(fold) + 0.02, c.z + fold * 0.8 + 0.02);
    }
    geometry.computeVertexNormals();
    const blanket = new THREE.Mesh(geometry,
        new THREE.MeshStandardMaterial({ map: plaid, roughness: 1, side: THREE.DoubleSide }));
    blanket.castShadow = true;
    blanket.receiveShadow = true;
    group.add(blanket);

    addSoftShadow(group, 3.4, 1.6, 0.3, 0.012);
    return group;
}

/* 地板边缘渐隐：中间实、四周融进背景夜色 */
function createFloorFade() {
    const size = 256;
    const canvas = createCanvas(size, size);
    const g = canvas.getContext('2d');
    const image = g.createImageData(size, size);
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const u = Math.abs((x / (size - 1)) * 2 - 1), v = Math.abs((y / (size - 1)) * 2 - 1);
            const d = Math.pow(u ** 6 + v ** 6, 1 / 6);
            const k = Math.min(1, Math.max(0, (1 - d) / 0.16));
            const i = (y * size + x) * 4;
            image.data[i] = image.data[i + 1] = image.data[i + 2] = 255 * k * k * (3 - 2 * k);
            image.data[i + 3] = 255;
        }
    }
    g.putImageData(image, 0, 0);
    return makeTexture(canvas);
}

/* 和背景呼应的萤火虫 */
function createFireflies() {
    const rnd = rng(7301);
    const positions = [];
    for (let i = 0; i < 70; i++) {
        const side = rnd() > 0.5 ? 1 : -1;
        positions.push(side * (3.2 + rnd() * 3), 0.15 + rnd() * 2.2, -3.4 + rnd() * 7);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    const canvas = createCanvas(64, 64);
    const g = canvas.getContext('2d');
    const glow = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    glow.addColorStop(0, 'rgba(255,240,180,1)');
    glow.addColorStop(0.25, 'rgba(255,205,100,0.7)');
    glow.addColorStop(1, 'rgba(255,180,60,0)');
    g.fillStyle = glow;
    g.fillRect(0, 0, 64, 64);
    return new THREE.Points(geometry, new THREE.PointsMaterial({
        map: makeTexture(canvas, { srgb: true }), size: 0.14, transparent: true,
        depthWrite: false, blending: THREE.AdditiveBlending,
    }));
}

/* 煤油暖炉 */
function createKeroseneHeater() {
    const group = new THREE.Group();
    group.name = 'KeroseneHeater';
    const enamel = new THREE.MeshPhysicalMaterial({ color: '#D9D6CB', roughness: 0.38, clearcoat: 0.5 });
    const dark = new THREE.MeshStandardMaterial({ color: '#4A4B4D', roughness: 0.45, metalness: 0.4 });
    const chrome = new THREE.MeshStandardMaterial({ color: '#D8DADC', roughness: 0.25, metalness: 0.8 });
    const slot = new THREE.MeshStandardMaterial({ color: '#2B2A28', roughness: 0.8 });
    const add = (geometry, material, x = 0, y = 0, z = 0) => {
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.set(x, y, z);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        group.add(mesh);
        return mesh;
    };
    const lathe = (points, material) =>
        add(new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), 72), material);

    lathe([[0, 0], [0.54, 0], [0.57, 0.03], [0.55, 0.07], [0.49, 0.05], [0, 0.05]], dark);
    lathe([[0, 0.08], [0.46, 0.08], [0.49, 0.12], [0.49, 0.28], [0.45, 0.33], [0.32, 0.36], [0, 0.36]], enamel);
    add(new THREE.CylinderGeometry(0.31, 0.31, 0.2, 64), enamel, 0, 0.45, 0);
    add(new THREE.CylinderGeometry(0.3, 0.3, 0.72, 64), enamel, 0, 0.9, 0);
    lathe([[0, 1.25], [0.31, 1.25], [0.32, 1.29], [0.28, 1.325], [0, 1.33]], dark);

    // 一圈圈散热长孔
    const slots = (count, radius, y, height) => {
        for (let i = 0; i < count; i++) {
            const a = (i / count) * Math.PI * 2;
            const m = add(new THREE.BoxGeometry(0.016, height, 0.008), slot,
                Math.sin(a) * radius, y, Math.cos(a) * radius);
            m.rotation.y = a;
        }
    };
    slots(48, 0.301, 1.16, 0.12);
    slots(48, 0.301, 0.6, 0.06);
    slots(44, 0.311, 0.45, 0.11);

    // 镀铬防护网
    for (let i = 0; i < 36; i++) {
        const a = (i / 36) * Math.PI * 2;
        add(new THREE.CylinderGeometry(0.006, 0.006, 0.7, 6), chrome,
            Math.sin(a) * 0.37, 0.91, Math.cos(a) * 0.37);
    }
    for (const y of [0.56, 0.62, 1.2, 1.26]) {
        add(new THREE.TorusGeometry(0.37, 0.007, 8, 72), chrome, 0, y, 0).rotation.x = Math.PI / 2;
    }
    for (const side of [-1, 1]) {
        const curve = new THREE.CatmullRomCurve3([
            [0.37, 1.2, 0], [0.45, 1.18, 0], [0.43, 1.02, 0], [0.37, 0.92, 0],
        ].map(([x, y, z]) => new THREE.Vector3(x * side, y, z)));
        add(new THREE.TubeGeometry(curve, 24, 0.011, 8), chrome);
    }

    // 观火窗、前面板、旋钮、拨杆、油表
    add(new RoundedBoxGeometry(0.22, 0.17, 0.03, 3, 0.012), chrome, 0, 0.87, 0.3);
    add(new THREE.BoxGeometry(0.16, 0.11, 0.01), new THREE.MeshStandardMaterial({
        color: '#3A1D0E', emissive: new THREE.Color('#FF7A24'), emissiveIntensity: 0.9, roughness: 0.2,
    }), 0, 0.87, 0.317);
    add(new RoundedBoxGeometry(0.26, 0.17, 0.03, 3, 0.012), enamel, 0, 0.63, 0.31);
    add(new THREE.BoxGeometry(0.19, 0.035, 0.005), slot, -0.01, 0.58, 0.327);
    add(new THREE.SphereGeometry(0.02, 16, 12), slot, 0.09, 0.595, 0.33);
    add(new RoundedBoxGeometry(0.34, 0.18, 0.03, 3, 0.012), enamel, 0, 0.445, 0.315);
    add(new THREE.CylinderGeometry(0.075, 0.08, 0.08, 40), enamel, 0.03, 0.43, 0.36).rotation.x = Math.PI / 2;
    add(new THREE.BoxGeometry(0.035, 0.05, 0.05), dark, -0.11, 0.39, 0.345);
    for (const x of [-0.31, 0.31]) {
        add(new THREE.CylinderGeometry(0.055, 0.058, 0.035, 32), chrome, x, 0.355, 0.27);
    }

    const glow = new THREE.PointLight('#FF9A45', 0.5, 2.4, 2);
    glow.position.set(0, 0.87, 0.5);
    group.add(glow);
    addSoftShadow(group, 1.4, 1.4, 0.3, 0.012);
    return group;
}

/* 树桩凳 */
function createLogStump() {
    const group = new THREE.Group();
    group.name = 'LogStump';
    const rnd = rng(5501);
    const bark = paint(1024, 256, (g, w, h) => {
        g.fillStyle = '#4A3B31';
        g.fillRect(0, 0, w, h);
        const tones = ['#8C7B6D', '#6F5E52', '#A39283', '#786355', '#2E241E'];
        for (let i = 0; i < 1300; i++) {
            g.fillStyle = tones[Math.floor(rnd() * tones.length)];
            g.fillRect(rnd() * w, rnd() * h - 30, 4 + rnd() * 16, 18 + rnd() * 75);
        }
    });
    const rings = paint(512, 512, (g) => {
        g.fillStyle = '#E0B988';
        g.fillRect(0, 0, 512, 512);
        g.fillStyle = '#C69270';
        g.beginPath();
        g.arc(256, 256, 195, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = 'rgba(120,70,40,0.3)';
        for (let r = 8; r < 245; r += 7 + rnd() * 5) {
            g.lineWidth = 1 + rnd() * 2;
            g.beginPath();
            g.ellipse(256, 256, r, r * (0.95 + rnd() * 0.05), 0, 0, Math.PI * 2);
            g.stroke();
        }
        g.strokeStyle = '#8A5A3A';
        g.lineWidth = 8;
        g.beginPath();
        g.arc(256, 256, 251, 0, Math.PI * 2);
        g.stroke();
    });
    const side = new THREE.CylinderGeometry(0.58, 0.6, 0.46, 160, 16, true);
    const p = side.attributes.position;
    for (let i = 0; i < p.count; i++) {
        const a = Math.atan2(p.getX(i), p.getZ(i));
        const k = 1 + Math.sin(a * 41 + Math.sin(a * 7) * 3) * 0.014 + (rnd() - 0.5) * 0.022;
        p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k);
    }
    side.computeVertexNormals();
    const trunk = new THREE.Mesh(side, new THREE.MeshStandardMaterial({ map: bark, roughness: 1 }));
    trunk.position.y = 0.23;
    const top = new THREE.Mesh(new THREE.CircleGeometry(0.585, 96),
        new THREE.MeshStandardMaterial({ map: rings, roughness: 0.8 }));
    top.rotation.x = -Math.PI / 2;
    top.position.y = 0.461;
    for (const mesh of [trunk, top]) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        group.add(mesh);
    }
    addSoftShadow(group, 1.5, 1.5, 0.3, 0.012);
    return group;
}

/* 圆形木框猫抓板 */
function createCatScratcher() {
    const group = new THREE.Group();
    group.name = 'CatScratcher';
    const rnd = rng(6601);
    const planks = paint(1024, 256, (g, w, h) => {
        const tones = ['#D4A87A', '#C9986C', '#DDB78B', '#CF9F74'];
        for (let x = 0; x < w;) {
            const width = 28 + rnd() * 50;
            g.fillStyle = tones[Math.floor(rnd() * 4)];
            g.fillRect(x, 0, width, h);
            x += width;
        }
        g.fillStyle = 'rgba(120,75,40,0.18)';
        for (let i = 0; i < 1600; i++) g.fillRect(rnd() * w, rnd() * h, 1.5, 6 + rnd() * 24);
    });
    const corrugated = paint(1024, 1024, (g) => {
        g.fillStyle = '#A98E6E';
        g.fillRect(0, 0, 1024, 1024);
        for (let r = 10; r < 512; r += 15) {
            g.strokeStyle = '#D0B794';
            g.lineWidth = 3;
            g.beginPath();
            g.arc(512, 512, r, 0, Math.PI * 2);
            g.stroke();
            g.strokeStyle = '#6F573F';
            g.lineWidth = 7;
            g.setLineDash([5, 6]);
            g.beginPath();
            g.arc(512, 512, r + 7, 0, Math.PI * 2);
            g.stroke();
            g.setLineDash([]);
        }
    });
    const wood = new THREE.MeshStandardMaterial({ map: planks, roughness: 0.65, side: THREE.DoubleSide });
    const add = (geometry, material) => {
        const mesh = new THREE.Mesh(geometry, material);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        group.add(mesh);
        return mesh;
    };
    add(new THREE.CylinderGeometry(0.78, 0.78, 0.4, 96, 1, true), wood).position.y = 0.2;
    add(new THREE.RingGeometry(0.735, 0.78, 96), wood).rotation.x = -Math.PI / 2;
    group.children[1].position.y = 0.4;
    const liner = add(new THREE.CylinderGeometry(0.735, 0.735, 0.07, 96, 1, true),
        new THREE.MeshStandardMaterial({ color: '#E8E4DC', side: THREE.DoubleSide }));
    liner.position.y = 0.365;
    // 浅碟形瓦楞纸面
    const dish = new THREE.RingGeometry(0.001, 0.735, 96, 24);
    const p = dish.attributes.position;
    for (let i = 0; i < p.count; i++) {
        const r = Math.hypot(p.getX(i), p.getY(i)) / 0.735;
        p.setZ(i, 0.2 + 0.15 * r * r);
    }
    dish.computeVertexNormals();
    add(dish, new THREE.MeshStandardMaterial({ map: corrugated, roughness: 1 })).rotation.x = -Math.PI / 2;
    addSoftShadow(group, 1.9, 1.9, 0.28, 0.012);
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
    const rugMaps = createGreenRugMaps();

    /* 2. Photo-matched timber flooring across the full scene */
    const floorMat = new THREE.MeshStandardMaterial({
        map: floorMaps.map,
        color: '#A99A94', // 压暗并略偏冷，贴近夜景
        alphaMap: createFloorFade(),
        transparent: true,
        depthWrite: false,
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

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, ROOM_D), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.001;
    floor.receiveShadow = true;
    floor.renderOrder = -1;
    room.add(floor);

    // 灯笼方向的暖光 + 月夜方向的冷光
    const lanternLight = new THREE.PointLight('#FFAA55', 9, 11, 2);
    lanternLight.position.set(-4.2, 3.4, 0.6);
    const moonLight = new THREE.PointLight('#5E82D6', 7, 11, 2);
    moonLight.position.set(4.4, 3.2, -1.4);
    const fireflies = createFireflies();
    room.add(lanternLight, moonLight, fireflies);

    /* 6. 绿色长毛圆毯：中右前 */
    const rug = createGreenRug(rugMaps, 1.72);
    rug.position.set(0.72, 0.002, 0.36);
    room.add(rug);

    /* 7. 面包靠垫：右后靠墙 */
    const bread = createBreadCushion();
    bread.position.set(-1.9, 0.01, -0.23);
    bread.rotation.y = Math.PI; // 坐面朝向桌子并伸到桌下
    bread.scale.setScalar(0.72);
    room.add(bread);

    /* 8. 绒布猫爬架：左前，拱形猫洞 + 绿色绒面平台 */
    const catTree = createCatTree();
    catTree.position.set(-4.0, 0.01, -2.3);
    catTree.rotation.y = -0.12;
    catTree.scale.setScalar(0.92);
    room.add(catTree);

    /* 9. 暖桌：面包靠垫后方 */
    const tea = createTeaCorner();
    tea.position.set(-2.1, 0.003, -1.0);
    tea.scale.setScalar(0.85);
    room.add(tea);

    /* 10. 沙发和杂志小边桌：右后 */
    const sofa = createSofa();
    sofa.position.set(2.35, 0.005, -2.35);
    room.add(sofa);
    const sideTable = createMagazineTable();
    sideTable.position.set(4.5, 0.005, -2.0);
    sideTable.rotation.y = -0.2;
    room.add(sideTable);

    /* 11. 煤油暖炉：地毯上 */
    const heater = createKeroseneHeater();
    heater.position.set(0.85, 0.075, -0.25);
    heater.rotation.y = -0.3;
    room.add(heater);

    /* 12. 树桩（左前）与猫抓板（右前） */
    const stump = createLogStump();
    stump.position.set(-3.35, 0.005, 1.15);
    const scratcher = createCatScratcher();
    scratcher.position.set(3.15, 0.005, 1.05);
    room.add(stump, scratcher);

    room.userData = {
        stump,
        scratcher,
        fireflies,
        lanternLight,
        heater,
        sofa,
        sideTable,
        floor,
        rug,
        bread,
        catTree,
        tea,
    };

    return room;
}

/* 给装饰栏复用的工具与家具 */
export {
    rng, addSoftShadow, paint, softBox,
    createBreadCushion, createMagazineTable, createKeroseneHeater, createLogStump, createCatScratcher,
};

/* =========================================================
   每帧微动
   ========================================================= */
export function updateKyotoRoom(room, elapsed) {
    const ud = room?.userData;
    if (!ud) return;

    if (ud.fireflies) {
        ud.fireflies.position.y = Math.sin(elapsed * 0.7) * 0.08;
        ud.fireflies.material.opacity = 0.75 + Math.sin(elapsed * 2.1) * 0.2;
    }
    if (ud.lanternLight) ud.lanternLight.intensity = 9 + Math.sin(elapsed * 3.1) * 0.5;

    if (ud.catTree?.userData?.hangingBall) {
        const ball = ud.catTree.userData.hangingBall;
        ball.position.x = 0.5 + Math.sin(elapsed * 1.6) * 0.045;
        ball.position.z = 0.2 + Math.cos(elapsed * 1.25) * 0.028;
    }


}