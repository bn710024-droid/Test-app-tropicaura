"""
Photos à la taille utile, en WebP (06/12/2026, 4G lente et Safari iPhone).

Une photo de 1024 × 1024 pixels, affichée dans une carte d'environ 450 pixels réels, coûte quatre fois
la mémoire nécessaire une fois décompressée. Sur l'étal (42 cartes), Safari sur iPhone manque de
mémoire graphique : rectangles noirs, zones figées, photos absentes. Et chaque PNG de 1,5 à 2 Mo
ralentit le chargement en 4G.

Ce script réduit les photos au plus grand côté utile, les enregistre en WebP (transparence gardée),
supprime le PNG remplacé et met à jour les `require` du code. Les proportions ne changent pas.

    python scripts/optimize-images.py
"""
import pathlib, re
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
# Dossier → plus grand côté en pixels (assez pour un écran d'iPhone, 3 pixels par point).
LIMITS = {'assets/produce': 720, 'assets/formats': 1080, 'assets/campaigns': 1280}
QUALITY = 82
CODE = [ROOT / 'lib/data.ts', ROOT / 'lib/catalog/embedded.ts']

renamed = {}
before = after = 0
for folder, limit in LIMITS.items():
    for f in sorted((ROOT / folder).iterdir()):
        if f.suffix.lower() not in ('.png', '.webp', '.jpg', '.jpeg'):
            continue
        size = f.stat().st_size
        im = Image.open(f)
        im.load()
        if f.suffix.lower() == '.webp' and max(im.size) <= limit and size < 250_000:
            continue
        before += size
        if max(im.size) > limit:
            k = limit / max(im.size)
            im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
        out = f.with_suffix('.webp')
        mode = 'RGBA' if im.mode in ('RGBA', 'LA', 'P') else 'RGB'
        im.convert(mode).save(out, 'WEBP', quality=QUALITY, method=6)
        after += out.stat().st_size
        if out != f:
            f.unlink()
            renamed[f.relative_to(ROOT / 'assets').as_posix()] = out.relative_to(ROOT / 'assets').as_posix()
        print(f'{f.relative_to(ROOT)} : {size // 1000} Ko -> {out.stat().st_size // 1000} Ko, {im.size[0]}x{im.size[1]}')

for path in CODE:
    text = path.read_text(encoding='utf-8')
    for old, new in renamed.items():
        text = re.sub(re.escape(old) + r"(?=['\"])", new, text)
    path.write_text(text, encoding='utf-8', newline='\n')
print(f'Total : {before / 1e6:.1f} Mo -> {after / 1e6:.1f} Mo, {len(renamed)} PNG remplacés')
