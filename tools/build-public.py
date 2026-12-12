#!/usr/bin/env python3
"""يبني النسخة العامة (تطبيق ويب قابل للتثبيت) في مجلد docs/ لنشرها على GitHub Pages.
الاستعمال: python3 tools/build-public.py   (ثم ارفع المستودع؛ GitHub Pages يقرأ من docs/)"""
import os, re, shutil, hashlib, json
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'docs')
shutil.rmtree(OUT, ignore_errors=True)
os.makedirs(os.path.join(OUT, 'js')); os.makedirs(os.path.join(OUT, 'icons'))
files = ['index.html']
for f in sorted(os.listdir(os.path.join(ROOT, 'js'))):
    if f.endswith('.js'):
        shutil.copy(os.path.join(ROOT, 'js', f), os.path.join(OUT, 'js', f)); files.append('js/' + f)
for f in sorted(os.listdir(os.path.join(ROOT, 'icons'))):
    shutil.copy(os.path.join(ROOT, 'icons', f), os.path.join(OUT, 'icons', f)); files.append('icons/' + f)
html = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
html = re.sub(r'<meta name="claude:search"[^>]*>\n?', '', html)
head = '''<meta name="description" content="مختبر إلكترونيات مجاني بالعربي: دروس وتجارب ومحاكي دوائر وملتيمتر وراسم إشارة ولوحة متحكّم.">
<meta name="theme-color" content="#111315">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="icons/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="icons/icon-180.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="مختبري">
<script>window.ELAB_PUBLIC = 1;</script>
'''
html = html.replace('</title>\n', '</title>\n' + head, 1)
html = html.replace('</body>', '''<script>if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('sw.js'));</script>
</body>''', 1)
open(os.path.join(OUT, 'index.html'), 'w', encoding='utf-8').write(html)
manifest = {"name": "مختبري — مختبر الإلكترونيات", "short_name": "مختبري", "lang": "ar", "dir": "rtl",
            "description": "مختبر إلكترونيات مجاني: دروس وتجارب ومحاكي دوائر.",
            "start_url": "./", "scope": "./", "display": "standalone", "orientation": "any",
            "background_color": "#ffffff", "theme_color": "#111315",
            "icons": [{"src": "icons/icon-192.png", "sizes": "192x192", "type": "image/png"},
                      {"src": "icons/icon-512.png", "sizes": "512x512", "type": "image/png"},
                      {"src": "icons/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"},
                      {"src": "icons/icon.svg", "sizes": "any", "type": "image/svg+xml"}]}
json.dump(manifest, open(os.path.join(OUT, 'manifest.webmanifest'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
files.append('manifest.webmanifest')
h = hashlib.sha1()
for f in files: h.update(open(os.path.join(OUT, f), 'rb').read())
ver = h.hexdigest()[:10]
sw = f'''// يعمل التطبيق بلا إنترنت بعد أول فتح. يتغيّر الإصدار تلقائيًا مع كل بناء.
const C = 'elab-{ver}', FILES = {json.dumps(['./'] + files)};
self.addEventListener('install', e => {{ e.waitUntil(caches.open(C).then(c => c.addAll(FILES))); self.skipWaiting(); }});
self.addEventListener('activate', e => {{ e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())); }});
self.addEventListener('fetch', e => {{
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (u.origin === location.origin) e.respondWith(caches.match(e.request, {{ ignoreSearch: true }}).then(r => r || fetch(e.request)));
  else if (/fonts\\.(googleapis|gstatic)\\.com/.test(u.host)) e.respondWith(caches.open(C + '-f').then(c => c.match(e.request).then(r => r || fetch(e.request).then(n => {{ c.put(e.request, n.clone()); return n; }}))));
}});
'''
open(os.path.join(OUT, 'sw.js'), 'w', encoding='utf-8').write(sw)
open(os.path.join(OUT, '.nojekyll'), 'w').write('')
print('built docs/ version', ver, len(files), 'files')
