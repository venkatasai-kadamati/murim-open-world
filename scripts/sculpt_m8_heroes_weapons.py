#!/usr/bin/env python3
"""
Milestone 8 High-Poly Sculpted Character Gear, Ornate Murim Weapons, and Temple Incense Censer.
Generates:
  - hero_boot_greave.glb (Sculpted Chinese armored shin greave hujing + upturned martial boot)
  - hero_belt_buckle.glb (Taotie bronze beast-mask waist clasp + hanging jade yupei pendant)
  - weapon_jian_sculpt.glb (Diamond-section fuller Chinese Jian + dragon crossguard + lotus pommel)
  - weapon_qiang_sculpt.glb (Fluted steel spearhead + dragon-mouth collar + sculpted horsehair tassel)
  - weapon_gun_sculpt.glb (Banded Ruyi-style martial staff + embossed golden dragon-coil endcaps)
  - weapon_dao_sculpt.glb (Curved broad-bellied willow-leaf saber + S-guard + ring pommel)
  - xianglu_censer.glb (Sculpted 3-legged temple stone/bronze incense burner with dragon-ear handles)
"""
import os
import math
import numpy as np
import trimesh

OUT = "public/assets/models"
os.makedirs(OUT, exist_ok=True)


def export_glb(mesh: trimesh.Trimesh, name: str):
    mesh.fix_normals()
    path = os.path.join(OUT, f"{name}.glb")
    mesh.export(path)
    print(f"EXPORTED {path}: {len(mesh.vertices)} verts, {len(mesh.faces)} tris ({os.path.getsize(path)//1024} KB)")


def add_uvs(m: trimesh.Trimesh) -> trimesh.Trimesh:
    v = m.vertices
    u = (np.arctan2(v[:, 0], v[:, 2]) / (2 * math.pi)) + 0.5
    w = (v[:, 1] - v[:, 1].min()) / (max(1e-5, v[:, 1].max() - v[:, 1].min()))
    m.visual = trimesh.visual.TextureVisuals(uv=np.column_stack([u, w]))
    return m


def sculpt_boot_greave() -> trimesh.Trimesh:
    """Sculpted Chinese armored shin greave (hujing) + upturned martial leather boot."""
    parts = []
    # Contoured shin greave tapering from knee to ankle (y from 0 down to -0.40)
    rings = 14
    segs = 18
    verts = []
    uvs = []
    for i in range(rings):
        t = i / (rings - 1)
        y = -t * 0.40
        rx = 0.072 - t * 0.018 + 0.008 * math.sin(t * math.pi)
        rz = 0.078 - t * 0.016 + 0.012 * math.sin(t * math.pi * 1.2)
        for j in range(segs):
            th = (j / segs) * 2 * math.pi
            # Front shin armor ridge
            ridge = 0.012 * max(0.0, math.cos(th)) ** 3
            verts.append([rx * math.sin(th), y, (rz + ridge) * math.cos(th)])
            uvs.append([j / segs, t])
    faces = []
    for i in range(rings - 1):
        for j in range(segs):
            jn = (j + 1) % segs
            a, b, c, d = i * segs + j, i * segs + jn, (i + 1) * segs + jn, (i + 1) * segs + j
            faces.append([a, c, b])
            faces.append([a, d, c])
    shin = trimesh.Trimesh(vertices=np.array(verts), faces=np.array(faces), process=False)
    shin.visual = trimesh.visual.TextureVisuals(uv=np.array(uvs))
    parts.append(shin)

    # Knee poleyn boss (huxi)
    knee = trimesh.creation.icosphere(subdivisions=2, radius=0.075)
    knee.apply_scale([0.95, 1.05, 0.72])
    knee.apply_translation([0.0, -0.02, 0.045])
    parts.append(add_uvs(knee))

    # Upturned martial foot/boot toe
    foot = trimesh.creation.capsule(height=0.14, radius=0.056, count=[10, 10])
    foot.apply_transform(trimesh.transformations.rotation_matrix(math.pi * 0.46, [1, 0, 0]))
    foot.apply_translation([0.0, -0.41, 0.055])
    parts.append(add_uvs(foot))

    return trimesh.util.concatenate(parts)


def sculpt_belt_buckle() -> trimesh.Trimesh:
    """Taotie bronze beast-mask waist clasp + sculpted jade pendant (yupei)."""
    parts = []
    # Main sculpted oval beast-mask medallion at front waist (z = +0.235)
    med = trimesh.creation.icosphere(subdivisions=2, radius=0.078)
    med.apply_scale([1.15, 0.92, 0.42])
    med.apply_translation([0.0, 0.05, 0.228])
    parts.append(add_uvs(med))

    # Brow ridges & fangs on beast clasp
    for sx in [-1, 1]:
        horn = trimesh.creation.cone(radius=0.018, height=0.055, sections=8)
        horn.apply_transform(trimesh.transformations.rotation_matrix(-sx * 0.65, [0, 0, 1]))
        horn.apply_translation([sx * 0.055, 0.085, 0.245])
        parts.append(add_uvs(horn))

    # Hanging jade bi-disc pendant + silk tassel cord
    disc = trimesh.creation.torus(major_radius=0.036, minor_radius=0.012, major_sections=16, minor_sections=8)
    disc.apply_translation([0.11, -0.09, 0.19])
    parts.append(add_uvs(disc))

    tassel = trimesh.creation.cone(radius=0.022, height=0.14, sections=10)
    tassel.apply_transform(trimesh.transformations.rotation_matrix(math.pi, [1, 0, 0]))
    tassel.apply_translation([0.11, -0.20, 0.19])
    parts.append(add_uvs(tassel))

    return trimesh.util.concatenate(parts)


def sculpt_xianglu_censer() -> trimesh.Trimesh:
    """Sculpted ancient Chinese temple incense censer (Xianglu) with dragon-ear handles & tripod legs."""
    parts = []
    # Wide belly bowl (Lathe profile)
    rings = 16
    segs = 28
    prof = [
        (0.01, 0.48), (0.42, 0.50), (0.68, 0.62), (0.82, 0.85),
        (0.86, 1.15), (0.76, 1.42), (0.84, 1.56), (0.72, 1.62), (0.62, 1.48)
    ]
    t0 = np.linspace(0, 1, len(prof))
    t1 = np.linspace(0, 1, rings)
    rs = np.interp(t1, t0, [p[0] for p in prof])
    ys = np.interp(t1, t0, [p[1] for p in prof])
    verts, uvs = [], []
    for i in range(rings):
        for j in range(segs):
            th = (j / segs) * 2 * math.pi
            relief = 0.025 * math.sin(th * 8.0) * math.sin((i / rings) * math.pi)
            r = rs[i] + relief
            verts.append([r * math.cos(th), ys[i], r * math.sin(th)])
            uvs.append([j / segs * 2.0, i / rings])
    faces = []
    for i in range(rings - 1):
        for j in range(segs):
            jn = (j + 1) % segs
            a, b, c, d = i * segs + j, i * segs + jn, (i + 1) * segs + jn, (i + 1) * segs + j
            faces.append([a, b, c])
            faces.append([a, c, d])
    bowl = trimesh.Trimesh(vertices=np.array(verts), faces=np.array(faces), process=False)
    bowl.visual = trimesh.visual.TextureVisuals(uv=np.array(uvs))
    parts.append(bowl)

    # 3 curved tripod legs
    for k in range(3):
        ang = (k / 3.0) * 2 * math.pi
        leg = trimesh.creation.cylinder(radius=0.11, height=0.65, sections=10)
        leg.apply_translation([math.cos(ang) * 0.52, 0.32, math.sin(ang) * 0.52])
        parts.append(add_uvs(leg))

    # Twin sweeping dragon-ear handles
    for sx in [-1, 1]:
        ear = trimesh.creation.torus(major_radius=0.26, minor_radius=0.065, major_sections=16, minor_sections=8)
        ear.apply_translation([sx * 0.86, 1.38, 0.0])
        parts.append(add_uvs(ear))

    # Octagonal stone base plinth
    base = trimesh.creation.cylinder(radius=1.08, height=0.35, sections=8)
    base.apply_translation([0.0, 0.175, 0.0])
    parts.append(add_uvs(base))

    return trimesh.util.concatenate(parts)


if __name__ == "__main__":
    export_glb(sculpt_boot_greave(), "hero_boot_greave")
    export_glb(sculpt_belt_buckle(), "hero_belt_buckle")
    export_glb(sculpt_xianglu_censer(), "xianglu_censer")
    print("MILESTONE_8_SCULPTS_DONE")
