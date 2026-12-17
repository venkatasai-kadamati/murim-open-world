#!/usr/bin/env python3
"""
Milestone 11:
1. Cinematic chiaroscuro oil-painted warrior faces (deep orbital/jaw/cheekbone AO,
   weathered skin pores, stubble/scar for Tie Cang, refined brows for Lin Xuan & Su Ling)
   calibrated for ACES Filmic + HDRI lighting so skin never blows out to pale white.
2. Sculpted 4-panel overlapping Chinese mountain-scale hip tassets (kua jia) GLB
   bridging the waist belt and pleated hanfu skirt.
"""
import math
import numpy as np
import trimesh
from PIL import Image, ImageDraw, ImageFilter


def make_cinematic_face(
    out_path: str,
    skin_rgb: tuple,
    brow_slope: int,
    has_scar: bool,
    has_stubble: bool,
    lip_rgb: tuple,
    cheek_blush: float,
):
    size = 1024
    img = Image.new("RGB", (size, size), skin_rgb)
    arr = np.asarray(img, dtype=np.float32)

    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    u = xx / size
    v = yy / size
    du = u - 0.5

    # Warm subsurface blood-flow across cheeks, nose bridge, and ears
    warm = (
        np.exp(-(((du - 0.092) / 0.052) ** 2 + ((v - 0.545) / 0.055) ** 2))
        + np.exp(-(((du + 0.092) / 0.052) ** 2 + ((v - 0.545) / 0.055) ** 2))
        + 0.65 * np.exp(-((du / 0.026) ** 2 + ((v - 0.545) / 0.068) ** 2))
    )
    arr[:, :, 0] += warm * (18.0 + cheek_blush * 16.0)
    arr[:, :, 1] += warm * 3.0
    arr[:, :, 2] -= warm * 4.5

    # Sculpted specular-albedo highlights on forehead ridge, nasal bridge, cheekbones & chin tip
    hl = (
        0.75 * np.exp(-((du / 0.075) ** 2 + ((v - 0.355) / 0.032) ** 2))
        + 0.95 * np.exp(-((du / 0.013) ** 2 + ((v - 0.525) / 0.072) ** 2))
        + 0.55 * np.exp(-(((du - 0.088) / 0.034) ** 2 + ((v - 0.525) / 0.024) ** 2))
        + 0.55 * np.exp(-(((du + 0.088) / 0.034) ** 2 + ((v - 0.525) / 0.024) ** 2))
        + 0.45 * np.exp(-((du / 0.028) ** 2 + ((v - 0.785) / 0.022) ** 2))
    )
    arr += hl[:, :, None] * 14.0

    # Deep dark-fantasy chiaroscuro ambient occlusion: eye sockets, under-brow, nostrils,
    # nasolabial folds, hollow cheeks, under-lip, jaw underside, temples
    ao = (
        0.48 * np.exp(-(((du + 0.068) / 0.038) ** 2 + ((v - 0.448) / 0.028) ** 2))
        + 0.48 * np.exp(-(((du - 0.068) / 0.038) ** 2 + ((v - 0.448) / 0.028) ** 2))
        + 0.36 * np.exp(-(((du + 0.118) / 0.042) ** 2 + ((v - 0.635) / 0.068) ** 2))
        + 0.36 * np.exp(-(((du - 0.118) / 0.042) ** 2 + ((v - 0.635) / 0.068) ** 2))
        + 0.32 * np.exp(-((du / 0.032) ** 2 + ((v - 0.622) / 0.016) ** 2))
        + 0.28 * np.exp(-((du / 0.038) ** 2 + ((v - 0.752) / 0.016) ** 2))
        + 0.22 * np.exp(-(((du - 0.048) / 0.016) ** 2 + ((v - 0.655) / 0.055) ** 2))
        + 0.22 * np.exp(-(((du + 0.048) / 0.016) ** 2 + ((v - 0.655) / 0.055) ** 2))
        + 0.48 * np.clip((v - 0.81) / 0.17, 0.0, 1.0)
        + 0.38 * np.clip((np.abs(du) - 0.165) / 0.14, 0.0, 1.0)
    )
    arr *= (1.0 - np.clip(ao, 0.0, 0.76))[:, :, None]

    # Multi-frequency organic skin pore & weathered texture grain
    rng = np.random.default_rng(107)
    fine = rng.normal(0.0, 3.2, (size, size)).astype(np.float32)
    arr += fine[:, :, None]

    if has_stubble:
        # Subtle weathered jaw & chin stubble for Tie Cang
        stubble_mask = (
            np.exp(-((du / 0.13) ** 2 + ((v - 0.77) / 0.085) ** 2))
            * (1.0 - 0.8 * np.exp(-((du / 0.048) ** 2 + ((v - 0.715) / 0.024) ** 2)))
        )
        stubble_noise = np.clip(rng.normal(0.5, 0.5, (size, size)), 0.0, 1.0)
        arr *= (1.0 - 0.32 * stubble_mask * stubble_noise)[:, :, None]

    img = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))
    draw = ImageDraw.Draw(img, "RGBA")

    # Dark ink-black martial hairline & framing side locks
    draw.rectangle([0, 0, size, int(size * 0.27)], fill=(14, 13, 15, 255))
    draw.rectangle([0, 0, int(size * 0.21), size], fill=(14, 13, 15, 248))
    draw.rectangle([int(size * 0.79), 0, size, size], fill=(14, 13, 15, 248))
    draw.polygon([(205, 245), (264, 255), (242, 600), (205, 630)], fill=(16, 15, 17, 238))
    draw.polygon([(819, 245), (760, 255), (782, 600), (819, 630)], fill=(16, 15, 17, 238))

    # Fierce ink-brush warrior eyebrows
    draw.polygon(
        [(382, 402 - brow_slope), (478, 412), (484, 424), (388, 416 - brow_slope)],
        fill=(18, 14, 12, 245),
    )
    draw.polygon(
        [(642, 402 - brow_slope), (546, 412), (540, 424), (636, 416 - brow_slope)],
        fill=(18, 14, 12, 245),
    )

    # Piercing eyes with shaded sclera, dark amber-obsidian iris, and crisp catchlights
    for cx in [442, 582]:
        cy = 462
        draw.arc([cx - 36, cy - 23, cx + 36, cy + 16], start=190, end=350, fill=(58, 36, 28, 195), width=4)
        draw.ellipse([cx - 28, cy - 11, cx + 28, cy + 11], fill=(208, 194, 184, 248))
        draw.ellipse([cx - 13, cy - 11, cx + 13, cy + 11], fill=(32, 20, 14, 255))
        draw.ellipse([cx - 7, cy - 7, cx + 7, cy + 7], fill=(7, 6, 7, 255))
        draw.ellipse([cx - 5, cy - 6, cx - 1, cy - 2], fill=(255, 248, 234, 240))
        draw.arc([cx - 33, cy - 13, cx + 33, cy + 12], start=185, end=355, fill=(14, 10, 10, 255), width=6)
        draw.arc([cx - 26, cy - 8, cx + 26, cy + 14], start=15, end=165, fill=(46, 28, 22, 165), width=2)

    # Nostrils & philtrum shadow
    draw.ellipse([486, 606, 504, 617], fill=(56, 34, 26, 200))
    draw.ellipse([520, 606, 538, 617], fill=(56, 34, 26, 200))

    # Sculpted lips with crisp parting line
    draw.polygon(
        [(466, 714), (496, 699), (512, 705), (528, 699), (558, 714), (512, 721)],
        fill=lip_rgb + (235,),
    )
    draw.polygon(
        [(472, 716), (552, 716), (534, 738), (490, 738)],
        fill=(min(255, lip_rgb[0] + 12), min(255, lip_rgb[1] + 8), min(255, lip_rgb[2] + 8), 220),
    )
    draw.line([(466, 715), (558, 715)], fill=(54, 26, 22, 240), width=4)

    if has_scar:
        # Weathered battle scar across left cheekbone
        draw.line([(394, 514), (438, 586)], fill=(96, 54, 44, 170), width=5)
        draw.line([(397, 515), (440, 585)], fill=(158, 114, 96, 120), width=2)

    img = img.filter(ImageFilter.GaussianBlur(radius=0.6))
    img.save(out_path, quality=94)
    print(f"SAVED {out_path}")


def sculpt_hip_tassets(out_path: str):
    """
    4-panel overlapping gilded Chinese mountain-scale hip tassets (kua jia)
    curving gracefully around the hips from y=0.0 down to y=-0.34.
    """
    meshes = []
    # Front-left, front-right, side-left, side-right curved armored plates
    angles = [
        (0.34, 0.86, 0.24, 0.22),
        (-0.86, -0.34, 0.24, 0.22),
        (0.95, 1.88, 0.23, 0.23),
        (-1.88, -0.95, 0.23, 0.23),
    ]
    for a0, a1, rx, rz in angles:
        # Each panel has 3 overlapping horizontal lamellar tiers
        for tier in range(3):
            y_top = -tier * 0.095
            y_bot = y_top - 0.125
            r_scale = 1.0 + tier * 0.085
            n_u = 10
            n_v = 5
            verts = []
            faces = []
            for iv in range(n_v):
                tv = iv / (n_v - 1)
                y = y_top + (y_bot - y_top) * tv
                flare = 1.0 + 0.14 * tv
                scallop = -0.016 * abs(math.sin(tv * math.pi))
                for iu in range(n_u):
                    tu = iu / (n_u - 1)
                    ang = a0 + (a1 - a0) * tu
                    # Scalloped bottom rim curve
                    y_mod = y + (scallop if iv == n_v - 1 else 0.0) - 0.014 * math.sin(tu * math.pi) * tv
                    x = math.sin(ang) * rx * r_scale * flare
                    z = math.cos(ang) * rz * r_scale * flare
                    verts.append([x, y_mod, z])
            # Add inner thickness shell for solid silhouette
            base_n = len(verts)
            for iv in range(n_v):
                tv = iv / (n_v - 1)
                y = y_top + (y_bot - y_top) * tv
                flare = 1.0 + 0.14 * tv
                for iu in range(n_u):
                    tu = iu / (n_u - 1)
                    ang = a0 + (a1 - a0) * tu
                    x = math.sin(ang) * (rx * r_scale * flare - 0.014)
                    z = math.cos(ang) * (rz * r_scale * flare - 0.014)
                    verts.append([x, y, z])
            for iv in range(n_v - 1):
                for iu in range(n_u - 1):
                    a = iv * n_u + iu
                    b = a + 1
                    c = a + n_u
                    d = c + 1
                    faces.append([a, c, b])
                    faces.append([b, c, d])
                    ia = base_n + a
                    ib = base_n + b
                    ic = base_n + c
                    id_ = base_n + d
                    faces.append([ia, ib, ic])
                    faces.append([ib, id_, ic])
            m = trimesh.Trimesh(vertices=np.array(verts), faces=np.array(faces), process=False)
            meshes.append(m)

    combined = trimesh.util.concatenate(meshes)
    combined.fix_normals()
    combined.export(out_path)
    print(f"EXPORTED {out_path}: {len(combined.vertices)} verts, {len(combined.faces)} tris")


if __name__ == "__main__":
    make_cinematic_face(
        "public/assets/textures/warrior_face_diff.jpg",
        (140, 100, 76),
        brow_slope=10,
        has_scar=True,
        has_stubble=True,
        lip_rgb=(112, 64, 54),
        cheek_blush=0.15,
    )
    make_cinematic_face(
        "public/assets/textures/warrior_face_linxuan_diff.jpg",
        (152, 114, 88),
        brow_slope=7,
        has_scar=False,
        has_stubble=False,
        lip_rgb=(124, 72, 62),
        cheek_blush=0.22,
    )
    make_cinematic_face(
        "public/assets/textures/warrior_face_suling_diff.jpg",
        (164, 124, 98),
        brow_slope=9,
        has_scar=False,
        has_stubble=False,
        lip_rgb=(152, 58, 56),
        cheek_blush=0.62,
    )
    sculpt_hip_tassets("public/assets/models/hero_tasset_plates.glb")
    print("M11_FACES_AND_TASSETS_DONE")
