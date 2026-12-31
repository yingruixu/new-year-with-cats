(function () {
  "use strict";

  const cats = [
    { file: "assets/cats/sanxiaozhi.png", label: "三小只" },
    { file: "assets/cats/nuannuan.png", label: "暖暖" },
    { file: "assets/cats/yeye.png", label: "夜夜" },
    { file: "assets/cats/tuantuan.png", label: "团团" },
    { file: "assets/cats/huahua.png", label: "花花" }
  ];

  function loadImage(src) {
    return new Promise((resolve) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => resolve(null);
      image.src = src;
    });
  }

  function roundedRect(ctx, x, y, width, height, radius) {
    const r = Math.min(radius, width / 2, height / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + width, y, x + width, y + height, r);
    ctx.arcTo(x + width, y + height, x, y + height, r);
    ctx.arcTo(x, y + height, x, y, r);
    ctx.arcTo(x, y, x + width, y, r);
    ctx.closePath();
  }

  function drawContained(ctx, image, x, y, width, height) {
    const scale = Math.min(width / image.naturalWidth, height / image.naturalHeight);
    const drawWidth = image.naturalWidth * scale;
    const drawHeight = image.naturalHeight * scale;
    ctx.drawImage(image, x + (width - drawWidth) / 2, y + (height - drawHeight), drawWidth, drawHeight);
  }

  function drawFallbackCat(ctx, label, x, y, width, height) {
    ctx.save();
    ctx.fillStyle = "#eee2cd";
    ctx.strokeStyle = "#b99b70";
    ctx.lineWidth = 3;
    roundedRect(ctx, x + 12, y + 15, width - 24, height - 20, 45);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#8b7252";
    ctx.font = "34px KaiTi, serif";
    ctx.textAlign = "center";
    ctx.fillText(label, x + width / 2, y + height / 2 + 12);
    ctx.restore();
  }

  async function saveFiveCatsCard() {
    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 1500;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas is not available in this browser.");

    const images = await Promise.all(cats.map((cat) => loadImage(cat.file)));

    // Paper background and subtle warm vignette.
    ctx.fillStyle = "#fff6e5";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const wash = ctx.createRadialGradient(600, 620, 100, 600, 700, 900);
    wash.addColorStop(0, "#fffaf0");
    wash.addColorStop(1, "#f0dfc2");
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Hand-drawn-inspired double border.
    ctx.strokeStyle = "#b89460";
    ctx.lineWidth = 3;
    roundedRect(ctx, 42, 42, 1116, 1416, 20);
    ctx.stroke();
    ctx.setLineDash([5, 9]);
    ctx.lineWidth = 1.5;
    roundedRect(ctx, 61, 61, 1078, 1378, 16);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.textAlign = "center";
    ctx.fillStyle = "#96764e";
    ctx.font = "26px Georgia, serif";
    ctx.fillText("✦   HAPPY NEW YEAR · 2027   ✦", 600, 132);

    // A softly glowing, hand-drawn storybook night behind the cats.
    const sky = ctx.createLinearGradient(0, 205, 0, 1030);
    sky.addColorStop(0, "#203858");
    sky.addColorStop(.58, "#354d69");
    sky.addColorStop(1, "#667184");
    roundedRect(ctx, 105, 205, 990, 820, 30);
    ctx.fillStyle = sky;
    ctx.fill();

    const halo = ctx.createRadialGradient(600, 730, 45, 600, 730, 500);
    halo.addColorStop(0, "rgba(255,218,137,.34)");
    halo.addColorStop(.55, "rgba(255,218,137,.11)");
    halo.addColorStop(1, "rgba(255,218,137,0)");
    ctx.fillStyle = halo;
    roundedRect(ctx, 105, 205, 990, 820, 30);
    ctx.fill();

    // Loose little stars and a crescent moon.
    ctx.save();
    ctx.strokeStyle = "rgba(255,226,166,.86)";
    ctx.fillStyle = "#ffd978";
    ctx.lineWidth = 3;
    [[205,300,12],[335,420,9],[900,330,11],[1000,490,8],[760,260,7],[150,690,8],[1040,760,10],[475,285,6],[820,610,7]].forEach(([x,y,r]) => {
      ctx.beginPath();
      ctx.moveTo(x, y-r); ctx.lineTo(x+r*.28, y-r*.28); ctx.lineTo(x+r, y);
      ctx.lineTo(x+r*.28, y+r*.28); ctx.lineTo(x, y+r); ctx.lineTo(x-r*.28, y+r*.28);
      ctx.lineTo(x-r, y); ctx.lineTo(x-r*.28, y-r*.28); ctx.closePath();
      ctx.stroke();
    });
    ctx.font = "70px Georgia, serif";
    ctx.fillText("☾", 920, 330);
    ctx.restore();

    // A warm little pool of light under the cuddling cats.
    ctx.save();
    ctx.fillStyle = "rgba(255,218,137,.23)";
    ctx.beginPath(); ctx.ellipse(600, 950, 430, 38, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // Five transparent cut-outs overlap like a real cuddle group.
    // Outer cats are drawn first; the middle cats sit slightly in front.
    const placements = [
      { x: 72,  y: 475, w: 345, h: 495 },
      { x: 242, y: 435, w: 345, h: 535 },
      { x: 427, y: 405, w: 345, h: 565 },
      { x: 612, y: 435, w: 345, h: 535 },
      { x: 782, y: 475, w: 345, h: 495 }
    ];
    [0, 4, 1, 3, 2].forEach((index) => {
      const image = images[index];
      const box = placements[index];
      if (image) drawContained(ctx, image, box.x, box.y, box.w, box.h);
      else drawFallbackCat(ctx, cats[index].label, box.x + 48, box.y + 95, box.w - 96, box.h - 95);
    });

    ctx.fillStyle = "#fff0c9";
    ctx.font = "36px KaiTi, STKaiti, serif";
    ctx.fillText("✧   ✦   ✧   ✦   ✧", 600, 1080);
    ctx.fillStyle = "#35415a";
    ctx.font = "bold 64px KaiTi, STKaiti, serif";
    ctx.fillText("2027，灯亮着，喵在。", 600, 1190);
    ctx.fillStyle = "#75634e";
    ctx.font = "34px KaiTi, STKaiti, serif";
    ctx.fillText("愿你有爱、有勇气、有温柔，", 600, 1270);
    ctx.fillText("也有很多小小的好事。", 600, 1322);
    ctx.fillStyle = "#98774d";
    ctx.font = "22px Georgia, serif";
    ctx.fillText("WITH FIVE LITTLE CATS   ·   2027", 600, 1390);

    const blob = await new Promise((resolve, reject) => {
      canvas.toBlob((result) => result ? resolve(result) : reject(new Error("Could not export image.")), "image/png");
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "five-cats-new-year-2027.png";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  window.saveFiveCatsCard = saveFiveCatsCard;
})();
