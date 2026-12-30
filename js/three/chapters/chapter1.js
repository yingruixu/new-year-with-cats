import * as THREE from 'three';
import { BaseChapter } from './base.js';
import { makeCat, CAT_ORDER } from '../characters.js';
import { CATS } from '../../data/chapters.js';
import { createKyotoRoom, updateKyotoRoom } from '../kyotoRoom.js';
import { createMatchReveal } from '../matchReveal.js';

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

    // 顺序与 CAT_ORDER 一致
    const layout = [
      { key: 'heitang', x: -4.0, z: -2.25, y: 2.63, rotY: 0.15, scale: 0.54 },  // 猫爬架顶上
      { key: 'bobo', x: 3.12, z: -2.08, y: 0.58, rotY: -0.2, scale: 0.56 },     // 沙发右侧坐垫
      { key: 'buding', x: 1.75, z: 0.05, y: 0.075, rotY: -0.25, scale: 0.6 },   // 暖炉旁
      { key: 'xiaodeng', x: -0.1, z: 1.25, y: 0.075, rotY: 0.06, scale: 0.62 },
      { key: 'xianbei', x: -0.25, z: 0.2, y: 0.075, rotY: -0.12, scale: 0.58 },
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

    this.ctx.setPrompt('擦亮火柴，看看灯下是谁。');
    this.reveal = createMatchReveal(
      room,
      () => this.ctx.setPrompt('点一点小猫，收下它的新年祝福。'),
      () => this.ctx.setPrompt('擦亮火柴，看看灯下是谁。'),
    );
  }

  setFold(amount) {
    super.setFold(amount);
    this.reveal?.setActive(amount < 0.5);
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