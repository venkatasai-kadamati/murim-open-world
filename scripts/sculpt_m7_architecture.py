#!/usr/bin/env python3
"""
Milestone 7 High-Poly Sculpted Chinese Architecture & Embroidered Calligraphy Banners.
Generates:
  - public/assets/models/pagoda_roof_ornate.glb (Unit 1x1x1 swept concave Chinese roof with 3D tile flutes,
    upturned flying corner eaves, carved central ridge beam, and twin sculpted chiwen dragon finials!)
  - public/assets/textures/banner_azure.jpg, banner_crimson.jpg, banner_gold.jpg (Weathered silk sect banners)
"""
import os
import math
import numpy as np
import trimesh
from PIL import Image, ImageDraw, ImageFilter

os.makedirs("public/assets/models", exist_ok=True)
os.makedirs("public/assets/textures", exist_ok=True)


def sculpt_pagoda_roof_ornate() -> trimesh.Trimesh:
    """
    Unit-normalized (X in [-0.5, 0.5], Z in [-0.5, 0.5], Y in [0, 1]) high-poly swept concave
    Chinese pagoda roof with:
      - Sweeping parabolic concave slopes
      - Dramatic upturned flying corner eaves (feiyan)
      - 3D scalloped clay tile flutes (wa)
      - Carved horizontal main ridge beam (zhengji)
      - Sculpted twin dragon-fish ridge finials (chiwen)
    """
    parts = []
    # 1. Swept concave 4-sided hip-roof shell with 3D tile flutes & flying upturned corners
    rings = 14   # radial from ridge (0) to eave tip (1)
    segs = 64    # around perimeter (16 per side)
    verts = []
    uvs = []
    for i in range(rings):
        t = i / (rings - 1)  # 0 = top ridge, 1 = outer eave edge
        # Concave parabolic sag + upturned tip at eave
        base_y = (1.0 - t) ** 1.65
        for j in range(segs):
            # Parameterize square perimeter cleanly (0..4)
            p = (j / segs) * 4.0
            side = int(p) % 4
            s = (p - int(p)) * 2.0 - 1.0  # -1..1 along side
            if side == 0:
                ux, uz = s, 1.0
            elif side == 1:
                ux, uz = 1.0, -s
            elif side == 2:
                ux, uz = -s, -1.0
            else:
                ux, uz = -1.0, s

            # Ridge along X (length 0.36) so it looks like a true Chinese hip-and-gable xieshan roof!
            rx = ux * (0.18 + 0.32 * t)
            rz = uz * (0.02 + 0.48 * t)

            # Flying upturned corner eaves (feiyan): strongest near corners (|ux| & |uz| both ~1) and outer edge (t -> 1)
            corner_factor = (abs(ux) * abs(uz)) ** 2.2
            eave_lift = 0.24 * (t ** 2.6) * corner_factor + 0.045 * (t ** 3.0)

            # 3D scalloped clay tile flutes running down the roof slope
            tile_flute = 0.014 * abs(math.sin(s * math.pi * 12.0)) * (0.2 + 0.8 * t)
            y = base_y * 0.78 + eave_lift + tile_flute
            verts.append([rx, y, rz])
            uvs.append([p * 1.5, t * 2.0])

    faces = []
    for i in range(rings - 1):
        for j in range(segs):
            jn = (j + 1) % segs
            a = i * segs + j
            b = i * segs + jn
            c = (i + 1) * segs + jn
            d = (i + 1) * segs + j
            faces.append([a, b, c])
            faces.append([a, c, d])

    roof_mesh = trimesh.Trimesh(vertices=np.array(verts), faces=np.array(faces), process=False)
    roof_mesh.visual = trimesh.visual.TextureVisuals(uv=np.array(uvs))
    parts.append(roof_mesh)

    # 2. Carved Central Ridge Beam (Zhengji)
    ridge = trimesh.creation.box(extents=[0.40, 0.11, 0.055])
    ridge.apply_translation([0.0, 0.83, 0.0])
    ridge.visual = trimesh.visual.TextureVisuals(uv=np.zeros((len(ridge.vertices), 2)))
    parts.append(ridge)

    # 3. Sculpted Twin Chiwen Dragon-Tail Finials at both ends of the ridge beam
    for sx in [-1.0, 1.0]:
        for k in range(5):
            ft = k / 4.0
            seg_box = trimesh.creation.box(extents=[0.042 * (1.0 - ft * 0.35), 0.058, 0.046 * (1.0 - ft * 0.25)])
            cx = sx * (0.20 + ft * 0.032 - (ft ** 2) * 0.045)
            cy = 0.86 + ft * 0.15
            seg_box.apply_translation([cx, cy, 0.0])
            seg_box.visual = trimesh.visual.TextureVisuals(uv=np.zeros((len(seg_box.vertices), 2)))
            parts.append(seg_box)

    # 4. Ornate Corner Ridge Beasts (Chui-ji corner spines) along the 4 diagonal hips
    for sx in [-1.0, 1.0]:
        for sz in [-1.0, 1.0]:
            for k in range(4):
                ft = 0.35 + k * 0.20
                px = sx * (0.18 + 0.32 * ft)
                pz = sz * (0.02 + 0.48 * ft)
                py = ((1.0 - ft) ** 1.65) * 0.78 + 0.24 * (ft ** 2.6) + 0.04
                beast = trimesh.creation.box(extents=[0.026, 0.045, 0.026])
                beast.apply_translation([px, py, pz])
                beast.visual = trimesh.visual.TextureVisuals(uv=np.zeros((len(beast.vertices), 2)))
                parts.append(beast)

    combined = trimesh.util.concatenate(parts)
    combined.fix_normals()
    out = "public/assets/models/pagoda_roof_ornate.glb"
    combined.export(out)
    print(f"EXPORTED {out}: {len(combined.vertices)} verts, {len(combined.faces)} tris ({os.path.getsize(out)//1024} KB)")
    return combined


def generate_sect_banners():
    """Weathered embroidered silk sect banners with antique gold borders & martial medallions."""
    specs = [
        ("banner_azure", (36, 68, 108), (196, 168, 104)),
        ("banner_crimson", (122, 34, 28), (208, 174, 102)),
        ("banner_gold", (142, 104, 46), (224, 198, 132)),
    ]
    w, h = 256, 512
    rng = np.random.default_rng(123)
    for name, bg, gold in specs:
        img = Image.new("RGB", (w, h), bg)
        arr = np.asarray(img, dtype=np.float32)
        # Silk weave + bottom weather grime gradient
        yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
        weave = 6.0 * np.sin(xx * 0.85) + 5.0 * np.cos(yy * 0.95)
        grime = np.clip((yy / h) ** 2.2, 0.0, 1.0) * 38.0
        noise = rng.normal(0.0, 4.5, (h, w, 1))
        arr = arr + weave[:, :, None] - grime[:, :, None] + noise
        img = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))
        draw = ImageDraw.Draw(img)

        # Double antique-gold brocade border
        draw.rectangle([14, 14, w - 14, h - 14], outline=gold, width=5)
        draw.rectangle([26, 26, w - 26, h - 26], outline=gold, width=2)

        # Central circular martial sect medallion + bold brush strokes
        cx, cy = w // 2, int(h * 0.42)
        draw.ellipse([cx - 66, cy - 66, cx + 66, cy + 66], outline=gold, width=5)
        draw.ellipse([cx - 56, cy - 56, cx + 56, cy + 56], fill=(22, 19, 18), outline=gold, width=2)
        # Stylized martial emblem (mountain/cloud/blade calligraphy strokes)
        draw.line([(cx, cy - 40), (cx, cy + 40)], fill=gold, width=7)
        draw.line([(cx - 32, cy - 16), (cx + 32, cy - 16)], fill=gold, width=6)
        draw.line([(cx - 24, cy + 12), (cx + 24, cy + 12)], fill=gold, width=6)
        draw.line([(cx - 28, cy + 32), (cx, cy - 28), (cx + 28, cy + 32)], fill=gold, width=5)

        # Lower decorative diamond trim
        for dy in [h - 110, h - 70]:
            draw.polygon([(cx, dy - 16), (cx + 26, dy), (cx, dy + 16), (cx - 26, dy)], outline=gold, width=3)

        img = img.filter(ImageFilter.GaussianBlur(radius=0.5))
        out = f"public/assets/textures/{name}.jpg"
        img.save(out, quality=90)
        print(f"GEN {out} OK")


if __name__ == "__main__":
    sculpt_pagoda_roof_ornate()
    generate_sect_banners()
