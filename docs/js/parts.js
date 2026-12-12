/* نماذج القطع الفيزيائية */
'use strict';
(function () {
const { def, junction, isT, vtAt } = EL;
const R_ON = 0.01, R_OFF = 1e9;
const dz = (e, S, i) => { e.I = [i, -i]; };
const vab = (e, S) => S.v(e.n[0]) - S.v(e.n[1]);
const warn = (S, e, k, msg) => { S.warn[e.p.id + ':' + k] = { id: e.p.id, msg }; };

/* ===== أسلاك وأرضي ===== */
def('w', { two: true, wire: true, name: 'سلك', props: [] });
def('g', { pins: [[0, 0]], ground: true, name: 'أرضي (0 V)', cat: 'مصادر', props: [] });

/* ===== مقاومات ===== */
function resStamp(R) { return (e, S) => S.G(e.n[0], e.n[1], 1 / R(e)); }
function resPost(R) {
  return (e, S) => {
    const v = vab(e, S), r = R(e), i = v / r; dz(e, S, i);
    e.P = v * i; e.st.pa = (e.st.pa || 0) + Math.min(1, S.dt / 0.05) * (e.P - (e.st.pa || 0));
    if (e.p.Pmax && !e.st.burnt) {
      if (e.st.pa > e.p.Pmax * 1.0) warn(S, e, 'hot', 'القدرة ' + EL.fmt(e.P, 'W') + ' أكبر من تحمّل المقاوم ' + EL.fmt(e.p.Pmax, 'W') + ' — يسخن');
      if (e.st.pa > e.p.Pmax * 4) { e.st.heat = (e.st.heat || 0) + S.dt; if (e.st.heat > 0.5) { e.st.burnt = 1; warn(S, e, 'burn', 'احترق المقاوم ' + e.p.id + '! القدرة كانت أكبر بكثير من تحمّله'); } }
    }
  };
}
const Rres = e => e.st.burnt ? 1e10 : Math.max(1e-4, e.p.R);
def('res', { two: true, name: 'مقاوم', cat: 'خاملة', props: [['R', 'المقاومة', 'Ω', 1000], ['Pmax', 'أقصى قدرة', 'W', 0.25]],
  stamp: resStamp(Rres), post: resPost(Rres) });
def('pot', { pins: [[0, 0], [4, 0], [2, -2]], name: 'مقاوم متغيّر (مقبض)', cat: 'خاملة',
  props: [['R', 'المقاومة الكلية', 'Ω', 10000], ['pos', 'موضع المقبض (0–1)', '', 0.5]],
  stamp(e, S) { const R = e.p.R, k = Math.min(1, Math.max(0, e.p.pos)); S.G(e.n[0], e.n[2], 1 / Math.max(0.5, R * k)); S.G(e.n[2], e.n[1], 1 / Math.max(0.5, R * (1 - k))); },
  post(e, S) { const R = e.p.R, k = Math.min(1, Math.max(0, e.p.pos)); const i1 = (S.v(e.n[0]) - S.v(e.n[2])) / Math.max(0.5, R * k), i2 = (S.v(e.n[2]) - S.v(e.n[1])) / Math.max(0.5, R * (1 - k)); e.I = [i1, -i2, i2 - i1]; } });
const Rldr = e => Math.pow(10, 6 - 3.3 * Math.pow(Math.min(1, Math.max(0, e.p.lux)), 0.7));
def('ldr', { two: true, name: 'مقاوم ضوئي LDR', cat: 'حسّاسات', props: [['lux', 'شدة الضوء (0 ظلام – 1 شمس)', '', 0.5]], stamp: resStamp(Rldr), post: resPost(Rldr) });
const Rntc = e => { const T = (e.p.T === '' || e.p.T == null || isNaN(e.p.T)) ? EL.env.T : +e.p.T; return e.p.R25 * Math.exp(e.p.B * (1 / (T + 273.15) - 1 / 298.15)); };
def('ntc', { two: true, name: 'مقاوم حراري NTC', cat: 'حسّاسات', props: [['R25', 'المقاومة عند 25°C', 'Ω', 10000], ['B', 'الثابت B', '', 3950], ['T', 'الحرارة °C', '', 25]], stamp: resStamp(Rntc), post: resPost(Rntc) });
const Rsoil = e => Math.pow(10, 6 - 4 * Math.min(1, Math.max(0, e.p.wet)));
def('soil', { two: true, name: 'حسّاس رطوبة التربة', cat: 'حسّاسات', props: [['wet', 'الرطوبة (0 جاف – 1 مبلل)', '', 0.3]], stamp: resStamp(Rsoil), post: resPost(Rsoil) });
def('body', { two: true, name: 'جسم الإنسان (اليدان)', cat: 'حسّاسات', props: [['R', 'مقاومة الجسم', 'Ω', 800000]], stamp: resStamp(e => e.p.R), post: resPost(e => e.p.R) });

/* ===== مصادر ===== */
const CHEM = {
  alk: { cell: 1.5, v: s => 0.9 + 0.7 * Math.pow(Math.max(s, 0), 0.8), r: s => 1 + 4 * (1 - s) * (1 - s), pk: 1.35 },
  nimh: { cell: 1.2, v: s => 1.18 + 0.22 * Math.pow(s, 6) + 0.06 * s - 0.35 * Math.exp(-Math.max(s, 0) / 0.04), r: s => 1 + 1.5 * (1 - s) * (1 - s), pk: 1.05 },
  li: { cell: 3.7, v: s => 3.3 + 0.9 * Math.pow(Math.max(s, 0), 0.9) - 0.6 * Math.exp(-Math.max(s, 0) / 0.05), r: s => 1 + (1 - s), pk: 1.02 },
};
def('bat', { two: true, gref: true, nbr: 1, name: 'بطارية', cat: 'مصادر',
  props: [['V', 'الجهد الاسمي', 'V', 9], ['r', 'المقاومة الداخلية', 'Ω', 0.5], ['cap', 'السعة (0 = لا تفرغ)', 'mAh', 0], ['chem', 'النوع (alk/nimh/li)', '', 'alk'], ['soc', 'نسبة الشحن (0–1)', '', 1]],
  init(e) { e.st.q = 0; },
  emf(e) {
    const c = CHEM[e.p.chem];
    if (!e.p.cap || !c) return [e.p.V, e.p.r];
    const s = Math.max(-0.05, e.p.soc - e.st.q / (e.p.cap * 3.6));
    const n = e.p.V / c.cell;
    return [n * c.v(s), e.p.r * c.r(Math.max(s, 0))];
  },
  stamp(e, S) { const [V, r] = this.emf(e); S.V(e.n[0], e.n[1], e.br, V, Math.max(r, 1e-4)); },
  post(e, S) {
    const i = S.brv(e.br); dz(e, S, i);
    const c = CHEM[e.p.chem];
    if (e.p.cap && c) { const k = Math.pow(Math.max(Math.abs(i), 1e-6) / 0.1, c.pk - 1); e.st.q += i * k * S.dt; }
    e.soc = e.p.cap && c ? Math.max(0, e.p.soc - e.st.q / (e.p.cap * 3.6)) : 1;
    e.st.ia = (e.st.ia || 0) + Math.min(1, S.dt / 0.05) * (Math.abs(i) - (e.st.ia || 0));
    if (e.st.ia > 3 && e.p.chem !== 'li') warn(S, e, 'short', 'تيار كبير جدًا من البطارية ' + e.p.id + ' (' + EL.fmt(i, 'A') + ') — هل هناك قصر؟');
  } });
def('dc', { two: true, gref: true, nbr: 1, name: 'مزوّد جهد مختبري', cat: 'مصادر',
  props: [['V', 'الجهد', 'V', 5], ['Ilim', 'حدّ التيار (0 = بلا حد)', 'A', 1]],
  init(e) { e.st.cc = 0; },
  stamp(e, S) {
    if (e.st.cc) { const k = e.br; const row = S.nn + k; S.aA(e.n[0], row, 1); S.aA(e.n[1], row, -1); S.aA(row, row, 1); S.aZ(row, e.p.Ilim); }
    else S.V(e.n[0], e.n[1], e.br, e.p.V, 1e-3);
  },
  check(e, S) {
    if (!e.p.Ilim) return false;
    const i = S.bri(e.br);
    if (!e.st.cc && i > e.p.Ilim * 1.0001) { e.st.cc = 1; return true; }
    if (e.st.cc) { const v = S.vi(e.n[1]) - S.vi(e.n[0]); if (v > e.p.V) { e.st.cc = 0; return true; } }
    return false;
  },
  post(e, S) { dz(e, S, S.brv(e.br)); } });
def('vcc', { pins: [[0, 0]], gref: false, nbr: 1, name: 'خط تغذية +V', cat: 'مصادر', props: [['V', 'الجهد', 'V', 5]],
  stamp(e, S) { S.V(0, e.n[0], e.br, e.p.V, 1e-3); }, post(e, S) { e.I = [-S.brv(e.br)]; } });
function wave(p, t) {
  const f = p.f, ph = 2 * Math.PI * f * t, A = p.amp, o = p.off || 0;
  const fr = ((f * t) % 1 + 1) % 1;
  switch (p.wave) {
    case 'square': return o + (fr < 0.5 ? A : -A);
    case 'tri': return o + A * (fr < 0.5 ? 4 * fr - 1 : 3 - 4 * fr);
    case 'saw': return o + A * (2 * fr - 1);
    case 'pulse': return o + (fr < (p.duty || 0.5) ? A : 0);
    case 'am': return o + A * (1 + (p.m || 0.5) * Math.sin(2 * Math.PI * (p.fm || 100) * t)) * Math.sin(ph);
    case 'dc': return o + A;
    default: return o + A * Math.sin(ph);
  }
}
EL.wave = wave;
def('ac', { two: true, gref: true, nbr: 1, name: 'مولّد إشارات', cat: 'مصادر',
  props: [['wave', 'الشكل (sine/square/tri/saw/pulse/am)', '', 'sine'], ['f', 'التردد', 'Hz', 1000], ['amp', 'السعة (القمة)', 'V', 1], ['off', 'الإزاحة DC', 'V', 0], ['duty', 'نسبة التشغيل (pulse)', '', 0.5], ['fm', 'تردد التضمين (am)', 'Hz', 100], ['m', 'عمق التضمين (am)', '', 0.5], ['r', 'مقاومة الخرج', 'Ω', 50]],
  stamp(e, S) { S.V(e.n[0], e.n[1], e.br, wave(e.p, S.t), Math.max(e.p.r, 1e-3)); },
  post(e, S) { dz(e, S, S.brv(e.br)); } });
def('mic', { two: true, nl: true, name: 'ميكروفون إلكتريت', cat: 'صوت',
  props: [['lvl', 'شدة الصوت (µA)', 'A', 3e-6], ['f', 'تردد الصوت', 'Hz', 400]],
  stamp(e, S) {
    const Ib = 3e-4 + e.p.lvl * Math.sin(2 * Math.PI * e.p.f * S.t);
    const v = S.vi(e.n[0]) - S.vi(e.n[1]), th = Math.tanh(v / 0.4), g = Ib / 0.4 * (1 - th * th) + 1e-9;
    S.G(e.n[0], e.n[1], g); S.I(e.n[0], e.n[1], Ib * th - g * v);
  },
  post(e, S) { const Ib = 3e-4 + e.p.lvl * Math.sin(2 * Math.PI * e.p.f * S.t); dz(e, S, Ib * Math.tanh(vab(e, S) / 0.4)); } });

/* ===== مكثفات وملفات ===== */
def('cap', { two: true, name: 'مكثّف', cat: 'خاملة',
  props: [['C', 'السعة', 'F', 1e-6], ['pol', 'كهرلي (1 نعم، 0 لا)', '', 0], ['Vr', 'جهد التحمّل', 'V', 25], ['v0', 'الجهد الابتدائي', 'V', 0]],
  init(e) { e.st.v = +e.p.v0 || 0; e.st.i = 0; },
  stamp(e, S) { const g = e.p.C / S.dt; S.G(e.n[0], e.n[1], g); S.I(e.n[0], e.n[1], -g * e.st.v); },
  post(e, S) {
    const v = vab(e, S), i = e.p.C / S.dt * (v - e.st.v); e.st.v = v; e.st.i = i; dz(e, S, i);
    e.E = 0.5 * e.p.C * v * v;
    if (e.p.pol && v < -1) warn(S, e, 'rev', 'المكثّف الكهرلي ' + e.p.id + ' موصول بالمقلوب! في الواقع قد ينتفخ أو ينفجر');
    if (Math.abs(v) > e.p.Vr * 1.05) warn(S, e, 'ov', 'جهد المكثّف ' + e.p.id + ' تجاوز تحمّله ' + EL.fmt(e.p.Vr, 'V'));
  } });
def('ind', { two: true, nint: 1, name: 'ملف (محاثة)', cat: 'خاملة',
  props: [['L', 'المحاثة', 'H', 0.01], ['Rw', 'مقاومة السلك', 'Ω', 1]],
  init(e) { e.st.i = 0; },
  stamp(e, S) { const [a, b, m] = e.n; S.G(a, m, 1 / Math.max(e.p.Rw, 1e-3)); const g = S.dt / e.p.L; S.G(m, b, g); S.I(m, b, e.st.i); },
  post(e, S) { const [a, b, m] = e.n; const i = e.st.i + S.dt / e.p.L * (S.v(m) - S.v(b)); e.st.i = i; dz(e, S, i); } });
def('xfmr', { pins: [[0, 0], [0, 4], [4, 0], [4, 4]], name: 'محوّل', cat: 'خاملة',
  props: [['L1', 'محاثة الابتدائي', 'H', 1], ['n', 'نسبة اللفّات (ثانوي/ابتدائي)', '', 0.1], ['k', 'معامل الاقتران', '', 0.995], ['Rw', 'مقاومة اللفّات', 'Ω', 1]],
  nint: 2,
  init(e) { e.st.i1 = 0; e.st.i2 = 0; },
  mats(e, dt) { const L1 = e.p.L1, L2 = L1 * e.p.n * e.p.n, M = e.p.k * Math.sqrt(L1 * L2), d = L1 * L2 - M * M; return [L2 / d * dt, -M / d * dt, L1 / d * dt]; },
  stamp(e, S) {
    const [p1, p2, s1, s2, m1, m2] = e.n, [g11, g12, g22] = this.mats(e, S.dt), rw = Math.max(e.p.Rw, 1e-3);
    S.G(p1, m1, 1 / rw); S.G(s1, m2, 1 / (rw * Math.max(e.p.n * e.p.n, 0.01)));
    S.G(m1, p2, g11); S.vccs(m1, p2, m2, s2, g12); S.vccs(m2, s2, m1, p2, g12); S.G(m2, s2, g22);
    S.I(m1, p2, e.st.i1); S.I(m2, s2, e.st.i2);
  },
  post(e, S) {
    const [p1, p2, s1, s2, m1, m2] = e.n, [g11, g12, g22] = this.mats(e, S.dt);
    const v1 = S.v(m1) - S.v(p2), v2 = S.v(m2) - S.v(s2);
    e.st.i1 += g11 * v1 + g12 * v2; e.st.i2 += g12 * v1 + g22 * v2;
    e.I = [e.st.i1, -e.st.i1, e.st.i2, -e.st.i2];
  } });

/* ===== ثنائيات ===== */
const DIO = {
  '1N4148': { Is: 2.5e-9, N: 1.75, BV: 100, Eg: 1.11, Rs: 0.6 },
  '1N4007': { Is: 7e-9, N: 1.8, BV: 1000, Eg: 1.11, Rs: 0.05 },
  '1N4001': { Is: 7e-9, N: 1.8, BV: 50, Eg: 1.11, Rs: 0.05 },
  '1N5819': { Is: 3e-6, N: 1.1, BV: 40, Eg: 0.69, Rs: 0.05 },
  '1N34A': { Is: 2e-7, N: 1.3, BV: 60, Eg: 0.67, Rs: 2 },
};
EL.DIO = DIO;
function dioStamp(prm) {
  return (e, S) => {
    const d = prm(e), [a, k, m] = e.n;
    if (e.st.burnt) { S.G(a, k, 1e-10); return; }
    S.G(a, m, 1 / d.Rs);
    junction(S, e, m, k, 'vd', isT(d.Is, d.N, d.Eg), d.N, d.BV, d.NBV, d.Ibv);
  };
}
function dioPost(prm, isLed) {
  return (e, S) => {
    const d = prm(e), [a, k, m] = e.n;
    const i = e.st.burnt ? 0 : (S.v(a) - S.v(m)) / d.Rs; dz(e, S, i);
    e.Vf = S.v(a) - S.v(k);
    if (isLed) e.st.ib = (e.st.ib || 0) + (Math.max(0, i) - (e.st.ib || 0)) * Math.min(1, S.dt / 0.02);
    if (isLed && !e.st.burnt) {
      if (i > 0.035) warn(S, e, 'hi', 'تيار LED ' + e.p.id + ' = ' + EL.fmt(i, 'A') + ' أكبر من المسموح (≈20 mA) — ضع مقاومًا أكبر');
      if (i > 0.09 || i < -2e-3) { e.st.ov = (e.st.ov || 0) + S.dt; if (e.st.ov > 2e-3) { e.st.burnt = 1; warn(S, e, 'burn', 'احترق الثنائي ' + e.p.id + '! ' + (i < 0 ? 'الجهد العكسي كبير' : 'التيار كان كبيرًا جدًا بلا مقاوم كافٍ')); } }
    }
  };
}
const dprm = e => {
  if (e.p.model === 'zener') return { Is: 3e-9, N: 1.8, BV: Math.max(1, e.p.Vz - 0.15), NBV: 1, Ibv: 1e-5, Eg: 1.11, Rs: 1 };
  return DIO[e.p.model] || DIO['1N4148'];
};
def('dio', { two: true, nint: 1, nl: true, name: 'ثنائي', cat: 'أشباه موصلات',
  props: [['model', 'الطراز (1N4148/1N4007/1N4001/1N5819/1N34A/zener)', '', '1N4148'], ['Vz', 'جهد زينر', 'V', 5.1]],
  stamp: dioStamp(dprm), post: dioPost(dprm) });
const LEDC = { red: [630, 0, '#ff2a2a'], orange: [605, 0, '#ff8a1c'], yellow: [590, 0.02, '#ffd21f'], green: [525, 0.25, '#2bd94a'], blue: [470, 0.25, '#2f7bff'], white: [460, 0.35, '#f4f8ff'], ir: [940, 0, '#7a2f2f'] };
EL.LEDC = LEDC;
const lprm = e => {
  if (e.st.prm && e.st.prmc === e.p.color) return e.st.prm;
  const c = LEDC[e.p.color] || LEDC.red, V0 = 1240 / c[0] - 0.2 + c[1], N = 1.3, Is = 1e-6 / Math.exp(V0 / (N * vtAt(25)));
  e.st.prmc = e.p.color;
  return e.st.prm = { Is, N, BV: 5, NBV: 1, Ibv: 1e-10, Eg: V0, Rs: 4 };
};
def('led', { two: true, nint: 1, nl: true, name: 'ثنائي باعث للضوء LED', cat: 'أشباه موصلات',
  props: [['color', 'اللون (red/orange/yellow/green/blue/white/ir)', '', 'red']],
  stamp: dioStamp(lprm), post: dioPost(lprm, true) });

/* ===== ترانزستورات ===== */
const BJT = { BC547: [300, 1.5e-14], BC557: [250, 1.5e-14], '2N2222': [150, 1e-14], '2N3904': [200, 1e-14], '2N2907': [150, 1e-14], BC337: [250, 3e-14], TIP31: [60, 1e-13] };
function bjt(p) {
  return {
    pins: p > 0 ? [[0, 0], [2, -2], [2, 2]] : [[0, 0], [2, 2], [2, -2]], nl: true, cat: 'أشباه موصلات',
    name: p > 0 ? 'ترانزستور NPN' : 'ترانزستور PNP',
    props: [['model', 'الطراز', '', p > 0 ? 'BC547' : 'BC557'], ['hfe', 'الكسب hFE (0 = حسب الطراز)', '', 0]],
    prm(e) { const m = BJT[e.p.model] || [200, 1e-14]; return [e.p.hfe > 0 ? +e.p.hfe : m[0], m[1]]; },
    stamp(e, S) {
      const [B, C, E] = e.n, [bf, Is0] = this.prm(e), br = 3, T = EL.env.T, vt = vtAt(T), Is = isT(Is0, 1, 1.11);
      const vcrit = vt * Math.log(vt / (Math.SQRT2 * Is));
      let vbe = p * (S.vi(B) - S.vi(E)), vbc = p * (S.vi(B) - S.vi(C));
      vbe = EL.pnjlim(vbe, e.st.vbe || 0, vt, vcrit); vbc = EL.pnjlim(vbc, e.st.vbc || 0, vt, vcrit);
      e.st.vbe = vbe; e.st.vbc = vbc;
      const ef = Math.exp(Math.min(vbe / vt, 80)), er = Math.exp(Math.min(vbc / vt, 80));
      const If = Is * (ef - 1), Ir = Is * (er - 1), gf = Is / vt * ef + 1e-12, gr = Is / vt * er + 1e-12;
      S.vccs(C, E, B, E, gf); S.vccs(C, E, B, C, -gr); S.I(C, E, p * (If - Ir - gf * vbe + gr * vbc));
      S.G(B, E, gf / bf); S.I(B, E, p * (If / bf - gf / bf * vbe));
      S.G(B, C, gr / br); S.I(B, C, p * (Ir / br - gr / br * vbc));
    },
    post(e, S) {
      const [B, C, E] = e.n, [bf, Is0] = this.prm(e), br = 3, vt = vtAt(EL.env.T), Is = isT(Is0, 1, 1.11);
      const vbe = p * (S.v(B) - S.v(E)), vbc = p * (S.v(B) - S.v(C)), lb = e.st.vbe || 0, lc = e.st.vbc || 0;
      const efl = Math.exp(Math.min(lb / vt, 80)), erl = Math.exp(Math.min(lc / vt, 80));
      const If = Is * (efl - 1) + Is / vt * efl * (vbe - lb), Ir = Is * (erl - 1) + Is / vt * erl * (vbc - lc);
      const ict = If - Ir, ibe = If / bf, ibc = Ir / br;
      e.I = [p * (ibe + ibc), p * (ict - ibc), -p * (ict + ibe)];
      e.P = (S.v(C) - S.v(E)) * e.I[1] + (S.v(B) - S.v(E)) * e.I[0];
      e.st.pa = (e.st.pa || 0) + Math.min(1, S.dt / 0.05) * (e.P - (e.st.pa || 0));
      if (e.st.pa > 0.6) warn(S, e, 'hot', 'الترانزستور ' + e.p.id + ' يبدّد ' + EL.fmt(e.P, 'W') + ' — حار جدًا (غلاف TO-92 يتحمّل نحو 0.6 W)');
    },
  };
}
def('npn', bjt(1)); def('pnp', bjt(-1));
const FET = { IRLZ44N: [1.6, 30], IRFZ44N: [3.2, 20], '2N7000': [2.1, 0.25], AO3400: [1.0, 20], IRF9540: [3.0, 8], BS250: [2.5, 0.2] };
function mos(p) {
  return {
    pins: p > 0 ? [[0, 0], [2, -2], [2, 2]] : [[0, 0], [2, 2], [2, -2]], nl: true, cat: 'أشباه موصلات',
    name: p > 0 ? 'موسفت قناة N' : 'موسفت قناة P',
    props: [['model', 'الطراز', '', p > 0 ? 'IRLZ44N' : 'IRF9540']],
    prm(e) { return FET[e.p.model] || [2, 1]; },
    calc(vgs, vds, Vt, K) {
      const w = 0.04, x = (vgs - Vt) / w, ov = x > 30 ? vgs - Vt : w * Math.log1p(Math.exp(x)), sg = 1 / (1 + Math.exp(-x)), lam = 0.01;
      let id, gm, gds;
      if (vds < ov) { id = K * (ov * vds - vds * vds / 2) * (1 + lam * vds); gm = K * vds * (1 + lam * vds) * sg; gds = K * (ov - vds) * (1 + lam * vds) + K * (ov * vds - vds * vds / 2) * lam; }
      else { id = K / 2 * ov * ov * (1 + lam * vds); gm = K * ov * (1 + lam * vds) * sg; gds = K / 2 * ov * ov * lam; }
      return [id, gm, gds + 1e-9];
    },
    stamp(e, S) {
      const [Gt, D, Sr] = e.n, [Vt, K] = this.prm(e);
      let d = D, s = Sr;
      if (p * (S.vi(D) - S.vi(Sr)) < 0) { d = Sr; s = D; }
      let vgs = p * (S.vi(Gt) - S.vi(s)), vds = p * (S.vi(d) - S.vi(s));
      const o = e.st.vgs === undefined ? vgs : e.st.vgs;
      if (vgs - o > 0.5) vgs = o + 0.5; else if (vgs - o < -0.5) vgs = o - 0.5;
      e.st.vgs = vgs;
      const [id, gm, gds] = this.calc(vgs, vds, Vt, K);
      S.vccs(d, s, Gt, s, gm); S.G(d, s, gds); S.I(d, s, p * (id - gm * vgs - gds * vds));
      if (p > 0) junction(S, e, Sr, D, 'bd', 1e-12, 1, 0); else junction(S, e, D, Sr, 'bd', 1e-12, 1, 0);
    },
    post(e, S) {
      const [Gt, D, Sr] = e.n, [Vt, K] = this.prm(e);
      let sgn = 1, d = D, s = Sr;
      if (p * (S.v(D) - S.v(Sr)) < 0) { d = Sr; s = D; sgn = -1; }
      const [id] = this.calc(p * (S.v(Gt) - S.v(s)), p * (S.v(d) - S.v(s)), Vt, K);
      const vbd = p > 0 ? S.v(Sr) - S.v(D) : S.v(D) - S.v(Sr), ib = 1e-12 * (Math.exp(Math.min(vbd / vtAt(EL.env.T), 80)) - 1);
      const idn = p * sgn * id - p * ib;
      e.I = [0, idn, -idn];
      e.P = Math.abs((S.v(D) - S.v(Sr)) * idn);
      if (e.P > 2) warn(S, e, 'hot', 'الموسفت ' + e.p.id + ' يبدّد ' + EL.fmt(e.P, 'W') + ' — يحتاج مبدّدًا حراريًا أو جهد بوابة أعلى');
    },
  };
}
def('nmos', mos(1)); def('pmos', mos(-1));

/* ===== مضخّم عملياتي ===== */
const OPM = { TL072: [1.5, 1.5, 13e6], LM358: [1.5, 0.02, 0.3e6], ideal: [0, 0, 1e12] };
def('opamp', { pins: [[0, -2], [0, 2], [6, 0]], name: 'مضخّم عملياتي', cat: 'دوائر متكاملة',
  props: [['model', 'الطراز (TL072/LM358/ideal)', '', 'TL072'], ['vp', 'تغذية V+', 'V', 9], ['vn', 'تغذية V−', 'V', 0], ['A', 'الكسب المفتوح', '', 2e5]],
  init(e) { e.st.reg = 'lin'; e.st.vo = (e.p.vp + e.p.vn) / 2; e.st.ch = 0; },
  lim(e, S) { const m = OPM[e.p.model] || OPM.TL072, sr = m[2] * S.dt; return [Math.max(e.p.vn + m[1], e.st.vo - sr), Math.min(e.p.vp - m[0], e.st.vo + sr)]; },
  stamp(e, S) {
    const [im, ip, o] = e.n, Ro = 50, [lo, hi] = this.lim(e, S);
    if (S.it === 0) e.st.ch = 0;
    S.G(o, 0, 1 / Ro);
    if (e.st.reg === 'lin') S.vccs(o, 0, ip, im, -e.p.A / Ro);
    else S.I(o, 0, -(e.st.reg === 'hi' ? hi : lo) / Ro);
  },
  check(e, S) {
    const [im, ip] = e.n, [lo, hi] = this.lim(e, S), t = e.p.A * (S.vi(ip) - S.vi(im));
    const r = t > hi ? 'hi' : t < lo ? 'lo' : 'lin';
    if (r !== e.st.reg && e.st.ch < 12) { e.st.reg = r; e.st.ch++; return true; }
    return false;
  },
  post(e, S) {
    const [im, ip, o] = e.n, [lo, hi] = this.lim(e, S), t = e.p.A * (S.v(ip) - S.v(im));
    e.st.vo = Math.min(hi, Math.max(lo, t));
    const io = (S.v(o) - e.st.vo) / 50; e.I = [0, 0, io];
  } });

/* ===== مفاتيح ومرحّل ===== */
def('sw', { two: true, click: true, name: 'مفتاح (SPST)', cat: 'مفاتيح', props: [['on', 'مغلق (1) / مفتوح (0)', '', 0]],
  stamp(e, S) { S.G(e.n[0], e.n[1], 1 / (+e.p.on ? R_ON : R_OFF)); }, post(e, S) { dz(e, S, vab(e, S) / (+e.p.on ? R_ON : R_OFF)); } });
def('push', { two: true, push: true, name: 'زر ضغط', cat: 'مفاتيح', props: [['nc', 'مغلق عادةً (1) / مفتوح عادةً (0)', '', 0], ['on', 'مضغوط', '', 0], ['bounce', 'ارتداد التلامس (0/1)', '', 0]],
  R(e) { let c = (+e.p.on ? 1 : 0) ^ (+e.p.nc ? 1 : 0); if (e.st.bz) c = e.st.bv; return c ? R_ON : R_OFF; },
  stamp(e, S) { S.G(e.n[0], e.n[1], 1 / this.R(e)); },
  post(e, S) {
    dz(e, S, vab(e, S) / this.R(e));
    const on = +e.p.on ? 1 : 0;
    if (e.st.last === undefined) e.st.last = on;
    if (on !== e.st.last) { e.st.last = on; if (+e.p.bounce) { e.st.bz = 1; e.st.bt = S.t; e.st.bv = (1 - on) ^ (+e.p.nc ? 1 : 0); e.st.nb = 3 + Math.floor(Math.random() * 6); e.st.nx = S.t; } }
    if (e.st.bz) {
      if (S.t >= e.st.nx) { if (e.st.nb-- > 0) { e.st.bv = e.st.bv ? 0 : 1; e.st.nx = S.t + 1e-4 + Math.random() * 6e-4; } else e.st.bz = 0; }
    }
  } });
def('spdt', { pins: [[0, 0], [4, -2], [4, 2]], click: true, name: 'مفتاح قلّاب (SPDT)', cat: 'مفاتيح', props: [['on', 'الوضع (0 أعلى / 1 أسفل)', '', 0]],
  stamp(e, S) { const k = +e.p.on ? 2 : 1; S.G(e.n[0], e.n[k], 1 / R_ON); S.G(e.n[0], e.n[3 - k], 1 / R_OFF); },
  post(e, S) { const k = +e.p.on ? 2 : 1, i = (S.v(e.n[0]) - S.v(e.n[k])) / R_ON; e.I = [i, 0, 0]; e.I[k] = -i; } });
def('dpdt', { pins: [[0, 0], [4, -2], [4, 2], [0, 6], [4, 4], [4, 8]], click: true, name: 'مفتاح مزدوج (DPDT)', cat: 'مفاتيح', props: [['on', 'الوضع (0/1)', '', 0]],
  stamp(e, S) { const k = +e.p.on ? 2 : 1; for (const o of [0, 3]) { S.G(e.n[o], e.n[o + k], 1 / R_ON); S.G(e.n[o], e.n[o + 3 - k], 1 / R_OFF); } },
  post(e, S) { const k = +e.p.on ? 2 : 1; e.I = [0, 0, 0, 0, 0, 0]; for (const o of [0, 3]) { const i = (S.v(e.n[o]) - S.v(e.n[o + k])) / R_ON; e.I[o] = i; e.I[o + k] = -i; } } });
def('relay', { pins: [[0, 0], [0, 6], [4, 3], [8, 1], [8, 5]], nint: 1, name: 'مرحّل (ريليه)', cat: 'مفاتيح',
  props: [['Vn', 'جهد الملف الاسمي', 'V', 12], ['R', 'مقاومة الملف', 'Ω', 400], ['L', 'محاثة الملف', 'H', 0.2], ['pull', 'نسبة جهد الجذب', '', 0.7], ['drop', 'نسبة جهد الإفلات', '', 0.25]],
  init(e) { e.st.i = 0; e.st.on = 0; e.st.tm = 0; },
  stamp(e, S) {
    const [c1, c2, com, nc, no, m] = e.n;
    S.G(c1, m, 1 / e.p.R); const g = S.dt / e.p.L; S.G(m, c2, g); S.I(m, c2, e.st.i);
    S.G(com, no, 1 / (e.st.on ? R_ON : R_OFF)); S.G(com, nc, 1 / (e.st.on ? R_OFF : R_ON));
  },
  post(e, S) {
    const [c1, c2, com, nc, no, m] = e.n;
    e.st.i += S.dt / e.p.L * (S.v(m) - S.v(c2));
    const ia = Math.abs(e.st.i), Ip = e.p.Vn * e.p.pull / e.p.R, Id = e.p.Vn * e.p.drop / e.p.R;
    const want = e.st.on ? ia > Id : ia >= Ip;
    if (want !== !!e.st.on) { e.st.tm += S.dt; if (e.st.tm > 0.004) { e.st.on = want ? 1 : 0; e.st.tm = 0; e.st.clicks = (e.st.clicks || 0) + 1; } } else e.st.tm = 0;
    const ino = (S.v(com) - S.v(no)) / (e.st.on ? R_ON : R_OFF), inc = (S.v(com) - S.v(nc)) / (e.st.on ? R_OFF : R_ON);
    e.I = [e.st.i, -e.st.i, ino + inc, -inc, -ino];
  } });

/* ===== أحمال ===== */
def('lamp', { two: true, name: 'مصباح', cat: 'أحمال', props: [['Vr', 'الجهد الاسمي', 'V', 6], ['Pr', 'القدرة الاسمية', 'W', 0.6]],
  init(e) { e.st.th = 0; },
  R(e) { const Rh = e.p.Vr * e.p.Vr / e.p.Pr; return e.st.burnt ? 1e10 : Rh / 9 + Rh * 8 / 9 * Math.min(1.6, Math.sqrt(Math.max(e.st.th, 0))); },
  stamp(e, S) { S.G(e.n[0], e.n[1], 1 / this.R(e)); },
  post(e, S) {
    const v = vab(e, S), R = this.R(e), i = v / R; dz(e, S, i); e.P = v * i;
    e.st.th += S.dt / 0.06 * (e.P / e.p.Pr - e.st.th); if (e.st.th < 0) e.st.th = 0;
    if (e.st.th > 1.9 && !e.st.burnt) { e.st.burnt = 1; warn(S, e, 'burn', 'احترق فتيل المصباح ' + e.p.id + ' — الجهد أكبر بكثير من جهده الاسمي'); }
  } });
def('fuse', { two: true, name: 'منصهر (فيوز)', cat: 'أحمال', props: [['Ir', 'تيار الانصهار', 'A', 0.5]],
  stamp(e, S) { S.G(e.n[0], e.n[1], 1 / (e.st.blown ? 1e10 : 0.05)); },
  post(e, S) { const i = vab(e, S) / (e.st.blown ? 1e10 : 0.05); dz(e, S, i); if (!e.st.blown) { e.st.h = Math.max(0, (e.st.h || 0) + (i * i - e.p.Ir * e.p.Ir) * S.dt); if (e.st.h > e.p.Ir * e.p.Ir * 0.02) { e.st.blown = 1; warn(S, e, 'blown', 'انصهر المنصهر ' + e.p.id + ' — مرّ تيار أكبر من ' + EL.fmt(e.p.Ir, 'A')); } } } });
def('motor', { two: true, name: 'محرّك تيار مستمر', cat: 'أحمال',
  props: [['R', 'مقاومة الملفات', 'Ω', 8], ['k', 'ثابت المحرك', 'V·s', 0.006], ['J', 'عزم القصور', 'kg·m²', 2e-7], ['fr', 'الاحتكاك اللزج', '', 1e-7], ['Tl', 'عزم الحمل', 'N·m', 0], ['shaft', 'مجموعة المحور (اختياري)', '', '']],
  init(e) { e.st.w = 0; e.st.th = 0; },
  stamp(e, S) { S.G(e.n[0], e.n[1], 1 / e.p.R); S.I(e.n[0], e.n[1], -e.p.k * e.st.w / e.p.R); },
  post(e, S) { const v = vab(e, S), i = (v - e.p.k * e.st.w) / e.p.R; dz(e, S, i); e.tq = e.p.k * i; e.P = v * i; },
  post2(e, S) {
    if (e.p.shaft) { // محور مشترك
      if (e.st.done === S.t) return;
      const grp = S.els.filter(x => x.s === e.s && x.p.shaft === e.p.shaft);
      let tq = 0, J = 0, b = 0, Tl = 0; for (const x of grp) { tq += x.tq; J += +x.p.J; b += +x.p.fr; Tl += +x.p.Tl; }
      const w = this.integ(e.st.w, tq, J, b, Tl, S.dt);
      for (const x of grp) { x.st.w = w; x.st.th += w * S.dt; x.st.done = S.t; }
      return;
    }
    e.st.w = this.integ(e.st.w, e.tq, +e.p.J, +e.p.fr, +e.p.Tl, S.dt); e.st.th += e.st.w * S.dt;
  },
  integ(w, tq, J, b, Tl, dt) {
    const fric = 2e-5 + Tl;
    if (Math.abs(w) < 1e-3 && Math.abs(tq) <= fric) return 0;
    const net = tq - b * w - Math.sign(w || tq) * fric;
    const w2 = w + dt / J * net;
    return (w !== 0 && Math.sign(w2) !== Math.sign(w) && Math.abs(tq) <= fric) ? 0 : w2;
  } });
def('spk', { two: true, name: 'مكبّر صوت (سمّاعة)', cat: 'صوت', props: [['R', 'المعاوقة', 'Ω', 8]],
  stamp: resStamp(e => e.p.R), post: resPost(e => e.p.R) });
def('buzz', { two: true, name: 'طنّان', cat: 'صوت', props: [['R', 'المقاومة', 'Ω', 300]],
  stamp: resStamp(e => e.p.R), post: resPost(e => e.p.R) });
def('neon', { two: true, name: 'مصباح نيون', cat: 'أحمال', props: [['Vs', 'جهد الإشعال', 'V', 80], ['Vm', 'جهد البقاء', 'V', 60]],
  init(e) { e.st.on = 0; },
  stamp(e, S) {
    if (!e.st.on) { S.G(e.n[0], e.n[1], 1e-10); return; }
    const sg = e.st.sg || 1; S.G(e.n[0], e.n[1], 1 / 5000); S.I(e.n[0], e.n[1], -sg * e.p.Vm / 5000);
  },
  check(e, S) {
    const v = S.vi(e.n[0]) - S.vi(e.n[1]);
    if (!e.st.on && Math.abs(v) > e.p.Vs) { e.st.on = 1; e.st.sg = Math.sign(v); return true; }
    if (e.st.on && (v * e.st.sg < e.p.Vm + 0.5)) { e.st.on = 0; return true; }
    return false;
  },
  post(e, S) { const v = vab(e, S); const i = e.st.on ? (v - e.st.sg * e.p.Vm) / 5000 : v * 1e-10; dz(e, S, i); e.glow = e.st.on ? Math.min(1, Math.abs(i) / 1e-3) : 0; } });
def('amm', { two: true, name: 'أميتر', cat: 'قياس', props: [], stamp: resStamp(() => 1e-3), post: resPost(() => 1e-3) });
def('vm', { two: true, name: 'فولتميتر', cat: 'قياس', props: [], stamp: resStamp(() => 1e7), post: resPost(() => 1e7) });

/* ===== منطق رقمي (74HC) ===== */
const VDD = 5;
function lin(S, e, k) { // قراءة مدخل منطقي، مع ضجيج للمدخل العائم
  const n = e.n[k];
  if (n > 0 && (S.pinCount[n] <= 1 || (S.A && S.A[(n - 1) * S.m + n - 1] < 5e-8))) {
    // مدخل عائم: يلتقط ضجيجًا عشوائيًا
    const ph = (S.t * 37 + k * 7.3 + e.p.id.length) ;
    return 2.5 + 2.4 * Math.sin(ph * 3.1) * Math.sin(ph * 1.7 + Math.sin(ph * 5.3));
  }
  return S.v(n) - 0;
}
const floating = (S, e, k) => S.pinCount[e.n[k]] <= 1;
const thr = e => e.p.fam === 'HCT' ? 1.4 : 2.5;
const soft = (v, t) => 1 / (1 + Math.exp(-(v - t) / 0.06));
EL.lin = lin;
function outStamp(S, n, y) { S.NV(0, n, VDD * y, 50); }
function gate(nin, f, name, extra) {
  const pins = nin === 1 ? [[0, 0]] : nin === 2 ? [[0, -1], [0, 1]] : [[0, -2], [0, 0], [0, 2]];
  pins.push([5, 0]);
  return Object.assign({ pins, name, cat: 'منطق', logic: true, props: [['fam', 'العائلة (HC/HCT)', '', 'HC']],
    init(e) { e.st.y = f(new Array(nin).fill(0), e); let hsh = 7; for (const c of String(e.p.id)) hsh = (hsh * 131 + c.charCodeAt(0) * 17) % 100003; const fr = (hsh * 0.6180339887) % 1; e.st.del = 1 + Math.floor(fr * 3); e.st.d = 0; },
    stamp(e, S) { outStamp(S, e.n[nin], e.st.y); },
    post(e, S) {
      const t = thr(e), u = []; for (let k = 0; k < nin; k++) u.push(soft(lin(S, e, k), t));
      const T = f(u, e);
      if (Math.abs(T - e.st.y) < 0.5) { e.st.y = T; e.st.d = 0; }
      else if (++e.st.d >= (e.st.del || 1)) { e.st.y = T; e.st.d = 0; }
      e.st.in = u.map(x => x > 0.5 ? 1 : 0);
      const io = (S.v(e.n[nin]) - VDD * e.st.y) / 50; e.I = new Array(nin).fill(0).concat([io]);
    } }, extra || {});
}
const AND = u => u.reduce((a, b) => a * b, 1), OR = u => 1 - u.reduce((a, b) => a * (1 - b), 1);
def('not', gate(1, u => 1 - u[0], 'بوابة NOT (عاكس)'));
def('buf', gate(1, u => u[0], 'عازل BUF'));
def('and', gate(2, AND, 'بوابة AND')); def('or', gate(2, OR, 'بوابة OR'));
def('nand', gate(2, u => 1 - AND(u), 'بوابة NAND')); def('nor', gate(2, u => 1 - OR(u), 'بوابة NOR'));
def('xor', gate(2, u => u[0] + u[1] - 2 * u[0] * u[1], 'بوابة XOR')); def('xnor', gate(2, u => 1 - (u[0] + u[1] - 2 * u[0] * u[1]), 'بوابة XNOR'));
def('and3', gate(3, AND, 'بوابة AND ثلاثية')); def('or3', gate(3, OR, 'بوابة OR ثلاثية'));
def('nand3', gate(3, u => 1 - AND(u), 'بوابة NAND ثلاثية')); def('nor3', gate(3, u => 1 - OR(u), 'بوابة NOR ثلاثية'));
def('schmitt', gate(1, (u, e) => 1 - (e.st.q || 0), 'عاكس شميت (74HC14)', {
  post(e, S) {
    const v = lin(S, e, 0);
    if (v > 2.9) e.st.q = 1; else if (v < 1.7) e.st.q = 0;
    e.st.y = 1 - (e.st.q || 0); e.st.in = [e.st.q || 0];
    e.I = [0, (S.v(e.n[1]) - VDD * e.st.y) / 50];
  } }));
def('lsw', { pins: [[0, 0]], click: true, name: 'مدخل منطقي (مفتاح 0/1)', cat: 'منطق', props: [['on', 'القيمة', '', 0]],
  stamp(e, S) { outStamp(S, e.n[0], +e.p.on ? 1 : 0); }, post(e, S) { e.I = [(S.v(e.n[0]) - VDD * (+e.p.on ? 1 : 0)) / 50]; } });
def('clk', { pins: [[0, 0]], name: 'مولّد نبضات الساعة', cat: 'منطق', props: [['f', 'التردد', 'Hz', 1]],
  init(e) { e.st.y = 0; },
  stamp(e, S) { outStamp(S, e.n[0], ((S.t * e.p.f) % 1) < 0.5 ? 1 : 0); }, post(e, S) { e.st.y = ((S.t * e.p.f) % 1) < 0.5 ? 1 : 0; e.I = [0]; } });
def('probe', { pins: [[0, 0]], name: 'مجسّ منطقي', cat: 'منطق', props: [],
  post(e, S) { const v = lin(S, e, 0); e.lv = v > 3.5 ? 1 : v < 1.5 ? 0 : 0.5; e.vv = v; e.I = [0]; } });
function seqBox(pins, name, props, clockFn, outs) {
  return { pins, name, cat: 'منطق', logic: true, props,
    init(e) { e.st.q = 0; e.st.c = 0; e.st.o = outs(e); },
    stamp(e, S) { const o = e.st.o; for (const [k, y] of o) outStamp(S, e.n[k], y); },
    post(e, S) { clockFn(e, S); e.st.o = outs(e); e.I = e.n.map(() => 0); } };
}
const hi = (S, e, k, dflt) => floating(S, e, k) ? dflt : lin(S, e, k) > thr(e);
const edge = (e, k, v, fall) => { const pv = e.st['c' + k]; e.st['c' + k] = v; return fall ? (pv && !v) : (!pv && v); };
def('dff', seqBox([[0, 0], [0, 2], [6, 0], [6, 2], [3, -2], [3, 4]], 'قلّاب D (74HC74)', [['fam', 'العائلة', '', 'HC']],
  (e, S) => {
    const ck = hi(S, e, 1, false), pre = !hi(S, e, 4, true), clr = !hi(S, e, 5, true);
    if (edge(e, 1, ck)) e.st.q = hi(S, e, 0, false) ? 1 : 0;
    if (pre) e.st.q = 1; if (clr) e.st.q = 0;
    e.st.both = pre && clr;
  }, e => [[2, e.st.q], [3, e.st.both ? 1 : 1 - e.st.q]]));
def('jkff', seqBox([[0, 0], [0, 2], [0, 4], [6, 0], [6, 4]], 'قلّاب JK', [['fam', 'العائلة', '', 'HC']],
  (e, S) => {
    if (edge(e, 1, hi(S, e, 1, false), true)) { const j = hi(S, e, 0, false), k = hi(S, e, 2, false); e.st.q = j && k ? 1 - e.st.q : j ? 1 : k ? 0 : e.st.q; }
  }, e => [[3, e.st.q], [4, 1 - e.st.q]]));
def('cnt', seqBox([[0, 0], [0, 2], [6, 0], [6, 2], [6, 4], [6, 6]], 'عدّاد ثنائي 4 بت', [['mod', 'العدّ حتى (16 أو 10)', '', 16], ['edge', 'الحافة (rise/fall)', '', 'fall'], ['fam', 'العائلة', '', 'HC']],
  (e, S) => {
    if (edge(e, 0, hi(S, e, 0, false), e.p.edge === 'fall')) e.st.q = (e.st.q + 1) % (+e.p.mod || 16);
    if (hi(S, e, 1, false)) e.st.q = 0;
  }, e => [0, 1, 2, 3].map(b => [2 + b, (e.st.q >> b) & 1])));
def('c4017', seqBox([[0, 0], [0, 2], [0, 4], [0, 8], ...Array.from({ length: 10 }, (_, k) => [6, 2 * k])], 'عدّاد عشري 4017', [['fam', 'العائلة', '', 'HC']],
  (e, S) => {
    if (!hi(S, e, 2, false) && edge(e, 0, hi(S, e, 0, false))) e.st.q = (e.st.q + 1) % 10;
    if (hi(S, e, 1, false)) e.st.q = 0;
  }, e => [[3, e.st.q < 5 ? 1 : 0], ...Array.from({ length: 10 }, (_, k) => [4 + k, e.st.q === k ? 1 : 0])]));
const SEG = [0x3f, 0x06, 0x5b, 0x4f, 0x66, 0x6d, 0x7d, 0x07, 0x7f, 0x6f];
EL.SEG = SEG;
def('dec7', seqBox([[0, 0], [0, 2], [0, 4], [0, 6], ...Array.from({ length: 7 }, (_, k) => [6, 2 * k])], 'فك ترميز BCD إلى 7 قطع (4511)', [['fam', 'العائلة', '', 'HC']],
  (e, S) => { let v = 0; for (let b = 0; b < 4; b++) if (hi(S, e, b, false)) v |= 1 << b; e.st.q = v; },
  e => Array.from({ length: 7 }, (_, k) => [4 + k, e.st.q < 10 ? (SEG[e.st.q] >> k) & 1 : 0])));
def('seg7', { pins: [...Array.from({ length: 7 }, (_, k) => [0, 2 * k]), [4, 14]], nl: true, name: 'شاشة 7 قطع (مهبط مشترك)', cat: 'منطق', props: [['color', 'اللون', '', 'red']],
  stamp(e, S) { const c = e.n[7], d = lprm({ p: { color: e.p.color }, st: e.st }); for (let k = 0; k < 7; k++) junction(S, e, e.n[k], c, 's' + k, d.Is, d.N, 5, 1, 1e-10); },
  post(e, S) {
    const c = e.n[7], d = lprm({ p: { color: e.p.color }, st: e.st }), vt = vtAt(EL.env.T) * d.N;
    e.seg = []; e.I = [];
    let ic = 0; for (let k = 0; k < 7; k++) { const vl = e.st['s' + k] || 0, ex = Math.exp(Math.min(vl / vt, 80)), i = d.Is * (ex - 1) + d.Is / vt * ex * ((S.v(e.n[k]) - S.v(c)) - vl); e.seg.push(i); e.I.push(i); ic += i; }
    e.I.push(-ic);
    if (e.seg.some(i => i > 0.04)) warn(S, e, 'hi', 'تيار قطع الشاشة كبير — ضع مقاومًا (330 Ω) لكل قطعة');
  } });
def('uln', { pins: [...[0, 1, 2, 3].map(k => [0, 2 * k]), ...[0, 1, 2, 3].map(k => [6, 2 * k]), [3, 8]], name: 'مشغّل ULN2003 (4 قنوات)', cat: 'دوائر متكاملة', props: [],
  init(e) { e.st.on = [0, 0, 0, 0]; },
  stamp(e, S) { for (let k = 0; k < 4; k++) { S.G(e.n[4 + k], e.n[8], 1 / (e.st.on[k] ? 3 : R_OFF)); S.G(e.n[k], e.n[8], 1 / 3000); } },
  post(e, S) { e.I = new Array(9).fill(0); for (let k = 0; k < 4; k++) { e.st.on[k] = S.v(e.n[k]) - S.v(e.n[8]) > 1.4 ? 1 : 0; const i = (S.v(e.n[4 + k]) - S.v(e.n[8])) / (e.st.on[k] ? 3 : R_OFF); e.I[4 + k] = i; const ib = (S.v(e.n[k]) - S.v(e.n[8])) / 3000; e.I[k] = ib; e.I[8] -= i + ib; } } });

/* ===== المؤقت 555 ===== */
// ترتيب الأطراف = رقم الرجل − 1: GND TRIG OUT RESET CTRL THR DIS VCC
def('u555', { pins: [[3, 10], [-2, 6], [8, 4], [4, -2], [8, 6], [-2, 4], [-2, 2], [2, -2]], name: 'المؤقّت 555', cat: 'دوائر متكاملة',
  props: [['type', 'النوع (NE555/CMOS)', '', 'NE555']],
  init(e) { e.st.q = 0; },
  stamp(e, S) {
    const [gnd, trg, out, rst, ctl, thr, dis, vcc] = e.n, cm = e.p.type === 'CMOS';
    S.G(vcc, ctl, 1 / 5000); S.G(ctl, gnd, 1 / 10000);
    S.G(vcc, gnd, 1 / (cm ? 1e5 : 2500));
    if (S.pinCount[rst] <= 1) S.G(rst, vcc, 1e-6);
    const Ro = cm ? 30 : 10;
    if (e.st.q) { S.G(out, vcc, 1 / Ro); S.I(out, vcc, (cm ? 0.05 : 1.7) / Ro); }
    else { S.G(out, gnd, 1 / Ro); S.G(dis, gnd, 1 / 10); }
  },
  post(e, S) {
    const [gnd, trg, out, rst, ctl, thr, dis, vcc] = e.n, v = n => S.v(n) - S.v(gnd);
    const vc = v(ctl), q0 = e.st.q;
    if (S.pinCount[rst] > 1 && v(rst) < 0.7) e.st.q = 0;
    else if (v(trg) < vc / 2) e.st.q = 1;
    else if (v(thr) > vc) e.st.q = 0;
    if (q0 !== e.st.q) e.st.tog = (e.st.tog || 0) + 1;
    e.I = new Array(8).fill(0);
    if (v(vcc) < 4.4 && e.p.type !== 'CMOS' && v(vcc) > 0.5) warn(S, e, 'lowv', 'جهد تغذية NE555 أقل من 4.5 V — قد لا يعمل');
  } });

/* ===== محرك خطوي ومؤازر ===== */
def('stepper', { pins: [[0, 0], [0, 2], [0, 4], [0, 6], [6, 3]], name: 'محرّك خطوي (أحادي القطبية)', cat: 'أحمال',
  props: [['R', 'مقاومة الملف', 'Ω', 50], ['spr', 'خطوات لكل دورة', '', 200]],
  init(e) { e.st.pos = 0; e.st.ang = 0; },
  stamp(e, S) { for (let k = 0; k < 4; k++) S.G(e.n[k], e.n[4], 1 / e.p.R); },
  post(e, S) {
    let x = 0, y = 0; e.I = [0, 0, 0, 0, 0]; e.on = [];
    for (let k = 0; k < 4; k++) { const i = (S.v(e.n[4]) - S.v(e.n[k])) / e.p.R; e.I[k] = -i; e.I[4] += i; const on = i > 0.02; e.on.push(on); if (on) { x += Math.cos(k * Math.PI / 2); y += Math.sin(k * Math.PI / 2); } }
    if (x * x + y * y > 0.01) {
      const tgt = Math.atan2(y, x) / (Math.PI / 2); // بوحدات الخطوة الكاملة
      let d = tgt - (e.st.pos % 4); d = ((d % 4) + 6) % 4 - 2;
      e.st.pos += Math.sign(d) * Math.min(Math.abs(d), S.dt * 400);
    }
    e.st.ang = e.st.pos * 360 / e.p.spr;
  } });
def('servo', { pins: [[0, 0], [0, 2]], name: 'محرّك مؤازر (سيرفو)', cat: 'أحمال', props: [],
  init(e) { e.st.ang = 90; e.st.tgt = 90; },
  stamp(e, S) { S.G(e.n[0], e.n[1], 1e-5); },
  post(e, S) {
    const hiv = S.v(e.n[0]) - S.v(e.n[1]) > 2.5;
    if (hiv && !e.st.h) e.st.t0 = S.t;
    if (!hiv && e.st.h && e.st.t0 !== undefined) { const w = S.t - e.st.t0; e.st.pw = w; if (w > 0.4e-3 && w < 2.6e-3) e.st.tgt = Math.max(0, Math.min(180, (w - 1e-3) / 1e-3 * 180)); }
    e.st.h = hiv;
    const d = e.st.tgt - e.st.ang; e.st.ang += Math.sign(d) * Math.min(Math.abs(d), S.dt * 600);
    e.I = [0, 0];
  } });


/* ===== منظّم جهد خطّي (78xx) ===== */
def('reg', { pins: [[0, 0], [3, 3], [6, 0]], name: 'منظّم جهد خطّي (7805)', cat: 'دوائر متكاملة',
  props: [['Vo', 'جهد الخرج', 'V', 5], ['Vdo', 'جهد الانقطاع (Dropout)', 'V', 2], ['Imax', 'أقصى تيار', 'A', 1]],
  init(e) { e.st.reg = 'reg'; e.st.ch = 0; },
  stamp(e, S) {
    const [vin, gnd, out] = e.n;
    if (S.it === 0) e.st.ch = 0;
    S.G(vin, gnd, 0.005 / 7);                 // تيار السكون ~5 mA
    S.G(out, gnd, 1e-6);
    if (e.st.reg === 'reg') { const gm = 20; S.vccs(vin, out, gnd, out, gm); S.I(vin, out, gm * e.p.Vo); }
    else if (e.st.reg === 'drop') S.NV(out, vin, e.p.Vdo, 0.5);
    else if (e.st.reg === 'lim') S.I(vin, out, e.p.Imax);
    else S.G(vin, out, 1e-9);
  },
  check(e, S) {
    const [vin, gnd, out] = e.n, vi = S.vi(vin) - S.vi(gnd), vo = S.vi(out) - S.vi(gnd);
    let r;
    if (e.st.reg === 'reg') { const i = 20 * (e.p.Vo - vo); r = i < 0 ? 'off' : i > e.p.Imax ? 'lim' : vi - vo < e.p.Vdo - 1e-3 ? 'drop' : 'reg'; }
    else if (e.st.reg === 'drop') { const i = (vi - vo - e.p.Vdo) / 0.5; r = i < 0 ? 'off' : vo > e.p.Vo ? 'reg' : i > e.p.Imax ? 'lim' : 'drop'; }
    else if (e.st.reg === 'lim') r = vo > e.p.Vo ? 'reg' : vi - vo < e.p.Vdo ? 'drop' : 'lim';
    else r = vi - vo > e.p.Vdo && vo < e.p.Vo ? (vi - e.p.Vdo > e.p.Vo ? 'reg' : 'drop') : 'off';
    if (r !== e.st.reg && e.st.ch < 12) { e.st.reg = r; e.st.ch++; return true; }
    return false;
  },
  post(e, S) {
    const [vin, gnd, out] = e.n, vi = S.v(vin) - S.v(gnd), vo = S.v(out) - S.v(gnd);
    let io = e.st.reg === 'reg' ? 20 * (e.p.Vo - vo) : e.st.reg === 'drop' ? (vi - vo - e.p.Vdo) / 0.5 : e.st.reg === 'lim' ? e.p.Imax : 0;
    io = Math.max(0, io); const iq = vi * 0.005 / 7;
    e.I = [io + iq, -(iq), -io]; e.P = (vi - vo) * io + vi * iq;
    if (e.P > 1.5) S.warn[e.p.id + ':hot'] = { id: e.p.id, msg: 'المنظّم يبدّد ' + EL.fmt(e.P, 'W') + ' حرارةً — يحتاج مشتّتًا حراريًا' };
  } });

/* ===== المِلتيمتر الرقمي (عنصر داخلي) ===== */
def('dmm', { two: true, nbr: 0, name: 'ملتيمتر', props: [],
  stamp(e, S) {
    const a = e.n[1], b = e.n[0];              // a: الأحمر، b: الأسود
    const m = e.p.mode;
    if (e.p.blown && (m === 'A' || m === 'Aac')) return;
    if (m === 'V' || m === 'Vac') S.G(a, b, 1e-7);
    else if (m === 'A' || m === 'Aac') S.G(a, b, 1 / (e.p.range === '10A' ? 0.01 : 1));
    else S.NV(b, a, 3, 3000);                  // أوم/ثنائي/استمرارية: 3 V خلف 3 kΩ
  },
  post(e, S) {
    const a = e.n[1], b = e.n[0], v = S.v(a) - S.v(b), m = e.p.mode;
    let i = 0;
    if (m === 'A' || m === 'Aac') i = e.p.blown ? 0 : v / (e.p.range === '10A' ? 0.01 : 1);
    else if (m === 'V' || m === 'Vac') i = v * 1e-7;
    else i = (v - 3) / 3000;
    e.v = v; e.i = i; e.I = [-i, i];
    if ((m === 'A' || m === 'Aac') && e.p.range !== '10A' && Math.abs(i) > 0.4 && !e.p.blown) { e.p.blown = true; S.warn['dmm:fuse'] = { id: 'DMM', msg: 'انصهر منصهر الملتيمتر! مرّ تيار كبير في مقبس mA — هل وضعت المجسين على مصدر مباشرة في وضع التيار؟' }; }
    // متوسط مربّع للقيم المترددة
    const tau = e.p.tau || 0.1, k = Math.min(1, S.dt / tau);
    e.ms = (e.ms === undefined ? v * v : e.ms + k * (v * v - e.ms));
    e.mi = (e.mi === undefined ? i * i : e.mi + k * (i * i - e.mi));
    e.mv = (e.mv === undefined ? v : e.mv + k * (v - e.mv));
    e.mia = (e.mia === undefined ? i : e.mia + k * (i - e.mia));
  } });
})();
