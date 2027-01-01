"""Genera la web en los cinco idiomas. Uso: python3 generar.py (desde boox/_src).
El español es la fuente (_src/index.html y privacidad.es.html); textos.py lleva las traducciones.
GitHub Pages no publica las carpetas que empiezan por guion bajo."""
import os, re
from textos import T, P
AQUI = os.path.dirname(os.path.abspath(__file__)); WEB = os.path.dirname(AQUI)
L = ['es', 'en', 'fr', 'de', 'it']
N = ['Español', 'English', 'Français', 'Deutsch', 'Italiano']
ROT = ['Idioma', 'Language', 'Langue', 'Sprache', 'Lingua']
V = '11'
# Estadísticas de visitas (Cloudflare Web Analytics, sin cookies). Solo en workink.page, no en la copia de GitHub.
MEDIR = '''<script>
if(location.hostname==='workink.page'){const s=document.createElement('script');s.type='module';
s.src='https://static.cloudflareinsights.com/beacon.min.js?token=8c619eb050d04cffb8182bcf1cb530f7';document.body.append(s)}
</script>
'''
lee = lambda f: open(os.path.join(AQUI, f), encoding='utf-8').read()

def raiz(l): return './' if l == 'es' else '../'
def destino(l, d, pag):
    """Enlace de la página en idioma l a la misma página en idioma d."""
    return raiz(l) + ('' if d == 'es' else d + '/') + pag + ('?es' if d == 'es' else '')

def cabeza(l, pag):
    alt = ''.join(f'<link rel="alternate" hreflang="{d}" href="{destino(l, d, pag).replace("?es", "")}">\n' for d in L)
    if l != 'es': return alt
    # idioma del dispositivo: uno de los cinco o, si no, inglés. «?es» respeta a quien elige español.
    return alt + '''<script>
if(!/[?&]es\\b/.test(location.search)){const i=(navigator.language||'en').slice(0,2).toLowerCase();
if(i!=='es')location.replace((['fr','de','it'].includes(i)?i:'en')+'/%s'+location.hash)}
</script>
''' % pag

def menu(l, pag):
    k = L.index(l)
    op = ''.join(f'<a href="{destino(l, d, pag)}" lang="{d}" hreflang="{d}"{" aria-current=true" if d == l else ""}>{n}</a>' for d, n in zip(L, N))
    return f'<details class="idioma"><summary aria-label="{ROT[k]}: {N[k]}">{l.upper()}</summary><div>{op}</div></details>'

def comun(h, l, pag):
    h = h.replace('<html lang="es">', f'<html lang="{l}">').replace('<link rel="icon"', cabeza(l, pag) + '<link rel="icon"', 1)
    h = h.replace('</nav>\n</div></header>', '</nav>\n  ' + menu(l, pag) + '\n</div></header>', 1)
    h = h.replace('</body>', MEDIR + '</body>', 1)
    h = re.sub(r'estilo\.css\?v=\d+', 'estilo.css?v=' + V, h)
    if l != 'es':
        h = h.replace('"../', '"../../').replace('href="estilo', 'href="../estilo').replace('src="img/', 'src="../img/')
        for d in L: h = h.replace(f'"../../{d}/', f'"../{d}/')
        h = h.replace('href="../../?es', 'href="../?es').replace('href="../../privacidad.html', 'href="../privacidad.html')
        h = h.replace('hreflang="es" href="../../"', 'hreflang="es" href="../"')
    return h

def escribe(l, pag, h):
    d = WEB if l == 'es' else os.path.join(WEB, l)
    os.makedirs(d, exist_ok=True)
    open(os.path.join(d, pag or 'index.html'), 'w', encoding='utf-8').write(h)

base = lee('index.html')
for k, l in enumerate(L):
    h = base
    for fila in sorted(T, key=lambda f: -len(f[0])):
        assert fila[0] in base, fila[0]
        if k: h = h.replace(fila[0], '\0%d\0' % T.index(fila))
    if k: h = re.sub('\0(\\d+)\0', lambda m: T[int(m[1])][k], h)
    h = re.sub(r'src="img/(?!letra)', f'src="img/{l}/', h)
    if l == 'es': h = h.replace('href="privacidad.html"', 'href="privacidad.html?es"')
    else:  # el aviso de que solo reconoce español va antes de las ventajas
        nota = re.search(r'    <p class="nota">.*?</p>\n', h)[0]
        h = h.replace(nota, '')
        i = h.index('<ul>', h.index('id="ocr"')); h = h[:i].rstrip(' ') + nota.replace('"nota"', '"nota antes"') + '    ' + h[i:]
    escribe(l, '', comun(h, l, ''))
    t = P[l]; q = '?es' if l == 'es' else ''
    escribe(l, 'privacidad.html', comun(f'''<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{t[0]}</title>
<meta name="description" content="{t[1]}">
<meta name="robots" content="noindex">
<link rel="icon" href="../app/icon-192.png">
<link rel="stylesheet" href="estilo.css?v=0">
</head>
<body>
<header><div class="dentro">
  <a class="logo" href="./{q}">Workink</a>
  <nav><a href="./{q}#funciones">{t[2]}</a></nav>
</div></header>
<main class="banda"><article class="texto-legal">
{lee(f'privacidad.{l}.html')}</article></main>
<footer><div class="dentro"><nav><a href="./{q}">Workink</a><a href="../condiciones.html" hreflang="es">{t[3]}</a></nav></div></footer>
</body>
</html>
''', l, 'privacidad.html'))
