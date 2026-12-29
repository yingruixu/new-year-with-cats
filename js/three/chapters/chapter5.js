import * as THREE from 'three';
import { BaseChapter } from './base.js';
import { makePaperMaterial, makeMesh } from '../lib.js';

export class LastLightChapter extends BaseChapter {
  init() {
    const tower = new THREE.Group();
    const bodyMat = makePaperMaterial('#f1e2c3');
    const body = makeMesh(new THREE.CylinderGeometry(0.55, 0.85, 2.2, 20), bodyMat);
    body.position.y = 1.1;
    tower.add(body);

    const top = makeMesh(new THREE.CylinderGeometry(0.62, 0.62, 0.35, 20), makePaperMaterial('#9c7b4a'));
    top.position.y = 2.38;
    tower.add(top);

    this.lampCore = makeMesh(
      new THREE.SphereGeometry(0.36, 20, 16),
      makePaperMaterial('#ffe6b3', { roughness: 0.4 }),
    );
    this.lampCore.material.emissive = new THREE.Color('#ffcf6e');
    this.lampCore.material.emissiveIntensity = 0.2;
    this.lampCore.position.y = 2.7;
    this.lampCore.userData.interaction = {
      id: 'lamp',
      visualRoot: this.lampCore,
      onDown: () => this.lightLamp(),
    };
    tower.add(this.lampCore);

    tower.position.set(-1.4, 0.55, 0);
    this.group.add(tower);
    this.tower = tower;

    // 灯杆（可向上拖）
    this.leverPivot = new THREE.Group();
    this.leverPivot.position.set(0.9, 0.65, 0.4);
    const leverBar = makeMesh(new THREE.CylinderGeometry(0.05, 0.05, 1.1, 10), makePaperMaterial('#c85e4e'));
    leverBar.position.y = 0.55;
    this.leverPivot.add(leverBar);
    this.leverPivot.userData.interaction = {
      id: 'lever',
      visualRoot: this.leverPivot,
      onDown: () => { },
    };
    this.group.add(this.leverPivot);

    this.lit = false;
    this.leverOffset = 0;
  }

  beginDrag(id) {
    if (id !== 'lever') return false;
    this.dragging = true;
    return true;
  }

  moveDrag({ dy }) {
    if (!this.dragging) return;
    this.leverOffset = Math.max(-0.5, Math.min(0.6, this.leverOffset - dy * 0.006));
    this.leverPivot.position.y = 0.65 + this.leverOffset;
    if (this.leverOffset > 0.35 && !this.lit) this.lightLamp();
  }

  endDrag() { this.dragging = false; }

  lightLamp() {
    if (this.lit) return;
    this.lit = true;
    this.lampCore.material.emissiveIntensity = 2.2;
    this.ctx.sound.playFlash?.();
    this.ctx.toast('2027，灯亮着，喵在。');
    this.complete();
  }

  update(elapsed) {
    if (this.lit) {
      this.lampCore.material.emissiveIntensity = 1.8 + Math.sin(elapsed * 3) * 0.5;
    }
  }
}