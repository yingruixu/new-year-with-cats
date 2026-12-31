import * as THREE from 'three';
import { makeCanvas, canvasTexture, C, random } from './lib.js';


const CREAM = '#F7E8C7';
const CREAM_SHADE = '#E4CFA7';
const INK = '#3D3A2C';
const FOX = '#E88A45';
const FOX_SHADE = '#CE6F34';
const FOX_LIGHT = '#F3A15A';
const GREEN = '#3F6B51';
const GREEN_DARK = '#2C5140';
const CAT_FUR = '#5B5656';
const CAT_SHADE = '#3F3B3B';
const CAT_LIGHT = '#777070';
const CAT_INNER_EAR = '#B18B7E';
const CAT_MUZZLE = '#4A4646';
const EYE_GREEN = '#E4D36B';
const EYE_DARK = '#262322';

function strokeFill(ctx, drawPath, fill, { line = 11, stroke = CREAM, shade = null } = {}) {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  drawPath(ctx);
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = line;
    ctx.stroke();
  }
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (shade) {
    ctx.save();
    ctx.clip();
    ctx.globalAlpha = 0.26;
    ctx.fillStyle = shade;
    ctx.fillRect(0, 300, 512, 400);
    ctx.restore();
  }
  ctx.restore();
}

function ellipsePath(ctx, x, y, rx, ry, rotation = 0) {
  ctx.ellipse(x, y, rx, ry, rotation, 0, Math.PI * 2);
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.roundRect(x, y, w, h, r);
}

function trianglePath(ctx, x1, y1, x2, y2, x3, y3) {
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.closePath();
}

function addEyes(ctx, x, y, spacing = 36, size = 8, color = INK) {
  [x - spacing / 2, x + spacing / 2].forEach((cx) => {
    ctx.beginPath();
    ctx.ellipse(cx, y, size, size * 1.18, 0, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx - size * 0.24, y - size * 0.36, size * 0.25, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,.86)';
    ctx.fill();
  });
}

function paperFinish(ctx, seed = 1) {
  const rnd = random(seed * 781 + 19);
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  ctx.globalAlpha = 0.11;
  for (let i = 0; i < 2600; i += 1) {
    ctx.fillStyle = rnd() > 0.5 ? '#FFFFFF' : '#735634';
    ctx.fillRect(rnd() * 512, rnd() * 640, 1 + rnd() * 1.4, 1);
  }
  ctx.globalAlpha = 0.12;
  for (let i = 0; i < 150; i += 1) {
    ctx.strokeStyle = rnd() > 0.5 ? '#FFFFFF' : '#6F5132';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    const x = rnd() * 512;
    const y = rnd() * 640;
    ctx.moveTo(x, y);
    ctx.lineTo(x + 8 + rnd() * 24, y + (rnd() - 0.5) * 2.5);
    ctx.stroke();
  }
  ctx.restore();
}

function shadowMarks(ctx, x, y, spacing, count = 3) {
  ctx.save();
  ctx.strokeStyle = 'rgba(94, 62, 37, .22)';
  ctx.lineWidth = 2;
  for (let i = 0; i < count; i += 1) {
    ctx.beginPath();
    ctx.moveTo(x + i * spacing, y);
    ctx.lineTo(x + i * spacing + spacing * 0.55, y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawFox(ctx) {
  ctx.clearRect(0, 0, 512, 640);

  // tail
  strokeFill(ctx, (c) => {
    c.moveTo(218, 460);
    c.bezierCurveTo(150, 472, 90, 415, 102, 350);
    c.bezierCurveTo(112, 294, 167, 285, 190, 330);
    c.bezierCurveTo(201, 353, 178, 391, 159, 398);
    c.bezierCurveTo(196, 435, 229, 425, 254, 416);
    c.closePath();
  }, FOX, { line: 13, shade: FOX_SHADE });

  // tail tip
  strokeFill(ctx, (c) => {
    c.moveTo(104, 352);
    c.bezierCurveTo(111, 306, 158, 291, 184, 323);
    c.bezierCurveTo(160, 316, 131, 326, 123, 357);
    c.closePath();
  }, CREAM, { line: 8, shade: CREAM_SHADE });

  // legs / boots
  strokeFill(ctx, (c) => {
    roundRectPath(c, 202, 506, 45, 85, 17);
  }, '#7C4A32', { line: 10 });
  strokeFill(ctx, (c) => {
    roundRectPath(c, 264, 506, 45, 85, 17);
  }, '#7C4A32', { line: 10 });
  strokeFill(ctx, (c) => {
    roundRectPath(c, 191, 566, 60, 28, 12);
  }, '#543B2C', { line: 8 });
  strokeFill(ctx, (c) => {
    roundRectPath(c, 259, 566, 60, 28, 12);
  }, '#543B2C', { line: 8 });

  // body coat
  strokeFill(ctx, (c) => {
    c.moveTo(209, 379);
    c.bezierCurveTo(183, 397, 179, 449, 190, 512);
    c.bezierCurveTo(194, 534, 214, 541, 256, 541);
    c.bezierCurveTo(301, 541, 319, 531, 321, 509);
    c.bezierCurveTo(329, 452, 319, 399, 297, 381);
    c.closePath();
  }, FOX, { line: 13, shade: FOX_SHADE });

  // cream shirt front
  strokeFill(ctx, (c) => {
    c.moveTo(220, 400);
    c.quadraticCurveTo(256, 383, 291, 400);
    c.bezierCurveTo(301, 444, 298, 495, 285, 518);
    c.quadraticCurveTo(256, 532, 225, 518);
    c.bezierCurveTo(212, 486, 212, 441, 220, 400);
    c.closePath();
  }, '#F2E0BA', { line: 8 });

  // scarf
  strokeFill(ctx, (c) => {
    c.moveTo(209, 376);
    c.quadraticCurveTo(255, 401, 305, 376);
    c.lineTo(310, 405);
    c.quadraticCurveTo(256, 433, 203, 405);
    c.closePath();
  }, '#A7503B', { line: 9 });
  strokeFill(ctx, (c) => {
    c.moveTo(288, 397);
    c.lineTo(315, 431);
    c.lineTo(296, 457);
    c.lineTo(274, 417);
    c.closePath();
  }, '#954331', { line: 7 });

  // head ears
  strokeFill(ctx, (c) => {
    trianglePath(c, 185, 252, 163, 142, 245, 194);
  }, FOX, { line: 12, shade: FOX_SHADE });
  strokeFill(ctx, (c) => {
    trianglePath(c, 327, 252, 351, 142, 273, 193);
  }, FOX, { line: 12, shade: FOX_SHADE });
  strokeFill(ctx, (c) => {
    trianglePath(c, 191, 233, 178, 171, 224, 205);
  }, '#D47863', { line: 5 });
  strokeFill(ctx, (c) => {
    trianglePath(c, 322, 232, 336, 171, 292, 205);
  }, '#D47863', { line: 5 });

  // head
  strokeFill(ctx, (c) => {
    c.moveTo(170, 273);
    c.bezierCurveTo(166, 207, 208, 172, 258, 172);
    c.bezierCurveTo(314, 172, 347, 208, 344, 273);
    c.bezierCurveTo(342, 329, 310, 359, 257, 359);
    c.bezierCurveTo(205, 359, 173, 330, 170, 273);
    c.closePath();
  }, FOX, { line: 14, shade: FOX_SHADE });

  // cheek tufts
  strokeFill(ctx, (c) => {
    c.moveTo(174, 270);
    c.lineTo(144, 286);
    c.lineTo(176, 299);
    c.closePath();
  }, FOX_LIGHT, { line: 7 });
  strokeFill(ctx, (c) => {
    c.moveTo(341, 270);
    c.lineTo(370, 286);
    c.lineTo(339, 299);
    c.closePath();
  }, FOX_LIGHT, { line: 7 });

  // muzzle
  strokeFill(ctx, (c) => {
    c.moveTo(204, 294);
    c.bezierCurveTo(214, 282, 239, 277, 256, 290);
    c.bezierCurveTo(274, 277, 300, 283, 309, 296);
    c.bezierCurveTo(320, 323, 296, 344, 257, 345);
    c.bezierCurveTo(219, 344, 194, 323, 204, 294);
    c.closePath();
  }, CREAM, { line: 8, shade: CREAM_SHADE });

  // forehead patch
  strokeFill(ctx, (c) => {
    c.moveTo(228, 207);
    c.quadraticCurveTo(257, 192, 284, 209);
    c.quadraticCurveTo(277, 242, 257, 251);
    c.quadraticCurveTo(236, 241, 228, 207);
    c.closePath();
  }, FOX_LIGHT, { line: 4, stroke: null });

  addEyes(ctx, 256, 257, 66, 9.5);

  // nose
  strokeFill(ctx, (c) => {
    c.moveTo(238, 306);
    c.quadraticCurveTo(257, 296, 275, 307);
    c.quadraticCurveTo(268, 326, 256, 331);
    c.quadraticCurveTo(244, 326, 238, 306);
    c.closePath();
  }, '#3D342B', { line: 6 });

  // mouth line
  ctx.save();
  ctx.strokeStyle = '#5D4634';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(256, 330);
  ctx.quadraticCurveTo(255, 338, 243, 339);
  ctx.moveTo(256, 330);
  ctx.quadraticCurveTo(258, 338, 270, 339);
  ctx.stroke();
  ctx.restore();

  // blush
  ctx.save();
  ctx.fillStyle = 'rgba(191, 92, 64, .32)';
  ctx.beginPath();
  ctx.ellipse(204, 301, 14, 7, -0.08, 0, Math.PI * 2);
  ctx.ellipse(309, 301, 14, 7, 0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // little arms
  strokeFill(ctx, (c) => {
    c.moveTo(200, 411);
    c.bezierCurveTo(166, 431, 162, 466, 184, 478);
    c.bezierCurveTo(201, 488, 213, 468, 214, 442);
    c.closePath();
  }, FOX, { line: 9, shade: FOX_SHADE });
  strokeFill(ctx, (c) => {
    c.moveTo(307, 408);
    c.bezierCurveTo(343, 424, 355, 454, 339, 467);
    c.bezierCurveTo(324, 478, 309, 455, 301, 436);
    c.closePath();
  }, FOX, { line: 9, shade: FOX_SHADE });

  // satchel strap
  ctx.save();
  ctx.strokeStyle = CREAM;
  ctx.lineWidth = 20;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(217, 396);
  ctx.lineTo(327, 486);
  ctx.stroke();
  ctx.strokeStyle = GREEN;
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.moveTo(217, 396);
  ctx.lineTo(327, 486);
  ctx.stroke();
  ctx.restore();

  // satchel
  strokeFill(ctx, (c) => {
    roundRectPath(c, 302, 461, 85, 70, 15);
  }, GREEN, { line: 10, shade: GREEN_DARK });
  strokeFill(ctx, (c) => {
    roundRectPath(c, 310, 459, 69, 30, 9);
  }, '#4E7A5F', { line: 5 });
  ctx.save();
  ctx.fillStyle = C.brass;
  ctx.strokeStyle = '#866635';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(332, 484, 24, 20, 4);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = CREAM;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(320, 514);
  ctx.lineTo(365, 514);
  ctx.stroke();
  ctx.restore();

  // tiny map sticking from satchel
  strokeFill(ctx, (c) => {
    c.moveTo(314, 463);
    c.lineTo(304, 432);
    c.lineTo(335, 423);
    c.lineTo(344, 457);
    c.closePath();
  }, '#E7D1A2', { line: 5 });

  shadowMarks(ctx, 194, 605, 35, 3);
  paperFinish(ctx, 11);
}

function drawCat(ctx) {
  ctx.clearRect(0, 0, 512, 640);

  // 尾巴（右后方卷起）
  strokeFill(ctx, (c) => {
    c.moveTo(322, 486);
    c.bezierCurveTo(378, 506, 438, 480, 438, 424);
    c.bezierCurveTo(438, 384, 404, 358, 376, 374);
    c.bezierCurveTo(360, 384, 366, 408, 386, 412);
    c.bezierCurveTo(398, 416, 404, 432, 388, 448);
    c.bezierCurveTo(368, 466, 336, 458, 314, 450);
    c.closePath();
  }, CAT_FUR, { line: 12, shade: CAT_SHADE });

  // 后腿
  strokeFill(ctx, (c) => {
    roundRectPath(c, 286, 452, 48, 118, 22);
  }, CAT_SHADE, { line: 11 });
  strokeFill(ctx, (c) => {
    roundRectPath(c, 174, 454, 46, 112, 22);
  }, CAT_SHADE, { line: 11 });

  // 后爪
  strokeFill(ctx, (c) => {
    ellipsePath(c, 198, 568, 34, 20);
  }, CAT_SHADE, { line: 9 });
  strokeFill(ctx, (c) => {
    ellipsePath(c, 312, 570, 34, 20);
  }, CAT_SHADE, { line: 9 });

  // 身体（纤细但有胸口绒毛感）
  strokeFill(ctx, (c) => {
    c.moveTo(214, 346);
    c.bezierCurveTo(182, 378, 176, 452, 196, 512);
    c.bezierCurveTo(214, 550, 298, 552, 318, 512);
    c.bezierCurveTo(336, 454, 330, 378, 298, 346);
    c.closePath();
  }, CAT_FUR, { line: 13, shade: CAT_SHADE });

  // 胸口浅毛纹
  strokeFill(ctx, (c) => {
    c.moveTo(230, 372);
    c.quadraticCurveTo(256, 356, 282, 372);
    c.bezierCurveTo(288, 420, 282, 462, 256, 476);
    c.bezierCurveTo(230, 462, 224, 420, 230, 372);
    c.closePath();
  }, CAT_LIGHT, { line: 0, stroke: null, shade: null });

  // 胸口绒毛小笔触
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,.18)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i += 1) {
    ctx.beginPath();
    ctx.moveTo(236 + i * 7, 390 + i * 14);
    ctx.quadraticCurveTo(244 + i * 7, 400 + i * 14, 252 + i * 7, 392 + i * 14);
    ctx.stroke();
  }
  ctx.restore();

  // 前腿
  strokeFill(ctx, (c) => {
    roundRectPath(c, 204, 470, 42, 110, 20);
  }, CAT_FUR, { line: 11, shade: CAT_SHADE });
  strokeFill(ctx, (c) => {
    roundRectPath(c, 266, 470, 42, 110, 20);
  }, CAT_FUR, { line: 11, shade: CAT_SHADE });

  // 前爪
  strokeFill(ctx, (c) => {
    ellipsePath(c, 225, 582, 32, 19);
  }, CAT_SHADE, { line: 9 });
  strokeFill(ctx, (c) => {
    ellipsePath(c, 287, 582, 32, 19);
  }, CAT_SHADE, { line: 9 });

  // 大耳朵（外耳）
  strokeFill(ctx, (c) => {
    c.moveTo(172, 232);
    c.bezierCurveTo(146, 168, 128, 112, 122, 92);
    c.bezierCurveTo(166, 104, 214, 142, 238, 184);
    c.closePath();
  }, CAT_FUR, { line: 13, shade: CAT_SHADE });

  strokeFill(ctx, (c) => {
    c.moveTo(340, 232);
    c.bezierCurveTo(366, 168, 384, 112, 390, 92);
    c.bezierCurveTo(346, 104, 298, 142, 274, 184);
    c.closePath();
  }, CAT_FUR, { line: 13, shade: CAT_SHADE });

  // 耳朵内侧
  strokeFill(ctx, (c) => {
    c.moveTo(164, 206);
    c.bezierCurveTo(148, 160, 140, 126, 138, 114);
    c.bezierCurveTo(168, 128, 196, 156, 212, 184);
    c.closePath();
  }, CAT_INNER_EAR, { line: 5 });

  strokeFill(ctx, (c) => {
    c.moveTo(348, 206);
    c.bezierCurveTo(364, 160, 372, 126, 374, 114);
    c.bezierCurveTo(344, 128, 316, 156, 300, 184);
    c.closePath();
  }, CAT_INNER_EAR, { line: 5 });

  // 头
  strokeFill(ctx, (c) => {
    c.moveTo(162, 246);
    c.bezierCurveTo(164, 190, 206, 164, 256, 164);
    c.bezierCurveTo(308, 164, 348, 190, 350, 246);
    c.bezierCurveTo(350, 302, 314, 336, 256, 336);
    c.bezierCurveTo(198, 336, 162, 302, 162, 246);
    c.closePath();
  }, CAT_FUR, { line: 14, shade: CAT_SHADE });

  // 额头浅色纹
  strokeFill(ctx, (c) => {
    c.moveTo(230, 190);
    c.quadraticCurveTo(256, 176, 282, 190);
    c.quadraticCurveTo(270, 214, 256, 220);
    c.quadraticCurveTo(242, 214, 230, 190);
    c.closePath();
  }, CAT_LIGHT, { line: 0, stroke: null });

  // 口鼻浅色区
  strokeFill(ctx, (c) => {
    c.moveTo(210, 274);
    c.bezierCurveTo(224, 260, 244, 256, 256, 266);
    c.bezierCurveTo(268, 256, 288, 260, 302, 274);
    c.bezierCurveTo(310, 298, 288, 318, 256, 320);
    c.bezierCurveTo(224, 318, 202, 298, 210, 274);
    c.closePath();
  }, CAT_MUZZLE, { line: 0, stroke: null });

  // 黄绿大眼
  for (const cx of [208, 304]) {
    strokeFill(ctx, (c) => {
      ellipsePath(c, cx, 246, 25, 27);
    }, EYE_GREEN, { line: 6 });

    ctx.save();
    ctx.fillStyle = EYE_DARK;
    ctx.beginPath();
    ctx.ellipse(cx, 246, 9, 18, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255,255,255,.92)';
    ctx.beginPath();
    ctx.arc(cx - 7, 237, 4.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255,255,255,.55)';
    ctx.beginPath();
    ctx.arc(cx + 6, 255, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 鼻头
  strokeFill(ctx, (c) => {
    c.moveTo(242, 280);
    c.quadraticCurveTo(256, 272, 270, 280);
    c.quadraticCurveTo(266, 294, 256, 298);
    c.quadraticCurveTo(246, 294, 242, 280);
    c.closePath();
  }, '#2E2B2B', { line: 4 });

  // 嘴线
  ctx.save();
  ctx.strokeStyle = '#2A2525';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(256, 296);
  ctx.quadraticCurveTo(255, 306, 242, 306);
  ctx.moveTo(256, 296);
  ctx.quadraticCurveTo(257, 306, 270, 306);
  ctx.stroke();
  ctx.restore();

  // 胡须
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 246, 224, .72)';
  ctx.lineWidth = 1.8;
  ctx.lineCap = 'round';
  for (let i = -1; i <= 1; i += 1) {
    ctx.beginPath();
    ctx.moveTo(224, 286 + i * 5);
    ctx.lineTo(166, 278 + i * 11);
    ctx.moveTo(288, 286 + i * 5);
    ctx.lineTo(346, 278 + i * 11);
    ctx.stroke();
  }
  ctx.restore();

  shadowMarks(ctx, 190, 606, 36, 3);
  paperFinish(ctx, 88);
}


function drawRobin(ctx) {
  ctx.clearRect(0, 0, 512, 640);

  // tail
  strokeFill(ctx, (c) => {
    c.moveTo(225, 478);
    c.lineTo(166, 554);
    c.lineTo(209, 551);
    c.lineTo(256, 500);
    c.closePath();
  }, '#6F8F87', { line: 10, shade: '#4E6C64' });

  // legs
  ctx.save();
  ctx.strokeStyle = '#7A5338';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(226, 499);
  ctx.lineTo(217, 566);
  ctx.lineTo(197, 583);
  ctx.moveTo(280, 499);
  ctx.lineTo(285, 566);
  ctx.lineTo(308, 581);
  ctx.stroke();
  ctx.restore();

  // body
  strokeFill(ctx, (c) => {
    c.moveTo(257, 295);
    c.bezierCurveTo(181, 299, 162, 387, 186, 476);
    c.bezierCurveTo(199, 521, 234, 536, 270, 526);
    c.bezierCurveTo(331, 507, 351, 431, 330, 367);
    c.bezierCurveTo(315, 325, 292, 300, 257, 295);
    c.closePath();
  }, '#D98A64', { line: 13, shade: '#B96A4C' });

  // chest
  strokeFill(ctx, (c) => {
    c.moveTo(249, 332);
    c.bezierCurveTo(202, 359, 200, 445, 225, 493);
    c.bezierCurveTo(251, 521, 294, 504, 302, 463);
    c.bezierCurveTo(311, 412, 286, 352, 249, 332);
    c.closePath();
  }, '#F3DFB9', { line: 8, shade: '#E4CBA1' });

  // head
  strokeFill(ctx, (c) => {
    ellipsePath(c, 268, 229, 84, 79);
  }, '#D98A64', { line: 12, shade: '#B96A4C' });
  strokeFill(ctx, (c) => {
    c.moveTo(202, 215);
    c.bezierCurveTo(211, 161, 261, 142, 301, 161);
    c.bezierCurveTo(319, 170, 330, 189, 332, 211);
    c.bezierCurveTo(295, 186, 238, 187, 202, 215);
    c.closePath();
  }, '#527F7B', { line: 10, shade: '#315A57' });

  // cap brim
  strokeFill(ctx, (c) => {
    c.moveTo(199, 214);
    c.quadraticCurveTo(261, 215, 329, 207);
    c.quadraticCurveTo(310, 239, 261, 238);
    c.quadraticCurveTo(218, 234, 199, 214);
    c.closePath();
  }, '#3D6864', { line: 7 });

  // face patch
  strokeFill(ctx, (c) => {
    c.moveTo(219, 220);
    c.bezierCurveTo(225, 248, 253, 262, 279, 260);
    c.bezierCurveTo(322, 256, 336, 219, 323, 195);
    c.bezierCurveTo(301, 176, 250, 177, 219, 220);
    c.closePath();
  }, '#F3DFB9', { line: 5, stroke: null });

  // beak
  strokeFill(ctx, (c) => {
    c.moveTo(322, 239);
    c.lineTo(379, 260);
    c.lineTo(324, 276);
    c.quadraticCurveTo(308, 258, 322, 239);
    c.closePath();
  }, '#DF9D49', { line: 7 });

  addEyes(ctx, 278, 218, 59, 8.5);

  // wing
  strokeFill(ctx, (c) => {
    c.moveTo(331, 331);
    c.bezierCurveTo(369, 360, 388, 425, 368, 465);
    c.bezierCurveTo(347, 481, 318, 466, 312, 435);
    c.bezierCurveTo(306, 394, 313, 352, 331, 331);
    c.closePath();
  }, '#6D9186', { line: 10, shade: '#4D6D65' });

  // scarf
  strokeFill(ctx, (c) => {
    c.moveTo(207, 309);
    c.quadraticCurveTo(259, 338, 308, 307);
    c.lineTo(315, 337);
    c.quadraticCurveTo(254, 367, 200, 337);
    c.closePath();
  }, '#A9583F', { line: 8 });
  strokeFill(ctx, (c) => {
    c.moveTo(297, 325);
    c.lineTo(329, 361);
    c.lineTo(307, 388);
    c.lineTo(282, 344);
    c.closePath();
  }, '#954A35', { line: 6 });

  // post bag
  strokeFill(ctx, (c) => {
    roundRectPath(c, 303, 426, 86, 67, 13);
  }, '#BE7D49', { line: 9, shade: '#8F5A35' });
  strokeFill(ctx, (c) => {
    roundRectPath(c, 311, 423, 69, 24, 7);
  }, '#D49B61', { line: 4 });
  ctx.save();
  ctx.strokeStyle = '#F3DFB9';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(269, 398, 29, Math.PI * 1.05, Math.PI * 1.72);
  ctx.stroke();
  ctx.restore();
  strokeFill(ctx, (c) => {
    roundRectPath(c, 334, 447, 25, 23, 3);
  }, '#F1DCB5', { line: 4 });

  // letter
  strokeFill(ctx, (c) => {
    c.moveTo(337, 427);
    c.lineTo(351, 401);
    c.lineTo(376, 413);
    c.lineTo(361, 440);
    c.closePath();
  }, '#F2E0BC', { line: 4 });
  ctx.save();
  ctx.strokeStyle = '#B2916E';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(351, 401);
  ctx.lineTo(363, 422);
  ctx.lineTo(376, 413);
  ctx.stroke();
  ctx.restore();

  shadowMarks(ctx, 205, 597, 36, 3);
  paperFinish(ctx, 22);
}

function drawHeron(ctx) {
  ctx.clearRect(0, 0, 512, 640);

  // legs
  ctx.save();
  ctx.strokeStyle = '#D8A34D';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(222, 433);
  ctx.lineTo(208, 562);
  ctx.lineTo(176, 589);
  ctx.moveTo(281, 433);
  ctx.lineTo(292, 562);
  ctx.lineTo(329, 589);
  ctx.stroke();
  ctx.restore();

  // body
  strokeFill(ctx, (c) => {
    c.moveTo(240, 295);
    c.bezierCurveTo(171, 311, 151, 386, 180, 441);
    c.bezierCurveTo(205, 487, 276, 483, 313, 446);
    c.bezierCurveTo(350, 407, 333, 326, 296, 303);
    c.closePath();
  }, '#83A7A1', { line: 12, shade: '#648B84' });

  // belly
  strokeFill(ctx, (c) => {
    c.moveTo(237, 330);
    c.bezierCurveTo(195, 357, 195, 431, 226, 459);
    c.bezierCurveTo(251, 477, 286, 456, 293, 426);
    c.bezierCurveTo(303, 381, 280, 341, 237, 330);
    c.closePath();
  }, '#EFDBB4', { line: 8, shade: '#E2C79E' });

  // wing
  strokeFill(ctx, (c) => {
    c.moveTo(288, 326);
    c.bezierCurveTo(344, 352, 355, 413, 315, 446);
    c.bezierCurveTo(301, 457, 283, 445, 287, 423);
    c.bezierCurveTo(302, 388, 289, 350, 288, 326);
    c.closePath();
  }, '#6E958E', { line: 9, shade: '#547A74' });

  // neck
  strokeFill(ctx, (c) => {
    c.moveTo(284, 307);
    c.bezierCurveTo(281, 258, 281, 218, 291, 185);
    c.bezierCurveTo(301, 164, 330, 163, 338, 186);
    c.bezierCurveTo(352, 230, 334, 276, 322, 318);
    c.closePath();
  }, '#91AFA6', { line: 11, shade: '#70928C' });

  // head
  strokeFill(ctx, (c) => {
    ellipsePath(c, 309, 157, 56, 47);
  }, '#9BB9AE', { line: 10, shade: '#7B9D95' });

  // crest
  strokeFill(ctx, (c) => {
    c.moveTo(274, 128);
    c.quadraticCurveTo(240, 90, 262, 75);
    c.quadraticCurveTo(290, 95, 302, 121);
    c.closePath();
  }, '#4D706A', { line: 8 });

  // beak
  strokeFill(ctx, (c) => {
    c.moveTo(352, 148);
    c.lineTo(436, 171);
    c.lineTo(352, 183);
    c.quadraticCurveTo(340, 166, 352, 148);
    c.closePath();
  }, '#DEA14E', { line: 7 });
  ctx.save();
  ctx.strokeStyle = 'rgba(80,60,29,.4)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(365, 160);
  ctx.lineTo(413, 167);
  ctx.stroke();
  ctx.restore();

  addEyes(ctx, 326, 149, 34, 6.5);

  // scarf
  strokeFill(ctx, (c) => {
    c.moveTo(278, 281);
    c.quadraticCurveTo(300, 301, 324, 284);
    c.lineTo(330, 307);
    c.quadraticCurveTo(299, 325, 271, 306);
    c.closePath();
  }, '#A9523B', { line: 7 });
  strokeFill(ctx, (c) => {
    c.moveTo(308, 299);
    c.lineTo(342, 331);
    c.lineTo(325, 353);
    c.lineTo(294, 319);
    c.closePath();
  }, '#94452F', { line: 6 });

  // satchel of letters
  strokeFill(ctx, (c) => {
    roundRectPath(c, 292, 393, 81, 59, 11);
  }, '#B67A46', { line: 9, shade: '#8B5A33' });
  strokeFill(ctx, (c) => {
    c.moveTo(300, 393);
    c.quadraticCurveTo(332, 417, 369, 393);
    c.lineTo(369, 414);
    c.quadraticCurveTo(333, 438, 300, 414);
    c.closePath();
  }, '#D8A269', { line: 4 });
  strokeFill(ctx, (c) => {
    c.moveTo(337, 414);
    c.lineTo(362, 407);
    c.lineTo(367, 432);
    c.lineTo(342, 438);
    c.closePath();
  }, '#EDD9B5', { line: 3 });

  // red thread around beak floss
  ctx.save();
  ctx.strokeStyle = '#B14F3A';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(349, 186);
  ctx.bezierCurveTo(333, 209, 366, 219, 351, 238);
  ctx.stroke();
  ctx.restore();

  shadowMarks(ctx, 177, 605, 37, 3);
  paperFinish(ctx, 33);
}

function drawOwl(ctx) {
  ctx.clearRect(0, 0, 512, 640);

  // branch/perch?
  strokeFill(ctx, (c) => {
    c.moveTo(133, 553);
    c.bezierCurveTo(204, 569, 309, 557, 391, 575);
    c.lineTo(385, 596);
    c.bezierCurveTo(298, 588, 206, 592, 126, 579);
    c.closePath();
  }, '#815434', { line: 6 });

  // body
  strokeFill(ctx, (c) => {
    c.moveTo(258, 215);
    c.bezierCurveTo(174, 222, 145, 329, 166, 445);
    c.bezierCurveTo(180, 524, 231, 548, 267, 541);
    c.bezierCurveTo(338, 543, 365, 456, 343, 346);
    c.bezierCurveTo(327, 261, 300, 221, 258, 215);
    c.closePath();
  }, '#9B7653', { line: 13, shade: '#7D5A3F' });

  // belly feather layers
  for (let i = 0; i < 4; i += 1) {
    strokeFill(ctx, (c) => {
      c.moveTo(204, 355 + i * 39);
      c.quadraticCurveTo(258, 338 + i * 39, 311, 357 + i * 39);
      c.quadraticCurveTo(290, 382 + i * 39, 258, 388 + i * 39);
      c.quadraticCurveTo(225, 382 + i * 39, 204, 355 + i * 39);
      c.closePath();
    }, i % 2 ? '#E5D0A8' : '#EFDDBB', { line: 4, stroke: null });
  }

  // wings
  strokeFill(ctx, (c) => {
    c.moveTo(184, 304);
    c.bezierCurveTo(138, 359, 141, 460, 190, 497);
    c.bezierCurveTo(215, 512, 233, 482, 221, 448);
    c.bezierCurveTo(201, 405, 198, 338, 184, 304);
    c.closePath();
  }, '#775A40', { line: 9, shade: '#5C4532' });
  strokeFill(ctx, (c) => {
    c.moveTo(331, 303);
    c.bezierCurveTo(373, 359, 375, 460, 328, 497);
    c.bezierCurveTo(306, 513, 286, 483, 299, 447);
    c.bezierCurveTo(317, 405, 322, 338, 331, 303);
    c.closePath();
  }, '#775A40', { line: 9, shade: '#5C4532' });

  // head tufts
  strokeFill(ctx, (c) => {
    trianglePath(c, 180, 241, 155, 188, 229, 216);
  }, '#8B6847', { line: 9 });
  strokeFill(ctx, (c) => {
    trianglePath(c, 327, 237, 359, 187, 373, 238);
  }, '#8B6847', { line: 9 });

  // facial discs
  strokeFill(ctx, (c) => {
    c.moveTo(180, 230);
    c.bezierCurveTo(186, 186, 234, 179, 256, 204);
    c.bezierCurveTo(280, 179, 330, 186, 334, 231);
    c.bezierCurveTo(335, 278, 303, 301, 257, 301);
    c.bezierCurveTo(208, 302, 178, 278, 180, 230);
    c.closePath();
  }, '#EDDBB6', { line: 10 });

  // large eyes
  for (const cx of [222, 293]) {
    strokeFill(ctx, (c) => {
      ellipsePath(c, cx, 242, 31, 35);
    }, '#E8D5AE', { line: 5 });
    ctx.save();
    ctx.fillStyle = '#3B372A';
    ctx.beginPath();
    ctx.arc(cx, 244, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#D8A05A';
    ctx.beginPath();
    ctx.arc(cx, 244, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2F2B22';
    ctx.beginPath();
    ctx.arc(cx, 244, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.95)';
    ctx.beginPath();
    ctx.arc(cx - 7, 236, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // glasses
  ctx.save();
  ctx.strokeStyle = '#9C7A45';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(221, 242, 35, 0, Math.PI * 2);
  ctx.arc(294, 242, 35, 0, Math.PI * 2);
  ctx.moveTo(256, 242);
  ctx.lineTo(259, 242);
  ctx.moveTo(186, 238);
  ctx.lineTo(172, 233);
  ctx.moveTo(329, 238);
  ctx.lineTo(344, 233);
  ctx.stroke();
  ctx.restore();

  // beak
  strokeFill(ctx, (c) => {
    c.moveTo(244, 267);
    c.lineTo(269, 267);
    c.lineTo(256, 293);
    c.closePath();
  }, '#D49443', { line: 5 });

  // scholar cap
  strokeFill(ctx, (c) => {
    c.moveTo(201, 186);
    c.quadraticCurveTo(255, 139, 313, 183);
    c.lineTo(306, 201);
    c.quadraticCurveTo(254, 173, 209, 201);
    c.closePath();
  }, '#4F5D46', { line: 8 });
  strokeFill(ctx, (c) => {
    c.moveTo(306, 185);
    c.lineTo(339, 197);
    c.lineTo(325, 206);
    c.lineTo(303, 200);
    c.closePath();
  }, '#3E4B37', { line: 4 });

  // bow tie
  strokeFill(ctx, (c) => {
    trianglePath(c, 256, 312, 224, 294, 226, 332);
    trianglePath(c, 256, 312, 291, 294, 288, 332);
  }, '#A9553E', { line: 5 });

  // book in wings
  strokeFill(ctx, (c) => {
    c.moveTo(303, 445);
    c.lineTo(386, 424);
    c.lineTo(413, 472);
    c.lineTo(329, 494);
    c.closePath();
  }, '#B96345', { line: 7 });
  strokeFill(ctx, (c) => {
    c.moveTo(314, 451);
    c.lineTo(397, 433);
    c.lineTo(400, 439);
    c.lineTo(317, 458);
    c.closePath();
  }, '#F2E0BC', { line: 3 });
  strokeFill(ctx, (c) => {
    c.moveTo(322, 463);
    c.lineTo(390, 448);
    c.lineTo(393, 455);
    c.lineTo(325, 470);
    c.closePath();
  }, '#EAD7B0', { line: 3 });

  shadowMarks(ctx, 181, 611, 38, 3);
  paperFinish(ctx, 44);
}

function drawMouse(ctx) {
  ctx.clearRect(0, 0, 512, 640);

  // tail
  ctx.save();
  ctx.strokeStyle = CREAM;
  ctx.lineWidth = 15;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(335, 500);
  ctx.bezierCurveTo(409, 519, 423, 454, 384, 429);
  ctx.stroke();
  ctx.strokeStyle = '#B38A62';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(335, 500);
  ctx.bezierCurveTo(409, 519, 423, 454, 384, 429);
  ctx.stroke();
  ctx.restore();

  // feet
  strokeFill(ctx, (c) => {
    ellipsePath(c, 215, 568, 35, 19, -0.2);
  }, '#D1A276', { line: 7 });
  strokeFill(ctx, (c) => {
    ellipsePath(c, 295, 568, 35, 19, 0.2);
  }, '#D1A276', { line: 7 });

  // body
  strokeFill(ctx, (c) => {
    c.moveTo(258, 313);
    c.bezierCurveTo(196, 321, 176, 412, 188, 505);
    c.bezierCurveTo(196, 545, 227, 557, 258, 555);
    c.bezierCurveTo(297, 557, 328, 541, 331, 498);
    c.bezierCurveTo(340, 413, 319, 326, 258, 313);
    c.closePath();
  }, '#B88D66', { line: 12, shade: '#9B7250' });

  // belly
  strokeFill(ctx, (c) => {
    c.moveTo(233, 356);
    c.bezierCurveTo(204, 396, 209, 482, 239, 509);
    c.bezierCurveTo(258, 522, 287, 512, 295, 483);
    c.bezierCurveTo(304, 439, 291, 381, 260, 357);
    c.closePath();
  }, '#EED9B2', { line: 7, shade: '#E0C79F' });

  // ears
  strokeFill(ctx, (c) => {
    ellipsePath(c, 193, 258, 61, 73, -0.27);
  }, '#C19770', { line: 11, shade: '#A47A57' });
  strokeFill(ctx, (c) => {
    ellipsePath(c, 323, 255, 59, 71, 0.27);
  }, '#C19770', { line: 11, shade: '#A47A57' });
  strokeFill(ctx, (c) => {
    ellipsePath(c, 195, 259, 34, 44, -0.27);
  }, '#D9AC84', { line: 4 });
  strokeFill(ctx, (c) => {
    ellipsePath(c, 322, 256, 33, 43, 0.27);
  }, '#D9AC84', { line: 4 });

  // head
  strokeFill(ctx, (c) => {
    c.moveTo(181, 286);
    c.bezierCurveTo(181, 231, 218, 206, 258, 206);
    c.bezierCurveTo(302, 206, 336, 233, 336, 287);
    c.bezierCurveTo(334, 335, 301, 361, 258, 361);
    c.bezierCurveTo(213, 361, 184, 334, 181, 286);
    c.closePath();
  }, '#C79B73', { line: 12, shade: '#A67B57' });

  // face light
  strokeFill(ctx, (c) => {
    c.moveTo(221, 267);
    c.bezierCurveTo(221, 310, 249, 336, 276, 325);
    c.bezierCurveTo(299, 307, 296, 264, 275, 251);
    c.bezierCurveTo(251, 242, 227, 248, 221, 267);
    c.closePath();
  }, '#EDD6AF', { line: 4, stroke: null });

  // goggles on forehead
  ctx.save();
  ctx.strokeStyle = '#86613B';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(228, 228, 29, 0, Math.PI * 2);
  ctx.arc(285, 225, 29, 0, Math.PI * 2);
  ctx.moveTo(256, 226);
  ctx.lineTo(257, 226);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(197, 224, 218, .65)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(228, 228, 25, 0, Math.PI * 2);
  ctx.arc(285, 225, 25, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  addEyes(ctx, 260, 279, 54, 7.5);

  // nose
  strokeFill(ctx, (c) => {
    ellipsePath(c, 259, 305, 16, 12);
  }, '#B66053', { line: 5 });

  // whiskers
  ctx.save();
  ctx.strokeStyle = 'rgba(78, 62, 43, .55)';
  ctx.lineWidth = 1.5;
  ctx.lineCap = 'round';
  for (let i = -1; i <= 1; i += 1) {
    ctx.beginPath();
    ctx.moveTo(223, 311 + i * 4);
    ctx.lineTo(178, 298 + i * 12);
    ctx.moveTo(294, 311 + i * 4);
    ctx.lineTo(339, 298 + i * 12);
    ctx.stroke();
  }
  ctx.restore();

  // scarf
  strokeFill(ctx, (c) => {
    c.moveTo(197, 339);
    c.quadraticCurveTo(258, 369, 321, 338);
    c.lineTo(327, 363);
    c.quadraticCurveTo(258, 394, 191, 364);
    c.closePath();
  }, '#B65C3F', { line: 8 });
  strokeFill(ctx, (c) => {
    c.moveTo(308, 357);
    c.lineTo(334, 386);
    c.lineTo(313, 407);
    c.lineTo(290, 374);
    c.closePath();
  }, '#9C4A32', { line: 5 });

  // overalls
  strokeFill(ctx, (c) => {
    c.moveTo(213, 390);
    c.lineTo(301, 390);
    c.lineTo(315, 525);
    c.quadraticCurveTo(258, 546, 203, 522);
    c.closePath();
  }, '#5F7C69', { line: 8, shade: '#496252' });
  ctx.save();
  ctx.strokeStyle = CREAM;
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(215, 393);
  ctx.lineTo(230, 356);
  ctx.moveTo(300, 393);
  ctx.lineTo(289, 356);
  ctx.stroke();
  ctx.strokeStyle = '#4B6657';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(215, 393);
  ctx.lineTo(230, 356);
  ctx.moveTo(300, 393);
  ctx.lineTo(289, 356);
  ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.fillStyle = '#D3A35E';
  ctx.beginPath();
  ctx.arc(228, 404, 5, 0, Math.PI * 2);
  ctx.arc(292, 404, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  strokeFill(ctx, (c) => {
    roundRectPath(c, 231, 430, 56, 43, 4);
  }, '#4B6657', { line: 4 });

  // wrench
  ctx.save();
  ctx.translate(349, 434);
  ctx.rotate(0.35);
  ctx.strokeStyle = CREAM;
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-22, 52);
  ctx.lineTo(24, -30);
  ctx.stroke();
  ctx.strokeStyle = '#A27E52';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(-22, 52);
  ctx.lineTo(24, -30);
  ctx.stroke();
  ctx.strokeStyle = '#A27E52';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(28, -37, 12, 0.3, Math.PI * 1.7);
  ctx.stroke();
  ctx.restore();

  shadowMarks(ctx, 195, 612, 37, 3);
  paperFinish(ctx, 55);
}

function drawGull(ctx) {
  ctx.clearRect(0, 0, 512, 640);

  // legs
  ctx.save();
  ctx.strokeStyle = '#C98245';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(229, 487);
  ctx.lineTo(219, 561);
  ctx.lineTo(197, 581);
  ctx.moveTo(286, 487);
  ctx.lineTo(297, 561);
  ctx.lineTo(321, 581);
  ctx.stroke();
  ctx.restore();

  // tail
  strokeFill(ctx, (c) => {
    c.moveTo(237, 450);
    c.lineTo(190, 525);
    c.lineTo(245, 510);
    c.lineTo(281, 460);
    c.closePath();
  }, '#CAD5CB', { line: 9, shade: '#A9B8AE' });

  // body
  strokeFill(ctx, (c) => {
    c.moveTo(258, 285);
    c.bezierCurveTo(185, 299, 157, 388, 184, 466);
    c.bezierCurveTo(205, 526, 278, 544, 325, 497);
    c.bezierCurveTo(376, 443, 346, 328, 298, 293);
    c.closePath();
  }, '#F1E6CC', { line: 12, shade: '#DDCFB0' });

  // wing
  strokeFill(ctx, (c) => {
    c.moveTo(305, 314);
    c.bezierCurveTo(368, 342, 388, 428, 338, 468);
    c.bezierCurveTo(316, 485, 290, 466, 298, 436);
    c.bezierCurveTo(312, 389, 299, 345, 305, 314);
    c.closePath();
  }, '#9EAAA0', { line: 9, shade: '#7D8B80' });
  ctx.save();
  ctx.strokeStyle = 'rgba(243, 231, 205, .55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(318, 358);
  ctx.quadraticCurveTo(349, 392, 330, 433);
  ctx.stroke();
  ctx.restore();

  // head
  strokeFill(ctx, (c) => {
    c.moveTo(195, 224);
    c.bezierCurveTo(204, 164, 256, 146, 302, 166);
    c.bezierCurveTo(344, 185, 353, 239, 327, 274);
    c.bezierCurveTo(301, 309, 238, 302, 212, 274);
    c.bezierCurveTo(197, 257, 192, 240, 195, 224);
    c.closePath();
  }, '#F4E9D0', { line: 12, shade: '#DFD2B4' });

  // beak
  strokeFill(ctx, (c) => {
    c.moveTo(322, 221);
    c.lineTo(395, 251);
    c.lineTo(321, 270);
    c.quadraticCurveTo(305, 246, 322, 221);
    c.closePath();
  }, '#E1A044', { line: 7 });
  strokeFill(ctx, (c) => {
    c.moveTo(327, 255);
    c.lineTo(378, 251);
    c.lineTo(322, 270);
    c.closePath();
  }, '#C67F36', { line: 3 });

  addEyes(ctx, 290, 218, 52, 8);

  // captain hat
  strokeFill(ctx, (c) => {
    c.moveTo(211, 174);
    c.quadraticCurveTo(260, 148, 311, 176);
    c.lineTo(307, 207);
    c.quadraticCurveTo(255, 182, 216, 204);
    c.closePath();
  }, '#3E5F59', { line: 8 });
  strokeFill(ctx, (c) => {
    c.moveTo(207, 192);
    c.quadraticCurveTo(256, 175, 331, 193);
    c.quadraticCurveTo(297, 219, 240, 218);
    c.quadraticCurveTo(220, 207, 207, 192);
    c.closePath();
  }, '#34524D', { line: 5 });
  ctx.save();
  ctx.fillStyle = '#D5A158';
  ctx.beginPath();
  ctx.arc(260, 192, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // red striped scarf
  strokeFill(ctx, (c) => {
    c.moveTo(207, 289);
    c.quadraticCurveTo(255, 318, 311, 288);
    c.lineTo(318, 317);
    c.quadraticCurveTo(255, 347, 198, 319);
    c.closePath();
  }, '#C9B18D', { line: 8 });
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = '#A94D37';
  for (let i = 0; i < 4; i += 1) {
    ctx.fillRect(200 + i * 28, 285, 12, 40);
  }
  ctx.restore();
  strokeFill(ctx, (c) => {
    c.moveTo(298, 312);
    c.lineTo(327, 352);
    c.lineTo(305, 376);
    c.lineTo(278, 331);
    c.closePath();
  }, '#A94D37', { line: 6 });

  // lantern
  strokeFill(ctx, (c) => {
    c.moveTo(153, 437);
    c.lineTo(192, 429);
    c.lineTo(204, 499);
    c.lineTo(161, 506);
    c.closePath();
  }, '#B75A3E', { line: 8 });
  ctx.save();
  ctx.fillStyle = '#F2C77B';
  ctx.globalAlpha = 0.9;
  ctx.beginPath();
  ctx.roundRect(170, 448, 25, 37, 4);
  ctx.fill();
  ctx.strokeStyle = '#8C5A35';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(159, 439);
  ctx.quadraticCurveTo(175, 417, 190, 433);
  ctx.stroke();
  ctx.restore();

  // little wing holding lantern
  strokeFill(ctx, (c) => {
    c.moveTo(210, 386);
    c.bezierCurveTo(183, 405, 170, 442, 188, 451);
    c.quadraticCurveTo(207, 450, 222, 428);
    c.closePath();
  }, '#DED0B3', { line: 8 });

  shadowMarks(ctx, 196, 606, 36, 3);
  paperFinish(ctx, 66);
}

const DRAWERS = {
  fox: drawFox,
  robin: drawRobin,
  heron: drawHeron,
  owl: drawOwl,
  mouse: drawMouse,
  gull: drawGull,
  cat: drawCat,
};

const textureCache = new Map();

// 角色纹理分辨率：原始 512 × 640 的 3 倍
const CHARACTER_TEX_SCALE = 3;

function createHighQualityTexture(canvas) {
  const texture = canvasTexture(canvas);

  // 正确的颜色空间
  texture.colorSpace = THREE.SRGBColorSpace;

  // 高清过滤
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;

  // 斜视角纹理过滤
  texture.anisotropy = 4;

  texture.needsUpdate = true;
  return texture;
}

// 在高分辨率 Canvas 上绘制原有 512 × 640 角色
function createHighResCharacterTexture(draw) {
  const scale = CHARACTER_TEX_SCALE;

  const canvas = makeCanvas(
    512 * scale,
    640 * scale
  );

  const ctx = canvas.getContext('2d');

  // 所有原来的绘图坐标自动放大
  ctx.scale(scale, scale);

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  draw(ctx);

  return createHighQualityTexture(canvas);
}

export function getCharacterTexture(type) {
  if (textureCache.has(type)) {
    return textureCache.get(type);
  }

  const draw = DRAWERS[type] || drawFox;

  const texture = createHighResCharacterTexture(draw);

  textureCache.set(type, texture);

  return texture;
}

export function makeCharacter(type, { width = 1.1, height = 1.4, shadow = true } = {}) {
  const group = new THREE.Group();
  const texture = getCharacterTexture(type);
  const material = new THREE.MeshStandardMaterial({
    map: texture,
    transparent: true,
    alphaTest: 0.06,
    roughness: 0.94,
    metalness: 0,
    side: THREE.DoubleSide,
    depthWrite: true,
  });
  const back = new THREE.Mesh(
    new THREE.PlaneGeometry(width * 1.035, height * 1.035),
    new THREE.MeshStandardMaterial({
      map: texture,
      transparent: true,
      alphaTest: 0.34,
      color: '#D9C49C',
      roughness: 1,
      side: THREE.DoubleSide,
    }),
  );
  back.position.set(0, height / 2 + 0.012, -0.025);
  back.castShadow = false;
  group.add(back);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
  mesh.position.set(0, height / 2 + 0.036, 0.015);
  mesh.castShadow = true;
  mesh.receiveShadow = false;
  group.add(mesh);
  if (shadow) {
    const shadowMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(width * 1.15, width * 0.34),
      new THREE.MeshBasicMaterial({
        color: '#425037',
        transparent: true,
        opacity: 0.15,
        depthWrite: false,
      }),
    );
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.y = 0.008;
    shadowMesh.position.z = 0.04;
    shadowMesh.renderOrder = -1;
    group.add(shadowMesh);
  }
  group.userData.character = { mesh, back, width, height, phase: Math.random() * 10 };
  return group;
}

export function makeGuide(type, name) {
  const group = makeCharacter(type, { width: type === 'heron' ? 1.04 : 0.92, height: type === 'heron' ? 1.34 : 1.18 });
  group.userData.characterName = name;
  return group;
}

/* =========================================================
   五只猫配置
   ========================================================= */
export const CAT_SPECS = {
  sanxiaozhi: {
    key: 'sanxiaozhi',
    name: '三小只',
    role: '我的喵 · 点火者',
    imageUrl: './assets/cats/sanxiaozhi.png',
    fur: '#F7ECD8', shade: '#D8C29E', light: '#FFFDF6',
    ear: '#E8B9AA', eye: '#E8C15A', eyeDark: '#2B2620',
    muzzle: '#FFF9EE', accent: '#F4B85A', prop: 'match',
    width: 1.20, height: 1.54,
    frameWidth: 1.08, // 合照：装进相框摆在桌上，不做纸偶
  },
  heitang: {
    key: 'heitang',
    name: '黑糖',
    role: '黑糖',
    imageUrl: './assets/cats/heitang.png',
    fur: '#E99B52', shade: '#C97532', light: '#F8BE7E',
    ear: '#D97C66', eye: '#9BD16F', eyeDark: '#2B291F',
    muzzle: '#F7E6C4', accent: '#FFCF86', prop: 'lantern',
    width: 1.22, height: 1.50,
  },
  bobo: {
    key: 'bobo',
    name: 'bobo',
    role: 'bobo',
    imageUrl: './assets/cats/bobo.png',
    fur: '#5B5656', shade: '#3F3B3B', light: '#777070',
    ear: '#B18B7E', eye: '#E4D36B', eyeDark: '#262322',
    muzzle: '#4A4646', accent: '#FFE089', prop: 'star',
    width: 1.18, height: 1.62,
    trimThinStrokes: true,
  },
  buding: {
    key: 'buding',
    name: 'buding',
    role: 'buding',
    imageUrl: './assets/cats/buding.png',
    fur: '#F8F2E8', shade: '#DBCDB7', light: '#FFFFFF',
    ear: '#E9B8A8', eye: '#8CC5D8', eyeDark: '#262A30',
    muzzle: '#FFFFFF', accent: '#E87468', prop: 'scarf',
    width: 1.22, height: 1.44,
  },
  xianbei: {
    key: 'xianbei',
    name: 'xianbei',
    role: 'xianbei',
    imageUrl: './assets/cats/xianbei.png',
    fur: '#F5E7CF', shade: '#D8C3A0', light: '#FFF8EA',
    ear: '#E8A794', eye: '#D9B64E', eyeDark: '#2A261E',
    muzzle: '#FFF9EE', accent: '#F08A7D', prop: 'sparkler',
    width: 1.22, height: 1.56,
  },
};

export const CAT_ORDER = ['heitang', 'bobo', 'buding', 'sanxiaozhi', 'xianbei'];

/* =========================================================
   无图兜底：按猫特征画水彩纸偶
   ========================================================= */
function drawCatVariant(ctx, spec) {
  ctx.clearRect(0, 0, 512, 640);

  const fur = spec.fur;
  const shade = spec.shade;
  const light = spec.light;
  const ear = spec.ear;
  const eye = spec.eye;
  const eyeDark = spec.eyeDark;
  const muzzle = spec.muzzle;

  // 尾巴
  strokeFill(ctx, (c) => {
    c.moveTo(318, 474);
    c.bezierCurveTo(384, 500, 438, 462, 424, 408);
    c.bezierCurveTo(414, 372, 382, 358, 362, 378);
    c.bezierCurveTo(380, 392, 392, 424, 370, 444);
    c.bezierCurveTo(348, 462, 326, 452, 308, 444);
    c.closePath();
  }, fur, { line: 12, shade });

  // 后腿与身体
  strokeFill(ctx, (c) => {
    roundRectPath(c, 286, 446, 46, 118, 22);
  }, shade, { line: 10 });
  strokeFill(ctx, (c) => {
    roundRectPath(c, 178, 446, 46, 118, 22);
  }, shade, { line: 10 });

  strokeFill(ctx, (c) => {
    c.moveTo(212, 342);
    c.bezierCurveTo(180, 376, 176, 448, 196, 506);
    c.bezierCurveTo(214, 544, 298, 548, 318, 506);
    c.bezierCurveTo(336, 448, 330, 376, 298, 342);
    c.closePath();
  }, fur, { line: 13, shade });

  // 胸口浅毛
  strokeFill(ctx, (c) => {
    c.moveTo(228, 368);
    c.quadraticCurveTo(256, 352, 284, 368);
    c.bezierCurveTo(290, 420, 282, 464, 256, 478);
    c.bezierCurveTo(230, 464, 222, 420, 228, 368);
    c.closePath();
  }, light, { line: 0, stroke: null });

  // 前腿
  strokeFill(ctx, (c) => {
    roundRectPath(c, 204, 466, 42, 114, 20);
  }, fur, { line: 10, shade });
  strokeFill(ctx, (c) => {
    roundRectPath(c, 266, 466, 42, 114, 20);
  }, fur, { line: 10, shade });

  // 爪
  strokeFill(ctx, (c) => ellipsePath(c, 224, 584, 32, 18), shade, { line: 8 });
  strokeFill(ctx, (c) => ellipsePath(c, 288, 584, 32, 18), shade, { line: 8 });

  // 耳朵
  strokeFill(ctx, (c) => {
    c.moveTo(174, 232);
    c.bezierCurveTo(146, 166, 128, 108, 122, 88);
    c.bezierCurveTo(166, 102, 214, 140, 238, 184);
    c.closePath();
  }, fur, { line: 13, shade });

  strokeFill(ctx, (c) => {
    c.moveTo(338, 232);
    c.bezierCurveTo(366, 166, 384, 108, 390, 88);
    c.bezierCurveTo(346, 102, 298, 140, 274, 184);
    c.closePath();
  }, fur, { line: 13, shade });

  strokeFill(ctx, (c) => {
    c.moveTo(166, 204);
    c.bezierCurveTo(150, 160, 142, 124, 140, 112);
    c.bezierCurveTo(168, 126, 196, 154, 212, 182);
    c.closePath();
  }, ear, { line: 5 });

  strokeFill(ctx, (c) => {
    c.moveTo(346, 204);
    c.bezierCurveTo(362, 160, 370, 124, 372, 112);
    c.bezierCurveTo(344, 126, 316, 154, 300, 182);
    c.closePath();
  }, ear, { line: 5 });

  // 头
  strokeFill(ctx, (c) => {
    c.moveTo(162, 246);
    c.bezierCurveTo(164, 190, 206, 164, 256, 164);
    c.bezierCurveTo(308, 164, 348, 190, 350, 246);
    c.bezierCurveTo(350, 302, 314, 336, 256, 336);
    c.bezierCurveTo(198, 336, 162, 302, 162, 246);
    c.closePath();
  }, fur, { line: 14, shade });

  // 口鼻
  strokeFill(ctx, (c) => {
    c.moveTo(210, 274);
    c.bezierCurveTo(224, 260, 244, 256, 256, 266);
    c.bezierCurveTo(268, 256, 288, 260, 302, 274);
    c.bezierCurveTo(310, 298, 288, 318, 256, 320);
    c.bezierCurveTo(224, 318, 202, 298, 210, 274);
    c.closePath();
  }, muzzle, { line: 0, stroke: null });

  // 眼睛
  for (const cx of [208, 304]) {
    strokeFill(ctx, (c) => ellipsePath(c, cx, 246, 24, 27), eye, { line: 6 });
    ctx.save();
    ctx.fillStyle = eyeDark;
    ctx.beginPath();
    ctx.ellipse(cx, 246, 9, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.92)';
    ctx.beginPath();
    ctx.arc(cx - 7, 237, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 鼻子嘴
  strokeFill(ctx, (c) => {
    c.moveTo(242, 280);
    c.quadraticCurveTo(256, 272, 270, 280);
    c.quadraticCurveTo(266, 294, 256, 298);
    c.quadraticCurveTo(246, 294, 242, 280);
    c.closePath();
  }, '#2E2B2B', { line: 4 });

  ctx.save();
  ctx.strokeStyle = '#2A2525';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(256, 296);
  ctx.quadraticCurveTo(255, 306, 242, 306);
  ctx.moveTo(256, 296);
  ctx.quadraticCurveTo(257, 306, 270, 306);
  ctx.stroke();
  ctx.restore();

  // 胡须
  ctx.save();
  ctx.strokeStyle = 'rgba(255,246,224,.7)';
  ctx.lineWidth = 1.8;
  ctx.lineCap = 'round';
  for (let i = -1; i <= 1; i += 1) {
    ctx.beginPath();
    ctx.moveTo(224, 286 + i * 5);
    ctx.lineTo(168, 278 + i * 11);
    ctx.moveTo(288, 286 + i * 5);
    ctx.lineTo(344, 278 + i * 11);
    ctx.stroke();
  }
  ctx.restore();

  // 围巾（团团）
  if (spec.prop === 'scarf') {
    strokeFill(ctx, (c) => {
      c.moveTo(196, 336);
      c.quadraticCurveTo(256, 366, 316, 336);
      c.lineTo(322, 362);
      c.quadraticCurveTo(256, 392, 190, 362);
      c.closePath();
    }, spec.accent, { line: 7 });
  }

  // 小灯笼（暖暖）
  if (spec.prop === 'lantern') {
    strokeFill(ctx, (c) => roundRectPath(c, 300, 392, 58, 72, 20), '#FFD27A', { line: 7 });
    ctx.save();
    ctx.strokeStyle = '#B87437';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(314, 392);
    ctx.lineTo(344, 392);
    ctx.stroke();
    ctx.restore();
  }

  // 星星（夜夜）
  if (spec.prop === 'star') {
    ctx.save();
    ctx.translate(336, 382);
    ctx.fillStyle = '#FFE38E';
    ctx.strokeStyle = CREAM;
    ctx.lineWidth = 7;
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const r = i % 2 === 0 ? 26 : 11;
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
    ctx.restore();
  }

  // 火柴（三小只）
  if (spec.prop === 'match') {
    strokeFill(ctx, (c) => roundRectPath(c, 292, 382, 10, 58, 4), '#8B5E3C', { line: 4 });
    ctx.save();
    ctx.fillStyle = '#FFD86B';
    ctx.beginPath();
    ctx.arc(297, 376, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,120,50,.55)';
    ctx.beginPath();
    ctx.arc(297, 376, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 烟花棒（花花）
  if (spec.prop === 'sparkler') {
    strokeFill(ctx, (c) => roundRectPath(c, 296, 380, 9, 60, 4), '#9A6B42', { line: 3 });
    ctx.save();
    ctx.strokeStyle = '#FFE08A';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(300 + Math.cos(a) * 8, 370 + Math.sin(a) * 8);
      ctx.lineTo(300 + Math.cos(a) * 24, 370 + Math.sin(a) * 24);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 花花三花斑块（简易点缀）
  if (spec.key === 'huahua') {
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = '#D98B47';
    ctx.beginPath();
    ctx.ellipse(190, 250, 26, 20, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4B4342';
    ctx.beginPath();
    ctx.ellipse(318, 268, 20, 16, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  shadowMarks(ctx, 190, 606, 36, 3);
  paperFinish(ctx, spec.key.charCodeAt(0) * 13);
}

/* 按猫 key 缓存程序化兜底纹理 */
const catFallbackCache = new Map();
function getCatFallbackTexture(key) {
  if (catFallbackCache.has(key)) {
    return catFallbackCache.get(key);
  }

  const spec = CAT_SPECS[key] || CAT_SPECS.yeye;

  const texture = createHighResCharacterTexture((ctx) => {
    drawCatVariant(ctx, spec);
  });

  catFallbackCache.set(key, texture);

  return texture;
}

/* =========================================================
   水彩图去白底 + 奶油纸边
   ========================================================= */
const catImageCache = new Map();

// 细于 2r 的线条（胡须、图片边线）描上纸边后会变成粗条，用开运算从轮廓里去掉
function removeThinStrokes(bgMask, w, h, r) {
  const slide = (src, lines, len, step, stride, erode) => {
    const out = new Uint8Array(src.length);
    for (let l = 0; l < lines; l += 1) {
      const at = (i) => (i >= 0 && i < len ? src[l * stride + i * step] : 0);
      let sum = 0;
      for (let i = -r; i < r; i += 1) sum += at(i);
      for (let i = 0; i < len; i += 1) {
        sum += at(i + r);
        out[l * stride + i * step] = (erode ? sum === 2 * r + 1 : sum > 0) ? 1 : 0;
        sum -= at(i - r);
      }
    }
    return out;
  };
  const box = (src, erode) => slide(slide(src, h, w, 1, w, erode), w, h, w, 1, erode);
  const core = box(box(bgMask.map((v) => v ^ 1), true), false);
  for (let i = 0; i < core.length; i += 1) {
    if (!core[i]) bgMask[i] = 1;
  }
}

function processCatImage(img, trimThinStrokes = false) {
  const sw = img.naturalWidth || img.width;
  const sh = img.naturalHeight || img.height;

  const work = makeCanvas(sw, sh);
  const wctx = work.getContext('2d', { willReadFrequently: true });
  wctx.drawImage(img, 0, 0, sw, sh);

  let imageData;
  try {
    imageData = wctx.getImageData(0, 0, sw, sh);
  } catch (err) {
    console.warn('Canvas 像素读取受限，请用 Live Server 打开。', err);
    const tex = canvasTexture(work);
    tex.anisotropy = 8;
    return tex;
  }

  const data = imageData.data;
  const total = sw * sh;
  const bgMask = new Uint8Array(total);
  const queue = [];
  let head = 0;

  function enqueue(x, y) {
    const idx = y * sw + x;
    if (bgMask[idx]) return;
    const i = idx * 4;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const a = data[i + 3];

    // 已经是透明背景
    if (a < 24) {
      bgMask[idx] = 1;
      queue.push(idx);
      return;
    }

    // 右下角 oiioii 水印
    if (x > sw * 0.80 && y > sh * 0.90) {
      bgMask[idx] = 1;
      queue.push(idx);
      return;
    }

    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const lum = r * 0.299 + g * 0.587 + b * 0.114;
    const sat = max - min;

    // 纯白背景
    if (r > 240 && g > 240 && b > 240) {
      bgMask[idx] = 1;
      queue.push(idx);
      return;
    }

    // 底部浅灰水彩影子
    if (y > sh * 0.78 && sat < 18 && lum > 170) {
      bgMask[idx] = 1;
      queue.push(idx);
      return;
    }
  }

  for (let x = 0; x < sw; x += 1) {
    enqueue(x, 0);
    enqueue(x, sh - 1);
  }
  for (let y = 0; y < sh; y += 1) {
    enqueue(0, y);
    enqueue(sw - 1, y);
  }

  while (head < queue.length) {
    const idx = queue[head++];
    const x = idx % sw;
    const y = (idx / sw) | 0;
    if (x > 0) enqueue(x - 1, y);
    if (x < sw - 1) enqueue(x + 1, y);
    if (y > 0) enqueue(x, y - 1);
    if (y < sh - 1) enqueue(x, y + 1);
  }

  if (trimThinStrokes) removeThinStrokes(bgMask, sw, sh, Math.round(sw / 180));

  // 应用透明 + 边缘去白
  for (let y = 0; y < sh; y += 1) {
    for (let x = 0; x < sw; x += 1) {
      const idx = y * sw + x;
      const i = idx * 4;
      if (bgMask[idx]) {
        data[i + 3] = 0;
      } else {
        let nearBg = false;
        if (x > 0 && bgMask[idx - 1]) nearBg = true;
        if (x < sw - 1 && bgMask[idx + 1]) nearBg = true;
        if (y > 0 && bgMask[idx - sw]) nearBg = true;
        if (y < sh - 1 && bgMask[idx + sw]) nearBg = true;
        if (nearBg) {
          const lum = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
          if (lum > 190) data[i + 3] = Math.min(data[i + 3], 160);
        }
      }
    }
  }
  wctx.putImageData(imageData, 0, 0);

  // 主体包围盒
  let minX = sw, minY = sh, maxX = 0, maxY = 0;
  for (let y = 0; y < sh; y += 1) {
    for (let x = 0; x < sw; x += 1) {
      if (data[(y * sw + x) * 4 + 3] > 24) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  // 根据原始图片尺寸决定输出纹理分辨率
  // 最大 3 倍，避免显存占用过高
  const resolutionScale = Math.min(
    3,
    Math.max(1, sw / 512, sh / 640)
  );

  const W = Math.round(512 * resolutionScale);
  const H = Math.round(640 * resolutionScale);

  const pad = Math.round(14 * resolutionScale);

  minX = Math.max(0, minX - pad);
  minY = Math.max(0, minY - pad);
  maxX = Math.min(sw - 1, maxX + pad);
  maxY = Math.min(sh - 1, maxY + pad);

  const cropW = Math.max(1, maxX - minX);
  const cropH = Math.max(1, maxY - minY);

  // 奶油色纸边
  const outline = makeCanvas(sw, sh);
  const octx = outline.getContext('2d');

  octx.drawImage(work, 0, 0);
  octx.globalCompositeOperation = 'source-in';
  octx.fillStyle = CREAM;
  octx.fillRect(0, 0, sw, sh);

  // 高清输出画布
  const finalCanvas = makeCanvas(W, H);
  const fctx = finalCanvas.getContext('2d');

  fctx.imageSmoothingEnabled = true;
  fctx.imageSmoothingQuality = 'high';

  const maxW = W - 54 * resolutionScale;
  const maxH = H - 62 * resolutionScale;

  const fitScale = Math.min(
    maxW / cropW,
    maxH / cropH
  );

  const dw = cropW * fitScale;
  const dh = cropH * fitScale;

  const dx = (W - dw) / 2;
  const dy = H - dh - 22 * resolutionScale;

  // 高清纸边轮廓
  const edgeRadius = 11 * resolutionScale;
  const steps = 28;

  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;

    fctx.drawImage(
      outline,
      minX, minY, cropW, cropH,
      dx + Math.cos(a) * edgeRadius,
      dy + Math.sin(a) * edgeRadius,
      dw, dh
    );
  }

  fctx.drawImage(
    outline,
    minX, minY, cropW, cropH,
    dx, dy, dw, dh
  );

  fctx.drawImage(
    work,
    minX, minY, cropW, cropH,
    dx, dy, dw, dh
  );

  paperFinish(fctx, 88, W, H);

  return createHighQualityTexture(finalCanvas);
}

/* =========================================================
 创建纸偶猫（支持水彩图 + 无图兜底）
 makeCat('yeye') / makeCat({ key: 'nuannuan', shadow: false })
 ========================================================= */
export function makeCat(keyOrOptions = {}) {
  const opts = typeof keyOrOptions === 'string' ? { key: keyOrOptions } : keyOrOptions;
  const key = opts.key || 'yeye';
  const spec = CAT_SPECS[key] || CAT_SPECS.yeye;

  const width = opts.width ?? spec.width ?? 1.18;
  const height = opts.height ?? spec.height ?? 1.52;
  const shadow = opts.shadow ?? false; // 默认关掉矩形假阴影
  const imageUrl = opts.imageUrl ?? spec.imageUrl;

  const group = new THREE.Group();
  group.userData.catKey = key;
  group.userData.catSpec = spec;

  const fallbackTex = getCatFallbackTexture(key);

  const material = new THREE.MeshStandardMaterial({
    map: fallbackTex,
    transparent: true,
    alphaTest: 0.12,
    roughness: 0.94,
    metalness: 0,
    side: THREE.DoubleSide,
    depthWrite: true,
  });

  const back = new THREE.Mesh(
    new THREE.PlaneGeometry(width * 1.035, height * 1.035),
    new THREE.MeshStandardMaterial({
      map: fallbackTex,
      transparent: true,
      alphaTest: 0.34,
      color: '#D9C49C',
      roughness: 1,
      side: THREE.DoubleSide,
    }),
  );
  back.position.set(0, height / 2 + 0.012, -0.025);
  back.castShadow = false;
  group.add(back);

  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
  mesh.position.set(0, height / 2 + 0.036, 0.015);
  mesh.castShadow = true;
  mesh.receiveShadow = false;
  group.add(mesh);

  if (shadow) {
    const shadowMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(width * 1.15, width * 0.34),
      new THREE.MeshBasicMaterial({
        color: '#425037',
        transparent: true,
        opacity: 0.15,
        depthWrite: false,
      }),
    );
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.y = 0.008;
    shadowMesh.position.z = 0.04;
    shadowMesh.renderOrder = -1;
    group.add(shadowMesh);
  }

  group.userData.character = {
    mesh,
    back,
    width,
    height,
    phase: Math.random() * 10,
    spec,
  };

  // 异步替换成真实水彩猫图（自动抠底 + 奶油纸边）
  if (imageUrl) {
    if (catImageCache.has(imageUrl)) {
      const tex = catImageCache.get(imageUrl);
      material.map = tex;
      material.needsUpdate = true;
      back.material.map = tex;
      back.material.needsUpdate = true;
    } else {
      const img = new Image();
      img.crossOrigin = 'anonymous';

      img.onload = () => {
        const tex = processCatImage(img, spec.trimThinStrokes);
        catImageCache.set(imageUrl, tex);
        material.map = tex;
        material.needsUpdate = true;
        back.material.map = tex;
        back.material.needsUpdate = true;
      };

      img.onerror = () => {
        console.warn(`[characters.js] 未找到 ${imageUrl}，继续使用内置纸偶兜底。`);
      };

      img.src = imageUrl;
    }
  }

  return group;
}