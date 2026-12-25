"""Turns the raw shots from make-previews.cjs into 640x480 webp pictures.
A chart that nearly fits is made to fit; a much taller one is cut around its drawing, or from the top if it has none."""
import sys, os, json
from PIL import Image
src, out = sys.argv[1:3]
W, H, PAD = 640, 480, 18
w, h = W - 2 * PAD, H - 2 * PAD
for f in sorted(x for x in os.listdir(src) if x.endswith('.png')):
    im = Image.open(os.path.join(src, f)).convert('RGBA')
    art = json.load(open(os.path.join(src, f[:-4] + '.json')))
    tall = im.height * w / im.width
    top = 0
    if tall > h * 1.45 and art:
        a, b = art[0] * im.width, art[1] * im.width
        if b * w / im.width > h:                      # the drawing would be cut: start at the drawing
            top = max(0, round(a) - 6)
            im = im.crop((0, top, im.width, im.height if (b - a) * w / im.width < h else min(im.height, round(b) + 6)))
            tall = im.height * w / im.width
    scale = w / im.width * (h / tall if h < tall <= h * 1.45 else 1)
    im = im.resize((max(1, round(im.width * scale)), max(1, round(im.height * scale))), Image.LANCZOS)
    cut = im.height > h
    room = H - PAD if cut else h                       # a cut chart runs off the bottom edge
    im = im.crop((0, 0, im.width, min(room, im.height)))
    page = Image.new('RGBA', (W, H), (13, 30, 42, 255) if f.endswith('-dark.png') else (255, 255, 255, 255))
    page.alpha_composite(im, ((W - im.width) // 2, PAD if cut else (H - im.height) // 2))
    page.convert('RGB').save(os.path.join(out, f[:-4] + '.webp'), quality=72, method=6)
