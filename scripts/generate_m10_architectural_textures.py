#!/usr/bin/env python3
"""
Milestone 10: Generate photorealistic Song/Ming Chinese architectural textures:
1. window_lattice_diff.jpg (1024x512): Warm candlelit mulberry paper behind intricate dark-mahogany
   geometric Chinese latticework (chuangling), eliminating flat yellow window washout.
2. plaque_calligraphy_diff.jpg (512x256): Weathered obsidian-lacquer temple signboard (bian'e)
   with antique gold border and martial brush strokes.
"""
import math
import os
import random
from PIL import Image, ImageDraw, ImageFilter

os.makedirs("public/assets/textures", exist_ok=True)
rng = random.Random(1008)


def make_window_lattice():
    w, h = 1024, 512
    img = Image.new("RGB", (w, h), (30, 18, 12))
    px = img.load()

    # Warm interior candlelit mulberry-paper gradient (warm amber center, deep umber corners)
    for y in range(h):
        ny = (y / (h - 1)) * 2.0 - 1.0
        for x in range(w):
            nx = (x / (w - 1)) * 2.0 - 1.0
            # Soft multi-candle interior warm glow across 4 window bays
            bay = ((x % 256) / 256.0) * 2.0 - 1.0
            dist = math.sqrt((bay * 0.82) ** 2 + (ny * 1.15) ** 2)
            glow = max(0.0, 1.0 - dist * 0.68) ** 1.35
            # Subtle paper fiber variation
            fiber = (math.sin(x * 0.17 + y * 0.05) * 0.5 + math.cos(y * 0.23 - x * 0.03) * 0.5) * 6.0
            r = int(max(18, min(255, 86 + glow * 142 + fiber)))
            g = int(max(12, min(255, 48 + glow * 96 + fiber * 0.7)))
            b = int(max(8, min(255, 22 + glow * 36 + fiber * 0.3)))
            px[x, y] = (r, g, b)

    draw = ImageDraw.Draw(img)
    wood_dark = (34, 21, 14)
    wood_mid = (56, 35, 22)
    wood_hi = (78, 50, 32)

    # Outer heavy timber frame
    draw.rectangle([0, 0, w - 1, h - 1], outline=wood_dark, width=22)
    draw.rectangle([22, 22, w - 23, h - 23], outline=wood_mid, width=6)

    # 4 vertical window bay mullions + Chinese ice-ray / step-fret geometric lattice inside each bay
    for b in range(4):
        x0 = b * 256
        x1 = x0 + 256
        draw.rectangle([x0, 0, x0 + 14, h], fill=wood_dark)
        draw.rectangle([x1 - 14, 0, x1, h], fill=wood_dark)
        # Upper and lower horizontal rails
        draw.rectangle([x0, 118, x1, 134], fill=wood_dark)
        draw.rectangle([x0, h - 134, x1, h - 118], fill=wood_dark)
        # Center vertical stile + inner carved diamond/octagonal fretwork
        cx = x0 + 128
        cy = h // 2
        draw.rectangle([cx - 6, 20, cx + 6, h - 20], fill=wood_dark)
        # Horizontal sub-bars
        for gy in [68, 192, 256, 320, 444]:
            draw.rectangle([x0 + 14, gy - 4, x1 - 14, gy + 4], fill=wood_mid)
        # Vertical sub-bars
        for gx in [x0 + 68, x0 + 188]:
            draw.rectangle([gx - 4, 20, gx + 4, h - 20], fill=wood_mid)
        # Ornate corner fretwork squares (huiwen)
        for rx in [x0 + 28, x1 - 58]:
            for ry in [148, h - 178]:
                draw.rectangle([rx, ry, rx + 30, ry + 30], outline=wood_dark, width=5)
        # Central wooden medallion ring
        draw.ellipse([cx - 38, cy - 38, cx + 38, cy + 38], outline=wood_dark, width=8)
        draw.ellipse([cx - 26, cy - 26, cx + 26, cy + 26], outline=wood_hi, width=3)

    img = img.filter(ImageFilter.GaussianBlur(radius=0.5))
    img.save("public/assets/textures/window_lattice_diff.jpg", quality=92)
    print("SAVED public/assets/textures/window_lattice_diff.jpg")


def make_plaque_calligraphy():
    w, h = 512, 256
    img = Image.new("RGB", (w, h), (22, 18, 16))
    draw = ImageDraw.Draw(img)

    # Subtle weathered wood grain lines
    for y in range(0, h, 3):
        v = 18 + int(6 * math.sin(y * 0.14))
        draw.line([(0, y), (w, y)], fill=(v + 4, v + 1, v))

    # Antique gilded bronze border
    draw.rectangle([10, 10, w - 11, h - 11], outline=(186, 146, 74), width=8)
    draw.rectangle([24, 24, w - 25, h - 25], outline=(118, 88, 42), width=3)

    # Stylized bold gold martial calligraphy brush emblems (original abstract brush strokes)
    gold = (224, 186, 102)
    centers = [118, 210, 302, 394]
    for idx, cx in enumerate(centers):
        cy = 128
        # Horizontal top brush stroke
        draw.line([(cx - 28, cy - 36), (cx + 28, cy - 40)], fill=gold, width=10)
        # Central vertical spine
        draw.line([(cx, cy - 48), (cx - 2, cy + 46)], fill=gold, width=11)
        # Sweeping left/right martial strokes (varied per glyph)
        if idx % 2 == 0:
            draw.line([(cx - 24, cy - 6), (cx + 24, cy - 10)], fill=gold, width=8)
            draw.line([(cx - 30, cy + 36), (cx, cy + 4)], fill=gold, width=9)
            draw.line([(cx, cy + 4), (cx + 30, cy + 38)], fill=gold, width=9)
        else:
            draw.rectangle([cx - 22, cy - 18, cx + 22, cy + 16], outline=gold, width=7)
            draw.line([(cx - 32, cy + 38), (cx + 32, cy + 34)], fill=gold, width=9)

    # Red cinnabar artist seal stamp on far left
    draw.rectangle([42, 104, 68, 152], fill=(158, 34, 26), outline=(204, 64, 48), width=2)

    img = img.filter(ImageFilter.GaussianBlur(radius=0.4))
    img.save("public/assets/textures/plaque_calligraphy_diff.jpg", quality=92)
    print("SAVED public/assets/textures/plaque_calligraphy_diff.jpg")


if __name__ == "__main__":
    make_window_lattice()
    make_plaque_calligraphy()
    print("M10_ARCH_TEXTURES_DONE")
