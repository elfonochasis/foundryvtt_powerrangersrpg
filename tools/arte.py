"""Genera el arte propio del sistema: estallido, interferencia y ciudad. Uso: python3 tools/arte.py"""
import math, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
D = "assets/arte/"

def estallido(w=1500, h=1000, cx=.60, cy=.44, semilla=7):
    rng = np.random.default_rng(semilla); random.seed(semilla)
    y, x = np.mgrid[0:h, 0:w].astype(np.float32); dx, dy = x - cx * w, y - cy * h
    r = np.hypot(dx, dy) / w; a = (np.arctan2(dy, dx) / (2 * math.pi)) % 1
    base = np.clip(1 - r * 1.25, 0, 1) ** 1.6 * .75
    for n, f, g in ((90, .5, 3.2), (260, .33, 2.2), (700, .2, 1.4)):
        v = rng.random(n) ** g; ini = rng.random(n) * .30 + .05
        i = (a * n).astype(int) % n; borde = np.abs((a * n) % 1 - .5) * 2
        base += v[i] * f * np.clip((r - ini[i]) * 4, 0, 1) * np.clip(1 - borde ** 4, 0, 1)
    img = Image.fromarray((np.clip(base, 0, 1) * 255).astype(np.uint8)).convert("L")
    capa = Image.new("L", (w * 2, h * 2), 0); d = ImageDraw.Draw(capa)
    luz = Image.new("L", (w * 2, h * 2), 0); dl = ImageDraw.Draw(luz)
    for _ in range(46):  # esquirlas de cristal que salen del centro
        t = random.random() * 2 * math.pi; q = random.uniform(.16, .72) * w; X, Y = 2 * (cx * w + math.cos(t) * q), 2 * (cy * h + math.sin(t) * q * .8)
        L = random.uniform(30, 190) * (.5 + q / w) * 2; A = L * random.uniform(.10, .26); ux, uy = math.cos(t), math.sin(t); px, py = -uy, ux
        p = [(X + ux * L, Y + uy * L), (X + px * A, Y + py * A), (X - ux * L * .45, Y - uy * L * .45), (X - px * A * .7, Y - py * A * .7)]
        d.polygon(p, fill=random.randint(60, 170)); dl.polygon([p[0], p[1], p[2]], fill=random.randint(150, 255))
    capa = capa.resize((w, h), Image.LANCZOS); luz = luz.resize((w, h), Image.LANCZOS)
    a1 = np.asarray(img, np.float32) / 255; c = np.asarray(capa, np.float32) / 255; l = np.asarray(luz, np.float32) / 255
    out = np.where(c > 0, a1 * .35 + c * .45, a1); out = np.clip(out + l * .42, 0, 1)
    Image.fromarray((out * 255).astype(np.uint8)).save(D + "estallido.webp", quality=80, method=6)

def interferencia(w=1400, h=800, semilla=3):
    rng = np.random.default_rng(semilla); y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    n = np.zeros((h, w), np.float32)
    for k, f in ((6, .5), (14, .3), (34, .2)):
        g = Image.fromarray((rng.random((k, k * 2)) * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC); n += np.asarray(g, np.float32) / 255 * f
    anillos = np.abs(np.sin((n * 7 + np.hypot(x - w * .3, y - h * .45) / w * 5) * math.pi)) ** 9
    out = np.clip(anillos * .8 + n * .25, 0, 1); i = 0
    while i < h:  # bandas desplazadas, como una señal que se rompe
        b = int(rng.integers(3, 46)); out[i:i + b] = np.roll(out[i:i + b], int(rng.normal(0, 26)), 1) * rng.uniform(.6, 1.05); i += b
    Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(.5)).save(D + "interferencia.webp", quality=76, method=6)

def ciudad(w=1600, h=700, semilla=11):
    random.seed(semilla); im = Image.new("LA", (w, h), (0, 0)); d = ImageDraw.Draw(im)
    for capa, (tono, alto, paso) in enumerate(((120, .74, 46), (70, .52, 62), (16, .32, 84))):
        x = -20
        while x < w:
            b = random.randint(paso // 2, paso + 30); a = int(h * alto * random.uniform(.45, 1)); y = h - a; d.rectangle([x, y, x + b, h], fill=(tono, 255))
            if random.random() < .3: d.rectangle([x + b * .3, y - 16, x + b * .7, y], fill=(tono, 255))
            if random.random() < .22: d.line([x + b / 2, y - 60, x + b / 2, y], fill=(tono, 255), width=3)
            if random.random() < .18: d.polygon([(x, y), (x + b, y - b * .5), (x + b, y)], fill=(tono, 255))
            if capa:
                for vy in range(y + 10, h, 15):
                    for vx in range(int(x) + 7, int(x + b) - 8, 13):
                        if random.random() < .24: d.rectangle([vx, vy, vx + 5, vy + 7], fill=(235, 255))
            x += b + random.randint(-4, 7)
    im.save(D + "ciudad.webp", quality=82, method=6)
estallido(); interferencia(); ciudad()
