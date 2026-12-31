import { CATS, ACHIEVEMENT } from './data/chapters.js';

// 没手动合上第 5 张卡片时，留够阅读时间再弹
const READ_TIME = 15000;
const COLORS = ['#ffb7c9', '#ffd98a', '#d6c2ff', '#bfe3ff', '#ff8fab'];

export function createAchievement() {
  const modal = document.getElementById('achievement');
  const badge = document.getElementById('achievementBadge');
  const codeEl = document.getElementById('achievementCode');
  const copyBtn = document.getElementById('achievementCopy');
  const seen = new Set();
  let unlocked = false, timer;

  document.getElementById('achievementTitle').textContent = ACHIEVEMENT.title;
  document.getElementById('achievementText').textContent = ACHIEVEMENT.wishText;
  codeEl.textContent = ACHIEVEMENT.redPacketCode;

  function confetti() {
    for (let i = 0; i < 60; i++) {
      const el = document.createElement('div');
      el.className = 'confetti';
      el.textContent = ['♡', '✿', '✦', '🐾'][i % 4];
      el.style.color = COLORS[i % COLORS.length];
      el.style.fontSize = `${10 + Math.random() * 14}px`;
      document.body.appendChild(el);
      const x = (Math.random() - 0.5) * 90, y = (Math.random() - 0.5) * 70;
      el.animate([
        { opacity: 0, transform: 'translate(0,0) scale(.3)' },
        { opacity: 1, transform: `translate(${x * 0.8}vw,${y - 12}vh) rotate(180deg) scale(1.2)`, offset: 0.45 },
        { opacity: 0, transform: `translate(${x}vw,${y + 25}vh) rotate(420deg) scale(.8)` },
      ], { duration: 1800 + Math.random() * 1200, delay: Math.random() * 300, easing: 'ease-out', fill: 'both' })
        .onfinish = () => el.remove();
    }
  }

  function show() {
    copyBtn.textContent = '复制口令';
    modal.classList.add('open');
    confetti();
  }

  function unlock() {
    if (unlocked) return;
    unlocked = true;
    badge.hidden = false;
    show();
  }

  function schedule(delay) {
    if (unlocked || seen.size < CATS.length) return;
    clearTimeout(timer);
    timer = setTimeout(unlock, delay);
  }

  async function copy() {
    const text = ACHIEVEMENT.redPacketCode;
    let ok = true;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // 非 https 环境没有 clipboard 接口
      const area = document.createElement('textarea');
      area.value = text;
      document.body.appendChild(area);
      area.select();
      ok = document.execCommand('copy');
      area.remove();
    }
    copyBtn.textContent = ok ? '已复制 ✓' : '请长按口令复制';
  }

  copyBtn.addEventListener('click', copy);
  badge.addEventListener('click', show);
  document.getElementById('achievementClose').addEventListener('click', () => modal.classList.remove('open'));

  return {
    // 记下看过的祝福
    collect(key) {
      seen.add(key);
      schedule(READ_TIME);
    },
    wishClosed: () => schedule(500),
  };
}
