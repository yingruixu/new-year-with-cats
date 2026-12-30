// 童话火柴盒：擦亮后房间浮现，也可以收回梦里
const ROOM_SCALE = 0.85;
const CSS = `
.match-ui{position:fixed;left:50%;top:52%;transform:translate(-50%,-50%);z-index:6;width:min(340px,84vw);
  padding:0;border:0;background:none;cursor:pointer;font-family:"Songti SC","STSong","Noto Serif SC",serif}
.match-ui svg{width:100%;overflow:visible;animation:match-float 3.6s ease-in-out infinite;
  filter:drop-shadow(0 12px 22px rgba(0,0,0,.55)) drop-shadow(0 0 24px rgba(255,200,110,.35))}
.match-ui .tip{display:block;margin-top:6px;color:#ffe9b8;font-size:17px;letter-spacing:.3em;text-shadow:0 0 12px #ffb54a,0 2px 6px #000}
.match-ui .flame{opacity:0;transform-origin:262px 80px}
.match-ui .star{animation:match-twinkle 1.8s ease-in-out infinite}
.match-close{position:fixed;right:18px;top:72px;z-index:6;padding:9px 18px;border-radius:30px;border:1px solid #e9c982;
  background:rgba(24,30,66,.75);color:#ffe9b8;letter-spacing:.15em;cursor:pointer;box-shadow:0 0 16px rgba(255,195,100,.4)}
.match-bloom,.match-spark{position:fixed;pointer-events:none;z-index:6;border-radius:50%}
.match-bloom{left:50%;top:50%;width:40vmax;height:40vmax;margin:-20vmax;
  background:radial-gradient(circle,rgba(255,246,214,.95),rgba(255,176,80,.5) 32%,rgba(120,110,220,.25) 52%,transparent 70%)}
.match-spark{width:6px;height:6px;background:#ffe9aa;box-shadow:0 0 12px 4px rgba(255,195,90,.8)}
@keyframes match-float{50%{transform:translateY(-10px)}}
@keyframes match-twinkle{50%{opacity:.25}}
`;

const star = (x, y, s, delay) =>
    `<path class="star" style="animation-delay:${delay}s" transform="translate(${x} ${y}) scale(${s})" fill="#ffe7a6"
    d="M0-10C1.5-3 3-1.500 10 0 3 1.500 1.500 3 0 10-1.500 3-3 1.500-10 0-3-1.500-1.500-3 0-10Z"/>`;

const ART = `
<svg viewBox="0 0 320 230" aria-hidden="true">
  <rect x="38" y="112" width="232" height="92" rx="14" fill="#26346b" stroke="#e9c982" stroke-width="4"/>
  <rect x="47" y="121" width="214" height="74" rx="9" fill="none" stroke="#e9c982" stroke-width="1.500" stroke-dasharray="2 5"/>
  <path d="M92 134a26 26 0 1 0 22 42 21 21 0 0 1-22-42Z" fill="#ffe29a"/>
  <path d="M188 190c-4-20 2-32 10-37l-2-20 14 11q8-3 16 0l14-11-2 20c10 8 13 22 8 37q18 1 20-14 9 20-20 21Z" fill="#10183b"/>
  <circle cx="210" cy="157" r="2.500" fill="#ffd971"/><circle cx="228" cy="157" r="2.500" fill="#ffd971"/>
  <text x="145" y="166" text-anchor="middle" fill="#ffe9b8" font-size="24" letter-spacing="4">梦火</text>
  <rect x="38" y="204" width="232" height="12" rx="5" fill="#6b4a3a"/>
  <g class="stick">
    <path d="M92 118L254 78" stroke="#e7c08a" stroke-width="9" stroke-linecap="round"/>
    <ellipse cx="260" cy="76" rx="13" ry="10" transform="rotate(-14 260 76)" fill="#c6453c"/>
  </g>
  <g class="flame">
    <circle cx="262" cy="52" r="48" fill="#ffb347" opacity=".28"/>
    <path d="M262 8C292 42 290 76 262 80 236 77 234 50 250 36 252 48 258 50 262 46 268 34 266 22 262 8Z" fill="#ff8a2a"/>
    <path d="M262 36C280 56 278 74 262 76 247 74 246 58 262 36Z" fill="#ffe38a"/>
    <ellipse cx="262" cy="66" rx="6" ry="9" fill="#fffdf0"/>
  </g>
  ${star(40, 80, 1.2, 0)}${star(96, 56, 0.7, 0.5)}${star(160, 82, 0.9, 1)}${star(296, 140, 1, 0.3)}${star(18, 160, 0.7, 1.3)}${star(208, 30, 0.8, 0.8)}
</svg><span class="tip">擦亮梦的火柴</span>`;

export function createMatchReveal(room, onOpen, onClose) {
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);

    const make = (tag, className, html = '') => {
        const el = document.createElement(tag);
        el.className = className;
        el.innerHTML = html;
        document.body.appendChild(el);
        return el;
    };
    const opener = make('button', 'match-ui', ART);
    const closer = make('button', 'match-close', '✦ 收起梦境');
    opener.type = closer.type = 'button';
    const canvas = () => document.getElementById('scene-canvas');
    let opened = false;
    let active = true;

    const sync = () => {
        opener.style.display = active && !opened ? '' : 'none';
        closer.style.display = active && opened ? '' : 'none';
    };
    const hideRoom = () => {
        // 缩到极小：看不见，也点不到里面的猫
        room.visible = false;
        room.scale.setScalar(0.0001);
    };
    const effect = (className, frames, options) => {
        const el = make('div', className);
        el.animate(frames, { fill: 'both', ...options }).onfinish = () => el.remove();
        return el;
    };
    const sparks = (inward) => {
        for (let i = 0; i < 70; i++) {
            const x = (Math.random() - 0.5) * 70, y = (Math.random() - 0.5) * 60;
            const near = { transform: 'translate(0,0) scale(.3)' };
            const far = { transform: `translate(${x}vw,${y - 12}vh) scale(1.3)` };
            const spark = effect('match-spark', [
                { opacity: 0, ...(inward ? far : near) },
                { opacity: 1, offset: 0.4 },
                { opacity: 0, ...(inward ? near : far) },
            ], { duration: 1300 + Math.random() * 1300, delay: Math.random() * 500 });
            spark.style.left = '50%';
            spark.style.top = '52%';
        }
    };
    const dream = [
        { opacity: 0, filter: 'blur(24px) brightness(2.2) sepia(.6)', transform: 'scale(.9)' },
        { opacity: 0.85, filter: 'blur(8px) brightness(1.4) sepia(.3)', transform: 'scale(.98)', offset: 0.55 },
        { opacity: 1, filter: 'blur(0px) brightness(1) sepia(0)', transform: 'scale(1)' },
    ];

    opener.addEventListener('click', () => {
        opener.disabled = true;
        const animations = [
            opener.querySelector('.stick').animate([
                { transform: 'translate(0,0)' },
                { transform: 'translate(-70px,36px)', offset: 0.4 },
                { transform: 'translate(0,0)' },
            ], { duration: 650, easing: 'ease-in-out' }),
            opener.querySelector('.flame').animate([
                { opacity: 0, transform: 'scale(.1)' },
                { opacity: 1, transform: 'scale(1.5)' },
                { opacity: 1, transform: 'scale(.95)' },
                { opacity: 1, transform: 'scale(1.1)' },
            ], { duration: 800, delay: 550, fill: 'forwards' }),
        ];
        setTimeout(() => {
            room.visible = true;
            room.scale.setScalar(ROOM_SCALE);
            canvas()?.animate(dream, { duration: 3000, easing: 'ease-out' });
            effect('match-bloom', [
                { opacity: 0, transform: 'scale(.1)' },
                { opacity: 1, transform: 'scale(1.2)', offset: 0.3 },
                { opacity: 0, transform: 'scale(3)' },
            ], { duration: 2600, easing: 'ease-out' });
            sparks(false);
            animations.forEach((a) => a.cancel());
            opener.disabled = false;
            opened = true;
            sync();
            onOpen?.();
        }, 1300);
    });

    closer.addEventListener('click', () => {
        closer.disabled = true;
        sparks(true);
        const fade = canvas()?.animate([...dream].reverse().map(({ offset, ...frame }) => frame),
            { duration: 1600, easing: 'ease-in', fill: 'forwards' });
        setTimeout(() => {
            hideRoom();
            fade?.cancel();
            closer.disabled = false;
            opened = false;
            sync();
            onClose?.();
        }, 1650);
    });

    hideRoom();
    sync();
    return { setActive: (value) => { active = value; sync(); } };
}