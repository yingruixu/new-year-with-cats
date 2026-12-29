import * as THREE from 'three';
import { BaseChapter, makeCatTexture } from './base.js';
import { CATS } from '../../data/chapters.js';

export class RibbonBridgeChapter extends BaseChapter {
  init() {
    const positions = [
      [-2.2, 0.7, 0.4], [0, 1.4, -0.6], [2.2, 0.7, 0.4], [-0.9, 0.65, 1.4], [0.9, 0.65, 1.4],
    ];
    this.cats = [];
    CATS.forEach((cat, i) => {
      const mat = new THREE.MeshStandardMaterial({
        map: makeCatTexture(cat), transparent: true, alphaTest: 0.2,
        side: THREE.DoubleSide, roughness: 0.86,
      });
      new THREE.TextureLoader().load(`./assets/cats/${cat.key}.png`, (t) => {
        mat.map = t; mat.needsUpdate = true;
      }, undefined, () => { });
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15), mat);
      const [x, y, z] = positions[i];
      plane.position.set(x, y, z);
      plane.castShadow = true;
      plane.userData.interaction = {
        id: 'fox',
        visualRoot: plane,
        onDown: () => {
          this.ctx.openTask({ cat });
          this.ctx.speak(plane, `${cat.name}：${cat.wishText.slice(0, 22)}…`);
        },
      };
      this.group.add(plane);
      this.cats.push(plane);
    });

    // 中央火光
    const fireMat = new THREE.MeshBasicMaterial({
      color: '#ffcf80', transparent: true, opacity: 0.55,
    });
    const fire = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 12), fireMat);
    fire.position.set(0, 0.55, 0.6);
    this.group.add(fire);
    this.fire = fire;
  }

  update(elapsed) {
    this.cats.forEach((cat, i) => {
      cat.position.y += Math.sin(elapsed * 1.4 + i) * 0.0012;
    });
    if (this.fire) {
      const s = 1 + Math.sin(elapsed * 4) * 0.08;
      this.fire.scale.setScalar(s);
    }
  }
}