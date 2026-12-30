import * as THREE from 'three';

/* 点小猫时冒出来的手绘爱心 */
function heartTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const g = canvas.getContext('2d');
  const trace = (dx, dy) => {
    g.beginPath();
    g.moveTo(64 + dx, 108 + dy);
    g.bezierCurveTo(8 + dx, 72 + dy, 10 + dx, 22 + dy, 40 + dx, 20 + dy);
    g.bezierCurveTo(54 + dx, 19 + dy, 62 + dx, 30 + dy, 64 + dx, 40 + dy);
    g.bezierCurveTo(66 + dx, 30 + dy, 74 + dx, 19 + dy, 88 + dx, 20 + dy);
    g.bezierCurveTo(118 + dx, 22 + dy, 120 + dx, 72 + dy, 64 + dx, 108 + dy);
  };
  trace(0, 0);
  g.fillStyle = '#FF9DB5';
  g.fill();
  g.strokeStyle = '#A8546A';
  g.lineWidth = 4;
  g.stroke();
  // 错开再描一笔，像铅笔线
  trace(2.5, -2);
  g.lineWidth = 1.5;
  g.stroke();
  g.fillStyle = 'rgba(255, 255, 255, 0.85)';
  g.beginPath();
  g.ellipse(40, 42, 11, 7, -0.7, 0, Math.PI * 2);
  g.fill();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createHearts(parent) {
  const map = heartTexture();
  const hearts = [];

  return {
    burst(x, y, z, spread) {
      for (let i = 0; i < 7; i++) {
        const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
          map, transparent: true, depthWrite: false, toneMapped: false,
        }));
        sprite.visible = false;
        const startX = x + (Math.random() - 0.5) * spread * 0.9;
        sprite.position.set(startX, y + (Math.random() - 0.5) * 0.2, z);
        parent.add(sprite);
        hearts.push({
          sprite, x: startX, age: -i * 0.07, life: 1.3 + Math.random() * 0.5,
          rise: 0.4 + Math.random() * 0.3, size: 0.17 + Math.random() * 0.11, seed: Math.random() * 6,
        });
      }
    },

    update(dt) {
      for (let i = hearts.length - 1; i >= 0; i--) {
        const heart = hearts[i];
        heart.age += dt;
        if (heart.age < 0) continue;
        const p = heart.age / heart.life;
        const { sprite } = heart;
        if (p >= 1) {
          parent.remove(sprite);
          sprite.material.dispose();
          hearts.splice(i, 1);
          continue;
        }
        sprite.visible = true;
        sprite.position.y += heart.rise * dt;
        sprite.position.x = heart.x + Math.sin(heart.age * 4 + heart.seed) * 0.07;
        sprite.scale.setScalar(heart.size * Math.min(1, p * 5));
        sprite.material.opacity = Math.min(1, (1 - p) * 2.5);
      }
    },
  };
}
