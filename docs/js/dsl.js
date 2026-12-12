/* صيغة الوصف النصي للدارات (netlist) — يكتبها المعلّم والدروس
   سطر لكل قطعة:  المعرّف النوع x,y x,y مفتاح=قيمة ...
   قطعة بطرفين: نقطتا الطرفين. قطعة متعددة الأطراف: نقطة واحدة و r=0..3 (تدوير) f=1 (قلب)
   w x,y x,y x,y...  أسلاك متصلة   |  g x,y  أرضي
   @sim speed=1 dt=1u   @dmm mode=V red=x,y black=x,y   @scope ch1=x,y ch2=x,y tdiv=1m vdiv=1 trig=0
   @ctl R1.R 100 10k log label="المقاومة" unit=Ω     @hide  (إخفاء الملصقات) */
'use strict';
(function () {
const isNum = s => /^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?[pnuµmkKMG]?$/.test(s) || /^\d+[pnuµmkKMGR]\d+$/.test(s);
const val = s => { if (s[0] === '"') return s.slice(1, -1); return isNum(s) ? EL.num(s) : s; };
const pt = s => s.split(',').map(Number);
const isPt = s => /^-?\d+(\.\d+)?,-?\d+(\.\d+)?$/.test(s);
function toks(line) { return line.match(/"[^"]*"|\S+/g) || []; }
function kv(t) { const i = t.indexOf('='); return i > 0 ? [t.slice(0, i), val(t.slice(i + 1))] : null; }

EL.parseNet = function (src) {
  const c = { parts: [], meters: {}, sim: {}, controls: [] };
  const lines = String(src).split(/\n|;/);
  for (let raw of lines) {
    const line = raw.replace(/#.*$/, '').trim(); if (!line) continue;
    const t = toks(line);
    if (t[0] === '@sim') { for (const x of t.slice(1)) { const p = kv(x); if (p) c.sim[p[0]] = p[1]; } continue; }
    if (t[0] === '@hide') { c.hideLabels = true; continue; }
    if (t[0] === '@dmm') { const d = c.meters.dmm = {}; for (const x of t.slice(1)) { const p = kv(x); if (p) d[p[0]] = typeof p[1] === 'string' && isPt(p[1]) ? pt(p[1]) : p[1]; else if (!x.includes('=')) d.mode = x; } continue; }
    if (t[0] === '@scope') { const d = c.meters.scope = {}; for (const x of t.slice(1)) { const p = kv(x); if (p) d[p[0]] = typeof p[1] === 'string' && isPt(p[1]) ? pt(p[1]) : p[1]; } continue; }
    if (t[0] === '@ctl') { const o = { p: t[1], min: val(t[2]), max: val(t[3]) }; for (const x of t.slice(4)) { if (x === 'log') o.log = true; else { const p = kv(x); if (p) o[p[0]] = p[1]; } } if (!o.label) o.label = t[1]; c.controls.push(o); continue; }
    if (t[0] === 'w') { const ps = t.slice(1).filter(isPt).map(pt); for (let i = 0; i + 1 < ps.length; i++) c.parts.push({ t: 'w', a: ps[i], b: ps[i + 1] }); continue; }
    if (t[0] === 'g') { const [x, y] = pt(t[1]); c.parts.push({ t: 'g', x, y, r: 0 }); continue; }
    const id = t[0], type = t[1], s = EL.parts[type];
    if (!s) { console.warn('نوع غير معروف', type, line); continue; }
    const p = { id, t: type };
    let i = 2;
    if (s.two) { p.a = pt(t[2]); p.b = pt(t[3]); i = 4; }
    else { const [x, y] = pt(t[2]); p.x = x; p.y = y; p.r = 0; i = 3; }
    for (const x of t.slice(i)) { const q = kv(x); if (q) p[q[0]] = q[1]; }
    c.parts.push(p);
  }
  if (!c.controls.length) delete c.controls;
  return c;
};
const fv = v => typeof v === 'number' ? (Math.abs(v) >= 1e3 || (Math.abs(v) < 1e-2 && v !== 0) ? EL.fmt(v, '').replace(' ', '').replace('µ', 'u') : String(+v.toPrecision(6))) : (/\s/.test(v) ? `"${v}"` : String(v));
EL.toNet = function (c) {
  const L = [];
  for (const p of c.parts) {
    const s = EL.parts[p.t]; if (!s) continue;
    if (p.t === 'w') { L.push(`w ${p.a} ${p.b}`); continue; }
    if (p.t === 'g') { L.push(`g ${p.x},${p.y}`); continue; }
    let l = `${p.id} ${p.t} ` + (s.two ? `${p.a} ${p.b}` : `${p.x},${p.y}` + (p.r ? ` r=${p.r}` : '') + (p.f ? ' f=1' : ''));
    for (const pr of s.props || []) { const k = pr[0]; if (p[k] !== undefined && p[k] !== pr[3] && !(k === 'on' && !+p[k] && !+pr[3])) l += ` ${k}=${fv(p[k])}`; }
    L.push(l);
  }
  const m = c.meters || {};
  if (m.dmm && (m.dmm.red || m.dmm.black)) L.push(`@dmm mode=${m.dmm.mode || 'V'}` + (m.dmm.red ? ` red=${m.dmm.red}` : '') + (m.dmm.black ? ` black=${m.dmm.black}` : ''));
  if (m.scope && (m.scope.ch1 || m.scope.ch2)) L.push('@scope' + (m.scope.ch1 ? ` ch1=${m.scope.ch1}` : '') + (m.scope.ch2 ? ` ch2=${m.scope.ch2}` : ''));
  if (c.sim && (c.sim.speed && c.sim.speed !== 1 || c.sim.dt)) L.push('@sim' + (c.sim.speed ? ` speed=${fv(c.sim.speed)}` : '') + (c.sim.dt ? ` dt=${fv(c.sim.dt)}` : ''));
  return L.join('\n');
};
EL.NET_GUIDE = `صيغة الدارات (netlist) لمختبر الإلكترونيات:
- سطر لكل قطعة: <المعرّف> <النوع> <نقاط> [مفتاح=قيمة ...]. الإحداثيات أعداد صحيحة على شبكة (x يمينًا، y للأسفل).
- قطع بطرفين تأخذ نقطتين a b: res R= Pmax= | cap C= pol=1 (كهرلي، a هو +) Vr= | ind L= Rw= | bat V= r= cap=(mAh) chem=alk|nimh|li (a سالب، b موجب) | dc V= Ilim= | ac wave=sine|square|tri|saw|pulse|am f= amp= off= duty= fm= m= r= (a المشترك، b الخرج) | dio model=1N4148|1N4007|1N4001|1N5819|1N34A|zener Vz= (a مصعد، b مهبط) | led color=red|green|blue|yellow|orange|white (a مصعد) | sw on=0|1 | push nc=0|1 | lamp Vr= Pr= | fuse Ir= | motor R= k= J= Tl= shaft= | spk R= | buzz | mic lvl= f= | ldr lux=0..1 | ntc R25= B= T= | soil wet=0..1 | body R= | neon Vs= Vm= | amm | vm.
- قطع متعددة الأطراف تأخذ نقطة واحدة x,y مع r=0..3 للتدوير 90° و f=1 للقلب. مواقع الأطراف عند r=0 نسبةً إلى (x,y):
  npn/pnp: B(0,0) C(2,-2) E(2,2) [في pnp: C(2,2) E(2,-2)] model=BC547|BC557|2N2222|2N3904|2N2907|BC337|TIP31 hfe=
  nmos/pmos: G(0,0) D(2,-2) S(2,2) [في pmos: D(2,2) S(2,-2)] model=IRLZ44N|IRFZ44N|2N7000|AO3400|IRF9540
  pot: A(0,0) B(4,0) W(2,-2) R= pos=0..1 | spdt: COM(0,0) T1(4,-2) T2(4,2) on=0|1 | dpdt: COM1(0,0) T1(4,-2) T2(4,2) COM2(0,6) T3(4,4) T4(4,8)
  relay: C1(0,0) C2(0,6) COM(4,3) NC(8,1) NO(8,5) Vn= R= | xfmr: P1(0,0) P2(0,4) S1(4,0) S2(4,4) L1= n=(ثانوي/ابتدائي)
  opamp: −(0,-2) +(0,2) OUT(6,0) model=TL072|LM358|ideal vp= vn= (جهدا التغذية)
  u555: GND(3,10) TRIG(-2,6) OUT(8,4) RESET(4,-2) CV(8,6) THR(-2,4) DIS(-2,2) VCC(2,-2) type=NE555|CMOS
  بوابات (تغذية 5V ضمنية): not/buf/schmitt: A(0,0) Y(5,0) | and/or/nand/nor/xor/xnor: A(0,-1) B(0,1) Y(5,0) | and3/or3/nand3/nor3: (0,-2)(0,0)(0,2) Y(5,0)
  dff: D(0,0) CLK(0,2) Q(6,0) Q̅(6,2) PRE(3,-2) CLR(3,4) | jkff: J(0,0) CLK(0,2) K(0,4) Q(6,0) Q̅(6,4) | cnt: CLK(0,0) RST(0,2) Q0..Q3(6,0/2/4/6) mod=16|10 edge=rise|fall
  c4017: CLK(0,0) RST(0,2) EN(0,4) CO(0,8) Q0..Q9(6,0..18 كل 2) | dec7 (4511): A..D(0,0/2/4/6) a..g(6,0..12 كل 2) | seg7: a..g(0,0..12 كل 2) COM(4,14)
  uln: IN1..4(0,0..6) OUT1..4(6,0..6) GND(3,8) | stepper: A..D(0,0..6) COM(6,3) | servo: SIG(0,0) GND(0,2)
  نقطة واحدة: g x,y (أرضي) | vcc V= (خط تغذية) | lsw on= (مدخل منطقي 0/5V) | clk f= (نبضات 5V) | probe (مجسّ منطقي)
  reg (7805): IN(0,0) GND(3,3) OUT(6,0) Vo= Vdo= Imax= | pico: GP2..GP5(0,0/2/4/6) GP14(0,8) GP15(0,10) GP16(8,0) GP17(8,2) GP26(8,4) GP27(8,6) 3V3(8,8) GND(8,10) — البرنامج يُرسل في حقل code منفصل (MicroPython أو Arduino)
- w x,y x,y ... أسلاك متصلة بالترتيب. الأطراف تتصل إذا تطابقت نقاطها أو وقعت نقطة على سلك.
- @dmm mode=V|Vac|A|Aac|R|D|C red=x,y black=x,y — @scope ch1=x,y ch2=x,y tdiv=1m vdiv=1 trig=0 — @sim speed=1 (ثوانٍ محاكاة لكل ثانية) dt=10u
- @ctl R1.R 100 10k log label="..." unit=Ω — منزلق يتحكّم بخاصية قطعة.
- القيم تقبل البادئات: 4.7k 100n 10u 2M 4k7.
مثال (بطارية ومقاوم وLED):
B1 bat 0,8 0,0 V=9
R1 res 0,0 8,0 R=470
D1 led 8,0 8,8 color=red
w 8,8 0,8
@dmm mode=V red=8,0 black=8,8
@ctl R1.R 100 10k log label="المقاوم" unit=Ω`;
})();
