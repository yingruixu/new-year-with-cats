import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  C,
  makePaperMaterial,
  makeMesh,
  paperBox,
  makeThreadStitch,
  getPaperBump,
  contactShadow,
  canvasTexture,
} from './lib.js';
import { getPageTexture } from './pageArt.js';

export const BOOK_METRICS = {
  pageWidth: 4.55,
  pageDepth: 5.96,
  topY: 0.59,
  coverWidth: 10.18,
  coverDepth: 6.46,
  seamWidth: 0.16,
};

const { pageWidth: PW, pageDepth: PD, topY: TOP_Y } = BOOK_METRICS;
const SEG_S = 32;
const SEG_Z = 12;
const TURN_BEND = 0.64;

function pageSurfaceY(s) {
  // A soft depression near the binding and a barely perceptible swell outside.
  return TOP_Y - 0.062 * Math.exp(-s * 9.4) + 0.012 * Math.sin(s * Math.PI) - 0.005;
}

function makeBasePageGeometry(side) {
  const positions = [];
  const uvs = [];
  const indices = [];
  for (let iz = 0; iz <= SEG_Z; iz += 1) {
    const v = iz / SEG_Z;
    const z = -PD / 2 + PD * v;
    for (let ix = 0; ix <= SEG_S; ix += 1) {
      const s = ix / SEG_S;
      const x = side === 'right' ? s * PW : -s * PW;
      const y = pageSurfaceY(s);
      positions.push(x, y, z);
      const u = side === 'right' ? s : 1 - s;
      uvs.push(u, 1 - v);
    }
  }
  for (let iz = 0; iz < SEG_Z; iz += 1) {
    for (let ix = 0; ix < SEG_S; ix += 1) {
      const a = iz * (SEG_S + 1) + ix;
      const b = a + 1;
      const c = a + SEG_S + 1;
      const d = c + 1;
      if (side === 'right') {
        indices.push(a, c, d, a, d, b);
      } else {
        indices.push(a, d, c, a, b, d);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function pageMaterial(texture) {
  return new THREE.MeshStandardMaterial({
    map: texture,
    color: '#F1E1C3',
    roughness: 0.99,
    metalness: 0,
    side: THREE.FrontSide,
    bumpMap: getPaperBump(),
    bumpScale: 0.009,
  });
}

class TurningPage {
  constructor() {
    this.group = new THREE.Group();
    this.group.visible = false;
    this.group.renderOrder = 4;
    this.progress = 0;
    this.mode = 'forward';
    this.topMaterial = null;
    this.bottomMaterial = null;

    this.top = this.makeSurfaceMesh('top');
    this.bottom = this.makeSurfaceMesh('bottom');
    this.edge = this.makeEdgeMesh();
    this.group.add(this.bottom, this.top, this.edge);
    this.topMesh = this.top;
    this.bottomMesh = this.bottom;
    this.edgeMesh = this.edge;
  }

  attachMaterials(frontTexture, backTexture) {
    this.topMaterial = pageMaterial(frontTexture);
    this.bottomMaterial = new THREE.MeshStandardMaterial({
      map: backTexture,
      color: '#F1E1C3',
      roughness: 0.99,
      metalness: 0,
      side: THREE.FrontSide,
      bumpMap: getPaperBump(),
      bumpScale: 0.008,
    });
    this.top.material = this.topMaterial;
    this.bottom.material = this.bottomMaterial;
  }

  makeSurfaceMesh(face) {
    const geometry = new THREE.BufferGeometry();
    const count = (SEG_S + 1) * (SEG_Z + 1);
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(count * 3), 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(count * 3), 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(count * 2), 2));
    const indices = [];
    for (let iz = 0; iz < SEG_Z; iz += 1) {
      for (let ix = 0; ix < SEG_S; ix += 1) {
        const a = iz * (SEG_S + 1) + ix;
        const b = a + 1;
        const c = a + SEG_S + 1;
        const d = c + 1;
        if (face === 'top') indices.push(a, c, d, a, d, b);
        else indices.push(a, b, d, a, d, c);
      }
    }
    geometry.setIndex(indices);
    const mesh = new THREE.Mesh(geometry, makePaperMaterial(C.paper, { side: THREE.FrontSide }));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    return mesh;
  }

  makeEdgeMesh() {
    const geometry = new THREE.BufferGeometry();
    const max = (SEG_S + 1) * 2 * 3 + 2 * 2 * 3;
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(max * 3), 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(max * 3), 3));
    const material = makePaperMaterial(C.paper, { side: THREE.DoubleSide, roughness: 1, useBump: true });
    material.bumpScale = 0.012;
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    return mesh;
  }

  buildCurve(physicalProgress) {
    const angles = [];
    const xs = [];
    const ys = [];
    const normals = [];
    let x = 0;
    let y = 0;
    const ds = PW / SEG_S;
    for (let i = 0; i <= SEG_S; i += 1) {
      const s = i / SEG_S;
      const angle =
        Math.PI * physicalProgress +
        TURN_BEND * Math.sin(Math.PI * physicalProgress) * Math.sin(Math.PI * s) * (1 - 0.1 * physicalProgress);
      angles.push(angle);
      if (i === 0) {
        xs.push(0);
        ys.push(0);
      } else {
        const prevAngle = angles[i - 1];
        const midAngle = (prevAngle + angle) / 2;
        x += Math.cos(midAngle) * ds;
        y += Math.sin(midAngle) * ds;
        xs.push(x);
        ys.push(y);
      }
      normals.push([-Math.sin(angle), Math.cos(angle), 0]);
    }
    return { xs, ys, normals };
  }

  update(progress, mode) {
    this.progress = progress;
    this.mode = mode;
    this.group.visible = true;
    const physical = mode === 'backward' ? 1 - progress : progress;
    const { xs, ys, normals } = this.buildCurve(physical);
    const thickness = 0.012;
    const lift = 0.035;
    const surfaces = [
      { mesh: this.top, sign: 1, face: 'top' },
      { mesh: this.bottom, sign: -1, face: 'bottom' },
    ];
    for (const { mesh, sign, face } of surfaces) {
      const position = mesh.geometry.attributes.position;
      const normal = mesh.geometry.attributes.normal;
      const uv = mesh.geometry.attributes.uv;
      let index = 0;
      for (let iz = 0; iz <= SEG_Z; iz += 1) {
        const v = iz / SEG_Z;
        const z = -PD / 2 + PD * v;
        const zDish = Math.sin(v * Math.PI) * 0.012 * Math.sin(Math.PI * physical);
        for (let ix = 0; ix <= SEG_S; ix += 1) {
          const s = ix / SEG_S;
          const n = normals[ix];
          const arch = Math.sin(Math.PI * s) * Math.sin(Math.PI * physical) * 0.035;
          position.setXYZ(
            index,
            xs[ix] + n[0] * thickness * sign,
            TOP_Y + lift + ys[ix] + n[1] * thickness * sign + arch - zDish,
            z,
          );
          normal.setXYZ(index, n[0] * sign, n[1] * sign, n[2] * sign);
          uv.setXY(index, face === 'top' ? s : 1 - s, 1 - v);
          index += 1;
        }
      }
      position.needsUpdate = true;
      normal.needsUpdate = true;
      uv.needsUpdate = true;
      mesh.geometry.computeBoundingSphere();
    }

    // Build a narrow card-stock edge around the free sides of the sheet.
    const edgePositions = [];
    const edgeNormals = [];
    const addQuad = (p1, p2, p3, p4, n1, n2) => {
      edgePositions.push(...p1, ...p2, ...p3, ...p1, ...p3, ...p4);
      edgeNormals.push(...n1, ...n2, ...n2, ...n1, ...n2, ...n2);
    };
    const surfacePoint = (ix, iz, sign) => {
      const s = ix / SEG_S;
      const z = -PD / 2 + PD * (iz / SEG_Z);
      const n = normals[ix];
      return [
        xs[ix] + n[0] * thickness * sign,
        TOP_Y + lift + ys[ix] + n[1] * thickness * sign,
        z,
      ];
    };
    for (const iz of [0, SEG_Z]) {
      const nz = iz === 0 ? -1 : 1;
      for (let ix = 0; ix < SEG_S; ix += 1) {
        addQuad(
          surfacePoint(ix, iz, -1),
          surfacePoint(ix + 1, iz, -1),
          surfacePoint(ix + 1, iz, 1),
          surfacePoint(ix, iz, 1),
          [0, 0, nz],
          [0, 0, nz],
        );
      }
    }
    const endAngle = Math.PI * physical;
    for (let iz = 0; iz < SEG_Z; iz += 1) {
      addQuad(
        surfacePoint(SEG_S, iz, -1),
        surfacePoint(SEG_S, iz + 1, -1),
        surfacePoint(SEG_S, iz + 1, 1),
        surfacePoint(SEG_S, iz, 1),
        [Math.cos(endAngle), Math.sin(endAngle), 0],
        [Math.cos(endAngle), Math.sin(endAngle), 0],
      );
    }
    const edgeGeometry = this.edge.geometry;
    const needed = edgePositions.length;
    if (!edgeGeometry.attributes.position || edgeGeometry.attributes.position.array.length < needed * 3) {
      edgeGeometry.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(needed * 3), 3));
      edgeGeometry.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(needed * 3), 3));
    }
    const posAttribute = edgeGeometry.attributes.position;
    const normAttribute = edgeGeometry.attributes.normal;
    for (let i = 0; i < edgePositions.length; i += 3) {
      const v = i / 3;
      posAttribute.setXYZ(v, edgePositions[i], edgePositions[i + 1], edgePositions[i + 2]);
      normAttribute.setXYZ(v, edgeNormals[i], edgeNormals[i + 1], edgeNormals[i + 2]);
    }
    posAttribute.needsUpdate = true;
    normAttribute.needsUpdate = true;
    edgeGeometry.setDrawRange(0, edgePositions.length / 3);
    edgeGeometry.computeBoundingSphere();
  }
}

export class PaperBook {
  constructor({ chapters, stamps = [], showBook = true }) {
    this.chapters = chapters;
    this.stamps = new Set(stamps);
    this.group = new THREE.Group();
    this.group.name = 'PaperBook';
    this.hasPages = showBook;
    this.group.position.set(0, showBook ? 0.04 : 0, showBook ? 0.28 : 0);
    this.current = 0;
    this.turn = null;
    this.idleTime = 0;
    this.onTextureSwap = null;

    if (this.hasPages) {
      this.buildCover();
      this.buildPageBlocks();
      this.buildBasePages();
      this.buildBinding();
      this.buildBookmarks();
      this.buildCornerCurl();

      this.turningPage = new TurningPage();
      this.group.add(this.turningPage.group);
      this.setIdleSpread(0);
    } else {
      // Keep a transform root for chapters, but render no paper, cover or binding.
      this.turningPage = null;
      this.leftPage = null;
      this.rightPage = null;
    }
  }

  buildCover() {
    const coverGroup = new THREE.Group();
    const coverMat = makePaperMaterial('#14284F', { roughness: 0.74, useBump: true });
    coverMat.bumpScale = 0.018;
    const cover = makeMesh(
      new RoundedBoxGeometry(BOOK_METRICS.coverWidth, 0.28, BOOK_METRICS.coverDepth, 3, 0.11),
      coverMat,
    );
    cover.position.y = 0.14;
    cover.receiveShadow = true;
    cover.castShadow = true;
    coverGroup.add(cover);

    // Inner cover lip visible around the page block.
    const lip = makeMesh(
      new RoundedBoxGeometry(BOOK_METRICS.coverWidth - 0.12, 0.05, BOOK_METRICS.coverDepth - 0.12, 2, 0.08),
      makePaperMaterial('#1E3A66', { roughness: 0.84 }),
    );
    lip.position.y = 0.295;
    coverGroup.add(lip);

    const goldMat = makePaperMaterial('#0F1F3D', { roughness: 0.7 });
    const borderInset = 0.22;
    const borderDepth = BOOK_METRICS.coverDepth - 0.36;
    for (const x of [-BOOK_METRICS.coverWidth / 2 + borderInset, BOOK_METRICS.coverWidth / 2 - borderInset]) {
      const strip = paperBox(0.018, 0.012, borderDepth, C.goldDeep, { material: goldMat, radius: 0.004, segments: 1, cast: false });
      strip.position.set(x, 0.287, 0);
      coverGroup.add(strip);
    }
    for (const z of [-BOOK_METRICS.coverDepth / 2 + borderInset, BOOK_METRICS.coverDepth / 2 - borderInset]) {
      const strip = paperBox(BOOK_METRICS.coverWidth - 0.4, 0.012, 0.018, C.goldDeep, { material: goldMat, radius: 0.004, segments: 1, cast: false });
      strip.position.set(0, 0.287, z);
      coverGroup.add(strip);
    }

    // Four brass corner protectors.
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const shape = new THREE.Shape();
        const size = 0.58;
        shape.moveTo(0, 0);
        shape.lineTo(size, 0);
        shape.lineTo(0, size * 0.8);
        shape.closePath();
        const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.025, bevelEnabled: false });
        const corner = new THREE.Mesh(geo, goldMat);
        corner.rotation.x = -Math.PI / 2;
        corner.position.set(
          sx * (BOOK_METRICS.coverWidth / 2 - 0.28),
          0.278,
          sz * (BOOK_METRICS.coverDepth / 2 - 0.24),
        );
        corner.rotation.z = sx === sz ? Math.PI : 0;
        corner.scale.set(sx, sz, 1);
        corner.castShadow = true;
        coverGroup.add(corner);
      }
    }

    // Central raised spine, visible in the gutter.
    const spine = makeMesh(
      new RoundedBoxGeometry(0.42, 0.09, BOOK_METRICS.coverDepth - 0.08, 2, 0.035),
      makePaperMaterial('#183C32', { roughness: 0.7 }),
    );
    spine.position.set(0, 0.3, 0);
    coverGroup.add(spine);

    const spineGold = paperBox(0.025, 0.008, BOOK_METRICS.coverDepth - 0.42, C.goldDeep, {
      material: goldMat,
      radius: 0.002,
      segments: 1,
      cast: false,
    });
    spineGold.position.set(0, 0.35, 0);
    coverGroup.add(spineGold);

    const shadow = contactShadow(BOOK_METRICS.coverWidth + 2.2, BOOK_METRICS.coverDepth + 2.1, 0.78);
    shadow.position.y = -0.018;
    shadow.renderOrder = -3;
    this.group.add(shadow);

    this.group.add(coverGroup);
    this.cover = cover;
  }

  buildPageBlocks() {
    const blockGroup = new THREE.Group();
    const layerCount = 9;
    // A printed front edge makes the sheet stack legible from the reader's angle.
    const edgeCanvas = document.createElement('canvas');
    edgeCanvas.width = 512;
    edgeCanvas.height = 128;
    const edgeCtx = edgeCanvas.getContext('2d');
    edgeCtx.fillStyle = '#EED9B4';
    edgeCtx.fillRect(0, 0, 512, 128);
    for (let y = 0; y < 128; y += 5) {
      edgeCtx.fillStyle = y % 10 === 0 ? 'rgba(120, 92, 56, .2)' : 'rgba(255, 250, 235, .34)';
      edgeCtx.fillRect(0, y, 512, 1.1);
    }
    for (let i = 0; i < 260; i += 1) {
      edgeCtx.fillStyle = i % 3 === 0 ? 'rgba(120, 90, 53, .08)' : 'rgba(255, 250, 235, .18)';
      edgeCtx.fillRect(Math.random() * 512, Math.random() * 128, 1, 1);
    }
    const edgeTexture = canvasTexture(edgeCanvas);
    const edgeMaterial = new THREE.MeshStandardMaterial({
      map: edgeTexture,
      color: '#fff9ec',
      roughness: 0.98,
      metalness: 0,
    });
    for (const side of ['left', 'right']) {
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(PW - 0.06, 0.255), edgeMaterial);
      panel.position.set(side === 'left' ? -PW / 2 : PW / 2, 0.425, PD / 2 + 0.024);
      panel.receiveShadow = true;
      blockGroup.add(panel);
    }
    for (const side of ['left', 'right']) {
      for (let i = 0; i < layerCount; i += 1) {
        const t = i / (layerCount - 1);
        const width = PW - 0.03 - t * 0.035;
        const height = 0.033;
        const depth = PD - 0.015 - t * 0.012;
        const color = i % 2 === 0 ? '#F3E1BF' : '#EAD3AA';
        const layer = paperBox(width, height, depth, color, {
          radius: 0.016,
          segments: 1,
          cast: false,
          position: [side === 'left' ? -PW / 2 - 0.012 : PW / 2 + 0.012, 0.295 + i * height, 0],
        });
        blockGroup.add(layer);
      }
      // A gold page-edge highlight.
      const edge = paperBox(0.012, 0.29, PD - 0.06, '#D8AE63', {
        radius: 0.003,
        segments: 1,
        cast: false,
        position: [side === 'left' ? -PW - 0.025 : PW + 0.025, 0.415, 0],
      });
      blockGroup.add(edge);
    }

    // Six stacked paper ridges peeking out from the front edge.
    for (const side of ['left', 'right']) {
      for (let i = 0; i < 7; i += 1) {
        const ridge = paperBox(PW * (0.84 + i * 0.02), 0.006, 0.018, i % 2 ? '#E4CEA4' : '#F2E2C1', {
          radius: 0.002,
          segments: 1,
          cast: false,
          position: [side === 'left' ? -PW / 2 : PW / 2, 0.34 + i * 0.029, PD / 2 + 0.018 + i * 0.001],
        });
        blockGroup.add(ridge);
      }
    }
    this.pageBlocks = blockGroup;
    this.group.add(blockGroup);
  }

  buildBasePages() {
    this.leftPageGeometry = makeBasePageGeometry('left');
    this.rightPageGeometry = makeBasePageGeometry('right');
    this.leftTexture = getPageTexture(this.chapters[this.current], 'left', this.stamps.has(this.chapters[this.current].id));
    this.rightTexture = getPageTexture(this.chapters[this.current], 'right', this.stamps.has(this.chapters[this.current].id));
    this.leftPageMaterial = pageMaterial(this.leftTexture);
    this.rightPageMaterial = pageMaterial(this.rightTexture);

    this.leftPage = makeMesh(this.leftPageGeometry, this.leftPageMaterial);
    this.leftPage.name = 'left-page';
    this.leftPage.userData.pageSide = 'left';
    this.rightPage = makeMesh(this.rightPageGeometry, this.rightPageMaterial);
    this.rightPage.name = 'right-page';
    this.rightPage.userData.pageSide = 'right';

    this.group.add(this.leftPage, this.rightPage);
  }

  buildBinding() {
    const gutter = new THREE.Group();
    const gutterShadow = paperBox(0.12, 0.03, PD + 0.08, '#1D2338', {
      radius: 0.012,
      segments: 2,
      cast: false,
      position: [0, TOP_Y - 0.095, 0],
    });
    gutterShadow.material = makePaperMaterial('#2E2B3A', { roughness: 1 });
    gutter.add(gutterShadow);

    const threadMat = new THREE.LineBasicMaterial({ color: '#D3A96B', transparent: true, opacity: 0.9 });
    for (let i = 0; i < 8; i += 1) {
      const z = -PD / 2 + 0.48 + i * ((PD - 0.96) / 7);
      const line = makeThreadStitch(0.3, '#D3A96B');
      line.position.set(0, TOP_Y + 0.001, z);
      line.rotation.x = -0.02;
      gutter.add(line);
      const knot = new THREE.Mesh(new THREE.CircleGeometry(0.016, 6), makePaperMaterial('#D1A55C', { side: THREE.DoubleSide }));
      knot.rotation.x = -Math.PI / 2;
      knot.position.set(0, TOP_Y + 0.006, z);
      gutter.add(knot);
    }
    // Thread running down the gutter.
    const stitchPositions = [];
    for (let i = 0; i < 8; i += 1) {
      const z = -PD / 2 + 0.48 + i * ((PD - 0.96) / 7);
      stitchPositions.push(new THREE.Vector3(0, TOP_Y + 0.01, z));
    }
    const seamLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(stitchPositions),
      new THREE.LineBasicMaterial({ color: '#3B2E21', transparent: true, opacity: 0.4 }),
    );
    gutter.add(seamLine);
    this.group.add(gutter);
  }


  buildBookmarks() {
    this.bookmarks = new THREE.Group();
    this.group.add(this.bookmarks);
  }
  // buildBookmarks() {
  //   this.bookmarks = new THREE.Group();
  //   const ribbon = new THREE.Group();
  //   const segments = 20;
  //   const x = -0.62;
  //   const width = 0.22;
  //   const positions = [];
  //   const uvs = [];
  //   const indices = [];
  //   for (let i = 0; i <= segments; i += 1) {
  //     const t = i / segments;
  //     const fold = Math.max(0, Math.min(1, (t - 0.5) / 0.5));
  //     const eased = fold * fold * (3 - 2 * fold);
  //     const y = TOP_Y + 0.035 - eased * 0.46;
  //     const z = 2.15 + t * 0.94;
  //     positions.push(x - width / 2, y, z, x + width / 2, y, z);
  //     uvs.push(0, t, 1, t);
  //     if (i < segments) {
  //       const a = i * 2;
  //       indices.push(a, a + 2, a + 1, a + 2, a + 3, a + 1);
  //     }
  //   }
  //   const geometry = new THREE.BufferGeometry();
  //   geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  //   geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  //   geometry.setIndex(indices);
  //   geometry.computeVertexNormals();
  //   const mesh = new THREE.Mesh(
  //     geometry,
  //     makePaperMaterial(C.terracotta, { side: THREE.DoubleSide, roughness: 1 }),
  //   );
  //   mesh.castShadow = true;
  //   mesh.receiveShadow = true;
  //   ribbon.add(mesh);
  //   const stitch = paperBox(0.026, 0.012, 0.56, '#EFD29D', {
  //     radius: 0.005,
  //     segments: 1,
  //     position: [x, TOP_Y + 0.045, 2.46],
  //     cast: false,
  //   });
  //   ribbon.add(stitch);
  //   const tip = makeMesh(
  //     new THREE.ShapeGeometry((() => {
  //       const shape = new THREE.Shape();
  //       shape.moveTo(-width / 2, 0.07);
  //       shape.lineTo(width / 2, 0.07);
  //       shape.lineTo(0, -0.07);
  //       shape.closePath();
  //       return shape;
  //     })(), 2),
  //     makePaperMaterial('#9D4736', { side: THREE.DoubleSide }),
  //   );
  //   tip.position.set(x, TOP_Y - 0.414, 3.07);
  //   ribbon.add(tip);
  //   const brassTip = makeMesh(
  //     new THREE.BoxGeometry(width * 0.8, 0.04, 0.02),
  //     makePaperMaterial(C.goldDeep, { roughness: 0.6 }),
  //   );
  //   brassTip.position.set(x, TOP_Y - 0.36, 3.065);
  //   ribbon.add(brassTip);
  //   ribbon.userData.phase = 1.2;
  //   this.bookmarks.add(ribbon);
  //   this.group.add(this.bookmarks);
  // }

  buildCornerCurl() {
    // A small sheet corner that gives the right page a tactile curl.
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.quadraticCurveTo(0.3, 0.11, 0.49, 0.28);
    shape.quadraticCurveTo(0.17, 0.21, 0, 0.13);
    shape.closePath();
    const geo = new THREE.ShapeGeometry(shape, 8);
    geo.rotateX(-Math.PI / 2);
    const mat = makePaperMaterial('#F4E4C3', { side: THREE.DoubleSide });
    this.cornerCurl = new THREE.Group();
    const curl = new THREE.Mesh(geo, mat);
    curl.position.y = TOP_Y + 0.018;
    curl.rotation.x = -0.08;
    this.cornerCurl.add(curl);
    const shadowCurl = new THREE.Mesh(
      geo.clone(),
      new THREE.MeshBasicMaterial({ color: '#45372A', transparent: true, opacity: 0.08, depthWrite: false }),
    );
    shadowCurl.rotation.x = -Math.PI / 2;
    shadowCurl.position.set(0.012, TOP_Y + 0.013, 0.02);
    this.cornerCurl.add(shadowCurl);
    this.cornerCurl.position.set(PW - 0.6, 0, PD / 2 - 0.36);
    this.group.add(this.cornerCurl);
  }

  baseTexturesForSpread(index) {
    const chapter = this.chapters[index];
    return {
      left: getPageTexture(chapter, 'left', this.stamps.has(chapter.id)),
      right: getPageTexture(chapter, 'right', this.stamps.has(chapter.id)),
    };
  }

  setIdleSpread(index) {
    this.current = index;
    if (!this.hasPages) return;
    const textures = this.baseTexturesForSpread(index);
    this.leftPageMaterial.map = textures.left;
    this.rightPageMaterial.map = textures.right;
    this.leftPageMaterial.needsUpdate = true;
    this.rightPageMaterial.needsUpdate = true;
    this.turningPage.group.visible = false;
    this.turn = null;
  }

  refreshStampTextures(stamps) {
    this.stamps = new Set(stamps);
    if (!this.hasPages || this.turn) return;
    const textures = this.baseTexturesForSpread(this.current);
    this.leftPageMaterial.map = textures.left;
    this.leftPageMaterial.needsUpdate = true;
    this.rightPageMaterial.needsUpdate = true;
  }

  startTurn(from, to, mode) {
    if (!this.hasPages) return;
    const fromTextures = this.baseTexturesForSpread(from);
    const toTextures = this.baseTexturesForSpread(to);
    if (mode === 'forward') {
      this.leftPageMaterial.map = fromTextures.left;
      this.rightPageMaterial.map = toTextures.right;
      this.turningPage.attachMaterials(fromTextures.right, toTextures.left);
    } else {
      this.leftPageMaterial.map = toTextures.left;
      this.rightPageMaterial.map = fromTextures.right;
      this.turningPage.attachMaterials(toTextures.right, fromTextures.left);
    }
    this.leftPageMaterial.needsUpdate = true;
    this.rightPageMaterial.needsUpdate = true;
    this.turningPage.update(0, mode);
    this.turningPage.group.visible = true;
    this.turn = { from, to, mode, progress: 0 };
    this.cornerCurl.visible = false;
  }

  setTurnProgress(progress) {
    if (!this.hasPages || !this.turn) return;
    const p = Math.max(0, Math.min(1, progress));
    this.turn.progress = p;
    this.turningPage.update(p, this.turn.mode);
  }

  completeTurn() {
    if (!this.hasPages || !this.turn) return this.current;
    const target = this.turn.to;
    this.turn = null;
    this.turningPage.group.visible = false;
    this.current = target;
    const textures = this.baseTexturesForSpread(target);
    this.leftPageMaterial.map = textures.left;
    this.rightPageMaterial.map = textures.right;
    this.leftPageMaterial.needsUpdate = true;
    this.rightPageMaterial.needsUpdate = true;
    this.cornerCurl.visible = true;
    return target;
  }

  cancelTurn() {
    if (!this.hasPages || !this.turn) return this.current;
    const from = this.turn.from;
    this.turn = null;
    this.turningPage.group.visible = false;
    this.current = from;
    const textures = this.baseTexturesForSpread(from);
    this.leftPageMaterial.map = textures.left;
    this.rightPageMaterial.map = textures.right;
    this.leftPageMaterial.needsUpdate = true;
    this.rightPageMaterial.needsUpdate = true;
    this.cornerCurl.visible = true;
    return from;
  }

  update(dt, elapsed, reducedMotion = false) {
    this.idleTime += dt;
    if (this.hasPages && !this.turn && this.cornerCurl.visible) {
      const pulse = reducedMotion ? 0 : Math.sin(this.idleTime * 1.5) * 0.004;
      this.cornerCurl.position.y = pulse;
      this.cornerCurl.rotation.y = Math.sin(this.idleTime * 0.7) * 0.008;
    }
    if (this.bookmarks) {
      for (const group of this.bookmarks.children) {
        const phase = group.userData.phase || 0;
        group.position.y = reducedMotion ? 0 : Math.sin(this.idleTime * 1.1 + phase) * 0.0025;
      }
    }
  }
}
