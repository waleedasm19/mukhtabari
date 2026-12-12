/* محرك المحاكاة: تحليل العقد المعدّل (MNA) مع نيوتن-رافسون وخطوة زمنية (أويلر الخلفية) */
'use strict';
(function (G) {
const EL = G.EL = G.EL || {};
EL.parts = {};
EL.env = { T: 25 };            // درجة حرارة المختبر °C
const kq = 8.617333e-5;        // k/q
const vtAt = T => kq * (T + 273.15);
EL.def = (t, s) => { s.t = t; EL.parts[t] = s; return s; };

/* ---------- الوحدات ---------- */
const SUF = { p: 1e-12, n: 1e-9, u: 1e-6, 'µ': 1e-6, m: 1e-3, k: 1e3, K: 1e3, M: 1e6, G: 1e9 };
EL.num = function (s) {
  if (typeof s === 'number') return s;
  if (s == null) return NaN;
  s = String(s).trim().replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace('٫', '.');
  let m = s.match(/^(\d+)([pnuµmkKMGR])(\d+)$/);           // 4k7
  if (m) return parseFloat(m[1] + '.' + m[3]) * (m[2] === 'R' ? 1 : SUF[m[2]]);
  m = s.match(/^([-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?)\s*([pnuµmkKMG]?)/);
  if (!m) return NaN;
  return parseFloat(m[1]) * (m[2] ? SUF[m[2]] : 1);
};
EL.fmt = function (v, unit = '', dg = 3) {
  if (v == null || !isFinite(v)) return '—';
  const a = Math.abs(v);
  if (a < 1e-15) return '0 ' + unit;
  const pre = [[1e9, 'G'], [1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n'], [1e-12, 'p']];
  for (const [f, p] of pre) if (a >= f * 0.9995) {
    let x = v / f, s = x.toPrecision(dg);
    if (s.includes('e')) s = String(Math.round(x));
    if (s.includes('.')) s = s.replace(/0+$/, '').replace(/\.$/, '');
    return s + ' ' + p + unit;
  }
  return (v / 1e-12).toPrecision(dg) + ' p' + unit;
};

/* ---------- الجبر الخطي ---------- */
function solve(A, z, m) {
  // حذف غاوس مع محور جزئي — يعدّل A وz
  for (let c = 0; c < m; c++) {
    let p = c, mx = Math.abs(A[c * m + c]);
    for (let r = c + 1; r < m; r++) { const v = Math.abs(A[r * m + c]); if (v > mx) { mx = v; p = r; } }
    if (mx < 1e-30) { A[c * m + c] = 1e-30; p = c; }
    if (p !== c) {
      for (let k = c; k < m; k++) { const t = A[c * m + k]; A[c * m + k] = A[p * m + k]; A[p * m + k] = t; }
      const t = z[c]; z[c] = z[p]; z[p] = t;
    }
    const d = A[c * m + c];
    for (let r = c + 1; r < m; r++) {
      const f = A[r * m + c] / d;
      if (f === 0) continue;
      for (let k = c; k < m; k++) A[r * m + k] -= f * A[c * m + k];
      z[r] -= f * z[c];
    }
  }
  const x = new Float64Array(m);
  for (let r = m - 1; r >= 0; r--) {
    let s = z[r];
    for (let k = r + 1; k < m; k++) s -= A[r * m + k] * x[k];
    x[r] = s / A[r * m + r];
  }
  return x;
}

/* ---------- الهندسة: مواقع الأطراف ---------- */
EL.rot = function (dx, dy, r, f) {
  if (f) dx = -dx;
  for (let i = 0; i < ((r || 0) & 3); i++) { const t = dx; dx = -dy; dy = t; }
  return [dx, dy];
};
EL.pinPts = function (p) {
  const s = EL.parts[p.t];
  if (!s) return [];
  if (s.two) return [p.a, p.b];
  const offs = typeof s.pins === 'function' ? s.pins(p) : s.pins;
  return offs.map(o => { const [dx, dy] = EL.rot(o[0], o[1], p.r, p.f); return [p.x + dx, p.y + dy]; });
};
EL.defaults = function (p) {
  const s = EL.parts[p.t];
  if (s && s.props) for (const pr of s.props) if (p[pr[0]] === undefined) p[pr[0]] = pr[3];
  return p;
};

/* ---------- المحاكي ---------- */
class Sim {
  constructor(circ) { this.load(circ); }
  load(circ) {
    this.c = circ;
    circ.parts.forEach(EL.defaults);
    this.build();
    this.reset();
  }
  build() {
    const parts = this.c.parts, extra = this.extra || [];
    const key = (x, y) => x + ',' + y;
    const id = new Map(), par = [];
    const kid = k => { if (!id.has(k)) { id.set(k, par.length); par.push(par.length); } return id.get(k); };
    const find = i => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; };
    const uni = (a, b) => { a = find(a); b = find(b); if (a !== b) par[a] = b; };
    const all = parts.concat(extra);
    const els = this.els = [];
    for (const p of all) {
      const s = EL.parts[p.t];
      if (!s) continue;
      const pts = EL.pinPts(p);
      const el = { p, s, pts, keys: pts.map(q => key(q[0], q[1])), st: {}, I: null };
      el.ki = el.keys.map(kid);
      els.push(el);
    }
    // أسلاك وتقاطعات T
    const wires = els.filter(e => e.s.wire);
    for (const w of wires) uni(w.ki[0], w.ki[1]);
    const ptsList = [...id.keys()].map(k => k.split(',').map(Number));
    for (const w of wires) {
      const [a, b] = w.pts;
      for (const q of ptsList) {
        if ((q[0] === a[0] && q[1] === a[1]) || (q[0] === b[0] && q[1] === b[1])) continue;
        if (onSeg(q, a, b)) uni(kid(key(q[0], q[1])), w.ki[0]);
      }
    }
    // جذور العقد
    let gRoot = null;
    for (const e of els) if (e.s.ground) { gRoot = find(e.ki[0]); break; }
    let virt = false;
    if (gRoot === null) {
      const src = els.find(e => e.s.gref);
      if (src) gRoot = find(src.ki[0]); else virt = true;   // لا مرجع: أرضي افتراضي منفصل
      this.implicitGround = true;
    } else this.implicitGround = false;
    for (const e of els) if (e.s.ground) uni(e.ki[0], gRoot), gRoot = find(gRoot);
    const nodeOf = new Map(); if (!virt) nodeOf.set(find(gRoot), 0);
    let nn = 1;
    for (const k of id.keys()) { const r = find(id.get(k)); if (!nodeOf.has(r)) nodeOf.set(r, nn++); }
    this.keyNode = new Map();
    for (const k of id.keys()) this.keyNode.set(k, nodeOf.get(find(id.get(k))));
    // عدد الأطراف (غير الأسلاك) في كل عقدة لكشف الأطراف العائمة
    const cnt = new Array(nn).fill(0);
    for (const e of els) {
      e.n = e.ki.map(i => nodeOf.get(find(i)));
      if (!e.s.wire && !e.s.ground) for (const n of e.n) cnt[n]++;
    }
    this.pinCount = cnt;
    // عقد داخلية وفروع
    let br = 0;
    for (const e of els) {
      const ni = typeof e.s.nint === 'function' ? e.s.nint(e.p) : (e.s.nint || 0);
      for (let i = 0; i < ni; i++) e.n.push(nn++);
      e.br = br;
      br += typeof e.s.nbr === 'function' ? e.s.nbr(e.p) : (e.s.nbr || 0);
    }
    this.nn = nn; this.nb = br; this.m = nn - 1 + br;
    this.nl = els.some(e => e.s.nl);
    this.wires = wires;
  }
  reset() {
    this.t = 0; this.x = new Float64Array(this.m); this.err = null; this.warn = {};
    for (const e of this.els) { e.st = {}; e.I = null; if (e.s.init) e.s.init(e, this); }
  }
  v(n) { return n > 0 ? this.x[n - 1] : 0; }
  nodeAt(x, y) { const n = this.keyNode.get(x + ',' + y); return n === undefined ? -1 : n; }
  step(dt, depth = 0) {
    const m = this.m; if (!m) { this.t += dt; return; }
    const x0 = this.x, t0 = this.t;
    this.dt = dt; this.t += dt;
    const S = this;
    const nn1 = this.nn - 1;
    let x = this.x, ok = false;
    const maxIt = this.nl ? 80 : 6;
    for (let it = 0; it < maxIt; it++) {
      const A = this.A = new Float64Array(m * m), z = this.z = new Float64Array(m);
      this.xi = x; this.it = it;
      for (const e of this.els) if (e.s.stamp) e.s.stamp(e, S);
      for (let i = 0; i < nn1; i++) A[i * m + i] += 1e-9;
      const xn = solve(A, z, m);
      let conv = true;
      for (let i = 0; i < m; i++) {
        if (!isFinite(xn[i])) { conv = false; this.err = 'nan'; break; }
        const d = Math.abs(xn[i] - x[i]);
        if (d > 1e-6 + 1e-5 * Math.abs(xn[i])) conv = false;
      }
      if (this.err === 'nan') { this.err = null; xn.fill(0); }
      x = xn; this.xi = x;
      let changed = false;
      for (const e of this.els) if (e.s.check && e.s.check(e, S)) changed = true;
      if ((conv || !this.nl) && !changed && it > 0) { ok = true; break; }
      if (!this.nl && !changed && it === 0) { /* خطي: تكرار ثانٍ للتأكد */ }
    }
    if (!ok && this.nl && depth < 2) { this.x = x0; this.t = t0; for (let k = 0; k < 4; k++) this.step(dt / 4, depth + 1); this.dt = dt; return; }
    this.x = x;
    this.noConv = !ok;
    for (const e of this.els) if (e.s.post) e.s.post(e, S);
    for (const e of this.els) if (e.s.post2) e.s.post2(e, S);
  }
  /* أدوات الختم */
  vi(n) { return n > 0 ? this.xi[n - 1] : 0; }          // قيمة التكرار الحالي
  bri(k) { return this.xi[this.nn - 1 + k]; }
  brv(k) { return this.x[this.nn - 1 + k]; }
  aA(r, c, v) { if (r > 0 && c > 0) this.A[(r - 1) * this.m + c - 1] += v; }
  aZ(r, v) { if (r > 0) this.z[r - 1] += v; }
  G(a, b, g) { this.aA(a, a, g); this.aA(b, b, g); this.aA(a, b, -g); this.aA(b, a, -g); }
  I(a, b, i) { this.aZ(a, -i); this.aZ(b, i); }                 // تيار من a إلى b عبر العنصر
  vccs(oa, ob, ca, cb, g) { this.aA(oa, ca, g); this.aA(oa, cb, -g); this.aA(ob, ca, -g); this.aA(ob, cb, g); }
  // مصدر جهد: a سالب، b موجب، k رقم الفرع، r مقاومة داخلية
  V(a, b, k, V, r = 0) {
    const row = this.nn + k;                       // فهرس بأسلوب العقد (1-based)
    this.aA(a, row, 1); this.aA(b, row, -1);
    this.aA(row, b, 1); this.aA(row, a, -1); this.aA(row, row, r);
    this.aZ(row, V);
  }
  // مصدر نورتون: جهد V خلف مقاومة R بين b(+) و a(-)
  NV(a, b, V, R) { const g = 1 / R; this.G(a, b, g); this.I(a, b, V * g); }
}
function onSeg(q, a, b) {
  const cr = (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]);
  if (Math.abs(cr) > 1e-9) return false;
  return q[0] >= Math.min(a[0], b[0]) && q[0] <= Math.max(a[0], b[0]) && q[1] >= Math.min(a[1], b[1]) && q[1] <= Math.max(a[1], b[1]);
}
EL.onSeg = onSeg;
EL.Sim = Sim;

/* ---------- مساعدات أشباه الموصلات ---------- */
function pnjlim(vn, vo, vt, vcrit) {
  if (vn > vcrit && Math.abs(vn - vo) > 2 * vt) {
    if (vo > 0) { const arg = 1 + (vn - vo) / vt; vn = arg > 0 ? vo + vt * Math.log(arg) : vcrit; }
    else vn = vt * Math.log(vn / vt);
  }
  return vn;
}
function lexp(x) { return x < 80 ? Math.exp(x) : Math.exp(80) * (1 + x - 80); }
function dlexp(x) { return x < 80 ? Math.exp(x) : Math.exp(80); }
EL.pnjlim = pnjlim;

/* وصلة ثنائي عامة: تختم التيار بين a و k وتعيد [Id, gd] */
function junction(S, e, a, k, key, Is, N, BV, NBV, Ibv) {
  const Ib = Ibv || Is;
  const T = EL.env.T, vt = vtAt(T) * N;
  let vd = S.vi(a) - S.vi(k);
  const vo = e.st[key] === undefined ? 0 : e.st[key];
  const vcrit = vt * Math.log(vt / (Math.SQRT2 * Is));
  vd = pnjlim(vd, vo, vt, vcrit);
  if (BV && vd < -BV + 0.0) { // تحديد في الاتجاه العكسي
    const vr = -vd - BV, vor = -vo - BV;
    const vtb = vtAt(T) * (NBV || 1);
    vd = -BV - pnjlim(vr, vor, vtb, vtb * Math.log(vtb / (Math.SQRT2 * Ib)));
  }
  e.st[key] = vd;
  let id = Is * (lexp(vd / vt) - 1), gd = Is / vt * dlexp(vd / vt);
  if (BV) {
    const vtb = vtAt(T) * (NBV || 1), xr = (-vd - BV) / vtb;
    id -= Ib * lexp(xr); gd += Ib / vtb * dlexp(xr);
  }
  gd += 1e-12; id += 1e-12 * vd;
  S.G(a, k, gd); S.I(a, k, id - gd * vd);
  return [id, gd];
}
EL.junction = junction;
function isT(Is0, N, Eg) { // تابعية Is للحرارة
  const T = EL.env.T + 273.15, T0 = 300.15;
  return Is0 * Math.pow(T / T0, 3 / N) * Math.exp(Eg / (N * kq) * (1 / T0 - 1 / T));
}
EL.isT = isT;
EL.vtAt = vtAt;
})(window);
