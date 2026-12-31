import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { DECOR, buildDecor, solidBounds } from './decorModels.js';
import { STICKERS } from '../stickerArt.js';

/* 左侧装饰抽屉：摆件和小贴纸两个分页，加上还原房间、清空 */
export function createDecorTray({ onGrab, onClear, onRestore, stickers }) {
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'decor-toggle';

  const drawer = document.createElement('aside');
  drawer.className = 'decor-drawer';
  drawer.setAttribute('aria-label', '装饰摆件和小贴纸');
  drawer.innerHTML = `
    <div class="decor-tabs">
      <button type="button" class="decor-tab decor-tab-models">摆件</button>
      <button type="button" class="decor-tab decor-tab-stickers">小贴纸</button>
    </div>
    <div class="decor-head">
      <button type="button" class="decor-restore">还原房间</button>
      <button type="button" class="decor-clear">清空</button>
    </div>
    <p class="decor-hint"></p>
    <div class="decor-grid decor-models"></div>
    <div class="decor-grid decor-stickers"></div>`;
  const panels = [
    {
      tab: drawer.querySelector('.decor-tab-models'),
      grid: drawer.querySelector('.decor-models'),
      hint: '拖进房间摆放，拖回这里收起来。房间里原有的家具和小猫也能拖动',
      clear: '清空',
    },
    {
      tab: drawer.querySelector('.decor-tab-stickers'),
      grid: drawer.querySelector('.decor-stickers'),
      hint: '拖到画面任意位置贴上。点一下贴纸可以缩放、旋转或撕掉',
      clear: '全部撕掉',
    },
  ];
  const hint = drawer.querySelector('.decor-hint');
  const restoreButton = drawer.querySelector('.decor-restore');
  const clearButton = drawer.querySelector('.decor-clear');
  let current = 0;
  const showPanel = (index) => {
    current = index;
    panels.forEach(({ tab, grid }, i) => {
      tab.setAttribute('aria-pressed', String(i === index));
      grid.hidden = i !== index;
    });
    hint.textContent = panels[index].hint;
    clearButton.textContent = panels[index].clear;
    restoreButton.hidden = index !== 0;
  };
  panels.forEach(({ tab }, index) => tab.addEventListener('click', () => showPanel(index)));
  showPanel(0);

  const addItem = (grid, name, grab) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'decor-item';
    button.innerHTML = `<img alt="" draggable="false"><span>${name}</span>`;
    button.addEventListener('pointerdown', grab);
    // 键盘回车：直接放上去
    button.addEventListener('click', (event) => { if (event.detail === 0) grab(null); });
    grid.appendChild(button);
    return button.querySelector('img');
  };
  const images = DECOR.map(({ id, name }) => addItem(panels[0].grid, name, (event) => onGrab(id, event)));
  STICKERS.forEach(({ id, name, src }) => {
    addItem(panels[1].grid, name, (event) => stickers.grab(id, event)).src = src;
  });

  let visible = false;
  let open = false;
  let drawn = false;
  const sync = () => {
    toggle.hidden = !visible;
    drawer.hidden = !visible || !open;
    toggle.textContent = open ? '✕ 收起装饰' : '✦ 装饰小屋';
  };
  toggle.addEventListener('click', () => {
    open = !open;
    sync();
    if (open && !drawn) {
      drawn = true;
      renderThumbnails(images);
    }
  });
  clearButton.addEventListener('click', () => (current === 0 ? onClear() : stickers.clear()));
  restoreButton.addEventListener('click', onRestore);
  document.body.append(toggle, drawer);
  sync();

  return {
    setVisible(value) {
      visible = value;
      sync();
    },
    contains: (x, y) => !!document.elementFromPoint(x, y)?.closest('.decor-drawer, .decor-toggle'),
  };
}

/* 用临时渲染器给每个模型拍一张小图，拍完就释放 */
async function renderThumbnails(images) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(168, 168, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  const sun = new THREE.DirectionalLight('#FFE3B8', 0.9);
  sun.position.set(-3, 6, 5);
  scene.add(sun, new THREE.HemisphereLight('#CFDDFF', '#4A3A2C', 0.4));
  const camera = new THREE.PerspectiveCamera(28, 1, 0.05, 60);
  const view = new THREE.Vector3(0.45, 0.45, 1).normalize();

  for (let i = 0; i < DECOR.length; i++) {
    const model = buildDecor(DECOR[i].id);
    await model.userData.ready; // 立牌要等图片加载完
    model.traverse((child) => { if (child.userData.softShadow) child.visible = false; });
    scene.add(model);
    const sphere = solidBounds(model).getBoundingSphere(new THREE.Sphere());
    const distance = (sphere.radius / Math.sin(THREE.MathUtils.degToRad(14))) * 0.95;
    camera.position.copy(sphere.center).addScaledVector(view, distance);
    camera.lookAt(sphere.center);
    renderer.render(scene, camera);
    images[i].src = renderer.domElement.toDataURL();
    scene.remove(model);
    await new Promise(requestAnimationFrame);
  }
  renderer.dispose();
  renderer.forceContextLoss();
}
