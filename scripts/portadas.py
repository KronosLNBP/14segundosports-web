"""Genera portadas gráficas propias (sin fotos de terceros) para las notas.

Uso:  python3 scripts/portadas.py            → genera las que falten
      python3 scripts/portadas.py --todas    → regenera todas

Lee data/portadas.json (una entrada por slug de nota) y escribe
public/img/portadas/<slug>.png (sitio, sin texto) y <slug>-social.png (redes, con titular), 1200x675.
En la nota se usa:  imagen: /img/portadas/<slug>.png

Tipos de portada:
  "vs"    → dos equipos frente a frente:   {"tipo":"vs","a":"SAS","b":"DAL","colorA":"#..","colorB":"#.."}
  "dato"  → un número grande:              {"tipo":"dato","numero":"45","etiqueta":"puntos","color":"#.."}
  "texto" → solo titular sobre color:      {"tipo":"texto","color":"#.."}
Campos comunes: "kicker" (línea superior), "titulo" (texto grande), "pie" (línea inferior opcional).
"""
import json, os, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W, H = 1200, 675
NARANJA = (255, 107, 0)


def fuente(peso, tam):
    rutas = {
        'black': ['/usr/share/fonts/opentype/inter/InterDisplay-Black.otf', '/usr/share/fonts/truetype/dejavu/DejaVuSansCondensed-Bold.ttf'],
        'bold': ['/usr/share/fonts/opentype/inter/Inter-Bold.otf', '/usr/share/fonts/truetype/dejavu/DejaVuSansCondensed-Bold.ttf'],
        'cond': ['/usr/share/fonts/truetype/dejavu/DejaVuSansCondensed-Bold.ttf'],
    }[peso]
    for r in rutas:
        if os.path.exists(r):
            return ImageFont.truetype(r, tam)
    return ImageFont.load_default()


def hex2rgb(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def envolver(draw, texto, f, ancho):
    palabras, lineas, actual = texto.split(), [], ''
    for p in palabras:
        prueba = (actual + ' ' + p).strip()
        if draw.textlength(prueba, font=f) <= ancho:
            actual = prueba
        else:
            if actual:
                lineas.append(actual)
            actual = p
    if actual:
        lineas.append(actual)
    return lineas


def titular(draw, texto, x, y, ancho, alto_max, tam=64, minimo=34):
    texto = texto.upper()
    while tam >= minimo:
        f = fuente('black', tam)
        lineas = envolver(draw, texto, f, ancho)
        alto = len(lineas) * int(tam * 1.06)
        cabe = all(draw.textlength(ln, font=f) <= ancho for ln in lineas)
        if alto <= alto_max and len(lineas) <= 4 and cabe:
            break
        tam -= 3
    yy = y
    for ln in lineas:
        draw.text((x, yy), ln, font=f, fill=(255, 255, 255))
        yy += int(tam * 1.06)
    return yy


def fondo(color):
    base = Image.new('RGB', (W, H), (20, 20, 22))
    capa = Image.new('RGB', (W, H), color)
    # degradado diagonal del color hacia el gris oscuro
    # más color a la izquierda, se desvanece hacia la derecha (sin bordes duros)
    horiz = Image.linear_gradient('L').transpose(Image.Transpose.ROTATE_90).resize((W, H))
    vert = Image.linear_gradient('L').resize((W, H))
    mascara = Image.blend(horiz, vert.transpose(Image.Transpose.FLIP_TOP_BOTTOM), 0.35)
    mascara = mascara.point(lambda v: int(v * 0.8))
    base = Image.composite(capa, base, mascara)
    d = ImageDraw.Draw(base, 'RGBA')
    # líneas diagonales de marca
    d.line([(W * 0.50, 0), (W * 0.30, H)], fill=(255, 107, 0, 150), width=4)
    d.line([(W * 0.56, 0), (W * 0.36, H)], fill=(0, 180, 255, 110), width=3)
    # textura de puntos sutil
    for yy in range(0, H, 6):
        for xx in range(0, W, 6):
            if (xx + yy) % 12 == 0:
                d.point((xx, yy), fill=(255, 255, 255, 10))
    return base


def logo(img):
    ruta = os.path.join(RAIZ, 'public/img/marca/logo-14-blanco.png')
    if not os.path.exists(ruta):
        return
    lg = Image.open(ruta).convert('RGBA')
    lg.thumbnail((86, 108))
    img.paste(lg, (W - lg.width - 40, H - lg.height - 34), lg)


def circulo_equipo(d, cx, cy, r, sigla, color):
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=color + (255,), outline=(255, 255, 255, 230), width=6)
    f = fuente('black', int(r * (0.72 if len(sigla) <= 3 else 0.55)))
    w = d.textlength(sigla, font=f)
    bb = f.getbbox(sigla)
    d.text((cx - w / 2, cy - (bb[3] + bb[1]) / 2), sigla, font=f, fill=(255, 255, 255))


def portada(spec, salida, con_texto=True):
    color = hex2rgb(spec.get('color') or spec.get('colorA') or '#ff6b00')
    img = fondo(color)
    d = ImageDraw.Draw(img, 'RGBA')
    tipo = spec.get('tipo', 'texto')

    # zona izquierda (gráfico) y derecha (texto)
    if tipo == 'vs' and not con_texto:
        circulo_equipo(d, W // 2 - 150, 310, 135, spec['a'], hex2rgb(spec['colorA']))
        circulo_equipo(d, W // 2 + 150, 360, 135, spec['b'], hex2rgb(spec['colorB']))
        fv = fuente('black', 50)
        d.text((W // 2 - d.textlength('VS', font=fv) / 2, 470), 'VS', font=fv, fill=NARANJA)
    elif tipo == 'dato' and not con_texto:
        tam = 300
        while tam > 80 and d.textlength(spec['numero'], font=fuente('black', tam)) > 760:
            tam -= 6
        fn = fuente('black', tam)
        d.text((W / 2 - d.textlength(spec['numero'], font=fn) / 2, 300 - int(tam * 0.85)), spec['numero'], font=fn, fill=(255, 255, 255))
        fe = fuente('cond', 40)
        yy = 360
        for ln in envolver(d, spec.get('etiqueta', '').upper(), fe, 800):
            d.text((W / 2 - d.textlength(ln, font=fe) / 2, yy), ln, font=fe, fill=NARANJA)
            yy += 48
    elif tipo == 'vs':
        circulo_equipo(d, 190, 300, 125, spec['a'], hex2rgb(spec['colorA']))
        circulo_equipo(d, 380, 430, 105, spec['b'], hex2rgb(spec['colorB']))
        fv = fuente('black', 46)
        d.text((290, 520), 'VS', font=fv, fill=NARANJA)
        x_txt = 560
    elif tipo == 'dato':
        tam = 240
        while tam > 80 and d.textlength(spec['numero'], font=fuente('black', tam)) > 450:
            tam -= 6
        fn = fuente('black', tam)
        d.text((60, 330 - int(tam * 0.95)), spec['numero'], font=fn, fill=(255, 255, 255))
        fe = fuente('cond', 34)
        yy = 410
        for ln in envolver(d, spec.get('etiqueta', '').upper(), fe, 440):
            d.text((66, yy), ln, font=fe, fill=NARANJA)
            yy += 42
        x_txt = 560
    else:
        x_txt = 70

    if not con_texto:
        d.rectangle([0, H - 14, W, H], fill=NARANJA)
        img.save(salida, 'PNG', optimize=True)
        return
    ancho = W - x_txt - 60
    fk = fuente('cond', 26)
    kicker = spec.get('kicker', '').upper()
    d.rectangle([x_txt, 96, x_txt + 8, 128], fill=NARANJA)
    d.text((x_txt + 22, 96), kicker, font=fk, fill=(255, 200, 160))
    yfin = titular(d, spec['titulo'], x_txt, 150, ancho, 360, tam=64 if tipo != 'texto' else 76)
    if spec.get('pie'):
        fp = fuente('bold', 26)
        d.text((x_txt, min(yfin + 18, H - 110)), spec['pie'], font=fp, fill=(220, 220, 228))

    # banda inferior de marca
    d.rectangle([0, H - 14, W, H], fill=NARANJA)
    fm = fuente('cond', 20)
    d.text((40, H - 50), '14SEGUNDOSPORTS.COM.MX', font=fm, fill=(200, 200, 208))
    logo(img)
    img.save(salida, 'PNG', optimize=True)


def main():
    todas = '--todas' in sys.argv
    specs = json.load(open(os.path.join(RAIZ, 'data/portadas.json'), encoding='utf-8'))
    destino = os.path.join(RAIZ, 'public/img/portadas')
    os.makedirs(destino, exist_ok=True)
    n = 0
    for slug, spec in specs.items():
        if slug.startswith('_'):
            continue
        web = os.path.join(destino, f'{slug}.png')          # para el sitio (sin texto: el sitio pone el título)
        social = os.path.join(destino, f'{slug}-social.png')  # para redes y vista previa al compartir (con titular)
        if os.path.exists(web) and os.path.exists(social) and not todas:
            continue
        portada(spec, web, con_texto=False)
        portada(spec, social, con_texto=True)
        n += 1
        print('✔', slug)
    print(f'{n} portadas generadas')


if __name__ == '__main__':
    main()
