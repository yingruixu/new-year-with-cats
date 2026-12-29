import * as THREE from 'three';
import { BaseChapter } from './base.js';
import { CATS } from '../../data/chapters.js';
import { makePaperMaterial, makeMesh } from '../lib.js';

export class FoldedLibraryChapter extends BaseChapter {
  init() {
    this.letters = [];
    const herCats = CATS.slice(1);
    const xs = [-2.4, -0.8, 0.8, 2.4];

    herCats.forEach((cat, i) => {
      const envelope = makeMesh(new THREE.BoxGeometry(1.0, 0.08, 0.66), makePaperMaterial('#f2e2c0', { roughness: 0.9 }));
      envelope.position.set(xs[i], 0.6, 0.4);
      envelope.rotation.y = (i - 1.5) * 0.1;

      const seal = makeMesh(new THREE.CircleGeometry(0.14, 20), makePaperMaterial('#c07a5b', { roughness: 0.6 }));
      seal.rotation.x = -Math.PI / 2;
      seal.position.y = 0.05;
      envelope.add(seal);

      envelope.userData.interaction = {
        id: 'envelope',
        visualRoot: envelope,
        onDown: () => {
          this.ctx.sound.playPaper?.();
          this.ctx.openTask({ cat });
          if (!this.opened) this.opened = new Set();
          this.opened.add(cat.key);
          if (this.opened.size === herCats.length) this.complete();
        },
      };
      this.group.add(envelope);
      this.letters.push(envelope);
    });

    this.envelopeLetter = this.letters[0];
    this.envelopeGroup = this.group;
  }

  update(elapsed) {
    this.letters.forEach((l, i) => {
      l.position.y = 0.6 + Math.sin(elapsed * 1.5 + i * 0.7) * 0.03;
    });
  }
}