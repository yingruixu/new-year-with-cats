import { BookScene } from './three/BookScene.js';
import { CHAPTERS } from './data/chapters.js';

const bgImg = document.getElementById('bg-img');
const bgFallbacks = ['./assets/backgrounds/scene.png', './assets/backgrounds/storybook-sky.svg', './assets/backgrounds/scene-01-meadow.svg'];
let bgIdx = 0;
bgImg?.addEventListener('load', () => {
  bgImg.style.display = 'block';
  bgImg.style.opacity = '1';
});
bgImg?.addEventListener('error', () => {
  bgIdx++;
  if (bgIdx < bgFallbacks.length) bgImg.src = bgFallbacks[bgIdx];
  else bgImg.style.display = 'none';
});

const titleEl = document.getElementById('chapter-title');
const descEl = document.getElementById('chapter-desc');
const promptEl = document.getElementById('chapter-prompt');
const prevBtn = document.getElementById('prevBtn');
const nextBtn = document.getElementById('nextBtn');
const pageDots = document.getElementById('pageDots');
const resetViewBtn = document.getElementById('resetViewBtn');
const hoverLabel = document.getElementById('hover-label');
const speech = document.getElementById('speech-bubble');
const toast = document.getElementById('toast');
const gate = document.getElementById('gate');
const gateCard = document.getElementById('gateCard');
const musicToggle = document.getElementById('musicToggle');
const bgm = document.getElementById('bgm');
const wishModal = document.getElementById('wish-modal');
const wishKicker = document.getElementById('wishKicker');
const wishTitle = document.getElementById('wishTitle');
const wishText = document.getElementById('wishText');
const wishClose = document.getElementById('wishClose');

let speechTimer, toastTimer, scene;

function showToast(msg) {
  toast.textContent = msg;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2200);
}

function updateChapterUI(index) {
  const ch = CHAPTERS[index];
  if (CHAPTERS.length <= 1) {
    prevBtn.style.display = 'none';
    nextBtn.style.display = 'none';
    pageDots.style.display = 'none';
  }
  titleEl.textContent = ch.title;
  descEl.textContent = ch.subtitle;
  promptEl.textContent = ch.prompt;
  [...pageDots.children].forEach((d, i) => d.classList.toggle('active', i === index));
  prevBtn.disabled = index === 0;
  nextBtn.textContent = index === CHAPTERS.length - 1 ? '重新翻开 ↺' : '下一页 →';

}

CHAPTERS.forEach((_, i) => {
  const dot = document.createElement('button');
  dot.className = 'dot' + (i === 0 ? ' active' : '');
  dot.type = 'button';
  dot.setAttribute('aria-label', `第 ${i + 1} 页`);
  dot.addEventListener('click', () => scene?.goToChapter(i));
  pageDots.appendChild(dot);
});

scene = new BookScene(document.getElementById('scene-canvas'), {
  initialIndex: 0,
  stamps: [],
  audio: {
    pageTurn() { }, paperRustle() { }, click() { }, bell() { }, chime() { },
    complete() { }, error() { }, lever() { }, sparkle() { }, flash() { }, lighthouseSequence() { }
  },
  onChapterChange(index) { updateChapterUI(index); },
  onPrompt(message, index) { promptEl.textContent = message || CHAPTERS[index].prompt; },
  onToast(message) { showToast(message); },
  onHover({ visible, label, x, y }) {
    if (!visible) { hoverLabel.style.opacity = 0; return; }
    hoverLabel.textContent = label;
    hoverLabel.style.left = `${x + 14}px`;
    hoverLabel.style.top = `${y + 14}px`;
    hoverLabel.style.opacity = 1;
  },
  onSpeak({ text, x, y }) {
    speech.textContent = text;
    speech.style.left = `${x}px`;
    speech.style.top = `${y}px`;
    speech.classList.add('show');
    clearTimeout(speechTimer);
    speechTimer = setTimeout(() => speech.classList.remove('show'), 3800);
  },
  onTaskRequest(payload) {
    if (!payload?.cat) return;
    wishKicker.textContent = payload.cat.role || 'FOUR LITTLE WISHES';
    wishTitle.textContent = payload.cat.wishTitle || `${payload.cat.name}的祝福`;
    wishText.textContent = payload.cat.wishText || payload.cat.short || '';
    wishModal.classList.add('open');
  }
});

prevBtn.addEventListener('click', () => scene.prevPage());
nextBtn.addEventListener('click', () => {
  if (scene.chapterIndex >= CHAPTERS.length - 1) scene.goToChapter(0);
  else scene.nextPage();
});
resetViewBtn.addEventListener('click', () => scene.resetView());

wishClose.addEventListener('click', () => wishModal.classList.remove('open'));
wishModal.addEventListener('click', (e) => {
  if (e.target === wishModal) wishModal.classList.remove('open');
});

function openCard() {
  gate.classList.add('hidden');
  document.body.classList.add('lit');
  bgm.muted = false;
  bgm.volume = 0.62;
  bgm.play().then(() => musicToggle.setAttribute('aria-pressed', 'true'))
    .catch(() => musicToggle.setAttribute('aria-pressed', 'false'));
}
gateCard.addEventListener('click', openCard);
gate.addEventListener('click', (e) => { if (e.target === gate) openCard(); });

musicToggle.addEventListener('click', async () => {
  if (bgm.paused) {
    try { await bgm.play(); musicToggle.setAttribute('aria-pressed', 'true'); }
    catch { showToast('请检查 assets/audio/bgm.mp3'); }
  } else {
    bgm.pause();
    musicToggle.setAttribute('aria-pressed', 'false');
  }
});

let tx = 0, ty = 0, cx = 0, cy = 0;
window.addEventListener('pointermove', (e) => {
  tx = e.clientX / window.innerWidth - .5;
  ty = e.clientY / window.innerHeight - .5;
}, { passive: true });

function bgLoop(now) {
  cx += (tx - cx) * .05;
  cy += (ty - cy) * .05;
  const root = document.documentElement;
  root.style.setProperty('--bg-x', `${(-cx * 18).toFixed(2)}px`);
  root.style.setProperty('--bg-y', `${(-cy * 10).toFixed(2)}px`);
  root.style.setProperty('--bg-scale', (1.04 + Math.sin(now * .00025) * .01).toFixed(4));
  requestAnimationFrame(bgLoop);
}
requestAnimationFrame(bgLoop);

updateChapterUI(0);