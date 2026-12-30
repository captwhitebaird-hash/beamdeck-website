// Drawn pictures of the two marine operations. Both are 800 x 460 with the waterline at y=360,
// so they join into one picture on the home page.
const R = (x, y, w, h, f, x2 = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" ${x2}/>`;
const P = (d, f, x2 = '') => `<path d="${d}" fill="${f}" ${x2}/>`;
const L = (d, c, w = 2) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const W = 360;

const water = R(0, W, 800, 100, '#16304f') + Array.from({ length: 34 }, (_, i) => {
  const y = W + 8 + (i % 9) * 10, x = (i * 173) % 790, w = 26 + (i * 37) % 60;
  return R(x, y, Math.min(w, 800 - x), 2, i % 3 ? '#3f618a' : '#e3bf72', 'opacity=".55"');
}).join('');

// A flat-top barge: deck edge, hull with raked ends, lit upper edge, boot-topping and tyre fenders
const barge = (x, w, top = 318) => P(`M${x} ${top}H${x + w}L${x + w - 26} ${W + 8}H${x + 26}Z`, '#0f1f37') + P(`M${x + 21} ${W - 8}H${x + w - 21}L${x + w - 26} ${W + 8}H${x + 26}Z`, '#8d3f2b') + R(x, top - 5, w, 7, '#c49b47')
  + Array.from({ length: Math.floor((w - 80) / 62) }, (_, i) => `<circle cx="${x + 52 + i * 62}" cy="${top + 17}" r="8" fill="none" stroke="#33496b" stroke-width="5"/>`).join('');
const box = (x, y, f, dark, w = 62) => R(x, y, w, 27, f) + R(x, y + 21, w, 6, dark) + Array.from({ length: Math.floor(w / 9) - 1 }, (_, i) => R(x + 8 + i * 9, y + 4, 2, 17, dark)).join('') + R(x, y, w, 2, '#fff', 'opacity=".45"');
const C = [['#c49b47', '#96722c'], ['#e9ebee', '#b4bcc8'], ['#2f6296', '#1f456d'], ['#b4553a', '#833a27']];

const tug = `<g>${L('M516 336L566 322', '#e8dcc0', 2.5)}
${P('M560 322C590 330 660 332 700 326L752 304C750 334 736 356 722 368H584C570 360 562 344 560 322Z', '#0f1f37')}${P('M570 352H732L722 368H584C577 364 573 359 570 352Z', '#8d3f2b')}${L('M560 322C590 330 660 332 700 326L752 304', '#c49b47', 6)}
${R(622, 272, 92, 54, '#eef0f3')}${R(622, 272, 22, 54, '#bcc5d2')}${R(640, 226, 58, 46, '#fff')}${R(640, 226, 14, 46, '#c8d0db')}${R(634, 219, 70, 8, '#c49b47')}${R(658, 235, 15, 17, '#1d3a5f')}${R(678, 235, 15, 17, '#1d3a5f')}
${[652, 676, 700].map(x => `<circle cx="${x}" cy="299" r="6" fill="#1d3a5f"/>`).join('')}
${R(603, 232, 18, 88, '#c49b47')}${R(603, 232, 18, 14, '#0f1f37')}${R(603, 246, 5, 74, '#96722c')}
${L('M668 219V172M654 188H682', '#0f1f37', 4)}<circle cx="668" cy="170" r="4" fill="#ffe7a8"/>
${[600, 632, 664, 696].map(x => `<circle cx="${x}" cy="342" r="8" fill="none" stroke="#33496b" stroke-width="5"/>`).join('')}
${P('M752 366c14-2 24-8 32-14c-2 9-10 16-22 18Z', '#dfe8f2')}</g>`;

const loading = `${P('M0 330C90 318 160 326 240 332S420 326 520 338S700 352 790 360H0Z', '#5c5a55', 'opacity=".55"')}${water}
${R(0, 322, 118, 138, '#77736b')}${R(0, 314, 124, 10, '#a39d90')}${R(98, 324, 20, 136, '#5a574f')}
${barge(134, 384)}
${/* bulk cargo in a coaming */''}${P('M370 288C392 256 414 248 428 250C450 252 472 270 488 288Z', '#a98a55')}${P('M428 250C450 252 472 270 488 288H436Z', '#86693a')}${R(362, 286, 134, 27, '#33496b')}${R(362, 286, 134, 4, '#6f88ab')}
${box(158, 286, ...C[2])}${box(224, 286, ...C[3])}${box(290, 286, ...C[1])}${box(158, 258, ...C[0])}${box(224, 258, ...C[1])}
${/* quay crane, lowering a box */''}${R(14, 296, 88, 18, '#0f1f37')}${R(34, 262, 46, 34, '#c49b47')}${R(34, 262, 12, 34, '#96722c')}${R(62, 268, 13, 13, '#1d3a5f')}
${L('M70 264L318 66', '#c49b47', 8)}${L('M54 262L318 66', '#96722c', 4)}${Array.from({ length: 9 }, (_, i) => L(`M${82 + i * 26} ${254 - i * 21}L${84 + i * 26} ${240 - i * 19.6}`, '#96722c', 2)).join('')}${L('M40 262L28 208L318 66', '#0f1f37', 2)}
${L('M318 66V180M318 180L292 206M318 180L346 206', '#0f1f37', 2.5)}${box(288, 206, ...C[0])}
${tug}`;

const tree = (x, s, f) => `<g transform="translate(${x} ${W + 2}) scale(${s})">${P('M-34 -30C-50 -40 -44 -62 -28 -62C-28 -82 0 -88 8 -74C26 -84 46 -66 38 -52C54 -44 46 -26 30 -28Z', f)}${L('M0 -32V-14M0 -24L-16 0M0 -24L16 0M0 -18L-7 0M0 -18L7 0', '#2a3a35', 3.5)}</g>`;
const braces = Array.from({ length: 6 }, (_, i) => { // derrick, narrowing upwards
  const y = 206 - i * 28, a = 40 - i * 5, b = a - 5;
  return L(`M${600 - a} ${y}L${600 + b} ${y - 28}M${600 + a} ${y}L${600 - b} ${y - 28}M${600 - b} ${y - 28}H${600 + b}`, '#96722c', 2.5);
}).join('');
const rig = `${/* posts stand on a hull sunk to the bed */''}${[486, 536, 590, 644, 698, 742].map(x => R(x, 256, 13, 112, '#0f1f37') + R(x + 9, 256, 4, 112, '#4a6288')).join('')}${L('M492 256L542 356M542 256L596 356M650 256L596 356M704 256L650 356', '#0f1f37', 3)}
${R(466, 238, 310, 20, '#c49b47')}${R(466, 252, 310, 6, '#96722c')}${R(546, 206, 108, 32, '#0f1f37')}${R(546, 206, 108, 4, '#6f88ab')}
${L('M560 206L589 38M640 206L611 38', '#c49b47', 6)}${braces}${R(584, 30, 32, 9, '#0f1f37')}${L('M600 39V206', '#0f1f37', 2)}${R(593, 122, 14, 18, '#8d3f2b')}<circle cx="600" cy="25" r="4" fill="#ffe7a8"/>
${R(674, 190, 88, 48, '#eef0f3')}${R(674, 190, 18, 48, '#bcc5d2')}${R(668, 184, 100, 7, '#0f1f37')}${[698, 718, 738].map(x => R(x, 202, 12, 12, '#1d3a5f')).join('')}
${R(486, 210, 40, 28, '#8d3f2b')}${L('M500 210V172L440 134M500 172L478 210', '#0f1f37', 4)}${L('M440 134V160', '#0f1f37', 2)}`;
const tank = x => `${R(x, 262, 46, 52, '#e9ebee')}${R(x, 262, 12, 52, '#b4bcc8')}${R(x + 38, 262, 4, 52, '#fff')}${R(x - 2, 258, 50, 6, '#c49b47')}${R(x + 17, 246, 12, 12, '#0f1f37')}`;
const mud = `${[[48, .9], [92, 1.2], [146, .95], [214, 1.3], [288, 1.05], [356, 1.2], [426, 1], [752, 1]].map(([x, s], i) => tree(x, s, i % 2 ? '#3d5a4a' : '#4d6b56')).join('')}${water}
${rig}
${barge(26, 418)}
${R(48, 236, 62, 78, '#eef0f3')}${R(48, 236, 15, 78, '#bcc5d2')}${R(42, 230, 74, 7, '#c49b47')}${[70, 90].map(x => R(x, 246, 13, 14, '#1d3a5f')).join('')}${R(78, 280, 16, 34, '#33496b')}
${[126, 180, 234, 288, 342].map(tank).join('')}${L('M130 300H396', '#8d3f2b', 5)}${R(396, 288, 30, 26, '#8d3f2b')}${R(400, 280, 20, 9, '#0f1f37')}
${L('M424 296C446 336 462 330 470 288C474 266 480 262 492 262', '#0f1f37', 8)}${L('M424 296C446 336 462 330 470 288C474 266 480 262 492 262', '#6f88ab', 2)}
${L('M442 316L486 306', '#e8dcc0', 2.5)}`;

const ALT = {
  loading: 'Illustration: a quay crane loads containers onto a barge that also carries bulk cargo, with a tug alongside',
  mud: 'Illustration: a barge carrying mud tanks is moored at a swamp drilling rig and connected to it by a hose',
};
const inner = { loading, mud };
export const scene = k => `<svg class="scene" viewBox="0 0 800 460" role="img" aria-label="${ALT[k]}">${inner[k]}</svg>`;
export const altText = k => ALT[k];
