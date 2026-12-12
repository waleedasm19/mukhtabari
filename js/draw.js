/* رسم القطع بصيغة SVG — وحدة الشبكة U بكسل */
'use strict';
(function () {
const U = EL.U = 20;
const D = EL.draw = {};
EL.symStyle = 'ansi';
const f1 = n => Math.round(n * 10) / 10;
const ln = (x1, y1, x2, y2, c = '') => `<line x1="${f1(x1)}" y1="${f1(y1)}" x2="${f1(x2)}" y2="${f1(y2)}"${c ? ` class="${c}"` : ''}/>`;
const tx = (x, y, s, c = 'lbl', a = 'middle') => `<text x="${f1(x)}" y="${f1(y)}" class="${c}" text-anchor="${a}">${s}</text>`;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
EL.esc = esc;

/* ---- قطع بطرفين: جسم في إطار محلي أفقي مركزه 0 ---- */
const B = {};
const zig = () => { let d = 'M-20 0'; for (let i = 0; i < 6; i++) d += ` L${-20 + 3.33 + i * 6.67} ${i % 2 ? 7 : -7}`; return `<path d="${d} L20 0" class="sym"/>`; };
B.res = (p, e) => (EL.symStyle === 'iec' ? `<rect x="-20" y="-7" width="40" height="14" class="sym${e && e.st && e.st.burnt ? ' burnt' : ''}"/>` : zig()) + (e && e.P > (p.Pmax || 1e9) ? `<rect x="-22" y="-10" width="44" height="20" rx="6" class="hot"/>` : '') + (e && e.st && e.st.burnt ? `<path d="M-8 -8 L8 8 M8 -8 L-8 8" class="x"/>` : '');
B.body = () => `<rect x="-20" y="-9" width="40" height="18" rx="9" class="sym"/>${tx(0, 4, '✋', 'lbl')}`;
B.ldr = (p) => `<rect x="-16" y="-7" width="32" height="14" class="sym"/><path d="M-14 -22 L-4 -11 M-4 -22 L6 -11" class="arr"/><path d="M-4 -11 l-6 -1 l2 -5 z M6 -11 l-6 -1 l2 -5 z" class="arrh"/>`;
B.ntc = () => `<rect x="-16" y="-7" width="32" height="14" class="sym"/><path d="M-18 12 L-10 12 L14 -12" class="sym"/>${tx(16, -12, 't°', 'lbl sm')}`;
B.soil = () => `<path d="M-14 -10 L-14 10 M14 -10 L14 10" class="sym"/><path d="M-20 10 Q0 22 20 10" class="sym"/>${tx(0, 3, '≈', 'lbl')}`;
B.cap = (p) => `<path d="M-20 0 L-4 0 M4 0 L20 0" class="sym"/>` + (+p.pol
  ? `<path d="M-4 -12 L-4 12" class="sym th"/><path d="M8 -12 Q2 0 8 12" class="sym th"/>${tx(-11, -9, '+', 'lbl sm')}`
  : `<path d="M-4 -12 L-4 12 M4 -12 L4 12" class="sym th"/>`);
B.ind = () => { let d = 'M-20 0'; for (let i = 0; i < 4; i++) d += ` a5 6 0 0 1 10 0`; return `<path d="${d}" class="sym"/>`; };
B.bat = (p, e) => `<path d="M-20 0 L-9 0 M9 0 L20 0" class="sym"/><path d="M-9 -6 L-9 6 M-3 -14 L-3 14 M3 -6 L3 6 M9 -14 L9 14" class="sym th"/>${tx(13, -14, '+', 'lbl sm')}` + (e && e.soc !== undefined && p.cap ? `<rect x="-10" y="18" width="20" height="5" class="bbar"/><rect x="-10" y="18" width="${f1(20 * e.soc)}" height="5" class="bfill"/>` : '');
B.dc = (p) => `<circle r="16" class="sym"/>${tx(-8, 5, '−', 'lbl')}${tx(8, 5, '+', 'lbl')}`;
B.ac = (p) => `<circle r="16" class="sym"/>` + ({ square: '<path d="M-9 4 L-9 -5 L0 -5 L0 5 L9 5 L9 -4" class="sym"/>', tri: '<path d="M-10 4 L-5 -5 L5 5 L10 -4" class="sym"/>', saw: '<path d="M-10 5 L0 -5 L0 5 L10 -5" class="sym"/>', pulse: '<path d="M-10 5 L-6 5 L-6 -5 L-2 -5 L-2 5 L10 5" class="sym"/>' }[p.wave] || '<path d="M-10 0 Q-5 -12 0 0 T10 0" class="sym"/>');
B.mic = () => `<circle r="13" class="sym"/><path d="M-13 -14 L-13 14" class="sym th"/>`;
const dio = (extra = '') => `<path d="M-20 0 L-8 0 M8 0 L20 0" class="sym"/><path d="M-8 -9 L-8 9 L8 0 Z" class="sym"/>${extra}`;
B.dio = (p) => p.model === 'zener' ? dio('<path d="M4 -9 L8 -9 L8 9 L12 9" class="sym"/>') : p.model === '1N5819' ? dio('<path d="M4 -6 L4 -9 L8 -9 L8 9 L12 9 L12 6" class="sym"/>') : dio('<path d="M8 -9 L8 9" class="sym"/>');
B.led = (p, e) => {
  const c = (EL.LEDC[p.color] || EL.LEDC.red)[2], br = e && e.I && !e.st.burnt ? Math.max(0, Math.min(1, Math.pow((e.st.ib !== undefined ? e.st.ib : e.I[0]) / 0.015, 0.6))) : 0;
  return (br > 0.02 ? `<circle r="${f1(14 + 12 * br)}" fill="${c}" opacity="${f1(0.25 + 0.5 * br)}" class="glow"/>` : '') +
    `<path d="M-20 0 L-8 0 M8 0 L20 0" class="sym"/><path d="M-8 -9 L-8 9 L8 0 Z" fill="${c}" fill-opacity="${f1(0.15 + 0.85 * br)}" class="sym"/><path d="M8 -9 L8 9" class="sym"/><path d="M0 -12 L6 -20 M5 -9 L11 -17" class="arr"/>` +
    (e && e.st && e.st.burnt ? `<path d="M-9 -9 L9 9 M9 -9 L-9 9" class="x"/>` : '');
};
B.sw = (p) => `<circle cx="-12" r="2.5" class="dot"/><circle cx="12" r="2.5" class="dot"/><path d="M-20 0 L-12 0 M12 0 L20 0" class="sym"/>` + (+p.on ? `<path d="M-12 0 L12 -2" class="sym th"/>` : `<path d="M-12 0 L10 -13" class="sym th"/>`);
B.push = (p) => { const cl = (+p.on ? 1 : 0) ^ (+p.nc ? 1 : 0); return `<circle cx="-12" r="2.5" class="dot"/><circle cx="12" r="2.5" class="dot"/><path d="M-20 0 L-12 0 M12 0 L20 0" class="sym"/><path d="M-14 ${cl ? -3 : -9} L14 ${cl ? -3 : -9} M0 ${cl ? -3 : -9} L0 -18 M-6 -18 L6 -18" class="sym th"/>`; };
B.lamp = (p, e) => { const g = e && e.st ? Math.min(1, e.st.th || 0) : 0; return (g > 0.03 ? `<circle r="${f1(16 + 14 * g)}" fill="#ffd84a" opacity="${f1(0.2 + 0.6 * g)}" class="glow"/>` : '') + `<circle r="13" class="sym" ${g > 0.03 ? `fill="#fff3b0"` : ''}/><path d="M-9 -9 L9 9 M9 -9 L-9 9" class="sym"/>` + (e && e.st && e.st.burnt ? tx(0, 28, 'محترق', 'lbl sm warn') : ''); };
B.fuse = (p, e) => `<rect x="-16" y="-6" width="32" height="12" class="sym"/>` + (e && e.st && e.st.blown ? `<path d="M-16 0 L-4 0 M4 0 L16 0" class="sym"/><path d="M-4 -4 L4 4" class="x"/>` : `<path d="M-20 0 L20 0" class="sym"/>`);
B.motor = (p, e) => { const a = e && e.st ? e.st.th || 0 : 0; return `<circle r="15" class="sym"/>${tx(0, 5, 'M', 'lbl b')}<g transform="rotate(${f1((a * 180 / Math.PI) % 360)})"><circle cx="0" cy="-11" r="2.5" class="rot"/></g>`; };
B.spk = () => `<path d="M-6 -6 L-6 6 L-12 6 L-12 -6 Z M-6 -6 L4 -14 L4 14 L-6 6" class="sym"/>`;
B.buzz = () => `<circle r="13" class="sym"/>${tx(0, 4, 'BZ', 'lbl sm')}`;
B.neon = (p, e) => { const g = e ? e.glow || 0 : 0; return (g > 0 ? `<circle r="${f1(14 + 10 * g)}" fill="#ff7a1a" opacity="${f1(0.3 + 0.5 * g)}" class="glow"/>` : '') + `<circle r="13" class="sym"/><path d="M-5 -6 L-5 6 M5 -6 L5 6" class="sym th"/><circle cx="-1" r="1.5" class="dot"/>`; };
B.amm = (p, e) => `<circle r="14" class="sym"/>${tx(0, 5, 'A', 'lbl b')}` + (e && e.I ? tx(0, 30, EL.fmt(e.I[0], 'A'), 'rd') : '');
B.vm = (p, e) => `<circle r="14" class="sym"/>${tx(0, 5, 'V', 'lbl b')}` + (e && e.I ? tx(0, 30, EL.fmt(e.I[0] * 1e7, 'V'), 'rd') : '');
B.dmm = () => '';
B.w = () => '';

D.two = function (p, e) {
  const ax = p.a[0] * U, ay = p.a[1] * U, bx = p.b[0] * U, by = p.b[1] * U;
  if (p.t === 'w') return `<line x1="${ax}" y1="${ay}" x2="${bx}" y2="${by}" class="wire"/>`;
  const L = Math.hypot(bx - ax, by - ay), ang = Math.atan2(by - ay, bx - ax) * 180 / Math.PI, mx = (ax + bx) / 2, my = (ay + by) / 2;
  const bl = ['dc', 'ac', 'lamp', 'motor', 'neon', 'amm', 'vm', 'mic', 'buzz'].includes(p.t) ? 32 : 40;
  const fn = B[p.t] || B.res;
  return `<g transform="translate(${f1(mx)},${f1(my)}) rotate(${f1(ang)})">${ln(-L / 2, 0, -bl / 2, 0, 'lead')}${ln(bl / 2, 0, L / 2, 0, 'lead')}${fn(p, e)}</g>`;
};

/* ---- قطع متعددة الأطراف: إطار محلي بالبكسل، الأصل عند (x,y) ---- */
const M = {};
const box = (x, y, w, h, t) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" class="sym chip"/>` + (t ? tx(x + w / 2, y + h / 2 + 4, t, 'lbl b') : '');
const pinl = (pts) => pts.map(([x1, y1, x2, y2]) => ln(x1, y1, x2, y2, 'lead')).join('');
M.g = () => `<path d="M0 0 L0 8 M-12 8 L12 8 M-7 13 L7 13 M-3 18 L3 18" class="sym"/>`;
M.vcc = (p) => `<path d="M0 0 L0 -10 M-10 -10 L10 -10" class="sym"/>${tx(0, -15, '+' + EL.fmt(p.V, 'V'), 'lbl sm')}`;
M.npn = M.pnp = (p, e) => {
  const n = p.t === 'npn';
  return `<circle cx="28" cy="0" r="22" class="sym"/>${ln(0, 0, 16, 0, 'lead')}<path d="M16 -13 L16 13" class="sym th"/><path d="M16 -6 L40 -24 L40 -40 M16 6 L40 24 L40 40" class="sym"/>` +
    (n ? `<path d="M40 24 l-10 -1.5 l4.5 -6 z" class="arrh"/>` : `<path d="M17 -6 l9 -2 l-4 -6 z" class="arrh"/>`);
};
M.nmos = M.pmos = (p) => {
  const n = p.t === 'nmos';
  return `<circle cx="28" cy="0" r="22" class="sym"/>${ln(0, 0, 13, 0, 'lead')}<path d="M13 -12 L13 12" class="sym"/><path d="M19 -14 L19 -6 M19 -4 L19 4 M19 6 L19 14" class="sym th"/><path d="M19 -10 L40 -10 L40 -40 M19 10 L40 10 L40 40 M19 0 L40 0 L40 10" class="sym"/>` +
    (n ? `<path d="M20 0 l8 -4 l0 8 z" class="arrh"/>` : `<path d="M32 0 l-8 -4 l0 8 z" class="arrh"/>`);
};
M.pot = (p) => `${ln(0, 0, 20, 0, 'lead')}${ln(60, 0, 80, 0, 'lead')}<g transform="translate(40,0)">${B.res(p)}</g><path d="M40 -40 L40 -12" class="sym"/><path d="M40 -9 l-5 -9 l10 0 z" class="arrh"/>`;
M.spdt = (p) => { const k = +p.on; return `<circle cx="16" r="2.5" class="dot"/><circle cx="64" cy="-40" r="2.5" class="dot"/><circle cx="64" cy="40" r="2.5" class="dot"/>${pinl([[0, 0, 16, 0], [64, -40, 80, -40], [64, 40, 80, 40]])}<path d="M16 0 L62 ${k ? 36 : -36}" class="sym th"/>`; };
M.dpdt = (p) => { const k = +p.on; let s = ''; for (const o of [0, 120]) s += `<circle cx="16" cy="${o}" r="2.5" class="dot"/><circle cx="64" cy="${o - 40}" r="2.5" class="dot"/><circle cx="64" cy="${o + 40}" r="2.5" class="dot"/>${pinl([[0, o, 16, o], [64, o - 40, 80, o - 40], [64, o + 40, 80, o + 40]])}<path d="M16 ${o} L62 ${o + (k ? 36 : -36)}" class="sym th"/>`; return s + `<path d="M40 ${k ? 18 : -18} L40 ${120 + (k ? 18 : -18)}" class="sym dash"/>`; };
M.relay = (p, e) => { const on = e && e.st && e.st.on; return `<rect x="-14" y="30" width="28" height="60" class="sym"/>${pinl([[0, 0, 0, 30], [0, 90, 0, 120]])}<path d="M-14 45 L14 75" class="sym"/>` +
  `${pinl([[80, 60, 100, 60]].map(a => [a[0], a[1], a[2], a[3]]))}<circle cx="80" cy="60" r="2.5" class="dot"/>${pinl([[140, 20, 160, 20], [140, 100, 160, 100]])}<circle cx="140" cy="20" r="2.5" class="dot"/><circle cx="140" cy="100" r="2.5" class="dot"/>` +
  `<path d="M80 60 L138 ${on ? 96 : 24}" class="sym th"/><path d="M14 60 L60 60" class="sym dash"/>${tx(150, 12, 'NC', 'lbl sm')}${tx(150, 116, 'NO', 'lbl sm')}${tx(90, 52, 'COM', 'lbl sm')}`; };
M.xfmr = () => { let a = 'M0 0 L20 0 L20 10', b = 'M80 0 L60 0 L60 10'; for (let i = 0; i < 4; i++) { a += ' a8 7.5 0 0 1 0 15'; b += ' a8 7.5 0 0 0 0 15'; } return `<path d="${a} L20 80 L0 80" class="sym"/><path d="${b} L60 80 L80 80" class="sym"/><path d="M36 4 L36 76 M44 4 L44 76" class="sym"/>`; };
M.opamp = (p) => `<path d="M8 -52 L8 52 L112 0 Z" class="sym chip"/>${pinl([[0, -40, 8, -40], [0, 40, 8, 40], [112, 0, 120, 0]])}${tx(22, -34, '−', 'lbl b')}${tx(22, 46, '+', 'lbl b')}`;
const gb = {
  and: 'M20 -20 L50 -20 A20 20 0 0 1 50 20 L20 20 Z', or: 'M18 -20 Q40 -20 75 0 Q40 20 18 20 Q30 0 18 -20 Z',
  not: 'M20 -16 L20 16 L70 0 Z',
};
function gateSym(t) {
  const n = t.endsWith('3') ? 3 : ['not', 'buf', 'schmitt'].includes(t) ? 1 : 2, base = t.replace('3', '');
  const inv = ['nand', 'nor', 'not', 'xnor', 'schmitt'].includes(base);
  let body;
  if (n === 1) body = `<path d="${gb.not}" class="sym chip"/>` + (base === 'schmitt' ? `<path d="M30 4 L40 4 L40 -4 L46 -4 M36 4 L36 -4 L46 -4" class="sym thin"/>` : '');
  else if (base.includes('and')) body = `<path d="${n === 3 ? 'M20 -30 L50 -30 A30 30 0 0 1 50 30 L20 30 Z' : gb.and}" class="sym chip"/>`;
  else body = `<path d="${n === 3 ? 'M18 -30 Q45 -30 80 0 Q45 30 18 30 Q32 0 18 -30 Z' : gb.or}" class="sym chip"/>` + (base.includes('xor') || base === 'xnor' ? `<path d="M10 -20 Q22 0 10 20" class="sym"/>` : '');
  const ends = n === 1 ? 70 : base.includes('and') ? (n === 3 ? 80 : 70) : (n === 3 ? 80 : 75);
  const ins = n === 1 ? [0] : n === 2 ? [-20, 20] : [-40, 0, 40];
  let s = ins.map(y => ln(0, y, n === 3 && y ? 22 : 20, y, 'lead')).join('') + body;
  if (n === 3) s += ln(20, -40, 20, -30, 'lead') + ln(20, 40, 20, 30, 'lead');
  s += inv ? `<circle cx="${ends + 5}" cy="0" r="5" class="sym"/>${ln(ends + 10, 0, 100, 0, 'lead')}` : ln(ends, 0, 100, 0, 'lead');
  return s;
}
for (const t of ['not', 'buf', 'and', 'or', 'nand', 'nor', 'xor', 'xnor', 'and3', 'or3', 'nand3', 'nor3', 'schmitt']) M[t] = (p) => gateSym(p.t);
M.lsw = (p) => `<rect x="-46" y="-12" width="34" height="24" rx="12" class="sym tog${+p.on ? ' on' : ''}"/><circle cx="${+p.on ? -24 : -34}" cy="0" r="8" class="knob"/>${ln(-12, 0, 0, 0, 'lead')}${tx(-29, -17, +p.on ? '1' : '0', 'lbl sm b')}`;
M.clk = (p, e) => `<rect x="-46" y="-13" width="36" height="26" rx="3" class="sym"/><path d="M-41 5 L-36 5 L-36 -5 L-28 -5 L-28 5 L-20 5 L-20 -5 L-15 -5" class="sym thin"/>${ln(-10, 0, 0, 0, 'lead')}${tx(-28, -18, EL.fmt(p.f, 'Hz'), 'lbl sm')}`;
M.probe = (p, e) => { const l = e ? e.lv : -1, c = l === 1 ? 'on' : l === 0 ? 'off' : 'mid'; return `${ln(0, 0, 12, 0, 'lead')}<circle cx="24" r="11" class="sym lp ${c}"/>${tx(24, 4, l === 1 ? '1' : l === 0 ? '0' : '?', 'lbl sm b')}`; };
function chip(pins, w, h, title, labels, x0 = 0, y0 = 0) { return box(x0, y0, w, h, '') + tx(x0 + w / 2, y0 + 14, title, 'lbl sm b') + labels.map(([x, y, s, a]) => tx(x, y, s, 'lbl xs', a)).join(''); }
M.dff = (p, e) => pinl([[0, 0, 20, 0], [0, 40, 20, 40], [100, 0, 120, 0], [100, 40, 120, 40], [60, -40, 60, -20], [60, 80, 60, 60]]) + chip(0, 80, 80, 'D', [[26, 4, 'D', 'start'], [26, 44, '>', 'start'], [94, 4, 'Q', 'end'], [94, 44, 'Q̅', 'end'], [60, -8, 'PR', 'middle'], [60, 56, 'CL', 'middle']], 20, -20) + (e && e.st ? tx(110, -6, e.st.q, 'rd') : '');
M.jkff = (p, e) => pinl([[0, 0, 20, 0], [0, 40, 20, 40], [0, 80, 20, 80], [100, 0, 120, 0], [100, 80, 120, 80]]) + chip(0, 80, 120, 'JK', [[26, 4, 'J', 'start'], [26, 44, '>', 'start'], [26, 84, 'K', 'start'], [94, 4, 'Q', 'end'], [94, 84, 'Q̅', 'end']], 20, -20) + (e && e.st ? tx(110, -6, e.st.q, 'rd') : '');
M.cnt = (p, e) => pinl([[0, 0, 20, 0], [0, 40, 20, 40], [100, 0, 120, 0], [100, 40, 120, 40], [100, 80, 120, 80], [100, 120, 120, 120]]) + chip(0, 80, 160, +p.mod === 10 ? 'BCD' : 'CNT', [[26, 4, '>CLK', 'start'], [26, 44, 'RST', 'start'], [94, 4, 'Q0', 'end'], [94, 44, 'Q1', 'end'], [94, 84, 'Q2', 'end'], [94, 124, 'Q3', 'end']], 20, -20) + (e && e.st ? tx(60, 100, e.st.q, 'rd big') : '');
M.c4017 = (p, e) => pinl([[0, 0, 20, 0], [0, 40, 20, 40], [0, 80, 20, 80], [0, 160, 20, 160], ...Array.from({ length: 10 }, (_, k) => [100, 40 * k, 120, 40 * k])]) + chip(0, 80, 400, '4017', [[26, 4, '>CLK', 'start'], [26, 44, 'RST', 'start'], [26, 84, 'EN', 'start'], [26, 164, 'CO', 'start'], ...Array.from({ length: 10 }, (_, k) => [94, 40 * k + 4, 'Q' + k, 'end'])], 20, -20) + (e && e.st ? tx(60, 260, e.st.q, 'rd big') : '');
M.dec7 = (p, e) => pinl([...[0, 1, 2, 3].map(k => [0, 40 * k, 20, 40 * k]), ...Array.from({ length: 7 }, (_, k) => [100, 40 * k, 120, 40 * k])]) + chip(0, 80, 280, '4511', [...['A', 'B', 'C', 'D'].map((s, k) => [26, 40 * k + 4, s, 'start']), ...'abcdefg'.split('').map((s, k) => [94, 40 * k + 4, s, 'end'])], 20, -20);
M.seg7 = (p, e) => {
  const c = (EL.LEDC[p.color] || EL.LEDC.red)[2], on = k => e && e.seg ? Math.min(1, Math.max(0, e.seg[k] / 0.008)) : 0;
  const segs = [[46, 40, 86, 40], [90, 44, 90, 96], [90, 106, 90, 158], [86, 162, 46, 162], [42, 158, 42, 106], [42, 96, 42, 44], [46, 101, 86, 101]];
  return pinl([...Array.from({ length: 7 }, (_, k) => [0, 40 * k, 20, 40 * k]), [80, 280, 80, 260]]) + `<rect x="20" y="-20" width="100" height="280" rx="4" class="sym chip"/>` +
    'abcdefg'.split('').map((s, k) => tx(28, 40 * k + 4, s, 'lbl xs', 'start')).join('') + tx(80, 254, 'COM', 'lbl xs') +
    segs.map((q, k) => `<line x1="${q[0]}" y1="${q[1]}" x2="${q[2]}" y2="${q[3]}" stroke="${c}" stroke-width="7" stroke-linecap="round" opacity="${f1(0.12 + 0.88 * on(k))}"/>`).join('');
};
M.uln = () => pinl([...[0, 1, 2, 3].map(k => [0, 40 * k, 20, 40 * k]), ...[0, 1, 2, 3].map(k => [100, 40 * k, 120, 40 * k]), [60, 160, 60, 140]]) + chip(0, 80, 160, 'ULN2003', [...[1, 2, 3, 4].map((s, k) => [26, 40 * k + 4, 'IN' + s, 'start']), ...[1, 2, 3, 4].map((s, k) => [94, 40 * k + 4, 'OUT' + s, 'end']), [60, 134, 'GND', 'middle']], 20, -20);
M.u555 = (p, e) => pinl([[60, 200, 60, 180], [-40, 120, 0, 120], [120, 80, 160, 80], [80, -40, 80, 0], [120, 120, 160, 120], [-40, 80, 0, 80], [-40, 40, 0, 40], [40, -40, 40, 0]]) +
  box(0, 0, 120, 180, '') + tx(60, 100, p.type === 'CMOS' ? '7555' : '555', 'lbl b') +
  [[6, 124, '2 TRIG', 'start'], [6, 84, '6 THR', 'start'], [6, 44, '7 DIS', 'start'], [114, 84, 'OUT 3', 'end'], [114, 124, 'CV 5', 'end'], [40, 16, '8', 'middle'], [80, 16, '4', 'middle'], [60, 172, '1', 'middle'], [40, -44, 'VCC', 'middle'], [86, -44, 'RST', 'start']].map(([x, y, s, a]) => tx(x, y, s, 'lbl xs', a)).join('') +
  (e && e.st ? `<circle cx="140" cy="68" r="5" class="lp ${e.st.q ? 'on' : 'off'}"/>` : '');
M.stepper = (p, e) => { const a = e && e.st ? e.st.ang || 0 : 0; return pinl([...[0, 1, 2, 3].map(k => [0, 40 * k, 20, 40 * k]), [100, 60, 120, 60]]) + `<rect x="20" y="-20" width="80" height="160" rx="6" class="sym chip"/><circle cx="60" cy="60" r="28" class="sym"/><g transform="translate(60,60) rotate(${f1(a)})"><path d="M0 0 L0 -24" class="sym th"/><circle r="4" class="knob"/></g>` + ['A', 'B', 'C', 'D'].map((s, k) => tx(28, 40 * k + 4, s, 'lbl xs', 'start')).join('') + tx(96, 54, 'COM', 'lbl xs', 'end'); };
M.servo = (p, e) => { const a = e && e.st ? e.st.ang : 90; return pinl([[0, 0, 20, 0], [0, 40, 20, 40]]) + `<rect x="20" y="-16" width="70" height="72" rx="6" class="sym chip"/><g transform="translate(64,20) rotate(${f1(a - 90)})"><path d="M0 0 L0 -26" class="sym th"/><circle r="6" class="knob"/></g>` + tx(26, 4, 'SIG', 'lbl xs', 'start') + tx(26, 44, 'GND', 'lbl xs', 'start') + tx(64, 70, f1(a) + '°', 'rd'); };
M.reg = (p, e) => pinl([[0, 0, 20, 0], [100, 0, 120, 0], [60, 60, 60, 20]]) + chip(0, 80, 40, '78' + String(Math.round(p.Vo)).padStart(2, '0'), [[26, 14, 'IN', 'start'], [94, 14, 'OUT', 'end'], [60, 34, 'GND', 'middle']], 20, -20);
D.multi = function (p, e) {
  const fn = M[p.t] || EL.draw.extra && EL.draw.extra[p.t];
  if (!fn) return '';
  const sc = p.f ? ' scale(-1,1)' : '';
  return `<g transform="translate(${p.x * U},${p.y * U}) rotate(${(p.r || 0) * 90})${sc}">${fn(p, e)}</g>`;
};
D.part = (p, e) => EL.parts[p.t] && EL.parts[p.t].two ? D.two(p, e) : D.multi(p, e);
D.M = M;

/* ملصق القطعة: المعرّف والقيمة */
const VK = { res: ['R', 'Ω'], cap: ['C', 'F'], ind: ['L', 'H'], bat: ['V', 'V'], dc: ['V', 'V'], pot: ['R', 'Ω'], ntc: ['R25', 'Ω'], fuse: ['Ir', 'A'], lamp: ['Vr', 'V'] };
D.label = function (p) {
  if (['w', 'g', 'dmm', 'vcc', 'lsw', 'clk', 'probe'].includes(p.t)) return null;
  let s = p.id || '';
  const vk = VK[p.t];
  if (vk && p[vk[0]] !== undefined) s += ' ' + EL.fmt(EL.num(p[vk[0]]), vk[1]);
  else if (p.t === 'ac') s += ' ' + EL.fmt(p.f, 'Hz');
  else if (p.t === 'led') s += ' ' + ({ red: 'أحمر', green: 'أخضر', blue: 'أزرق', yellow: 'أصفر', orange: 'برتقالي', white: 'أبيض', ir: 'تحت أحمر' }[p.color] || '');
  else if (p.model && ['npn', 'pnp', 'nmos', 'pmos', 'dio', 'opamp'].includes(p.t)) s += ' ' + (p.model === 'zener' ? 'زينر ' + p.Vz + 'V' : p.model);
  return s;
};
/* مكان الملصق */
D.labelPos = function (p) {
  if (EL.parts[p.t].two) {
    const ax = p.a[0], ay = p.a[1], bx = p.b[0], by = p.b[1], mx = (ax + bx) / 2 * U, my = (ay + by) / 2 * U;
    if (Math.abs(by - ay) > Math.abs(bx - ax)) return [mx + 22, my + 4, 'start'];
    return [mx, my - 22, 'middle'];
  }
  const pts = EL.pinPts(p); let mnx = 1e9, mny = 1e9, mxx = -1e9;
  for (const q of pts) { mnx = Math.min(mnx, q[0]); mny = Math.min(mny, q[1]); mxx = Math.max(mxx, q[0]); }
  if (['npn', 'pnp', 'nmos', 'pmos'].includes(p.t)) return [p.x * U + 56, p.y * U + 4, 'start'];
  return [(mnx + mxx) / 2 * U, mny * U - 14, 'middle'];
};
})();
