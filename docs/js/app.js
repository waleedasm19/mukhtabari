/* التطبيق: الصفحات والتنقّل والبيانات والمعلّم */
'use strict';
(function () {
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = EL.esc, f = EL.fmt;
const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const main = $('#main');
const LS = { get(k, d) { try { const v = localStorage.getItem('elab:' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('elab:' + k, JSON.stringify(v)); } catch (e) { } } };
const nowISO = () => new Date().toISOString();
const dateAr = s => { try { return new Date(s).toLocaleDateString('ar', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } };
const disp = s => String(s).replace(/^0-/, 'ت-');
const text = (s) => esc(s || '').replace(/\n/g, '<br>');

/* ================= البيانات ================= */
const PUBLIC = !!window.ELAB_PUBLIC; if (PUBLIC) document.documentElement.classList.add('pub');
const D = { db: null, notes: [], inbox: [], hw: [], book: [], prog: LS.get('prog', {}), set: LS.get('set', {}), ready: false, subs: [] };
EL.D = D;
async function initDB() {
  let db = null;
  try { db = !PUBLIC && window.claude && claude.use ? await claude.use('db') : null; } catch (e) { db = null; }
  if (!db) { D.ready = 'offline'; $('#conn').dataset.s = 'off'; $('#conn').title = 'غير متصل بالمعلّم — البيانات تُحفظ في هذا المتصفح فقط'; loadLocal(); rerender(); return; }
  D.db = db; $('#conn').dataset.s = 'wait';
  const tm = setTimeout(() => { $('#conn').dataset.s = 'slow'; }, 10000);
  const listen = (col, key, order = 'createdAt') => db.collection(col).orderBy(order, 'desc').limit(500).onSnapshot(s => {
    clearTimeout(tm); $('#conn').dataset.s = 'on'; $('#conn').title = 'متصل بالمعلّم';
    D[key] = s.docs.map(d => ({ id: d.id, ...d.data() })); rerender(key);
  }, err => { console.warn(col, err); });
  listen('notes', 'notes'); listen('inbox', 'inbox'); listen('homework', 'hw', 'updatedAt'); listen('notebook', 'book', 'updatedAt');
  db.doc('progress/main').onSnapshot(s => { if (s.exists) { D.prog = { ...(s.data().done || {}) }; LS.set('prog', D.prog); rerender('prog'); } }, () => { });
  db.doc('settings/main').onSnapshot(s => { if (s.exists && !s.metadata.hasPendingWrites) { D.set = { ...D.set, ...s.data() }; applySettings(); } }, () => { });
}
function loadLocal() { D.hw = LS.get('hw', []); D.book = LS.get('book', []); }
const rid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
async function put(col, id, data) {
  data.updatedAt = nowISO(); if (!data.createdAt) data.createdAt = data.updatedAt;
  if (D.db) { try { await D.db.doc(col + '/' + id).set(data); return true; } catch (e) { toast(e.code === 'quota_exceeded' ? 'امتلأت مساحة الحفظ' : 'تعذّر الحفظ: ' + (e.message || e.code)); return false; } }
  const key = col === 'homework' ? 'hw' : col === 'notebook' ? 'book' : col;
  const arr = D[key] || (D[key] = []); const i = arr.findIndex(x => x.id === id);
  const row = { id, ...data }; if (i >= 0) arr[i] = row; else arr.unshift(row);
  LS.set(key, arr); rerender(key); return true;
}
async function del(col, id) {
  if (D.db) { try { await D.db.doc(col + '/' + id).delete(); } catch (e) { toast('تعذّر الحذف'); } return; }
  const key = col === 'homework' ? 'hw' : col === 'notebook' ? 'book' : col; D[key] = (D[key] || []).filter(x => x.id !== id); LS.set(key, D[key]); rerender(key);
}
async function setDone(id, v) {
  D.prog = { ...D.prog }; if (v) D.prog[id] = nowISO(); else delete D.prog[id]; LS.set('prog', D.prog); updateBadges();
  if (D.db) try { await D.db.doc('progress/main').set({ done: D.prog, updatedAt: nowISO() }); } catch (e) { }
}
let setT;
function saveSettings() { LS.set('set', D.set); applySettings(); clearTimeout(setT); setT = setTimeout(() => { if (D.db) D.db.doc('settings/main').set({ ...D.set }).catch(() => { }); }, 800); }
function applySettings() {
  const s = D.set;
  document.documentElement.dataset.theme = s.theme && s.theme !== 'auto' ? s.theme : (document.documentElement.dataset.theme || '');
  if (s.theme === 'auto') delete document.documentElement.dataset.theme;
  document.documentElement.style.fontSize = s.big ? '18px' : '';
  EL.settings.dots = s.dots !== false; EL.settings.vcolor = s.vcolor !== false; EL.settings.dotSpeed = s.dotSpeed || 1;
  EL.symStyle = s.sym || 'ansi';
}
EL.app = { toast, saveTable, put };

/* ================= التنقّل ================= */
let cur = null; // { stage, page }
const routes = { home: pageHome, chap: pageChap, lesson: pageLesson, lab: pageLab, teacher: pageTeacher, notebook: pageNotebook, parts: pagePartsBox, settings: pageSettings, view: pageView };
function route() {
  const hsh = location.hash.slice(1) || 'home';
  const [pg, ...rest] = hsh.split('-');
  if (cur && cur.stage) cur.stage.destroy();
  cur = { page: pg, arg: rest.join('-') };
  $$('#nav a').forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + pg || ((pg === 'lesson' || pg === 'chap') && a.getAttribute('href') === '#home')));
  main.innerHTML = '';
  (PUBLIC && (pg === 'teacher' || pg === 'view') ? pageHome : routes[pg] || pageHome)(cur.arg);
  window.scrollTo(0, 0);
  updateBadges();
  $('#back').hidden = pg === 'home';
}
const navStack = []; let prevHash = location.hash || '#home', goingBack = false;
window.addEventListener('hashchange', () => {
  const nh = location.hash || '#home';
  if (!goingBack && nh !== prevHash) { navStack.push(prevHash); if (navStack.length > 50) navStack.shift(); }
  goingBack = false; prevHash = nh; route();
});
$('#back').onclick = () => {
  let t = navStack.pop();
  while (t && t === (location.hash || '#home')) t = navStack.pop();
  if (!t) t = cur.page === 'view' ? '#teacher' : '#home';
  goingBack = true; location.hash = t;
};
function rerender(key) {
  updateBadges();
  if (!cur) return;
  if (cur.page === 'teacher' && ['notes', 'inbox'].includes(key)) { const y = window.scrollY; route(); window.scrollTo(0, y); }
  else if (cur.page === 'lesson' && key === 'notes') renderLessonNotes();
  else if (cur.page === 'lab' && key === 'hw') renderMyCircuits();
  else if (cur.page === 'notebook' && key === 'book') { const y = window.scrollY; route(); window.scrollTo(0, y); }
  else if (cur.page === 'home' && (key === 'prog' || key === 'inbox')) { renderHomeStats(); }
  else if (cur.page === 'chap' && key === 'prog') route();
}
function updateBadges() {
  const n = D.inbox.filter(x => !x.seen).length + D.notes.filter(x => !x.seen && !LS.get('seenN', {})[x.id]).length;
  const b = $('#nav .badge'); if (b) { b.textContent = n; b.hidden = !n; }
}
function toast(m) { const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(t._t); t._t = setTimeout(() => t.hidden = true, 2600); }

/* ================= مكوّن المختبر ================= */
function mountLab(host, o) {
  host.innerHTML = '';
  const el = h(`<div class="lab${o.edit ? ' edit' : ''}">
    <div class="lab-main">
      <div class="tb">
        <button class="ib run" aria-label="تشغيل/إيقاف" title="تشغيل/إيقاف">⏸</button>
        <button class="ib rst" title="إعادة من البداية" aria-label="إعادة">↺</button>
        <label class="spd" title="سرعة المحاكاة">سرعة <select class="sp"></select></label>
        <span class="tm"></span>
        <span class="grow"></span>
        <button class="ib zi" aria-label="تكبير">+</button><button class="ib zo" aria-label="تصغير">−</button><button class="ib fit" title="ملاءمة" aria-label="ملاءمة">⤢</button>
        ${o.extraTb || ''}
      </div>
      <div class="stagehost"></div>
      <div class="ctls"></div>
    </div>
    <aside class="lab-side">
      <div class="dmmh"></div>
      <div class="tabs" role="tablist"></div>
      <div class="panes"></div>
    </aside></div>`);
  host.appendChild(el);
  const stage = new EL.Stage($('.stagehost', el), { edit: o.edit });
  const SPD = [[1e-6, '1 µs/ث'], [1e-5, '10 µs/ث'], [1e-4, '0.1 ms/ث'], [1e-3, '1 ms/ث'], [0.01, '10 ms/ث'], [0.1, '0.1×'], [0.3, '0.3×'], [1, 'زمن حقيقي'], [3, '3×'], [10, '10×'], [60, 'دقيقة/ث'], [600, '10 دقائق/ث'], [3600, 'ساعة/ث']];
  const sp = $('.sp', el); sp.innerHTML = SPD.map((s, i) => `<option value="${i}">${s[1]}</option>`).join('');
  const syncSp = () => { let bi = 0; SPD.forEach((s, i) => { if (Math.abs(Math.log(s[0] / stage.speed)) < Math.abs(Math.log(SPD[bi][0] / stage.speed))) bi = i; }); sp.value = bi; };
  sp.onchange = () => { stage.speed = SPD[sp.value][0]; stage.dtFix = 0; };
  const run = $('.run', el);
  run.onclick = () => { stage.running = !stage.running; run.textContent = stage.running ? '⏸' : '▶'; run.classList.toggle('paused', !stage.running); };
  $('.rst', el).onclick = () => { stage.reset(); };
  $('.zi', el).onclick = () => stage.zoom(1.25); $('.zo', el).onclick = () => stage.zoom(0.8); $('.fit', el).onclick = () => { stage.userView = false; stage.fit(); };
  const tm = $('.tm', el);
  let tmc = 0; stage.on('frame', () => { if (++tmc % 10) return; tm.textContent = 't = ' + f(stage.sim.t, 's', 3) + (stage.lag ? ' · أبطأ من المطلوب' : ''); });
  const dmm = new EL.DMM($('.dmmh', el), stage);
  // التبويبات
  const tabs = $('.tabs', el), panes = $('.panes', el), T = {};
  const addTab = (k, label, build) => {
    const b = h(`<button role="tab" data-k="${k}">${label}</button>`), p = h(`<div class="pane" data-k="${k}" hidden></div>`);
    tabs.appendChild(b); panes.appendChild(p); T[k] = { b, p, build, built: false };
    b.onclick = () => showTab(k);
  };
  const showTab = k => { for (const x in T) { const on = x === k; T[x].b.classList.toggle('on', on); T[x].b.setAttribute('aria-selected', on); T[x].p.hidden = !on; if (on && !T[x].built) { T[x].built = true; T[x].build(T[x].p); } } };
  let scope, logger;
  if (o.tasksTab) addTab('task', 'المهمة', o.tasksTab);
  if (EL.mcuTab) addTab('code', 'البرنامج', p => EL.mcuTab(p, stage));
  addTab('scope', 'راسم الإشارة', p => { scope = new EL.Scope(p, stage); });
  addTab('log', 'جدول القراءات', p => { logger = new EL.Logger(p, stage, dmm, { x: o.logx }); });
  addTab('bode', 'الاستجابة الترددية', p => { new EL.Bode(p, stage); });
  if (o.moreTabs) o.moreTabs(addTab);
  const lab = { el, stage, dmm, showTab, get scope() { return scope; }, get logger() { return logger; },
    load(circ, ctl) {
      stage.load(circ);
      EL.controls($('.ctls', el), stage, ctl || circ.controls || []);
      $('.ctls', el).hidden = !(ctl || circ.controls || []).length;
      syncSp(); run.textContent = '⏸'; stage.running = true; run.classList.remove('paused');
      if (logger) logger.opts();
      const hasM = circ.parts.some(p => p.t === 'pico'); if (T.code) T.code.b.hidden = !hasM;
      if (o.firstTab) showTab(o.firstTab(circ)); else showTab(hasM && T.code ? 'code' : Object.keys(T)[0]);
    } };
  cur.stage = stage; cur.lab = lab;
  return lab;
}
document.addEventListener('keydown', ev => { if (ev.target.closest('input,textarea,select,[contenteditable]')) return; if (cur && cur.stage) cur.stage.key(ev); });

/* ================= الصفحة الرئيسية ================= */
function lessonCount() { return BOOK.ch.reduce((a, c) => a + c.lessons.length, 0); }
const AR_DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
function allLessons() { return BOOK.ch.flatMap(c => c.lessons); }
function pageHome() {
  const all = allLessons(), last = LS.get('last', null);
  let L = last && BOOK.L[last]; if (!L) L = all.find(l => !D.prog[l.id]) || all[0];
  const i = all.indexOf(L), prev = all[i - 1], next = all[i + 1], ch = BOOK.ch.find(c => c.lessons.includes(L));
  const apps = [['lab', '#lab', 'المختبر'], ['notebook', '#notebook', 'دفتري'], ['parts', '#parts', 'القطع'], ['teacher', '#teacher', 'المعلّم', 'tonly'], ['settings', '#settings', 'الإعدادات']];
  const el = h(`<div class="page home">
    <section class="wg" aria-label="اليوم"><div><span class="wtime"></span><p class="wd"></p></div><div class="ring"><span></span></div></section>
    <nav class="tiles apps" aria-label="الأقسام">${apps.map(([ic, hr, t, c]) => `<a class="tl ${c || ''}" href="${hr}">${EL.tile(ic)}<b>${t}</b>${ic === 'teacher' ? '<span class="dn tb" hidden></span>' : ''}</a>`).join('')}</nav>
    <section class="np" aria-label="تابع التعلّم"><a class="disc" href="#chap-${ch.n}">${EL.tile('c' + ch.n)}</a><div>
      <span>${last ? 'تابع من حيث توقفت' : 'ابدأ من هنا'} · ${ch.n ? 'الفصل ' + ch.n : 'التمهيد'}</span><b>${esc(disp(L.id))} ${esc(L.title)}</b>
      <div class="bar"><i style="width:${Math.round(ch.lessons.filter(l => D.prog[l.id]).length / ch.lessons.length * 100)}%"></i></div>
      <div class="ctr"><a href="#lesson-${prev ? prev.id : ''}" aria-label="الدرس السابق" aria-disabled="${!prev}">⏵</a><a class="play" href="#lesson-${L.id}" aria-label="افتح الدرس">▶</a><a href="#lesson-${next ? next.id : ''}" aria-label="الدرس التالي" aria-disabled="${!next}">⏴</a></div></div></section>
    <section class="sec"><h2>الفصول</h2><nav class="tiles chs">${BOOK.ch.map(c => `<a class="tl" href="#chap-${c.n}" data-ch="${c.n}">${EL.tile('c' + c.n)}<b>${c.n ? 'الفصل ' + c.n : 'التمهيد'}</b><small>${esc(c.title)}</small><span class="dn" hidden></span></a>`).join('')}</nav></section>
    <section class="sec"><h2>جرّب الآن</h2><div class="hero-lab"><div class="stagehost"></div><p class="cap">اضغط على المفتاح لتشعل الضوء، والمس أي قطعة لترى جهدها وتيارها</p></div></section></div>`);
  main.appendChild(el);
  const st = new EL.Stage($('.hero-lab .stagehost', el), {});
  st.load(EL.parseNet(`B1 bat 0,10 0,0 V=9\nS1 sw 0,0 6,0 on=1\nR1 res 6,0 12,0 R=470\nD1 led 12,0 12,5 color=red\nR2 res 6,0 6,10 R=1k\nD2 led 12,5 12,10 color=green\nw 12,10 6,10 0,10\nM1 motor 18,0 18,10\nw 12,0 18,0\nw 18,10 12,10`));
  cur.stage = st;
  const tick = () => { if (!el.isConnected) return; const d = new Date(); $('.wtime', el).textContent = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); setTimeout(tick, 15000); };
  tick();
  renderHomeStats();
}
function renderHomeStats() {
  const el = $('.home'); if (!el) return;
  const tot = lessonCount(), done = Object.keys(D.prog).filter(k => BOOK.L[k]).length, nIn = D.inbox.filter(x => !x.seen).length, d = new Date(), hr = d.getHours();
  const labs = BOOK.ch.reduce((a, c) => a + c.lessons.reduce((b, l) => b + (l.labs || []).length, 0), 0);
  $('.wd', el).innerHTML = `${hr < 12 ? 'صباح الخير' : 'مساء الخير'} — ${AR_DAYS[d.getDay()]} ${d.toLocaleDateString('ar', { day: 'numeric', month: 'long' })}<br>أنهيت <b>${done}</b> من ${tot} درسًا · <b>${labs}</b> تجربة جاهزة`;
  const p = Math.round(done / tot * 100); $('.ring', el).style.setProperty('--p', p); $('.ring span', el).textContent = p + '%';
  const tb = $('.tb', el); if (tb) { tb.hidden = !nIn; tb.textContent = nIn; }
  $$('.chs .tl', el).forEach(a => { const c = BOOK.ch.find(x => x.n === +a.dataset.ch), n = c.lessons.filter(l => D.prog[l.id]).length, b = $('.dn', a); b.hidden = !n; b.textContent = n === c.lessons.length ? '✓' : n + '/' + c.lessons.length; });
}
function pageChap(arg) {
  const c = BOOK.ch.find(x => String(x.n) === arg) || BOOK.ch[0], col = EL.tileColor('c' + c.n), n = c.lessons.filter(l => D.prog[l.id]).length;
  const el = h(`<div class="page chp"><div class="crumb"><a href="#home">الدروس</a> › ${esc(BOOK.parts[c.part] || '')}</div>
    <header class="chh">${EL.tile('c' + c.n)}<div><h1>${c.n ? 'الفصل ' + c.n + ': ' : ''}${esc(c.title)}</h1><p>${n} من ${c.lessons.length} دروس منتهية</p></div></header>
    <ol class="lsn">${c.lessons.map(l => `<li><a href="#lesson-${l.id}" class="${D.prog[l.id] ? 'done' : ''}"><span class="n" style="background:${col}">${esc(disp(l.id))}</span><span class="t">${esc(l.title)}<small>${(l.labs || []).length ? (l.labs || []).length + ' تجربة' : ''}${l.widget ? ((l.labs || []).length ? ' · ' : '') + 'تجربة تفاعلية' : ''}</small></span></a></li>`).join('')}</ol>
    <nav class="pn">${BOOK.ch.find(x => x.n === c.n - 1) ? `<a class="btn" href="#chap-${c.n - 1}">→ الفصل السابق</a>` : '<span></span>'}${BOOK.ch.find(x => x.n === c.n + 1) ? `<a class="btn pri" href="#chap-${c.n + 1}">الفصل التالي ←</a>` : ''}</nav></div>`);
  main.appendChild(el);
}

/* ================= صفحة الدرس ================= */
function pageLesson(id) {
  const L = BOOK.L[id]; if (!L) { location.hash = '#home'; return; }
  LS.set('last', id);
  const ch = BOOK.ch.find(c => c.n === L.ch), all = BOOK.ch.flatMap(c => c.lessons), ix = all.indexOf(L), prev = all[ix - 1], next = all[ix + 1];
  const disp = s => s.replace(/^0-/, 'ت-');
  const labs = (L.labs || []).slice();
  const el = h(`<div class="page lesson">
    <div class="crumb"><a href="#home">الدروس</a> › <a href="#chap-${ch.n}">الفصل ${ch.n || 'التمهيدي'}: ${esc(ch.title)}</a></div>
    <header class="lh"><a class="lt" href="#chap-${ch.n}" aria-label="الفصل">${EL.tile('c' + ch.n)}</a><span class="big">${esc(disp(L.id))}</span><h1>${esc(L.title)}</h1>
      <label class="donechk"><input type="checkbox" ${D.prog[id] ? 'checked' : ''}> أنهيت الدرس</label></header>
    <div class="chips scroll" role="tablist">${labs.map((b, i) => `<button class="chip" data-i="${i}">${esc(b.t)}</button>`).join('')}${L.widget ? `<button class="chip" data-w="1">${esc(L.wt || 'تجربة تفاعلية')}</button>` : ''}</div>
    <div class="labhost"></div>
    <div class="cols">
      <section class="card idea"><h2>الفكرة باختصار</h2><ul>${(L.idea || []).map(x => `<li>${x}</li>`).join('')}</ul>${(L.f || []).length ? `<div class="fx">${L.f.map(x => `<div dir="ltr">${x}</div>`).join('')}</div>` : ''}</section>
      ${L.exp ? `<section class="card bookexp"><h2>تجربة الكتاب ${esc(disp(L.id))}: ${esc(L.exp.t)}</h2>${L.exp.need ? `<p class="need"><b>ما تحتاجه في الواقع:</b> ${esc(L.exp.need)}</p>` : ''}<ol>${(L.exp.steps || []).map(s => `<li>${s}</li>`).join('')}</ol>${L.exp.see ? `<p class="see"><b>ما يجب أن تلاحظه:</b> ${L.exp.see}</p>` : ''}${L.exp.q ? `<p class="q"><b>السؤال الذي تحمله معك:</b> ${L.exp.q}</p>` : ''}</section>` : ''}
    </div>
    <section class="card tnotes tonly"><h2>ملاحظات المعلّم</h2><div class="tn"></div></section>
    <section class="card mynote"><h2>ملاحظاتي على هذا الدرس</h2><textarea rows="5" placeholder="اكتب ما فهمته، قراءاتك، أسئلتك للمعلّم…"></textarea><div class="hint sv"></div></section>
    <nav class="pn">${prev ? `<a class="btn" href="#lesson-${prev.id}">→ ${esc(disp(prev.id))} ${esc(prev.title)}</a>` : '<span></span>'}${next ? `<a class="btn pri" href="#lesson-${next.id}">${esc(disp(next.id))} ${esc(next.title)} ←</a>` : ''}</nav></div>`);
  main.appendChild(el);
  $('.donechk input', el).onchange = e => setDone(id, e.target.checked);
  // ملاحظاتي
  const ta = $('.mynote textarea', el), nid = 'l-' + id, ex = D.book.find(x => x.id === nid);
  if (ex) ta.value = ex.text || '';
  let tmo; ta.oninput = () => { $('.sv', el).textContent = '…'; clearTimeout(tmo); tmo = setTimeout(async () => { const ok = await put('notebook', nid, { kind: 'lesson', lesson: id, title: 'ملاحظات ' + disp(id) + ' ' + L.title, text: ta.value, createdAt: (D.book.find(x => x.id === nid) || {}).createdAt }); $('.sv', el).textContent = ok ? 'حُفظت ✓' : ''; }, 900); };
  renderLessonNotes();
  // المختبر
  const lh = $('.labhost', el);
  let lab = null;
  const openLab = i => {
    $$('.chip', el).forEach(c => c.classList.toggle('on', c.dataset.i == i && !c.dataset.w));
    const b = labs[i];
    if (!lab || !lab.el.isConnected) lab = mountLab(lh, { tasksTab: p => { p.innerHTML = '<div class="tasks"></div>'; lab && fillTasks(); }, firstTab: () => 'task', logx: b.logx });
    const circ = EL.parseNet(b.net);
    if (b.code) circ.parts.filter(p => p.t === 'pico').forEach(p => p.code = b.code);
    lab.load(circ, b.ctl);
    if (b.tab) lab.showTab(b.tab);
    lab.curLab = b; fillTasks();
    faultBtn(lab, b);
  };
  const fillTasks = () => {
    const p = $('.pane[data-k=task] .tasks', lh); if (!p || !lab || !lab.curLab) return;
    const b = lab.curLab;
    p.innerHTML = `<h3>${esc(b.t)}</h3>${b.goal ? `<p>${b.goal}</p>` : ''}<ol class="steps">${(b.tasks || []).map((s, k) => `<li><label><input type="checkbox"> <span>${s}</span></label></li>`).join('')}</ol>${b.ans ? `<details class="ans"><summary>ماذا يجب أن ترى؟</summary><p>${b.ans}</p></details>` : ''}`;
  };
  const openW = () => {
    $$('.chip', el).forEach(c => c.classList.toggle('on', !!c.dataset.w));
    if (cur.stage) cur.stage.destroy(); lab = null;
    lh.innerHTML = '<div class="widget card"></div>';
    EL.widgets[L.widget]($('.widget', lh), L.wo || {});
  };
  $$('.chip', el).forEach(c => c.onclick = () => c.dataset.w ? openW() : openLab(+c.dataset.i));
  if (labs.length) openLab(0); else if (L.widget) openW();
}
function faultBtn(lab, b) {
  const tb = $('.tb', lab.el); let fb = $('.fault', tb); if (fb) fb.remove();
  if (!b.fault) return;
  fb = h(`<button class="ib fault" title="لعبة العطل المخبّأ">🔧 عطل مخبّأ</button>`); tb.appendChild(fb);
  fb.onclick = () => {
    const st = lab.stage, cands = st.c.parts.filter(p => ['res', 'led', 'dio', 'cap', 'w', 'npn', 'lamp'].includes(p.t));
    const p = cands[Math.floor(Math.random() * cands.length)];
    const kinds = { res: [['open', 'مقاوم مفتوح (مقطوع)'], ['big', 'قيمة خاطئة كبيرة'], ['short', 'مقاوم مقصور']], led: [['rev', 'LED مقلوب'], ['open', 'LED تالف']], dio: [['rev', 'ثنائي مقلوب']], cap: [['short', 'مكثّف مقصور']], w: [['open', 'سلك مقطوع أو غير مغروز']], npn: [['open', 'ترانزستور تالف (مفتوح)']], lamp: [['open', 'مصباح محترق']] }[p.t];
    const k = kinds[Math.floor(Math.random() * kinds.length)];
    const ids = [...new Set(cands.map(q => q.id || 'سلك'))];
    st.snap();
    if (k[0] === 'open') { if (p.t === 'w') p.t = 'res', p.R = 1e9, p.id = 'w?'; else if (p.t === 'res') p.R = 1e9; else (p.st = 1), (p._broken = 1), p.t === 'lamp' ? (p.Vr = 1e3, p.Pr = 1e-9) : p.t === 'npn' ? (p.hfe = 1e-6) : (p.color = 'ir', p.model = '1N4007', p.t = p.t); }
    if (k[0] === 'big') p.R = EL.num(p.R) * 100;
    if (k[0] === 'short') { if (p.t === 'res') p.R = 0.01; else { p.t = 'res'; p.R = 0.01; } }
    if (k[0] === 'rev') { const t = p.a; p.a = p.b; p.b = t; }
    if (p.t === 'led' && k[0] === 'open') { p.t = 'res'; p.R = 1e9; }
    st.hideLabels = false; st.rebuild(true);
    const dlg = h(`<div class="fdlg card"><b>عطل مخبّأ!</b> في الدارة عطل واحد. استعمل الملتيمتر لتجده (قِس الجهود على القطع، والتيار، ولا تقس المقاومة والدارة موصولة).<div class="row"><label>العطل في <select>${ids.map(i => `<option>${esc(i)}</option>`).join('')}</select></label><button class="pb chk">تحقّق</button><button class="pb ghost rv">اكشف العطل</button><button class="pb ghost ex">أعد الدارة سليمة</button></div><div class="res"></div></div>`);
    $('.fdlg', lab.el) && $('.fdlg', lab.el).remove();
    $('.lab-main', lab.el).appendChild(dlg);
    const res = $('.res', dlg), real = p.id === 'w?' ? 'سلك' : p.id;
    $('.chk', dlg).onclick = () => { res.textContent = $('select', dlg).value === real ? '✓ أحسنت! العطل: ' + k[1] : '✗ ليس هنا. قِس مرة أخرى: أين يختفي الجهد أو يتوقّف التيار؟'; };
    $('.rv', dlg).onclick = () => { res.textContent = 'العطل في ' + real + ': ' + k[1]; };
    $('.ex', dlg).onclick = () => { st.undo(); dlg.remove(); };
  };
}
function renderLessonNotes() {
  const box = $('.lesson .tn'); if (!box) return;
  const id = cur.arg, ns = D.notes.filter(n => n.lesson === id).sort((a, b) => (a.order || 0) - (b.order || 0) || String(a.createdAt).localeCompare(String(b.createdAt)));
  const ib = D.inbox.filter(n => n.lesson === id);
  box.innerHTML = (ns.length ? ns.map(n => noteHTML(n)).join('') : `<p class="hint">لا ملاحظات بعد. اطلب من المعلّم في المحادثة أن يكتب لك ملاحظة على هذا الدرس، وستظهر هنا كقائمة منسدلة.</p>`) +
    (ib.length ? `<div class="ibl">${ib.map(m => `<a class="btn" href="#view-${esc(m.id)}">▶ ${esc(m.title || 'محاكاة من المعلّم')}</a>`).join('')}</div>` : '');
  markSeen(ns);
}
const KIND = { 'توضيح': 'k1', 'تنبيه': 'k2', 'تمرين': 'k3', 'معلومة': 'k4', 'واجب': 'k3' };
function noteHTML(n) { return `<details class="note ${KIND[n.kind] || 'k1'}"><summary><span class="kd">${esc(n.kind || 'توضيح')}</span> ${esc(n.title || 'ملاحظة')}${!LS.get('seenN', {})[n.id] ? '<span class="new">جديد</span>' : ''}</summary><div class="nb">${text(n.body)}</div><div class="hint">${dateAr(n.createdAt)}</div></details>`; }
function markSeen(ns) { const s = LS.get('seenN', {}); let ch = 0; for (const n of ns) if (!s[n.id]) { s[n.id] = 1; ch = 1; } if (ch) { setTimeout(() => LS.set('seenN', s), 4000); } }

/* ================= مختبر الدوائر (البناء) ================= */
const CATS = ['مصادر', 'خاملة', 'أشباه موصلات', 'مفاتيح', 'أحمال', 'حسّاسات', 'دوائر متكاملة', 'منطق', 'صوت', 'قياس'];
function icon(t) {
  const s = EL.parts[t], p = EL.defaults({ t, id: '' });
  let svg;
  if (s.two) { p.a = [0, 0]; p.b = [4, 0]; svg = EL.draw.two(p); }
  else { p.x = 0; p.y = 0; svg = EL.draw.multi(p); }
  const bb = (() => { if (s.two) return [-0.5, -1.2, 4.5, 1.2]; const pts = EL.pinPts(p); let b = [0, 0, 0, 0]; for (const q of pts) b = [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[0]), Math.max(b[3], q[1])]; return [b[0] - 1, b[1] - 1.5, b[2] + 1.5, b[3] + 1.5]; })();
  const U = EL.U;
  return `<svg viewBox="${bb[0] * U} ${bb[1] * U} ${(bb[2] - bb[0]) * U} ${(bb[3] - bb[1]) * U}" class="ico" direction="ltr">${svg}</svg>`;
}
function pageLab(arg) {
  const el = h(`<div class="page builder">
    <header class="bh"><h1>مختبر الدوائر</h1><input class="cname" value="دارة جديدة" aria-label="اسم الدارة"><span class="grow"></span>
      <button class="btn new">جديدة</button><button class="btn save pri">احفظ</button><button class="btn hw tonly">أرسلها واجبًا</button><button class="btn net">النص</button></header>
    <div class="bwrap">
      <aside class="pal"><div class="tools"><button data-t="select" class="on" title="تحديد وتحريك">✋ تحريك</button><button data-t="wire" title="رسم سلك: اسحب من نقطة إلى نقطة">〰 سلك</button></div><input class="psearch" placeholder="ابحث عن قطعة…" aria-label="ابحث عن قطعة"><div class="plist"></div></aside>
      <div class="bmain"><div class="labhost"></div>
        <div class="props card" hidden></div>
      </div>
    </div>
    <section class="card mine"><h2>دوائري المحفوظة</h2><div class="mc"></div></section></div>`);
  main.appendChild(el);
  // اللوحة
  const plist = $('.plist', el);
  const types = Object.keys(EL.parts).filter(t => EL.parts[t].cat && !['dmm'].includes(t));
  const drawPal = q => {
    plist.innerHTML = CATS.map(c => { const ts = types.filter(t => EL.parts[t].cat === c && (!q || EL.parts[t].name.includes(q) || t.includes(q))); return ts.length ? `<details ${q || c === 'مصادر' || c === 'خاملة' || c === 'أشباه موصلات' ? 'open' : ''}><summary>${c}</summary><div class="pg">${ts.map(t => `<button data-p="${t}" title="${esc(EL.parts[t].name)}">${icon(t)}<span>${esc(EL.parts[t].name)}</span></button>`).join('')}</div></details>` : ''; }).join('');
    $$('[data-p]', plist).forEach(b => b.onclick = () => { lab.stage.setTool('place:' + b.dataset.p); toast('المس اللوحة حيث تريد وضع: ' + EL.parts[b.dataset.p].name); });
  };
  $('.psearch', el).oninput = e => drawPal(e.target.value.trim());
  drawPal('');
  $$('.tools button', el).forEach(b => b.onclick = () => lab.stage.setTool(b.dataset.t));
  const lab = mountLab($('.labhost', el), { edit: true, extraTb: `<button class="ib und" title="تراجع" aria-label="تراجع">↶</button><button class="ib red" title="إعادة" aria-label="إعادة">↷</button>` });
  $('.und', el).onclick = () => lab.stage.undo(); $('.red', el).onclick = () => lab.stage.redo();
  lab.stage.on('tool', () => $$('.tools button', el).forEach(b => b.classList.toggle('on', lab.stage.tool === b.dataset.t)));
  lab.stage.on('select', () => renderProps(lab, $('.props', el)));
  lab.stage.on('change', () => { renderProps(lab, $('.props', el), true); LS.set('draft', { name: $('.cname', el).value, id: cur.cid, c: lab.stage.json() }); });
  // تحميل
  const draft = LS.get('draft', null), pend = EL._pendingLoad; EL._pendingLoad = null;
  cur.cid = null;
  if (pend) { lab.load(pend.c); $('.cname', el).value = pend.name || 'دارة'; cur.cid = pend.id || null; }
  else if (draft && draft.c) { lab.load(draft.c); $('.cname', el).value = draft.name || 'دارة'; cur.cid = draft.id || null; }
  else lab.load(EL.parseNet(`B1 bat 0,8 0,0 V=9\nR1 res 0,0 8,0 R=470\nD1 led 8,0 8,8 color=red\nw 8,8 0,8`));
  $('.new', el).onclick = () => { lab.stage.snap(); lab.load({ parts: [] }); $('.cname', el).value = 'دارة جديدة'; cur.cid = null; LS.set('draft', null); };
  $('.save', el).onclick = () => saveCircuit(lab, el, false);
  $('.hw', el).onclick = () => saveCircuit(lab, el, true);
  $('.net', el).onclick = () => netDialog(lab);
  renderMyCircuits();
}
function renderProps(lab, box, soft) {
  const p = lab.stage.sel;
  if (!p || p.t === 'w') { box.hidden = true; return; }
  if (soft && box.dataset.for === (p.id || '') && document.activeElement && box.contains(document.activeElement)) return;
  box.dataset.for = p.id || '';
  const s = EL.parts[p.t];
  box.hidden = false;
  box.innerHTML = `<div class="ph"><b>${esc(p.id || '')}</b> ${esc(s.name)}<span class="grow"></span><button class="ib rot" title="تدوير (R)" aria-label="تدوير">⟳</button>${s.two ? '' : '<button class="ib flp" title="قلب" aria-label="قلب">⇋</button>'}<button class="ib dl" title="حذف" aria-label="حذف">🗑</button></div>
    <div class="pf">${p.id !== undefined ? `<label>المعرّف <input data-k="id" value="${esc(p.id)}"></label>` : ''}${(s.props || []).map(pr => {
      const m = pr[1].match(/\(([^)]*\/[^)]*)\)/), v = p[pr[0]];
      if (m && typeof pr[3] === 'string') { const opts = m[1].split('/').map(x => x.trim()); return `<label>${esc(pr[1].replace(m[0], ''))}<select data-k="${pr[0]}">${opts.map(o => `<option${o === v ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select></label>`; }
      return `<label>${esc(pr[1])} <span class="u">${esc(pr[2])}</span><input data-k="${pr[0]}" value="${esc(typeof v === 'number' ? (pr[2] ? EL.fmt(v, '').replace(' ', '') : v) : v)}" inputmode="text"></label>`;
    }).join('')}</div>`;
  $('.rot', box).onclick = () => lab.stage.rotate(); const fl = $('.flp', box); if (fl) fl.onclick = () => lab.stage.flip(); $('.dl', box).onclick = () => lab.stage.del();
  $$('[data-k]', box).forEach(inp => inp.onchange = () => {
    const k = inp.dataset.k; lab.stage.snap();
    if (k === 'id') p.id = inp.value.trim() || p.id;
    else { const pr = s.props.find(x => x[0] === k); const n = EL.num(inp.value); p[k] = typeof pr[3] === 'number' && isFinite(n) ? n : inp.value; }
    lab.stage.rebuild(); lab.stage.emit('change');
  });
}
async function saveCircuit(lab, el, hw) {
  const name = $('.cname', el).value.trim() || 'دارة';
  let lesson = '', note = '';
  if (hw) {
    const r = await dialog(`<h3>إرسال واجب للمعلّم</h3><label>الدرس <select name="l">${BOOK.ch.flatMap(c => c.lessons).map(l => `<option value="${l.id}"${LS.get('last') === l.id ? ' selected' : ''}>${esc(l.id.replace(/^0-/, 'ت-') + ' ' + l.title)}</option>`).join('')}</select></label><label>تعليقك أو سؤالك <textarea name="n" rows="3"></textarea></label>`, 'أرسل');
    if (!r) return; lesson = r.l; note = r.n;
  }
  const id = cur.cid || rid(); cur.cid = id;
  const old = D.hw.find(x => x.id === id) || {};
  const ok = await put('homework', id, { name, circuit: JSON.stringify(lab.stage.json()), net: EL.toNet(lab.stage.json()), lesson: lesson || old.lesson || '', note: hw ? note : (old.note || ''), submitted: hw || !!old.submitted, submittedAt: hw ? nowISO() : (old.submittedAt || ''), feedback: old.feedback || '', createdAt: old.createdAt });
  if (ok) { LS.set('draft', { name, id, c: lab.stage.json() }); toast(hw ? (D.db ? 'أُرسلت. قل للمعلّم في المحادثة: «راجع واجبي»' : 'حُفظت محليًا (غير متصل بالمعلّم)') : 'حُفظت الدارة'); }
}
function renderMyCircuits() {
  const box = $('.builder .mc'); if (!box) return;
  box.innerHTML = D.hw.length ? `<ul class="clist">${D.hw.map(c => `<li><div><b>${esc(c.name)}</b> ${c.submitted ? '<span class="tag">واجب مُرسل</span>' : ''} ${c.lesson ? `<span class="hint">درس ${esc(c.lesson.replace(/^0-/, 'ت-'))}</span>` : ''}<div class="hint">${dateAr(c.updatedAt)}</div>${c.feedback ? `<details class="note k3" open><summary>ردّ المعلّم</summary><div class="nb">${text(c.feedback)}</div></details>` : ''}</div><span class="grow"></span><button class="pb" data-o="${esc(c.id)}">افتح</button><button class="pb ghost" data-d="${esc(c.id)}">احذف</button></li>`).join('')}</ul>` : '<p class="hint">لم تحفظ دوائر بعد.</p>';
  $$('[data-o]', box).forEach(b => b.onclick = () => { const c = D.hw.find(x => x.id === b.dataset.o); try { cur.lab.load(JSON.parse(c.circuit)); } catch (e) { cur.lab.load(EL.parseNet(c.net || '')); } $('.cname').value = c.name; cur.cid = c.id; window.scrollTo(0, 0); });
  $$('[data-d]', box).forEach(b => b.onclick = async () => { if (await dialog('<p>تحذف هذه الدارة؟</p>', 'احذف')) del('homework', b.dataset.d); });
}
async function netDialog(lab) {
  const r = await dialog(`<h3>الدارة كنص</h3><p class="hint">يمكنك نسخ هذا النص وإرساله للمعلّم في المحادثة، أو لصق نص دارة كتبها المعلّم ثم «حمّل».</p><textarea name="t" rows="12" dir="ltr" class="mono">${esc(EL.toNet(lab.stage.json()))}</textarea>`, 'حمّل النص', 'انسخ');
  if (r === 'alt') { navigator.clipboard && navigator.clipboard.writeText(EL.toNet(lab.stage.json())).then(() => toast('نُسخ'), () => { }); return; }
  if (r) { lab.stage.snap(); lab.load(EL.parseNet(r.t)); }
}
function dialog(html, ok = 'موافق', alt) {
  return new Promise(res => {
    const d = h(`<div class="modal"><form class="card">${html}<div class="row end">${alt ? `<button type="button" class="btn alt">${alt}</button>` : ''}<button type="button" class="btn cx">إلغاء</button><button class="btn pri">${ok}</button></div></form></div>`);
    document.body.appendChild(d);
    const fm = $('form', d); const close = v => { d.remove(); res(v); };
    $('.cx', d).onclick = () => close(null); if (alt) $('.alt', d).onclick = () => close('alt');
    d.onclick = e => { if (e.target === d) close(null); };
    fm.onsubmit = e => { e.preventDefault(); const o = {}; for (const [k, v] of new FormData(fm)) o[k] = v; close(Object.keys(o).length ? o : true); };
    const fi = $('textarea,input,select', fm); if (fi) fi.focus();
  });
}

/* ================= من المعلّم ================= */
function pageTeacher() {
  const inb = D.inbox, notes = D.notes;
  const el = h(`<div class="page teacher"><h1>من المعلّم</h1><p class="lead">هنا تصل المحاكاة والأمثلة التي يبنيها لك المعلّم، وملاحظاته على الدروس. اطلب منه في المحادثة: «ابنِ لي محاكاة…» أو «اكتب لي ملاحظة على درس 2-4».</p>
    <section><h2>طلبات المشاهدة</h2>${inb.length ? `<div class="inb">${inb.map(m => `<a class="ibox${m.seen ? '' : ' unseen'}" href="#view-${esc(m.id)}"><b>${esc(m.title || 'محاكاة')}</b>${m.lesson ? `<span class="tag">درس ${esc(String(m.lesson).replace(/^0-/, 'ت-'))}</span>` : ''}<span class="hint">${esc((m.body || '').slice(0, 140))}</span><span class="hint">${dateAr(m.createdAt)}</span></a>`).join('')}</div>` : `<p class="hint">${D.ready === 'offline' ? 'التطبيق غير متصل بالمعلّم الآن.' : 'لا شيء بعد.'}</p>`}</section>
    <section><h2>ملاحظات المعلّم</h2>${notes.length ? groupNotes(notes) : '<p class="hint">لا ملاحظات بعد.</p>'}</section>
    <section class="card"><h2>كيف يتصل المعلّم بالتطبيق؟</h2><p>المعلّم (Claude) يكتب في قاعدة بيانات هذا التطبيق من أي محادثة. أعطه رابط التطبيق وقل له ما تريد. يقرأ أيضًا واجباتك المرسلة ودفترك ليساعدك. صيغة الدوائر التي يكتبها موجودة في <a href="#settings">الإعدادات</a>.</p></section></div>`);
  main.appendChild(el);
  markSeen(notes);
}
function groupNotes(ns) {
  const g = {}; for (const n of ns) (g[n.lesson || 'عام'] = g[n.lesson || 'عام'] || []).push(n);
  return Object.keys(g).sort().map(k => `<div class="ng"><h3>${k === 'عام' ? 'عامة' : `<a href="#lesson-${esc(k)}">درس ${esc(k.replace(/^0-/, 'ت-'))} ${esc((BOOK.L[k] || {}).title || '')}</a>`}</h3>${g[k].map(noteHTML).join('')}</div>`).join('');
}
function pageView(id) {
  const m = D.inbox.find(x => x.id === id);
  if (!m) { main.appendChild(h(`<div class="page"><p class="hint">${D.ready ? 'لم أجد هذه المحاكاة.' : 'جارٍ التحميل…'}</p><a class="btn" href="#teacher">عودة</a></div>`)); if (!D.ready || D.ready !== 'offline') setTimeout(() => { if (cur.page === 'view' && D.inbox.find(x => x.id === id)) route(); }, 2500); return; }
  const el = h(`<div class="page view"><div class="crumb"><a href="#teacher">من المعلّم</a> › ${esc(m.title || '')}</div><h1>${esc(m.title || 'محاكاة من المعلّم')}</h1><div class="card msg">${text(m.body)}</div><div class="labhost"></div><div class="row"><button class="btn edit">عدّلها في مختبر الدوائر</button>${m.lesson ? `<a class="btn" href="#lesson-${esc(m.lesson)}">اذهب إلى الدرس</a>` : ''}</div></div>`);
  main.appendChild(el);
  let circ;
  try { circ = m.net ? EL.parseNet(m.net) : JSON.parse(typeof m.circuit === 'string' ? m.circuit : JSON.stringify(m.circuit || { parts: [] })); } catch (e) { circ = { parts: [] }; }
  if (m.code) circ.parts.filter(p => p.t === "pico").forEach(p => p.code = m.code);
  const tasks = m.tasks || [];
  const lab = mountLab($('.labhost', el), { tasksTab: tasks.length ? p => { p.innerHTML = `<ol class="steps">${tasks.map(s => `<li><label><input type="checkbox"> <span>${esc(s)}</span></label></li>`).join('')}</ol>`; } : null, firstTab: () => tasks.length ? 'task' : 'scope' });
  lab.load(circ, m.controls || circ.controls);
  $('.edit', el).onclick = () => { EL._pendingLoad = { name: m.title, c: lab.stage.json() }; location.hash = '#lab'; };
  if (!m.seen && D.db) D.db.doc('inbox/' + id).update({ seen: true, seenAt: nowISO() }).catch(() => { });
}

/* ================= الدفتر ================= */
function pageNotebook() {
  const el = h(`<div class="page notebook"><h1>دفتر المختبر</h1><p class="lead">ملاحظاتك وقراءاتك في مكان واحد.<span class="tonly"> المعلّم يستطيع قراءتها ليساعدك.</span></p>
    <section class="card"><h2>ملاحظة جديدة</h2><input class="nt" placeholder="العنوان"><textarea class="nx" rows="4" placeholder="ما الذي تعلّمته اليوم؟ ما الذي لم تفهمه؟"></textarea><div class="row"><button class="btn pri add">احفظ الملاحظة</button></div></section>
    <section class="nlist"></section></div>`);
  main.appendChild(el);
  $('.add', el).onclick = async () => { const t = $('.nt', el).value.trim(), x = $('.nx', el).value.trim(); if (!x && !t) return; if (await put('notebook', rid(), { kind: 'note', title: t || 'ملاحظة', text: x })) { $('.nt', el).value = ''; $('.nx', el).value = ''; toast('حُفظت'); } };
  const items = [...D.book].sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
  $('.nlist', el).innerHTML = items.length ? items.map(n => `<details class="note k4"><summary>${n.kind === 'table' ? '📊 ' : n.kind === 'lesson' ? '📘 ' : '📝 '}${esc(n.title || '')} <span class="hint">${dateAr(n.updatedAt)}</span></summary><div class="nb">${n.kind === 'table' ? tableHTML(n) : text(n.text)}</div><div class="row"><button class="pb ghost" data-d="${esc(n.id)}">احذف</button>${n.lesson ? `<a class="pb ghost" href="#lesson-${esc(n.lesson)}">الدرس</a>` : ''}</div></details>`).join('') : '<p class="hint">الدفتر فارغ.</p>';
  $$('[data-d]', el).forEach(b => b.onclick = async () => { if (await dialog('<p>تحذف هذه الملاحظة؟</p>', 'احذف')) del('notebook', b.dataset.d); });
}
function tableHTML(n) { let rows = []; try { rows = JSON.parse(n.rows || '[]'); } catch (e) { } return `<div class="scroll"><table><thead><tr><th>${esc(n.xl || 'x')}</th><th>القراءة</th></tr></thead><tbody>${rows.map(r => `<tr><td>${f(r[0], n.xu || '')}</td><td>${f(r[1], n.yu || '')}</td></tr>`).join('')}</tbody></table></div>`; }
async function saveTable(lg) {
  if (!lg.rows.length) { toast('الجدول فارغ'); return; }
  const L = BOOK.L[cur.arg];
  const ok = await put('notebook', rid(), { kind: 'table', lesson: cur.page === 'lesson' ? cur.arg : '', title: 'قراءات: ' + (L ? L.title : 'مختبر الدوائر') + (cur.lab && cur.lab.curLab ? ' — ' + cur.lab.curLab.t : ''), rows: JSON.stringify(lg.rows), xl: lg.xl || '', xu: lg.xu || '', yu: lg.yu || '' });
  if (ok) toast('حُفظ الجدول في الدفتر');
}

/* ================= صندوق القطع ================= */
function pagePartsBox() {
  const el = h(`<div class="page partsbox"><h1>صندوق القطع</h1><p class="lead">كل قطعة يطلبها الكتاب، بشكلها في المخطط، وكيف تتعرّف عليها في الواقع، وأطرافها. اضغط «جرّبها» لتضعها في مختبر الدوائر.</p><div class="pbgrid"></div></div>`);
  main.appendChild(el);
  const info = EL.PARTINFO || {};
  const uses = {};
  BOOK.ch.forEach(c => c.lessons.forEach(L => (L.labs || []).forEach(b => { const ts = new Set(b.net.split(/[\n;]/).map(l => l.trim().split(/\s+/)[1])); ts.forEach(t => { (uses[t] = uses[t] || []).push({ L, b }); }); })));
  const cats = {};
  Object.keys(info).filter(t => EL.parts[t]).forEach(t => (cats[EL.parts[t].cat || 'أخرى'] = cats[EL.parts[t].cat || 'أخرى'] || []).push(t));
  $('.pbgrid', el).outerHTML = Object.keys(cats).map(c => `<h2>${esc(c)}</h2><div class="pbgrid">${cats[c].map(t => { const i = info[t], u = uses[t] || [], ls = [...new Set(u.map(x => x.L.id))]; return `<article class="pc card"><div class="pci">${icon(t)}</div><h3>${esc(EL.parts[t].name)}</h3><p>${i.what}</p>${i.id && i.id !== '—' ? `<p><b>كيف تعرفها:</b> ${i.id}</p>` : ''}${i.pins && i.pins !== '—' ? `<p><b>الأطراف:</b> ${i.pins}</p>` : ''}${i.vals && i.vals !== '—' ? `<p><b>قيم شائعة:</b> ${i.vals}</p>` : ''}${ls.length ? `<p class="hint">تظهر في: ${ls.slice(0, 6).map(id => `<a href="#lesson-${id}">${id.replace(/^0-/, "ت-")}</a>`).join('، ')}</p>` : ''}<button class="pb" data-t="${t}">${u.length ? 'جرّبها في دارة' : 'ضعها في المختبر'}</button></article>`; }).join('')}</div>`).join('');
  $$('[data-t]', el).forEach(b => b.onclick = () => {
    const t = b.dataset.t, u = (uses[t] || [])[0];
    let c;
    if (u) { c = EL.parseNet(u.b.net); if (u.b.code) c.parts.filter(p => p.t === 'pico').forEach(p => p.code = u.b.code); }
    else { const d = EL.parts[t]; c = EL.parseNet(d.two ? `X1 ${t} 4,4 10,4` : `X1 ${t} 4,4`); }
    EL._pendingLoad = { name: 'تجربة ' + EL.parts[t].name, c };
    location.hash = '#lab';
  });
}

/* ================= الإعدادات ================= */
function pageSettings() {
  const s = D.set;
  const el = h(`<div class="page settings"><h1>الإعدادات</h1>
    <section class="card"><h2>المظهر</h2>
      <label class="chk"><input type="checkbox" data-k="big"> خط أكبر</label>
      <label>رموز المخططات <select data-k="sym"><option value="ansi">الأمريكية ANSI (مقاوم متعرّج)</option><option value="iec">الدولية IEC (مقاوم مستطيل)</option></select></label></section>
    <section class="card"><h2>المحاكاة</h2>
      <label class="chk"><input type="checkbox" data-k="dots"> أظهر حركة التيار (نقاط متحرّكة)</label>
      <label>سرعة النقاط <input type="range" min="0.2" max="3" step="0.1" data-k="dotSpeed"></label>
      <label class="chk"><input type="checkbox" data-k="vcolor"> لوّن الأسلاك حسب الجهد (أحمر موجب، أزرق سالب)</label>
      <label>حرارة المختبر °C <input type="number" data-k="T" min="-20" max="120" inputmode="numeric"></label></section>
    <section class="card tonly"><h2>الاتصال بالمعلّم</h2><p class="cs"></p>
      <details><summary>صيغة الدوائر التي يكتبها المعلّم (للنسخ إلى المحادثة)</summary><pre class="mono" dir="ltr"></pre><button class="btn cpy">انسخ الصيغة</button></details></section>
    <section class="card"><h2>نسخة احتياطية</h2><p class="hint">${PUBLIC ? 'بياناتك (التقدّم، الدوائر، الدفتر، الإعدادات) محفوظة في هذا الجهاز فقط. صدّرها إلى ملف لتنقلها إلى جهاز آخر أو تحفظها.' : 'صدّر دوائرك ودفترك وتقدّمك إلى ملف، أو استورد ملفًا من النسخة العامة.'}</p>
      <div class="row"><button class="btn exp">صدّر إلى ملف</button><label class="btn imp">استورد من ملف<input type="file" accept=".json,application/json" hidden></label></div></section>
    <section class="card"><h2>عن التطبيق</h2><p>مختبر إلكترونيات مجاني مبني على كتاب «أساسيات الإلكترونيات: تعلّمٌ بالتجربة والفهم». المحاكي يحلّ الدارة بطريقة تحليل العقد مثل برامج SPICE، فالأرقام التي تقرؤها قريبة مما ستقيسه بيدك يومًا ما — لكنه نموذج، فقد يختلف الواقع قليلًا.</p>${PUBLIC ? '<div class="row"><button class="btn pri shr">شارك التطبيق</button></div>' : ''}<p class="hint">الإصدار ${EL.VERSION || ''}</p></section></div>`);
  main.appendChild(el);
  const dfl = { theme: 'auto', big: false, sym: 'ansi', dots: true, dotSpeed: 1, vcolor: true, T: 25 };
  $$('[data-k]', el).forEach(i => {
    const k = i.dataset.k, v = s[k] !== undefined ? s[k] : dfl[k];
    if (i.type === 'checkbox') i.checked = !!v; else i.value = v;
    i.onchange = i.oninput = () => { D.set = { ...D.set, [k]: i.type === 'checkbox' ? i.checked : i.type === 'range' || i.type === 'number' ? +i.value : i.value }; if (k === 'T') EL.env.T = +i.value; saveSettings(); };
  });
  $('.cs', el).textContent = D.db ? 'متصل: المعلّم يستطيع إرسال المحاكاة والملاحظات إلى هنا، وقراءة واجباتك ودفترك.' : 'غير متصل الآن: افتح التطبيق من رابطه على claude.ai ليتصل بالمعلّم. البيانات تُحفظ في هذا المتصفح مؤقتًا.';
  $('pre', el).textContent = EL.NET_GUIDE;
  $('.exp', el).onclick = () => {
    const data = { app: 'elab', v: 1, at: nowISO(), prog: D.prog, set: D.set, hw: D.hw, book: D.book };
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' }));
    a.download = 'elab-backup-' + new Date().toISOString().slice(0, 10) + '.json'; document.body.appendChild(a); a.click(); a.remove(); toast('صُدّرت النسخة');
  };
  $('.imp input', el).onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const d = JSON.parse(await f.text()); if (d.app !== 'elab') throw 0;
      for (const c of d.hw || []) { const { id, ...r } = c; await put('homework', id, r); }
      for (const c of d.book || []) { const { id, ...r } = c; await put('notebook', id, r); }
      for (const k in d.prog || {}) if (!D.prog[k]) await setDone(k, true);
      if (d.set) { D.set = { ...D.set, ...d.set }; saveSettings(); }
      toast('استُوردت النسخة'); route();
    } catch (er) { toast('الملف غير صالح'); }
  };
  const sh = $('.shr', el); if (sh) sh.onclick = () => { const u = location.href.split('#')[0]; if (navigator.share) navigator.share({ title: 'مختبري', text: 'مختبر إلكترونيات مجاني بالعربي: دروس وتجارب ومحاكي دوائر وملتيمتر وراسم إشارة.', url: u }).catch(() => { }); else navigator.clipboard.writeText(u).then(() => toast('نُسخ الرابط')); };
  $('.cpy', el).onclick = () => navigator.clipboard && navigator.clipboard.writeText(EL.NET_GUIDE).then(() => toast('نُسخت'), () => { });
}

/* ================= اسأل المعلّم (من داخل التطبيق) ================= */
let sample = null, chat = LS.get('chat', []), busy = false;
async function initAsk() {
  try { sample = !PUBLIC && window.claude && claude.use ? await claude.use('sample') : null; } catch (e) { sample = null; }
  $('#askbtn').hidden = !sample;
}
function context() {
  const c = [];
  if (cur.page === 'lesson') { const L = BOOK.L[cur.arg]; c.push(`الطالب في الدرس ${cur.arg}: ${L.title}.` + (cur.lab && cur.lab.curLab ? ` التجربة المفتوحة: ${cur.lab.curLab.t}.` : '') + ` أفكار الدرس: ${(L.idea || []).join(' | ').replace(/<[^>]+>/g, '')}`); }
  else c.push('الطالب في صفحة: ' + cur.page);
  if (cur.stage && cur.stage.c) {
    c.push('الدارة المعروضة الآن بصيغة netlist:\n' + EL.toNet(cur.stage.json()));
    if (cur.lab && cur.lab.dmm && cur.lab.dmm.last) c.push(`قراءة الملتيمتر (${cur.stage.dmm.mode}): ${cur.lab.dmm.last.t} ${cur.lab.dmm.last.u || ''} ${cur.lab.dmm.last.a || ''}`);
    const w = Object.values(cur.stage.sim.warn || {}).map(x => x.msg); if (w.length) c.push('تحذيرات: ' + w.join(' | '));
  }
  return c.join('\n');
}
function renderChat() {
  const box = $('#ask .msgs');
  box.innerHTML = chat.length ? chat.map(m => `<div class="m ${m.role}">${text(m.content)}</div>`).join('') : '<p class="hint">اسأل عن الدرس أو عن الدارة التي أمامك. يستطيع المعلّم أن يبني لك دارة ويضعها في المختبر مباشرة.</p>';
  box.scrollTop = box.scrollHeight;
}
async function ask(q) {
  if (busy || !sample) return; busy = true;
  chat.push({ role: 'user', content: q }); renderChat();
  const sys = `أنت معلّم إلكترونيات صبور يدرّس طالبًا عربيًا من كتاب «أساسيات الإلكترونيات». أجب بالعربية الفصحى المبسّطة، باختصار ووضوح، مع أرقام ومعادلات عند الحاجة. لا تملك ذاكرة إلا هذه المحادثة.
السياق الحالي من التطبيق:
${context()}
أدواتك: load_circuit يضع دارة في مختبر الدوائر أمام الطالب (بصيغة netlist أدناه)، و add_note يكتب ملاحظة دائمة على درس. استعمل load_circuit حين يفيد أن يرى الطالب مثالًا يعمل.
${EL.NET_GUIDE}`;
  const msgs = chat.slice(-12).map((m, i, a) => ({ role: m.role, content: i === a.length - 1 && m.role === 'user' ? sys + '\n\nسؤال الطالب: ' + m.content : m.content }));
  const out = { role: 'assistant', content: '…' }; chat.push(out); renderChat();
  const last = $('#ask .msgs .m:last-child');
  try {
    const r = await sample(msgs, {
      cache: false,
      onText: ({ text: t }) => { out.content = t; if (last) last.textContent = t; },
      tools: [
        { name: 'load_circuit', description: 'ضع دارة في مختبر الدوائر أمام الطالب', inputSchema: { type: 'object', properties: { net: { type: 'string', description: 'الدارة بصيغة netlist' }, title: { type: 'string' } }, required: ['net'] },
          execute: ({ net, title }) => { const c = EL.parseNet(net); if (!c.parts.length) throw new Error('الدارة فارغة أو الصيغة خاطئة'); EL._pendingLoad = { name: title || 'دارة من المعلّم', c }; if (cur.page === 'lab') route(); else location.hash = '#lab'; return 'وُضعت الدارة (' + c.parts.length + ' قطعة)'; } },
        { name: 'add_note', description: 'اكتب ملاحظة دائمة للطالب على درس (تظهر كقائمة منسدلة)', inputSchema: { type: 'object', properties: { lesson: { type: 'string', description: 'رقم الدرس مثل 2-4 أو 0-2 للتمهيد' }, title: { type: 'string' }, body: { type: 'string' }, kind: { type: 'string', enum: ['توضيح', 'تنبيه', 'تمرين', 'معلومة'] } }, required: ['title', 'body'] },
          execute: async (o) => { if (!D.db) throw new Error('غير متصل بقاعدة البيانات'); await D.db.doc('notes/' + rid()).set({ lesson: o.lesson || '', title: o.title, body: o.body, kind: o.kind || 'توضيح', createdAt: nowISO(), by: 'app' }); return 'كُتبت الملاحظة'; } },
      ],
    });
    out.content = r.text || out.content;
  } catch (e) {
    out.content = e.code === 'rate_limited' ? 'كثرت الأسئلة، انتظر قليلًا ثم أعد المحاولة.' : e.code === 'not_granted' ? 'لم يُسمح للتطبيق بسؤال المعلّم.' : 'تعذّر الحصول على جواب: ' + (e.message || e.code);
    if (e.code === 'not_granted') $('#askbtn').hidden = true;
  }
  busy = false; chat = chat.slice(-30); LS.set('chat', chat); renderChat();
}

/* ================= تشغيل ================= */
function boot() {
  applySettings(); EL.env.T = D.set.T || 25;
  $$('.ni').forEach(i => i.innerHTML = EL.tile(i.dataset.i));
  $('#askbtn').onclick = () => { $('#ask').hidden = !$('#ask').hidden; renderChat(); if (!$('#ask').hidden) $('#ask textarea').focus(); };
  $('#ask .x').onclick = () => $('#ask').hidden = true;
  $('#ask .clr').onclick = () => { chat = []; LS.set('chat', chat); renderChat(); };
  $('#ask form').onsubmit = e => { e.preventDefault(); const t = $('#ask textarea'); const q = t.value.trim(); if (q) { t.value = ''; ask(q); } };
  $('#ask textarea').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('#ask form').requestSubmit(); } };
  route();
  initDB(); initAsk();
}
boot();
})();
