/* 铅笔手绘小贴纸：每张都是独立的 SVG（自带滤镜），白色剪裁边 + 铅笔抖动线条 */
import { sketch } from './three/matchReveal.js';

const INK = '#4a3d5c';
const line = (d, width = 2.4, color = INK) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const hatch = (d) => `<path d="${d}" fill="url(#h)" opacity=".6"/>`;
const oval = (x, y, rx, ry = rx) => `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${rx * 2} 0a${rx} ${ry} 0 1 0 ${-rx * 2} 0Z`;
const dot = (x, y, r = 3.2) =>
  `<path d="${oval(x, y, r, r * 1.2)}" fill="${INK}"/><circle cx="${x - r * 0.3}" cy="${y - r * 0.45}" r="${r * 0.36}" fill="#fff"/>`;
const blush = (x, y) => line(`M${x - 5} ${y + 2}l3-5M${x} ${y + 2}l3-5M${x + 5} ${y + 2}l3-5`, 1.7, '#ee6f86');
const smile = (x, y) => line(`M${x - 6} ${y}q3 4 6 0q3 4 6 0`, 2);
const face = (x, y, gap = 13) =>
  dot(x - gap, y) + dot(x + gap, y) + blush(x - gap - 5, y + 9) + blush(x + gap + 3, y + 9) + smile(x, y + 7);
const word = (text, y, size, fill) =>
  `<text x="60" y="${y}" text-anchor="middle" font-family="KaiTi, STKaiti, 'Comic Sans MS', serif" font-size="${size}"
    font-weight="700" fill="${fill}" stroke="${INK}" stroke-width="2.6" paint-order="stroke" stroke-linejoin="round">${text}</text>`;

const ART = [
  ['cat', '猫猫头', () =>
    sketch('M22 50L25 18 46 32Q60 28 74 32L95 18 98 50Q110 66 101 83Q89 103 60 103Q31 103 19 83Q10 66 22 50Z', '#f9e0b8') +
    sketch('M30 27L31 42 41 33Z', '#f7a9b0', 1.8) + sketch('M90 27L89 42 79 33Z', '#f7a9b0', 1.8) +
    line('M52 38l2 9M60 36v11M68 38l-2 9', 3, '#e59a55') +
    face(60, 64, 18) + `<path d="M56 68h8l-4 4Z" fill="#ee6f86"/>` +
    line('M14 68l17 2M15 81l17-5M106 68l-17 2M105 81l-17-5', 1.8)],

  ['fox', '小狐狸', () =>
    sketch('M17 18L44 35Q60 30 76 35L103 18 100 57Q112 70 93 79Q77 101 60 103Q43 101 27 79Q8 70 20 57Z', '#f5a35c') +
    sketch('M19 62Q42 60 53 77Q56 88 60 92Q64 88 67 77Q78 60 101 62Q106 71 93 79Q77 101 60 103Q43 101 27 79Q14 71 19 62Z', '#fff7ea', 2) +
    sketch('M25 29L27 47 40 37Z', '#8a5a52', 1.6) + sketch('M95 29L93 47 80 37Z', '#8a5a52', 1.6) +
    line('M37 60q7-8 14 0M69 60q7-8 14 0', 3) +
    `<path d="${oval(60, 84, 5, 4)}" fill="${INK}"/>` + line('M60 88v4q-4 4-8 1M60 92q4 4 8 1', 1.8) +
    blush(32, 71) + blush(86, 71)],

  ['paw', '猫爪', () =>
    sketch('M60 13Q101 13 107 54Q113 99 87 108Q60 117 33 108Q7 99 13 54Q19 13 60 13Z', '#fdecd2') +
    sketch('M37 82Q38 59 60 59Q82 59 83 82Q87 99 73 99Q66 99 60 95Q54 99 47 99Q33 99 37 82Z', '#f7a9b0') +
    sketch(oval(29, 57, 9, 12), '#f7a9b0') + sketch(oval(47, 37, 9, 12), '#f7a9b0') +
    sketch(oval(73, 37, 9, 12), '#f7a9b0') + sketch(oval(91, 57, 9, 12), '#f7a9b0') +
    hatch('M47 88Q60 78 73 88Q70 96 60 92Q50 96 47 88Z')],

  ['fish', '小鱼干', () =>
    sketch('M11 61Q33 28 68 34Q86 39 93 52L111 36Q104 60 111 85L93 69Q86 83 68 87Q33 93 11 61Z', '#a9cbf0') +
    hatch('M22 70Q50 94 84 74Q70 88 52 86Q34 84 22 70Z') +
    line('M57 46q10 14 0 29M70 47q10 13 0 27M99 52l7-6M99 68l7 7', 2) +
    dot(33, 55, 4) + blush(38, 68) + line('M17 63q6 4 11 1', 2) +
    line('M50 22q6-8 12 0M68 17q5-6 10 0', 2, '#7aa6dd')],

  ['moon', '睡月亮', () =>
    sketch('M76 10C42 13 14 38 14 68C14 94 37 111 63 111C85 111 102 99 110 81C80 93 50 77 50 50C50 31 61 17 76 10Z', '#ffe59a') +
    hatch('M24 86Q42 108 70 106Q96 100 104 88Q86 98 64 98Q40 98 24 86Z') +
    line('M27 62q6 6 12 0', 3) + blush(27, 75) + line('M41 76q5 5 9 0', 2) +
    line('M74 34h14l-14 14h14', 3.2) + line('M96 16h9l-9 9h9', 2.4)],

  ['star', '小星星', () =>
    sketch('M60 9Q65 9 68 18L75 40 101 43Q113 46 104 54L84 71 91 97Q93 110 82 104L60 89 38 104Q27 110 29 97L36 71 16 54Q7 46 19 43L45 40 52 18Q55 9 60 9Z', '#ffdf73') +
    face(60, 61, 11) + line('M50 26q3-7 7-9', 2.6, '#fff')],

  ['heart', '爱心', () =>
    sketch('M60 104C20 79 9 58 13 42C18 19 47 15 60 37C73 15 102 19 107 42C111 58 100 79 60 104Z', '#f89fae') +
    hatch('M22 62Q36 86 60 99Q86 83 98 62Q84 80 60 87Q36 80 22 62Z') +
    face(60, 54, 15) + line('M24 42q3-12 15-14', 3.4, '#fff')],

  ['flower', '小花', () =>
    [0, 72, 144, 216, 288]
      .map((a) => `<g transform="rotate(${a} 60 62)">${sketch('M60 46C36 34 40 10 60 12C80 10 84 34 60 46Z', '#d8c4f6')}</g>`)
      .join('') +
    sketch(oval(60, 62, 25), '#ffe59a') + face(60, 58, 9)],

  ['lantern', '小灯笼', () =>
    line('M60 16V6', 3) +
    sketch('M60 24C97 24 107 43 107 60C107 78 97 96 60 96C23 96 13 78 13 60C13 43 23 24 60 24Z', '#f0776b') +
    line('M40 28Q22 60 40 92M80 28Q98 60 80 92', 1.8, '#a8434a') +
    sketch('M42 15h36v12H42Z', '#f5c45a') + sketch('M42 94h36v10H42Z', '#f5c45a') +
    line('M50 105l-3 10M60 105v11M70 105l3 10', 3, '#e59a2f') + face(60, 57, 13)],

  ['orange', '大吉橘', () =>
    sketch('M60 31C94 27 111 49 108 70C105 96 84 108 60 108C36 108 15 96 12 70C9 49 26 27 60 31Z', '#ffad45') +
    hatch('M22 84Q40 106 66 104Q92 100 100 82Q84 96 60 96Q36 96 22 84Z') +
    line('M60 32q-3-10 2-19', 4, '#7a5a3a') +
    sketch('M63 22Q81 4 101 15Q85 35 63 22Z', '#93bd8c') + line('M66 21q14-3 28-5', 1.4) +
    face(60, 66, 15)],

  ['milktea', '热奶茶', () =>
    sketch('M27 41h66L84 104Q82 112 73 112H47Q38 112 36 104Z', '#e8bd92') +
    sketch('M24 43Q20 29 36 30Q39 16 55 22Q66 8 78 23Q95 19 93 33Q102 39 96 45Q60 52 24 43Z', '#fff5e2') +
    [[47, 100], [58, 104], [69, 100], [79, 95], [40, 93]].map(([x, y]) => `<path d="${oval(x, y, 4.4)}" fill="#6b4436"/>`).join('') +
    face(60, 66, 12) + line('M51 13q-6-5 0-10M68 8q-5-3-1-6', 2, '#b9a3a0')],

  ['yarn', '毛线球', () =>
    sketch(oval(56, 58, 44), '#bcaaf0') +
    line('M22 32Q58 42 94 74M16 50Q46 56 76 98M36 18Q70 28 100 58M24 84Q40 48 86 26M42 100Q58 66 98 44', 2.4, '#7b66b8') +
    line('M86 90Q112 100 96 111Q78 119 80 106Q84 96 112 104', 3.4, '#7b66b8') +
    `<path d="${oval(52, 60, 25, 12)}" fill="#bcaaf0"/>` + face(52, 56, 13)],

  ['snowman', '小雪人', () =>
    sketch(oval(60, 85, 31, 28), '#f1f6ff') + sketch(oval(60, 47, 24), '#f9fbff') +
    sketch('M46 28L49 7h24l3 21Z', '#8ea6e0') + sketch('M37 25Q60 33 83 25L82 31Q60 39 38 31Z', '#8ea6e0') +
    sketch('M38 63Q60 75 82 63L83 74Q60 86 37 74Z', '#ee786c') + sketch('M70 76L84 100 72 105 62 80Z', '#ee786c') +
    dot(51, 45) + dot(70, 45) + sketch('M60 51L80 56 60 58Z', '#ffad45', 1.6) +
    blush(43, 56) + blush(80, 52) + dot(52, 89, 2.6) + dot(52, 101, 2.6)],

  ['gift', '礼物盒', () =>
    sketch('M22 54h76v50Q98 110 92 110H28Q22 110 22 104Z', '#8ea6e0') +
    sketch('M15 40h90v18H15Z', '#a9cbf0') + sketch('M51 40h18v70H51Z', '#f0776b') +
    sketch('M60 40C44 8 14 20 30 34Q40 42 60 40Z', '#f0776b') + sketch('M60 40C76 8 106 20 90 34Q80 42 60 40Z', '#f0776b') +
    sketch(oval(60, 39, 8, 7), '#f5c45a') + hatch('M72 60h24v44H72Z')],

  ['fu', '福字', () =>
    sketch('M54 12Q60 6 66 12L108 54Q114 60 108 66L66 108Q60 114 54 108L12 66Q6 60 12 54Z', '#ee6a60') +
    line('M60 20L100 60 60 100 20 60Z', 2, '#ffe9a8') + word('福', 77, 48, '#ffe9a8')],

  ['year', '2027', () =>
    sketch('M5 42Q60 28 115 42L104 63 115 85Q60 71 5 85L16 63Z', '#ffe59a') +
    word('2027', 70, 36, '#f0776b') +
    sketch('M30 14l4 9 10 1-8 7 2 10-8-5-9 5 2-10-7-7 10-1Z', '#f89fae', 1.8) +
    sketch('M102 101C90 93 90 85 96 84Q100 83 102 88Q104 83 108 84C114 85 114 93 102 101Z', '#f89fae', 1.8) +
    line('M82 20l6-8M92 27l11-4M20 98l8-6M44 104l2-9', 2.4, '#8ea6e0')],

  ['calendar', '植物月历', () =>
    sketch('M20 14Q20 10 24 10H92Q96 10 96 14V108Q96 112 92 112H24Q20 112 20 108Z', '#fdf6e4') +
    sketch('M28 18H86V42H28Z', '#93bd8c') + word('一月', 37, 19, '#fff7e6') +
    sketch('M57 66Q38 62 39 47Q55 48 57 66Z', '#93bd8c') + sketch('M59 64Q58 45 76 46Q76 62 59 64Z', '#6f9d6c') +
    sketch('M46 71H70L66 87H50Z', '#e0795c') + sketch('M43 65H73V72H43Z', '#ee8f6e') +
    [96, 104].map((y) => [32, 42, 52, 62, 72, 82].map((x) => `<path d="${oval(x, y, 2)}" fill="${INK}" opacity=".6"/>`).join('')).join('') +
    [18, 31, 44, 57, 70, 83, 96].map((y) => line(`M90 ${y}h10q5 2 0 6h-10`, 2.2)).join('')],

  ['monstera', '龟背叶', () =>
    line('M60 100Q58 112 48 116', 4, '#4a7650') +
    sketch('M60 104C30 102 9 78 13 52L36 57 16 37C24 19 40 11 54 17L58 34 65 12C86 11 103 25 107 43L84 52 109 61C107 84 88 102 60 104Z', '#77ab73') +
    hatch('M20 70Q34 98 60 101Q86 98 102 74Q84 90 60 92Q38 90 20 70Z') +
    sketch(oval(39, 72, 4, 8), '#fffcf4', 1.8) + sketch(oval(82, 72, 4, 8), '#fffcf4', 1.8) +
    line('M60 101Q58 68 59 24', 2.8, '#e3f0cf') +
    line('M59 88Q44 86 30 74M59 68Q46 62 34 50M59 50Q52 40 44 28M59 88Q74 86 92 76M59 66Q76 62 92 48M59 46Q66 36 74 24', 1.8, '#e3f0cf')],

  ['redHouse', '红顶小屋', () =>
    sketch('M73 18H84V52H73Z', '#c8695c') +
    sketch('M36 54H84V108H36Z', '#f8ecd4') +
    sketch('M27 58L60 16 93 58Z', '#e0645a') +
    line('M43 47q4.25 5 8.5 0q4.25 5 8.5 0q4.25 5 8.5 0q4.25 5 8.5 0M52 34q4 5 8 0q4 5 8 0', 1.6, '#a83f3c') +
    [[43, 64], [66, 64], [43, 86]].map(([x, y]) => sketch(`M${x} ${y}h11v13h-11Z`, '#ffe59a', 2) + line(`M${x + 5.5} ${y}v13M${x} ${y + 6.5}h11`, 1.4)).join('') +
    sketch('M62 108V92Q70 80 78 92V108Z', '#93bd8c') + `<path d="${oval(74, 97, 1.8)}" fill="${INK}"/>` +
    line('M22 109q8-6 14 0M84 109q8-7 15 0M30 110h60', 2.4, '#6f9d6c')],

  ['tape', '纸胶带', () =>
    sketch('M70 28V47C70 61 116 61 116 47V28Z', '#f5a35c') +
    sketch(oval(93, 28, 23, 10), '#ffbd7d') + sketch(oval(93, 28, 9, 4), '#fff7ea', 1.8) +
    sketch('M46 92L108 85 103 93 110 99 104 104 48 104Z', '#ffd45e') +
    sketch(oval(46, 70, 36), '#ffd45e') + sketch(oval(46, 70, 19), '#e8c79a', 1.8) + sketch(oval(46, 70, 13), '#fff7ea', 1.8) +
    line('M20 62Q24 46 40 40', 3.4, '#fff') +
    [[62, 97], [76, 95], [90, 94], [24, 84], [64, 56], [68, 84]].map(([x, y]) => `<path d="${oval(x, y, 2.6)}" fill="#fff"/>`).join('')],
];

const DEFS = `<defs>
  <filter id="p" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency=".06" numOctaves="2" seed="7" result="wobble"/>
    <feDisplacementMap in="SourceGraphic" in2="wobble" scale="2.6" xChannelSelector="R" yChannelSelector="G" result="bent"/>
    <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="3" result="grain"/>
    <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.7 1.8" result="paper"/>
    <feComposite in="bent" in2="paper" operator="in"/>
  </filter>
  <filter id="c" x="-20%" y="-20%" width="140%" height="140%" color-interpolation-filters="sRGB">
    <feGaussianBlur in="SourceAlpha" stdDeviation="2.6"/>
    <feComponentTransfer result="grow"><feFuncA type="linear" slope="24" intercept="-1"/></feComponentTransfer>
    <feFlood flood-color="#fffcf4"/>
    <feComposite in2="grow" operator="in" result="edge"/>
    <feMerge><feMergeNode in="edge"/><feMergeNode in="SourceGraphic"/></feMerge>
  </filter>
  <pattern id="h" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(40)">
    <path d="M0 1H5M0 3.5H3" stroke="${INK}" stroke-width=".9" opacity=".55"/>
  </pattern>
</defs>`;

const svg = (body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-6 -6 132 132" width="264" height="264">${DEFS}<g filter="url(#c)"><g filter="url(#p)">${body}</g></g></svg>`;

export const STICKERS = ART.map(([id, name, draw]) => ({
  id,
  name,
  src: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg(draw()))}`,
}));
