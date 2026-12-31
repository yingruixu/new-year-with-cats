// 彩铅手绘童话火柴：小流星擦过火柴头点亮它，房间随火光浮现，也可以收回梦里
const ROOM_SCALE = 0.85;
const CSS = `
.match-ui{position:fixed;left:50%;top:52%;transform:translate(-50%,-50%);z-index:6;width:min(350px,84vw);
  padding:0;border:0;background:none;cursor:pointer}
.match-ui svg{width:100%;overflow:visible;animation:match-float 4.2s ease-in-out infinite;
  filter:drop-shadow(0 10px 20px rgba(0,0,0,.45)) drop-shadow(0 0 26px rgba(215,180,255,.45))}
.match-ui .stick{transform-origin:160px 262px}
.match-ui .flame,.match-ui .strike,.match-ui .ring,.match-ui .awake,.match-ui .glow-lit,.match-ui .ribbon,.match-ui .comet{opacity:0}
.match-ui .flame{transform-origin:160px 100px}
.match-ui .strike{transform-origin:170px 66px}
.match-ui .ring{transform-origin:160px 80px}
.match-ui .cap{transform-origin:160px 76px}
.match-ui .glow-lit{transition:opacity .6s}
.match-ui.lit .awake,.match-ui.lit .glow-lit{opacity:1}
.match-ui.lit .asleep,.match-ui.lit .zzz{opacity:0}
.match-ui.lit .flicker{transform-origin:160px 100px;animation:match-flicker .3s ease-in-out infinite alternate}
.match-ui .halo{transform-origin:160px 130px;animation:match-breathe 3.4s ease-in-out infinite}
.match-ui .orbit{animation:match-orbit 7s linear infinite}
.match-ui .fly{animation:match-drift 6s ease-in-out infinite}
.match-ui .rise{animation:match-rise 4.5s ease-in infinite both}
.match-ui .wing{animation:match-wing .42s ease-in-out infinite alternate}
.match-ui .star{animation:match-twinkle 2.2s ease-in-out infinite}
.match-close{position:fixed;right:18px;top:72px;z-index:6;padding:9px 18px;border-radius:30px;border:1px solid #e9c982;
  background:rgba(24,30,66,.75);color:#ffe9b8;letter-spacing:.15em;cursor:pointer;box-shadow:0 0 16px rgba(255,195,100,.4)}
.match-bloom,.match-spark{position:fixed;pointer-events:none;z-index:6}
.match-bloom{left:50%;top:50%;width:44vmax;height:44vmax;margin:-22vmax;border-radius:50%;
  background:radial-gradient(circle,rgba(255,249,224,.95),rgba(255,184,150,.55) 26%,rgba(214,160,255,.38) 44%,rgba(130,185,255,.2) 58%,transparent 70%)}
.match-spark{line-height:1;text-shadow:0 0 8px currentColor,0 0 16px currentColor}
@keyframes match-float{50%{transform:translateY(-12px) rotate(.8deg)}}
@keyframes match-twinkle{50%{opacity:.25}}
@keyframes match-flicker{to{transform:scale(.94,1.07) skewX(3deg)}}
@keyframes match-breathe{50%{transform:scale(1.12);opacity:.65}}
@keyframes match-orbit{to{stroke-dashoffset:-144}}
@keyframes match-drift{33%{transform:translate(12px,-16px)}66%{transform:translate(-10px,-7px);opacity:.45}}
@keyframes match-rise{0%{transform:translate(0,0);opacity:0}25%{opacity:1}100%{transform:translate(14px,-96px);opacity:0}}
@keyframes match-wing{to{transform:scaleX(.35)}}
`;

// 铅笔线：先上色描一遍，再错开一点补一道淡线
export const sketch = (d, fill, width = 2.4) =>
    `<path d="${d}" fill="${fill}" stroke="#4a3d5c" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="${d}" fill="none" stroke="#4a3d5c" stroke-width="1" opacity=".55" transform="translate(1.6 -1.3)"/>`;

const hatch = (d, opacity = 0.6) => `<path d="${d}" fill="url(#match-hatch)" opacity="${opacity}"/>`;

const star = (x, y, s, delay, color = '#ffe7a6') =>
    `<g transform="translate(${x} ${y}) scale(${s})"><g class="star" style="animation-delay:-${delay}s" stroke="#fffaf0" stroke-width="1" stroke-linejoin="round">
    <path d="M0-11C2-3 3-2 10 0 3 2 2 3 0 11-2 3-3 2-11 0-3-2-2-3 0-11Z" fill="${color}" fill-opacity=".85"/>
    <path d="M1-9C2-3 4-1 9 1M-1 9C-2 3-4 2-9-1" fill="none" opacity=".7"/></g></g>`;

const fly = (x, y, r, delay, color) =>
    `<g class="fly" style="animation-delay:-${delay}s" fill="${color}">
    <circle cx="${x}" cy="${y}" r="${r * 3.2}" opacity=".22"/><circle cx="${x}" cy="${y}" r="${r}"/></g>`;

const mote = (x, y, r, delay) =>
    `<circle class="rise" style="animation-delay:-${delay}s" cx="${x}" cy="${y}" r="${r}" fill="#ffeec2"/>`;

const butterfly = (x, y, s, delay, color) => {
    const wing = `<path class="wing" style="animation-delay:-${delay}s" d="M1-1C6-16 20-15 17-4 16 1 8 1 1 1 9 3 15 8 10 13 6 16 2 8 1 2Z"
    fill="${color}" fill-opacity=".85" stroke="#fff6ea" stroke-width="1.2" stroke-linejoin="round"/>`;
    return `<g transform="translate(${x} ${y}) scale(${s})"><g class="fly" style="animation-delay:-${delay}s">
    ${wing}<g transform="scale(-1 1)">${wing}</g>
    <path d="M0-4V8M0-4q-2-6-6-7M0-4q2-6 6-7" fill="none" stroke="#fff6ea" stroke-width="1.4" stroke-linecap="round"/></g></g>`;
};

const mushroom = (x, y, s) =>
    `<g transform="translate(${x} ${y}) scale(${s})">
    ${sketch('M-6 0q1 10-3 18 9 5 18 0-4-8-3-18Z', '#f8ead0', 1.8)}
    ${sketch('M-20 1C-19-15-7-23 1-22 14-21 21-10 21 1Q1 8-20 1Z', '#e0645c', 1.8)}
    ${hatch('M4-21C15-18 21-9 21 1Q12 4 6 4 14-8 4-21Z', 0.8)}
    <g fill="#fff6e4" stroke="#4a3d5c" stroke-width=".8"><circle cx="-8" cy="-9" r="3.5"/><circle cx="6" cy="-14" r="2.8"/><circle cx="10" cy="-4" r="3"/></g>
  </g>`;

const ART = `
<svg viewBox="0 0 320 300" aria-hidden="true">
  <defs>
    <filter id="match-pencil" x="-20%" y="-20%" width="140%" height="140%" color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves="2" seed="7" result="wobble"/>
      <feDisplacementMap in="SourceGraphic" in2="wobble" scale="4.5" xChannelSelector="R" yChannelSelector="G" result="bent"/>
      <feTurbulence type="fractalNoise" baseFrequency=".75" numOctaves="2" seed="3" result="grain"/>
      <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.7 1.8" result="paper"/>
      <feComposite in="bent" in2="paper" operator="in"/>
    </filter>
    <pattern id="match-hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(40)">
      <path d="M0 1H5M0 3.5H3" stroke="#4a3d5c" stroke-width=".9" opacity=".55"/>
    </pattern>
    <radialGradient id="match-halo">
      <stop offset="0" stop-color="#ffe3a0" stop-opacity=".8"/>
      <stop offset=".4" stop-color="#ffb28f" stop-opacity=".3"/>
      <stop offset=".7" stop-color="#c9a0ff" stop-opacity=".18"/>
      <stop offset="1" stop-color="#8fb8ff" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="match-ribbon" x1="0" y1="1" x2="1" y2="0">
      <stop offset="0" stop-color="#ffe08a"/><stop offset=".5" stop-color="#ffabd0"/><stop offset="1" stop-color="#a9c8ff"/>
    </linearGradient>
    <linearGradient id="match-trail">
      <stop offset="0" stop-color="#fff6c8" stop-opacity=".95"/>
      <stop offset=".5" stop-color="#ffbfe0" stop-opacity=".55"/>
      <stop offset="1" stop-color="#b9d2ff" stop-opacity="0"/>
    </linearGradient>
  </defs>

  <circle class="halo" cx="160" cy="130" r="128" fill="url(#match-halo)" opacity=".6"/>
  <circle class="glow-lit" cx="160" cy="90" r="165" fill="url(#match-halo)"/>

  <g fill="none" stroke-linecap="round" transform="rotate(-13 160 158)">
    <ellipse class="orbit" cx="160" cy="158" rx="130" ry="46" stroke="#e9d4ff" stroke-width="2.6" stroke-dasharray="1 11 9 15" opacity=".8"/>
    <ellipse class="orbit" style="animation-duration:11s" cx="160" cy="158" rx="142" ry="54" stroke="#ffe3b0" stroke-width="1.8" stroke-dasharray="1 17" opacity=".7"/>
  </g>

  <g filter="url(#match-pencil)">
    <path d="M252 30a27 27 0 1 0 30 38 22 22 0 0 1-30-38Z" fill="#ffe9a8" stroke="#fff8e0" stroke-width="2" stroke-linejoin="round"/>
    <path d="M250 62q9 10 24 9" fill="none" stroke="#c99f55" stroke-width="1.6" stroke-linecap="round"/>

    ${sketch('M50 270C54 242 92 232 132 236 156 228 196 232 214 240 248 236 276 250 272 272 232 290 96 292 50 270Z', '#a9a6d4')}
    ${hatch('M150 284C220 282 262 270 271 258 276 268 274 272 272 272 240 288 190 290 150 284Z')}
    ${hatch('M50 270C80 280 120 286 170 285 130 292 80 286 50 270Z')}
    ${sketch('M58 259C70 240 96 236 132 237 156 229 196 233 213 241 240 237 262 246 270 260 254 258 250 266 238 260 224 252 214 262 202 255 176 244 150 250 132 254 112 246 100 262 86 256 76 252 70 262 58 259Z', '#93bd8c', 1.8)}
    <path d="M112 241l-3-11M117 241l4-9M222 243l-1-10M227 244l6-8" stroke="#93bd8c" stroke-width="2" stroke-linecap="round"/>
    ${mushroom(72, 250, 1.15)}${mushroom(99, 263, 0.65)}${mushroom(254, 258, 0.8)}
  </g>

  <g class="stick"><g filter="url(#match-pencil)">
    ${sketch('M152 126Q156 190 154 256Q160 264 167 255Q165 188 168 126Z', '#f3d6a4')}
    ${hatch('M162 130Q160 190 161 256L167 255Q165 188 168 130Z', 0.8)}
    <path d="M157 160q-2 24 1 46M159 218v26" fill="none" stroke="#b98552" stroke-width="1.3" stroke-linecap="round"/>
    ${sketch('M160 67C176 66 190 86 190 104 191 124 177 136 160 136 141 137 130 123 130 105 130 86 144 68 160 67Z', '#ee786c', 2.8)}
    ${hatch('M184 86C192 104 191 126 168 135 152 139 140 133 134 124 152 130 176 126 182 108 185 100 185 92 184 86Z', 0.8)}
    <path d="M141 92q3-12 14-17M139 100v-2" fill="none" stroke="#fff1e6" stroke-width="3" stroke-linecap="round"/>
    <path d="M136 113l7-5M141 116l7-5M172 113l7-5M177 116l7-5" stroke="#ffc0c4" stroke-width="2.2" stroke-linecap="round"/>
    <g fill="none" stroke="#4a2440" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round">
      <path class="asleep" d="M144 103q6 6 12 0M164 103q6 6 12 0M146 106l-2 4M174 106l2 4M156 118q4 3 8 0"/>
      <g class="awake">
        <ellipse cx="150" cy="103" rx="4.5" ry="6" fill="#3b1c2e"/><ellipse cx="170" cy="103" rx="4.5" ry="6" fill="#3b1c2e"/>
        <path d="M154 115q6 10 12 0Z" fill="#fff0e0"/>
        <path d="M151.5 100v.5M171.5 100v.5" stroke="#fff"/>
      </g>
    </g>
    <g class="cap">
      ${sketch('M131 90C134 62 158 46 180 54 198 60 206 76 208 96 198 88 192 82 188 86 172 76 150 78 131 90Z', '#8ea6e0')}
      ${hatch('M180 55C198 60 206 76 208 96 198 86 196 72 180 55Z', 0.9)}
      <path d="M133 87C150 76 172 74 188 84" fill="none" stroke="#fff3d6" stroke-width="5" stroke-linecap="round"/>
      <circle cx="208" cy="100" r="8" fill="#fff6e4" stroke="#4a3d5c" stroke-width="2"/>
      <path d="M162 58l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z" fill="#ffe7a6"/>
    </g>
  </g>
  <g class="flame"><g class="flicker"><g filter="url(#match-pencil)">
    ${sketch('M160 2C168 26 196 40 194 68 192 90 178 100 160 100 140 100 126 87 127 68 128 56 134 48 141 41 141 53 146 58 151 57 147 36 152 19 160 2Z', '#ff9a5c')}
    ${hatch('M186 50C198 72 190 94 168 99 184 86 190 72 186 50Z', 0.5)}
    <path d="M161 36C166 54 181 62 179 78 177 91 170 96 160 96 149 96 142 89 142 79 142 67 156 57 161 36Z" fill="#ffdf7e"/>
    <path d="M160 68q10 9 7 18-7 9-14 0-2-10 7-18Z" fill="#fffdf0"/>
    <path d="M134 70q0 14 10 21M184 66q4 8 2 16" fill="none" stroke="#fff1c4" stroke-width="2" stroke-linecap="round"/>
  </g></g></g></g>

  <g class="zzz" fill="none" stroke="#e4d8ff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
    <g class="rise"><path d="M104 96h10l-10 11h10"/></g>
    <g class="rise" style="animation-delay:-2.2s"><path d="M96 80h7l-7 8h7"/></g>
  </g>

  <g fill="none" stroke="url(#match-ribbon)" stroke-width="3.2" stroke-linecap="round">
    <path class="ribbon" pathLength="1" d="M150 100C92 106 52 66 92 36 124 12 150 40 128 54 108 66 96 40 116 14"/>
    <path class="ribbon" pathLength="1" d="M172 100C232 124 300 92 278 46 262 14 214 18 224 46 232 68 264 52 248 28"/>
    <path class="ribbon" pathLength="1" d="M160 20C136-8 178-30 196-8 208 10 184 20 180 4"/>
  </g>
  <circle class="ring" cx="160" cy="80" r="58" fill="none" stroke="#ffeaf6" stroke-width="3.4" stroke-dasharray="1 13" stroke-linecap="round"/>
  <g class="strike" stroke="#fff0b5" stroke-width="3.6" stroke-linecap="round">
    <path d="M170 46v-19M184 52l13-14M191 66h20M184 80l12 11M156 52l-12-13M149 66h-19M156 80l-11 11"/>
  </g>
  <g class="comet">
    <path d="M0-8Q50-4 112 0Q50 4 0 8Z" fill="url(#match-trail)"/>
    <circle r="18" fill="#fff3c0" opacity=".35"/>
    <path d="M0-16C3-4 4-3 15 0 4 3 3 4 0 16-3 4-4 3-15 0-4-3-3-4 0-16Z" fill="#fff6b8" stroke="#fffdf2" stroke-width="1.6" stroke-linejoin="round"/>
    <g opacity=".9"><circle cx="34" cy="-8" r="2.2" fill="#ffd6ec"/><circle cx="60" cy="7" r="1.8" fill="#cfe4ff"/><circle cx="86" cy="-5" r="1.4" fill="#fff2b0"/></g>
  </g>

  ${star(46, 96, 1.2, 0)}${star(92, 34, 0.7, 0.5, '#d9c6ff')}${star(232, 92, 1, 1)}${star(290, 140, 0.8, 0.3, '#ffc6de')}${star(30, 186, 0.7, 1.3, '#bfe0ff')}${star(226, 176, 0.6, 0.8)}${star(108, 160, 0.5, 1.7, '#ffc6de')}
  ${fly(70, 142, 2.6, 0, '#fff2a8')}${fly(258, 112, 2.2, 1.7, '#e3c8ff')}${fly(108, 200, 1.8, 3.1, '#c4e4ff')}${fly(270, 202, 2.4, 4.2, '#fff2a8')}
  ${mote(132, 212, 2.2, 0)}${mote(188, 196, 1.6, 1.1)}${mote(118, 150, 1.4, 2.3)}${mote(204, 140, 2, 3.4)}${mote(176, 228, 1.4, 4)}
  ${butterfly(52, 52, 0.95, 0.4, '#c9a8ff')}${butterfly(272, 170, 0.75, 2.6, '#ffb4cf')}
</svg>`;

// 火柴的一个姿势：离地高度、倾斜、压扁拉长（支点在脚下）
const pose = (offset, y, angle, sx = 1, sy = 1, easing = 'ease-in-out') =>
    ({ offset, easing, transform: `translate(0px,${y}px) rotate(${angle}deg) scale(${sx},${sy})` });
// 被撞得一歪 → 蹲下蓄力 → 蹦起落地 → 开心地摇一摇
const HOP = [
    pose(0, 0, 0, 1, 1, 'ease-out'),
    pose(0.07, 0, -10, 1.03, 0.95),
    pose(0.19, 0, 0, 1.13, 0.85, 'ease-out'),
    pose(0.33, -36, 0, 0.92, 1.1, 'ease-in'),
    pose(0.46, 0, 0, 1.11, 0.89, 'ease-out'),
    pose(0.54, -8, 0, 0.98, 1.02, 'ease-in'),
    pose(0.62, 0, 0),
    pose(0.74, 0, -5),
    pose(0.87, 0, 4),
    pose(1, 0, 0),
];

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
    opener.setAttribute('aria-label', '擦亮火柴');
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
    const sparkColors = ['#ffe9aa', '#ffc2dc', '#d6c2ff', '#bfe3ff', '#fff8ee'];
    const sparkShapes = ['✦', '✧', '•', '✦', '❀'];
    const sparks = (inward) => {
        for (let i = 0; i < 90; i++) {
            const x = (Math.random() - 0.5) * 76, y = (Math.random() - 0.5) * 64;
            const spin = (Math.random() - 0.5) * 540;
            const near = { transform: 'translate(0,0) rotate(0deg) scale(.3)' };
            const mid = { transform: `translate(${x * 0.75 + (Math.random() - 0.5) * 14}vw,${y * 0.6 - 8}vh) rotate(${spin / 2}deg) scale(1.2)` };
            const far = { transform: `translate(${x}vw,${y - 14}vh) rotate(${spin}deg) scale(.8)` };
            const spark = effect('match-spark', [
                { opacity: 0, ...(inward ? far : near) },
                { opacity: 1, offset: 0.5, ...mid },
                { opacity: 0, ...(inward ? near : far) },
            ], { duration: 1700 + Math.random() * 1500, delay: Math.random() * 600, easing: 'ease-in-out' });
            spark.textContent = sparkShapes[i % sparkShapes.length];
            spark.style.color = sparkColors[Math.floor(Math.random() * sparkColors.length)];
            spark.style.fontSize = `${8 + Math.random() * 16}px`;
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
        // 同步派发，让 main.js 在点击手势里启动音乐（否则浏览器会拦截）
        window.dispatchEvent(new Event('match-strike'));
        const play = (part, frames, options) => opener.querySelector(part).animate(frames, options);
        const ribbons = [...opener.querySelectorAll('.ribbon')].map((path, i) => path.animate([
            { opacity: 1, strokeDasharray: '1 1', strokeDashoffset: 1 },
            { opacity: 1, strokeDasharray: '1 1', strokeDashoffset: 0, offset: 0.7 },
            { opacity: 0, strokeDasharray: '1 1', strokeDashoffset: 0 },
        ], { duration: 1200, delay: 900 + i * 130, easing: 'ease-out' }));
        const animations = [
            ...ribbons,
            // 小流星划过来，擦过火柴头飞走
            play('.comet', [
                { opacity: 0, transform: 'translate(350px,-36px) rotate(-30deg)' },
                { opacity: 1, transform: 'translate(262px,14px) rotate(-30deg)', offset: 0.25 },
                { opacity: 1, transform: 'translate(170px,66px) rotate(0deg)', offset: 0.55 },
                { opacity: 1, transform: 'translate(90px,54px) rotate(24deg)', offset: 0.75 },
                { opacity: 0, transform: 'translate(-6px,4px) rotate(28deg)' },
            ], { duration: 800 }),
            play('.strike', [
                { opacity: 0, transform: 'scale(.3)' },
                { opacity: 1, transform: 'scale(1)', offset: 0.35 },
                { opacity: 0, transform: 'scale(1.7)' },
            ], { duration: 420, delay: 430, easing: 'ease-out' }),
            // 睡帽被撞飞，划一道弧线落下
            play('.cap', [
                { opacity: 1, transform: 'translate(0px,0px) rotate(0deg)' },
                { opacity: 1, transform: 'translate(-62px,-52px) rotate(-90deg)', offset: 0.5 },
                { opacity: 0, transform: 'translate(-112px,-6px) rotate(-190deg)' },
            ], { duration: 850, delay: 440, easing: 'ease-out', fill: 'forwards' }),
            play('.flame', [
                { opacity: 0, transform: 'scale(.1)' },
                { opacity: 1, transform: 'scale(1.35)' },
                { opacity: 1, transform: 'scale(.9)' },
                { opacity: 1, transform: 'scale(1)' },
            ], { duration: 560, delay: 480, fill: 'forwards' }),
            play('.ring', [
                { opacity: 0, transform: 'scale(.4)' },
                { opacity: 1, transform: 'scale(1.3) rotate(20deg)', offset: 0.4 },
                { opacity: 0, transform: 'scale(2.6) rotate(45deg)' },
            ], { duration: 1100, delay: 500 }),
            play('.stick', HOP, { duration: 1450, delay: 420 }),
            // 最后火光变大，小火柴融进光里
            play('.flame', [{ transform: 'scale(1)' }, { transform: 'scale(1.75)' }],
                { duration: 550, delay: 1850, easing: 'ease-in', fill: 'forwards' }),
            play('svg', [{ opacity: 1, scale: '1' }, { opacity: 0, scale: '1.15' }],
                { duration: 450, delay: 1950, easing: 'ease-in', fill: 'forwards' }),
        ];
        setTimeout(() => opener.classList.add('lit'), 480);
        // 光晕提前从火苗处亮起来，盖住火柴和房间的交接
        setTimeout(() => {
            effect('match-bloom', [
                { opacity: 0, transform: 'scale(.1)' },
                { opacity: 1, transform: 'scale(1.2)', offset: 0.3 },
                { opacity: 0, transform: 'scale(3)' },
            ], { duration: 2800, easing: 'ease-out' }).style.top = 'calc(52% - 90px)';
        }, 1850);
        setTimeout(() => {
            opener.classList.remove('lit');
            room.visible = true;
            room.scale.setScalar(ROOM_SCALE);
            canvas()?.animate(dream, { duration: 3000, easing: 'ease-out' });
            sparks(false);
            animations.forEach((a) => a.cancel());
            opener.disabled = false;
            opened = true;
            sync();
            onOpen?.();
        }, 2400);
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
            opener.querySelector('svg').animate(
                [{ opacity: 0, scale: '.85' }, { opacity: 1, scale: '1' }], { duration: 600, easing: 'ease-out' });
            onClose?.();
        }, 1650);
    });

    hideRoom();
    sync();
    return { setActive: (value) => { active = value; sync(); } };
}
