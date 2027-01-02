"""Draws the app's own icon (four coloured tokens) for the web build.

    python3 tool/make_icons.py
"""
from PIL import Image, ImageDraw

COLORS = [(229, 57, 53), (46, 158, 72), (30, 123, 224), (249, 200, 14)]  # red, green, blue, yellow
BG = (20, 18, 43)


def icon(size, maskable=False):
    s = size * 4  # draw large, then shrink for smooth edges
    img = Image.new("RGB", (s, s), BG)
    d = ImageDraw.Draw(img)
    pad = s * (0.22 if maskable else 0.12)  # maskable icons keep a safe zone
    gap = s * 0.05
    cell = (s - 2 * pad - gap) / 2
    for i, c in enumerate(COLORS):
        x = pad + (i % 2) * (cell + gap)
        y = pad + (i // 2) * (cell + gap)
        d.rounded_rectangle([x, y, x + cell, y + cell], radius=cell * 0.22, fill=c)
        r = cell * 0.2
        cx, cy = x + cell / 2, y + cell / 2
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(255, 255, 255))
    return img.resize((size, size), Image.LANCZOS)


if __name__ == "__main__":
    icon(32).save("web/favicon.png")
    icon(192).save("web/icons/Icon-192.png")
    icon(512).save("web/icons/Icon-512.png")
    icon(192, maskable=True).save("web/icons/Icon-maskable-192.png")
    icon(512, maskable=True).save("web/icons/Icon-maskable-512.png")
