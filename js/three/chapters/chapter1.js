import * as THREE from 'three';
import { BaseChapter } from './base.js';
import { makeCat, CAT_ORDER } from '../characters.js';
import { CATS } from '../../data/chapters.js';
import { createKyotoRoom, updateKyotoRoom } from '../kyotoRoom.js';

export class LanternGateChapter extends BaseChapter {
  constructor(data, index, ctx) {
    super(data, index, ctx);
    this.cats = [];
  }

  init() {
    // The timber floor is now the complete stage; there is no paper book beneath it.
    const room = createKyotoRoom();
    room.position.set(0, 0, 0.02);
    room.scale.setScalar(1.0);
    this.group.add(room);
    this.room = room;

    // Keep all five paper-cut cats on the room floor/rug; the cat tower itself
    // is shown as a standalone piece of furniture, with no cat sitting on it.
    const layout = [
      { key: 'xiaodeng', x: -0.10, z: 1.20, y: 0.075, rotY: 0.06, scale: 0.62 },
      { key: 'nuannuan', x: 1.84, z: -0.82, y: 0.025, rotY: -0.28, scale: 0.56 },
      { key: 'yeye', x: 1.28, z: 0.46, y: 0.075, rotY: -0.2, scale: 0.66 },
      { key: 'tuantuan', x: -1.68, z: -0.46, y: 0.115, rotY: 0.24, scale: 0.54 },
      { key: 'huahua', x: -0.92, z: 0.28, y: 0.075, rotY: -0.12, scale: 0.58 },
    ];

    CAT_ORDER.forEach((key, i) => {
      const catData = CATS.find((c) => c.key === key) || CATS[i];
      // shadow: false 关掉之前的矩形假阴影
      const cat = makeCat({ key, shadow: false });
      const pos = layout[i];

      cat.position.set(pos.x, pos.y, pos.z);
      cat.rotation.y = pos.rotY;
      cat.scale.setScalar(pos.scale);
      cat.userData.baseY = pos.y;
      cat.userData.baseRotZ = 0;

      const parts = cat.userData.character;
      parts.mesh.userData.interaction = {
        id: 'cat',
        visualRoot: cat,
        onDown: () => {
          this.ctx.openTask({ cat: catData });
          this.ctx.speak(parts.mesh, `${catData.name}：${catData.short}`);
          cat.userData.boing = 1;
        },
      };

      // 猫也收进房间缩放层级里，保持比例一致
      room.add(cat);
      this.cats.push({ group: cat, parts, data: catData, pos });
    });

    this.ctx.setPrompt('点一点地板上的小猫，收下它的新年祝福。');
  }

  update(elapsed) {
    if (this.room) updateKyotoRoom(this.room, elapsed);

    this.cats.forEach(({ group, parts, pos }, i) => {
      const bob = Math.sin(elapsed * 1.9 + parts.phase + i * 0.6) * 0.008;
      parts.mesh.position.y = parts.height / 2 + 0.036 + bob;
      parts.back.position.y = parts.height / 2 + 0.012 + bob;
      group.rotation.z = Math.sin(elapsed * 1.25 + i * 0.7) * 0.012;

      if (group.userData.boing > 0) {
        group.userData.boing *= 0.88;
        const b = Math.sin(group.userData.boing * Math.PI) * 0.06;
        group.position.y = pos.y + b;
      } else {
        group.position.y = pos.y;
      }
    });
  }
}