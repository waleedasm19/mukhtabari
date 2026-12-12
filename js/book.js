window.EL = window.EL || {}; EL.VERSION = '1.0.0';
/* بنية الكتاب: الأجزاء والفصول والدروس. ملفات lessonsN.js تملأ الدروس عبر BOOK.chap و BOOK.les.
   شكل الدرس: { id:'2-1', title, idea:[...], f:[صيغ], exp:{t, need, steps:[], see, q},
     labs:[{ t:'اسم التجربة', goal, net:'وصف الدارة', ctl:[...], tasks:[...], ans, logx:'c0'|'t', tab, fault, code }],
     widget:'اسم', wt:'عنوان', wo:{خيارات} } */
'use strict';
window.BOOK = {
  parts: ['تمهيد', 'الجزء الأول: الكهرباء التي نلمسها', 'الجزء الثاني: التحكّم والتوقيت', 'الجزء الثالث: الدوائر المتكاملة والمنطق الرقمي', 'الجزء الرابع: المغناطيسية والإشارة والصوت', 'الجزء الخامس: الحركة والبرمجة'],
  ch: [], L: {},
  chap(n, part, title) { const c = { n, part, title, lessons: [] }; this.ch.push(c); this._c = c; return c; },
  les(o) { o.ch = this._c.n; this._c.lessons.push(o); this.L[o.id] = o; return o; },
};
