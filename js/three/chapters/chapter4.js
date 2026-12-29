import * as THREE from 'three';
import { BaseChapter } from './base.js';
import { makePaperMaterial, makeMesh } from '../lib.js';

export class SignalWindmillChapter extends BaseChapter {
  init() {
    this.angle = 0;
    this.spun = 0;
    this.windmill = new THREE.Group();
    this.windmill.position.set(0, 1.5, 0.2);

    const hub = makeMesh(new THREE.CylinderGeometry(0.12, 0.12, 0.14, 16), makePaperMaterial('#c79a55'));
    hub.rotation.x = Math.PI / 2;
    this.windmill.add(hub);

    const bladeMat = makePaperMaterial('#f4e1ba', { side: THREE.DoubleSide });
    for (let i = 0; i < 6; i++) {
      const blade = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.34), bladeMat);
      blade.position.set(Math.cos(i * Math.PI / 3) * 0.55, Math.sin(i * Math.PI / 3) * 0.55, 0);
      blade.rotation.z = i * Math.PI / 3;
      blade.castShadow = true;
      this.windmill.add(blade);
    }
    this.windmill.userData.interaction = {
      id: 'windmill',
      visualRoot: this.windmill,
      onDown: () => { },
    };
    this.group.add(this.windmill);

    // 支柱
    const pole = makeMesh(new THREE.CylinderGeometry(0.06, 0.09, 0.9, 12), makePaperMaterial('#9c7b4a'));
    pole.position.set(0, 0.95, 0.2);
    this.group.add(pole);
  }

  beginDrag(id) {
    if (id !== 'windmill') return false;
    this.dragging = true;
    this.lastAngle = this.angle;
    return true;
  }

  moveDrag({ dx }) {
    if (!this.dragging) return;
    this.angle += dx * 0.02;
    this.spun += Math.abs(dx * 0.02);
    if (this.spun > Math.PI * 1.5 && !this.done) {
      this.done = true;
      this.ctx.sound.playChime?.();
      this.ctx.toast('好运开始转动了 ✦');
      this.complete();
    }
  }

  endDrag() { this.dragging = false; }

  update(elapsed) {
    if (!this.dragging) this.angle += 0.002;
    this.windmill.rotation.z = this.angle;
  }
}