/* تجارب تفاعلية خاصة ببعض الدروس (ليست دوائر): EL.widgets[name](host, opts) */
(function () {
  const W = {};
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  function col(v) { const s = document.createElement('span'); s.style.color = `var(${v})`; document.body.appendChild(s); const c = getComputedStyle(s).color; s.remove(); return c; }
  function pal() { return { ink: col('--ink'), ink2: col('--ink2'), line: col('--line'), acc: col('--acc'), acc2: col('--acc2'), ok: col('--ok'), warn: col('--warn'), bg: col('--stagebg'), pos: col('--vpos'), neg: col('--vneg') }; }
  function canvas(host, h) {
    const cv = document.createElement('canvas'); host.appendChild(cv);
    const o = { cv, ctx: cv.getContext('2d'), w: 0, h, P: pal() };
    const fit = () => { const w = cv.clientWidth || host.clientWidth || 600, d = devicePixelRatio || 1; o.w = w; cv.width = w * d; cv.height = h * d; cv.style.height = h + 'px'; o.ctx.setTransform(d, 0, 0, d, 0, 0); o.P = pal(); };
    fit(); const ro = new ResizeObserver(() => { fit(); o.draw && o.draw(); }); ro.observe(cv);
    return o;
  }
  function loop(host, fn) { let last = performance.now(); const f = t => { if (!host.isConnected) return; fn(Math.min(0.05, (t - last) / 1000)); last = t; requestAnimationFrame(f); }; requestAnimationFrame(f); }
  function el(html) { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstChild; }
  function ctl(host, html) { const c = el(`<div class="wctl">${html}</div>`); host.appendChild(c); return c; }
  function out(host) { const o = el('<div class="wout"></div>'); host.appendChild(o); return o; }
  const q = (s, r) => r.querySelector(s);
  function fmt(v, u) { const a = Math.abs(v); const P = [[1e9, 'G'], [1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n'], [1e-12, 'p']]; if (!a) return '0 ' + u; for (const [m, p] of P) if (a >= m * 0.9999) return (+(v / m).toPrecision(3)) + ' ' + p + u; return v.toExponential(2) + ' ' + u; }
  function arrow(c, x1, y1, x2, y2, color, w = 2) { const a = Math.atan2(y2 - y1, x2 - x1), L = Math.hypot(x2 - x1, y2 - y1); if (L < 2) return; c.strokeStyle = c.fillStyle = color; c.lineWidth = w; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); const h = Math.min(10, L / 2); c.beginPath(); c.moveTo(x2, y2); c.lineTo(x2 - h * Math.cos(a - 0.4), y2 - h * Math.sin(a - 0.4)); c.lineTo(x2 - h * Math.cos(a + 0.4), y2 - h * Math.sin(a + 0.4)); c.fill(); }

  /* ===== 1-1 الشحنات: قانون كولوم ===== */
  W.charges = (host) => {
    host.appendChild(el('<p class="hint">اسحب الشحنتين. اضغط على شحنة لتغيير إشارتها. الأسهم تبيّن القوة على كل شحنة، والخطوط الرمادية اتجاه المجال.</p>'));
    const C = canvas(host, 320);
    const s = ctl(host, `<label>مقدار الشحنة الأولى <input type="range" min="1" max="10" value="3" data-k="0"> <b></b> nC</label><label>مقدار الشحنة الثانية <input type="range" min="1" max="10" value="3" data-k="1"> <b></b> nC</label>`);
    const o = out(host);
    const Q = [{ x: 0.3, y: 0.5, s: 1, m: 3 }, { x: 0.7, y: 0.5, s: -1, m: 3 }];
    s.querySelectorAll('input').forEach(i => i.oninput = () => { Q[i.dataset.k].m = +i.value; C.draw(); });
    let drag = -1, moved = false;
    const pos = e => { const r = C.cv.getBoundingClientRect(); return [(e.clientX - r.left) / C.w, (e.clientY - r.top) / C.h]; };
    C.cv.onpointerdown = e => { const [x, y] = pos(e); Q.forEach((p, i) => { if (Math.hypot((p.x - x) * C.w, (p.y - y) * C.h) < 26) drag = i; }); moved = false; if (drag >= 0) C.cv.setPointerCapture(e.pointerId); };
    C.cv.onpointermove = e => { if (drag < 0) return; const [x, y] = pos(e); Q[drag].x = Math.min(0.96, Math.max(0.04, x)); Q[drag].y = Math.min(0.94, Math.max(0.06, y)); moved = true; C.draw(); };
    C.cv.onpointerup = () => { if (drag >= 0 && !moved) Q[drag].s *= -1; drag = -1; C.draw(); };
    C.cv.style.touchAction = 'none';
    C.draw = () => {
      const c = C.ctx, P = C.P, w = C.w, h = C.h; c.clearRect(0, 0, w, h);
      for (let gx = 20; gx < w; gx += 36) for (let gy = 20; gy < h; gy += 36) {
        let ex = 0, ey = 0; Q.forEach(p => { const dx = gx - p.x * w, dy = gy - p.y * h, r2 = dx * dx + dy * dy + 200, r = Math.sqrt(r2); ex += p.s * p.m * dx / (r2 * r); ey += p.s * p.m * dy / (r2 * r); });
        const m = Math.hypot(ex, ey); if (!m) continue; const L = Math.min(14, 3 + Math.log10(m * 1e6 + 1) * 3);
        arrow(c, gx, gy, gx + ex / m * L, gy + ey / m * L, P.line, 1.2);
      }
      const a = Q[0], b = Q[1], dx = (b.x - a.x) * w, dy = (b.y - a.y) * h, rpx = Math.hypot(dx, dy), rm = rpx / 1000; // 1px = 1mm
      const F = 8.99e9 * a.m * 1e-9 * b.m * 1e-9 / (rm * rm) * a.s * b.s; // + تنافر
      const L = Math.min(110, 12 + Math.log10(Math.abs(F) * 1e6 + 1) * 22), ux = dx / rpx, uy = dy / rpx, sg = F > 0 ? -1 : 1;
      arrow(c, a.x * w, a.y * h, a.x * w + sg * ux * (L + 22), a.y * h + sg * uy * (L + 22), P.acc2, 3);
      arrow(c, b.x * w, b.y * h, b.x * w - sg * ux * (L + 22), b.y * h - sg * uy * (L + 22), P.acc2, 3);
      Q.forEach(p => { c.fillStyle = p.s > 0 ? P.pos : P.neg; c.beginPath(); c.arc(p.x * w, p.y * h, 12 + p.m, 0, 7); c.fill(); c.fillStyle = '#fff'; c.font = 'bold 20px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(p.s > 0 ? '+' : '−', p.x * w, p.y * h + 1); });
      s.querySelectorAll('b').forEach((x, i) => x.textContent = Q[i].m);
      o.innerHTML = `المسافة: <b>${(rm * 100).toFixed(1)} cm</b> — القوة: <b>${fmt(Math.abs(F), 'N')}</b> — <b>${F > 0 ? 'تنافر (الشحنتان متشابهتان)' : 'تجاذب (الشحنتان مختلفتان)'}</b><br><span class="hint">F = k·q₁·q₂ / r² — ضاعف المسافة فتقلّ القوة إلى الربع.</span>`;
    };
    C.draw();
  };

  /* ===== 1-4 موصل افتراضي: R = ρL/A و I = V/R ===== */
  W.conductor = (host) => {
    const M = { cu: ['نحاس', 1.68e-8], al: ['ألمنيوم', 2.65e-8], fe: ['حديد', 9.7e-8], ni: ['نيكل-كروم (سخّان)', 1.1e-6], c: ['كربون (رصاص القلم)', 3.5e-5], gl: ['زجاج (عازل)', 1e12] };
    host.appendChild(el('<p class="hint">سلك تحت جهد. النقاط الزرقاء إلكترونات تنجرف من السالب إلى الموجب. غيّر المادة والطول والسماكة والجهد.</p>'));
    const C = canvas(host, 200);
    const s = ctl(host, `<label>المادة <select data-k="m">${Object.entries(M).map(([k, v]) => `<option value="${k}">${v[0]}</option>`).join('')}</select></label>
      <label>الطول <input type="range" min="0.1" max="10" step="0.1" value="1" data-k="L"> <b></b> m</label>
      <label>القطر <input type="range" min="0.1" max="2" step="0.05" value="0.5" data-k="d"> <b></b> mm</label>
      <label>الجهد <input type="range" min="0" max="12" step="0.1" value="1.5" data-k="V"> <b></b> V</label>`);
    const o = out(host); const st = {}; let I = 0, R = 1;
    const up = () => { s.querySelectorAll('[data-k]').forEach(i => { st[i.dataset.k] = i.value; const b = i.nextElementSibling; if (b && b.tagName === 'B') b.textContent = i.value; });
      const rho = M[st.m][1], A = Math.PI * Math.pow(st.d / 2000, 2); R = rho * st.L / A + 0.05; I = st.V / R; const Ib = Math.min(I, 3); const P = st.V * Ib;
      o.innerHTML = `R = ρ·L / A = <b>${fmt(R, 'Ω')}</b> (مع 0.05 Ω مقاومة داخلية للبطارية) — I = V / R = <b>${fmt(I > 3 ? 3 : I, 'A')}</b>${I > 3 ? ' <span style="color:var(--acc)">(البطارية لا تعطي أكثر من 3 A — قصر!)</span>' : ''} — حرارة: <b>${fmt(P, 'W')}</b>`; };
    s.oninput = up; up();
    const N = 140, E = Array.from({ length: N }, () => ({ x: Math.random(), y: Math.random(), j: Math.random() * 6 }));
    let heat = 0;
    loop(host, dt => {
      const c = C.ctx, P = C.P, w = C.w, h = C.h, th = 20 + st.d * 40, y0 = h / 2 - th / 2, x0 = 60, x1 = w - 60;
      const P_ = st.V * Math.min(I, 3); heat += (Math.min(1, P_ / 20) - heat) * dt * 0.8;
      c.clearRect(0, 0, w, h);
      c.fillStyle = `rgba(255,${Math.round(150 - 110 * heat)},0,${0.15 + 0.6 * heat})`; c.fillRect(x0, y0, x1 - x0, th);
      c.strokeStyle = P.ink; c.lineWidth = 2; c.strokeRect(x0, y0, x1 - x0, th);
      c.fillStyle = P.neg; c.fillRect(10, h / 2 - 30, 40, 60); c.fillStyle = P.pos; c.fillRect(w - 50, h / 2 - 30, 40, 60);
      c.fillStyle = '#fff'; c.font = 'bold 22px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('−', 30, h / 2); c.fillText('+', w - 30, h / 2);
      const v = Math.min(1.2, Math.log10(1 + Math.min(I, 3) * 30) / 2) * 0.15;
      E.forEach(e => { e.x += (v / Math.max(0.3, st.L / 3)) * dt + (Math.random() - 0.5) * 0.004; e.j += dt * 8; if (e.x > 1) e.x -= 1; if (e.x < 0) e.x += 1; c.fillStyle = P.acc2; c.beginPath(); c.arc(x0 + e.x * (x1 - x0), y0 + 4 + e.y * (th - 8) + Math.sin(e.j) * 2, 2.6, 0, 7); c.fill(); });
      c.fillStyle = P.ink2; c.font = '13px sans-serif'; c.fillText(M[st.m][0] + ' — ' + st.L + ' m', w / 2, y0 - 12);
    });
  };

  /* ===== 2-3 شيفرة ألوان المقاوم ===== */
  W.rcode = (host) => {
    const B = [['أسود', '#111', 0], ['بني', '#7a4a1e', 1], ['أحمر', '#d1202a', 2], ['برتقالي', '#f07a12', 3], ['أصفر', '#f2d01a', 4], ['أخضر', '#1d9a45', 5], ['أزرق', '#1d55d6', 6], ['بنفسجي', '#7d3cc8', 7], ['رمادي', '#888', 8], ['أبيض', '#f4f4f4', 9]];
    const MUL = B.map(b => [b[0], b[1], Math.pow(10, b[2])]).concat([['ذهبي', '#c9a227', 0.1], ['فضي', '#c0c0c0', 0.01]]);
    const TOL = [['بني', '#7a4a1e', '±1%'], ['أحمر', '#d1202a', '±2%'], ['ذهبي', '#c9a227', '±5%'], ['فضي', '#c0c0c0', '±10%']];
    const sel = (k, arr, v) => `<select data-k="${k}">${arr.map((b, i) => `<option value="${i}"${i === v ? ' selected' : ''}>${b[0]}</option>`).join('')}</select>`;
    const C = canvas(host, 150);
    const s = ctl(host, `<label>عدد الحلقات <select data-k="n"><option value="4">4</option><option value="5">5</option></select></label>
      <label>الأولى ${sel('a', B, 4)}</label><label>الثانية ${sel('b', B, 7)}</label><label class="b3">الثالثة ${sel('c', B, 0)}</label><label>المضاعف ${sel('m', MUL, 2)}</label><label>السماحية ${sel('t', TOL, 2)}</label>`);
    const o = out(host);
    const rev = ctl(host, `<label>أو اكتب قيمة لترى حلقاتها <input data-r type="text" dir="ltr" placeholder="4.7k" style="width:110px"></label><button class="pb" data-go>اعرض</button>`);
    const g = k => +q(`[data-k=${k}]`, s).value;
    const draw = () => {
      const n = g('n'); q('.b3', s).style.display = n === 5 ? '' : 'none';
      const digits = n === 5 ? g('a') * 100 + g('b') * 10 + g('c') : g('a') * 10 + g('b'); const R = digits * MUL[g('m')][2], tol = TOL[g('t')];
      const bands = [B[g('a')][1], B[g('b')][1]].concat(n === 5 ? [B[g('c')][1]] : []).concat([MUL[g('m')][1]]);
      const c = C.ctx, P = C.P, w = C.w, h = C.h, cx = w / 2; c.clearRect(0, 0, w, h);
      c.strokeStyle = '#999'; c.lineWidth = 4; c.beginPath(); c.moveTo(cx - 220, h / 2 - 20); c.lineTo(cx + 220, h / 2 - 20); c.stroke();
      c.fillStyle = '#d9c49a'; c.beginPath(); c.roundRect(cx - 140, h / 2 - 55, 280, 70, 30); c.fill();
      bands.forEach((b, i) => { c.fillStyle = b; c.fillRect(cx - 100 + i * 34, h / 2 - 55, 16, 70); });
      c.fillStyle = tol[1]; c.fillRect(cx + 86, h / 2 - 55, 16, 70);
      c.fillStyle = P.ink2; c.font = '13px sans-serif'; c.textAlign = 'center'; c.fillText('← اقرأ من هذه الجهة (البعيدة عن حلقة السماحية)', cx, h - 18);
      const p = parseFloat(tol[2].slice(1)) / 100;
      o.innerHTML = `القيمة: <b dir="ltr">${fmt(R, 'Ω')} ${tol[2]}</b> — أي بين <b dir="ltr">${fmt(R * (1 - p), 'Ω')}</b> و<b dir="ltr">${fmt(R * (1 + p), 'Ω')}</b>. الملتيمتر قد يقرأ أي رقم في هذا المدى ويبقى المقاوم سليمًا.`;
    };
    s.oninput = draw; C.draw = draw; draw();
    q('[data-go]', rev).onclick = () => {
      const t = q('[data-r]', rev).value.trim().replace(/Ω|ohm/gi, ''); const m = t.match(/^([\d.]+)\s*([kKmM]?)$/); if (!m) { o.innerHTML = 'اكتب قيمة مثل 220 أو 4.7k أو 1M'; return; }
      let v = +m[1] * ({ k: 1e3, K: 1e3, m: 1e6, M: 1e6 }[m[2]] || 1); if (!(v >= 0.1)) return;
      let e = Math.floor(Math.log10(v)) - 1; let d = Math.round(v / Math.pow(10, e)); if (d >= 100) { d = Math.round(d / 10); e++; }
      q('[data-k=n]', s).value = 4; q('[data-k=a]', s).value = Math.floor(d / 10); q('[data-k=b]', s).value = d % 10;
      const mi = e >= 0 ? e : (e === -1 ? 10 : 11); q('[data-k=m]', s).value = Math.min(mi, 11); draw();
    };
  };

  /* ===== 3-1 الخلية الكهروكيميائية ===== */
  W.cell = (host) => {
    const M = [['مغنيسيوم', -2.37, '#bbb'], ['ألمنيوم (ورق القصدير)', -1.66, '#d8d8d8'], ['زنك (مسمار مجلفن)', -0.76, '#9aa'], ['حديد', -0.44, '#777'], ['رصاص', -0.13, '#556'], ['نحاس (سلك/عملة)', 0.34, '#c8743b'], ['فضة', 0.80, '#e6e6e6'], ['جرافيت (رصاص القلم)', 0.6, '#333']];
    const E = [['ليمون', 1, 600], ['خل', 0.95, 400], ['ماء ملح', 0.9, 250], ['ماء صنبور', 0.6, 5000]];
    const sel = (k, arr, v) => `<select data-k="${k}">${arr.map((b, i) => `<option value="${i}"${i === v ? ' selected' : ''}>${b[0]}</option>`).join('')}</select>`;
    const C = canvas(host, 220);
    const s = ctl(host, `<label>القطب الأول ${sel('a', M, 2)}</label><label>القطب الثاني ${sel('b', M, 5)}</label><label>المحلول ${sel('e', E, 1)}</label><label>عدد الخلايا على التوالي <input type="range" min="1" max="6" value="1" data-k="n"> <b></b></label><label>الحمل <select data-k="l"><option value="0">بلا حمل (فولتميتر)</option><option value="1">LED أحمر</option><option value="2">محرك صغير (10 Ω)</option></select></label>`);
    const o = out(host);
    const draw = () => {
      const g = k => +q(`[data-k=${k}]`, s).value; const a = M[g('a')], b = M[g('b')], e = E[g('e')], n = g('n'), L = g('l');
      q('[data-k=n]', s).nextElementSibling.textContent = n;
      const v1 = Math.abs(b[1] - a[1]) * e[1] * 0.85, V = v1 * n, r = e[2] * n; const neg = a[1] < b[1] ? a : b;
      let msg, I = 0;
      if (L === 0) msg = `الجهد على الفولتميتر: <b>${V.toFixed(2)} V</b>`;
      else if (L === 1) { I = V > 1.7 ? (V - 1.7) / r : 0; msg = I > 1e-4 ? `يضيء LED بتيار <b>${fmt(I, 'A')}</b> — ${I < 1e-3 ? 'ضوء خافت، أطفئ الأنوار لتراه' : 'ضوء واضح'}` : `لا يضيء: الجهد ${V.toFixed(2)} V أقل من 1.7 V اللازمة. زِد الخلايا.`; }
      else { I = V / (r + 10); msg = `التيار <b>${fmt(I, 'A')}</b> — ${I < 0.05 ? 'المحرك لا يدور: المقاومة الداخلية كبيرة جدًا. الخلية تعطي جهدًا لكن تيارًا ضئيلًا.' : 'المحرك يدور'}`; }
      o.innerHTML = `كل خلية ≈ <b>${v1.toFixed(2)} V</b> (الفرق بين جهدي المعدنين ${a[1]} و ${b[1]}). المقاومة الداخلية ≈ <b>${fmt(r, 'Ω')}</b>.<br>${msg}<br><span class="hint">القطب السالب هو المعدن الأنشط: ${neg[0]}. ${a === b ? 'معدنان متماثلان لا يعطيان جهدًا!' : ''}</span>`;
      const c = C.ctx, P = C.P, w = C.w, h = C.h; c.clearRect(0, 0, w, h); const cw = Math.min(110, (w - 40) / n - 10);
      for (let i = 0; i < n; i++) { const x = 20 + i * (cw + 10); c.fillStyle = 'rgba(120,180,255,.25)'; c.fillRect(x, 90, cw, 100); c.strokeStyle = P.ink; c.lineWidth = 2; c.strokeRect(x, 70, cw, 120);
        c.fillStyle = a[2]; c.fillRect(x + 12, 50, 10, 120); c.fillStyle = b[2]; c.fillRect(x + cw - 22, 50, 10, 120);
        if (i < n - 1) { c.strokeStyle = P.ink; c.beginPath(); c.moveTo(x + cw - 17, 50); c.quadraticCurveTo(x + cw + 5, 20, x + cw + 27, 50); c.stroke(); } }
      c.fillStyle = P.ink; c.font = '13px sans-serif'; c.textAlign = 'center'; c.fillText(V.toFixed(2) + ' V', w / 2, 20);
    };
    s.oninput = draw; C.draw = draw; draw();
  };

  /* ===== 8-1/8-2 محاكي اللحام ===== */
  W.solder = (host, opts) => {
    const J = { good: ['وصلة جيدة', 'سطح لامع أملس على شكل مخروط (بركان) يغطي الوسادة ويلتصق بالسلك.'], cold: ['وصلة باردة', 'رمادية خشنة كالكرة لا تلتصق بالوسادة. السبب: حرارة قليلة أو تحرّك القطعة قبل أن تبرد. التيار يمر أحيانًا ولا يمر أحيانًا.'], blob: ['قصدير زائد', 'كرة كبيرة تخفي الوصلة وقد تلامس جارتها.'], bridge: ['جسر', 'القصدير وصل بين وسادتين متجاورتين = قصر.'], burnt: ['وسادة محروقة', 'حرارة عالية جدًا أو وقت طويل: الوسادة النحاسية انفصلت عن اللوحة والفلكس احترق.'], little: ['قصدير قليل', 'الوسادة غير مغطاة كلها. وصلة ضعيفة.'] };
    const drawJ = (c, x, y, k, P) => {
      c.fillStyle = k === 'burnt' ? '#5a3a1a' : '#2e7d4f'; c.fillRect(x - 60, y + 20, 120, 16);
      c.fillStyle = k === 'burnt' ? '#8a5a2a' : '#c87533'; c.fillRect(x - 26, y + 14, 52, 6); if (k === 'bridge') c.fillRect(x + 34, y + 14, 30, 6);
      c.fillStyle = '#888'; c.fillRect(x - 3, y - 40, 6, 80);
      const sol = (g) => { c.fillStyle = g; c.beginPath(); };
      if (k === 'good') { const gr = c.createLinearGradient(x - 20, y, x + 20, y); gr.addColorStop(0, '#9aa3ad'); gr.addColorStop(0.4, '#f2f5f8'); gr.addColorStop(1, '#a7b0b9'); sol(gr); c.moveTo(x - 26, y + 14); c.quadraticCurveTo(x - 6, y + 8, x - 3, y - 12); c.lineTo(x + 3, y - 12); c.quadraticCurveTo(x + 6, y + 8, x + 26, y + 14); c.fill(); }
      if (k === 'cold') { sol('#8b8f93'); c.arc(x, y + 2, 15, 0, 7); c.fill(); c.fillStyle = 'rgba(0,0,0,.25)'; for (let i = 0; i < 12; i++) { c.fillRect(x - 10 + Math.random() * 20, y - 8 + Math.random() * 18, 2, 2); } }
      if (k === 'blob') { sol('#c9ced3'); c.arc(x, y - 2, 26, 0, 7); c.fill(); }
      if (k === 'bridge') { sol('#c9ced3'); c.ellipse(x + 24, y + 8, 46, 12, 0, 0, 7); c.fill(); }
      if (k === 'little') { sol('#c9ced3'); c.moveTo(x - 8, y + 14); c.quadraticCurveTo(x - 4, y + 10, x - 3, y + 4); c.lineTo(x + 3, y + 4); c.quadraticCurveTo(x + 4, y + 10, x + 8, y + 14); c.fill(); }
      if (k === 'burnt') { sol('#9aa'); c.moveTo(x - 16, y + 12); c.quadraticCurveTo(x - 6, y + 6, x - 3, y - 6); c.lineTo(x + 3, y - 6); c.quadraticCurveTo(x + 6, y + 6, x + 16, y + 12); c.fill(); c.fillStyle = 'rgba(40,20,0,.5)'; c.beginPath(); c.arc(x, y + 24, 40, 0, 7); c.fill(); }
    };
    if (opts && opts.mode === 'joint') {
      host.appendChild(el('<p class="hint">تدريب العين: ما نوع كل وصلة؟ اختر الجواب تحت كل صورة.</p>'));
      const ks = Object.keys(J).sort(() => Math.random() - 0.5);
      const grid = el('<div class="wgrid"></div>'); host.appendChild(grid);
      ks.forEach(k => { const cell = el(`<div class="card"><canvas></canvas><select><option value="">اختر…</option>${Object.entries(J).map(([kk, v]) => `<option value="${kk}">${v[0]}</option>`).join('')}</select><p class="hint"></p></div>`); grid.appendChild(cell);
        const cv = q('canvas', cell), d = devicePixelRatio || 1; cv.width = 180 * d; cv.height = 120 * d; cv.style.width = '180px'; cv.style.height = '120px'; const c = cv.getContext('2d'); c.scale(d, d); drawJ(c, 90, 64, k, pal());
        q('select', cell).onchange = e => { const ok = e.target.value === k; q('p', cell).innerHTML = (ok ? '✔ صحيح. ' : '✘ هذه ' + J[k][0] + '. ') + J[k][1]; q('p', cell).style.color = ok ? 'var(--ok)' : 'var(--acc)'; }; });
      return;
    }
    host.appendChild(el('<p class="hint">اضبط حرارة الكاوية، ثم سخّن الوسادة والرِجل معًا، ثم أضف القصدير. اضغط «الحم» وراقب النتيجة.</p>'));
    const C = canvas(host, 200);
    const s = ctl(host, `<label>حرارة الكاوية <input type="range" min="200" max="450" step="10" value="250" data-k="T"> <b></b> °C</label><label>زمن التسخين قبل القصدير <input type="range" min="0" max="8" step="0.5" value="1" data-k="h"> <b></b> s</label><label>كمية القصدير <input type="range" min="0" max="3" step="0.5" value="1" data-k="a"> <b></b> mm</label><label class="chk"><input type="checkbox" data-k="m"> حرّكتُ القطعة قبل أن تبرد</label><label class="chk"><input type="checkbox" data-k="g" checked> رأس الكاوية نظيف ومقصدر</label><button class="pb red" data-go>الحم</button>`);
    const o = out(host); let res = null;
    const g = k => { const i = q(`[data-k=${k}]`, s); return i.type === 'checkbox' ? i.checked : +i.value; };
    s.oninput = () => s.querySelectorAll('input[type=range]').forEach(i => i.nextElementSibling.textContent = i.value);
    s.oninput();
    C.draw = () => { const c = C.ctx; c.clearRect(0, 0, C.w, C.h); drawJ(c, C.w / 2, 110, res || 'none', C.P); if (!res) { c.fillStyle = C.P.ink2; c.font = '14px sans-serif'; c.textAlign = 'center'; c.fillText('وسادة نحاسية ورِجل قطعة — جاهزة للّحام', C.w / 2, 30); } };
    q('[data-go]', s).onclick = () => {
      const T = g('T'), hh = g('h'), a = g('a'), heat = (T - 180) / 170 * (g('g') ? 1 : 0.45) * Math.min(1, hh / 2 + 0.2);
      if (T >= 420 && hh >= 4) res = 'burnt'; else if (heat < 0.45 || g('m')) res = 'cold'; else if (a < 0.5) res = 'little'; else if (a > 2.2) res = hh > 0 && a >= 3 ? 'bridge' : 'blob'; else res = 'good';
      const tip = { good: 'هكذا تمامًا: 320–350°C، ثانيتان تسخين، قليل من القصدير، ثم ارفع القصدير ثم الكاوية.', cold: 'زِد الحرارة إلى حوالي 330°C، نظّف الرأس، سخّن الوسادة والرجل معًا ثانيتين، ولا تحرك القطعة حتى تبرد.', little: 'أضف قصديرًا أكثر حتى يغطي الوسادة.', blob: 'قصدير أقل. استعمل شريط الشفط لإزالة الزائد.', bridge: 'افصل الجسر: سخّنه واسحب الكاوية بين الوسادتين، أو استعمل شريط الشفط.', burnt: 'حرارة ووقت أكثر من اللازم. لا تتجاوز 3–4 ثوانٍ على الوسادة.' }[res];
      o.innerHTML = `<b>${J[res][0]}</b> — ${J[res][1]}<br><span class="hint">${tip}</span>`; C.draw();
    };
    C.draw();
  };

  /* ===== 9-1 أرجل الشرائح ===== */
  W.pinout = (host) => {
    const CH = {
      '555': ['NE555 مؤقّت', ['GND أرضي', 'TRIG قدح (يبدأ النبضة إذا نزل تحت ⅓ Vcc)', 'OUT مخرج', 'RESET إعادة (صِلها بـ Vcc إن لم تستعملها)', 'CTRL تحكم (مكثف 10nF للأرضي)', 'THR عتبة (تنهي النبضة فوق ⅔ Vcc)', 'DIS تفريغ (يُفرغ مكثف التوقيت)', 'VCC تغذية 4.5–15V']],
      '74HC00': ['أربع بوابات NAND', ['1A', '1B', '1Y', '2A', '2B', '2Y', 'GND', '3Y', '3A', '3B', '4Y', '4A', '4B', 'VCC']],
      '74HC04': ['ست عواكس NOT', ['1A', '1Y', '2A', '2Y', '3A', '3Y', 'GND', '4Y', '4A', '5Y', '5A', '6Y', '6A', 'VCC']],
      '74HC08': ['أربع بوابات AND', ['1A', '1B', '1Y', '2A', '2B', '2Y', 'GND', '3Y', '3A', '3B', '4Y', '4A', '4B', 'VCC']],
      '74HC02': ['أربع بوابات NOR (ترتيب مختلف!)', ['1Y', '1A', '1B', '2Y', '2A', '2B', 'GND', '3A', '3B', '3Y', '4A', '4B', '4Y', 'VCC']],
      'LM358': ['مضخّمان عمليّان', ['OUT1 مخرج 1', 'IN1− مدخل عاكس 1', 'IN1+ مدخل غير عاكس 1', 'V− (أو GND)', 'IN2+', 'IN2−', 'OUT2', 'V+']],
      'CD4017': ['عدّاد عشري', ['Q5', 'Q1', 'Q0', 'Q2', 'Q6', 'Q7', 'Q3', 'VSS أرضي', 'Q8', 'Q4', 'Q9', 'CO مخرج الحمل', 'EN تمكين (للأرضي)', 'CLK ساعة', 'RST إعادة', 'VDD تغذية']],
      'ULN2003': ['سبع مفاتيح دارلنغتون', ['IN1', 'IN2', 'IN3', 'IN4', 'IN5', 'IN6', 'IN7', 'GND', 'COM (ثنائيات الحماية → +V الحمل)', 'OUT7', 'OUT6', 'OUT5', 'OUT4', 'OUT3', 'OUT2', 'OUT1']],
      'CD4511': ['فك ترميز BCD لـ7 قطع', ['B', 'C', 'LT اختبار (لـVDD)', 'BI إطفاء (لـVDD)', 'LE قفل (للأرضي)', 'D', 'A', 'VSS', 'e', 'd', 'c', 'b', 'a', 'g', 'f', 'VDD']],
    };
    const TO = { 'BC547': ['ترانزستور NPN (TO-92)', ['C مجمع', 'B قاعدة', 'E باعث']], '2N2222': ['ترانزستور NPN (TO-92)', ['E باعث', 'B قاعدة', 'C مجمع']], '7805': ['منظّم 5V (TO-220)', ['IN دخل', 'GND أرضي', 'OUT 5V']], 'IRLZ44N': ['موسفت N (TO-220)', ['G بوابة', 'D مصرف', 'S مصدر']] };
    host.appendChild(el('<p class="hint">في الشرائح: ابحث عن الحزّ أو النقطة، فالرجل 1 بجانبها، ثم العدّ عكس عقارب الساعة. اضغط أي رجل لتقرأ وظيفتها.</p>'));
    const s = ctl(host, `<label>القطعة <select>${Object.keys(CH).concat(Object.keys(TO)).map(k => `<option>${k}</option>`).join('')}</select></label>`);
    const C = canvas(host, 300); const o = out(host); let hit = [], selp = -1;
    const cur = () => q('select', s).value;
    C.draw = () => {
      const c = C.ctx, P = C.P, w = C.w, h = C.h, k = cur(); c.clearRect(0, 0, w, h); hit = [];
      c.font = '13px sans-serif'; c.textBaseline = 'middle';
      if (CH[k]) { const pins = CH[k][1], n = pins.length / 2, pitch = Math.min(30, (h - 70) / n), bw = 90, bh = pitch * n + 20, x0 = w / 2 - bw / 2, y0 = (h - bh) / 2 + 10;
        c.fillStyle = '#222'; c.fillRect(x0, y0, bw, bh); c.fillStyle = C.P.bg; c.beginPath(); c.arc(w / 2, y0, 10, 0, Math.PI); c.fill(); c.fillStyle = '#ccc'; c.beginPath(); c.arc(x0 + 14, y0 + 14, 4, 0, 7); c.fill();
        c.fillStyle = '#ddd'; c.textAlign = 'center'; c.save(); c.translate(w / 2, y0 + bh / 2); c.rotate(-Math.PI / 2); c.fillText(k, 0, 0); c.restore();
        pins.forEach((p, i) => { const left = i < n, row = left ? i : 2 * n - 1 - i, y = y0 + 10 + pitch * (row + 0.5), x = left ? x0 - 16 : x0 + bw;
          c.fillStyle = i === selp ? P.acc : '#aaa'; c.fillRect(x, y - 5, 16, 10); c.fillStyle = P.ink; c.textAlign = left ? 'right' : 'left'; c.fillText((i + 1) + '  ' + p.split(' ')[0], left ? x - 6 : x + 22, y); c.textAlign = 'center';
          hit.push([left ? x - 120 : x, y - pitch / 2, 136, pitch, i]); });
      } else { const pins = TO[k][1], isT = k.includes('78') || k.includes('IRL'), x0 = w / 2 - 60;
        c.fillStyle = '#222'; if (isT) { c.fillStyle = '#aaa'; c.fillRect(x0, 30, 120, 50); c.fillStyle = C.P.bg; c.beginPath(); c.arc(w / 2, 52, 10, 0, 7); c.fill(); c.fillStyle = '#222'; c.fillRect(x0, 80, 120, 90); } else { c.beginPath(); c.moveTo(x0, 160); c.lineTo(x0, 90); c.arc(w / 2, 90, 60, Math.PI, 0); c.lineTo(x0 + 120, 160); c.fill(); }
        c.fillStyle = '#ddd'; c.textAlign = 'center'; c.fillText(k, w / 2, 130);
        pins.forEach((p, i) => { const x = w / 2 + (i - 1) * 40; c.fillStyle = i === selp ? P.acc : '#aaa'; c.fillRect(x - 3, 170, 6, 80); c.fillStyle = P.ink; c.fillText(p.split(' ')[0], x, 268); hit.push([x - 18, 170, 36, 110, i]); });
        c.fillStyle = P.ink2; c.fillText('الوجه المكتوب عليه مقابلك', w / 2, 292); }
    };
    const show = () => { const k = cur(), d = CH[k] || TO[k]; o.innerHTML = `<b>${k}</b> — ${d[0]}${selp >= 0 ? `<br>الرجل <b>${selp + 1}</b>: ${esc(d[1][selp])}` : ''}`; };
    q('select', s).onchange = () => { selp = -1; C.draw(); show(); };
    C.cv.onclick = e => { const r = C.cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; const hh = hit.find(([a, b, ww, hh]) => x >= a && x <= a + ww && y >= b && y <= b + hh); if (hh) { selp = hh[4]; C.draw(); show(); } };
    C.draw(); show();
  };

  /* ===== 10-5 خريطة كارنو ===== */
  W.kmap = (host) => {
    host.appendChild(el('<p class="hint">اضغط الخانات لتغيّرها بين 0 و1 و X (لا يهم). يحسب التطبيق أبسط تعبير ويرسم المجموعات.</p>'));
    const s = ctl(host, `<label>عدد المتغيرات <select data-n><option>2</option><option selected>3</option><option>4</option></select></label><button class="pb" data-clr>امسح</button><button class="pb" data-rnd>دالة عشوائية</button>`);
    const box = el('<div class="kmap"></div>'); host.appendChild(box); const o = out(host);
    let n = 3, F = [];
    const gray = [0, 1, 3, 2], V = 'ABCD';
    const reset = () => { n = +q('[data-n]', s).value; F = Array(1 << n).fill(0); };
    function solve() {
      const ones = [], dc = []; F.forEach((v, i) => v === 1 ? ones.push(i) : v === 2 ? dc.push(i) : 0);
      if (!ones.length) return { expr: '0', groups: [] }; if (ones.length + dc.length === 1 << n) return { expr: '1', groups: [] };
      const imps = []; // جميع المكعبات (قناع، قيمة)
      for (let mask = 0; mask < 1 << n; mask++) for (let val = 0; val < 1 << n; val++) { if (val & mask) continue; let ok = true, cov = []; for (let i = 0; i < 1 << n; i++) if ((i & ~mask & ((1 << n) - 1)) === val) { if (F[i] === 0) { ok = false; break; } cov.push(i); } if (ok && cov.some(i => F[i] === 1)) imps.push({ mask, val, cov }); }
      const prime = imps.filter(a => !imps.some(b => b !== a && (a.mask & b.mask) === a.mask && b.mask !== a.mask && (a.val & ~b.mask) === b.val));
      let best = null; const P = prime.length;
      for (let k = 1; k <= P && !best; k++) { const rec = (start, pick) => { if (best) return; if (pick.length === k) { if (ones.every(i => pick.some(p => p.cov.includes(i)))) best = pick.slice(); return; } for (let j = start; j < P; j++) { pick.push(prime[j]); rec(j + 1, pick); pick.pop(); } }; rec(0, []); }
      const term = p => { let t = ''; for (let b = n - 1; b >= 0; b--) { if (p.mask >> b & 1) continue; const L = V[n - 1 - b]; t += (p.val >> b & 1) ? L : L + '̅'; } return t || '1'; };
      return { expr: best.map(term).join(' + '), groups: best };
    }
    const COL = ['#e4002b', '#1d55d6', '#0b8a4a', '#b45309', '#7d3cc8', '#0891b2', '#be185d', '#4d7c0f'];
    const draw = () => {
      const rb = n === 2 ? 1 : 2, cb = n - rb, R = 1 << rb, Cc = 1 << cb; const rv = V.slice(0, rb), cvv = V.slice(rb, n);
      const idx = (r, c) => (gray[r] << cb | gray[c]) & ((1 << n) - 1);
      const rg = rb === 1 ? [0, 1] : gray, cg = cb === 1 ? [0, 1] : gray;
      const idx2 = (r, c) => (rg[r] << cb) | cg[c];
      const sol = solve();
      let t = `<table><tr><th dir="ltr">${rv}\\${cvv}</th>${Array.from({ length: Cc }, (_, c) => `<th dir="ltr">${cg[c].toString(2).padStart(cb, '0')}</th>`).join('')}</tr>`;
      for (let r = 0; r < R; r++) { t += `<tr><th dir="ltr">${rg[r].toString(2).padStart(rb, '0')}</th>`; for (let c = 0; c < Cc; c++) { const i = idx2(r, c); const gs = sol.groups.map((g, gi) => g.cov.includes(i) ? gi : -1).filter(x => x >= 0); t += `<td data-i="${i}" style="${gs.length ? `box-shadow:${gs.map((g, j) => `inset 0 0 0 ${3 + j * 3}px ${COL[g % 8]}`).join(',')}` : ''}">${F[i] === 2 ? 'X' : F[i]}<small>m${i}</small></td>`; } t += '</tr>'; }
      box.innerHTML = t + '</table>';
      box.querySelectorAll('td').forEach(td => td.onclick = () => { const i = +td.dataset.i; F[i] = (F[i] + 1) % 3; draw(); });
      o.innerHTML = `أبسط تعبير: <b dir="ltr" style="font-size:20px">Y = ${sol.expr}</b><br><span class="hint">الخط فوق الحرف يعني NOT. كل لون مجموعة = حدّ واحد في التعبير.</span>`;
    };
    q('[data-n]', s).onchange = () => { reset(); draw(); };
    q('[data-clr]', s).onclick = () => { reset(); draw(); };
    q('[data-rnd]', s).onclick = () => { F = F.map(() => Math.random() < 0.45 ? 1 : 0); draw(); };
    reset(); F[3] = F[5] = F[7] = F[6] = 1; draw();
  };

  /* ===== 12-1 البوصلة والسلك (أورستد) ===== */
  W.compass = (host) => {
    host.appendChild(el('<p class="hint">منظر من الأعلى: السلك يخرج من الشاشة نحوك (•) أو يدخل فيها (×). البوصلات تتأثر بمجال السلك ومجال الأرض معًا. اسحب البوصلة الكبيرة.</p>'));
    const C = canvas(host, 320);
    const s = ctl(host, `<label>التيار <input type="range" min="-10" max="10" step="0.5" value="4" data-k="I"> <b></b> A</label><label class="chk"><input type="checkbox" data-k="e" checked> مجال الأرض (الشمال للأعلى)</label>`);
    const o = out(host); let I = 4, earth = true, cp = { x: 0.68, y: 0.5 }; const ang = new Map();
    s.oninput = () => { I = +q('[data-k=I]', s).value; earth = q('[data-k=e]', s).checked; q('[data-k=I]', s).nextElementSibling.textContent = I; };
    s.oninput();
    let drag = false; C.cv.style.touchAction = 'none';
    C.cv.onpointerdown = e => { drag = true; C.cv.setPointerCapture(e.pointerId); C.cv.onpointermove(e); };
    C.cv.onpointermove = e => { if (!drag) return; const r = C.cv.getBoundingClientRect(); cp = { x: Math.min(0.95, Math.max(0.05, (e.clientX - r.left) / C.w)), y: Math.min(0.92, Math.max(0.08, (e.clientY - r.top) / C.h)) }; };
    C.cv.onpointerup = () => drag = false;
    const Be = 50e-6, pxm = 0.0004; // كل بكسل = 0.4 مم
    const field = (x, y) => { const cx = C.w / 2, cy = C.h / 2, dx = x - cx, dy = y - cy, d = Math.max(1e-6, Math.hypot(dx, dy)), r = Math.max(8, d) * pxm, B = 2e-7 * I / r; // التيار الخارج نحوك: المجال عكس عقارب الساعة
      let bx = dy / d * B, by = -dx / d * B; if (earth) by -= Be; return [bx, by, Math.abs(B)]; };
    const needle = (c, x, y, a, r, P) => { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = P.acc; c.beginPath(); c.moveTo(r, 0); c.lineTo(0, -r * 0.18); c.lineTo(0, r * 0.18); c.fill(); c.fillStyle = P.ink2; c.beginPath(); c.moveTo(-r, 0); c.lineTo(0, -r * 0.18); c.lineTo(0, r * 0.18); c.fill(); c.restore(); };
    loop(host, dt => {
      const c = C.ctx, P = C.P, w = C.w, h = C.h, cx = w / 2, cy = h / 2; c.clearRect(0, 0, w, h);
      if (I) for (let r = 40; r < 200; r += 40) { c.strokeStyle = P.line; c.lineWidth = Math.min(3, Math.abs(I) / r * 30); c.beginPath(); c.arc(cx, cy, r, 0, 7); c.stroke(); }
      const pts = []; for (let k = 0; k < 8; k++) pts.push([cx + Math.cos(k * Math.PI / 4) * 70, cy + Math.sin(k * Math.PI / 4) * 70, 'k' + k]);
      pts.push([cp.x * w, cp.y * h, 'big']);
      pts.forEach(([x, y, id]) => { const [bx, by] = field(x, y); const t = Math.atan2(by, bx); let a = ang.has(id) ? ang.get(id) : t; let d = t - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; a += d * Math.min(1, dt * 6); ang.set(id, a); const R = id === 'big' ? 30 : 14;
        c.strokeStyle = P.ink; c.lineWidth = 1.5; c.fillStyle = P.bg; c.beginPath(); c.arc(x, y, R + 4, 0, 7); c.fill(); c.stroke(); needle(c, x, y, a, R, P); });
      c.fillStyle = P.ink; c.beginPath(); c.arc(cx, cy, 12, 0, 7); c.fill(); c.fillStyle = P.bg; c.font = 'bold 16px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(I > 0 ? '•' : I < 0 ? '×' : '', cx, cy + 1);
      c.fillStyle = P.ink2; c.font = '12px sans-serif'; c.fillText('N ↑', 20, 16);
      const [, , B] = field(cp.x * w, cp.y * h); const r = Math.hypot(cp.x * w - cx, cp.y * h - cy) * pxm;
      o.innerHTML = `عند البوصلة الكبيرة: البعد <b>${(r * 100).toFixed(1)} cm</b> — مجال السلك <b>${fmt(B, 'T')}</b> مقابل مجال الأرض ~50 µT. ${B > Be ? 'السلك أقوى: الإبرة تتبع دائرة حول السلك.' : 'الأرض أقوى: الإبرة تنحرف قليلًا فقط.'}<br><span class="hint">B = 2×10⁻⁷ · I / r. قاعدة اليد اليمنى: الإبهام مع التيار، والأصابع تلتف مع المجال. اعكس التيار تنعكس الإبر.</span>`;
    });
  };

  /* ===== 12-2 فاراداي: مغناطيس وملف ===== */
  W.faraday = (host) => {
    host.appendChild(el('<p class="hint">حرّك المغناطيس داخل الملف وخارجه (اسحبه أفقيًا) أو شغّل الحركة التلقائية. الجهد يظهر فقط أثناء الحركة.</p>'));
    const C = canvas(host, 300);
    const s = ctl(host, `<label>عدد اللفات <input type="range" min="10" max="1000" step="10" value="200" data-k="N"> <b></b></label><label>قوة المغناطيس <input type="range" min="0.1" max="1" step="0.05" value="0.4" data-k="B"> <b></b> T</label><label class="chk"><input type="checkbox" data-k="auto"> حركة تلقائية</label><label>سرعة الحركة <input type="range" min="0.2" max="5" step="0.1" value="1" data-k="f"> <b></b> Hz</label>`);
    const o = out(host); const g = k => { const i = q(`[data-k=${k}]`, s); return i.type === 'checkbox' ? i.checked : +i.value; };
    s.oninput = () => s.querySelectorAll('input[type=range]').forEach(i => i.nextElementSibling.textContent = i.value); s.oninput();
    let mx = 0.15, pmx = 0.15, t = 0, drag = false, ph = 0, peak = 0; const hist = [];
    C.cv.style.touchAction = 'none';
    C.cv.onpointerdown = e => { drag = true; q('[data-k=auto]', s).checked = false; C.cv.setPointerCapture(e.pointerId); C.cv.onpointermove(e); };
    C.cv.onpointermove = e => { if (!drag) return; const r = C.cv.getBoundingClientRect(); mx = Math.min(0.9, Math.max(0.05, (e.clientX - r.left) / C.w)); };
    C.cv.onpointerup = () => drag = false;
    const flux = x => { const d = (x - 0.6) / 0.12; return 1 / (1 + d * d); }; // نسبة الفيض في الملف
    loop(host, dt => {
      if (!dt) return; t += dt; if (g('auto')) { ph += dt * g('f') * 2 * Math.PI; mx = 0.45 + 0.3 * Math.sin(ph); }
      const A = 4e-4, emf = -g('N') * g('B') * A * (flux(mx) - flux(pmx)) / dt; pmx = mx;
      hist.push(emf); if (hist.length > 300) hist.shift(); peak = Math.max(Math.abs(emf), peak * 0.995);
      const c = C.ctx, P = C.P, w = C.w, h = C.h; c.clearRect(0, 0, w, h);
      const cx = 0.6 * w, cy = 90; c.strokeStyle = '#c87533'; c.lineWidth = 3; const turns = Math.min(30, 4 + g('N') / 40);
      for (let i = 0; i < turns; i++) { const x = cx - 60 + i * 120 / turns; c.beginPath(); c.ellipse(x, cy, 6, 40, 0, 0, 7); c.stroke(); }
      const mxp = mx * w; c.fillStyle = P.acc; c.fillRect(mxp - 50, cy - 14, 50, 28); c.fillStyle = P.acc2; c.fillRect(mxp, cy - 14, 50, 28); c.fillStyle = '#fff'; c.font = 'bold 15px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('N', mxp - 25, cy); c.fillText('S', mxp + 25, cy);
      // الغلفانومتر
      const gx = 90, gy = 120, ga = Math.max(-1, Math.min(1, emf / Math.max(0.05, peak || 0.05))) * 1.1; c.strokeStyle = P.ink; c.lineWidth = 2; c.beginPath(); c.arc(gx, gy, 50, Math.PI, 0); c.stroke(); c.strokeStyle = P.acc; c.beginPath(); c.moveTo(gx, gy); c.lineTo(gx + 46 * Math.sin(ga), gy - 46 * Math.cos(ga)); c.stroke(); c.fillStyle = P.ink2; c.font = '12px sans-serif'; c.fillText('0', gx, gy - 58);
      // الرسم
      const y0 = 230, sc = 55 / Math.max(0.05, peak || 0.05); c.strokeStyle = P.line; c.lineWidth = 1; c.beginPath(); c.moveTo(0, y0); c.lineTo(w, y0); c.stroke(); c.strokeStyle = P.ok; c.lineWidth = 2; c.beginPath(); hist.forEach((v, i) => { const x = w - (hist.length - i) * w / 300, y = y0 - v * sc; i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.stroke();
      c.fillStyle = P.ink2; c.textAlign = 'right'; c.fillText('الجهد المتولّد عبر الزمن', w - 6, y0 - 62);
      if ((t * 10 | 0) % 2 === 0) o.innerHTML = `الجهد الآن: <b>${fmt(emf, 'V')}</b> — أقصى قيمة: <b>${fmt(peak, 'V')}</b><br><span class="hint">ε = −N · ΔΦ/Δt: ضاعف اللفات أو السرعة يتضاعف الجهد. المغناطيس الساكن لا يولّد شيئًا مهما كان قويًا. الدخول والخروج يعطيان إشارتين معاكستين.</span>`;
    });
  };

  /* ===== 13-2 تركيب الموجة من التوافقيات ===== */
  W.harmonics = (host) => {
    host.appendChild(el('<p class="hint">كل موجة دورية = مجموع جيبيات: الأساسي وتوافقياته. زِد عددها وراقب كيف يقترب المجموع (الأخضر) من الشكل المطلوب (الرمادي).</p>'));
    const C = canvas(host, 320);
    const s = ctl(host, `<label>الشكل <select data-k="w"><option value="sq">مربعة</option><option value="tri">مثلثية</option><option value="saw">سن المنشار</option></select></label><label>عدد التوافقيات <input type="range" min="1" max="40" value="3" data-k="n"> <b></b></label><label class="chk"><input type="checkbox" data-k="each" checked> أظهر كل توافقية</label>`);
    const o = out(host);
    const coef = (w, k) => w === 'sq' ? (k % 2 ? 4 / (Math.PI * k) : 0) : w === 'tri' ? (k % 2 ? 8 / (Math.PI * Math.PI * k * k) * ((k - 1) / 2 % 2 ? -1 : 1) : 0) : 2 / (Math.PI * k) * (k % 2 ? 1 : -1);
    const ideal = (w, x) => { const p = ((x % 1) + 1) % 1; return w === 'sq' ? (p < 0.5 ? 1 : -1) : w === 'tri' ? (p < 0.25 ? 4 * p : p < 0.75 ? 2 - 4 * p : 4 * p - 4) : (p < 0.5 ? 2 * p : 2 * p - 2); };
    C.draw = () => {
      const w = q('[data-k=w]', s).value, n = +q('[data-k=n]', s).value, each = q('[data-k=each]', s).checked; q('[data-k=n]', s).nextElementSibling.textContent = n;
      const c = C.ctx, P = C.P, W_ = C.w, h = C.h, y0 = 110, A = 70, sx = x => 10 + x / 2 * (W_ - 20); c.clearRect(0, 0, W_, h);
      c.strokeStyle = P.line; c.lineWidth = 1; c.beginPath(); c.moveTo(0, y0); c.lineTo(W_, y0); c.stroke();
      c.strokeStyle = P.ink2; c.lineWidth = 1.5; c.setLineDash([5, 4]); c.beginPath(); for (let i = 0; i <= 600; i++) { const x = i / 300, y = y0 - A * ideal(w, x); i ? c.lineTo(sx(x), y) : c.moveTo(sx(x), y); } c.stroke(); c.setLineDash([]);
      const used = []; for (let k = 1; k <= 60 && used.length < n; k++) if (coef(w, k)) used.push(k);
      if (each && used.length <= 12) used.forEach((k, j) => { c.strokeStyle = `hsla(${200 + j * 25},70%,55%,.55)`; c.lineWidth = 1; c.beginPath(); for (let i = 0; i <= 600; i++) { const x = i / 300, y = y0 - A * coef(w, k) * Math.sin(2 * Math.PI * k * x); i ? c.lineTo(sx(x), y) : c.moveTo(sx(x), y); } c.stroke(); });
      c.strokeStyle = P.ok; c.lineWidth = 2.5; c.beginPath(); for (let i = 0; i <= 900; i++) { const x = i / 450; let y = 0; used.forEach(k => y += coef(w, k) * Math.sin(2 * Math.PI * k * x)); i ? c.lineTo(sx(x), y0 - A * y) : c.moveTo(sx(x), y0 - A * y); } c.stroke();
      // الطيف
      const by = h - 20, bw = Math.max(4, (W_ - 40) / 42); c.fillStyle = P.ink2; c.font = '12px sans-serif'; c.textAlign = 'right'; c.fillText('الطيف: ارتفاع كل عمود = سعة التوافقية', W_ - 10, by - 92);
      for (let k = 1; k <= 40; k++) { const a = Math.abs(coef(w, k)); const on = used.includes(k); c.fillStyle = on ? P.acc2 : P.line; const x = W_ - 20 - k * bw; c.fillRect(x, by - a * 70, bw - 2, a * 70); if (k <= 9 || k % 5 === 0) { c.fillStyle = P.ink2; c.textAlign = 'center'; c.fillText(k, x + bw / 2 - 1, by + 12); } }
      o.innerHTML = `${{ sq: 'المربعة: توافقيات فردية فقط (1، 3، 5…) سعتها 1/k — تتناقص ببطء، لذا حوافها الحادة تحتاج ترددات عالية كثيرة.', tri: 'المثلثية: توافقيات فردية سعتها 1/k² — تتناقص بسرعة، فهي قريبة من الجيبية.', saw: 'سن المنشار: كل التوافقيات (زوجية وفردية) سعتها 1/k.' }[w]}<br><span class="hint">لاحظ «القفزة» عند الحواف في المربعة: لا تختفي مهما زدت (ظاهرة غيبس).</span>`;
    };
    s.oninput = C.draw; C.draw();
  };

  window.EL = window.EL || {};
  EL.widgets = W;
})();
