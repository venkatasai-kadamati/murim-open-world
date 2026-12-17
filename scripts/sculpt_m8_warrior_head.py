#!/usr/bin/env python3
"""
Milestone 8 High-Resolution Anatomical Martial Warrior Head Sculpt + Matched 1024x1024 Face PBR Maps.
Outputs:
  - public/assets/models/hero_head_sculpt.glb (4,096+ tris with explicit 1:1 front-centered UVs!)
  - public/assets/textures/warrior_face_diff.jpg (1024x1024 realistic shaded warrior face diffuse)
  - public/assets/textures/warrior_face_nor_gl.jpg (1024x1024 fine facial skin pores + brow/lip normal map)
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


def sculpt_highpoly_warrior_head():
    """
    Parametric anatomical human head mesh (64x64 grid = 8,064 tris) with explicit
    spherical-frontal UVs (u=0.5 at +Z nose/eyes, v=0 at top of head, v=1 at chin).
    """
    rings = 64
    segs = 64
    verts = []
    uvs = []

    for i in range(rings):
        v = i / (rings - 1)  # 0 = top of skull, 1 = bottom of chin/neck
        phi = v * math.pi    # 0..pi
        sin_p = math.sin(phi)
        cos_p = math.cos(phi)

        for j in range(segs):
            u = j / (segs - 1)  # 0..1; u=0.5 -> theta=0 (+Z front face!)
            theta = (u - 0.5) * 2.0 * math.pi
            # Base cranial egg proportions (wider at temples, tapering smoothly to jawline & chin)
            jaw_taper = 1.0 - 0.28 * max(0.0, (v - 0.52) / 0.48) ** 1.35
            rx = 0.132 * jaw_taper
            ry = 0.168
            rz = 0.146 * (1.0 - 0.14 * max(0.0, (v - 0.65) / 0.35))

            x = rx * sin_p * math.sin(theta)
            y = ry * cos_p
            z = rz * sin_p * math.cos(theta)

            # Front-face anatomical sculpting (in normalized front UV space: du = u-0.5, v = 0..1)
            du = u - 0.5
            # 1. Prominent brow ridge (v ~ 0.38)
            brow = 0.011 * gauss2(du, v, 0.0, 0.38, 0.11, 0.032)
            # 2. Recessed orbital eye sockets (v ~ 0.45, du = +-0.068)
            eye_l = -0.014 * gauss2(du, v, -0.068, 0.45, 0.034, 0.026)
            eye_r = -0.014 * gauss2(du, v, 0.068, 0.45, 0.034, 0.026)
            # 3. Subtle 3D eyeball mound inside socket
            ball_l = 0.008 * gauss2(du, v, -0.068, 0.452, 0.019, 0.014)
            ball_r = 0.008 * gauss2(du, v, 0.068, 0.452, 0.019, 0.014)
            # 4. Defined cheekbones (v ~ 0.54, du = +-0.105)
            cheek_l = 0.012 * gauss2(du, v, -0.105, 0.54, 0.048, 0.048)
            cheek_r = 0.012 * gauss2(du, v, 0.105, 0.54, 0.048, 0.048)
            # 5. Sculpted straight nose bridge + tip + nostrils (v ~ 0.44..0.60)
            nose_bridge = 0.024 * gauss2(du, v, 0.0, 0.52, 0.018, 0.068)
            nose_tip = 0.022 * gauss2(du, v, 0.0, 0.585, 0.024, 0.024)
            ala_l = 0.009 * gauss2(du, v, -0.026, 0.592, 0.014, 0.014)
            ala_r = 0.009 * gauss2(du, v, 0.026, 0.592, 0.014, 0.014)
            # 6. Sculpted upper & lower lips (v ~ 0.68 & 0.725)
            lip_u = 0.011 * gauss2(du, v, 0.0, 0.678, 0.042, 0.014)
            lip_l = 0.012 * gauss2(du, v, 0.0, 0.718, 0.038, 0.016)
            mouth_crease = -0.008 * gauss2(du, v, 0.0, 0.698, 0.044, 0.007)
            # 7. Strong martial chin prominence (v ~ 0.82)
            chin = 0.016 * gauss2(du, v, 0.0, 0.815, 0.048, 0.044)
            # 8. Sculpted ears at sides (du ~ +-0.24, v ~ 0.50)
            ear_l = 0.018 * gauss2(du, v, -0.245, 0.51, 0.022, 0.065)
            ear_r = 0.018 * gauss2(du, v, 0.245, 0.51, 0.022, 0.065)

            front_disp = (
                brow + eye_l + eye_r + ball_l + ball_r + cheek_l + cheek_r
                + nose_bridge + nose_tip + ala_l + ala_r
                + lip_u + lip_l + mouth_crease + chin
            )
            # Apply front displacement along +Z and ear displacement along +-X
            z += front_disp * max(0.0, math.cos(theta))
            x += (ear_r - ear_l)

            verts.append([x, y, z])
            # glTF UV v=0 is top of image (y=0), matching our PIL coordinate system directly!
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


def generate_realistic_face_pbr(size=1024):
    """
    1024x1024 realistic shaded warrior face diffuse & normal map matched 1:1 to hero_head_sculpt.glb UVs:
      - u=0.5 (x=512) is center of face (+Z)
      - v=0.38 (y=389) brow ridge
      - v=0.45 (y=461) eyes at du=+-0.068 (x=442, 582)
      - v=0.585 (y=599) nose tip
      - v=0.698 (y=715) mouth crease
      - v=0.815 (y=835) chin
    """
    # Base warm weathered Asian martial warrior complexion (rich sun-kissed bronze-ochre, never pale clay!)
    img = Image.new("RGB", (size, size), (168, 118, 86))
    arr = np.asarray(img, dtype=np.float32)

    # Smooth skin color variation (warmer cheeks/nose, deeper jaw/neck/temple shadows)
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    u = xx / size
    v = yy / size
    du = u - 0.5

    # Subsurface warmth on cheeks & nose bridge
    warm = np.exp(-(((du - 0.095) / 0.055) ** 2 + ((v - 0.54) / 0.06) ** 2)) + \
           np.exp(-(((du + 0.095) / 0.055) ** 2 + ((v - 0.54) / 0.06) ** 2)) + \
           0.7 * np.exp(-(((du) / 0.03) ** 2 + ((v - 0.54) / 0.07) ** 2))
    arr[:, :, 0] += warm * 26.0
    arr[:, :, 1] += warm * 7.0
    arr[:, :, 2] -= warm * 4.0

    # Brow/cheekbone specular highlight lift
    hl = np.exp(-(((du) / 0.09) ** 2 + ((v - 0.36) / 0.035) ** 2)) + \
         0.85 * np.exp(-(((du) / 0.016) ** 2 + ((v - 0.52) / 0.075) ** 2)) + \
         0.55 * np.exp(-(((du - 0.095) / 0.04) ** 2 + ((v - 0.53) / 0.035) ** 2)) + \
         0.55 * np.exp(-(((du + 0.095) / 0.04) ** 2 + ((v - 0.53) / 0.035) ** 2))
    arr += hl[:, :, None] * 19.0

    # Natural ambient occlusion under brow, around eye sockets, nasolabial folds, under nose, under lower lip, and jawline/neck
    ao = (
        0.38 * np.exp(-(((du + 0.068) / 0.036) ** 2 + ((v - 0.445) / 0.026) ** 2))
        + 0.38 * np.exp(-(((du - 0.068) / 0.036) ** 2 + ((v - 0.445) / 0.026) ** 2))
        + 0.22 * np.exp(-(((du) / 0.014) ** 2 + ((v - 0.41) / 0.022) ** 2))
        + 0.30 * np.exp(-(((du) / 0.032) ** 2 + ((v - 0.618) / 0.016) ** 2))
        + 0.25 * np.exp(-(((du) / 0.038) ** 2 + ((v - 0.748) / 0.018) ** 2))
        + 0.18 * np.exp(-(((du - 0.055) / 0.018) ** 2 + ((v - 0.66) / 0.045) ** 2))
        + 0.18 * np.exp(-(((du + 0.055) / 0.018) ** 2 + ((v - 0.66) / 0.045) ** 2))
        + 0.38 * np.clip((v - 0.84) / 0.16, 0.0, 1.0)
        + 0.26 * np.clip((np.abs(du) - 0.19) / 0.15, 0.0, 1.0)
    )
    arr *= (1.0 - np.clip(ao, 0.0, 0.68))[:, :, None]

    # Fine skin pore micro-texture + rugged martial jaw/chin stubble
    rng = np.random.default_rng(88)
    pores = rng.normal(0.0, 3.6, (size, size)).astype(np.float32)
    arr += pores[:, :, None]
    stubble_mask = (
        np.exp(-(((du) / 0.088) ** 2 + ((v - 0.79) / 0.068) ** 2))
        + 0.7 * np.exp(-(((du) / 0.055) ** 2 + ((v - 0.665) / 0.024) ** 2))
    )
    stubble_noise = np.clip(rng.normal(0.55, 0.35, (size, size)), 0.0, 1.0)
    arr *= (1.0 - np.clip(stubble_mask * stubble_noise * 0.42, 0.0, 0.48))[:, :, None]

    img = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))
    draw = ImageDraw.Draw(img, "RGBA")

    # Dark hair crown & slim martial temple sideburns (leaving full cheekbones & jawline uncovered!)
    draw.rectangle([0, 0, size, int(size * 0.26)], fill=(20, 17, 15, 255))
    draw.rectangle([0, 0, int(size * 0.20), size], fill=(20, 17, 15, 245))
    draw.rectangle([int(size * 0.80), 0, size, size], fill=(20, 17, 15, 245))
    draw.polygon([(205, 250), (262, 262), (248, 540), (205, 570)], fill=(22, 18, 16, 225))
    draw.polygon([(819, 250), (762, 262), (776, 540), (819, 570)], fill=(22, 18, 16, 225))

    # Fierce heroic martial eyebrows (inner brow lower, outer brow swept boldly upward!)
    draw.polygon([(384, 396), (480, 412), (484, 426), (388, 412)], fill=(22, 17, 15, 245))
    draw.polygon([(640, 396), (544, 412), (540, 426), (636, 412)], fill=(22, 17, 15, 245))

    # Realistic expressive martial eyes with upper lashline, warm sclera, dark iris, and bright catchlights!
    for cx in [442, 582]:
        cy = 462
        # Soft dark eyelid crease
        draw.arc([cx - 34, cy - 22, cx + 34, cy + 16], start=190, end=350, fill=(76, 48, 36, 170), width=4)
        # Sclera (warm off-white, not stark neon white)
        draw.ellipse([cx - 28, cy - 11, cx + 28, cy + 11], fill=(222, 208, 196, 245))
        # Dark obsidian-brown iris + pupil
        draw.ellipse([cx - 12, cy - 11, cx + 12, cy + 11], fill=(32, 22, 16, 255))
        draw.ellipse([cx - 6, cy - 6, cx + 6, cy + 6], fill=(10, 8, 7, 255))
        # Specular eye catchlight!
        draw.ellipse([cx - 5, cy - 6, cx - 1, cy - 2], fill=(255, 248, 235, 235))
        # Bold dark upper eyelash rim
        draw.arc([cx - 30, cy - 13, cx + 30, cy + 12], start=185, end=355, fill=(20, 15, 13, 245), width=5)

    # Nostril shadows (v ~ 0.60, y ~ 614)
    draw.ellipse([486, 606, 504, 618], fill=(78, 48, 36, 190))
    draw.ellipse([520, 606, 538, 618], fill=(78, 48, 36, 190))

    # Sculpted natural martial lips (v ~ 0.698, y ~ 715)
    draw.polygon([(466, 714), (496, 700), (512, 706), (528, 700), (558, 714), (512, 720)], fill=(138, 84, 68, 210))
    draw.polygon([(472, 716), (552, 716), (532, 736), (492, 736)], fill=(156, 98, 80, 195))
    draw.line([(466, 715), (558, 715)], fill=(76, 44, 36, 230), width=4)

    # Subtle rugged martial stubble along jaw & chin + faint battle scar on left cheek!
    draw.line([(398, 520), (434, 578)], fill=(136, 86, 72, 130), width=4)
    draw.line([(400, 522), (436, 580)], fill=(208, 166, 136, 95), width=2)

    img = img.filter(ImageFilter.GaussianBlur(radius=0.8))
    img.save("public/assets/textures/warrior_face_diff.jpg", quality=93)

    # Generate matching skin pore + brow/lip normal map
    h_map = np.clip(0.5 + pores * 0.015 + hl * 0.15 - ao * 0.12, 0.0, 1.0)
    gx = (np.roll(h_map, -1, axis=1) - np.roll(h_map, 1, axis=1)) * 2.4
    gy = (np.roll(h_map, -1, axis=0) - np.roll(h_map, 1, axis=0)) * 2.4
    nz = np.ones_like(h_map)
    nrm = np.sqrt(gx * gx + gy * gy + nz * nz) + 1e-6
    rgb = np.stack([((-gx / nrm) * 0.5 + 0.5) * 255, ((gy / nrm) * 0.5 + 0.5) * 255, ((nz / nrm) * 0.5 + 0.5) * 255], axis=-1)
    Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8)).save("public/assets/textures/warrior_face_nor_gl.jpg", quality=90)
    print("GEN 1024x1024 realistic warrior_face_diff + nor_gl OK")


if __name__ == "__main__":
    sculpt_highpoly_warrior_head()
    generate_realistic_face_pbr()
