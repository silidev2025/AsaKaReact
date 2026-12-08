"""The guide's dark grey trousers and black leather shoes.

Trousers: the seat and two legs as lofts, fused by a voxel remesh, with
pressed creases down the front of each leg and a small break where the hem
rests on the shoe. Shoes: an upper lofted from heel to toe, a sole with a
heel, and laces. The left shoe is built and mirrored for the right.
Run in Blender: build_legs.build().
"""

import math

import numpy as np
from mathutils import Vector

import build_shirt as shirt_kit
import guidekit as gk
from guidekit import V

COLORS = {"trousers": 0x343A41, "shoes": 0x141517, "sole": 0x0E0E0F, "laces": 0x0C0C0D}

# The seat, kept inside the untucked shirt down to its hem (0.835).
SEAT = [(1.000, 0.148, 0.100, 0.004), (0.950, 0.150, 0.101, 0.001), (0.900, 0.154, 0.103, -0.002),
        (0.850, 0.158, 0.104, -0.005), (0.800, 0.157, 0.106, -0.009), (0.760, 0.146, 0.099, -0.010)]
# One leg, from inside the seat down past the hem: (x, up, fwd), (half width, half depth).
LEG = [((0.083, 0.850, -0.006), (0.078, 0.094)), ((0.086, 0.760, -0.004), (0.078, 0.090)),
       ((0.090, 0.620, -0.001), (0.072, 0.080)), ((0.094, 0.470, 0.000), (0.066, 0.071)),
       ((0.097, 0.320, -0.004), (0.063, 0.067)), ((0.100, 0.170, -0.008), (0.0625, 0.066)),
       ((0.102, 0.020, -0.012), (0.064, 0.069))]
WAIST = 1.0
HEM = (0.045, 0.30)  # the hem is the plane up = 0.045 + 0.30 * fwd: higher in front, over the shoe

# The shoe, heel to toe: forward position, half width, top, bottom of the upper.
SHOE = [(-0.066, 0.024, 0.070, 0.028), (-0.060, 0.032, 0.076, 0.026), (-0.045, 0.038, 0.082, 0.025),
        (-0.020, 0.042, 0.088, 0.024), (0.010, 0.045, 0.091, 0.022), (0.045, 0.047, 0.083, 0.018),
        (0.080, 0.049, 0.068, 0.014), (0.115, 0.050, 0.056, 0.012), (0.145, 0.048, 0.048, 0.012),
        (0.170, 0.044, 0.043, 0.013), (0.188, 0.036, 0.038, 0.015), (0.199, 0.026, 0.034, 0.017),
        (0.205, 0.014, 0.030, 0.019)]
SHOE_ORIGIN = (0.103, 0.012)  # x, fwd of the left shoe's frame
TOE_OUT = math.radians(6)


def materials():
    return {
        "trousers": gk.material("Trousers", COLORS["trousers"], 0.75, **{"Sheen Weight": 0.15}),
        "shoes": gk.material("Shoes", COLORS["shoes"], 0.28, **{"Coat Weight": 0.3, "Coat Roughness": 0.2}),
        "sole": gk.material("Sole", COLORS["sole"], 0.8),
        "laces": gk.material("Laces", COLORS["laces"], 0.7),
    }


def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def leg_axis(side, up):
    """The leg's center (x, fwd) at a height."""
    ups = [p[1] for p, _ in LEG][::-1]
    xs = [p[0] for p, _ in LEG][::-1]
    fs = [p[2] for p, _ in LEG][::-1]
    return side * np.interp(up, ups, xs), np.interp(up, ups, fs)


def add_creases(ob):
    p = gk.object_points(ob)
    n = shirt_kit.vertex_normals(ob)
    x, up, fwd = p[:, 0], p[:, 1], p[:, 2]
    side = np.sign(x)
    cx, cf = leg_axis(side, up)
    angle = np.arctan2(x - cx, fwd - cf) * side  # 0 = front, + = outward
    legs = (up < 0.76).astype(float) * smoothstep(0.76, 0.66, up) + (up < 0.66)
    legs = np.clip(legs, 0, 1)
    front = np.clip(1.0 - np.abs(angle) / 0.10, 0.0, 1.0) ** 1.5
    back = np.clip(1.0 - np.abs(np.abs(angle) - math.pi) / 0.12, 0.0, 1.0) ** 1.5
    amount = 0.0022 * front + 0.0010 * back
    # The break: two soft folds where the hem rests on the shoe, in front.
    near_hem = np.exp(-((up - 0.095) / 0.03) ** 2) * (np.abs(angle) < 1.2)
    amount = amount + 0.0030 * near_hem * np.sin((up - 0.06) / 0.019 * math.pi) * np.cos(angle * 0.9)
    # A few soft wrinkles behind the knees.
    knee = np.exp(-((up - 0.47) / 0.04) ** 2) * np.clip((np.abs(angle) - 2.0) / 0.6, 0, 1)
    amount = amount + 0.0018 * knee * np.sin(up / 0.011)
    p = p + n * (amount * legs)[:, None]
    gk.set_object_points(ob, p)


def build_trousers(mats, col):
    seat = gk.loft("TrouserSeat", [gk.hring(h, a, b, c, n=48, e=2.2) for (h, a, b, c) in SEAT], col, mats["trousers"])
    legs = []
    for side in (1, -1):
        pts = [V(side * p[0], p[1], p[2]) for p, _ in LEG]
        p, r = gk.resample(pts, [r for _, r in LEG], 0.03)
        legs.append(gk.loft(f"TrouserLeg{side}", gk.tube_rings(p, r, n=40), col, mats["trousers"]))
    trousers = gk.join("Trousers", [seat] + legs, col, mats["trousers"])
    gk.remesh(trousers, 0.005, smooth_iter=8, smooth_factor=0.5)
    gk.cut(trousers, V(0, WAIST, 0), Vector((0, 0, 1)))
    gk.cut(trousers, V(0, HEM[0], 0), V(0, -1, HEM[1]).normalized())
    add_creases(trousers)
    shirt_kit.solidify(trousers, 0.003)
    return trousers


def shoe_frame(side):
    origin = np.array([side * SHOE_ORIGIN[0], 0.0, SHOE_ORIGIN[1]])
    forward = np.array([side * math.sin(TOE_OUT), 0.0, math.cos(TOE_OUT)])
    lateral = np.array([side * math.cos(TOE_OUT), 0.0, -math.sin(TOE_OUT)])
    return origin, forward, lateral


def shoe_point(side, s, lat, h):
    origin, forward, lateral = shoe_frame(side)
    return V(*(origin + s * forward + lat * lateral + np.array([0.0, h, 0.0])))


def section(side, s, half, top, bottom, n=28, e_top=2.4, e_bottom=5.0):
    mid, half_h = (top + bottom) / 2, (top - bottom) / 2
    ring = []
    for k in range(n):
        th = 2 * math.pi * k / n
        sx, sh = gk.superellipse(th, e_top if math.sin(th) >= 0 else e_bottom)
        ring.append(shoe_point(side, s, half * sx, mid + half_h * sh))
    return ring


def build_shoe(side, mats, col):
    upper = gk.loft(f"ShoeUpper{side}", [section(side, *row) for row in SHOE], col, mats["shoes"])
    gk.remesh(upper, 0.003, smooth_iter=4, smooth_factor=0.5)
    # The sole: a little wider than the upper; a heel at the back, a gap under the arch.
    rows = []
    for s, half, top, bottom in SHOE:
        if s < -0.006:
            ground = 0.0
        elif s < 0.060:
            ground = 0.008 * smoothstep(-0.006, 0.004, s) * smoothstep(0.060, 0.045, s)
        else:
            ground = 0.004 * smoothstep(0.17, 0.205, s)
        rows.append(section(side, s, half + 0.0032, bottom + 0.0012, ground, n=28, e_top=6.0, e_bottom=6.0))
    sole = gk.loft(f"ShoeSole{side}", rows, col, mats["sole"])
    # Laces across the instep.
    laces = []
    for i, s in enumerate((0.004, 0.020, 0.036, 0.052)):
        h = float(np.interp(s, [r[0] for r in SHOE], [r[2] for r in SHOE])) + 0.0008
        pts = [shoe_point(side, s, -0.013, h - 0.0012), shoe_point(side, s + 0.002, 0.0, h), shoe_point(side, s, 0.013, h - 0.0012)]
        laces.append(gk.loft(f"Lace{side}_{i}", gk.tube_rings(pts, [(0.0016, 0.0016)] * 3, n=8, ref=Vector((0, 0, 1))), col,
                             mats["laces"]))
    lace = gk.join(f"Laces{side}", laces, col, mats["laces"])
    return upper, sole, lace


def build():
    col = gk.collection("Guide")
    mats = materials()
    trousers = build_trousers(mats, col)
    for side, tag in ((1, "L"), (-1, "R")):
        upper, sole, lace = build_shoe(side, mats, col)
        gk.join_parts(f"Shoe{tag}", [(upper, mats["shoes"]), (sole, mats["sole"]), (lace, mats["laces"])], col)
    return trousers
