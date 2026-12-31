import * as THREE from 'three';
import { buildDecor, solidBounds, DECOR } from './decorModels.js';
import { createDecorTray } from './decorTray.js';
import { createStickers } from '../stickers.js';

/* 装饰房间：抽屉里的摆件能拖入、缩放、删除；原有家具、桌上摆设和小猫能挪动、归位。刷新后还在 */
const DECOR_KEY = 'cats-decor-v1';
const ROOM_KEY = 'cats-room-v1';
const LIMIT_X = 4.9;
const LIMIT_Z = 3.1;
const RUG_TOP = 0.075; // 毛毯上东西的脚底高度
// 房间里没有固定家具的地面位置 [x, z]
const SPOTS = [
  [-1.6, 1.5], [1.4, 1.6], [0.8, 2.5], [-1.1, 2.6], [1.9, 2.7],
  [-2.4, 2.6], [3.6, 2.7], [-3.8, 2.6], [-4.4, 0], [4.5, 0], [0.1, 2.9],
];
const STACKABLE = new Set(['table', 'stump', 'toast', 'blanket', 'scratcher', 'blackChair', 'creamChair', 'acornMat', 'ballCatMat', 'catPost', 'greyBench', 'cubeShelf']); // 上面还能再摆东西
const FURNITURE = ['rug', 'bread', 'catTree', 'tea', 'sofa', 'sideTable', 'tvStand', 'heater', 'stump', 'scratcher'];
// 墙上的东西：后面没有墙，挂在地板后沿一个看不见的竖直面上
const HANGABLE = new Set(DECOR.filter((entry) => entry.hang).map((entry) => entry.id));
const BACK_Z = -3.15;
const BACK = new THREE.Plane(new THREE.Vector3(0, 0, 1), -BACK_Z);
const HANG_MIN = 0.15;
const HANG_MAX = 3;
// 轻点时挂的位置 [x, 中心高度]：左半边被电视和猫爬架挡着，都放在右边
const HANG_SPOTS = [[2, 2.15], [4.1, 2.15], [0.9, 2.2], [3.1, 2.3]];
const UP = new THREE.Vector3(0, 1, 0);
const DOWN = new THREE.Vector3(0, -1, 0);
const { clamp } = THREE.MathUtils;

/* 物体自身坐标系里的包围盒（不算软阴影） */
function localBounds(root) {
  root.updateWorldMatrix(true, true);
  const inverse = root.matrixWorld.clone().invert();
  const box = new THREE.Box3();
  const part = new THREE.Box3();
  root.traverse((mesh) => {
    if (!mesh.isMesh || !mesh.visible || mesh.userData.softShadow) return;
    const source = mesh.isInstancedMesh ? mesh : mesh.geometry; // 实例化网格要算上每个实例
    if (!source.boundingBox) source.computeBoundingBox();
    part.copy(source.boundingBox).applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, mesh.matrixWorld));
    box.union(part);
  });
  return box;
}

export function createDecorator(room, getCamera) {
  const layer = new THREE.Group();
  layer.name = 'Decorations';
  room.add(layer);

  const items = new Map();  // id → 抽屉摆件和房间原有物品
  const byRoot = new Map(); // Object3D → item
  const raycaster = new THREE.Raycaster();
  const canvas = () => document.getElementById('scene-canvas');
  let selected = null;
  let drag = null;
  let serial = 0;
  let shown = false;

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.92, 1, 64),
    new THREE.MeshBasicMaterial({
      color: '#FFD98A', transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.renderOrder = 2;
  ring.userData.softShadow = true;

  const bar = document.createElement('div');
  bar.className = 'decor-bar';
  bar.hidden = true;
  // only：'decor' 只给抽屉摆件，'room' 只给房间原有物品
  const buttons = [
    ['↻', '转一下', null, () => turn()],
    ['－', '缩小', 'decor', () => resize(1 / 1.12)],
    ['＋', '放大', 'decor', () => resize(1.12)],
    ['✕', '删除', 'decor', () => remove(selected)],
    ['⌂', '放回原位', 'room', () => { goHome(selected); save(); }],
  ].map(([label, title, only, action]) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.title = title;
    button.setAttribute('aria-label', title);
    button.addEventListener('click', action);
    bar.appendChild(button);
    return { button, only };
  });
  document.body.appendChild(bar);

  const stickers = createStickers({ isOverDrawer: (x, y) => tray.contains(x, y), onSelect: () => select(null) });
  const tray = createDecorTray({ onGrab: grabFromTray, onClear: clearAll, onRestore: restoreRoom, stickers });

  /* ---------- 物品登记 ---------- */
  function add(item) {
    items.set(item.id, item);
    byRoot.set(item.root, item);
    return item;
  }

  /* 让物体里的每块网格都能被点中 */
  function tag(item) {
    item.root.traverse((mesh) => {
      if (mesh.isMesh && !mesh.isInstancedMesh && !mesh.userData.softShadow) mesh.userData.interaction = item.interaction;
    });
  }

  function createItem(type, { x = 0, y = 0, z = 1.8, rot = 0, scale = 1, hung = false } = {}) {
    const body = buildDecor(type);
    if (!body) return null;
    const root = new THREE.Group();
    root.add(body);
    root.position.set(x, y, z);
    root.rotation.y = rot;
    root.scale.setScalar(scale);
    root.userData.noSurface = !STACKABLE.has(type);
    layer.add(root);

    const item = add({ id: `decor:${++serial}`, kind: 'decor', type, root, scale, pop: 1 });
    item.interaction = { id: item.id, visualRoot: body };
    tag(item);
    if (hung && HANGABLE.has(type)) {
      setHung(item, true);
      root.rotation.y = rot;
    }
    // 立牌要等图片加载完才有网格：补上点击，选中圈也按实际大小重画
    body.userData.ready?.then(() => { tag(item); if (selected === item) select(item); });
    return item;
  }

  /* 挂起来时收掉支架、墙板和影子，斜靠着的摆正；放回地上再装回去 */
  function setHung(item, hung) {
    if (!!item.hung === hung) return;
    item.hung = hung;
    item.root.traverse((part) => {
      if (part === ring) return;
      const { stand, softShadow, lean } = part.userData;
      if (stand || softShadow) part.visible = !hung;
      if (lean) part.rotation.x = hung ? 0 : lean;
    });
    if (hung) item.root.rotation.y = 0;
    // 地图最大，往后靠一点，别挡住叠在上面的挂件
    item.root.children[0].position.z = hung && item.type === 'worldMap' ? -0.1 : 0;
    if (selected === item) select(item);
  }

  function addOriginal(kind, key, root) {
    const item = add({ id: `room:${key}`, kind, key, root });
    item.home = { position: footOf(item), rot: root.rotation.y };
    item.lift = kind === 'furniture' ? root.position.y - floorHeight(root.position.x, root.position.z) : 0;
    if (kind === 'cat' || root.userData.photo) return item; // 小猫和相框沿用自己的点击交互
    item.interaction = { id: item.id, visualRoot: root, hoverScale: kind === 'rug' ? 1 : undefined };
    tag(item);
    return item;
  }

  function registerRoom() {
    room.updateWorldMatrix(true, true);
    // 桌上的摆设要能单独拿起来：先挂到房间下（位置不变）
    const ware = [...(room.userData.tea?.getObjectByName('TableSetting')?.children ?? [])];
    ware.forEach((object) => room.attach(object));
    FURNITURE.forEach((key) => {
      if (room.userData[key]) addOriginal(key === 'rug' ? 'rug' : 'furniture', key, room.userData[key]);
    });
    ware.forEach((object, i) => {
      object.userData.noSurface = true;
      const item = addOriginal('ware', `ware${i}`, object);
      object.children.forEach((child) => child.addEventListener('built', () => tag(item))); // 立牌要等图片加载完
    });
    room.children.filter((child) => child.userData.catKey)
      .forEach((cat) => addOriginal('cat', cat.userData.catKey, cat));
    // 相框按桌上摆设算：能挪、能转、跟着桌子走
    room.children.filter((child) => child.userData.photo)
      .forEach((photo) => addOriginal('ware', photo.userData.photo, photo));

    // 原本就摆在家具上的（猫爬架顶的、沙发上的、桌上的），"原位"跟着那件家具走
    items.forEach((item) => {
      const support = supportOf(item);
      if (!support) return;
      item.on = {
        base: support,
        offset: footOf(item).sub(footOf(support)).applyAxisAngle(UP, -support.root.rotation.y),
        turn: item.root.rotation.y - support.root.rotation.y,
      };
    });
  }

  function homeOf(item) {
    if (item.on) {
      const { base, offset, turn } = item.on;
      return {
        position: offset.clone().applyAxisAngle(UP, base.root.rotation.y).add(footOf(base)),
        rot: item.kind === 'cat' ? item.home.rot : base.root.rotation.y + turn,
      };
    }
    const position = item.home.position.clone();
    if (item.kind !== 'rug') position.y = groundY(item, position.x, position.z);
    return { position, rot: item.home.rot };
  }

  /* ---------- 位置与地面 ---------- */
  // 小猫每帧按 baseY 起跳，读写脚底高度都要走它
  function footOf({ root }) {
    return new THREE.Vector3(root.position.x, root.userData.baseY ?? root.position.y, root.position.z);
  }

  function setFoot({ root }, point) {
    root.position.copy(point);
    if (root.userData.baseY !== undefined) root.userData.baseY = point.y;
  }

  function floorHeight(x, z) {
    const { rug } = room.userData;
    if (!rug) return 0;
    const radius = rug.children[0].geometry.parameters.radius * rug.scale.x;
    return Math.hypot(x - rug.position.x, z - rug.position.z) < radius ? RUG_TOP : 0;
  }

  function groundY(item, x, z) {
    return (item.lift ?? 0) + floorHeight(x, z);
  }

  const isGround = (object) => object === room.userData.floor || object.parent === room.userData.rug;

  function surfaces(skip) {
    const list = [];
    const walk = (object) => {
      const { catKey, noSurface, softShadow } = object.userData;
      if (skip?.has(object) || !object.visible || catKey || noSurface) return;
      if (object.isMesh && !object.isInstancedMesh && !softShadow) list.push(object);
      object.children.forEach(walk);
    };
    walk(room);
    return list;
  }

  /* ---------- 摞在上面的东西（跟着一起走） ---------- */
  function supportOf(item) {
    const foot = footOf(item);
    if (item.hung || item.kind === 'rug' || foot.y <= RUG_TOP + 0.01) return null; // 挂着的或本来就在地上
    room.updateWorldMatrix(true, true);
    raycaster.set(room.localToWorld(foot.clone().setY(foot.y + 0.2)), DOWN);
    const hit = raycaster.intersectObjects(surfaces(new Set([item.root])), false)[0];
    if (!hit || room.worldToLocal(hit.point.clone()).y < foot.y - 0.4) return null;
    for (let object = hit.object; object && object !== room; object = object.parent) {
      if (byRoot.has(object)) return byRoot.get(object);
    }
    return null;
  }

  function ridersOf(base) {
    const supports = [...items.values()].filter((item) => item !== base).map((item) => [item, supportOf(item)]);
    const set = new Set([base]);
    for (let size = 0; size !== set.size;) {
      size = set.size;
      supports.forEach(([item, support]) => { if (set.has(support)) set.add(item); });
    }
    set.delete(base);
    return [...set];
  }

  function moveTo(item, point, riders) {
    const delta = point.clone().sub(footOf(item));
    setFoot(item, point);
    riders.forEach((rider) => setFoot(rider, footOf(rider).add(delta)));
  }

  function turnBy(item, angle, riders) {
    const pivot = footOf(item);
    item.root.rotation.y += angle;
    riders.forEach((rider) => {
      setFoot(rider, footOf(rider).sub(pivot).applyAxisAngle(UP, angle).add(pivot));
      if (rider.kind !== 'cat') rider.root.rotation.y += angle; // 小猫是纸片，转身会看不见
    });
  }

  /* 下面的东西被抽走了：落到下一层 */
  function drop(item) {
    const foot = footOf(item);
    room.updateWorldMatrix(true, true);
    raycaster.set(room.localToWorld(foot.clone().setY(foot.y + 0.2)), DOWN);
    const hit = raycaster.intersectObjects(surfaces(new Set([item.root])), false)[0];
    const y = hit && !isGround(hit.object) ? room.worldToLocal(hit.point.clone()).y : groundY(item, foot.x, foot.z);
    setFoot(item, foot.setY(y));
  }

  const dropAll = (list) => list.sort((a, b) => footOf(a).y - footOf(b).y).forEach(drop);

  /* 毛毯挪走以后，地上的东西跟着垫高或落下 */
  function settleGround() {
    const settle = (item) => {
      const foot = footOf(item);
      if (foot.y - (item.lift ?? 0) > RUG_TOP + 0.01) return; // 在家具上的不动
      const y = groundY(item, foot.x, foot.z);
      if (y !== foot.y) moveTo(item, foot.setY(y), ridersOf(item));
    };
    const all = [...items.values()].filter((item) => item.kind !== 'rug');
    all.filter((item) => item.kind === 'furniture').forEach(settle);
    all.filter((item) => item.kind !== 'furniture').forEach(settle);
  }

  /* ---------- 选中与工具条 ---------- */
  function select(item) {
    selected = item;
    bar.hidden = !item;
    if (!item) {
      ring.removeFromParent();
      return;
    }
    const group = item.kind === 'decor' ? 'decor' : 'room';
    buttons.forEach(({ button, only }) => { button.hidden = !!only && only !== group; });

    // 选中圈贴着占地大小
    const box = localBounds(item.root);
    if (box.isEmpty()) box.set(new THREE.Vector3(-0.2, 0, -0.15), new THREE.Vector3(0.2, 0.4, 0.15));
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    item.top = box.max.y;
    item.root.add(ring);
    const ringY = item.hung ? box.min.y - 0.06 : item.kind === 'rug' ? 0.11 : 0.04;
    ring.position.set(center.x, ringY, center.z);
    ring.scale.set(size.x * 0.56 + 0.06, Math.max(size.z * 0.56 + 0.06, item.hung ? 0.3 : 0), 1);
  }

  function remove(item) {
    if (item?.kind !== 'decor') return;
    const riders = ridersOf(item);
    if (selected === item) select(null);
    item.root.removeFromParent();
    items.delete(item.id);
    byRoot.delete(item.root);
    dropAll(riders);
    save();
  }

  function turn() {
    if (!selected) return;
    const riders = ridersOf(selected);
    turnBy(selected, Math.PI / 8, riders);
    if (selected.kind === 'furniture') keepOnFloor(selected, riders);
    save();
  }

  /* 大件转过身后如果探出地板，往里收一点 */
  function keepOnFloor(item, riders) {
    room.updateWorldMatrix(true, true);
    const foot = footOf(item);
    const { width, height } = room.userData.floor.geometry.parameters;
    const box = solidBounds(item.root).applyMatrix4(room.matrixWorld.clone().invert());
    const push = (half, min, max) => Math.max(0, -half - min) - Math.max(0, max - half);
    const x = foot.x + push(width / 2, box.min.x, box.max.x);
    const z = foot.z + push(height / 2, box.min.z, box.max.z);
    if (x !== foot.x || z !== foot.z) moveTo(item, new THREE.Vector3(x, groundY(item, x, z), z), riders);
  }

  function resize(factor) {
    if (selected?.kind !== 'decor') return;
    const riders = ridersOf(selected);
    selected.scale = clamp(selected.scale * factor, 0.5, 1.8);
    selected.root.scale.setScalar(selected.scale);
    dropAll(riders);
    save();
  }

  function goHome(item) {
    const riders = ridersOf(item);
    const home = homeOf(item);
    turnBy(item, home.rot - item.root.rotation.y, riders);
    moveTo(item, home.position, riders);
    if (item.kind === 'rug') settleGround();
  }

  function clearAll() {
    const decor = [...items.values()].filter((item) => item.kind === 'decor');
    if (!decor.length || !window.confirm('把摆上去的装饰全部收起来吗？')) return;
    select(null);
    // 坐在摆件上的小猫和原有物品要落下来
    const stranded = [...items.values()].filter((item) => item.kind !== 'decor' && supportOf(item)?.kind === 'decor');
    decor.forEach((item) => {
      item.root.removeFromParent();
      items.delete(item.id);
      byRoot.delete(item.root);
    });
    dropAll(stranded);
    save();
  }

  function restoreRoom() {
    if (!window.confirm('把家具和小猫都放回原来的位置吗？')) return;
    select(null);
    const originals = [...items.values()].filter((item) => item.kind !== 'decor');
    // 先让毛毯和家具带着上面的东西回去，再把小猫和桌上摆设各归各位
    originals.filter((item) => item.kind === 'rug').forEach(goHome);
    originals.filter((item) => item.kind === 'furniture').forEach(goHome);
    originals.filter((item) => item.kind === 'cat' || item.kind === 'ware').forEach((item) => {
      const home = homeOf(item);
      setFoot(item, home.position);
      item.root.rotation.y = home.rot;
    });
    save();
  }

  /* ---------- 存取 ---------- */
  function save() {
    const decor = [];
    const moved = {};
    items.forEach((item) => {
      const foot = footOf(item);
      const { x, y, z } = foot;
      const rot = item.root.rotation.y;
      if (item.kind === 'decor') decor.push({ type: item.type, x, y, z, rot, scale: item.scale, hung: item.hung || undefined });
      else if (foot.distanceTo(item.home.position) > 0.001 || Math.abs(rot - item.home.rot) > 0.001) {
        moved[item.key] = { x, y, z, rot };
      }
    });
    try {
      localStorage.setItem(DECOR_KEY, JSON.stringify(decor));
      localStorage.setItem(ROOM_KEY, JSON.stringify(moved));
    } catch {
      // 隐私模式等情况下存不了，本次照常使用
    }
  }

  function read(key) {
    try {
      return JSON.parse(localStorage.getItem(key));
    } catch {
      return null;
    }
  }

  function load() {
    const decor = read(DECOR_KEY);
    if (Array.isArray(decor)) decor.forEach((entry) => createItem(entry.type, entry));
    const moved = read(ROOM_KEY) ?? {};
    Object.entries(moved).forEach(([key, pose]) => {
      const item = items.get(`room:${key}`);
      if (!item || ![pose?.x, pose?.y, pose?.z, pose?.rot].every(Number.isFinite)) return;
      setFoot(item, new THREE.Vector3(pose.x, pose.y, pose.z));
      item.root.rotation.y = pose.rot;
    });
    // 相框是后添的：旧存档里没有它时，跟着小桌子现在的位置走
    items.forEach((item) => {
      if (!item.root.userData.photo || !item.on || moved[item.key]) return;
      const home = homeOf(item);
      setFoot(item, home.position);
      item.root.rotation.y = home.rot;
    });
  }

  /* ---------- 指针位置 → 落脚点 ---------- */
  function aim(clientX, clientY) {
    const rect = canvas().getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    room.updateWorldMatrix(true, true);
    raycaster.setFromCamera(ndc, getCamera());
  }

  /* 指针射线与某个高度的水平面的交点（房间坐标） */
  function planePoint(clientX, clientY, height) {
    aim(clientX, clientY);
    const ray = raycaster.ray.clone().applyMatrix4(room.matrixWorld.clone().invert());
    return ray.intersectPlane(new THREE.Plane(UP, -height), new THREE.Vector3());
  }

  function normalOf(hit) {
    const normal = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
    if (normal.dot(raycaster.ray.direction) > 0) normal.negate();
    return normal;
  }

  /* 指针射线打在后面挂面上的点；指着地板时返回 null */
  function wallPoint() {
    const ray = raycaster.ray.clone().applyMatrix4(room.matrixWorld.clone().invert());
    const point = ray.intersectPlane(BACK, new THREE.Vector3());
    if (!point || point.y < HANG_MIN) return null;
    point.x = clamp(point.x, -LIMIT_X, LIMIT_X);
    point.y = Math.min(point.y, HANG_MAX);
    point.hung = true;
    return point;
  }

  /* 指针指着哪个台面（给摆件和小猫用）；hang 的东西指着后面半空就挂上去 */
  function surfacePoint(clientX, clientY, skip, hang = false) {
    aim(clientX, clientY);
    const list = surfaces(skip);
    const hit = raycaster.intersectObjects(list, false)[0];
    if (hang && !(hit && !isGround(hit.object) && normalOf(hit).y > 0.6)) {
      const wall = wallPoint();
      if (wall) return wall;
    }

    let local = null;
    let ground = true;
    if (!hit) {
      const ray = raycaster.ray.clone().applyMatrix4(room.matrixWorld.clone().invert());
      local = ray.intersectPlane(new THREE.Plane(UP, 0), new THREE.Vector3());
    } else {
      const normal = normalOf(hit);
      if (normal.y > 0.6) {
        local = room.worldToLocal(hit.point.clone());
        ground = isGround(hit.object);
      } else {
        // 指到了侧面：往外挪一点，再向下找能放的地方
        const out = hit.point.clone().addScaledVector(normal.setY(0).normalize(), 0.25);
        raycaster.set(out, DOWN);
        const below = raycaster.intersectObjects(list, false).find((h) => normalOf(h).y > 0.6);
        local = room.worldToLocal(below ? below.point.clone() : out);
        ground = !below || isGround(below.object);
      }
    }
    if (!local) return null;
    local.x = clamp(local.x, -LIMIT_X, LIMIT_X);
    local.z = clamp(local.z, -LIMIT_Z, LIMIT_Z);
    local.y = ground ? floorHeight(local.x, local.z) : Math.max(0, local.y);
    return local;
  }

  function toScreen(world) {
    const rect = canvas().getBoundingClientRect();
    const v = world.project(getCamera());
    return { x: rect.left + ((v.x + 1) / 2) * rect.width, y: rect.top + ((1 - v.y) / 2) * rect.height };
  }

  /* 家具和毛毯整个留在地板上；原本就探出去一点的，不硬拽回来 */
  function floorRange({ root }, foot) {
    const { width, height } = room.userData.floor.geometry.parameters;
    const box = solidBounds(root).applyMatrix4(room.matrixWorld.clone().invert());
    const span = (half, min, max, at) => [Math.min(at, at - min - half), Math.max(at, at - max + half)];
    return { x: span(width / 2, box.min.x, box.max.x, foot.x), z: span(height / 2, box.min.z, box.max.z, foot.z) };
  }

  /* ---------- 在房间里拖动（由 BookScene 的指针事件驱动） ---------- */
  function beginDrag(id, { x, y, target }) {
    const item = items.get(id) ?? byRoot.get(target);
    if (!item || !shown) return false;
    if (item.kind !== 'cat') select(item);
    room.updateWorldMatrix(true, true);
    const riders = ridersOf(item);
    const foot = footOf(item);
    const flat = item.kind === 'furniture' || item.kind === 'rug';
    drag = {
      item, riders, foot, flat, startX: x, startY: y, moved: false,
      before: [item, ...riders].map((it) => [it, footOf(it)]),
    };
    if (flat) {
      // 家具贴着地面滑：抓在哪个高度，就按那个高度换算位移，抓住的点一直跟着指针
      const meshes = [];
      item.root.traverse((mesh) => { if (mesh.userData.interaction) meshes.push(mesh); });
      aim(x, y);
      const hit = raycaster.intersectObjects(meshes, false)[0];
      drag.height = hit ? room.worldToLocal(hit.point.clone()).y : foot.y;
      drag.grab = planePoint(x, y, drag.height);
      drag.range = floorRange(item, foot);
    } else {
      // 记住指针到脚底的屏幕偏移，拿起来时不会跳
      const at = toScreen(room.localToWorld(foot.clone()));
      drag.offsetX = at.x - x;
      drag.offsetY = at.y - y;
    }
    return true;
  }

  function moveDrag({ x, y }) {
    if (!drag || (!drag.moved && Math.hypot(x - drag.startX, y - drag.startY) < 8)) return;
    drag.moved = true;
    const { item, riders } = drag;
    let next = null;
    if (drag.flat) {
      const point = drag.grab && planePoint(x, y, drag.height);
      if (point) {
        next = point.sub(drag.grab).add(drag.foot);
        next.x = clamp(next.x, ...drag.range.x);
        next.z = clamp(next.z, ...drag.range.z);
        next.y = item.kind === 'rug' ? drag.foot.y : groundY(item, next.x, next.z);
      }
    } else {
      const skip = new Set([item, ...riders].map((it) => it.root));
      next = surfacePoint(x + drag.offsetX, y + drag.offsetY, skip, HANGABLE.has(item.type));
      if (next) setHung(item, !!next.hung);
    }
    if (next) moveTo(item, next, riders);
  }

  /* 返回 'tap' 表示只是点了一下 */
  function endDrag({ x, y, cancelled }) {
    if (!drag) return undefined;
    const { item, moved, before } = drag;
    drag = null;
    if (!moved) return 'tap';
    if (!cancelled && tray.contains(x, y)) {
      // 拖回抽屉：摆件收起来，原有的东西回原位
      before.forEach(([it, foot]) => setFoot(it, foot));
      if (item.kind === 'decor') remove(item);
      else goHome(item);
    } else if (item.kind === 'rug') {
      settleGround();
    }
    save();
    return undefined;
  }

  function inView(x, y, z) {
    const v = room.localToWorld(new THREE.Vector3(x, y, z)).project(getCamera());
    return Math.abs(v.x) < 0.85 && Math.abs(v.y) < 0.85
      && !tray.contains(((v.x + 1) / 2) * window.innerWidth, ((1 - v.y) / 2) * window.innerHeight);
  }

  /* ---------- 轻点放置：挑画面里离小猫、家具和其他摆件最远的空位 ---------- */
  function freeSpot() {
    room.updateWorldMatrix(true, true);
    const toRoom = room.matrixWorld.clone().invert();
    const all = [...items.values()];
    const points = all.filter((item) => item.kind === 'cat' || item.kind === 'decor').map((item) => item.root.position);
    const boxes = all.filter((item) => item.kind === 'furniture')
      .map((item) => solidBounds(item.root).applyMatrix4(toRoom));
    const blocked = (x, z) => boxes.some(({ min, max }) => x > min.x - 0.3 && x < max.x + 0.3 && z > min.z - 0.3 && z < max.z + 0.3);
    const gap = ([x, z]) => (blocked(x, z) ? 0 : Math.min(9, ...points.map((p) => Math.hypot(p.x - x, p.z - z))));
    const spots = SPOTS.filter(([x, z]) => inView(x, 0.3, z));
    const best = (spots.length ? spots : SPOTS).reduce((a, b) => (gap(b) > gap(a) ? b : a));
    // 稍微错开一点；空位都占满时散得更开，免得和旧的完全重叠
    const spread = gap(best) < 0.6 ? 1.2 : 0.3;
    const x = clamp(best[0] + (Math.random() - 0.5) * spread, -LIMIT_X, LIMIT_X);
    const z = clamp(best[1] + (Math.random() - 0.5) * spread, -LIMIT_Z, LIMIT_Z);
    raycaster.set(room.localToWorld(new THREE.Vector3(x, 3, z)), DOWN);
    const hit = raycaster.intersectObjects(surfaces(), false)[0];
    const y = hit && !isGround(hit.object) ? Math.max(0, room.worldToLocal(hit.point).y) : floorHeight(x, z);
    return { x, y, z };
  }

  /* ---------- 从抽屉里拖出来 ---------- */
  function place(type, point) {
    const item = createItem(type, point);
    if (!item) return null;
    item.pop = 0; // 新放下的摆件：弹一下
    select(item);
    return item;
  }

  /* 轻点墙上的东西：挂到后面离其他挂件最远的位置 */
  function hangUp(type) {
    const others = [...items.values()].filter((item) => item.hung).map((item) => item.root.position.x);
    const gap = ([x]) => Math.min(99, ...others.map((other) => Math.abs(other - x)));
    const spots = HANG_SPOTS.filter(([x, y]) => inView(x, y, BACK_Z));
    const [x, middle] = (spots.length ? spots : HANG_SPOTS).reduce((a, b) => (gap(b) > gap(a) ? b : a));
    const item = place(type, { x, z: BACK_Z, hung: true });
    if (!item) return null;
    const box = localBounds(item.root);
    item.root.position.y = Math.max(HANG_MIN, middle - (box.min.y + box.max.y) / 2);
    return item;
  }

  function placeInFront(type) {
    return HANGABLE.has(type) ? hangUp(type) : place(type, freeSpot());
  }

  function grabFromTray(type, event) {
    if (!event) {
      placeInFront(type);
      save();
      return;
    }
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault();
    const button = event.currentTarget;
    button.setPointerCapture?.(event.pointerId);
    const far = (e) => Math.hypot(e.clientX - event.clientX, e.clientY - event.clientY) >= 8;
    let item = null;
    let dragged = false;

    const move = (e) => {
      if (e.pointerId !== event.pointerId || (!dragged && !far(e))) return;
      dragged = true;
      if (tray.contains(e.clientX, e.clientY)) {
        if (item) item.root.visible = false;
        return;
      }
      const point = surfacePoint(e.clientX, e.clientY, item && new Set([item.root]), HANGABLE.has(type));
      if (!point) return;
      item ??= place(type, point);
      setHung(item, !!point.hung);
      item.root.visible = true;
      item.root.position.copy(point);
    };
    const end = (e) => {
      if (e.pointerId !== event.pointerId) return;
      button.removeEventListener('pointermove', move);
      button.removeEventListener('pointerup', end);
      button.removeEventListener('pointercancel', end);
      const cancelled = e.type === 'pointercancel';
      if (item && (cancelled || tray.contains(e.clientX, e.clientY))) {
        remove(item);
        return;
      }
      if (!item && (cancelled || dragged)) return;
      if (!item) placeInFront(type); // 轻点一下：直接放到房间前面
      save();
    };
    button.addEventListener('pointermove', move);
    button.addEventListener('pointerup', end);
    button.addEventListener('pointercancel', end);
  }

  /* ---------- 每帧 ---------- */
  function update(dt) {
    items.forEach((item) => {
      if (item.kind !== 'decor') return;
      if (item.pop < 1) item.pop = Math.min(1, item.pop + dt / 0.35);
      const t = item.pop;
      item.root.scale.setScalar(item.scale * (1 - 0.6 * (1 - t) ** 2 + 0.12 * Math.sin(Math.PI * t)));
    });
    if (!selected || !shown) return;
    selected.root.updateWorldMatrix(true, false);
    const at = toScreen(selected.root.localToWorld(new THREE.Vector3(0, selected.top + 0.12, 0)));
    bar.style.left = `${clamp(at.x, 100, window.innerWidth - 100)}px`;
    bar.style.top = `${clamp(at.y, 70, window.innerHeight - 90)}px`;
  }

  function setVisible(value) {
    shown = value;
    tray.setVisible(value);
    stickers.setVisible(value);
    if (!value) {
      drag = null;
      select(null);
    }
  }

  // 点到别处就取消选中（捕获阶段先执行，点中东西时 beginDrag 会重新选中）
  canvas()?.addEventListener('pointerdown', () => select(null), true);
  window.addEventListener('keydown', (event) => {
    if (!selected || !shown || document.querySelector('.overlay.is-open')) return;
    if (/^(INPUT|TEXTAREA)$/.test(event.target.tagName)) return;
    if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault();
      remove(selected);
    } else if (event.key === 'r' || event.key === 'R') {
      turn();
    } else if (event.key === 'Escape') {
      select(null);
    }
  });

  registerRoom();
  load();
  return { beginDrag, moveDrag, endDrag, update, setVisible };
}
