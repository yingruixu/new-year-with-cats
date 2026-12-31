import * as THREE from 'three';
import { BaseChapter } from './base.js';
import { makeCat, CAT_ORDER, CAT_SPECS } from '../characters.js';
import { makePhotoFrame } from '../photoFrame.js';
import { createTvCabinet } from '../tvCabinet.js';
import { CATS } from '../../data/chapters.js';
import { createKyotoRoom, updateKyotoRoom } from '../kyotoRoom.js';
import { createMatchReveal } from '../matchReveal.js';
import { createHearts } from '../hearts.js';
import { createDecorator } from '../decorator.js';

const HOP_TIME = 0.7;
const WIGGLE_TIME = 1.2;

/* 一次蹦跳：下蹲蓄力 → 腾空拉长 → 落地压扁 */
function hopPose(p) {
  if (p < 0.18) return { lift: 0, squash: Math.sin(Math.PI * p / 0.18) * 0.1 };
  if (p < 0.75) {
    const s = Math.sin(Math.PI * (p - 0.18) / 0.57);
    return { lift: s, squash: -0.07 * s };
  }
  return { lift: 0, squash: Math.sin(Math.PI * (p - 0.75) / 0.25) * 0.09 };
}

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

    // 照片里的收纳柜和大电视：靠后墙，贴着猫爬架
    const tvStand = createTvCabinet();
    tvStand.position.set(-1.18, 0.005, -2.85);
    room.add(tvStand);
    room.userData.tvStand = tvStand;

    // 顺序与 CAT_ORDER 一致
    const layout = [
      { key: 'heitang', x: -4.0, z: -2.25, y: 2.63, rotY: 0.15, scale: 0.54 },  // 猫爬架顶上
      { key: 'bobo', x: 3.15, z: 1.1, y: 0.17, rotY: -0.2, scale: 0.8 },        // 圆形猫窝里
      { key: 'buding', x: 3.12, z: -2.05, y: 0.56, rotY: -0.2, scale: 0.66 },   // 沙发右侧坐垫
      { key: 'sanxiaozhi', x: 4.5, z: -2.05, y: 1.06, rotY: -0.3, scale: 1 },   // 右边小桌子上的相框
      { key: 'xianbei', x: -0.25, z: 0.2, y: 0.075, rotY: -0.12, scale: 0.58 },
    ];

    CAT_ORDER.forEach((key, i) => {
      const catData = CATS.find((c) => c.key === key) || CATS[i];
      const spec = CAT_SPECS[key];
      // shadow: false 关掉之前的矩形假阴影
      const cat = spec.frameWidth ? makePhotoFrame(spec) : makeCat({ key, shadow: false });
      const pos = layout[i];

      cat.position.set(pos.x, pos.y, pos.z);
      cat.rotation.y = pos.rotY;
      cat.scale.setScalar(pos.scale);

      // 相框摆着一动不动：不蹦跳、不呼吸、悬停也不放大，点一下看祝福、再点收起
      if (spec.frameWidth) {
        const interaction = {
          id: 'photo',
          visualRoot: cat,
          hoverScale: 1,
          onDown: () => {
            const card = document.getElementById('wish-modal');
            const close = card.classList.contains('open') && card.dataset.cat === catData.key;
            this.ctx.openTask({ cat: catData, close });
          },
        };
        cat.traverse((mesh) => {
          if (mesh.isMesh && !mesh.userData.softShadow) mesh.userData.interaction = interaction;
        });
        room.add(cat);
        return;
      }

      cat.userData.baseY = pos.y;
      cat.userData.baseRotZ = 0;

      const parts = cat.userData.character;
      const anim = { act: null, t: 0, height: 0, next: 2 + Math.random() * 8, hovering: false };
      parts.mesh.userData.interaction = {
        id: 'cat',
        visualRoot: cat,
        pinScale: 1.3,
        // 第一次点击放大并送祝福，再点一次缩回原样、收起文字
        onDown: (pinned) => {
          Object.assign(anim, { act: 'hop', t: 0, height: pinned ? 0.24 : 0.1 });
          if (pinned) {
            const size = pos.scale * 1.3;
            // 小猫可以被拖走，爱心要跟着现在的位置
            const { x, z } = cat.position;
            this.hearts.burst(x, cat.userData.baseY + parts.height * size * 0.7, z + 0.25, parts.width * size);
          }
          if (!pinned) {
            this.ctx.openTask({ cat: catData, close: true });
            return;
          }
          this.ctx.openTask({ cat: catData });
          this.ctx.speak(parts.mesh, `${catData.name}：${catData.short}`);
        },
      };

      // 猫也收进房间缩放层级里，保持比例一致
      room.add(cat);
      this.cats.push({ group: cat, parts, data: catData, pos, anim });
    });

    this.hearts = createHearts(room);
    this.decor = createDecorator(room, () => this.ctx.getCamera());

    this.reveal = createMatchReveal(
      room,
      () => {
        this.decor.setVisible(true);
        this.ctx.setPrompt('点一点小猫，收下它的新年祝福。');
      },
      () => {
        this.decor.setVisible(false);
        this.ctx.openTask({ close: true });
        this.ctx.setPrompt('');
      },
    );
  }

  // 返回 true 时 BookScene 不再转动镜头
  beginDrag(id, payload) {
    return this.decor?.beginDrag(id, payload) ?? false;
  }

  moveDrag(payload) {
    this.decor?.moveDrag(payload);
  }

  endDrag(payload) {
    return this.decor?.endDrag(payload);
  }

  setFold(amount) {
    super.setFold(amount);
    this.reveal?.setActive(amount < 0.5);
  }

  update(elapsed, dt = 0.016) {
    if (this.room) updateKyotoRoom(this.room, elapsed);
    this.hearts?.update(dt);
    this.decor?.update(dt);

    this.cats.forEach(({ group, parts, pos, anim }, i) => {
      // 悬停会放大小猫，借此在鼠标刚移上去时扭一扭
      const hovering = group.scale.x > pos.scale * 1.04;
      if (hovering && !anim.hovering && anim.act !== 'hop') Object.assign(anim, { act: 'wiggle', t: 0 });
      anim.hovering = hovering;

      // 闲着的时候随机来个小动作
      if (!anim.act && elapsed > anim.next) {
        Object.assign(anim, { act: Math.random() < 0.55 ? 'hop' : 'wiggle', t: 0, height: 0.12 });
      }

      let lift = 0, squash = 0, tilt = 0;
      if (anim.act) {
        anim.t += dt;
        const p = anim.t / (anim.act === 'hop' ? HOP_TIME : WIGGLE_TIME);
        if (p >= 1) {
          anim.act = null;
          anim.next = elapsed + 4 + Math.random() * 6;
        } else if (anim.act === 'hop') {
          const pose = hopPose(p);
          lift = pose.lift * anim.height;
          squash = pose.squash;
        } else {
          tilt = Math.sin(anim.t * 15) * 0.11 * (1 - p) ** 2;
        }
      }

      // 呼吸感：一鼓一缩，脚底保持不动
      const breath = Math.sin(elapsed * 2.3 + parts.phase) * 0.022;
      const sx = 1 - breath * 0.6 + squash * 0.7;
      const sy = 1 + breath - squash;
      parts.mesh.scale.set(sx, sy, 1);
      parts.back.scale.set(sx, sy, 1);
      parts.mesh.position.y = parts.height / 2 * sy + 0.036;
      parts.back.position.y = parts.height / 2 * sy + 0.012;
      group.rotation.z = Math.sin(elapsed * 1.7 + i * 1.3) * 0.05 + tilt;
      group.position.y = group.userData.baseY + lift;
    });
  }
}