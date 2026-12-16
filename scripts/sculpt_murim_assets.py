#!/usr/bin/env python3
"""
High-Poly Organic Murim 3D Asset Sculptor (trimesh + numpy).
Generates smooth-shaded, anatomically sculpted, cloth-pleated, and spline-swept
GLB meshes for Cloud-Split Peaks (characters, demon boss, guardian lions, gnarled pines).
"""
import os
import math
import numpy as np
import trimesh

OUT_DIR = "public/assets/models"
os.makedirs(OUT_DIR, exist_ok=True)


def make_swept_tube(points: np.ndarray, radii: np.ndarray, radial_segs: int = 16,
                    ridge_amp: float = 0.0, ridge_freq: float = 8.0,
                    twist: float = 0.0, cap_start: bool = True, cap_end: bool = True) -> trimesh.Trimesh:
    """Sweep a circular/ridged cross-section along a 3D curve with parallel transport frames."""
    n = len(points)
    tangents = np.zeros_like(points)
    tangents[0] = points[1] - points[0]
    tangents[-1] = points[-1] - points[-2]
    for i in range(1, n - 1):
        tangents[i] = points[i + 1] - points[i - 1]
    tangents /= np.maximum(np.linalg.norm(tangents, axis=1, keepdims=True), 1e-6)

    # Initial normal perpendicular to tangent[0]
    ref = np.array([1.0, 0.0, 0.0]) if abs(tangents[0][0]) < 0.85 else np.array([0.0, 1.0, 0.0])
    normals = np.zeros_like(points)
    binormals = np.zeros_like(points)
    normals[0] = np.cross(tangents[0], ref)
    normals[0] /= np.linalg.norm(normals[0])
    binormals[0] = np.cross(tangents[0], normals[0])

    for i in range(1, n):
        v = np.cross(tangents[i - 1], tangents[i])
        s = np.linalg.norm(v)
        if s < 1e-6:
            normals[i] = normals[i - 1]
        else:
            axis = v / s
            ang = math.acos(max(-1.0, min(1.0, float(np.dot(tangents[i - 1], tangents[i])))))
            c, sn = math.cos(ang), math.sin(ang)
            nprev = normals[i - 1]
            normals[i] = nprev * c + np.cross(axis, nprev) * sn + axis * np.dot(axis, nprev) * (1 - c)
            normals[i] /= np.linalg.norm(normals[i])
        binormals[i] = np.cross(tangents[i], normals[i])

    verts = []
    uvs = []
    for i in range(n):
        t = i / max(1, n - 1)
        for j in range(radial_segs):
            theta = (j / radial_segs) * 2.0 * math.pi + twist * t
            r = radii[i] * (1.0 + ridge_amp * math.sin(theta * ridge_freq + t * 28.0))
            p = points[i] + r * (math.cos(theta) * normals[i] + math.sin(theta) * binormals[i])
            verts.append(p)
            uvs.append([j / radial_segs, t * 3.0])

    faces = []
    for i in range(n - 1):
        for j in range(radial_segs):
            jn = (j + 1) % radial_segs
            a = i * radial_segs + j
            b = i * radial_segs + jn
            c = (i + 1) * radial_segs + jn
            d = (i + 1) * radial_segs + j
            faces.append([a, b, c])
            faces.append([a, c, d])

    if cap_start:
        ci = len(verts)
        verts.append(points[0])
        uvs.append([0.5, 0.0])
        for j in range(radial_segs):
            jn = (j + 1) % radial_segs
            faces.append([ci, jn, j])
    if cap_end:
        ci = len(verts)
        verts.append(points[-1])
        uvs.append([0.5, 1.0])
        base = (n - 1) * radial_segs
        for j in range(radial_segs):
            jn = (j + 1) % radial_segs
            faces.append([ci, base + j, base + jn])

    mesh = trimesh.Trimesh(vertices=np.array(verts), faces=np.array(faces), process=False)
    mesh.visual = trimesh.visual.TextureVisuals(uv=np.array(uvs))
    return mesh


def bezier_curve(p0, p1, p2, p3, steps=28):
    ts = np.linspace(0.0, 1.0, steps)[:, None]
    u = 1.0 - ts
    return (u ** 3) * p0 + 3 * (u ** 2) * ts * p1 + 3 * u * (ts ** 2) * p2 + (ts ** 3) * p3


def sculpt_hero_head() -> trimesh.Trimesh:
    """Anatomically sculpted martial warrior head with brow, nose, jaw, cheekbones & topknot."""
    mesh = trimesh.creation.icosphere(subdivisions=3, radius=0.145)
    v = mesh.vertices.copy()
    x, y, z = v[:, 0], v[:, 1], v[:, 2]

    # Elongate cranium vertically and narrow jaw slightly
    v[:, 1] *= 1.18
    v[:, 0] *= np.where(y < 0.0, 0.88 + 0.14 * np.clip((y + 0.15) / 0.15, 0, 1), 0.94)
    v[:, 2] *= 1.04

    # Chin taper & jaw definition (front is +Z)
    chin_mask = np.exp(-((x / 0.055) ** 2) - (((y + 0.13) / 0.055) ** 2)) * np.clip(z / 0.08, 0, 1)
    v[:, 2] += chin_mask * 0.032
    v[:, 1] -= chin_mask * 0.022

    # Brow ridge
    brow = np.exp(-((x / 0.095) ** 2) - (((y - 0.04) / 0.024) ** 2)) * np.clip(z / 0.07, 0, 1)
    v[:, 2] += brow * 0.024

    # Eye socket recesses
    for sx in (-0.046, 0.046):
        eye = np.exp(-(((x - sx) / 0.028) ** 2) - (((y - 0.012) / 0.020) ** 2)) * np.clip(z / 0.07, 0, 1)
        v[:, 2] -= eye * 0.022

    # Sculpted nose bridge & tip
    nose_bridge = np.exp(-((x / 0.018) ** 2) - (((y + 0.015) / 0.045) ** 2)) * np.clip(z / 0.08, 0, 1)
    nose_tip = np.exp(-((x / 0.020) ** 2) - (((y + 0.038) / 0.018) ** 2)) * np.clip(z / 0.08, 0, 1)
    v[:, 2] += nose_bridge * 0.026 + nose_tip * 0.024

    # Cheekbones
    for sx in (-0.072, 0.072):
        cheek = np.exp(-(((x - sx) / 0.036) ** 2) - (((y + 0.025) / 0.032) ** 2)) * np.clip(z / 0.05, 0, 1)
        v[:, 2] += cheek * 0.018
        v[:, 0] += np.sign(sx) * cheek * 0.010

    # Lips ridge
    lips = np.exp(-((x / 0.036) ** 2) - (((y + 0.082) / 0.014) ** 2)) * np.clip(z / 0.08, 0, 1)
    v[:, 2] += lips * 0.016

    mesh.vertices = v
    # Planar/spherical UVs
    uv = np.column_stack([
        0.5 + np.arctan2(v[:, 0], v[:, 2]) / (2 * np.pi),
        0.5 + v[:, 1] / 0.36
    ])
    mesh.visual = trimesh.visual.TextureVisuals(uv=uv)
    return mesh


def sculpt_hero_torso_cuirass() -> trimesh.Trimesh:
    """Sculpted anatomical martial torso with cloth folds, jiaoling lapel & bronze chest plate."""
    # High-res lofted anatomical torso (36 rings x 40 radial)
    rings = 32
    segs = 40
    verts = []
    uvs = []
    for i in range(rings):
        t = i / (rings - 1)  # 0 = waist, 1 = collar/neck
        y = t * 0.58
        # Anatomical chest/waist profile
        rx = 0.195 + 0.085 * math.sin(t * math.pi * 0.85) - 0.07 * max(0.0, (t - 0.82) / 0.18)
        rz = 0.145 + 0.055 * math.sin(t * math.pi * 0.88) - 0.05 * max(0.0, (t - 0.82) / 0.18)
        for j in range(segs):
            th = (j / segs) * 2.0 * math.pi
            # Cloth pleat folds & pectoral contour
            pleat = 0.009 * math.sin(th * 6.0 + t * 4.5) * (1.0 - t * 0.4)
            pec = 0.020 * math.exp(-((t - 0.68) / 0.16) ** 2) * max(0.0, math.cos(th)) ** 2
            back_spine = -0.014 * math.exp(-((th - math.pi) / 0.35) ** 2) * math.sin(t * math.pi)
            # Crossed jiaoling lapel ridge on front
            lapel_curve = th - (0.35 - t * 0.65)
            lapel = 0.014 * math.exp(-(lapel_curve / 0.14) ** 2) * (1.0 if math.cos(th) > 0.2 else 0.0)
            r_x = rx + pleat + pec + lapel
            r_z = rz + pleat + pec + back_spine + lapel
            verts.append([r_x * math.sin(th), y, r_z * math.cos(th)])
            uvs.append([(j / segs) * 2.0, t * 2.0])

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

    body = trimesh.Trimesh(vertices=np.array(verts), faces=np.array(faces), process=False)
    body.visual = trimesh.visual.TextureVisuals(uv=np.array(uvs))

    # Sculpted domed bronze heart-guard mirror (Huxinjing) embossed on chest
    mirror = trimesh.creation.icosphere(subdivisions=2, radius=0.105)
    mv = mirror.vertices.copy()
    mv[:, 2] *= 0.34
    mv[:, 1] += 0.39
    mv[:, 2] += 0.195
    mirror.vertices = mv
    mirror.visual = trimesh.visual.TextureVisuals(
        uv=np.column_stack([mv[:, 0] * 4 + 0.5, mv[:, 1] * 4])
    )

    return trimesh.util.concatenate([body, mirror])


def sculpt_hero_skirt() -> trimesh.Trimesh:
    """Organically pleated flowing hanfu martial robe skirt with riding slits."""
    rings = 24
    segs = 44
    verts = []
    uvs = []
    for i in range(rings):
        t = i / (rings - 1)  # 0 = waist, 1 = bottom hem
        y = 0.04 - t * 0.74
        base_rx = 0.21 + t * 0.145
        base_rz = 0.165 + t * 0.125
        for j in range(segs):
            th = (j / segs) * 2.0 * math.pi
            # Organic hanging fabric folds that deepen toward hem
            fold = (0.022 * math.sin(th * 9.0 + 0.4) + 0.012 * math.cos(th * 15.0 - t * 1.6)) * (t ** 1.15)
            # Subtle backward wind sweep
            sweep_z = -0.055 * (t ** 1.5)
            # Front/side martial riding slit indentation
            slit = -0.024 * math.exp(-((math.sin(th)) / 0.15) ** 2) * (1.0 if math.cos(th) > 0.5 else 0.0) * t
            x = (base_rx + fold) * math.sin(th)
            z = (base_rz + fold + slit) * math.cos(th) + sweep_z
            verts.append([x, y, z])
            uvs.append([(j / segs) * 2.5, t * 2.0])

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


def sculpt_boss_demon_helm() -> trimesh.Trimesh:
    """Iron-Fang Patriarch sculpted demon war helm + twin spirally-ridged sweeping bull horns."""
    parts = []

    # 1. Sculpted iron demon war-helm dome with brow crest & cheek flanges
    dome = trimesh.creation.icosphere(subdivisions=3, radius=0.19)
    v = dome.vertices.copy()
    x, y, z = v[:, 0], v[:, 1], v[:, 2]
    # Keep upper helmet & fierce cheek guards, open lower chin slightly
    v[:, 1] *= 1.15
    # Fierce angry V-brow ridge on front (+Z)
    v_brow = np.exp(-(((y - 0.045 - np.abs(x) * 0.45) / 0.028) ** 2)) * np.clip(z / 0.08, 0, 1)
    v[:, 2] += v_brow * 0.048
    # Central iron dorsal crest fin
    crest = np.exp(-((x / 0.022) ** 2)) * np.clip((y + 0.02) / 0.16, 0, 1)
    v[:, 1] += crest * 0.068
    v[:, 2] += crest * 0.025
    # Flared samurai/Tang neck guard (shikoro) in back (-Z)
    flare = np.clip((-y - 0.02) / 0.15, 0, 1) * np.clip((-z + 0.05) / 0.16, 0, 1)
    v[:, 0] *= 1.0 + flare * 0.42
    v[:, 2] -= flare * 0.085
    dome.vertices = v
    dome.visual = trimesh.visual.TextureVisuals(
        uv=np.column_stack([0.5 + np.arctan2(v[:, 0], v[:, 2]) / (2 * np.pi), 0.5 + v[:, 1] * 2.5])
    )
    parts.append(dome)

    # 2. Twin massive sweeping spirally-ridged demon war horns (Bezier tubes!)
    for side in (-1.0, 1.0):
        pts = bezier_curve(
            np.array([side * 0.13, 0.11, 0.04]),
            np.array([side * 0.42, 0.22, 0.14]),
            np.array([side * 0.54, 0.48, 0.02]),
            np.array([side * 0.34, 0.68, -0.10]),
            steps=30,
        )
        radii = np.linspace(0.062, 0.008, 30) ** 0.92
        horn = make_swept_tube(pts, radii, radial_segs=14, ridge_amp=0.14, ridge_freq=5.0, twist=side * 2.6)
        parts.append(horn)

    # 3. Sculpted iron tusk fangs flanking lower mask
    for side in (-1.0, 1.0):
        pts = bezier_curve(
            np.array([side * 0.09, -0.11, 0.13]),
            np.array([side * 0.14, -0.10, 0.19]),
            np.array([side * 0.16, -0.03, 0.21]),
            np.array([side * 0.13, 0.05, 0.18]),
            steps=14,
        )
        radii = np.linspace(0.026, 0.004, 14)
        parts.append(make_swept_tube(pts, radii, radial_segs=10, ridge_amp=0.06, ridge_freq=4.0))

    return trimesh.util.concatenate(parts)


def sculpt_guardian_lion() -> trimesh.Trimesh:
    """High-poly sculpted roaring Chinese Stone Guardian Lion (Shishi) on a carved lotus plinth."""
    parts = []

    # 1. Carved stepped lotus stone plinth
    for (w, h, d, y) in [
        (1.65, 0.32, 2.05, 0.16),
        (1.42, 0.72, 1.78, 0.68),
        (1.56, 0.22, 1.92, 1.15),
    ]:
        b = trimesh.creation.box(extents=[w, h, d])
        b.apply_translation([0, y, 0])
        # Subtle stone bevel via slight vertex jitter
        b = b.subdivide()
        bv = b.vertices
        b.visual = trimesh.visual.TextureVisuals(uv=np.column_stack([bv[:, 0] * 0.5 + bv[:, 2] * 0.5, bv[:, 1] * 0.5]))
        parts.append(b)

    # 2. Seated muscular lion torso & arched spine (swept organic spine tube)
    spine_pts = bezier_curve(
        np.array([0.0, 1.48, -0.45]),
        np.array([0.0, 1.85, -0.35]),
        np.array([0.0, 2.15, -0.05]),
        np.array([0.0, 2.38, 0.22]),
        steps=20,
    )
    spine_r = np.array([0.46, 0.50, 0.52, 0.51, 0.49, 0.47, 0.45, 0.44, 0.43, 0.44,
                        0.46, 0.48, 0.50, 0.51, 0.50, 0.48, 0.45, 0.42, 0.38, 0.34])
    parts.append(make_swept_tube(spine_pts, spine_r, radial_segs=18, ridge_amp=0.05, ridge_freq=6.0))

    # 3. Sculpted roaring lion head with brow, snout, open jaw & curly mane coils!
    head = trimesh.creation.icosphere(subdivisions=3, radius=0.42)
    hv = head.vertices.copy()
    x, y, z = hv[:, 0], hv[:, 1], hv[:, 2]
    # Broad square lion snout (+Z)
    snout = np.exp(-((x / 0.24) ** 2) - (((y + 0.05) / 0.18) ** 2)) * np.clip(z / 0.15, 0, 1)
    hv[:, 2] += snout * 0.26
    # Fierce furrowed brow
    brow = np.exp(-((x / 0.32) ** 2) - (((y - 0.16) / 0.10) ** 2)) * np.clip(z / 0.12, 0, 1)
    hv[:, 2] += brow * 0.12
    hv[:, 1] += brow * 0.06
    # Open roaring mouth cavity
    mouth = np.exp(-((x / 0.18) ** 2) - (((y + 0.16) / 0.08) ** 2)) * np.clip(z / 0.20, 0, 1)
    hv[:, 2] -= mouth * 0.14
    hv += np.array([0.0, 2.58, 0.30])
    head.vertices = hv
    head.visual = trimesh.visual.TextureVisuals(
        uv=np.column_stack([0.5 + np.arctan2(x, z) / (2 * np.pi), 0.5 + y * 1.2])
    )
    parts.append(head)

    # 4. Ring of 14 sculpted curly stone mane scrolls around the lion's head & neck!
    for k in range(14):
        ang = (k / 14.0) * 2.0 * math.pi
        coil = trimesh.creation.icosphere(subdivisions=2, radius=0.145)
        cx = math.sin(ang) * 0.44
        cy = 2.56 + math.cos(ang) * 0.38
        cz = 0.14 + 0.06 * math.cos(ang * 2)
        coil.apply_translation([cx, cy, cz])
        cv = coil.vertices
        coil.visual = trimesh.visual.TextureVisuals(uv=np.column_stack([cv[:, 0], cv[:, 1]]))
        parts.append(coil)

    # 5. Muscular front legs + carved stone brocade orb under right paw
    for side in (-1.0, 1.0):
        leg_pts = bezier_curve(
            np.array([side * 0.34, 2.05, 0.25]),
            np.array([side * 0.38, 1.78, 0.38]),
            np.array([side * 0.36, 1.52, 0.46]),
            np.array([side * 0.35, 1.32, 0.52]),
            steps=14,
        )
        parts.append(make_swept_tube(leg_pts, np.linspace(0.17, 0.14, 14), radial_segs=12))

        # Crouched muscular hind haunches
        haunch = trimesh.creation.icosphere(subdivisions=2, radius=0.32)
        haunch.apply_scale([0.85, 0.95, 1.25])
        haunch.apply_translation([side * 0.38, 1.56, -0.34])
        hv2 = haunch.vertices
        haunch.visual = trimesh.visual.TextureVisuals(uv=np.column_stack([hv2[:, 0], hv2[:, 1]]))
        parts.append(haunch)

    # Carved stone brocade orb under right paw
    orb = trimesh.creation.icosphere(subdivisions=2, radius=0.22)
    orb.apply_translation([0.34, 1.44, 0.62])
    ov = orb.vertices
    orb.visual = trimesh.visual.TextureVisuals(uv=np.column_stack([ov[:, 0], ov[:, 1]]))
    parts.append(orb)

    # Sweeping curled stone tail up the back
    tail_pts = bezier_curve(
        np.array([0.0, 1.45, -0.68]),
        np.array([0.0, 1.65, -0.92]),
        np.array([0.0, 2.08, -0.82]),
        np.array([0.0, 2.26, -0.58]),
        steps=16,
    )
    parts.append(make_swept_tube(tail_pts, np.linspace(0.13, 0.08, 16), radial_segs=10, ridge_amp=0.12))

    return trimesh.util.concatenate(parts)


def sculpt_gnarled_pine() -> trimesh.Trimesh:
    """Twisted, gnarled Huangshan Chinese mountain pine trunk + sweeping boughs + root buttresses."""
    parts = []

    # Main twisted gnarled trunk
    trunk_pts = bezier_curve(
        np.array([0.0, -0.4, 0.0]),
        np.array([0.45, 2.2, 0.25]),
        np.array([-0.55, 5.2, -0.35]),
        np.array([0.15, 8.2, 0.15]),
        steps=26,
    )
    trunk_r = np.linspace(0.56, 0.14, 26)
    trunk_r[0] = 0.78
    trunk_r[1] = 0.66
    parts.append(make_swept_tube(trunk_pts, trunk_r, radial_segs=14, ridge_amp=0.10, ridge_freq=6.0, twist=1.8))

    # 4 Flaring gnarled root buttresses gripping the earth
    for k in range(4):
        ang = (k / 4.0) * 2.0 * math.pi + 0.35
        ca, sa = math.cos(ang), math.sin(ang)
        rpts = bezier_curve(
            np.array([ca * 0.25, 1.0, sa * 0.25]),
            np.array([ca * 0.75, 0.45, sa * 0.75]),
            np.array([ca * 1.25, 0.12, sa * 1.25]),
            np.array([ca * 1.75, -0.35, sa * 1.75]),
            steps=12,
        )
        parts.append(make_swept_tube(rpts, np.linspace(0.24, 0.06, 12), radial_segs=10, ridge_amp=0.08))

    # 5 Sweeping horizontal Huangshan cliff-pine boughs
    boughs = [
        (np.array([-0.15, 4.2, -0.10]), np.array([1.4, 4.6, 0.8]), np.array([2.8, 4.3, 1.4]), np.array([4.1, 4.6, 1.8]), 0.22),
        (np.array([-0.35, 5.1, -0.25]), np.array([-1.6, 5.6, 0.6]), np.array([-3.0, 5.3, 1.2]), np.array([-4.2, 5.7, 1.5]), 0.20),
        (np.array([-0.20, 6.0, -0.15]), np.array([0.8, 6.5, -1.5]), np.array([1.8, 6.2, -2.9]), np.array([2.8, 6.6, -3.8]), 0.18),
        (np.array([0.05, 6.9, 0.05]), np.array([-1.2, 7.4, -1.2]), np.array([-2.3, 7.3, -2.2]), np.array([-3.4, 7.7, -2.6]), 0.15),
        (np.array([0.12, 7.8, 0.12]), np.array([0.9, 8.3, 0.9]), np.array([1.9, 8.5, 1.5]), np.array([2.7, 8.8, 1.9]), 0.13),
    ]
    for p0, p1, p2, p3, r0 in boughs:
        bpts = bezier_curve(p0, p1, p2, p3, steps=16)
        parts.append(make_swept_tube(bpts, np.linspace(r0, 0.04, 16), radial_segs=10, ridge_amp=0.08, twist=1.2))

    return trimesh.util.concatenate(parts)


def export_glb(mesh: trimesh.Trimesh, name: str):
    mesh.fix_normals()
    path = os.path.join(OUT_DIR, f"{name}.glb")
    mesh.export(path)
    print(f"EXPORTED {path}: {len(mesh.vertices)} verts, {len(mesh.faces)} tris ({os.path.getsize(path)//1024} KB)")


if __name__ == "__main__":
    export_glb(sculpt_hero_head(), "hero_head_sculpt")
    export_glb(sculpt_hero_torso_cuirass(), "hero_torso_cuirass")
    export_glb(sculpt_hero_skirt(), "hero_skirt_pleated")
    export_glb(sculpt_boss_demon_helm(), "boss_demon_helm")
    export_glb(sculpt_guardian_lion(), "shishi_guardian")
    export_glb(sculpt_gnarled_pine(), "gnarled_pine_trunk")
    print("ALL_SCULPTED_GLBS_DONE")
