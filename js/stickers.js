/* 贴纸层：从抽屉拖出来贴在画面任意位置；点一下出现“撕掉”和“缩放旋转”手柄 */
import { STICKERS } from './stickerArt.js';

const KEY = 'cats-stickers-v1';
const ART = new Map(STICKERS.map((sticker) => [sticker.id, sticker]));
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const resized = (scale) => clamp(scale, 0.5, 2.6);
const inside = (value) => clamp(value, 0.02, 0.98);

// 位置按窗口比例保存，换屏幕大小也大致在原处
const at = (event) => ({
  x: inside(event.clientX / window.innerWidth),
  y: inside(event.clientY / window.innerHeight),
});
const fresh = (type, position) => ({ type, ...position, scale: 1, rot: Math.round(Math.random() * 20 - 10) });
const spot = (type) => fresh(type, { x: 0.36 + Math.random() * 0.4, y: 0.2 + Math.random() * 0.22 });

/* 跟踪一次按住拖动，直到松手 */
function track(target, start, onMove, onEnd) {
  target.setPointerCapture?.(start.pointerId);
  const move = (event) => { if (event.pointerId === start.pointerId) onMove(event); };
  const end = (event) => {
    if (event.pointerId !== start.pointerId) return;
    target.removeEventListener('pointermove', move);
    target.removeEventListener('pointerup', end);
    target.removeEventListener('pointercancel', end);
    onEnd(event, event.type === 'pointercancel');
  };
  target.addEventListener('pointermove', move);
  target.addEventListener('pointerup', end);
  target.addEventListener('pointercancel', end);
}

export function createStickers({ isOverDrawer, onSelect }) {
  const layer = document.createElement('div');
  layer.className = 'sticker-layer';
  layer.hidden = true;
  document.body.append(layer);

  const items = [];
  let selected = null;
  let top = 0;

  const save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(items.map((item) => item.data)));
    } catch { /* 隐私模式下不保存 */ }
  };

  const show = ({ node, data }) => {
    node.style.left = `${data.x * 100}%`;
    node.style.top = `${data.y * 100}%`;
    node.style.transform = `translate(-50%, -50%) rotate(${data.rot}deg)`;
    node.style.setProperty('--s', data.scale);
  };

  function select(item) {
    if (selected === item) return;
    selected?.node.classList.remove('is-selected');
    selected = item;
    if (!item) return;
    item.node.classList.add('is-selected');
    // 拿起来的贴纸放到最上层
    item.node.style.zIndex = ++top;
    items.push(...items.splice(items.indexOf(item), 1));
    onSelect();
  }

  function remove(item) {
    const index = items.indexOf(item);
    if (index < 0) return;
    items.splice(index, 1);
    item.node.remove();
    if (selected === item) selected = null;
    save();
  }

  function add(data) {
    const { src, name } = ART.get(data.type);
    const node = document.createElement('div');
    node.className = 'sticker';
    node.tabIndex = 0;
    node.innerHTML = `<img src="${src}" alt="${name}贴纸" draggable="false">
      <button type="button" class="sticker-remove" aria-label="撕掉贴纸">✕</button>
      <button type="button" class="sticker-grip" aria-label="按住拖动可缩放和旋转">⤡</button>`;
    const item = { data, node };
    node.style.zIndex = ++top;

    node.addEventListener('focus', () => select(item));
    node.addEventListener('pointerdown', (event) => {
      if (event.button > 0 || event.target.closest('button')) return;
      event.preventDefault();
      select(item);
      const dx = event.clientX - data.x * window.innerWidth;
      const dy = event.clientY - data.y * window.innerHeight;
      track(node, event, (e) => {
        data.x = inside((e.clientX - dx) / window.innerWidth);
        data.y = inside((e.clientY - dy) / window.innerHeight);
        node.classList.toggle('is-leaving', isOverDrawer(e.clientX, e.clientY));
        show(item);
      }, (e, cancelled) => {
        node.classList.remove('is-leaving');
        if (!cancelled && isOverDrawer(e.clientX, e.clientY)) remove(item);
        else save();
      });
    });

    node.addEventListener('wheel', (event) => {
      event.preventDefault();
      data.scale = resized(data.scale * (event.deltaY < 0 ? 1.08 : 1 / 1.08));
      show(item);
      save();
    }, { passive: false });

    node.querySelector('.sticker-remove').addEventListener('click', () => remove(item));

    const grip = node.querySelector('.sticker-grip');
    grip.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      // 手柄到贴纸中心的距离决定大小，角度决定旋转
      const polar = (e) => {
        const x = e.clientX - data.x * window.innerWidth;
        const y = e.clientY - data.y * window.innerHeight;
        return [Math.hypot(x, y), (Math.atan2(y, x) * 180) / Math.PI];
      };
      const [radius, angle] = polar(event);
      const { scale, rot } = data;
      track(grip, event, (e) => {
        const [r, a] = polar(e);
        data.scale = resized((scale * r) / Math.max(radius, 1));
        data.rot = rot + a - angle;
        show(item);
      }, save);
    });

    layer.appendChild(node);
    items.push(item);
    show(item);
    return item;
  }

  /* 从抽屉里拿一张：拖出来贴，轻点则随手贴一张；event 为空表示键盘操作 */
  function grab(type, event) {
    if (!event) {
      add(spot(type));
      save();
      return;
    }
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault();
    let item = null;
    let dragged = false;
    track(event.currentTarget, event, (e) => {
      if (!dragged && Math.hypot(e.clientX - event.clientX, e.clientY - event.clientY) < 8) return;
      dragged = true;
      if (!item) {
        if (isOverDrawer(e.clientX, e.clientY)) return;
        item = add(fresh(type, at(e)));
      }
      Object.assign(item.data, at(e));
      item.node.classList.toggle('is-leaving', isOverDrawer(e.clientX, e.clientY));
      show(item);
    }, (e, cancelled) => {
      if (item && (cancelled || isOverDrawer(e.clientX, e.clientY))) {
        remove(item);
        return;
      }
      if (!item && (cancelled || dragged)) return;
      item ??= add(spot(type));
      item.node.classList.remove('is-leaving');
      select(item);
      save();
    });
  }

  function clear() {
    items.splice(0).forEach((item) => item.node.remove());
    selected = null;
    save();
  }

  function setVisible(value) {
    layer.hidden = !value;
    if (!value) select(null);
  }

  // 点到别处就取消选中
  window.addEventListener('pointerdown', (event) => {
    if (selected && !selected.node.contains(event.target)) select(null);
  }, true);
  window.addEventListener('keydown', (event) => {
    if (!selected || layer.hidden || document.querySelector('.overlay.is-open')) return;
    if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault();
      remove(selected);
    } else if (event.key === 'Escape') {
      select(null);
    }
  });

  try {
    const saved = JSON.parse(localStorage.getItem(KEY)) ?? [];
    saved
      .filter((data) => ART.has(data?.type) && [data.x, data.y, data.scale, data.rot].every(Number.isFinite))
      .forEach((data) => add({ ...data, x: inside(data.x), y: inside(data.y), scale: resized(data.scale) }));
  } catch { /* 存档损坏时从空白开始 */ }

  return { grab, clear, setVisible };
}
