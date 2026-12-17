#!/usr/bin/env python3
"""
High-Resolution (1024x1024) Procedural Murim Character & Armor PBR Texture Generator.
Generates:
  - shanwenjia_diff.jpg / shanwenjia_nor_gl.jpg / shanwenjia_rough.jpg (Iconic Chinese mountain-pattern scale armor!)
  - brocade_diff.jpg / brocade_nor_gl.jpg (Embroidered dark silk cloud-scroll brocade!)
  - warrior_face_diff.jpg (Warm shaded anatomical martial warrior face/skin map!)
"""
import os
import math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = "public/assets/textures"
os.makedirs(OUT, exist_ok=True)


def height_to_normal(h: np.ndarray, strength: float = 3.2) -> Image.Image:
    """Convert a 2D float heightmap (0..1) into an OpenGL normal map (RGB)."""
    gx = (np.roll(h, -1, axis=1) - np.roll(h, 1, axis=1)) * strength
    gy = (np.roll(h, -1, axis=0) - np.roll(h, 1, axis=0)) * strength
    nx = -gx
    ny = gy
    nz = np.ones_like(h)
    norm = np.sqrt(nx * nx + ny * ny + nz * nz) + 1e-6
    rgb = np.stack([
        ((nx / norm) * 0.5 + 0.5) * 255.0,
        ((ny / norm) * 0.5 + 0.5) * 255.0,
        ((nz / norm) * 0.5 + 0.5) * 255.0,
    ], axis=-1)
    return Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8), mode="RGB")


def generate_shanwenjia_armor(size=1024):
    """Authentic Chinese Mountain-Pattern Armor (Shanwenjia) — interlocking Y/M bronze-iron scales!"""
    y, x = np.mgrid[0:size, 0:size].astype(np.float32)
    # Repeating scale tile grid
    tile_x = 64.0
    tile_y = 48.0
    row = np.floor(y / tile_y)
    u = ((x + (row % 2) * (tile_x * 0.5)) % tile_x) / tile_x  # 0..1
    v = (y % tile_y) / tile_y  # 0..1

    # Mountain-pattern (山) interlocking scale relief
    cx = np.abs(u - 0.5) * 2.0  # 0 at center, 1 at edge
    arch = np.clip(1.0 - (cx ** 1.6) * 0.85 - (1.0 - v) * 0.35, 0.0, 1.0)
    # Central vertical spine ridge + beveled edges
    spine = np.exp(-((cx / 0.14) ** 2)) * 0.25
    groove = np.exp(-(((v - 0.06) / 0.05) ** 2)) * 0.45 + np.exp(-(((cx - 0.92) / 0.07) ** 2)) * 0.38
    # Fine hammered metal micro-noise
    rng = np.random.default_rng(42)
    noise = rng.normal(0.0, 0.03, (size, size)).astype(np.float32)
    h = np.clip(0.28 + arch * 0.58 + spine - groove + noise, 0.0, 1.0)

    # Diffuse: dark gunmetal iron with burnished antique bronze highlights on ridges & crimson cord lacing
    base_r = 46 + h * 72 + spine * 85
    base_g = 42 + h * 60 + spine * 62
    base_b = 38 + h * 46 + spine * 28
    # Crimson silk lacing knots between scales
    knot = np.exp(-(((cx - 0.0) / 0.12) ** 2) - (((v - 0.14) / 0.09) ** 2))
    r = base_r * (1.0 - knot * 0.7) + knot * 135
    g = base_g * (1.0 - knot * 0.8) + knot * 26
    b = base_b * (1.0 - knot * 0.8) + knot * 22
    diff = np.stack([r, g, b], axis=-1)
    Image.fromarray(np.clip(diff, 0, 255).astype(np.uint8)).save(f"{OUT}/shanwenjia_diff.jpg", quality=90)

    # Normal map
    nor = height_to_normal(h, strength=5.5)
    nor.save(f"{OUT}/shanwenjia_nor_gl.jpg", quality=90)

    # Roughness: burnished ridges smoother (darker), grooves rougher (brighter)
    rough = np.clip((0.72 - h * 0.42 + groove * 0.35) * 255.0, 40, 240).astype(np.uint8)
    Image.fromarray(rough, mode="L").save(f"{OUT}/shanwenjia_rough.jpg", quality=90)
    print("GEN shanwenjia 1024x1024 PBR OK")


def generate_brocade_silk(size=1024):
    """Woven dark Chinese silk brocade with embossed gold-thread cloud scrolls (xiangyun)."""
    y, x = np.mgrid[0:size, 0:size].astype(np.float32)
    # Fine silk twill weave
    weave = 0.08 * np.sin(x * 1.15 + y * 0.45) + 0.06 * np.cos(y * 1.35 - x * 0.35)

    # Draw cloud-scroll motif on a tileable mask
    mask_img = Image.new("L", (size, size), 0)
    draw = ImageDraw.Draw(mask_img)
    step = 128
    for gy in range(0, size, step):
        for gx in range(0, size, step):
            ox = gx + (step // 2 if (gy // step) % 2 else 0)
            # Interlocking diamond lattice + cloud spirals
            draw.ellipse([ox - 28, gy - 20, ox + 28, gy + 20], outline=190, width=4)
            draw.arc([ox - 48, gy - 32, ox + 12, gy + 28], start=30, end=270, fill=220, width=4)
            draw.arc([ox - 12, gy - 28, ox + 48, gy + 32], start=210, end=90, fill=220, width=4)
            draw.ellipse([ox - 8, gy - 8, ox + 8, gy + 8], fill=240)
    mask_img = mask_img.filter(ImageFilter.GaussianBlur(radius=1.2))
    motif = np.asarray(mask_img, dtype=np.float32) / 255.0

    # Subtle fabric wrinkles
    wrinkle = 0.12 * np.sin(x * 0.018 + np.sin(y * 0.015) * 2.0) + 0.08 * np.cos(y * 0.025)
    h = np.clip(0.45 + weave + motif * 0.32 + wrinkle, 0.0, 1.0)

    # Neutral dark grey-charcoal silk with subtle gold motif (tinted by character primaryColor in Three.js!)
    base = 152 + weave * 35 + wrinkle * 28
    r = base * (1.0 - motif * 0.25) + motif * 238
    g = base * (1.0 - motif * 0.28) + motif * 204
    b = base * (1.0 - motif * 0.40) + motif * 136
    diff = np.stack([r, g, b], axis=-1)
    Image.fromarray(np.clip(diff, 0, 255).astype(np.uint8)).save(f"{OUT}/brocade_diff.jpg", quality=90)

    nor = height_to_normal(h, strength=3.4)
    nor.save(f"{OUT}/brocade_nor_gl.jpg", quality=90)
    print("GEN brocade 1024x1024 PBR OK")


def generate_warrior_face(size=512):
    """Shaded anatomical warrior skin/face UV texture (clean warm skin; hair handled by hairCap mesh)."""
    img = Image.new("RGB", (size, size), (206, 162, 132))
    arr = np.asarray(img, dtype=np.float32)
    rng = np.random.default_rng(7)
    arr += rng.normal(0.0, 2.4, arr.shape)
    img = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))
    draw = ImageDraw.Draw(img, "RGBA")

    # Subtle warm cheek/nose shading + crisp martial eyes & eyebrows centered at u=0.5 (x=256), v=0.5 (y=256)
    # Note: glTF UV v=0 is TOP of image (y=0), and hero_head_sculpt has phi=0 (top of head) -> v=0, phi=pi (chin) -> v=1!
    # Brow shadow & eye sockets around y=225..245
    draw.ellipse([204, 218, 246, 246], fill=(154, 114, 92, 110))
    draw.ellipse([266, 218, 308, 246], fill=(154, 114, 92, 110))
    # Sharp martial eyebrows
    draw.polygon([(200, 224), (244, 218), (245, 225), (202, 230)], fill=(32, 25, 22, 225))
    draw.polygon([(268, 218), (312, 224), (310, 230), (267, 225)], fill=(32, 25, 22, 225))
    # Eyes
    draw.ellipse([210, 230, 240, 241], fill=(242, 236, 228, 235))
    draw.ellipse([272, 230, 302, 241], fill=(242, 236, 228, 235))
    draw.ellipse([219, 230, 231, 241], fill=(24, 19, 17, 255))
    draw.ellipse([281, 230, 293, 241], fill=(24, 19, 17, 255))

    # Nose bridge highlight & shadow
    draw.line([(256, 226), (256, 276)], fill=(230, 190, 158, 155), width=6)
    draw.ellipse([244, 274, 268, 286], fill=(158, 116, 94, 110))

    # Cheek warmth + stern martial mouth line
    draw.ellipse([194, 256, 238, 296], fill=(196, 136, 112, 65))
    draw.ellipse([274, 256, 318, 296], fill=(196, 136, 112, 65))
    draw.line([(238, 306), (274, 306)], fill=(134, 84, 72, 200), width=4)

    img = img.filter(ImageFilter.GaussianBlur(radius=0.9))
    img.save(f"{OUT}/warrior_face_diff.jpg", quality=92)
    print("GEN warrior_face 512x512 OK")


if __name__ == "__main__":
    generate_shanwenjia_armor()
    generate_brocade_silk()
    generate_warrior_face()
