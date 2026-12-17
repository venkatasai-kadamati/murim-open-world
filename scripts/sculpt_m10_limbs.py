#!/usr/bin/env python3
"""
Milestone 10: Sculpt organic draped upper-arm hanfu sleeves (hero_sleeve_upper.glb)
and anatomical gripping martial hands with sculpted palm, thumb, and curled fingers (hero_hand_sculpt.glb)
to replace cylindrical upper arms and spherical fists.
"""
import math
import os
import numpy as np
import trimesh

os.makedirs("public/assets/models", exist_ok=True)


def build_upper_sleeve():
    """Organic folded hanfu upper-arm sleeve tapering cleanly from shoulder into elbow gauntlet."""
    rings = 20
    segs = 28
    verts = []
    faces = []
    for i in range(rings):
        v = i / (rings - 1)  # 0 = shoulder top, 1 = elbow cuff
        y = -v * 0.34
        # Slightly fuller mid-bicep silk drape, cinched cleanly at elbow cuff
        base_r = 0.088 + 0.022 * math.sin(v * math.pi) - 0.014 * (v ** 1.6)
        for j in range(segs):
            u = j / segs
            th = u * 2.0 * math.pi
            # Cloth fold pleats running down the sleeve
            fold = 0.008 * math.sin(th * 6.0 + v * 4.5) + 0.005 * math.cos(th * 11.0 - v * 6.0)
            r = base_r + fold * math.sin(v * math.pi)
            verts.append([math.sin(th) * r * 1.04, y, math.cos(th) * r * 0.96])

    for i in range(rings - 1):
        for j in range(segs):
            jn = (j + 1) % segs
            a = i * segs + j
            b = i * segs + jn
            c = (i + 1) * segs + jn
            d = (i + 1) * segs + j
            faces.append([a, d, b])
            faces.append([b, d, c])

    mesh = trimesh.Trimesh(vertices=np.array(verts), faces=np.array(faces), process=False)
    mesh.fix_normals()
    out = "public/assets/models/hero_sleeve_upper.glb"
    mesh.export(out)
    print(f"EXPORTED {out}: {len(mesh.vertices)} verts, {len(mesh.faces)} tris")


def build_martial_hand():
    """Anatomical sculpted gripping martial hand (wrist + palm + thumb + 4 curled fingers)."""
    parts = []

    # Sculpted wrist-to-palm trapezoid
    palm = trimesh.creation.box(extents=[0.072, 0.088, 0.044])
    palm.apply_translation([0.0, -0.02, 0.005])
    # Slightly bevel/subdivide palm
    palm = palm.subdivide()
    verts = palm.vertices.copy()
    for k in range(len(verts)):
        # Round corners smoothly
        nrm = np.linalg.norm(verts[k] / np.array([0.046, 0.056, 0.032]))
        if nrm > 1.0:
            verts[k] /= (0.82 + 0.18 * nrm)
    palm.vertices = verts
    parts.append(palm)

    # 4 curled gripping fingers (index, middle, ring, pinky)
    finger_specs = [
        (-0.026, 0.010, 0.042),
        (-0.009, 0.011, 0.048),
        (0.009, 0.0105, 0.045),
        (0.025, 0.009, 0.037),
    ]
    for fx, fr, flen in finger_specs:
        # Proximal phalanx angled forward
        p1 = trimesh.creation.capsule(height=flen * 0.55, radius=fr, count=[6, 8])
        rot1 = trimesh.transformations.rotation_matrix(0.55, [1, 0, 0])
        p1.apply_transform(rot1)
        p1.apply_translation([fx, -0.068, 0.018])
        parts.append(p1)
        # Distal phalanx curled inward to grip weapon hilt
        p2 = trimesh.creation.capsule(height=flen * 0.48, radius=fr * 0.88, count=[6, 8])
        rot2 = trimesh.transformations.rotation_matrix(1.65, [1, 0, 0])
        p2.apply_transform(rot2)
        p2.apply_translation([fx, -0.088, 0.036])
        parts.append(p2)

    # Opposed curled thumb wrapping across grip
    thumb = trimesh.creation.capsule(height=0.046, radius=0.013, count=[6, 8])
    trot = trimesh.transformations.euler_matrix(0.75, 0.45, -0.55)
    thumb.apply_transform(trot)
    thumb.apply_translation([-0.038, -0.036, 0.030])
    parts.append(thumb)

    mesh = trimesh.util.concatenate(parts)
    mesh.fix_normals()
    out = "public/assets/models/hero_hand_sculpt.glb"
    mesh.export(out)
    print(f"EXPORTED {out}: {len(mesh.vertices)} verts, {len(mesh.faces)} tris")


if __name__ == "__main__":
    build_upper_sleeve()
    build_martial_hand()
    print("M10_LIMBS_SCULPT_DONE")
