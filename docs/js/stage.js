/* لوحة الدارة: عرض وتحرير وتشغيل المحاكاة */
'use strict';
(function () {
const U = EL.U, NS = 'http://www.w3.org/2000/svg';
const clone = o => JSON.parse(JSON.stringify(o));
EL.clone = clone;
EL.settings = { dots: true, vcolor: true, dotSpeed: 1 };

class Stage {
  constructor(host, opt = {}) {
    this.host = host; this.opt = opt; this.edit = !!opt.edit;
    host.classList.add('stage');
    host.innerHTML = `<svg class="sch" xmlns="${NS}" direction="ltr"><defs><pattern id="grid${Stage.n = (Stage.n || 0) + 1}" width="${U}" height="${U}" patternUnits="userSpaceOnUse"><circle cx="0" cy="0" r="1.1" class="gdot"/></pattern></defs><g class="vw"><rect class="gbg" x="-20000" y="-20000" width="40000" height="40000" fill="url(#grid${Stage.n})"/><g class="ly-w"></g><g class="ly-p"></g><g class="ly-l"></g><g class="ly-d"></g><g class="ly-j"></g><g class="ly-pr"></g><g class="ly-o"></g></g></svg><div class="tip" hidden></div><div class="warns"></div>`;
    this.svg = host.querySelector('svg'); this.vw = host.querySelector('.vw');
    this.L = {}; for (const k of ['w', 'p', 'l', 'd', 'j', 'pr', 'o']) this.L[k] = host.querySelector('.ly-' + k);
    this.tip = host.querySelector('.tip'); this.warnBox = host.querySelector('.warns');
    this.view = { s: 1, x: 0, y: 0 };
    this.tool = 'select'; this.sel = null; this.running = true; this.speed = 1;
    this.probes = {}; this.dmm = { mode: 'V', range: 'mA' };
    this.hist = []; this.fut = [];
    this.scopeBuf = { t: new Float64Array(60000), a: new Float64Array(60000), b: new Float64Array(60000), n: 0, i: 0 };
    this.bind();
    new ResizeObserver(() => { if (this.c && !this.userView) this.fit(); }).observe(host);
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }
  /* ---------- تحميل ---------- */
  load(circ, keepView) {
    this.c = circ.parts ? circ : { parts: [] };
    this.c.parts.forEach(EL.defaults);
    const m = this.c.meters || {};
    this.probes = {};
    if (m.dmm) { this.dmm.mode = m.dmm.mode || 'V'; if (m.dmm.red) this.probes.red = m.dmm.red; if (m.dmm.black) this.probes.black = m.dmm.black; }
    if (m.scope) { if (m.scope.ch1) this.probes.ch1 = m.scope.ch1; if (m.scope.ch2) this.probes.ch2 = m.scope.ch2; }
    const sm = this.c.sim || {};
    this.speed = sm.speed || 1; this.dtFix = sm.dt || 0;
    this.sel = null; this.dmm.blown = false;
    this.rebuild(true);
    this.userView = false;
    if (!keepView) this.fit();
    this.emit('load');
  }
  rebuild(fresh) {
    const old = this.sim;
    const extra = [];
    if (this.probes.red && this.probes.black) extra.push(this.dmmPart = { id: 'DMM', t: 'dmm', a: this.probes.black, b: this.probes.red, mode: this.dmm.mode, range: this.dmm.range, blown: this.dmm.blown });
    else this.dmmPart = null;
    const s = Object.create(EL.Sim.prototype);
    s.c = this.c; s.extra = extra; this.c.parts.forEach(EL.defaults);
    try { s.build(); } catch (err) { console.error(err); }
    s.reset();
    if (old && !fresh) {
      const mp = new Map(old.els.map(e => [e.p, e]));
      for (const e of s.els) { const o = mp.get(e.p); if (o) { e.st = o.st; e.I = o.I; } }
      s.t = old.t;
      // انقل الجهود إن أمكن
      for (const [k, n] of s.keyNode) { const on = old.keyNode.get(k); if (on > 0 && n > 0) s.x[n - 1] = old.x[on - 1]; }
    }
    this.sim = s; this.dmmEl = s.els.find(e => e.p.t === 'dmm');
    this.wireGraph();
    if (fresh) this.scopeBuf.n = 0, this.scopeBuf.i = 0;
    this.render();
  }
  reset() { this.dmm.blown = false; for (const p of this.c.parts) { /* لا شيء */ } this.rebuild(true); this.emit('reset'); }
  setProbe(k, pt) { if (pt) this.probes[k] = pt; else delete this.probes[k]; if (k === 'ch1' || k === 'ch2') this.scopeBuf.n = 0; this.rebuild(); this.emit('probe'); }
  setDmm(mode, range) { this.dmm.mode = mode; if (range) this.dmm.range = range; this.rebuild(); }
  dtNow() {
    if (this.dtFix) return this.dtFix;
    let f = 0; for (const p of this.c.parts) { if (p.t === 'ac') f = Math.max(f, +p.f * (p.wave === 'am' ? 1 : 1)); if (p.t === 'clk') f = Math.max(f, +p.f * 4); if (p.t === 'mic') f = Math.max(f, +p.f); if (p.t === 'pico') f = Math.max(f, 100); }
    let dt = this.speed / 60 / 40;
    if (f) dt = Math.min(dt, 1 / (f * 100));
    return Math.min(Math.max(dt, 1e-8), 0.05);
  }
  /* ---------- الحلقة ---------- */
  destroy() { this.dead = true; }
  loop(ts) {
    if (this.dead) return;
    requestAnimationFrame(this.loop);
    if (!this.sim || !this.host.isConnected || this.host.offsetParent === null) { this.lastTs = ts; return; }
    const fdt = Math.min(0.05, ((ts - (this.lastTs || ts)) / 1000) || 0.016); this.lastTs = ts;
    if (this.running) {
      const dt = this.dtNow(); let want = this.speed * fdt / dt; this.acc = (this.acc || 0) + want;
      const t0 = performance.now(); let n = 0;
      const sb = this.scopeBuf, c1 = this.probes.ch1 ? this.sim.nodeAt(...this.probes.ch1) : -1, c2 = this.probes.ch2 ? this.sim.nodeAt(...this.probes.ch2) : -1;
      while (this.acc >= 1) {
        this.sim.step(dt); this.acc -= 1; n++;
        if (this.mcu) this.mcu(this.sim);
        sb.t[sb.i] = this.sim.t; sb.a[sb.i] = c1 >= 0 ? this.sim.v(c1) : NaN; sb.b[sb.i] = c2 >= 0 ? this.sim.v(c2) : NaN;
        sb.i = (sb.i + 1) % sb.t.length; if (sb.n < sb.t.length) sb.n++;
        if ((n & 31) === 0 && performance.now() - t0 > 14) { this.lag = true; this.acc = 0; break; }
      }
      if (n) this.lag = this.acc === 0 && performance.now() - t0 > 14;
      this.stepsPerFrame = n;
      if (this.dmmPart && this.dmmEl && this.dmmEl.p.blown) this.dmm.blown = true;
    }
    this.frame(fdt);
    this.emit('frame');
  }
  /* ---------- رسم ---------- */
  render() {
    const s = this.sim, L = this.L, D = EL.draw;
    let w = '', p = '', l = '';
    this.pg = [];
    for (const e of s.els) {
      if (e.p.t === 'dmm') continue;
      if (e.s.wire) { w += `<line x1="${e.p.a[0] * U}" y1="${e.p.a[1] * U}" x2="${e.p.b[0] * U}" y2="${e.p.b[1] * U}" class="wire${this.sel === e.p ? ' sel' : ''}" data-n="${e.n[0]}"/>`; continue; }
      p += `<g class="pt${this.sel === e.p ? ' sel' : ''}${e.s.click || e.s.push ? ' clk' : ''}" data-id="${EL.esc(e.p.id || '')}">${D.part(e.p, e)}</g>`;
      const lb = D.label(e.p);
      if (lb && !this.c.hideLabels) { const [x, y, a] = D.labelPos(e.p); l += `<text x="${x}" y="${y}" class="plbl" text-anchor="${a}">${EL.esc(lb)}</text>`; }
    }
    L.w.innerHTML = w; L.p.innerHTML = p; L.l.innerHTML = l;
    this.pg = [...L.p.children]; this.pcache = [];
    this.wl = [...L.w.children];
    // نقاط الوصل
    const cnt = new Map();
    for (const e of s.els) { if (e.p.t === 'dmm') continue; e.keys.forEach(k => cnt.set(k, (cnt.get(k) || 0) + 1)); }
    for (const sg of this.edges || []) for (const k of sg.mid || []) cnt.set(k, (cnt.get(k) || 0) + 2);
    let j = '';
    for (const [k, c] of cnt) if (c >= 3) { const [x, y] = k.split(',').map(Number); j += `<circle cx="${x * U}" cy="${y * U}" r="3.6" class="jdot"/>`; }
    if (this.edit) for (const [k, c] of cnt) if (c === 1) { const [x, y] = k.split(',').map(Number); j += `<circle cx="${x * U}" cy="${y * U}" r="3" class="opin"/>`; }
    L.j.innerHTML = j;
    this.renderProbes(); this.renderSel();
  }
  renderProbes() {
    const C = { red: ['#e4002b', '+'], black: ['#222', 'COM'], ch1: ['#e6b800', '1'], ch2: ['#00a3c4', '2'] };
    let h = '';
    for (const k in this.probes) { const [x, y] = this.probes[k]; const [c, t] = C[k]; h += `<g class="probe" transform="translate(${x * U},${y * U})"><path d="M0 0 L-8 -22 L8 -22 Z" fill="${c}" stroke="#fff" stroke-width="1.5"/><rect x="-13" y="-40" width="26" height="18" rx="4" fill="${c}"/><text y="-27" text-anchor="middle" class="ptx">${t}</text></g>`; }
    this.L.pr.innerHTML = h;
  }
  renderSel() {
    let h = '';
    const p = this.sel;
    if (p && this.edit && EL.parts[p.t]) {
      if (EL.parts[p.t].two) for (const q of [p.a, p.b]) h += `<circle cx="${q[0] * U}" cy="${q[1] * U}" r="7" class="hdl"/>`;
      else { const b = this.bbox(p); h += `<rect x="${b[0] * U - 6}" y="${b[1] * U - 6}" width="${(b[2] - b[0]) * U + 12}" height="${(b[3] - b[1]) * U + 12}" class="selbox"/>`; }
    }
    if (this.tmpWire) { const [a, m, b] = this.tmpWire; h += `<polyline points="${a[0] * U},${a[1] * U} ${m[0] * U},${m[1] * U} ${b[0] * U},${b[1] * U}" class="tmpw"/>`; }
    if (this.hover) h += `<circle cx="${this.hover[0] * U}" cy="${this.hover[1] * U}" r="5" class="hov"/>`;
    this.L.o.innerHTML = h;
  }
  frame(fdt) {
    const s = this.sim, D = EL.draw;
    let i = 0;
    for (const e of s.els) {
      if (e.s.wire || e.p.t === 'dmm') continue;
      const g = this.pg[i++]; if (!g) continue;
      const h = D.part(e.p, e);
      if (this.pcache[i] !== h) { g.innerHTML = h; this.pcache[i] = h; }
    }
    // لون الأسلاك حسب الجهد
    if (EL.settings.vcolor) {
      let vmax = 0.5; for (let n = 1; n < s.nn; n++) vmax = Math.max(vmax, Math.abs(s.v(n)));
      for (const w of this.wl) { const v = s.v(+w.dataset.n) / vmax; w.style.stroke = v > 0.02 ? `color-mix(in srgb, var(--vpos) ${Math.round(Math.min(1, v) * 100)}%, var(--wire))` : v < -0.02 ? `color-mix(in srgb, var(--vneg) ${Math.round(Math.min(1, -v) * 100)}%, var(--wire))` : ''; }
    } else if (this.wl.length && this.wl[0].style.stroke) for (const w of this.wl) w.style.stroke = '';
    this.dots(fdt);
    this.showWarns();
    if (this.tipFor) this.updateTip();
  }
  showWarns() {
    const w = Object.values(this.sim.warn || {});
    const key = w.map(x => x.msg).join('|') + (this.sim.noConv ? '!' : '');
    if (key === this.wkey) return; this.wkey = key;
    this.warnBox.innerHTML = w.slice(-3).map(x => `<div class="wmsg">⚠ ${EL.esc(x.msg)}</div>`).join('') + (this.sim.noConv ? '<div class="wmsg soft">المحاكاة تجد صعوبة في الحل — تحقّق من التوصيل</div>' : '');
    this.emit('warn', w);
  }
  /* ---------- نقاط التيار ---------- */
  wireGraph() {
    const s = this.sim, pts = new Map();
    for (const e of s.els) e.keys.forEach((k, i) => pts.set(k, e.pts[i]));
    const all = [...pts.values()];
    this.edges = [];
    for (const e of s.els) {
      if (!e.s.wire) continue;
      const [a, b] = e.p.a ? [e.p.a, e.p.b] : e.pts;
      const on = all.filter(q => EL.onSeg(q, a, b));
      const L2 = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 || 1;
      on.sort((p, q) => ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / L2 - ((q[0] - a[0]) * (b[0] - a[0]) + (q[1] - a[1]) * (b[1] - a[1])) / L2);
      const mid = on.slice(1, -1).map(q => q[0] + ',' + q[1]);
      for (let i = 0; i + 1 < on.length; i++) this.edges.push({ a: on[i], b: on[i + 1], ka: on[i][0] + ',' + on[i][1], kb: on[i + 1][0] + ',' + on[i + 1][1], ph: 0, f: 0, mid: i === 0 ? mid : null });
    }
    // شجرة ممتدة
    const adj = new Map();
    this.edges.forEach((g, i) => { for (const [k, o] of [[g.ka, g.kb], [g.kb, g.ka]]) { if (!adj.has(k)) adj.set(k, []); adj.get(k).push([o, i]); } });
    const seen = new Set(); this.trees = [];
    for (const k of adj.keys()) {
      if (seen.has(k)) continue;
      const order = [], par = new Map([[k, null]]); seen.add(k); const st = [k];
      while (st.length) { const v = st.pop(); order.push(v); for (const [o, i] of adj.get(v)) if (!seen.has(o)) { seen.add(o); par.set(o, [v, i]); st.push(o); } }
      this.trees.push({ order, par });
    }
    this.pdots = s.els.filter(e => e.s.two && !e.s.wire && e.p.t !== 'dmm').map(e => ({ e, ph: 0 }));
  }
  dots(fdt) {
    const L = this.L.d;
    if (!EL.settings.dots || !this.running) { if (!EL.settings.dots && L.childElementCount) L.innerHTML = ''; return; }
    const s = this.sim, inj = new Map();
    for (const e of s.els) { if (e.s.wire || !e.I) continue; e.keys.forEach((k, i) => { const v = e.I[i]; if (v) inj.set(k, (inj.get(k) || 0) - v); }); }
    for (const g of this.edges) g.f = 0;
    for (const t of this.trees) {
      const acc = new Map();
      for (let i = t.order.length - 1; i >= 0; i--) {
        const v = t.order[i], a = (acc.get(v) || 0) + (inj.get(v) || 0), pr = t.par.get(v);
        if (pr) { const [u, ei] = pr, g = this.edges[ei]; g.f = g.ka === v ? a : -a; acc.set(u, (acc.get(u) || 0) + a); }
      }
    }
    let imax = 1e-9; for (const g of this.edges) imax = Math.max(imax, Math.abs(g.f)); for (const d of this.pdots) if (d.e.I) imax = Math.max(imax, Math.abs(d.e.I[0]));
    this.imax = Math.max(imax, (this.imax || 0) * 0.98);
    const out = [], sp = 16;
    const seg = (a, b, f, o) => {
      const r = Math.abs(f) / this.imax; if (r < 2e-3) return o.ph;
      o.ph = (o.ph + Math.sign(f) * (25 + 90 * Math.sqrt(r)) * fdt * EL.settings.dotSpeed) % sp;
      const ax = a[0] * U, ay = a[1] * U, bx = b[0] * U, by = b[1] * U, Lg = Math.hypot(bx - ax, by - ay); if (Lg < 1) return;
      for (let d = (o.ph + sp) % sp; d < Lg; d += sp) out.push(ax + (bx - ax) * d / Lg, ay + (by - ay) * d / Lg);
    };
    for (const g of this.edges) seg(g.a, g.b, g.f, g);
    for (const d of this.pdots) if (d.e.I) seg(d.e.p.a, d.e.p.b, d.e.I[0], d);
    const n = out.length / 2;
    while (L.childElementCount < n) { const c = document.createElementNS(NS, 'circle'); c.setAttribute('r', '2.6'); c.setAttribute('class', 'cdot'); L.appendChild(c); }
    const ch = L.children;
    for (let i = 0; i < ch.length; i++) { const c = ch[i]; if (i < n) { c.setAttribute('cx', out[2 * i].toFixed(1)); c.setAttribute('cy', out[2 * i + 1].toFixed(1)); c.style.display = ''; } else c.style.display = 'none'; }
  }
  /* ---------- العرض ---------- */
  bbox(p) {
    const pts = EL.pinPts(p); let b = [1e9, 1e9, -1e9, -1e9];
    for (const q of pts) { b[0] = Math.min(b[0], q[0]); b[1] = Math.min(b[1], q[1]); b[2] = Math.max(b[2], q[0]); b[3] = Math.max(b[3], q[1]); }
    if (!EL.parts[p.t].two) { if (b[2] - b[0] < 2) { b[0] -= 1; b[2] += 1; } if (b[3] - b[1] < 2) { b[1] -= 1; b[3] += 1; } }
    return b;
  }
  fit() {
    const r = this.host.getBoundingClientRect(); if (!r.width) return;
    let b = [1e9, 1e9, -1e9, -1e9];
    for (const p of this.c.parts) { const q = this.bbox(p); b = [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[2]), Math.max(b[3], q[3])]; }
    if (b[0] > b[2]) b = [-10, -6, 10, 6];
    b = [b[0] - 3, b[1] - 4, b[2] + 4, b[3] + 3];
    const s = Math.max(0.25, Math.min(2.2, r.width / ((b[2] - b[0]) * U), r.height / ((b[3] - b[1]) * U)));
    this.view = { s, x: r.width / 2 - (b[0] + b[2]) / 2 * U * s, y: r.height / 2 - (b[1] + b[3]) / 2 * U * s };
    this.applyView();
  }
  applyView() { const v = this.view; this.vw.setAttribute('transform', `translate(${v.x.toFixed(1)},${v.y.toFixed(1)}) scale(${v.s.toFixed(4)})`); }
  zoom(f, cx, cy) {
    const r = this.host.getBoundingClientRect(); if (cx === undefined) { cx = r.width / 2; cy = r.height / 2; }
    const v = this.view, s = Math.max(0.2, Math.min(4, v.s * f)); f = s / v.s;
    v.x = cx - (cx - v.x) * f; v.y = cy - (cy - v.y) * f; v.s = s; this.userView = true; this.applyView();
  }
  toGrid(ev) { const r = this.svg.getBoundingClientRect(), v = this.view; return [(ev.clientX - r.left - v.x) / v.s / U, (ev.clientY - r.top - v.y) / v.s / U]; }
  /* ---------- البحث ---------- */
  hit(g) {
    let best = null, bd = 0.9;
    for (const p of this.c.parts) {
      const s = EL.parts[p.t]; if (!s) continue;
      let d;
      if (s.two) d = segDist(g, p.a, p.b) - (s.wire ? 0 : 0.35);
      else { const b = this.bbox(p); d = Math.max(b[0] - g[0], g[0] - b[2], b[1] - g[1], g[1] - b[3], 0) - 0.2; if (d <= 0) d = s.wire ? 0 : -0.1 + 0.01 * ((b[2] - b[0]) * (b[3] - b[1])); }
      if (s.wire) d += 0.25;
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }
  nearPoint(g) { // أقرب طرف/نقطة سلك
    let best = null, bd = 0.8;
    for (const k of this.sim.keyNode.keys()) { const q = k.split(',').map(Number), d = Math.hypot(q[0] - g[0], q[1] - g[1]); if (d < bd) { bd = d; best = q; } }
    if (!best) { const q = [Math.round(g[0]), Math.round(g[1])]; for (const e of this.sim.wires) if (EL.onSeg(q, e.p.a, e.p.b)) return q; }
    return best;
  }
  /* ---------- الإدخال ---------- */
  bind() {
    const sv = this.svg, ptr = new Map();
    let drag = null;
    sv.addEventListener('pointerdown', ev => {
      sv.setPointerCapture(ev.pointerId);
      ptr.set(ev.pointerId, [ev.clientX, ev.clientY]);
      if (ptr.size === 2) { const [a, b] = [...ptr.values()]; drag = { pinch: Math.hypot(a[0] - b[0], a[1] - b[1]), mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; this.tmpWire = null; return; }
      const g = this.toGrid(ev), sg = [Math.round(g[0]), Math.round(g[1])];
      this.hideTip();
      const t = this.tool;
      if (t.startsWith('probe:')) { const q = this.nearPoint(g); if (q) { this.setProbe(t.slice(6), q); this.setTool('select'); } else this.flash('ضع المجسّ على طرف أو سلك'); drag = null; return; }
      if (t.startsWith('place:')) { this.place(t.slice(6), sg); drag = null; return; }
      if (t === 'wire') {
        if (this.wireStart) { this.commitWire(this.wireStart, sg); this.wireStart = null; drag = null; return; }
        drag = { wire: sg, x: ev.clientX, y: ev.clientY }; this.tmpWire = [sg, sg, sg]; this.renderSel(); return;
      }
      const p = this.hit(g);
      if (p && !this.edit) {
        const s = EL.parts[p.t];
        if (s.push) { p.on = 1; drag = { push: p }; this.emit('change'); return; }
        if (s.click) { this.toggle(p); drag = null; return; }
        this.showTip(p, ev); drag = { pan: true, x: ev.clientX, y: ev.clientY, v: { ...this.view }, moved: 0 }; return;
      }
      if (p && this.edit) {
        const s = EL.parts[p.t];
        if (this.sel === p && s.two) { for (const k of ['a', 'b']) if (Math.hypot(p[k][0] - g[0], p[k][1] - g[1]) < 0.7) { this.snap(); drag = { end: k, p }; return; } }
        if (this.sel !== p) { this.select(p); }
        this.snap();
        drag = { move: p, g0: sg, orig: clone(p), x: ev.clientX, y: ev.clientY, moved: 0 };
        return;
      }
      if (this.edit) this.select(null);
      drag = { pan: true, x: ev.clientX, y: ev.clientY, v: { ...this.view }, moved: 0 };
    });
    sv.addEventListener('pointermove', ev => {
      if (ptr.has(ev.pointerId)) ptr.set(ev.pointerId, [ev.clientX, ev.clientY]);
      const g = this.toGrid(ev), sg = [Math.round(g[0]), Math.round(g[1])];
      if (drag && drag.pinch && ptr.size === 2) {
        const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], r = this.svg.getBoundingClientRect();
        this.view.x += mid[0] - drag.mid[0]; this.view.y += mid[1] - drag.mid[1];
        this.zoom(d / drag.pinch, mid[0] - r.left, mid[1] - r.top); drag.pinch = d; drag.mid = mid; return;
      }
      if (this.tool === 'wire' || this.tool.startsWith('probe:') || this.tool.startsWith('place:')) {
        this.hover = this.tool.startsWith('probe:') ? this.nearPoint(g) : sg;
        const st = drag && drag.wire || this.wireStart;
        if (st) this.tmpWire = lpath(st, sg);
        this.renderSel();
      }
      if (!drag) return;
      if (drag.pan) { const dx = ev.clientX - drag.x, dy = ev.clientY - drag.y; drag.moved = Math.max(drag.moved, Math.abs(dx) + Math.abs(dy)); if (drag.moved > 4) { this.view.x = drag.v.x + dx; this.view.y = drag.v.y + dy; this.userView = true; this.applyView(); this.hideTip(); } }
      else if (drag.end) { drag.p[drag.end] = sg; this.rebuild(); }
      else if (drag.move) {
        const dx = sg[0] - drag.g0[0], dy = sg[1] - drag.g0[1], p = drag.move, o = drag.orig;
        if (EL.parts[p.t].two) { p.a = [o.a[0] + dx, o.a[1] + dy]; p.b = [o.b[0] + dx, o.b[1] + dy]; } else { p.x = o.x + dx; p.y = o.y + dy; }
        if (dx || dy) { drag.moved = 1; this.rebuild(); }
      }
    });
    const up = ev => {
      ptr.delete(ev.pointerId);
      if (!drag) return;
      if (drag.push) { drag.push.on = 0; this.emit('change'); }
      if (drag.wire) {
        const g = this.toGrid(ev), sg = [Math.round(g[0]), Math.round(g[1])];
        if (sg[0] !== drag.wire[0] || sg[1] !== drag.wire[1]) { this.commitWire(drag.wire, sg); this.tmpWire = null; }
        else { this.wireStart = drag.wire; }
        this.renderSel();
      }
      if (drag.move && !drag.moved) this.hist.pop();
      if ((drag.move && drag.moved) || drag.end) this.emit('change');
      if (ptr.size < 2) drag = null;
    };
    sv.addEventListener('pointerup', up); sv.addEventListener('pointercancel', up);
    sv.addEventListener('pointerleave', () => { if (this.hover) { this.hover = null; this.renderSel(); } });
    sv.addEventListener('wheel', ev => { ev.preventDefault(); const r = this.svg.getBoundingClientRect(); this.zoom(Math.exp(-ev.deltaY * 0.0015), ev.clientX - r.left, ev.clientY - r.top); }, { passive: false });
    sv.addEventListener('contextmenu', ev => ev.preventDefault());
  }
  key(ev) {
    if (!this.edit) return;
    const k = ev.key.toLowerCase();
    if ((ev.ctrlKey || ev.metaKey) && k === 'z') { ev.preventDefault(); ev.shiftKey ? this.redo() : this.undo(); }
    else if ((ev.ctrlKey || ev.metaKey) && k === 'y') { ev.preventDefault(); this.redo(); }
    else if (k === 'r' && this.sel) this.rotate();
    else if ((k === 'delete' || k === 'backspace') && this.sel) { ev.preventDefault(); this.del(); }
    else if (k === 'escape') { this.setTool('select'); }
    else if (k === 'w') this.setTool('wire');
  }
  setTool(t) { this.tool = t; this.wireStart = null; this.tmpWire = null; this.hover = null; this.host.dataset.tool = t.split(':')[0]; this.renderSel(); this.emit('tool'); }
  flash(m) { this.tip.textContent = m; this.tip.hidden = false; this.tip.style.left = '50%'; this.tip.style.top = '12px'; clearTimeout(this.ft); this.ft = setTimeout(() => this.hideTip(), 1800); }
  /* ---------- تعديلات ---------- */
  snap() { this.hist.push(JSON.stringify(this.c.parts)); if (this.hist.length > 80) this.hist.shift(); this.fut = []; }
  undo() { if (!this.hist.length) return; this.fut.push(JSON.stringify(this.c.parts)); this.c.parts = JSON.parse(this.hist.pop()); this.sel = null; this.rebuild(); this.emit('change'); this.emit('select'); }
  redo() { if (!this.fut.length) return; this.hist.push(JSON.stringify(this.c.parts)); this.c.parts = JSON.parse(this.fut.pop()); this.sel = null; this.rebuild(); this.emit('change'); this.emit('select'); }
  select(p) { this.sel = p; this.render(); this.emit('select'); }
  toggle(p) {
    const s = EL.parts[p.t]; if (!s.click) return;
    p.on = +p.on ? 0 : 1;
    if (p.gang) for (const q of this.c.parts) if (q !== p && q.gang === p.gang) q.on = p.on;
    this.render(); this.emit('change');
  }
  newId(t) {
    const pre = { res: 'R', pot: 'RV', cap: 'C', ind: 'L', bat: 'B', dc: 'PS', ac: 'FG', dio: 'D', led: 'LED', npn: 'Q', pnp: 'Q', nmos: 'Q', pmos: 'Q', sw: 'S', push: 'S', spdt: 'S', dpdt: 'S', relay: 'K', lamp: 'L', motor: 'M', u555: 'U', opamp: 'U', fuse: 'F', xfmr: 'T' }[t] || (EL.parts[t].logic ? 'U' : t.toUpperCase().slice(0, 3));
    let i = 1; const ids = new Set(this.c.parts.map(p => p.id));
    while (ids.has(pre + i)) i++;
    return pre + i;
  }
  place(t, g) {
    const s = EL.parts[t]; if (!s) return;
    this.snap();
    const p = { id: t === 'w' || t === 'g' ? undefined : this.newId(t), t };
    if (s.two) { p.a = [g[0] - 2, g[1]]; p.b = [g[0] + 2, g[1]]; } else { p.x = g[0]; p.y = g[1]; p.r = 0; }
    if (!p.id) delete p.id;
    EL.defaults(p);
    this.c.parts.push(p);
    this.setTool('select'); this.sel = p; this.rebuild(); this.emit('change'); this.emit('select');
  }
  commitWire(a, b) {
    if (a[0] === b[0] && a[1] === b[1]) return;
    this.snap();
    const [p, m, q] = lpath(a, b);
    if (p[0] !== m[0] || p[1] !== m[1]) this.c.parts.push({ t: 'w', a: p, b: m });
    if (m[0] !== q[0] || m[1] !== q[1]) this.c.parts.push({ t: 'w', a: m, b: q });
    this.tmpWire = null; this.rebuild(); this.emit('change');
  }
  rotate() {
    const p = this.sel; if (!p) return; this.snap();
    if (EL.parts[p.t].two) { const dx = p.b[0] - p.a[0], dy = p.b[1] - p.a[1]; p.b = [p.a[0] - dy, p.a[1] + dx]; } else p.r = ((p.r || 0) + 1) % 4;
    this.rebuild(); this.emit('change');
  }
  flip() { const p = this.sel; if (!p || EL.parts[p.t].two) return; this.snap(); p.f = p.f ? 0 : 1; this.rebuild(); this.emit('change'); }
  del() { const p = this.sel; if (!p) return; this.snap(); this.c.parts = this.c.parts.filter(q => q !== p); this.sel = null; this.rebuild(); this.emit('change'); this.emit('select'); }
  /* ---------- تلميح القطعة ---------- */
  showTip(p, ev) { this.tipFor = p; this.tipXY = [ev.clientX, ev.clientY]; this.updateTip(); this.tip.hidden = false; }
  hideTip() { this.tipFor = null; this.tip.hidden = true; }
  updateTip() {
    const p = this.tipFor, e = this.sim.els.find(x => x.p === p); if (!e) return this.hideTip();
    const r = this.host.getBoundingClientRect();
    this.tip.style.left = Math.min(r.width - 120, Math.max(10, this.tipXY[0] - r.left)) + 'px'; this.tip.style.top = Math.max(10, this.tipXY[1] - r.top - 90) + 'px';
    this.tip.innerHTML = EL.partInfo(e, this.sim);
  }
  /* ---------- أحداث ---------- */
  on(n, f) { (this.ev = this.ev || {})[n] = (this.ev[n] || []).concat(f); return this; }
  emit(n, a) { for (const f of (this.ev && this.ev[n]) || []) f(a); }
  json() { const c = clone(this.c); c.meters = { dmm: { mode: this.dmm.mode, red: this.probes.red, black: this.probes.black }, scope: { ch1: this.probes.ch1, ch2: this.probes.ch2 } }; c.sim = { speed: this.speed }; if (this.dtFix) c.sim.dt = this.dtFix; return c; }
}
function segDist(g, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy;
  let t = L2 ? ((g[0] - a[0]) * dx + (g[1] - a[1]) * dy) / L2 : 0; t = Math.max(0, Math.min(1, t));
  return Math.hypot(g[0] - a[0] - t * dx, g[1] - a[1] - t * dy);
}
function lpath(a, b) { const dx = Math.abs(b[0] - a[0]), dy = Math.abs(b[1] - a[1]); return [a, dx >= dy ? [b[0], a[1]] : [a[0], b[1]], b]; }

/* معلومات القطعة في التلميح */
EL.partInfo = function (e, s) {
  const p = e.p, sp = e.s, f = EL.fmt;
  let h = `<b>${EL.esc(p.id || '')}</b> ${EL.esc(sp.name || '')}<br>`;
  if (sp.two) {
    const v = s.v(e.n[0]) - s.v(e.n[1]), i = e.I ? e.I[0] : 0;
    h += `الجهد عليه: <span class="n">${f(v, 'V')}</span><br>التيار: <span class="n">${f(i, 'A')}</span>`;
    if (!sp.wire && !['bat', 'dc', 'ac'].includes(p.t)) h += `<br>القدرة: <span class="n">${f(Math.abs(v * i), 'W')}</span>`;
    if (['bat', 'dc', 'ac'].includes(p.t)) h += `<br>القدرة المعطاة: <span class="n">${f(Math.abs(v * i), 'W')}</span>`;
    if (p.t === 'cap') h += `<br>الطاقة المخزّنة: <span class="n">${f(e.E || 0, 'J')}</span>`;
    if (p.t === 'motor') h += `<br>السرعة: <span class="n">${Math.round((e.st.w || 0) * 60 / (2 * Math.PI))} دورة/دقيقة</span>`;
    if (p.t === 'bat' && p.cap) h += `<br>الشحنة المتبقية: <span class="n">${Math.round((e.soc || 0) * 100)}%</span>`;
  } else {
    const pts = e.n.slice(0, e.pts.length);
    const names = EL.pinNames[p.t];
    h += pts.map((n, k) => `${names ? names[k] : 'طرف ' + (k + 1)}: <span class="n">${f(s.v(n), 'V')}</span>${e.I && Math.abs(e.I[k]) > 1e-9 ? ` · <span class="n">${f(e.I[k], 'A')}</span>` : ''}`).join('<br>');
    if (e.P) h += `<br>القدرة: <span class="n">${f(e.P, 'W')}</span>`;
  }
  return h;
};
EL.pinNames = {
  npn: ['القاعدة B', 'المجمّع C', 'الباعث E'], pnp: ['القاعدة B', 'المجمّع C', 'الباعث E'], nmos: ['البوابة G', 'المصرف D', 'المنبع S'], pmos: ['البوابة G', 'المصرف D', 'المنبع S'],
  reg: ['IN', 'GND', 'OUT'], pot: ['الطرف A', 'الطرف B', 'المنزلق W'], opamp: ['المدخل −', 'المدخل +', 'المخرج'], u555: ['1 GND', '2 TRIG', '3 OUT', '4 RESET', '5 CV', '6 THR', '7 DIS', '8 VCC'],
  spdt: ['المشترك', 'الطرف 1', 'الطرف 2'], relay: ['الملف 1', 'الملف 2', 'COM', 'NC', 'NO'], xfmr: ['ابتدائي 1', 'ابتدائي 2', 'ثانوي 1', 'ثانوي 2'],
  dff: ['D', 'CLK', 'Q', 'Q̅', 'PRE', 'CLR'],
};
EL.Stage = Stage;
})();
