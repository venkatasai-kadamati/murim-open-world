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

            # Slender realistic cranial oval with sharp mandibular jaw taper toward chin
            jaw_taper = 1.0 - 0.44 * (max(0.0, (v - 0.46) / 0.54) ** 1.35)
            temple_pinch = 1.0 - 0.08 * gauss2(abs(du), v, 0.14, 0.36, 0.06, 0.09)
            rx = 0.106 * jaw_taper * temple_pinch
            ry = 0.156
            rz = 0.126 * (1.0 - 0.18 * max(0.0, (v - 0.62) / 0.38))

            x = rx * sin_p * math.sin(theta)
            y = ry * cos_p
            z = rz * sin_p * math.cos(theta)

            # High-definition anatomical facial planes (aligned 1:1 with texture UVs)
            # 1. Sculpted supraorbital brow arch (v ~ 0.39)
            brow = 0.011 * gauss2(du, v, 0.0, 0.39, 0.095, 0.024)
            # 2. Deep recessed orbital eye sockets (closer realistic spacing: du = +-0.056, v ~ 0.465)
            eye_l = -0.016 * gauss2(du, v, -0.056, 0.465, 0.028, 0.022)
            eye_r = -0.016 * gauss2(du, v, 0.056, 0.465, 0.028, 0.022)
            # 3. Subtle rounded eyelid/eyeball contour inside socket
            lid_l = 0.0085 * gauss2(du, v, -0.056, 0.466, 0.016, 0.011)
            lid_r = 0.0085 * gauss2(du, v, 0.056, 0.466, 0.016, 0.011)
            # 4. High zygomatic cheekbones + hollow sub-cheek buccal plane (eliminates chubby egg look!)
            cheek_l = 0.013 * gauss2(du, v, -0.088, 0.545, 0.036, 0.034)
            cheek_r = 0.013 * gauss2(du, v, 0.088, 0.545, 0.036, 0.034)
            buccal_l = -0.011 * gauss2(du, v, -0.082, 0.655, 0.035, 0.048)
            buccal_r = -0.011 * gauss2(du, v, 0.082, 0.655, 0.035, 0.048)
            # 5. Crisp aquiline nose bridge + refined tip & alae (v ~ 0.44..0.595)
            nose_bridge = 0.025 * gauss2(du, v, 0.0, 0.525, 0.013, 0.062)
            nose_tip = 0.020 * gauss2(du, v, 0.0, 0.592, 0.018, 0.018)
            ala_l = 0.007 * gauss2(du, v, -0.020, 0.598, 0.011, 0.011)
            ala_r = 0.007 * gauss2(du, v, 0.020, 0.598, 0.011, 0.011)
            # 6. Philtrum hollow + refined sculpted lips (never oversized!)
            philtrum = -0.005 * gauss2(du, v, 0.0, 0.642, 0.012, 0.018)
            lip_u = 0.0085 * gauss2(du, v, 0.0, 0.678, 0.030, 0.010)
            lip_l = 0.0090 * gauss2(du, v, 0.0, 0.708, 0.027, 0.011)
            mouth_line = -0.0075 * gauss2(du, v, 0.0, 0.693, 0.032, 0.005)
            # 7. Mentolabial crease + sharp martial chin point (v ~ 0.815)
            chin_crease = -0.007 * gauss2(du, v, 0.0, 0.748, 0.028, 0.014)
            chin = 0.016 * gauss2(du, v, 0.0, 0.815, 0.034, 0.038)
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
        0.35 * g2(0.0, 0.39, 0.095, 0.024)       # brow
        - 0.45 * g2(-0.056, 0.465, 0.028, 0.022)  # left socket
        - 0.45 * g2(0.056, 0.465, 0.028, 0.022)   # right socket
        + 0.25 * g2(-0.056, 0.466, 0.015, 0.010)  # left lid
        + 0.25 * g2(0.056, 0.466, 0.015, 0.010)   # right lid
        + 0.36 * g2(-0.088, 0.545, 0.036, 0.034)  # cheekbones
        + 0.36 * g2(0.088, 0.545, 0.036, 0.034)
        - 0.30 * g2(-0.082, 0.655, 0.035, 0.048)  # buccal hollow
        - 0.30 * g2(0.082, 0.655, 0.035, 0.048)
        + 0.65 * g2(0.0, 0.525, 0.013, 0.062)     # nose bridge
        + 0.55 * g2(0.0, 0.592, 0.018, 0.018)     # nose tip
        + 0.22 * g2(0.0, 0.678, 0.030, 0.010)     # upper lip
        + 0.24 * g2(0.0, 0.708, 0.027, 0.011)     # lower lip
        - 0.28 * g2(0.0, 0.693, 0.032, 0.005)     # mouth line
        + 0.42 * g2(0.0, 0.815, 0.034, 0.038)     # chin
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
        ao -= 0.34 * g2(-0.056, 0.460, 0.036, 0.028)
        ao -= 0.34 * g2(0.056, 0.460, 0.036, 0.028)
        ao -= 0.28 * g2(0.0, 0.618, 0.026, 0.014)     # under-nose shadow
        ao -= 0.22 * g2(-0.088, 0.665, 0.042, 0.060)  # buccal/jaw contour
        ao -= 0.22 * g2(0.088, 0.665, 0.042, 0.060)
        ao -= 0.24 * np.clip((v - 0.84) / 0.16, 0.0, 1.0)  # under-chin neck shadow
        # Subtle warm highlights on brow, nose bridge, cheekbones, chin
        ao += 0.13 * g2(0.0, 0.525, 0.012, 0.055)
        ao += 0.10 * g2(-0.082, 0.540, 0.032, 0.026)
        ao += 0.10 * g2(0.082, 0.540, 0.032, 0.026)
        ao += 0.09 * g2(0.0, 0.815, 0.026, 0.024)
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

        # Sharp martial eyebrows (v ~ 0.402, du = +-0.056) — bold & crisp for gameplay-distance readability
        brow_y = int(size * 0.402)
        for s in (-1, 1):
            bx0 = int(size * (0.5 + s * 0.018))
            bx1 = int(size * (0.5 + s * 0.095))
            draw.line([(bx0, brow_y + 6), (int((bx0 + bx1) * 0.5), brow_y - 5), (bx1, brow_y + (0 if feminine else 3))],
                      fill=(16, 12, 10, 250), width=11 if not feminine else 8)

        # Realistic almond eyes (du = +-0.056, v = 0.466) with deep dark upper-lid shadow
        ey = int(size * 0.466)
        for s in (-1, 1):
            ex = int(size * (0.5 + s * 0.056))
            # Soft dark eye-socket liner shadow
            draw.ellipse([ex - 26, ey - 14, ex + 26, ey + 13], fill=(42, 26, 20, 115))
            # Muted warm ivory sclera
            draw.ellipse([ex - 19, ey - 9, ex + 19, ey + 8], fill=(192, 184, 174, 245))
            # Crisp dark ink iris + pupil + bright catchlight
            draw.ellipse([ex - 9, ey - 8, ex + 9, ey + 8], fill=(22, 16, 14, 255))
            draw.ellipse([ex - 4, ey - 4, ex + 4, ey + 4], fill=(6, 4, 4, 255))
            draw.ellipse([ex - 3, ey - 5, ex + 1, ey - 1], fill=(242, 238, 228, 235))
            # Bold upper lash line & winged outer corner
            draw.arc([ex - 22, ey - 12, ex + 22, ey + 10], 190, 350, fill=(12, 8, 8, 255), width=6)
            draw.arc([ex - 18, ey - 6, ex + 18, ey + 11], 20, 160, fill=(65, 42, 34, 185), width=3)

        # Crisp nose-bridge side shadow & subtle nostrils (v ~ 0.602)
        draw.line([(int(size * 0.482), int(size * 0.45)), (int(size * 0.480), int(size * 0.59))], fill=(88, 56, 44, 95), width=6)
        draw.line([(int(size * 0.518), int(size * 0.45)), (int(size * 0.520), int(size * 0.59))], fill=(88, 56, 44, 95), width=6)
        ny_px = int(size * 0.602)
        for s in (-1, 1):
            nx_px = int(size * (0.5 + s * 0.016))
            draw.ellipse([nx_px - 6, ny_px - 4, nx_px + 6, ny_px + 3], fill=(54, 30, 24, 200))

        # Refined sculpted lips (v ~ 0.693)
        my = int(size * 0.693)
        mx = int(size * 0.5)
        lip_col = (146, 54, 52, 225) if feminine else (122, 68, 58, 200)
        draw.polygon([(mx - 28, my), (mx - 11, my - 7), (mx, my - 4), (mx + 11, my - 7), (mx + 28, my),
                      (mx + 13, my + 8), (mx - 13, my + 8)], fill=lip_col)
        draw.line([(mx - 27, my), (mx, my + 1), (mx + 27, my)], fill=(48, 24, 20, 235), width=4)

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
