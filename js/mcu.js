/* متحكّم دقيق افتراضي (لوحة شبيهة بـ Raspberry Pi Pico) يشغّل برامج MicroPython أو Arduino مبسّطة.
   البرنامج يُحوَّل إلى دالة مولِّدة في JavaScript؛ كل sleep/delay يصبح yield بعدد الثواني. */
'use strict';
(function () {
const PINS = [['GP2', 2], ['GP3', 3], ['GP4', 4], ['GP5', 5], ['GP14', 14], ['GP15', 15], ['GP16', 16], ['GP17', 17], ['GP26', 26], ['GP27', 27], ['3V3', -1], ['GND', -2]];
const POS = [[0, 0], [0, 2], [0, 4], [0, 6], [0, 8], [0, 10], [8, 0], [8, 2], [8, 4], [8, 6], [8, 8], [8, 10]];
const IDX = {}; PINS.forEach(([n, g], k) => { if (g >= 0) IDX[g] = k; });
const VDD = 3.3, RO = 40, RPU = 50000; let LOGC = 0;
EL.MCU_PINS = PINS;

/* ---------- المترجم ---------- */
function stripComment(l, mark) {
  let q = null;
  for (let i = 0; i < l.length; i++) {
    const c = l[i];
    if (q) { if (c === '\\') i++; else if (c === q) q = null; continue; }
    if (c === '"' || c === "'") q = c;
    else if (l.startsWith(mark, i)) return l.slice(0, i);
  }
  return l;
}
function pyExpr(s, fns) {
  // f-strings → قوالب
  s = s.replace(/\bf(["'])((?:(?!\1).)*)\1/g, (m, q, b) => '`' + b.replace(/\{([^}:]+)(?::[^}]*)?\}/g, '${$1}') + '`');
  s = s.replace(/\bTrue\b/g, 'true').replace(/\bFalse\b/g, 'false').replace(/\bNone\b/g, 'null')
    .replace(/\band\b/g, '&&').replace(/\bor\b/g, '||').replace(/\bnot\s+/g, '!')
    .replace(/\/\//g, '/')
    .replace(/\b(time|utime)\.(sleep_ms|sleep_us|sleep|ticks_ms|ticks_us|ticks_diff)\b/g, '$2')
    .replace(/\bmachine\./g, '');
  // (A if C else B)
  s = s.replace(/^(.+?)\s+if\s+(.+?)\s+else\s+(.+)$/, '(($2)?($1):($3))');
  return s;
}
function compilePy(src) {
  const lines = src.replace(/\t/g, '    ').split('\n');
  const out = [], stack = [], names = new Set(), fns = new Set();
  for (const raw of lines) { const m = raw.match(/^\s*def\s+(\w+)/); if (m) fns.add(m[1]); }
  let ln = 0;
  for (const raw0 of lines) {
    ln++;
    const raw = stripComment(raw0, '#').replace(/\s+$/, '');
    if (!raw.trim()) continue;
    const ind = raw.match(/^ */)[0].length; let s = raw.trim();
    while (stack.length && ind <= stack[stack.length - 1]) { stack.pop(); out.push('}'); }
    if (/^(import|from)\s/.test(s) || /^global\s/.test(s)) continue;
    const at = `/*@${ln}*/`;
    let m;
    const block = (head) => { out.push(at + head + '{'); stack.push(ind); };
    if ((m = s.match(/^while\s+(.+):$/))) { block(`while(${pyExpr(m[1])})`); out.push('yield 0;'); continue; }
    if ((m = s.match(/^if\s+(.+):$/))) { block(`if(${pyExpr(m[1])})`); continue; }
    if ((m = s.match(/^elif\s+(.+):$/))) { if (out[out.length - 1] === '}') out.pop(); out.push(`}else if(${pyExpr(m[1])}){`); stack.push(ind); continue; }
    if (/^else\s*:$/.test(s)) { if (out[out.length - 1] === '}') out.pop(); out.push('}else{'); stack.push(ind); continue; }
    if ((m = s.match(/^for\s+(\w+)\s+in\s+(.+):$/))) { names.add(m[1]); block(`for(${m[1]} of ${pyExpr(m[2])})`); out.push('yield 0;'); continue; }
    if ((m = s.match(/^def\s+(\w+)\s*\(([^)]*)\)\s*:$/))) { block(`function* ${m[1]}(${m[2]})`); continue; }
    if (s === 'pass') { out.push(';'); continue; }
    if (/^try\s*:$/.test(s)) { block('try'); continue; }
    if ((m = s.match(/^except.*:$/))) { if (out[out.length - 1] === '}') out.pop(); out.push('}catch(__e){'); stack.push(ind); continue; }
    if ((m = s.match(/^return\b\s*(.*)$/))) { out.push(at + 'return ' + (m[1] ? pyExpr(m[1]) : '') + ';'); continue; }
    // استدعاء دالة معرّفة من المستخدم
    if ((m = s.match(/^(?:(\w+)\s*=\s*)?(\w+)\((.*)\)$/)) && fns.has(m[2])) { if (m[1]) names.add(m[1]); out.push(at + (m[1] ? m[1] + '=' : '') + `(yield* ${m[2]}(${pyExpr(m[3])}));`); continue; }
    if ((m = s.match(/^(\w+)\s*([+\-*/%]?=)(?!=)\s*(.+)$/))) { names.add(m[1]); out.push(at + `${m[1]}${m[2]}${pyExpr(m[3])};`); continue; }
    if ((m = s.match(/^(\w+)\s*,\s*(\w+)\s*=\s*(.+)$/))) { names.add(m[1]); names.add(m[2]); out.push(at + `[${m[1]},${m[2]}]=[${pyExpr(m[3])}];`); continue; }
    if ((m = s.match(/^(sleep|sleep_ms|sleep_us)\s*\((.+)\)$/)) || (m = s.match(/^(?:time|utime)\.(sleep|sleep_ms|sleep_us)\s*\((.+)\)$/))) {
      const k = m[1] === 'sleep' ? 1 : m[1] === 'sleep_ms' ? 1e-3 : 1e-6; out.push(at + `yield (${pyExpr(m[2])})*${k};`); continue;
    }
    out.push(at + pyExpr(s) + ';');
  }
  while (stack.length) { stack.pop(); out.push('}'); }
  return (names.size ? 'let ' + [...names].filter(n => !fns.has(n)).join(',') + ';\n' : '') + out.join('\n');
}
function compileC(src) {
  let s = src.split('\n').map(l => stripComment(l, '//')).join('\n');
  s = s.replace(/#\s*(include|define)[^\n]*/g, '');
  s = s.replace(/\b(?:unsigned\s+)?(?:int|long|float|double|bool|byte|char|String|uint8_t|uint16_t|uint32_t)\s+(\w+)\s*\[\s*\d*\s*\]\s*=\s*\{([^}]*)\}/g, 'let $1=[$2]');
  s = s.replace(/\bvoid\s+(\w+)\s*\(\s*\)/g, 'function* $1()');
  s = s.replace(/\b(?:const\s+)?(?:unsigned\s+)?(?:int|long|float|double|bool|boolean|byte|char|String|uint8_t|uint16_t|uint32_t)\s+(\w+)\s*\(([^)]*)\)\s*\{/g, (m, n, a) => `function* ${n}(${a.replace(/\b(?:const\s+)?(?:unsigned\s+)?(?:int|long|float|double|bool|byte|char|String)\s+/g, '')}){`);
  s = s.replace(/\b(?:const\s+)?(?:unsigned\s+)?(?:int|long|float|double|bool|boolean|byte|char|String|uint8_t|uint16_t|uint32_t)\s+(?=\w)/g, 'let ');
  s = s.replace(/\bdelay\s*\(([^;]+)\)\s*;/g, 'yield ($1)/1000;').replace(/\bdelayMicroseconds\s*\(([^;]+)\)\s*;/g, 'yield ($1)/1e6;');
  s = s.replace(/\bwhile\s*\(([^)]*)\)\s*\{/g, 'while($1){yield 0;').replace(/\bfor\s*\(([^)]*)\)\s*\{/g, 'for($1){yield 0;');
  s = s.replace(/\bSerial\.(println|print)\s*\(/g, '__print(').replace(/\bSerial\.begin\s*\([^)]*\)\s*;/g, '');
  s = s.replace(/\bHIGH\b/g, '1').replace(/\bLOW\b/g, '0');
  return s + '\nyield* setup(); while(true){ yield* loop(); yield 0; }';
}

function makeEnv(st) {
  const pin = n => { if (n === 'LED') return 'LED'; return +n; };
  const P = function (n, mode, pull) {
    const g = pin(n && n.__pin !== undefined ? n.__pin : n);
    if (mode !== undefined) setMode(g, mode === 1 ? 'out' : pull === 1 ? 'pu' : pull === 2 ? 'pd' : 'in');
    const o = { __pin: g,
      value(v) { if (v === undefined) return readD(g); writeD(g, v); },
      on() { writeD(g, 1); }, off() { writeD(g, 0); }, high() { writeD(g, 1); }, low() { writeD(g, 0); },
      toggle() { writeD(g, st.out[g] ? 0 : 1); }, init(m, p) { setMode(g, m === 1 ? 'out' : p === 1 ? 'pu' : p === 2 ? 'pd' : 'in'); } };
    return o;
  };
  P.OUT = 1; P.IN = 0; P.PULL_UP = 1; P.PULL_DOWN = 2;
  const chk = g => { if (g !== 'LED' && IDX[g] === undefined) throw new Error(`الطرف GP${g} غير موجود على هذه اللوحة. الأطراف المتاحة: GP2–5 و GP14–17 و GP26–27`); };
  const setMode = (g, m) => { chk(g); st.mode[g] = m; if (m === 'out' && st.out[g] === undefined) st.out[g] = 0; st.dirty = 1; };
  const writeD = (g, v) => { chk(g); if (st.mode[g] !== 'out' && st.mode[g] !== 'pwm') st.mode[g] = 'out'; st.mode[g] = 'out'; st.out[g] = v ? 1 : 0; st.dirty = 1; };
  const readD = g => { if (g === 'LED') return st.out.LED || 0; chk(g); if (st.mode[g] === 'out') return st.out[g]; return (st.vin[g] || 0) > 1.6 ? 1 : 0; };
  const ADC = function (n) {
    const g = n && n.__pin !== undefined ? n.__pin : +n;
    if (![26, 27].includes(g) && !(g >= 0 && g <= 1)) throw new Error('المحوّل التماثلي–الرقمي متاح على GP26 و GP27 فقط');
    const gg = g <= 1 ? 26 + g : g; st.mode[gg] = 'adc';
    return { read_u16() { const v = Math.max(0, Math.min(VDD, st.vin[gg] || 0)); return Math.round(v / VDD * 4095 + (Math.random() - 0.5) * 3) * 16 & 0xfff0; } };
  };
  const PWM = function (pn, freq, duty_u16) {
    const g = pn.__pin; chk(g); st.mode[g] = 'pwm'; st.pwm[g] = { f: freq || 1000, d: (duty_u16 || 0) / 65535 }; st.dirty = 1;
    return { freq(f) { if (f === undefined) return st.pwm[g].f; st.pwm[g].f = f; }, duty_u16(d) { if (d === undefined) return Math.round(st.pwm[g].d * 65535); st.pwm[g].d = Math.max(0, Math.min(1, d / 65535)); },
      duty_ns(ns) { st.pwm[g].d = Math.max(0, Math.min(1, ns * 1e-9 * st.pwm[g].f)); }, deinit() { st.mode[g] = 'in'; st.dirty = 1; } };
  };
  const print = (...a) => { st.log.push(a.map(x => typeof x === 'number' ? (Number.isInteger(x) ? x : +x.toFixed(4)) : String(x)).join(' ')); if (st.log.length > 300) st.log.splice(0, 100); st.logv = (st.logv || 0) + 1; };
  const ms = () => Math.floor(st.t * 1000);
  // Arduino
  const A = {
    OUTPUT: 1, INPUT: 0, INPUT_PULLUP: 2, A0: 26, A1: 27,
    pinMode(n, m) { setMode(+n, m === 1 ? 'out' : m === 2 ? 'pu' : 'in'); },
    digitalWrite(n, v) { writeD(+n, v); }, digitalRead(n) { return readD(+n); },
    analogRead(n) { const g = n < 2 ? 26 + n : n; st.mode[g] = 'adc'; return Math.round(Math.max(0, Math.min(VDD, st.vin[g] || 0)) / VDD * 1023); },
    analogWrite(n, v) { chk(+n); st.mode[+n] = 'pwm'; st.pwm[+n] = { f: 490, d: Math.max(0, Math.min(255, v)) / 255 }; st.dirty = 1; },
    millis: ms, micros: () => Math.floor(st.t * 1e6), map: (x, a, b, c, d) => (x - a) * (d - c) / (b - a) + c, constrain: (x, a, b) => Math.max(a, Math.min(b, x)),
    tone(n, f) { chk(+n); st.mode[+n] = 'pwm'; st.pwm[+n] = { f, d: 0.5 }; st.dirty = 1; }, noTone(n) { st.mode[+n] = 'out'; st.out[+n] = 0; st.dirty = 1; },
  };
  return Object.assign({
    Pin: P, ADC, PWM, __print: print, print,
    range: (a, b, s) => { if (b === undefined) { b = a; a = 0; } s = s || 1; const r = []; for (let i = a; s > 0 ? i < b : i > b; i += s) r.push(i); return r; },
    ticks_ms: ms, ticks_us: () => Math.floor(st.t * 1e6), ticks_diff: (a, b) => a - b,
    int: x => typeof x === 'string' ? parseInt(x) : Math.trunc(x), float: x => +x, str: x => String(x), round: (x, n) => n ? +x.toFixed(n) : Math.round(x), abs: Math.abs, min: Math.min, max: Math.max, len: x => x.length,
    Math, math: { log: Math.log, log10: Math.log10, sqrt: Math.sqrt, exp: Math.exp, pow: Math.pow, sin: Math.sin, cos: Math.cos, tan: Math.tan, atan2: Math.atan2, floor: Math.floor, ceil: Math.ceil, pi: Math.PI, e: Math.E, fabs: Math.abs },
  }, A);
}
function compile(src, st) {
  const isC = /\bvoid\s+(setup|loop)\s*\(/.test(src);
  const body = isC ? compileC(src) : compilePy(src);
  const env = makeEnv(st);
  const keys = Object.keys(env);
  const mk = new Function(...keys, 'return function* __main(){\n' + body + '\n}');
  return { gen: mk(...keys.map(k => env[k]))(), isC };
}
EL.mcuCompile = (src) => { const st = { mode: {}, out: {}, pwm: {}, vin: {}, log: [], t: 0 }; return compile(src, st); };

/* ---------- القطعة ---------- */
const DEMO = `from machine import Pin
import time
led = Pin(15, Pin.OUT)
while True:
    led.toggle()
    time.sleep(0.5)`;
EL.def('pico', { pins: POS, name: 'متحكّم دقيق (لوحة Pico)', cat: 'دوائر متكاملة', props: [],
  init(e) {
    const st = e.st; st.mode = {}; st.out = {}; st.pwm = {}; st.lvl = {}; st.vin = {}; st.log = []; st.wake = 0; st.t = 0; st.err = null; st.done = false; st.logv = ++LOGC;
    try { st.prog = compile(e.p.code || DEMO, st); } catch (er) { st.err = 'خطأ في كتابة البرنامج: ' + er.message; st.prog = null; }
  },
  stamp(e, S) {
    const st = e.st, n = e.n, gnd = n[11];
    S.NV(gnd, n[10], VDD, 0.5);
    for (const [name, g] of PINS) {
      if (g < 0) continue;
      const k = IDX[g], m = st.mode[g];
      if (m === 'out') S.NV(gnd, n[k], VDD * (st.out[g] || 0), RO);
      else if (m === 'pwm') {
        const pw = st.pwm[g], per = 1 / pw.f;
        const lvl = per > 8 * S.dt ? (((S.t + S.dt) % per) / per < pw.d ? 1 : 0) : pw.d; st.lvl[g] = lvl;
        S.NV(gnd, n[k], VDD * lvl, RO);
      } else if (m === 'pu') S.G(n[k], n[10], 1 / RPU);
      else if (m === 'pd') S.G(n[k], gnd, 1 / RPU);
      else S.G(n[k], gnd, 1e-9);
    }
  },
  post(e, S) {
    const st = e.st, n = e.n, gnd = n[11];
    st.t = S.t;
    for (const [name, g] of PINS) if (g >= 0) st.vin[g] = S.v(n[IDX[g]]) - S.v(gnd);
    e.I = new Array(12).fill(0);
    for (const [name, g] of PINS) { if (g < 0) continue; const k = IDX[g]; if (st.mode[g] === 'out' || st.mode[g] === 'pwm') { const i = (S.v(n[k]) - S.v(gnd)) / RO - VDD * (st.mode[g] === 'out' ? (st.out[g] || 0) : (st.lvl[g] || 0)) / RO; e.I[k] = i; if (Math.abs(i) > 0.025) S.warn[e.p.id + ':i' + g] = { id: e.p.id, msg: `الطرف GP${g} يُسحب منه ${EL.fmt(Math.abs(i), 'A')} — أكثر من الحد الآمن (~12 mA). أضف مقاومًا أو استعمل ترانزستور.` }; } }
    if (S.v(n[10]) - S.v(gnd) < 3) { }
    if (!st.prog || st.done || st.err) return;
    let guard = 0;
    while (S.t >= st.wake && guard++ < 2000) {
      let r;
      try { r = st.prog.gen.next(); } catch (er) { st.err = 'خطأ أثناء التشغيل: ' + er.message; return; }
      if (r.done) { st.done = true; return; }
      const w = +r.value || 0;
      if (w > 0) { st.wake = S.t + w; break; }
      if (guard > 50) { st.wake = S.t; break; }
    }
  } });
EL.parts.pico.defaultCode = DEMO;
(EL.pinNames = EL.pinNames || {}).pico = PINS.map(p => p[0]);

/* ---------- الرسم ---------- */
const f1 = x => Math.round(x * 10) / 10;
EL.draw.extra = EL.draw.extra || {};
EL.draw.extra.pico = (p, e) => {
  let s = '';
  POS.forEach(([x, y], k) => { const X = x * 20, Y = y * 20; s += `<line x1="${X}" y1="${Y}" x2="${x ? X - 20 : X + 20}" y2="${Y}" class="lead"/>`; });
  s += `<rect x="20" y="-24" width="120" height="248" rx="8" class="sym chip"/><rect x="66" y="-30" width="28" height="14" rx="3" class="sym"/>`;
  s += `<rect x="56" y="70" width="48" height="48" rx="4" class="sym" />`;
  PINS.forEach(([nm], k) => { const [x, y] = POS[k]; s += `<text x="${x ? 134 : 26}" y="${y * 20 + 4}" class="lbl xs" text-anchor="${x ? 'end' : 'start'}">${nm}</text>`; });
  const st = e && e.st, on = st && st.out && st.out.LED;
  s += `<circle cx="80" cy="10" r="6" class="lp ${on ? 'on' : 'off'}"/><text x="80" y="36" class="lbl xs" text-anchor="middle">LED</text>`;
  s += `<text x="80" y="140" class="lbl sm b" text-anchor="middle">Pico</text>`;
  if (st && st.err) s += `<text x="80" y="160" class="lbl xs warn" text-anchor="middle">⚠ خطأ في البرنامج</text>`;
  else if (st && st.prog) s += `<text x="80" y="160" class="lbl xs" text-anchor="middle">${st.done ? 'انتهى البرنامج' : 'يعمل ▶'}</text>`;
  return s;
};

/* ---------- تبويب البرنامج في المختبر ---------- */
EL.mcuTab = function (host, stage) {
  host.innerHTML = `<div class="mcu"><p class="hint">اكتب برنامج MicroPython (أو Arduino بـ setup/loop) ثم ارفعه إلى اللوحة. الأطراف: GP2–5، GP14–17، GP26–27 (تماثلية)، "LED" هو ضوء اللوحة.</p>
    <textarea class="code mono" rows="12" spellcheck="false" dir="ltr"></textarea>
    <div class="row"><button class="pb red up">⬆ ارفع وشغّل</button><button class="pb ghost ex">مثال: وميض</button><button class="pb ghost exc">مثال Arduino</button></div>
    <div class="err hint" style="color:var(--acc)"></div><h3>الشاشة التسلسلية (print)</h3><pre class="ser mono" dir="ltr" style="height:130px;overflow:auto;margin:0"></pre></div>`;
  const ta = host.querySelector('.code'), ser = host.querySelector('.ser'), er = host.querySelector('.err');
  const pico = () => stage.c && stage.c.parts.find(p => p.t === 'pico');
  const el = () => stage.sim && stage.sim.els && stage.sim.els.find(x => x.p === pico());
  const fill = () => { const p = pico(); ta.value = p ? (p.code || DEMO) : ''; };
  fill();
  host.querySelector('.up').onclick = () => {
    const p = pico(); if (!p) { er.textContent = 'لا يوجد متحكّم في الدارة. أضف قطعة «متحكّم دقيق» من مختبر الدوائر.'; return; }
    try { EL.mcuCompile(ta.value); } catch (x) { er.textContent = 'خطأ في كتابة البرنامج: ' + x.message; return; }
    p.code = ta.value; stage.snap && stage.snap(); stage.rebuild(true); stage.reset(); er.textContent = ''; stage.emit && stage.emit('change');
  };
  host.querySelector('.ex').onclick = () => { ta.value = DEMO; };
  host.querySelector('.exc').onclick = () => { ta.value = `void setup() {\n  pinMode(15, OUTPUT);\n}\nvoid loop() {\n  digitalWrite(15, HIGH);\n  delay(500);\n  digitalWrite(15, LOW);\n  delay(500);\n}`; };
  let lv = -1;
  stage.on('load', fill);
  stage.on('frame', () => {
    if (!host.isConnected) return;
    const e = el(); if (!e) return;
    if (e.st.err && er.textContent !== e.st.err) er.textContent = e.st.err;
    if (e.st.logv !== lv) { lv = e.st.logv; ser.textContent = e.st.log.slice(-120).join('\n'); ser.scrollTop = 1e9; }
  });
};
})();
