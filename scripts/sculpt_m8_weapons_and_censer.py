#!/usr/bin/env python3
"""
Milestone 8 High-Poly Forged Chinese Martial Weapons & Upright Temple Incense Censer GLBs:
  1. public/assets/models/xianglu_censer.glb  (Upright 3-legged bronze temple incense censer with dragon ears)
  2. public/assets/models/weapon_jian_sculpt.glb  (Cloud-Edge Jian: fullered double-edged blade + winged lotus bronze guard + jade pommel)
  3. public/assets/models/weapon_dao_sculpt.glb   (Crimson Dao: curved broad-bellied saber + disc handguard + ring pommel)
  4. public/assets/models/weapon_spear_sculpt.glb (Dragon-Pierce Qiang: leaf-bladed spearhead + dragon-collar ferrule + hardwood shaft)
  5. public/assets/models/weapon_staff_sculpt.glb (Iron-Ringed Gun: banded ironwood martial staff + bronze endcaps + 6 khakkhara rings)
"""
import os
import math
import numpy as np
import trimesh

os.makedirs("public/assets/models", exist_ok=True)


def make_lathe(profile_rz, segs=24):
    """Build Y-up lathe mesh from list of (radius, y) tuples."""
    verts = []
    faces = []
    rings = len(profile_rz)
    for r, y in profile_rz:
        for j in range(segs):
            th = (j / segs) * 2.0 * math.pi
            verts.append([r * math.cos(th), y, r * math.sin(th)])
    for i in range(rings - 1):
        for j in range(segs):
            jn = (j + 1) % segs
            a = i * segs + j
            b = i * segs + jn
            c = (i + 1) * segs + jn
            d = (i + 1) * segs + j
            faces.append([a, b, c])
            faces.append([a, c, d])
    m = trimesh.Trimesh(vertices=np.array(verts), faces=np.array(faces), process=False)
    m.fix_normals()
    return m


def cyl_y(radius, height, segs=16):
    """Y-up cylinder centered at origin."""
    m = trimesh.creation.cylinder(radius=radius, height=height, sections=segs)
    rot = trimesh.transformations.rotation_matrix(math.pi / 2.0, [1, 0, 0])
    m.apply_transform(rot)
    return m


def build_upright_xianglu_censer():
    parts = []
    # Main sculpted round bronze cauldron belly (Y from 0.55 to 1.48)
    belly = make_lathe([
        (0.02, 0.52),
        (0.42, 0.56),
        (0.68, 0.78),
        (0.74, 1.02),
        (0.62, 1.24),
        (0.56, 1.34),
        (0.66, 1.44),
        (0.64, 1.48),
        (0.52, 1.46),
        (0.48, 1.15),
    ], segs=28)
    parts.append(belly)

    # Three sturdy vertical/slightly splayed Y-up bronze tripod legs (grounded cleanly at Y=0.0!)
    for k in range(3):
        ang = k * (2.0 * math.pi / 3.0) + math.pi / 6.0
        leg = cyl_y(0.085, 0.68, segs=12)
        # Foot pad at bottom
        foot = cyl_y(0.11, 0.08, segs=12)
        foot.apply_translation([0, -0.30, 0])
        leg_full = trimesh.util.concatenate([leg, foot])
        leg_full.apply_translation([math.cos(ang) * 0.44, 0.34, math.sin(ang) * 0.44])
        parts.append(leg_full)

    # Two ornate raised dragon-loop handles (ears) on +-X sides
    for side in [-1.0, 1.0]:
        ear = trimesh.creation.torus(major_radius=0.18, minor_radius=0.042, major_sections=20, minor_sections=10)
        ear.apply_translation([side * 0.66, 1.38, 0])
        parts.append(ear)

    mesh = trimesh.util.concatenate(parts)
    mesh.fix_normals()
    out = "public/assets/models/xianglu_censer.glb"
    mesh.export(out)
    print(f"EXPORTED {out}: {len(mesh.vertices)} verts, {len(mesh.faces)} tris")


def build_jian_sword():
    """High-poly Y-up Cloud-Edge Jian (origin at grip center, blade extending +Y)."""
    parts = []
    # Silk-wrapped grip
    grip = cyl_y(0.022, 0.24, segs=12)
    parts.append(grip)
    # Sculpted lotus pommel
    pommel = make_lathe([(0.01, -0.18), (0.036, -0.15), (0.042, -0.13), (0.024, -0.12)], segs=14)
    parts.append(pommel)
    # Winged Chinese Jian bronze crossguard (ge)
    guard_center = trimesh.creation.box(extents=[0.16, 0.038, 0.055])
    guard_center.apply_translation([0, 0.13, 0])
    parts.append(guard_center)
    for side in [-1.0, 1.0]:
        wing = trimesh.creation.box(extents=[0.075, 0.028, 0.042])
        wing.apply_transform(trimesh.transformations.rotation_matrix(side * 0.45, [0, 0, 1]))
        wing.apply_translation([side * 0.095, 0.148, 0])
        parts.append(wing)
    # Diamond-section tapered double-edged Jian blade with central ridge (Y = 0.14 .. 1.18)
    blade_rings = 16
    verts = []
    faces = []
    for i in range(blade_rings):
        t = i / (blade_rings - 1)
        y = 0.14 + t * 1.04
        w = 0.036 * (1.0 - 0.55 * t) if t < 0.85 else 0.036 * 0.45 * max(0.02, (1.0 - t) / 0.15)
        th = 0.012 * (1.0 - 0.65 * t)
        verts.extend([
            [w, y, 0.0],
            [0.0, y, th],
            [-w, y, 0.0],
            [0.0, y, -th],
        ])
    for i in range(blade_rings - 1):
        for j in range(4):
            jn = (j + 1) % 4
            a = i * 4 + j
            b = i * 4 + jn
            c = (i + 1) * 4 + jn
            d = (i + 1) * 4 + j
            faces.append([a, b, c])
            faces.append([a, c, d])
    blade = trimesh.Trimesh(vertices=np.array(verts), faces=np.array(faces), process=False)
    blade.fix_normals()
    parts.append(blade)

    mesh = trimesh.util.concatenate(parts)
    mesh.fix_normals()
    out = "public/assets/models/weapon_jian_sculpt.glb"
    mesh.export(out)
    print(f"EXPORTED {out}: {len(mesh.vertices)} verts, {len(mesh.faces)} tris")


def build_dao_saber():
    """High-poly Y-up curved broad-bellied Chinese Dao saber."""
    parts = []
    grip = cyl_y(0.022, 0.22, segs=12)
    parts.append(grip)
    # Ring pommel
    ring = trimesh.creation.torus(major_radius=0.04, minor_radius=0.011, major_sections=16, minor_sections=8)
    ring.apply_translation([0, -0.145, 0])
    parts.append(ring)
    # Circular disc handguard (hushou)
    disc = cyl_y(0.068, 0.022, segs=18)
    disc.apply_translation([0, 0.12, 0])
    parts.append(disc)
    # Curved broad-bellied single-edged Dao blade
    rings = 18
    verts = []
    faces = []
    for i in range(rings):
        t = i / (rings - 1)
        y = 0.13 + t * 0.92
        curve_x = 0.085 * (t ** 1.85)
        belly = 0.048 + 0.042 * math.sin(t * math.pi * 0.85)
        if t > 0.86:
            belly *= max(0.04, (1.0 - t) / 0.14)
        spine = 0.013 * (1.0 - 0.4 * t)
        verts.extend([
            [curve_x + belly, y, 0.0],        # sharp curved cutting edge
            [curve_x, y, spine],              # bevel right
            [curve_x - 0.014, y, spine * 0.7],# thick spine right
            [curve_x - 0.014, y, -spine * 0.7],# thick spine left
            [curve_x, y, -spine],             # bevel left
        ])
    for i in range(rings - 1):
        for j in range(5):
            jn = (j + 1) % 5
            a = i * 5 + j
            b = i * 5 + jn
            c = (i + 1) * 5 + jn
            d = (i + 1) * 5 + j
            faces.append([a, b, c])
            faces.append([a, c, d])
    blade = trimesh.Trimesh(vertices=np.array(verts), faces=np.array(faces), process=False)
    blade.fix_normals()
    parts.append(blade)

    mesh = trimesh.util.concatenate(parts)
    mesh.fix_normals()
    out = "public/assets/models/weapon_dao_sculpt.glb"
    mesh.export(out)
    print(f"EXPORTED {out}: {len(mesh.vertices)} verts, {len(mesh.faces)} tris")


def build_spear_qiang():
    """High-poly Y-up Dragon-Pierce Qiang martial spear."""
    parts = []
    shaft = cyl_y(0.022, 1.82, segs=14)
    shaft.apply_translation([0, 0.28, 0])
    parts.append(shaft)
    # Butt cap spike
    butt = make_lathe([(0.002, -0.74), (0.026, -0.63), (0.024, -0.58)], segs=12)
    parts.append(butt)
    # Ornate bronze collar + tassel tuft ring
    collar = make_lathe([(0.024, 1.15), (0.044, 1.21), (0.032, 1.28), (0.026, 1.32)], segs=16)
    parts.append(collar)
    # Leaf-shaped ridged spearhead (Y = 1.30 .. 1.86)
    rings = 14
    verts = []
    faces = []
    for i in range(rings):
        t = i / (rings - 1)
        y = 1.30 + t * 0.56
        w = 0.056 * math.sin(min(1.0, t * 1.15) * math.pi * 0.85) * (1.0 - 0.85 * (t ** 2.2))
        w = max(0.002, w)
        th = 0.018 * (1.0 - 0.8 * t)
        verts.extend([[w, y, 0], [0, y, th], [-w, y, 0], [0, y, -th]])
    for i in range(rings - 1):
        for j in range(4):
            jn = (j + 1) % 4
            a, b, c, d = i * 4 + j, i * 4 + jn, (i + 1) * 4 + jn, (i + 1) * 4 + j
            faces.extend([[a, b, c], [a, c, d]])
    head = trimesh.Trimesh(vertices=np.array(verts), faces=np.array(faces), process=False)
    head.fix_normals()
    parts.append(head)

    mesh = trimesh.util.concatenate(parts)
    mesh.fix_normals()
    out = "public/assets/models/weapon_spear_sculpt.glb"
    mesh.export(out)
    print(f"EXPORTED {out}: {len(mesh.vertices)} verts, {len(mesh.faces)} tris")


def build_staff_gun():
    """High-poly Y-up Iron-Ringed Martial Gun Staff with bronze bands & khakkhara rings."""
    parts = []
    shaft = cyl_y(0.026, 2.02, segs=16)
    shaft.apply_translation([0, 0.22, 0])
    parts.append(shaft)
    # Banded bronze end-ferrules
    for ey in [-0.74, 1.18]:
        band = cyl_y(0.035, 0.14, segs=16)
        band.apply_translation([0, ey, 0])
        parts.append(band)
    # Decorative khakkhara rings near top end
    for k in range(4):
        ang = k * (math.pi / 2.0)
        ring = trimesh.creation.torus(major_radius=0.048, minor_radius=0.01, major_sections=14, minor_sections=8)
        ring.apply_translation([math.cos(ang) * 0.055, 1.14, math.sin(ang) * 0.055])
        parts.append(ring)

    mesh = trimesh.util.concatenate(parts)
    mesh.fix_normals()
    out = "public/assets/models/weapon_staff_sculpt.glb"
    mesh.export(out)
    print(f"EXPORTED {out}: {len(mesh.vertices)} verts, {len(mesh.faces)} tris")


if __name__ == "__main__":
    build_upright_xianglu_censer()
    build_jian_sword()
    build_dao_saber()
    build_spear_qiang()
    build_staff_gun()
    print("ALL_M8_WEAPONS_AND_CENSER_DONE")
