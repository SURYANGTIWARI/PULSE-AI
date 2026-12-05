import os
import math
import numpy as np
import trimesh

OUTPUT_DIR = "/Users/suryangtiwari/innovation/pulse-ai/public/models"
os.makedirs(OUTPUT_DIR, exist_ok=True)

def create_lofted_tube(cross_sections, segments=12):
    """
    Creates a smooth manifold faceted tube connecting circular/elliptical cross sections.
    Each cross_section is a tuple: (center_x, center_y, center_z, radius_x, radius_y)
    """
    vertices = []
    faces = []
    n_slices = len(cross_sections)

    for cx, cy, cz, rx, ry in cross_sections:
        for i in range(segments):
            angle = (2.0 * math.pi * i) / segments
            vx = cx + rx * math.cos(angle)
            vy = cy + ry * math.sin(angle)
            vz = cz
            vertices.append([vx, vy, vz])

    # Build side quad faces (as 2 triangles)
    for s in range(n_slices - 1):
        for i in range(segments):
            next_i = (i + 1) % segments
            v0 = s * segments + i
            v1 = s * segments + next_i
            v2 = (s + 1) * segments + next_i
            v3 = (s + 1) * segments + i

            faces.append([v0, v1, v2])
            faces.append([v0, v2, v3])

    # End caps
    # Bottom cap
    cap_bot_center = list(cross_sections[0][:3])
    idx_bot_center = len(vertices)
    vertices.append(cap_bot_center)
    for i in range(segments):
        next_i = (i + 1) % segments
        faces.append([idx_bot_center, next_i, i])

    # Top cap
    cap_top_center = list(cross_sections[-1][:3])
    idx_top_center = len(vertices)
    vertices.append(cap_top_center)
    top_offset = (n_slices - 1) * segments
    for i in range(segments):
        next_i = (i + 1) % segments
        faces.append([idx_top_center, top_offset + i, top_offset + next_i])

    return trimesh.Trimesh(vertices=np.array(vertices, dtype=np.float64), faces=np.array(faces, dtype=np.int64))

def create_horn(start_pos, direction_angles, length=1.2, base_rad=0.14, segments=8, steps=8):
    """
    Builds a sweeping curved horn tapering to a sharp tip.
    """
    pts = []
    sx, sy, sz = start_pos
    rad_decay = np.linspace(base_rad, 0.015, steps)
    
    cross_sections = []
    for step in range(steps):
        t = step / float(steps - 1)
        # Sweeping curve forward, outward and upward
        curv_x = sx + math.sin(direction_angles[0]) * (t * length) + (direction_angles[1] * t**2 * 0.45)
        curv_y = sy + math.sin(direction_angles[2]) * (t * length) + (0.35 * t**1.8)
        curv_z = sz + math.cos(direction_angles[0]) * (t * length) + (0.55 * t**1.5)
        r = float(rad_decay[step])
        cross_sections.append((curv_x, curv_y, curv_z, r, r))

    return create_lofted_tube(cross_sections, segments=segments)

def build_bull_mesh():
    parts = []

    # 1. Torso: Powerful barrel chest tapering to waist
    torso_sections = [
        # (cx, cy, cz, rx, ry)
        (0.0, 1.25, -1.15, 0.48, 0.55), # Rump
        (0.0, 1.28, -0.75, 0.56, 0.62), # Pelvis
        (0.0, 1.26, -0.25, 0.52, 0.60), # Waist
        (0.0, 1.30, 0.25, 0.62, 0.72),  # Ribcage
        (0.0, 1.34, 0.75, 0.65, 0.75),  # Chest / Shoulders
    ]
    torso = create_lofted_tube(torso_sections, segments=12)
    parts.append(torso)

    # 2. Muscular Shoulder Hump
    hump_sections = [
        (0.0, 1.55, 0.25, 0.35, 0.25),
        (0.0, 1.72, 0.52, 0.42, 0.32),
        (0.0, 1.62, 0.82, 0.38, 0.28),
    ]
    hump = create_lofted_tube(hump_sections, segments=10)
    parts.append(hump)

    # 3. Muscular Lowered Charging Neck
    neck_sections = [
        (0.0, 1.38, 0.72, 0.52, 0.58),
        (0.0, 1.28, 1.05, 0.45, 0.48),
        (0.0, 1.15, 1.35, 0.38, 0.42),
    ]
    neck = create_lofted_tube(neck_sections, segments=10)
    parts.append(neck)

    # 4. Sculpted Lowered Charging Head
    head_sections = [
        (0.0, 1.14, 1.32, 0.38, 0.40), # Brow / Crown
        (0.0, 1.05, 1.58, 0.32, 0.34), # Mid-face
        (0.0, 0.95, 1.85, 0.24, 0.22), # Muzzle
        (0.0, 0.92, 1.98, 0.18, 0.16), # Nose tip
    ]
    head = create_lofted_tube(head_sections, segments=10)
    parts.append(head)

    # 5. Sweeping Sharp Horns (Left & Right)
    horn_left = create_horn(
        start_pos=(-0.35, 1.22, 1.35),
        direction_angles=(-0.45, -0.65, 0.35),
        length=1.1,
        base_rad=0.12,
        segments=8
    )
    horn_right = create_horn(
        start_pos=(0.35, 1.22, 1.35),
        direction_angles=(0.45, 0.65, 0.35),
        length=1.1,
        base_rad=0.12,
        segments=8
    )
    parts.extend([horn_left, horn_right])

    # 6. Four Articulated Muscular Legs with Hooves
    leg_coords = [
        # (x, z_hip, is_front)
        (-0.48, 0.62, True),   # Front Left
        (0.48, 0.62, True),    # Front Right
        (-0.42, -0.92, False), # Rear Left
        (0.42, -0.92, False),  # Rear Right
    ]

    for lx, lz, is_front in leg_coords:
        if is_front:
            # Forward charging planted stance
            sections = [
                (lx, 1.15, lz, 0.22, 0.26),
                (lx, 0.85, lz + 0.04, 0.18, 0.20),
                (lx, 0.55, lz - 0.02, 0.15, 0.16), # Knee
                (lx, 0.25, lz - 0.04, 0.12, 0.13), # Shank
                (lx, 0.08, lz - 0.02, 0.15, 0.18), # Hoof
            ]
        else:
            # Power planted rear stance
            sections = [
                (lx, 1.20, lz, 0.26, 0.32),        # Muscular thigh
                (lx, 0.88, lz - 0.05, 0.22, 0.25),
                (lx, 0.58, lz + 0.08, 0.16, 0.18), # Hock
                (lx, 0.28, lz + 0.04, 0.13, 0.14), # Shank
                (lx, 0.08, lz + 0.06, 0.15, 0.18), # Hoof
            ]
        leg = create_lofted_tube(sections, segments=8)
        parts.append(leg)

    # 7. Tail
    tail_sections = [
        (0.0, 1.25, -1.18, 0.08, 0.08),
        (0.0, 0.95, -1.35, 0.06, 0.06),
        (0.0, 0.65, -1.45, 0.05, 0.05),
        (0.0, 0.42, -1.48, 0.09, 0.09), # Tuft tip
    ]
    tail = create_lofted_tube(tail_sections, segments=6)
    parts.append(tail)

    # Combine into single manifold mesh
    bull = trimesh.util.concatenate(parts)
    # Subdivide to get high-resolution crystalline facet density (~3,700 faces)
    bull = bull.subdivide()
    return bull

def build_bear_mesh():
    parts = []

    # 1. Torso: Heavy barrel ribcage, arched belly and muscular rump
    torso_sections = [
        # (cx, cy, cz, rx, ry)
        (0.0, 1.15, -1.05, 0.58, 0.64), # Heavy pelvis / rump
        (0.0, 1.25, -0.65, 0.66, 0.72), # Abdomen
        (0.0, 1.35, -0.15, 0.72, 0.78), # Mid-barrel
        (0.0, 1.48, 0.42, 0.74, 0.82),  # Broad chest
        (0.0, 1.58, 0.85, 0.68, 0.76),  # Front shoulders
    ]
    torso = create_lofted_tube(torso_sections, segments=12)
    parts.append(torso)

    # 2. Massive Hunched Grizzly Shoulder Hump
    hump_sections = [
        (0.0, 1.72, 0.32, 0.45, 0.34),
        (0.0, 1.94, 0.65, 0.52, 0.42),
        (0.0, 1.82, 0.95, 0.46, 0.35),
    ]
    hump = create_lofted_tube(hump_sections, segments=10)
    parts.append(hump)

    # 3. Thick Forward-Reared Muscular Neck
    neck_sections = [
        (0.0, 1.62, 0.82, 0.56, 0.58),
        (0.0, 1.75, 1.12, 0.48, 0.50),
        (0.0, 1.86, 1.38, 0.40, 0.44),
    ]
    neck = create_lofted_tube(neck_sections, segments=10)
    parts.append(neck)

    # 4. Roaring Skull with Gaping Jaw
    # Upper skull & snout
    skull_sections = [
        (0.0, 1.95, 1.35, 0.38, 0.38), # Crown
        (0.0, 1.92, 1.62, 0.32, 0.30), # Mid snout
        (0.0, 1.85, 1.90, 0.22, 0.18), # Nose bridge
    ]
    skull = create_lofted_tube(skull_sections, segments=10)
    parts.append(skull)

    # Lower Jaw (angled downward for open roaring maw)
    jaw_sections = [
        (0.0, 1.76, 1.48, 0.28, 0.15),
        (0.0, 1.62, 1.72, 0.22, 0.12),
        (0.0, 1.52, 1.95, 0.16, 0.10),
    ]
    lower_jaw = create_lofted_tube(jaw_sections, segments=8)
    parts.append(lower_jaw)

    # 5. Rounded Grizzly Ears (Left & Right)
    for ex in [-0.36, 0.36]:
        ear_sections = [
            (ex, 2.05, 1.38, 0.12, 0.12),
            (ex * 1.15, 2.22, 1.40, 0.14, 0.14),
            (ex * 1.2, 2.30, 1.42, 0.08, 0.08),
        ]
        ear = create_lofted_tube(ear_sections, segments=6)
        parts.append(ear)

    # 6. Powerful Reared Swipe Forelimbs with Sharp Claws
    # Forelimb Left (Aggressive Swipe)
    arm_left_sections = [
        (-0.62, 1.55, 0.72, 0.28, 0.32),
        (-0.78, 1.25, 0.95, 0.24, 0.26),
        (-0.85, 0.88, 1.22, 0.20, 0.22), # Reaching forward paw
        (-0.88, 0.75, 1.40, 0.26, 0.18), # Wide paw pad
    ]
    arm_left = create_lofted_tube(arm_left_sections, segments=8)
    parts.append(arm_left)

    # Claws on Left Paw
    for c_i, cx in enumerate([-0.98, -0.92, -0.86, -0.80, -0.74]):
        claw_sections = [
            (cx, 0.75, 1.42, 0.035, 0.035),
            (cx + 0.01, 0.68, 1.58, 0.01, 0.01),
        ]
        parts.append(create_lofted_tube(claw_sections, segments=4))

    # Forelimb Right (Forward Planted Swipe)
    arm_right_sections = [
        (0.62, 1.55, 0.68, 0.28, 0.32),
        (0.72, 1.22, 0.85, 0.24, 0.26),
        (0.75, 0.82, 1.05, 0.20, 0.22),
        (0.76, 0.55, 1.18, 0.26, 0.18),
    ]
    arm_right = create_lofted_tube(arm_right_sections, segments=8)
    parts.append(arm_right)

    # Claws on Right Paw
    for c_i, cx in enumerate([0.70, 0.75, 0.80, 0.85]):
        claw_sections = [
            (cx, 0.55, 1.20, 0.035, 0.035),
            (cx, 0.46, 1.32, 0.01, 0.01),
        ]
        parts.append(create_lofted_tube(claw_sections, segments=4))

    # 7. Heavy Planted Hind Limbs
    for hx in [-0.55, 0.55]:
        hind_sections = [
            (hx, 1.18, -0.85, 0.36, 0.42), # Massive thigh
            (hx, 0.82, -0.82, 0.28, 0.32),
            (hx, 0.48, -0.78, 0.22, 0.24), # Sturdy calf
            (hx, 0.15, -0.72, 0.26, 0.34), # Wide bear foot
        ]
        parts.append(create_lofted_tube(hind_sections, segments=8))

    # 8. Short Tail
    tail_sections = [
        (0.0, 1.18, -1.08, 0.12, 0.12),
        (0.0, 1.08, -1.22, 0.06, 0.06),
    ]
    parts.append(create_lofted_tube(tail_sections, segments=6))

    bear = trimesh.util.concatenate(parts)
    # Subdivide to get high-resolution crystalline facet density (~3,300 faces)
    bear = bear.subdivide()
    return bear

def main():
    print("Generating sculpted anatomical Charging Bull...")
    bull = build_bull_mesh()
    print(f"Bull generated: {len(bull.vertices)} vertices, {len(bull.faces)} faces")

    # Center and scale to standard height (~2.2 units)
    bull.apply_translation(-bull.centroid)
    scale_bull = 2.4 / (bull.extents[1] if bull.extents[1] > 0 else 1.0)
    bull.apply_scale(scale_bull)
    # Ground at y = 0
    bull.apply_translation([0, -bull.bounds[0][1], 0])

    bull_path = os.path.join(OUTPUT_DIR, "bull.glb")
    with open(bull_path, "wb") as f:
        f.write(bull.export(file_type="glb"))
    print(f"Saved: {bull_path} ({os.path.getsize(bull_path)} bytes)")

    print("Generating sculpted anatomical Roaring Bear...")
    bear = build_bear_mesh()
    print(f"Bear generated: {len(bear.vertices)} vertices, {len(bear.faces)} faces")

    # Center and scale to standard height (~2.6 units)
    bear.apply_translation(-bear.centroid)
    scale_bear = 2.7 / (bear.extents[1] if bear.extents[1] > 0 else 1.0)
    bear.apply_scale(scale_bear)
    # Ground at y = 0
    bear.apply_translation([0, -bear.bounds[0][1], 0])

    bear_path = os.path.join(OUTPUT_DIR, "bear.glb")
    with open(bear_path, "wb") as f:
        f.write(bear.export(file_type="glb"))
    print(f"Saved: {bear_path} ({os.path.getsize(bear_path)} bytes)")

if __name__ == "__main__":
    main()
