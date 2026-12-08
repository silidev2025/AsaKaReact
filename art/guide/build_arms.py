"""The guide's arms and hands (skin) and the wristwatch on the left wrist.

Each arm is one signed distance field laid out along the arm (A-pose, 15
degrees out; see guidekit.arm_frame), in local coordinates:
  a = distance down the arm from the shoulder joint,
  w = forward (the thumb side: the palms face the thighs),
  t = outward (the back of the hand).
The left arm is meshed and the right one is its mirror image.
Run in Blender: build_arms.build(step).
"""

import math

import numpy as np

import build_head as head
import guidekit as gk
from guidekit import sd_chain, sd_ellipsoid, sd_round_box, sd_round_cone, sd_sphere, smin

ELBOW = 0.295   # down the arm from the shoulder joint, in meters
WRIST = 0.549
ARM_TOP = 0.06  # the mesh starts here, inside the sleeve (which ends at 0.18)

# Fingers: knuckle (distance past the wrist, w), spread (radians, + toward
# the thumb), the three bone lengths and a thickness scale.
FINGERS = [
    ((0.094, 0.027), 0.07, (0.041, 0.024, 0.021), 0.98),
    ((0.097, 0.009), 0.00, (0.046, 0.028, 0.022), 1.00),
    ((0.094, -0.009), -0.07, (0.043, 0.027, 0.021), 0.94),
    ((0.087, -0.026), -0.16, (0.033, 0.020, 0.019), 0.84),
]
CURL = (math.radians(18), math.radians(30), math.radians(18))  # a relaxed hand
FINGER_RADII = (0.0098, 0.0088, 0.0078, 0.0068)  # knuckle, two joints, tip

BOX_LO = (-0.04, -0.058, -0.066)
BOX_HI = (0.765, 0.080, 0.060)


def finger_chain(knuckle, spread, lengths, scale):
    p = np.array([WRIST + knuckle[0], knuckle[1], 0.002])
    pts = [tuple(p)]
    phi = 0.0
    for length, bend in zip(lengths, CURL):
        phi += bend
        p = p + length * np.array([math.cos(spread) * math.cos(phi), math.sin(spread) * math.cos(phi), -math.sin(phi)])
        pts.append(tuple(p))
    return pts, [r * scale for r in FINGER_RADII]


def thumb_chain():
    p = np.array([WRIST + 0.018, 0.024, -0.006])
    pts = [tuple(p)]
    for length, direction in ((0.045, (0.78, 0.50, -0.30)), (0.033, (0.90, 0.15, -0.35)), (0.028, (0.93, -0.05, -0.30))):
        d = np.array(direction)
        p = p + length * d / np.linalg.norm(d)
        pts.append(tuple(p))
    return pts, [0.0125, 0.0105, 0.0094, 0.0079]


FINGER_CHAINS = [finger_chain(*f) for f in FINGERS]
THUMB = thumb_chain()


def arm_sdf_local(a, w, t):
    """The arm in its own coordinates. Only the parts near this slab of the grid are evaluated."""
    lo, hi = float(a.min()), float(a.max())

    def near(start, end):
        return hi >= start and lo <= end

    d = np.full(a.shape, 0.05, dtype=np.float32)
    if near(-0.08, 0.36):
        # Upper arm: the bone's line, shoulder cap, biceps in front, triceps behind.
        d = np.minimum(d, sd_round_cone(a, w, t, (0.01, 0.0, 0.004), (ELBOW - 0.02, -0.003, 0.0), 0.046, 0.033))
        d = smin(d, sd_ellipsoid(a, w, t, (0.05, 0.0, 0.008), (0.075, 0.047, 0.045)), 0.02)
        d = smin(d, sd_ellipsoid(a, w, t, (0.165, 0.010, -0.002), (0.085, 0.034, 0.035)), 0.02)
        d = smin(d, sd_ellipsoid(a, w, t, (0.140, -0.012, 0.000), (0.095, 0.034, 0.037)), 0.02)
    if near(0.24, 0.36):
        d = smin(d, sd_sphere(a, w, t, (ELBOW, -0.004, 0.0), 0.031), 0.02)
        d = smin(d, sd_ellipsoid(a, w, t, (ELBOW + 0.006, -0.024, 0.0), (0.016, 0.011, 0.014)), 0.01)
    if near(0.26, 0.60):
        # Forearm: the bones' line, the muscles near the elbow, and the lower
        # forearm, wide from the thumb side to the little finger side and flat.
        d = smin(d, sd_round_cone(a, w, t, (ELBOW + 0.01, -0.002, 0.0), (WRIST - 0.04, 0.0, 0.0), 0.032, 0.020), 0.02)
        d = smin(d, sd_ellipsoid(a, w, t, (0.375, 0.004, 0.000), (0.075, 0.037, 0.033)), 0.025)
        d = smin(d, sd_ellipsoid(a, w, t, (0.462, 0.001, 0.000), (0.098, 0.0285, 0.0205)), 0.02)
    if near(0.52, 0.68):
        # Palm, the mounds at the base of the thumb and the little finger, knuckles.
        d = smin(d, sd_round_box(a, w, t, (WRIST + 0.054, 0.001, -0.001), (0.042, 0.037, 0.0115), 0.009), 0.016)
        d = smin(d, sd_ellipsoid(a, w, t, (WRIST + 0.032, 0.025, -0.010), (0.030, 0.016, 0.013)), 0.010)
        d = smin(d, sd_ellipsoid(a, w, t, (WRIST + 0.047, -0.029, -0.008), (0.038, 0.011, 0.010)), 0.010)
        for (ka, kw), _, _, scale in FINGERS:
            d = smin(d, sd_sphere(a, w, t, (WRIST + ka - 0.002, kw, 0.006), 0.0085 * scale), 0.006)
    if near(0.55, 0.70):
        d = smin(d, sd_chain(a, w, t, *THUMB), 0.010)
    if near(0.62, 0.77):
        for pts, radii in FINGER_CHAINS:
            d = smin(d, sd_chain(a, w, t, pts, radii), 0.005)
    # The top of the arm is always inside the sleeve: leave it out, so it can't
    # show through where the sleeve meets the body.
    return np.maximum(d, ARM_TOP - a)


def arm_frame(side):
    origin, along, forward, outward = gk.arm_frame(side)
    return origin, along, forward, outward


def to_world(side, a, w, t):
    origin, along, forward, outward = arm_frame(side)
    return origin + a * along + w * forward + t * outward


def build_watch(mats, col):
    """A black watch on the left wrist, its face on the back of the wrist (outward)."""
    side = 1
    at = WRIST - 0.024
    parts = []
    # The strap: a flat ring around the wrist.
    n = 56
    half_w, half_t, thick, width = 0.0300, 0.0212, 0.0030, 0.019
    verts, faces = [], []
    for k in range(n):
        ang = 2 * math.pi * k / n
        sw, st = gk.superellipse(ang, 2.4)
        for da, grow in ((-width / 2, 0.0), (-width / 2, thick), (width / 2, thick), (width / 2, 0.0)):
            verts.append(to_world(side, at + da, (half_w + grow) * sw, 0.001 + (half_t + grow) * st))
    for k in range(n):
        a0, b0 = 4 * k, 4 * ((k + 1) % n)
        for s in range(4):
            faces.append((a0 + s, a0 + (s + 1) % 4, b0 + (s + 1) % 4, b0 + s))
    parts.append(gk.mesh_object("WatchStrap", gk.to_blender(np.array(verts)), faces, col, mats["watch"]))
    # The case and the glass: a short round body standing out from the strap.
    base_t = 0.001 + half_t + thick - 0.0015
    profile = [(0.0, 0.0), (0.0170, 0.0), (0.0185, 0.0025), (0.0188, 0.0060), (0.0178, 0.0092), (0.0160, 0.0102), (0.0150, 0.0102)]
    n = 48
    verts, faces = [], []
    for radius, height in profile:
        for k in range(n):
            ang = 2 * math.pi * k / n
            verts.append(to_world(side, at + radius * math.cos(ang), radius * math.sin(ang), base_t + height))
    for r in range(len(profile) - 1):
        for k in range(n):
            j = (k + 1) % n
            faces.append((r * n + k, r * n + j, (r + 1) * n + j, (r + 1) * n + k))
    parts.append(gk.mesh_object("WatchCase", gk.to_blender(np.array(verts)), faces, col, mats["watch"]))
    verts = [to_world(side, at, 0.0, base_t + 0.0104)]
    for k in range(n):
        ang = 2 * math.pi * k / n
        verts.append(to_world(side, at + 0.0152 * math.cos(ang), 0.0152 * math.sin(ang), base_t + 0.0101))
    faces = [(0, 1 + k, 1 + (k + 1) % n) for k in range(n)]
    glass = gk.mesh_object("WatchGlass", gk.to_blender(np.array(verts)), faces, col, mats["glass"])
    watch = gk.join("Watch", parts, col, mats["watch"])
    return watch, glass


def build(step=0.0009):
    col = gk.collection("Guide")
    mats = head.materials()
    mats["watch"] = gk.material("Watch", 0x1B1C1F, 0.35, 0.2)
    mats["glass"] = gk.material("WatchGlass", 0x101418, 0.06, 0.0, **{"Coat Weight": 1.0})
    origin, along, forward, outward = arm_frame(1)

    def sdf(X, U, F):
        a, w, t = gk.local(X, U, F, origin, (along, forward, outward))
        return arm_sdf_local(a, w, t)

    verts, faces = gk.surface_nets(sdf, BOX_LO, BOX_HI, step, frame=(origin, along, forward, outward))
    verts, faces = gk.components(verts, faces)
    verts = gk.taubin(verts, faces, 5)
    left = gk.nets_object("ArmL", verts, faces, col, mats["skin"])
    mirrored = verts * np.array([-1.0, 1.0, 1.0])
    right = gk.nets_object("ArmR", mirrored, faces[:, ::-1], col, mats["skin"])
    build_watch(mats, col)
    return left, right
