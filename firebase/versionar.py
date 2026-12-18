"""Genera una ruta nueva cuando cambia el contenido de los scripts de la PWA."""
from pathlib import Path
import hashlib
import re

def versionar(out):
    html=(out/'index.html').read_text('utf8')
    worker=(out/'sw.js').read_text('utf8')
    for original,tag in [('assets/index-TwvF_rLQ.js','kardex'),('cargos.js','cargos'),('local.js','pwa')]:
        file=out/original
        digest=hashlib.sha256(file.read_bytes()).hexdigest()[:16]
        name=f'assets/{tag}-{digest}.js'
        assert original in html and original in worker
        file.replace(out/name)
        html=html.replace(original,name)
        worker=worker.replace(original,name)
    html=html.replace('<div id="root"></div>', '''<div id="root"><main class="page-wrapper" role="status">
    <p>Abriendo Kardex DSAM…</p>
    <p>Si el sistema tarda en abrir, <a href="./">vuelve a cargar la página</a>.</p>
  </main></div>''')
    worker=worker.replace('cache.addAll(app)', 'cache.addAll(app.map(path => new Request(new URL(path, self.registration.scope), {cache:"reload"})))')
    worker=worker.replace('self.clients.claim()', '''(async () => {
    await self.clients.claim();
    const versions = await caches.keys();
    await Promise.all(versions.filter(k => k.startsWith("kardex-dsam-") && k !== nameOfCache).map(k=>caches.delete(k)));
  })()''')
    worker=worker.replace('fetch(event.request)', 'fetch(event.request,{cache:"no-cache"})')
    worker=worker.replace('self.addEventListener("activate"', 'self.addEventListener("install", event => event.waitUntil(self.skipWaiting()));\nself.addEventListener("activate"')
    version=hashlib.sha256((html+worker).encode()).hexdigest()[:16]
    worker=re.sub(r'const nameOfCache = "[^"]+";',f'const nameOfCache = "kardex-dsam-{version}";',worker)
    (out/'index.html').write_bytes(html.encode())
    (out/'sw.js').write_bytes(worker.encode())
    for old in (out/'assets').glob('*.js'):
        if re.fullmatch(r'(kardex|cargos|pwa)-[0-9a-f]{16}\.js',old.name) and old.name not in html:
            old.unlink()

if __name__=='__main__':
    versionar(Path(__file__).resolve().parent/'public')
