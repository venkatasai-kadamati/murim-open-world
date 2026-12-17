#!/usr/bin/env python3
"""
Milestone 14: True Anatomical Warrior Head Sculpt + Matched 1024x1024 Chiaroscuro Face PBR Maps.
Fixes the wide egg-head / mask look by sculpting slender heroic cranial proportions,
sharp mandibular jawline tapering to a chiseled chin, recessed orbital sockets,
closer natural eye spacing (du = +-0.056), aquiline nose bridge, and calibrated matte skin.
"""
import os
import math
import numpy as np
import trimesh
from PIL import Image, ImageDraw, ImageFilter

os.makedirs("public/assets/models", exist_ok=True)
os.makedirs("public/assets/textures", exist_ok=True)


def gauss2(x, y, cx, cy, sx, sy):
    return math.exp(-(((x - cx) / sx) ** 2 + ((y - cy) / sy) ** 2))


def sculpt_anatomical_head():
    rings = 36
    segs = 36
    verts = []
    uvs = []

    for i in range(rings):
        v = i / (rings - 1)  # 0 = crown, 1 = chin/lower jaw base
        phi = v * math.pi
        sin_p = math.sin(phi)
        cos_p = math.cos(phi)

        for j in range(segs):
            u = j / (segs - 1)  # u=0.5 -> +Z front face
            theta = (u - 0.5) * 2.0 * math.pi
            du = u - 0.5
            front_mask = max(0.0, math.cos(theta))

            # Classical East-Asian heroic cranial proportions (balanced oval width, never elongated egg!)
            jaw_taper = 1.0 - 0.36 * (max(0.0, (v - 0.50) / 0.50) ** 1.3)
            temple_pinch = 1.0 - 0.05 * gauss2(abs(du), v, 0.15, 0.36, 0.06, 0.09)
            rx = 0.122 * jaw_taper * temple_pinch
            ry = 0.144
            rz = 0.128 * (1.0 - 0.15 * max(0.0, (v - 0.64) / 0.36))

            x = rx * sin_p * math.sin(theta)
            y = ry * cos_p
            z = rz * sin_p * math.cos(theta)

            # High-definition anatomical facial planes (aligned 1:1 with texture UVs)
            # 1. Sculpted supraorbital brow arch (v ~ 0.39)
            brow = 0.010 * gauss2(du, v, 0.0, 0.39, 0.11, 0.024)
            # 2. Recessed orbital eye sockets (natural eye spacing: du = +-0.072, v ~ 0.468)
            eye_l = -0.014 * gauss2(du, v, -0.072, 0.468, 0.032, 0.022)
            eye_r = -0.014 * gauss2(du, v, 0.072, 0.468, 0.032, 0.022)
            # 3. Subtle rounded eyelid/eyeball contour inside socket
            lid_l = 0.008 * gauss2(du, v, -0.072, 0.469, 0.019, 0.011)
            lid_r = 0.008 * gauss2(du, v, 0.072, 0.469, 0.019, 0.011)
            # 4. Balanced zygomatic cheekbones + subtle buccal plane
            cheek_l = 0.012 * gauss2(du, v, -0.102, 0.555, 0.042, 0.036)
            cheek_r = 0.012 * gauss2(du, v, 0.102, 0.555, 0.042, 0.036)
            buccal_l = -0.008 * gauss2(du, v, -0.094, 0.665, 0.038, 0.046)
            buccal_r = -0.008 * gauss2(du, v, 0.094, 0.665, 0.038, 0.046)
            # 5. Crisp aquiline nose bridge + refined tip & alae (v ~ 0.44..0.598)
            nose_bridge = 0.022 * gauss2(du, v, 0.0, 0.528, 0.016, 0.060)
            nose_tip = 0.019 * gauss2(du, v, 0.0, 0.596, 0.021, 0.018)
            ala_l = 0.007 * gauss2(du, v, -0.025, 0.602, 0.013, 0.011)
            ala_r = 0.007 * gauss2(du, v, 0.025, 0.602, 0.013, 0.011)
            # 6. Philtrum hollow + refined sculpted lips
            philtrum = -0.004 * gauss2(du, v, 0.0, 0.648, 0.014, 0.018)
            lip_u = 0.008 * gauss2(du, v, 0.0, 0.684, 0.036, 0.010)
            lip_l = 0.009 * gauss2(du, v, 0.0, 0.714, 0.032, 0.011)
            mouth_line = -0.007 * gauss2(du, v, 0.0, 0.699, 0.038, 0.005)
            # 7. Mentolabial crease + heroic chin (v ~ 0.815)
            chin_crease = -0.006 * gauss2(du, v, 0.0, 0.752, 0.032, 0.014)
            chin = 0.015 * gauss2(du, v, 0.0, 0.815, 0.040, 0.036)
            # 8. Sculpted ears tucked cleanly at sides
            ear_l = 0.015 * gauss2(du, v, -0.245, 0.51, 0.018, 0.056)
            ear_r = 0.015 * gauss2(du, v, 0.245, 0.51, 0.018, 0.056)

            disp = (
                brow + eye_l + eye_r + lid_l + lid_r
                + cheek_l + cheek_r + buccal_l + buccal_r
                + nose_bridge + nose_tip + ala_l + ala_r
                + philtrum + lip_u + lip_l + mouth_line
                + chin_crease + chin
            )
            z += disp * front_mask
            x += (ear_r - ear_l)
            # Pull chin slightly forward for heroic profile
            z += 0.010 * gauss2(du, v, 0.0, 0.80, 0.055, 0.065) * front_mask

            verts.append([x, y, z])
            uvs.append([u, v])

    faces = []
    for i in range(rings - 1):
        for j in range(segs - 1):
            a = i * segs + j
            b = a + 1
            c = (i + 1) * segs + j + 1
            d = (i + 1) * segs + j
            faces.append([a, c, b])
            faces.append([a, d, c])

    mesh = trimesh.Trimesh(vertices=np.array(verts), faces=np.array(faces), process=False)
    mesh.visual = trimesh.visual.TextureVisuals(uv=np.array(uvs))
    mesh.fix_normals()
    out = "public/assets/models/hero_head_sculpt.glb"
    mesh.export(out)
    print(f"EXPORTED {out}: {len(mesh.vertices)} verts, {len(mesh.faces)} tris ({os.path.getsize(out)//1024} KB)")


def generate_face_textures(size=1024):
    """Generate 3 matched 1024x1024 chiaroscuro warrior face diffuse maps + crisp normal map."""
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    u = xx / size
    v = yy / size
    du = u - 0.5

    def g2(cx, cy, sx, sy):
        return np.exp(-(((du - cx) / sx) ** 2 + ((v - cy) / sy) ** 2))

    # Build anatomical heightfield for matching normal map + AO
    height = (
        0.35 * g2(0.0, 0.39, 0.11, 0.024)         # brow
        - 0.45 * g2(-0.072, 0.468, 0.032, 0.022)  # left socket
        - 0.45 * g2(0.072, 0.468, 0.032, 0.022)   # right socket
        + 0.25 * g2(-0.072, 0.469, 0.019, 0.011)  # left lid
        + 0.25 * g2(0.072, 0.469, 0.019, 0.011)   # right lid
        + 0.36 * g2(-0.102, 0.555, 0.042, 0.036)  # cheekbones
        + 0.36 * g2(0.102, 0.555, 0.042, 0.036)
        - 0.28 * g2(-0.094, 0.665, 0.038, 0.046)  # buccal hollow
        - 0.28 * g2(0.094, 0.665, 0.038, 0.046)
        + 0.62 * g2(0.0, 0.528, 0.016, 0.060)     # nose bridge
        + 0.52 * g2(0.0, 0.596, 0.021, 0.018)     # nose tip
        + 0.22 * g2(0.0, 0.684, 0.036, 0.010)     # upper lip
        + 0.24 * g2(0.0, 0.714, 0.032, 0.011)     # lower lip
        - 0.28 * g2(0.0, 0.699, 0.038, 0.005)     # mouth line
        + 0.40 * g2(0.0, 0.815, 0.040, 0.036)     # chin
    )
    rng = np.random.default_rng(14)
    pores = rng.normal(0.0, 0.014, (size, size)).astype(np.float32)
    h_full = height + pores
    gy, gx = np.gradient(h_full * 4.5)
    nx = -gx
    ny = -gy
    nz = np.ones_like(nx)
    nlen = np.sqrt(nx * nx + ny * ny + nz * nz) + 1e-6
    nor = np.stack([(nx / nlen) * 0.5 + 0.5, (ny / nlen) * 0.5 + 0.5, (nz / nlen) * 0.5 + 0.5], axis=-1)
    nor_img = Image.fromarray(np.clip(nor * 255, 0, 255).astype(np.uint8), "RGB")
    nor_img = nor_img.filter(ImageFilter.GaussianBlur(radius=0.6))
    nor_img.save("public/assets/textures/warrior_face_nor_gl.jpg", quality=92)
    print("EXPORTED public/assets/textures/warrior_face_nor_gl.jpg")

    presets = [
        ("warrior_face_diff.jpg", (184, 140, 110), True, True, False),       # Tie Cang: weathered, stubble & cheek scar
        ("warrior_face_linxuan_diff.jpg", (196, 154, 126), False, False, False),  # Lin Xuan: clean noble scholar-swordsman
        ("warrior_face_suling_diff.jpg", (204, 162, 138), False, False, True),    # Su Ling: refined assassin with subtle crimson lip
    ]

    for fname, base_rgb, stubble, scar, feminine in presets:
        arr = np.zeros((size, size, 3), dtype=np.float32)
        for c in range(3):
            arr[:, :, c] = base_rgb[c]

        # Calibrated dark-fantasy chiaroscuro shading (deep orbital, under-nose, buccal & jaw AO)
        ao = np.ones((size, size), dtype=np.float32)
        ao -= 0.34 * g2(-0.072, 0.462, 0.042, 0.028)
        ao -= 0.34 * g2(0.072, 0.462, 0.042, 0.028)
        ao -= 0.28 * g2(0.0, 0.622, 0.030, 0.014)     # under-nose shadow
        ao -= 0.20 * g2(-0.102, 0.670, 0.046, 0.060)  # buccal/jaw contour
        ao -= 0.20 * g2(0.102, 0.670, 0.046, 0.060)
        ao -= 0.24 * np.clip((v - 0.84) / 0.16, 0.0, 1.0)  # under-chin neck shadow
        # Subtle warm highlights on brow, nose bridge, cheekbones, chin
        ao += 0.13 * g2(0.0, 0.528, 0.014, 0.055)
        ao += 0.10 * g2(-0.098, 0.550, 0.038, 0.028)
        ao += 0.10 * g2(0.098, 0.550, 0.038, 0.028)
        ao += 0.09 * g2(0.0, 0.815, 0.032, 0.024)
        # Micro skin grain
        grain = rng.normal(0.0, 0.022, (size, size)).astype(np.float32)
        ao = np.clip(ao + grain, 0.42, 1.18)

        for c in range(3):
            arr[:, :, c] *= ao

        # Subtle subsurface warmth in cheeks & nose tip
        blush = 0.08 * (g2(-0.075, 0.555, 0.04, 0.03) + g2(0.075, 0.555, 0.04, 0.03) + g2(0.0, 0.59, 0.02, 0.018))
        arr[:, :, 0] += blush * 45.0
        arr[:, :, 1] -= blush * 10.0

        # Weathered stubble on Tie Cang's jaw & upper lip
        if stubble:
            beard_mask = np.clip(
                g2(0.0, 0.785, 0.085, 0.085) + 0.55 * g2(0.0, 0.655, 0.045, 0.018), 0.0, 1.0
            )
            speck = (rng.uniform(0, 1, (size, size)) > 0.35).astype(np.float32)
            arr *= (1.0 - 0.34 * beard_mask * speck)[:, :, None]

        # Dark hair framing crown, temples, and back of head (v < 0.30 or |du| > 0.19)
        hair_mask = np.clip((0.305 - v) * 18.0, 0.0, 1.0)
        hair_side = np.clip((np.abs(du) - 0.175) * 14.0, 0.0, 1.0)
        hair_all = np.clip(np.maximum(hair_mask, hair_side), 0.0, 1.0)
        for c, hc in enumerate((22.0, 20.0, 24.0)):
            arr[:, :, c] = arr[:, :, c] * (1.0 - hair_all) + hc * hair_all

        img = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), "RGB")
        draw = ImageDraw.Draw(img, "RGBA")

        # Sharp martial eyebrows (v ~ 0.402, du = +-0.072) — natural expressive spacing
        brow_y = int(size * 0.402)
        for s in (-1, 1):
            bx0 = int(size * (0.5 + s * 0.024))
            bx1 = int(size * (0.5 + s * 0.118))
            draw.line([(bx0, brow_y + 6), (int((bx0 + bx1) * 0.5), brow_y - 6), (bx1, brow_y + (0 if feminine else 3))],
                      fill=(16, 12, 10, 250), width=11 if not feminine else 8)

        # Realistic almond eyes (du = +-0.072, v = 0.468) with deep dark upper-lid shadow
        ey = int(size * 0.468)
        for s in (-1, 1):
            ex = int(size * (0.5 + s * 0.072))
            # Soft dark eye-socket liner shadow
            draw.ellipse([ex - 30, ey - 15, ex + 30, ey + 14], fill=(42, 26, 20, 110))
            # Muted warm ivory sclera
            draw.ellipse([ex - 22, ey - 10, ex + 22, ey + 9], fill=(196, 188, 178, 245))
            # Crisp dark ink iris + pupil + bright catchlight
            draw.ellipse([ex - 10, ey - 9, ex + 10, ey + 9], fill=(22, 16, 14, 255))
            draw.ellipse([ex - 5, ey - 5, ex + 5, ey + 5], fill=(6, 4, 4, 255))
            draw.ellipse([ex - 3, ey - 5, ex + 1, ey - 1], fill=(242, 238, 228, 235))
            # Bold upper lash line & winged outer corner
            draw.arc([ex - 25, ey - 13, ex + 25, ey + 11], 190, 350, fill=(12, 8, 8, 255), width=6)
            draw.arc([ex - 20, ey - 6, ex + 20, ey + 12], 20, 160, fill=(65, 42, 34, 185), width=3)

        # Crisp nose-bridge side shadow & subtle nostrils (v ~ 0.606)
        draw.line([(int(size * 0.478), int(size * 0.45)), (int(size * 0.475), int(size * 0.595))], fill=(88, 56, 44, 90), width=6)
        draw.line([(int(size * 0.522), int(size * 0.45)), (int(size * 0.525), int(size * 0.595))], fill=(88, 56, 44, 90), width=6)
        ny_px = int(size * 0.606)
        for s in (-1, 1):
            nx_px = int(size * (0.5 + s * 0.020))
            draw.ellipse([nx_px - 6, ny_px - 4, nx_px + 6, ny_px + 3], fill=(54, 30, 24, 195))

        # Refined sculpted lips (v ~ 0.699)
        my = int(size * 0.699)
        mx = int(size * 0.5)
        lip_col = (146, 54, 52, 225) if feminine else (122, 68, 58, 200)
        draw.polygon([(mx - 33, my), (mx - 13, my - 8), (mx, my - 4), (mx + 13, my - 8), (mx + 33, my),
                      (mx + 15, my + 9), (mx - 15, my + 9)], fill=lip_col)
        draw.line([(mx - 32, my), (mx, my + 1), (mx + 32, my)], fill=(48, 24, 20, 235), width=4)

        # Subtle martial cheek scar for Tie Cang
        if scar:
            draw.line([(int(size * 0.56), int(size * 0.52)), (int(size * 0.61), int(size * 0.61))],
                      fill=(120, 68, 56, 175), width=4)

        img = img.filter(ImageFilter.GaussianBlur(radius=0.5))
        out_path = os.path.join("public/assets/textures", fname)
        img.save(out_path, quality=92)
        print(f"EXPORTED {out_path}")


if __name__ == "__main__":
    sculpt_anatomical_head()
    generate_face_textures()
