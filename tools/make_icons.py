"""Draws the app icon, a K knitted in cream on teal stocking stitch, into src/pwa/.

Only needed when the icon changes: the PNGs are committed and build.js just copies them.
Run with: python3 tools/make_icons.py   (needs Pillow)
"""
import os
from PIL import Image, ImageDraw

K = ['1100011', '1100110', '1101100', '1111000', '1111000', '1101100', '1100110', '1100011']
KW, KH = len(K[0]), len(K)
GAP = (10, 90, 80)
TEAL = ((31, 132, 117), (23, 118, 104))
CREAM = ((246, 241, 228), (224, 216, 196))
OUT = os.path.join(os.path.dirname(__file__), '..', 'src', 'pwa')


def icon(size, cols=11, rows=12):
    """cols x rows stitches fill the square and the K sits in the middle 7 x 8.
    More cols and rows gives a smaller K with more margin (for maskable icons)."""
    n = size * 4
    img = Image.new('RGB', (n, n), GAP)
    d = ImageDraw.Draw(img)
    w, h = n / cols, n / rows
    c0, r0 = (cols - KW) // 2, (rows - KH) // 2
    rad = 0.16 * w
    for r in range(-1, rows + 1):
        for c in range(cols):
            on = 0 <= r - r0 < KH and 0 <= c - c0 < KW and K[r - r0][c - c0] == '1'
            x, y = c * w, r * h
            tip = (x + 0.5 * w, y + h)
            # each stitch is a V of two round-ended legs, the right one a shade darker
            for top_x, rgb in ((x + 0.22 * w, (CREAM if on else TEAL)[0]), (x + 0.78 * w, (CREAM if on else TEAL)[1])):
                top = (top_x, y + 0.05 * h)
                d.line([top, tip], fill=rgb, width=round(rad * 2))
                for px, py in (top, tip):
                    d.ellipse([px - rad, py - rad, px + rad, py + rad], fill=rgb)
    return img.resize((size, size), Image.LANCZOS)


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for name, size, grid in (('icon-180.png', 180, (11, 12)), ('icon-192.png', 192, (11, 12)),
                             ('icon-512.png', 512, (11, 12)), ('icon-maskable-512.png', 512, (13, 14))):
        icon(size, *grid).save(os.path.join(OUT, name), optimize=True)
        print(name)
