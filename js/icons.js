/* أيقونات ناعمة بألوان باستيل: مربع مستدير ملوّن وفيه رسم بخط داكن. EL.tile(name) يعيد SVG */
(function () {
  const C = { blue: '#6f8fd6', slate: '#97a3bd', gray: '#6b7286', teal: '#72b3a4', yellow: '#f4c86f', coral: '#ee8a82', peach: '#f19b78', sky: '#74b6e6', purple: '#958ad8', green: '#93cf91', rose: '#e891b2', sand: '#e6d3a8' };
  // كل رسم داخل مربع 48×48؛ f = تعبئة فاتحة، s = خط داكن
  const f = 'fill="#fff" fill-opacity=".9"', s = 'fill="none" stroke="#1b1f2e" stroke-opacity=".55" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"';
  const sf = `${f} stroke="#1b1f2e" stroke-opacity=".55" stroke-width="3" stroke-linejoin="round"`;
  const G = {
    home: ['coral', `<path d="M13 15c4-2 8-2 11 1 3-3 7-3 11-1v19c-4-2-8-2-11 1-3-3-7-3-11-1z" ${sf}/><path d="M24 16v19" ${s}/>`],
    lab: ['blue', `<rect x="11" y="13" width="26" height="22" rx="5" ${sf}/>${[0, 1, 2, 3].map(i => [0, 1].map(j => `<circle cx="${17 + i * 4.7}" cy="${20 + j * 8}" r="1.8" fill="#1b1f2e" fill-opacity=".5"/>`).join('')).join('')}`],
    teacher: ['teal', `<path d="M12 16a5 5 0 0 1 5-5h14a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5h-8l-7 6v-6a5 5 0 0 1-4-5z" ${sf}/><path d="M19 21h10M24 16v10" ${s}/>`],
    notebook: ['yellow', `<rect x="14" y="11" width="21" height="26" rx="4" ${sf}/><path d="M11 17h5M11 24h5M11 31h5M21 19h9M21 25h6" ${s}/>`],
    parts: ['peach', `<path d="M8 24h7M33 24h7" ${s}/><rect x="15" y="18" width="18" height="12" rx="6" ${sf}/><path d="M20 18v12M24 18v12M28 18v12" stroke="#1b1f2e" stroke-opacity=".45" stroke-width="2.4"/>`],
    settings: ['slate', `<circle cx="24" cy="24" r="9" ${sf}/><circle cx="24" cy="24" r="3.5" ${s}/>${[0, 45, 90, 135, 180, 225, 270, 315].map(a => `<path d="M24 11.5v3" ${s} transform="rotate(${a} 24 24)"/>`).join('')}`],
    // الفصول
    c0: ['yellow', `<rect x="14" y="10" width="20" height="28" rx="5" ${sf}/><rect x="18" y="14" width="12" height="7" rx="2" ${s}/><circle cx="24" cy="29" r="4" ${s}/>`],
    c1: ['sky', `<ellipse cx="24" cy="24" rx="14" ry="6" ${s} transform="rotate(-30 24 24)"/><ellipse cx="24" cy="24" rx="14" ry="6" ${s} transform="rotate(30 24 24)"/><circle cx="24" cy="24" r="4.5" ${sf}/>`],
    c2: ['peach', `<path d="M8 24h6l3-6 4 12 4-12 4 12 3-6h8" ${s}/>`],
    c3: ['green', `<rect x="13" y="15" width="20" height="18" rx="4" ${sf}/><path d="M33 21h3v6h-3M18 24h4M20 22v4M26 24h3" ${s}/>`],
    c4: ['coral', `<path d="M17 28v-7a7 7 0 0 1 14 0v7z" ${sf}/><path d="M15 28h18M20 28v9M28 28v6" ${s}/>`],
    c5: ['teal', `<rect x="10" y="17" width="28" height="14" rx="7" ${sf}/><circle cx="31" cy="24" r="4.5" fill="#1b1f2e" fill-opacity=".5"/>`],
    c6: ['blue', `<path d="M8 24h12M28 24h12M20 13v22M28 13v22" ${s}/>`],
    c7: ['purple', `<path d="M15 26v-5a9 9 0 0 1 18 0v5z" ${sf}/><path d="M18 26v11M24 26v11M30 26v11" ${s}/>`],
    c8: ['rose', `<path d="M13 35l10-10" ${s}/><rect x="21" y="12" width="9" height="20" rx="4.5" ${sf} transform="rotate(45 25.5 22)"/><circle cx="12" cy="36" r="2.5" fill="#1b1f2e" fill-opacity=".5"/>`],
    c9: ['slate', `<rect x="15" y="11" width="18" height="26" rx="3" ${sf}/><path d="M11 16h4M11 22h4M11 28h4M11 34h4M33 16h4M33 22h4M33 28h4M33 34h4" ${s}/><path d="M21 11a3 3 0 0 0 6 0" ${s}/>`],
    c10: ['sky', `<path d="M14 14h9a10 10 0 0 1 0 20h-9z" ${sf}/><path d="M8 19h6M8 29h6M33 24h7" ${s}/>`],
    c11: ['coral', `<path d="M18 13h12M18 24h12M18 35h12M17 14v9M31 14v9M17 25v9M31 25v9" stroke="#fff" stroke-opacity=".95" stroke-width="4" stroke-linecap="round"/>`],
    c12: ['peach', `<path d="M14 13v11a10 10 0 0 0 20 0V13" fill="none" stroke="#fff" stroke-opacity=".9" stroke-width="7"/><path d="M14 13v4M34 13v4" stroke="#1b1f2e" stroke-opacity=".55" stroke-width="7"/>`],
    c13: ['green', `<rect x="10" y="13" width="28" height="22" rx="5" ${sf}/><path d="M13 24c3-8 6-8 8 0s5 8 8 0 5-8 6-3" ${s}/>`],
    c14: ['purple', `<path d="M12 20h6l8-7v22l-8-7h-6z" ${sf}/><path d="M31 19a7 7 0 0 1 0 10M35 15a12 12 0 0 1 0 18" ${s}/>`],
    c15: ['teal', `<circle cx="22" cy="24" r="10" ${sf}/><circle cx="22" cy="24" r="3" ${s}/><path d="M32 24h7" ${s}/>`],
    c16: ['blue', `<rect x="11" y="12" width="26" height="24" rx="4" ${sf}/><rect x="19" y="20" width="10" height="9" rx="2" ${s}/><path d="M21 12V9h6v3" ${s}/>`],
  };
  EL.tileColors = C;
  EL.tile = (name, cls = '') => { const g = G[name] || G.home; return `<svg class="tile ${cls}" viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="13" fill="${C[g[0]]}"/><rect x="2.5" y="2.5" width="43" height="43" rx="11" fill="none" stroke="#fff" stroke-opacity=".18" stroke-width="1.5"/>${g[1]}</svg>`; };
  EL.tileColor = name => C[(G[name] || G.home)[0]];
})();
