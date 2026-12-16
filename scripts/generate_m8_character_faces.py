#!/usr/bin/env python3
"""
Generate distinct 1024x1024 warrior face diffuse textures for Lin Xuan (Sword-Scholar)
and Su Ling (River-Mist Shadow), matching hero_head_sculpt.glb 1:1 UVs.
"""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter


def make_face(out_path: str, skin_rgb: tuple, brow_slope: int, has_scar: bool, lip_rgb: tuple, cheek_blush: float):
    size = 1024
    img = Image.new("RGB", (size, size), skin_rgb)
    arr = np.asarray(img, dtype=np.float32)

    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    u = xx / size
    v = yy / size
    du = u - 0.5

    warm = np.exp(-(((du - 0.095) / 0.055) ** 2 + ((v - 0.54) / 0.06) ** 2)) + \
           np.exp(-(((du + 0.095) / 0.055) ** 2 + ((v - 0.54) / 0.06) ** 2)) + \
           0.6 * np.exp(-(((du) / 0.03) ** 2 + ((v - 0.54) / 0.07) ** 2))
    arr[:, :, 0] += warm * (22.0 + cheek_blush * 16.0)
    arr[:, :, 1] += warm * 5.0
    arr[:, :, 2] -= warm * 3.0

    hl = np.exp(-(((du) / 0.085) ** 2 + ((v - 0.36) / 0.035) ** 2)) + \
         0.85 * np.exp(-(((du) / 0.015) ** 2 + ((v - 0.52) / 0.075) ** 2))
    arr += hl[:, :, None] * 18.0

    ao = (
        0.34 * np.exp(-(((du + 0.068) / 0.036) ** 2 + ((v - 0.445) / 0.025) ** 2))
        + 0.34 * np.exp(-(((du - 0.068) / 0.036) ** 2 + ((v - 0.445) / 0.025) ** 2))
        + 0.26 * np.exp(-(((du) / 0.03) ** 2 + ((v - 0.618) / 0.015) ** 2))
        + 0.20 * np.exp(-(((du) / 0.036) ** 2 + ((v - 0.748) / 0.016) ** 2))
        + 0.34 * np.clip((v - 0.84) / 0.16, 0.0, 1.0)
        + 0.24 * np.clip((np.abs(du) - 0.19) / 0.15, 0.0, 1.0)
    )
    arr *= (1.0 - np.clip(ao, 0.0, 0.64))[:, :, None]

    rng = np.random.default_rng(42)
    arr += rng.normal(0.0, 2.4, (size, size)).astype(np.float32)[:, :, None]

    img = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))
    draw = ImageDraw.Draw(img, "RGBA")

    # Hair crown & graceful framing locks
    draw.rectangle([0, 0, size, int(size * 0.26)], fill=(18, 16, 18, 255))
    draw.rectangle([0, 0, int(size * 0.20), size], fill=(18, 16, 18, 245))
    draw.rectangle([int(size * 0.80), 0, size, size], fill=(18, 16, 18, 245))
    draw.polygon([(205, 250), (260, 260), (242, 580), (205, 610)], fill=(20, 18, 20, 230))
    draw.polygon([(819, 250), (764, 260), (782, 580), (819, 610)], fill=(20, 18, 20, 230))

    # Eyebrows
    draw.polygon([(388, 404 - brow_slope), (478, 412), (482, 422), (392, 414 - brow_slope)], fill=(22, 18, 16, 235))
    draw.polygon([(636, 404 - brow_slope), (546, 412), (542, 422), (632, 414 - brow_slope)], fill=(22, 18, 16, 235))

    # Expressive eyes + catchlights
    for cx in [442, 582]:
        cy = 462
        draw.arc([cx - 34, cy - 22, cx + 34, cy + 16], start=190, end=350, fill=(76, 48, 38, 160), width=3)
        draw.ellipse([cx - 28, cy - 11, cx + 28, cy + 11], fill=(226, 214, 204, 245))
        draw.ellipse([cx - 12, cy - 11, cx + 12, cy + 11], fill=(28, 20, 18, 255))
        draw.ellipse([cx - 6, cy - 6, cx + 6, cy + 6], fill=(8, 7, 8, 255))
        draw.ellipse([cx - 5, cy - 6, cx - 1, cy - 2], fill=(255, 250, 240, 240))
        draw.arc([cx - 32, cy - 13, cx + 32, cy + 12], start=185, end=355, fill=(18, 14, 14, 250), width=5)

    # Nostrils
    draw.ellipse([488, 606, 504, 616], fill=(82, 52, 40, 175))
    draw.ellipse([520, 606, 536, 616], fill=(82, 52, 40, 175))

    # Lips
    draw.polygon([(468, 714), (496, 700), (512, 706), (528, 700), (556, 714), (512, 720)], fill=lip_rgb + (220,))
    draw.polygon([(474, 716), (550, 716), (532, 736), (492, 736)], fill=(min(255, lip_rgb[0] + 14), min(255, lip_rgb[1] + 10), min(255, lip_rgb[2] + 10), 210))
    draw.line([(468, 715), (556, 715)], fill=(78, 42, 38, 225), width=3)

    if has_scar:
        draw.line([(398, 520), (434, 578)], fill=(136, 86, 72, 120), width=3)

    img = img.filter(ImageFilter.GaussianBlur(radius=0.7))
    img.save(out_path, quality=93)
    print(f"SAVED {out_path}")


if __name__ == "__main__":
    # Lin Xuan: noble clean-shaven sword-scholar
    make_face("public/assets/textures/warrior_face_linxuan_diff.jpg", (184, 136, 106), brow_slope=6, has_scar=False, lip_rgb=(146, 86, 74), cheek_blush=0.2)
    # Su Ling: agile river-mist assassin with subtle crimson lip tint & sleek winged liner
    make_face("public/assets/textures/warrior_face_suling_diff.jpg", (196, 150, 122), brow_slope=8, has_scar=False, lip_rgb=(172, 72, 68), cheek_blush=0.65)
