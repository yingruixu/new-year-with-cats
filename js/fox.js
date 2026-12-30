// 彩铅手绘小狐狸：背景右下角坐着一只，音乐按钮是它的脑袋
import { sketch } from './three/matchReveal.js';

const ORANGE = '#f0934e';
const CREAM = '#fff0d8';
const BROWN = '#6b3f33';
const INK = '#3b2233';

const ear = (outer, inner, tip) =>
    `${sketch(outer, ORANGE)}<path d="${inner}" fill="#ffc4b0"/><path d="${tip}" fill="${BROWN}"/>`;

const head = (eyes) => `
  <g class="fox-ear">${ear('M102 43C112 32 124 22 138 16 140 32 138 48 134 66Z',
    'M114 43C119 37 125 32 132 28 133 35 132 44 130 54Z',
    'M138 16C133 18 128 21 125 23 129 24 133 27 137 30Z')}</g>
  ${ear('M56 66C52 48 50 32 52 16 66 22 78 32 88 43Z',
    'M60 54C58 44 57 35 58 28 65 32 71 37 76 43Z',
    'M52 16C57 18 62 21 65 23 61 24 57 27 53 30Z')}
  ${sketch('M95 40C118 40 134 54 138 72L150 86 134 90C126 105 110 113 95 116 80 113 64 105 56 90L40 86 52 72C56 54 72 40 95 40Z', ORANGE)}
  <path d="M43 86L58 79C72 77 86 84 95 95 104 84 118 77 132 79L147 86 133 89C126 103 110 111 95 114 80 111 64 103 57 89Z" fill="${CREAM}"/>
  <g fill="#ff9d9d" opacity=".75"><ellipse cx="66" cy="86" rx="7" ry="4"/><ellipse cx="123" cy="86" rx="7" ry="4"/></g>
  ${eyes}
  <path d="M89 96C91 92 99 92 101 96 100 100 97 102 95 102 93 102 90 100 89 96Z" fill="${INK}"/>
  <path d="M95 102v4M95 106q-4 5-9 1M95 106q4 5 9 1" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>`;

const openEyes = [77, 111].map((x) =>
    `<ellipse cx="${x}" cy="73" rx="4.6" ry="6" fill="${INK}"/><circle cx="${x + 1.5}" cy="70.5" r="1.8" fill="#fff"/>`).join('');

const sleepyEyes = `<path d="M70 73q7 6 14 0M104 73q7 6 14 0" fill="none" stroke="${INK}" stroke-width="3.4" stroke-linecap="round"/>`;

const sittingFox = `
<svg viewBox="0 0 200 210">
  <defs>
    <pattern id="fox-hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(40)">
      <path d="M0 1H5M0 3.5H3" stroke="#4a3d5c" stroke-width=".9" opacity=".55"/>
    </pattern>
  </defs>
  <ellipse cx="106" cy="196" rx="82" ry="9" fill="#040918" opacity=".55"/>

  <g class="fox-tail">
    ${sketch('M130 190C170 198 198 168 190 128 187 112 178 104 171 94 169 116 157 128 148 140 138 156 132 172 116 178Z', ORANGE)}
    <path d="M130 190C170 198 196 172 190 134 182 170 160 184 126 181Z" fill="url(#fox-hatch)"/>
    ${sketch('M171 94C178 104 187 112 190 128L182 124 178 133 170 126 164 135 157 130C165 120 170 110 171 94Z', CREAM, 1.8)}
  </g>

  ${sketch('M72 104C60 128 54 162 62 188 76 197 128 198 142 188 150 160 138 126 118 104Z', ORANGE)}
  <path d="M122 110C138 130 148 160 142 188L128 193C136 164 134 134 122 110Z" fill="url(#fox-hatch)"/>
  <path d="M78 110C72 134 80 158 96 172 112 158 120 134 112 110Z" fill="${CREAM}"/>
  <path d="M63 186C52 172 58 150 74 146M141 186C152 170 142 150 124 146" fill="none" stroke="#4a3d5c" stroke-width="2" stroke-linecap="round"/>
  <g fill="${BROWN}"><ellipse cx="64" cy="192" rx="11" ry="5"/><ellipse cx="134" cy="192" rx="11" ry="5"/></g>
  ${sketch('M80 148C78 166 78 182 76 192 80 199 93 198 93 192 92 178 93 164 94 152', ORANGE, 2)}
  ${sketch('M101 152C101 166 102 180 101 192 104 199 117 199 118 192 116 182 115 164 115 148', ORANGE, 2)}
  <g fill="${BROWN}">
    <path d="M78 172C78 180 77 187 76 192 80 199 93 198 93 192V172Q86 178 78 172Z"/>
    <path d="M101 172C101 180 102 186 101 192 104 199 117 199 118 192 117 186 116 179 116 172Q108 178 101 172Z"/>
  </g>

  ${sketch('M104 126L121 160 106 165 96 129Z', '#c9463f', 2)}
  <path d="M108 165l1 8M113 163l2 8M118 161l3 7" stroke="#c9463f" stroke-width="2.4" stroke-linecap="round"/>
  ${sketch('M70 105C84 119 108 119 121 103L126 117C110 134 83 134 66 119Z', '#de5a4e')}
  <path d="M82 119l2 5 5 1-5 2-2 5-2-5-5-2 5-1Z" fill="#ffe29a"/>

  <g transform="rotate(-6 95 112)">${head(`<g class="fox-eyes">${openEyes}</g>`)}</g>
</svg>`;

const note = (body, delay) => `<g class="note" style="animation-delay:${delay}s" fill="#ffe3a4" stroke="#ffe3a4"
    stroke-width="4" stroke-linecap="round" stroke-linejoin="round">${body}</g>`;

const foxButton = `
<svg viewBox="34 10 122 112" aria-hidden="true">
  <g class="fox-face">${head(`<g class="asleep">${sleepyEyes}</g><g class="awake">${openEyes}</g>`)}</g>
  ${note('<path d="M34 86V66l16-4v18" fill="none"/><circle cx="29" cy="86" r="4.5"/><circle cx="45" cy="80" r="4.5"/>', 0)}
  ${note('<path d="M44 108V90q9 2 9 10" fill="none"/><circle cx="39" cy="108" r="4.5"/>', 1.2)}
</svg>`;

document.getElementById('bg-fox').innerHTML = sittingFox;
document.getElementById('musicToggle').innerHTML = foxButton;
