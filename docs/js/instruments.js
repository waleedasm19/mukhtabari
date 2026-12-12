/* أجهزة القياس: الملتيمتر وراسم الإشارة ومسجّل القراءات وراسم الاستجابة الترددية */
'use strict';
(function () {
const f = EL.fmt, esc = EL.esc;
const $ = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstElementChild; };

/* ===== الملتيمتر ===== */
const MODES = [['V', 'V⎓', 'جهد مستمر'], ['Vac', 'V~', 'جهد متردد'], ['A', 'A⎓', 'تيار مستمر'], ['Aac', 'A~', 'تيار متردد'], ['R', 'Ω', 'مقاومة'], ['D', '→|', 'اختبار ثنائي'], ['C', '•)))', 'استمرارية']];
class DMM {
  constructor(host, stage) {
    this.st = stage;
    this.el = $(`<section class="inst dmm"><header><h3>المِلتيمتر</h3><span class="hint">ضع المجسّين ثم اقرأ</span></header>
      <div class="lcd"><span class="val">----</span><span class="unit"></span><span class="ann"></span></div>
      <div class="modes" role="radiogroup" aria-label="وضع القياس">${MODES.map(m => `<button data-m="${m[0]}" title="${m[2]}" aria-label="${m[2]}">${m[1]}</button>`).join('')}</div>
      <div class="row jacks"><label>مقبس التيار: <select class="rng"><option value="mA">mA (حتى 400 mA)</option><option value="10A">10A</option></select></label></div>
      <div class="row probes"><button class="pb red" data-p="red">المجسّ الأحمر</button><button class="pb blk" data-p="black">المجسّ الأسود</button><button class="pb ghost" data-p="clear">أزل المجسّين</button></div>
      <div class="msg"></div></section>`);
    host.appendChild(this.el);
    this.val = this.el.querySelector('.val'); this.unit = this.el.querySelector('.unit'); this.ann = this.el.querySelector('.ann'); this.msg = this.el.querySelector('.msg');
    this.el.querySelectorAll('.modes button').forEach(b => b.onclick = () => { stage.setDmm(b.dataset.m); this.sync(); });
    this.el.querySelector('.rng').onchange = ev => { stage.setDmm(stage.dmm.mode, ev.target.value); };
    this.el.querySelectorAll('.pb').forEach(b => b.onclick = () => {
      const p = b.dataset.p;
      if (p === 'clear') { delete stage.probes.red; delete stage.probes.black; stage.rebuild(); return; }
      stage.setTool(stage.tool === 'probe:' + p ? 'select' : 'probe:' + p);
    });
    stage.on('frame', () => this.update()).on('tool', () => this.sync()).on('load', () => this.sync());
    this.sync();
  }
  sync() {
    const s = this.st;
    this.el.querySelectorAll('.modes button').forEach(b => b.classList.toggle('on', b.dataset.m === s.dmm.mode));
    this.el.querySelectorAll('.pb').forEach(b => b.classList.toggle('arm', s.tool === 'probe:' + b.dataset.p));
    this.el.querySelector('.jacks').hidden = !['A', 'Aac'].includes(s.dmm.mode);
    this.el.querySelector('.rng').value = s.dmm.range;
  }
  reading() {
    const s = this.st, e = s.dmmEl, m = s.dmm.mode;
    if (!e || e.v === undefined) return { t: '----', u: '', a: s.probes.red || s.probes.black ? 'ضع المجسّ الثاني' : 'المجسّان غير موصولين' };
    if ((m === 'A' || m === 'Aac') && e.p.blown) return { t: 'FUSE', u: '', a: 'المنصهر الداخلي محترق', bad: 1 };
    const v = e.mv, i = e.mia;
    switch (m) {
      case 'V': return { t: num(v), u: 'V' };
      case 'Vac': return { t: num(Math.sqrt(Math.max(0, e.ms - e.mv * e.mv))), u: 'V', a: 'RMS' };
      case 'A': return { t: num(i), u: 'A' };
      case 'Aac': return { t: num(Math.sqrt(Math.max(0, e.mi - e.mia * e.mia))), u: 'A', a: 'RMS' };
      case 'R': case 'C': {
        const im = (3 - e.v) / 3000;
        if (im < 7.5e-11) return { t: 'OL', u: 'Ω', a: 'مفتوح' };
        const r = e.v / im;
        if (r < -0.5) return { t: num(r), u: 'Ω', a: 'قراءة غير صحيحة — الدارة موصولة بمصدر! افصله أولًا', bad: 1 };
        if (m === 'C') return { t: r < 50 ? '•)))' : 'OL', u: r < 50 ? '' : '', a: r < 50 ? 'موصول (' + f(Math.max(r, 0), 'Ω') + ')' : 'غير موصول', beep: r < 50 };
        return { t: num(Math.max(r, 0)), u: 'Ω' };
      }
      case 'D': return e.v > 2.8 ? { t: 'OL', u: '', a: 'لا يمرّ (اتجاه عكسي أو مفتوح)' } : { t: (e.v).toFixed(3), u: 'V', a: 'هبوط الجهد الأمامي' };
    }
    return { t: '----', u: '' };
  }
  update() {
    const r = this.reading(); this.last = r;
    const parts = r.t.split(' ');
    this.val.textContent = parts[0]; this.unit.textContent = (parts[1] || '') + (r.u || '');
    this.ann.textContent = r.a || ''; this.el.classList.toggle('bad', !!r.bad); this.el.classList.toggle('beep', !!r.beep);
  }
  value() { // قيمة رقمية للتسجيل
    const r = this.last; if (!r) return NaN;
    if (r.t === 'OL') return Infinity;
    const x = EL.num((r.t + '').replace(' ', '')); return x;
  }
}
function num(v) { const s = f(v, '', 4).trim(); return s; }

/* ===== راسم الإشارة ===== */
const TD = [1e-6, 2e-6, 5e-6, 1e-5, 2e-5, 5e-5, 1e-4, 2e-4, 5e-4, 1e-3, 2e-3, 5e-3, 0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 30, 60, 300, 600, 1800, 3600];
const VD = [0.001, 0.002, 0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50];
const tlbl = t => t >= 60 ? (t >= 3600 ? t / 3600 + ' h' : t / 60 + ' min') : f(t, 's');
class Scope {
  constructor(host, stage) {
    this.st = stage; this.tdiv = 1e-3; this.v1 = 1; this.v2 = 1; this.o1 = 0; this.o2 = 0; this.trig = 0; this.fft = false; this.hold = false;
    this.el = $(`<section class="inst scope"><header><h3>راسم الإشارة</h3><span class="hint">قناتان، الأرضي مرجع</span></header>
      <div class="scr"><canvas></canvas><div class="meas"></div></div>
      <div class="row">
        <label>زمن/قسم <select class="td">${TD.map((t, i) => `<option value="${i}">${tlbl(t)}</option>`).join('')}</select></label>
        <label class="c1">CH1 فولت/قسم <select class="vd1">${VD.map((v, i) => `<option value="${i}">${f(v, 'V')}</option>`).join('')}</select></label>
        <label class="c2">CH2 فولت/قسم <select class="vd2">${VD.map((v, i) => `<option value="${i}">${f(v, 'V')}</option>`).join('')}</select></label>
      </div>
      <div class="row">
        <label>مستوى القدح <input class="tl" type="number" step="0.1" value="0" inputmode="decimal"> V</label>
        <label class="chk"><input type="checkbox" class="ff"> طيف (FFT)</label>
        <label class="chk"><input type="checkbox" class="hd"> تجميد</label>
        <button class="pb ghost auto">ضبط تلقائي</button>
      </div>
      <div class="row probes"><button class="pb c1b" data-p="ch1">مجسّ CH1</button><button class="pb c2b" data-p="ch2">مجسّ CH2</button><button class="pb ghost" data-p="clear">أزل المجسّين</button></div></section>`);
    host.appendChild(this.el);
    this.cv = this.el.querySelector('canvas'); this.meas = this.el.querySelector('.meas');
    const q = s => this.el.querySelector(s);
    q('.td').onchange = e => { this.tdiv = TD[e.target.value]; };
    q('.vd1').onchange = e => { this.v1 = VD[e.target.value]; };
    q('.vd2').onchange = e => { this.v2 = VD[e.target.value]; };
    q('.tl').oninput = e => { this.trig = parseFloat(e.target.value) || 0; };
    q('.ff').onchange = e => { this.fft = e.target.checked; };
    q('.hd').onchange = e => { this.hold = e.target.checked; };
    q('.auto').onclick = () => this.autoset();
    this.el.querySelectorAll('.probes .pb').forEach(b => b.onclick = () => {
      const p = b.dataset.p;
      if (p === 'clear') { delete stage.probes.ch1; delete stage.probes.ch2; stage.rebuild(); return; }
      stage.setTool(stage.tool === 'probe:' + p ? 'select' : 'probe:' + p);
    });
    stage.on('frame', () => { if (!this.hold) this.draw(); }).on('load', () => this.fromCirc()).on('tool', () => this.el.querySelectorAll('.probes .pb').forEach(b => b.classList.toggle('arm', stage.tool === 'probe:' + b.dataset.p)));
    this.fromCirc();
  }
  fromCirc() {
    const sc = (this.st.c && this.st.c.meters && this.st.c.meters.scope) || {};
    if (sc.tdiv) this.tdiv = EL.num(sc.tdiv); if (sc.vdiv) this.v1 = this.v2 = EL.num(sc.vdiv); if (sc.vdiv2) this.v2 = EL.num(sc.vdiv2);
    if (sc.trig !== undefined) this.trig = EL.num(sc.trig);
    if (sc.fft !== undefined) this.fft = !!sc.fft;
    this.syncUI();
  }
  syncUI() {
    const near = (arr, v) => arr.reduce((bi, x, i) => Math.abs(Math.log(x / v)) < Math.abs(Math.log(arr[bi] / v)) ? i : bi, 0);
    const q = s => this.el.querySelector(s);
    q('.td').value = near(TD, this.tdiv); this.tdiv = TD[q('.td').value];
    q('.vd1').value = near(VD, this.v1); this.v1 = VD[q('.vd1').value];
    q('.vd2').value = near(VD, this.v2); this.v2 = VD[q('.vd2').value];
    q('.tl').value = this.trig; q('.ff').checked = this.fft;
  }
  samples() {
    const b = this.st.scopeBuf, N = b.n; if (N < 2) return null;
    const L = b.t.length, i0 = (b.i - N + L) % L, idx = k => (i0 + k) % L;
    const W = this.tdiv * 10, tl = b.t[idx(N - 1)];
    // ابحث عن نقطة قدح لديها نافذة كاملة بعدها
    let start = -1;
    if (tl - b.t[idx(0)] >= W) {
      let k = N - 1; while (k > 0 && b.t[idx(k)] > tl - W) k--;
      const lim = Math.max(1, k - 20000);
      for (let j = k; j >= lim; j--) { const a = b.a[idx(j - 1)], c = b.a[idx(j)]; if (a < this.trig && c >= this.trig) { start = j; break; } if (b.t[idx(j)] < tl - 3 * W) break; }
      if (start < 0) start = k;
    } else start = 0;
    return { b, idx, start, N, t0: b.t[idx(start)], W };
  }
  autoset() {
    const b = this.st.scopeBuf, N = b.n; if (N < 10) return;
    const L = b.t.length, i0 = (b.i - N + L) % L;
    let mn = 1e9, mx = -1e9, cr = [], lastT = b.t[(i0 + N - 1) % L];
    const tspan = lastT - b.t[i0];
    let mean = 0; for (let k = 0; k < N; k++) mean += b.a[(i0 + k) % L] || 0; mean /= N;
    for (let k = 1; k < N; k++) { const a = b.a[(i0 + k - 1) % L], c = b.a[(i0 + k) % L]; if (isNaN(c)) continue; mn = Math.min(mn, c); mx = Math.max(mx, c); if (a < mean && c >= mean) cr.push(b.t[(i0 + k) % L]); }
    if (mx < mn) return;
    this.trig = +((mx + mn) / 2).toFixed(2);
    const amp = Math.max(Math.abs(mx), Math.abs(mn), 0.01);
    this.v1 = VD.find(v => v * 4 >= amp) || 50;
    const b2 = [...b.b.subarray(0, Math.min(N, L))].filter(x => !isNaN(x)); if (b2.length) { const a2 = Math.max(...b2.map(Math.abs), 0.01); this.v2 = VD.find(v => v * 4 >= a2) || 50; }
    if (cr.length > 2) { const per = (cr[cr.length - 1] - cr[0]) / (cr.length - 1); this.tdiv = TD.find(t => t * 10 >= per * 3) || this.tdiv; }
    else this.tdiv = TD.find(t => t * 10 >= tspan) || this.tdiv;
    this.syncUI();
  }
  draw() {
    const cv = this.cv, r = cv.getBoundingClientRect(); if (!r.width) return;
    const dpr = window.devicePixelRatio || 1, W = Math.round(r.width * dpr), H = Math.round(r.height * dpr);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const c = cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = '#0b1210'; c.fillRect(0, 0, W, H);
    c.strokeStyle = 'rgba(160,200,180,.16)'; c.lineWidth = 1;
    for (let i = 1; i < 10; i++) { const x = Math.round(i * W / 10) + .5; c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); }
    for (let i = 1; i < 8; i++) { const y = Math.round(i * H / 8) + .5; c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
    c.strokeStyle = 'rgba(160,200,180,.35)'; c.beginPath(); c.moveTo(0, H / 2 + .5); c.lineTo(W, H / 2 + .5); c.moveTo(W / 2 + .5, 0); c.lineTo(W / 2 + .5, H); c.stroke();
    const S = this.samples(); if (!S) { this.meas.textContent = 'شغّل المحاكاة وضع مجسّ CH1'; return; }
    const { b, idx, start, N, t0, W: win } = S;
    if (this.fft) return this.drawFFT(c, W, H, S);
    const tr = [['a', this.v1, '#ffd21f'], ['b', this.v2, '#22c9e8']];
    const ms = [];
    for (const [k, vd, col] of tr) {
      const arr = b[k]; if (isNaN(arr[idx(N - 1)])) continue;
      c.strokeStyle = col; c.lineWidth = 2 * dpr; c.beginPath();
      let first = true, mn = 1e9, mx = -1e9, s2 = 0, s1 = 0, n = 0, cr = [], prev = null;
      const step = Math.max(1, Math.floor((N - start) / (W * 1.5)));
      for (let j = start; j < N; j += 1) {
        const t = b.t[idx(j)] - t0; if (t > win) break;
        const v = arr[idx(j)];
        mn = Math.min(mn, v); mx = Math.max(mx, v); s2 += v * v; s1 += v; n++;
        if (prev !== null && prev < (mn + mx) / 2 && v >= (mn + mx) / 2) cr.push(t); prev = v;
        if ((j - start) % step) continue;
        const x = t / win * W, y = H / 2 - v / vd * H / 8;
        if (first) { c.moveTo(x, y); first = false; } else c.lineTo(x, y);
      }
      c.stroke();
      if (n) { const rms = Math.sqrt(s2 / n), avg = s1 / n; ms.push(`<span style="color:${col}">${k === 'a' ? 'CH1' : 'CH2'}: قمة-قمة ${f(mx - mn, 'V')} · متوسط ${f(avg, 'V')} · RMS ${f(rms, 'V')}${cr.length > 2 ? ' · تردد ≈ ' + f((cr.length - 1) / (cr[cr.length - 1] - cr[0]), 'Hz') : ''}</span>`); }
    }
    c.fillStyle = 'rgba(255,255,255,.6)'; c.font = `${12 * dpr}px system-ui`; c.fillText(tlbl(this.tdiv) + '/div', 8 * dpr, H - 8 * dpr);
    const ty = H / 2 - this.trig / this.v1 * H / 8; c.fillStyle = '#ffd21f'; c.beginPath(); c.moveTo(W, ty); c.lineTo(W - 9 * dpr, ty - 5 * dpr); c.lineTo(W - 9 * dpr, ty + 5 * dpr); c.fill();
    this.meas.innerHTML = ms.join('<br>') || 'لا إشارة — ضع مجسّ CH1';
  }
  drawFFT(c, W, H, S) {
    const { b, idx, start, N, t0, W: win } = S, M = 1024, re = new Float64Array(M), im = new Float64Array(M);
    let j = start; const tEnd = t0 + win;
    for (let m = 0; m < M; m++) { const t = t0 + win * m / M; while (j < N - 1 && b.t[idx(j + 1)] <= t) j++; const v = b.a[idx(j)]; re[m] = (isNaN(v) ? 0 : v) * (0.5 - 0.5 * Math.cos(2 * Math.PI * m / M)); }
    fft(re, im);
    const fs = M / win, mags = []; let mx = 1e-12;
    for (let k = 1; k < M / 2; k++) { const a = 4 * Math.hypot(re[k], im[k]) / M; mags.push(a); mx = Math.max(mx, a); }
    c.strokeStyle = '#ffd21f'; c.lineWidth = 1.5; c.beginPath();
    const kmax = Math.min(M / 2 - 1, 200);
    for (let k = 1; k < kmax; k++) { const db = 20 * Math.log10(mags[k - 1] / mx + 1e-9), x = (k / kmax) * W, y = Math.min(H, -db / 80 * H); c.moveTo(x, H); c.lineTo(x, y); }
    c.stroke();
    let pk = 0; for (let k = 1; k < kmax; k++) if (mags[k - 1] > mags[pk]) pk = k - 1;
    const harm = []; for (let h = 1; h <= 5; h++) { const k = Math.round((pk + 1) * h); if (k - 1 < mags.length) harm.push(`${h}f: ${(20 * Math.log10(mags[k - 1] / mags[pk] + 1e-9)).toFixed(0)} dB`); }
    this.meas.innerHTML = `<span style="color:#ffd21f">الطيف حتى ${f(kmax * fs, 'Hz')} · القمة عند ${f((pk + 1) * fs, 'Hz')}<br>${harm.join(' · ')}</span>`;
  }
}
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) {
    const a = -2 * Math.PI / len, wr = Math.cos(a), wi = Math.sin(a);
    for (let i = 0; i < n; i += len) { let cr = 1, ci = 0; for (let k = 0; k < len / 2; k++) { const ur = re[i + k], ui = im[i + k], vr = re[i + k + len / 2] * cr - im[i + k + len / 2] * ci, vi = re[i + k + len / 2] * ci + im[i + k + len / 2] * cr; re[i + k] = ur + vr; im[i + k] = ui + vi; re[i + k + len / 2] = ur - vr; im[i + k + len / 2] = ui - vi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } }
  }
}

/* ===== مسجّل القراءات ===== */
class Logger {
  constructor(host, stage, dmm, cfg = {}) {
    this.st = stage; this.dmm = dmm; this.cfg = cfg; this.rows = [];
    this.el = $(`<section class="inst logger"><header><h3>جدول القراءات</h3><span class="hint">سجّل نقطة بعد كل تغيير</span></header>
      <div class="row"><label>المحور الأفقي <select class="xs"></select></label><button class="pb rec">سجّل القراءة</button><button class="pb ghost clr">امسح</button><button class="pb ghost cp">انسخ</button><button class="pb ghost nb">احفظ في الدفتر</button></div>
      <div class="lgw"><canvas class="lgc"></canvas><div class="fit"></div></div><div class="scroll"><table class="lgt"><thead><tr><th>#</th><th class="xh">x</th><th>قراءة الملتيمتر</th></tr></thead><tbody></tbody></table></div></section>`);
    host.appendChild(this.el);
    const q = s => this.el.querySelector(s);
    q('.rec').onclick = () => this.record(); q('.clr').onclick = () => { this.rows = []; this.paint(); };
    q('.cp').onclick = () => { navigator.clipboard && navigator.clipboard.writeText(this.csv()).then(() => this.toast('نُسخ الجدول'), () => {}); };
    q('.nb').onclick = () => { if (EL.app) EL.app.saveTable(this); };
    q('.xs').onchange = () => { this.rows = []; this.paint(); };
    stage.on('load', () => this.opts());
    this.opts();
  }
  toast(m) { EL.app && EL.app.toast(m); }
  opts() {
    const ctl = (this.st.controls || []).filter(c => c.type !== 'select');
    const o = [['t', 'الزمن (s)']].concat(ctl.map((c, i) => ['c' + i, c.label]));
    const sel = this.el.querySelector('.xs'); sel.innerHTML = o.map(x => `<option value="${x[0]}">${esc(x[1])}</option>`).join('');
    if (this.cfg.x && o.some(x => x[0] === this.cfg.x)) sel.value = this.cfg.x; else if (o.length > 1) sel.value = o[1][0];
    this.rows = []; this.paint();
  }
  xval() {
    const k = this.el.querySelector('.xs').value;
    if (k === 't') return [this.st.sim.t, 's', 'الزمن'];
    const c = this.st.controls[+k.slice(1)]; return [c.get(), c.unit || '', c.label];
  }
  record() {
    const [x, xu, xl] = this.xval(), y = this.dmm.value(), yu = this.dmm.last ? this.dmm.last.u : '';
    if (!isFinite(y)) { this.toast('القراءة غير صالحة (OL أو لا قياس)'); return; }
    this.rows.push([x, y]); this.xu = xu; this.yu = yu; this.xl = xl; this.paint();
  }
  csv() { return `${this.xl || 'x'},${'القراءة'}\n` + this.rows.map(r => r.join(',')).join('\n'); }
  paint() {
    const tb = this.el.querySelector('tbody');
    this.el.querySelector('.xh').textContent = this.xl || 'x';
    tb.innerHTML = this.rows.map((r, i) => `<tr><td>${i + 1}</td><td>${f(r[0], this.xu)}</td><td>${f(r[1], this.yu)}</td></tr>`).join('');
    const cv = this.el.querySelector('.lgc'), fit = this.el.querySelector('.fit');
    const rr = cv.getBoundingClientRect(); const dpr = devicePixelRatio || 1; cv.width = (rr.width || 300) * dpr; cv.height = (rr.height || 160) * dpr;
    const c = cv.getContext('2d'), W = cv.width, H = cv.height;
    c.clearRect(0, 0, W, H);
    const cs = getComputedStyle(this.el); c.strokeStyle = cs.getPropertyValue('--line') || '#ccc'; c.lineWidth = dpr;
    c.strokeRect(0.5, 0.5, W - 1, H - 1);
    if (this.rows.length < 1) { fit.textContent = 'لا نقاط بعد'; return; }
    const xs = this.rows.map(r => r[0]), ys = this.rows.map(r => r[1]);
    let x0 = Math.min(...xs, 0), x1 = Math.max(...xs), y0 = Math.min(...ys, 0), y1 = Math.max(...ys);
    if (x1 === x0) x1 = x0 + 1; if (y1 === y0) y1 = y0 + 1;
    const px = x => 10 * dpr + (x - x0) / (x1 - x0) * (W - 20 * dpr), py = y => H - 10 * dpr - (y - y0) / (y1 - y0) * (H - 20 * dpr);
    c.fillStyle = cs.getPropertyValue('--acc') || '#e4002b';
    for (const r of this.rows) { c.beginPath(); c.arc(px(r[0]), py(r[1]), 4 * dpr, 0, 7); c.fill(); }
    if (this.rows.length >= 2) {
      const n = xs.length, mx = xs.reduce((a, b) => a + b) / n, my = ys.reduce((a, b) => a + b) / n;
      let sxy = 0, sxx = 0; for (let i = 0; i < n; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; }
      const m = sxx ? sxy / sxx : 0, b = my - m * mx;
      c.strokeStyle = cs.getPropertyValue('--ink2') || '#555'; c.setLineDash([5 * dpr, 4 * dpr]); c.beginPath(); c.moveTo(px(x0), py(m * x0 + b)); c.lineTo(px(x1), py(m * x1 + b)); c.stroke(); c.setLineDash([]);
      fit.innerHTML = `أفضل خط مستقيم: الميل = <b>${f(m, '')}</b> ${esc(this.yu || '')}/${esc(this.xu || '')} · القطع = <b>${f(b, this.yu || '')}</b>`;
    } else fit.textContent = 'سجّل نقطة ثانية لرسم الخط';
  }
}

/* ===== الاستجابة الترددية ===== */
class Bode {
  constructor(host, stage) {
    this.st = stage;
    this.el = $(`<section class="inst bode"><header><h3>الاستجابة الترددية</h3><span class="hint">يمسح تردد المولّد ويقيس CH2 ÷ CH1</span></header>
      <div class="row"><label>من <input class="f0" value="10" inputmode="decimal"> Hz</label><label>إلى <input class="f1" value="100k" inputmode="decimal"> Hz</label><button class="pb go">ارسم</button><span class="prog"></span></div>
      <div class="lgw"><canvas></canvas></div><div class="res hint"></div></section>`);
    host.appendChild(this.el);
    this.el.querySelector('.go').onclick = () => this.run();
  }
  async run() {
    const st = this.st, gen = st.c.parts.find(p => p.t === 'ac');
    if (!gen || !st.probes.ch1 || !st.probes.ch2) { EL.app && EL.app.toast('تحتاج مولّد إشارات ومجسّي CH1 و CH2'); return; }
    const f0 = EL.num(this.el.querySelector('.f0').value), f1 = EL.num(this.el.querySelector('.f1').value), N = 24, pts = [];
    const prog = this.el.querySelector('.prog');
    for (let k = 0; k < N; k++) {
      const fr = f0 * Math.pow(f1 / f0, k / (N - 1));
      const c = EL.clone(st.c); const g = c.parts.find(p => p.t === 'ac'); g.f = fr; g.wave = 'sine';
      const s = new EL.Sim(c), dt = 1 / (fr * 80), n1 = st.probes.ch1, n2 = st.probes.ch2;
      const a = s.nodeAt(...n1), b = s.nodeAt(...n2);
      let mx1 = -1e9, mn1 = 1e9, mx2 = -1e9, mn2 = 1e9;
      for (let i = 0; i < 80 * 12; i++) { s.step(dt); if (i > 80 * 8) { const v1 = s.v(a), v2 = s.v(b); mx1 = Math.max(mx1, v1); mn1 = Math.min(mn1, v1); mx2 = Math.max(mx2, v2); mn2 = Math.min(mn2, v2); } }
      pts.push([fr, 20 * Math.log10(Math.max(1e-9, (mx2 - mn2) / Math.max(1e-12, mx1 - mn1)))]);
      prog.textContent = Math.round((k + 1) / N * 100) + '%';
      this.plot(pts, f0, f1);
      await new Promise(r => setTimeout(r, 0));
    }
    prog.textContent = '';
    const top = Math.max(...pts.map(p => p[1])), fc = pts.find((p, i) => i && ((pts[i - 1][1] - (top - 3)) * (p[1] - (top - 3)) <= 0));
    this.el.querySelector('.res').textContent = fc ? `تردد −3 dB ≈ ${f(fc[0], 'Hz')} (أعلى كسب ${top.toFixed(1)} dB)` : `أعلى كسب ${top.toFixed(1)} dB`;
  }
  plot(pts, f0, f1) {
    const cv = this.el.querySelector('canvas'), rr = cv.getBoundingClientRect(), dpr = devicePixelRatio || 1;
    cv.width = (rr.width || 300) * dpr; cv.height = (rr.height || 160) * dpr;
    const c = cv.getContext('2d'), W = cv.width, H = cv.height, cs = getComputedStyle(this.el);
    c.clearRect(0, 0, W, H); c.strokeStyle = cs.getPropertyValue('--line'); c.lineWidth = dpr;
    for (let d = 0; d >= -60; d -= 10) { const y = H * (-d) / 60 * 0.9 + 6 * dpr; c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); c.fillStyle = cs.getPropertyValue('--ink2'); c.font = `${10 * dpr}px system-ui`; c.fillText(d + ' dB', 4 * dpr, y - 2 * dpr); }
    const top = Math.max(0, ...pts.map(p => p[1]));
    c.strokeStyle = cs.getPropertyValue('--acc'); c.lineWidth = 2 * dpr; c.beginPath();
    pts.forEach((p, i) => { const x = Math.log(p[0] / f0) / Math.log(f1 / f0) * W, y = H * (top - p[1]) / 60 * 0.9 + 6 * dpr; i ? c.lineTo(x, y) : c.moveTo(x, y); });
    c.stroke();
  }
}

/* ===== أدوات التحكّم (المنزلقات) ===== */
function controls(host, stage, list) {
  stage.controls = [];
  host.innerHTML = '';
  for (const c of list || []) {
    const [pid, key] = (c.p || '').split('.');
    const part = stage.c.parts.find(p => p.id === pid);
    if (c.type === 'select') {
      const el = $(`<label class="ctl"><span>${esc(c.label)}</span><select>${c.options.map((o, i) => `<option value="${i}">${esc(o.label)}</option>`).join('')}</select></label>`);
      el.querySelector('select').onchange = ev => { const o = c.options[ev.target.value]; applySet(stage, o.set); if (o.reset) stage.reset(); };
      host.appendChild(el); stage.controls.push({ ...c, get: () => 0 }); continue;
    }
    if (c.type === 'env') {
      const get = () => EL.env[c.key], set = v => { EL.env[c.key] = v; };
      addSlider(host, stage, c, get, set); continue;
    }
    if (!part) continue;
    const get = () => EL.num(part[key]), set = v => { part[key] = v; };
    addSlider(host, stage, c, get, set);
  }
}
function applySet(stage, set) {
  for (const id in set || {}) {
    if (id === 'env') { Object.assign(EL.env, set.env); continue; }
    const p = stage.c.parts.find(q => q.id === id); if (p) Object.assign(p, set[id]);
  }
  stage.rebuild();
}
function addSlider(host, stage, c, get, set) {
  const lg = !!c.log, mn = EL.num(c.min), mx = EL.num(c.max);
  const toS = v => lg ? Math.log(v / mn) / Math.log(mx / mn) * 1000 : (v - mn) / (mx - mn) * 1000;
  const fromS = s => { let v = lg ? mn * Math.pow(mx / mn, s / 1000) : mn + (mx - mn) * s / 1000; if (c.step) v = Math.round(v / c.step) * c.step; return v; };
  const el = $(`<label class="ctl"><span>${esc(c.label)}</span><input type="range" min="0" max="1000" step="1"><output></output></label>`);
  const r = el.querySelector('input'), o = el.querySelector('output');
  const show = () => { o.textContent = c.fmt ? c.fmt(get()) : f(get(), c.unit || ''); };
  r.value = toS(get()); show();
  r.oninput = () => { set(fromS(+r.value)); show(); stage.emit('change'); };
  host.appendChild(el);
  stage.controls.push({ ...c, get, set: v => { set(v); r.value = toS(v); show(); } });
}

EL.DMM = DMM; EL.Scope = Scope; EL.Logger = Logger; EL.Bode = Bode; EL.controls = controls; EL.applySet = applySet;
})();
