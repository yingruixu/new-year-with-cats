import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const C = {
  paper: '#F5E7CC',
  cream: '#FFF6E4',
  gold: '#F6D38A',
  goldDeep: '#D8A855',
  brass: '#C9A460',
  terracotta: '#C85A4A',
  ink: '#3E3227',
  night: '#14284F',
  blue: '#254272',
  moss: '#8FA684',
};

let paperBump = null;

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

export function canvasTexture(canvas) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function getPaperBump() {
  if (paperBump) return paperBump;
  const c = makeCanvas(256, 256);
  const g = c.getContext('2d');
  g.fillStyle = '#808080';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6000; i++) {
    const v = 110 + Math.random() * 50;
    g.fillStyle = `rgb(${v},${v},${v})`;
    g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  paperBump = new THREE.CanvasTexture(c);
  paperBump.wrapS = paperBump.wrapT = THREE.RepeatWrapping;
  paperBump.repeat.set(6, 6);
  return paperBump;
}

export function makePaperMaterial(color, opts = {}) {
  const { roughness = 0.9, metalness = 0, side = THREE.FrontSide, useBump = true } = opts;
  const mat = new THREE.MeshStandardMaterial({ color, roughness, metalness, side });
  if (useBump) { mat.bumpMap = getPaperBump(); mat.bumpScale = 0.008; }
  return mat;
}

export function makeMesh(geometry, material, opts = {}) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = opts.cast !== false;
  mesh.receiveShadow = opts.receive !== false;
  return mesh;
}

export function paperBox(w, h, d, color, opts = {}) {
  const radius = Math.min(opts.radius ?? 0.03, w / 2, h / 2, d / 2);
  const geo = new RoundedBoxGeometry(w, h, d, opts.segments ?? 2, radius);
  const mat = opts.material || makePaperMaterial(color);
  const mesh = makeMesh(geo, mat, { cast: opts.cast !== false });
  if (opts.position) mesh.position.set(...opts.position);
  return mesh;
}

export function makeThreadStitch(width = 0.3, color = '#D3A96B') {
  const pts = [];
  for (let i = 0; i <= 10; i++) {
    pts.push(new THREE.Vector3(-width / 2 + (width * i) / 10, i % 2 === 0 ? 0 : 0.002, 0));
  }
  return new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(pts),
    new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.9 }),
  );
}

export function contactShadow(width, depth, opacity = 0.5) {
  const c = makeCanvas(256, 256);
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(128, 128, 10, 128, 128, 124);
  grd.addColorStop(0, `rgba(2,6,16,${opacity})`);
  grd.addColorStop(0.55, `rgba(2,6,16,${opacity * 0.42})`);
  grd.addColorStop(1, 'rgba(2,6,16,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 256, 256);
  const mat = new THREE.MeshBasicMaterial({ map: canvasTexture(c), transparent: true, depthWrite: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), mat);
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

export function makeDeskTexture() {
  const c = makeCanvas(512, 512);
  const g = c.getContext('2d');
  g.fillStyle = '#1B2D4E';
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 5000; i++) {
    g.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.05)';
    g.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  const tex = canvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function makeStar(radius = 0.12, color = C.gold, depth = 0.02) {
  const shape = new THREE.Shape();
  const spikes = 5;
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? radius : radius * 0.45;
    const a = (i / (spikes * 2)) * Math.PI * 2 - Math.PI / 2;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
  const mesh = new THREE.Mesh(geo, makePaperMaterial(color, { roughness: 0.55, metalness: 0.25 }));
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

/* 可复现随机数：characters.js 的 paperFinish 需要 */
export function random(seed = 1) {
  let a = (seed >>> 0) || 1;
  return function () {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}