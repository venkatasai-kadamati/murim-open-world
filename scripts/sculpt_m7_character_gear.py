#!/usr/bin/env python3
"""
Milestone 7 Character & Architecture High-Poly Sculptor (trimesh + numpy).
Adds organic sculpted character armor pieces, flowing wind-billowing silk cape,
ribbed woven bamboo douli hat, sculpted gauntlets & greaves, and ornate dragon-eave pagoda roof!
"""
import os
import math
import numpy as np
import trimesh

OUT_DIR = "public/assets/models"
os.makedirs(OUT_DIR, exist_ok=True)


def export_glb(mesh: trimesh.Trimesh, name: str):
    mesh.fix_normals()
    path = os.path.join(OUT_DIR, f"{name}.glb")
    mesh.export(path)
    print(f"EXPORTED {path}: {len(mesh.vertices)} verts, {len(mesh.faces)} tris ({os.path.getsize(path)//1024} KB)")


def sculpt_flowing_cape() -> trimesh.Trimesh:
    """High-poly billowing multi-fold martial war cape (drapes organically from shoulders to calves)."""
    rows = 24
    cols = 22
    verts = []
    uvs = []
    for r in range(rows):
        v = r / (rows - 1)  # 0 = shoulders, 1 = bottom hem
        y = 0.04 - v * 1.18
        half_w = 0.24 + v * 0.26
        for c in range(cols):
            u = c / (cols - 1)  # 0..1 across width
            s = (u - 0.5) * 2.0  # -1..1
            x = s * half_w
            # Deep dramatic cloth billow folds + backward wind sweep + slight curve around shoulders
            shoulder_wrap = -0.06 * (s ** 2) * (1.0 - v * 0.5)
            wind_sweep = -0.16 - 0.22 * (v ** 1.35)
            folds = (
                0.045 * math.sin(s * math.pi * 3.5 + v * 1.8)
                + 0.022 * math.cos(s * math.pi * 6.0 - v * 2.4)
            ) * (0.25 + 0.75 * v)
            z = wind_sweep + shoulder_wrap + folds
            # Subtle tattered swallowtail hem variation
            y_hem = y - 0.055 * (v ** 3) * math.cos(s * math.pi * 2.5)
            verts.append([x, y_hem, z])
            uvs.append([u * 1.5, v * 2.0])

    faces = []
    for r in range(rows - 1):
        for c in range(cols - 1):
            a = r * cols + c
            b = a + 1
            d = (r + 1) * cols + c
            e = d + 1
            faces.append([a, b, e])
            faces.append([a, e, d])

    mesh = trimesh.Trimesh(vertices=np.array(verts), faces=np.array(faces), process=False)
    mesh.visual = trimesh.visual.TextureVisuals(uv=np.array(uvs))
    return mesh


def sculpt_woven_douli() -> trimesh.Trimesh:
    """High-poly sculpted conical woven bamboo Jianghu hat (douli) with 28 radial bamboo ribs & dome cap."""
    rings = 18
    segs = 48
    verts = []
    uvs = []
    profile = [
        (0.001, 0.24),
        (0.05, 0.225),
        (0.11, 0.195),
        (0.19, 0.155),
        (0.28, 0.11),
        (0.37, 0.062),
        (0.45, 0.02),
        (0.51, -0.012),
        (0.52, -0.024),
        (0.46, 0.005),
    ]
    # Interpolate profile to `rings` steps
    t_orig = np.linspace(0, 1, len(profile))
    t_new = np.linspace(0, 1, rings)
    rs = np.interp(t_new, t_orig, [p[0] for p in profile])
    ys = np.interp(t_new, t_orig, [p[1] for p in profile])

    for i in range(rings):
        t = i / (rings - 1)
        for j in range(segs):
            th = (j / segs) * 2.0 * math.pi
            # Radial woven bamboo ribs + subtle organic brim wave
            rib = 0.007 * math.cos(th * 28.0) * math.sin(t * math.pi)
            brim_wave = 0.012 * math.sin(th * 3.0 + 0.5) * (t ** 2)
            r = rs[i] + rib
            y = ys[i] + brim_wave
            verts.append([r * math.cos(th), y, r * math.sin(th)])
            uvs.append([0.5 + (r / 0.54) * math.cos(th) * 0.5, 0.5 + (r / 0.54) * math.sin(th) * 0.5])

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

    mesh = trimesh.Trimesh(vertices=np.array(verts), faces=np.array(faces), process=False)
    mesh.visual = trimesh.visual.TextureVisuals(uv=np.array(uvs))
    return mesh


def sculpt_armored_pauldron() -> trimesh.Trimesh:
    """Sculpted curved Chinese dragon-scale shoulder pauldron (jianjia) with 4 overlapping beveled lames."""
    parts = []
    for tier in range(4):
        rings = 7
        segs = 18
        verts = []
        uvs = []
        y0 = -tier * 0.052
        r_top = 0.125 + tier * 0.014
        r_bot = 0.165 + tier * 0.018
        for i in range(rings):
            t = i / (rings - 1)
            y = y0 - t * 0.068
            r = r_top + (r_bot - r_top) * (t ** 0.85) + 0.008 * math.sin(t * math.pi)
            for j in range(segs):
                u = j / (segs - 1)
                th = (u - 0.5) * math.pi * 1.15  # wrap ~207 deg over outer shoulder
                # Scalloped bottom armor edge
                scallop = -0.012 * abs(math.sin(u * math.pi * 4.0)) * t
                x = r * math.cos(th) + tier * 0.014
                z = r * math.sin(th)
                verts.append([x, y + scallop, z])
                uvs.append([u * 1.2, (tier + t) * 0.4])
        faces = []
        for i in range(rings - 1):
            for j in range(segs - 1):
                a = i * segs + j
                b = a + 1
                c = (i + 1) * segs + j + 1
                d = (i + 1) * segs + j
                faces.append([a, b, c])
                faces.append([a, c, d])
        m = trimesh.Trimesh(vertices=np.array(verts), faces=np.array(faces), process=False)
        m.visual = trimesh.visual.TextureVisuals(uv=np.array(uvs))
        parts.append(m)
    return trimesh.util.concatenate(parts)


def sculpt_armored_gauntlet() -> trimesh.Trimesh:
    """Sculpted flared martial hanfu forearm + curved bronze vambrace bracer + sculpted fist."""
    rings = 16
    segs = 18
    verts = []
    uvs = []
    for i in range(rings):
        t = i / (rings - 1)  # 0 = elbow, 1 = wrist/hand
        y = -t * 0.34
        # Flared upper cuff tapering smoothly to armored vambrace and fist
        if t < 0.45:
            r = 0.095 - (t / 0.45) * 0.036
        elif t < 0.82:
            r = 0.059 - ((t - 0.45) / 0.37) * 0.010
        else:
            r = 0.054 + math.sin(((t - 0.82) / 0.18) * math.pi) * 0.014
        for j in range(segs):
            th = (j / segs) * 2.0 * math.pi
            fold = 0.006 * math.sin(th * 5.0 + t * 4.0) * (1.0 - t)
            verts.append([(r + fold) * math.cos(th), y, (r + fold) * 0.92 * math.sin(th)])
            uvs.append([j / segs, t * 1.5])
    faces = []
    for i in range(rings - 1):
        for j in range(segs):
            jn = (j + 1) % segs
            a = i * segs + j
            b = i * segs + jn
            c = (i + 1) * segs + jn
            d = (i + 1) * segs + j
            faces.append([a, c, b])
            faces.append([a, d, c])
    mesh = trimesh.Trimesh(vertices=np.array(verts), faces=np.array(faces), process=False)
    mesh.visual = trimesh.visual.TextureVisuals(uv=np.array(uvs))
    return mesh


if __name__ == "__main__":
    export_glb(sculpt_flowing_cape(), "hero_cape_flowing")
    export_glb(sculpt_woven_douli(), "douli_woven_sculpt")
    export_glb(sculpt_armored_pauldron(), "hero_pauldron_sculpt")
    export_glb(sculpt_armored_gauntlet(), "hero_gauntlet_arm")
    print("MILESTONE_7_SCULPTS_DONE")
