"""The guide's uniform shirt: a light blue short-sleeved shirt worn untucked,
with a collar band and fold-down collar, a front placket with buttons, and the
maroon-over-gold stripe on the left chest.

Run in Blender: build_shirt.build(). Other parts (tie, lanyard) are laid on
the surface this makes, so build it first.
"""

import math

import bmesh
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

import guidekit as gk
from guidekit import V

COLORS = {
    "shirt": 0xC3CFE4,
    "stripe_top": 0x7D1F24,
    "stripe_bottom": 0xE2B23A,
    "button": 0xEAE9E4,
}

# Horizontal cross-sections from the hem to the neck: height, half width,
# half depth, forward offset of the center.
TORSO = [
    (0.830, 0.172, 0.122, 0.000), (0.880, 0.171, 0.121, 0.000), (0.950, 0.166, 0.118, 0.003),
    (1.020, 0.160, 0.115, 0.006), (1.080, 0.157, 0.113, 0.008), (1.150, 0.158, 0.115, 0.010),
    (1.220, 0.162, 0.120, 0.012), (1.280, 0.166, 0.124, 0.012), (1.330, 0.169, 0.124, 0.009),
    (1.370, 0.172, 0.121, 0.004), (1.405, 0.178, 0.114, -0.002), (1.425, 0.176, 0.104, -0.006),
    (1.440, 0.165, 0.094, -0.010), (1.452, 0.140, 0.083, -0.012), (1.462, 0.108, 0.074, -0.014),
    (1.472, 0.084, 0.069, -0.015), (1.484, 0.073, 0.067, -0.015), (1.497, 0.070, 0.066, -0.015),
    (1.510, 0.069, 0.066, -0.015),
]
HEM = 0.835
SLEEVE_END = 0.180      # how far below the shoulder joint the sleeves end
NECKLINE = (1.470, 0.25)  # the neckline is the plane up = 1.470 - 0.25 * fwd (lower in front)
NECK_AXIS_FWD = -0.016  # the neck's center line, forward offset
BAND_HEIGHT = 0.035
BAND_TOP = (0.064, 0.063)  # the band's top: half width, half depth around the neck axis
CLOTH = 0.0022          # fabric thickness
BUTTONS = [1.365, 1.275, 1.185, 1.095, 1.005, 0.915]
STRIPES = [("stripe_top", 1.3245, 1.3415), ("stripe_bottom", 1.3075, 1.3245)]  # left chest, maroon over gold
STRIPE_X = (0.045, 0.140)


def materials():
    return {
        "shirt": gk.material("Shirt", COLORS["shirt"], 0.78, **{"Sheen Weight": 0.25, "Sheen Roughness": 0.5}),
        "stripe_top": gk.material("StripeMaroon", COLORS["stripe_top"], 0.7),
        "stripe_bottom": gk.material("StripeGold", COLORS["stripe_bottom"], 0.5, 0.1),
        "button": gk.material("Button", COLORS["button"], 0.3),
    }


def neckline_up(fwd):
    return NECKLINE[0] - NECKLINE[1] * fwd


def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def solidify(ob, thickness):
    m = ob.modifiers.new("Solidify", "SOLIDIFY")
    m.thickness = thickness
    m.offset = -1.0
    m.use_even_offset = True
    m.use_rim = True
    gk.apply_all(ob)


def vertex_normals(ob):
    me = ob.data
    n = np.empty(len(me.vertices) * 3)
    me.vertices.foreach_get("normal", n)
    return gk.to_character(n.reshape(-1, 3))


def add_folds(ob):
    """Soft folds hanging from the chest to the hem, mostly at the sides and back,
    with the front middle (placket, tie) left smooth."""
    p = gk.object_points(ob)
    n = vertex_normals(ob)
    x, up, fwd = p[:, 0], p[:, 1], p[:, 2]
    angle = np.arctan2(x, fwd)
    torso = np.abs(x) < 0.20
    wave = 0.5 * np.sin(9 * angle + 0.7) + 0.3 * np.sin(14 * angle + 2.1) + 0.2 * np.sin(5 * angle + 0.3)
    amount = 0.0030 * smoothstep(1.16, 0.86, up) * torso
    amount = amount * (1.0 - np.exp(-((x / 0.035) ** 2)) * (fwd > 0))
    p = p + n * (amount * wave)[:, None]
    # A few creases where the sleeves meet the body.
    for side in (1, -1):
        a = np.array([side * 0.150, 1.300, 0.000])
        d = np.linalg.norm(p - a, axis=1)
        sleeve = (side * x > 0.13) & (up > 1.18)
        p = p + n * (0.0018 * np.exp(-((d / 0.05) ** 2)) * np.sin(up / 0.012) * sleeve)[:, None]
    gk.set_object_points(ob, p)


def build_body(mats, col):
    torso = gk.loft("ShirtTorso", [gk.hring(h, a, b, c, n=48, e=2.3) for (h, a, b, c) in TORSO], col, mats["shirt"])
    sleeves = []
    for side in (1, -1):
        # The sleeve starts inside the body, a little below the shoulder line, so
        # the shoulder slopes down into it instead of the sleeve standing up.
        pts = [V(side * 0.145, 1.372, -0.005), gk.arm_point(side, 0.024, -0.006), gk.arm_point(side, 0.09, -0.008, 0.003),
               gk.arm_point(side, SLEEVE_END + 0.012, -0.010, 0.003)]
        rad = [(0.056, 0.060), (0.059, 0.063), (0.058, 0.063), (0.056, 0.060)]
        p, r = gk.resample(pts, rad, 0.02)
        sleeves.append(gk.loft(f"ShirtSleeve{side}", gk.tube_rings(p, r, n=32), col, mats["shirt"]))
    shirt = gk.join("Shirt", [torso] + sleeves, col, mats["shirt"])
    gk.remesh(shirt, 0.005, smooth_iter=8, smooth_factor=0.5)
    gk.cut(shirt, V(0, HEM, 0), Vector((0, 0, -1)))
    gk.cut(shirt, V(0, NECKLINE[0], 0), V(0, 1, NECKLINE[1]).normalized())
    for side in (1, -1):
        a = gk.arm_point(side, 0.0)
        b = gk.arm_point(side, SLEEVE_END)
        gk.cut_where(shirt, b + V(side * 0.003, 0, -0.010), (b - a).normalized(),
                     lambda x, up, fwd, s=side: s * x > 0.167 and 1.17 < up < 1.30)
    add_folds(shirt)
    return shirt


def neckline_points(ob, count=96):
    """The neck opening's edge, resampled at even angles around the neck axis (character coords)."""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    pts = []
    for e in bm.edges:
        if e.is_boundary:
            for v in e.verts:
                c = gk.to_character(np.array([v.co]))[0]
                if c[1] > 1.40:
                    pts.append(c)
    bm.free()
    pts = np.unique(np.round(np.array(pts), 6), axis=0)
    ang = np.arctan2(pts[:, 0], pts[:, 2] - NECK_AXIS_FWD)
    order = np.argsort(ang)
    ang, pts = ang[order], pts[order]
    radius = np.hypot(pts[:, 0], pts[:, 2] - NECK_AXIS_FWD)
    target = np.linspace(-math.pi, math.pi, count, endpoint=False)
    ang_w = np.concatenate([ang - 2 * math.pi, ang, ang + 2 * math.pi])
    r = np.interp(target, ang_w, np.tile(radius, 3))
    u = np.interp(target, ang_w, np.tile(pts[:, 1], 3))
    return target, r, u


def ring_point(theta, radius_x, radius_f, up):
    return np.array([radius_x * math.sin(theta), up, NECK_AXIS_FWD + radius_f * math.cos(theta)])


def build_band(shirt, mats, col):
    """The collar band: from the neckline up around the neck, tapering in."""
    angles, radius, ups = neckline_points(shirt)
    rings = []
    for k, (grow, lift) in enumerate(((-0.004, -0.006), (-0.002, 0.0), (0.0, 0.5), (0.0, 1.0))):
        ring = []
        for th, r, u in zip(angles, radius, ups):
            if k < 2:
                p = np.array([(r + grow) * math.sin(th), u + lift, NECK_AXIS_FWD + (r + grow) * math.cos(th)])
            else:
                rx = (r + BAND_TOP[0]) / 2 if k == 2 else BAND_TOP[0]
                rf = (r + BAND_TOP[1]) / 2 if k == 2 else BAND_TOP[1]
                p = ring_point(th, rx, rf, u + BAND_HEIGHT * lift)
            ring.append(gk.V(*p))
        rings.append(ring)
    band = gk.loft("CollarBand", rings, col, mats["shirt"], cap_start=False, cap_end=False)
    solidify(band, CLOTH)
    return band


def surface_hit(tree, origin, direction):
    hit = tree.ray_cast(gk.V(*origin), gk.V(*direction).normalized())
    if hit[0] is None:
        return None, None
    return gk.to_character(np.array([hit[0]]))[0], gk.to_character(np.array([hit[1]]))[0]


def from_front(tree, x, up, lift):
    """The point on the surface seen from the front at (x, up), lifted along the surface normal."""
    p, n = surface_hit(tree, (x, up, 0.5), (0, 0, -1))
    if p is None:
        return None
    if n[2] < 0:
        n = -n
    return p + n * lift


def from_outside(tree, theta, up, lift, reach=0.25):
    """The surface around the neck, seen from outside at angle theta (0 = front), lifted."""
    direction = np.array([math.sin(theta), 0.0, math.cos(theta)])
    origin = np.array([0.0, up, NECK_AXIS_FWD]) + direction * reach
    p, n = surface_hit(tree, origin, -direction)
    if p is None:
        return None
    if n @ direction < 0:
        n = -n
    return p + n * lift


def build_collar_leaf(shirt, band, mats, col):
    """The fold-down collar: from the top of the band, rolled over and down onto
    the shirt, ending in two points in front."""
    tree = gk.bvh_many([shirt, band])
    angles, radius, ups = neckline_points(shirt, 360)
    rows, cols = 14, 46
    grid = []
    # v runs from the right collar point (-1) around the back (0) to the left one (+1).
    for v in np.linspace(-1.0, 1.0, 2 * cols - 1):
        side = 1.0 if v >= 0 else -1.0
        t = 1.0 - abs(v)  # 0 at the collar points, 1 at the back
        # The fold along the top of the band, and the outer edge lying on the shirt.
        th_fold = side * (0.16 + (math.pi - 0.16) * t)
        up_fold = np.interp(th_fold, angles, ups) + BAND_HEIGHT + 0.001
        fold = ring_point(th_fold, BAND_TOP[0] + 0.0025, BAND_TOP[1] + 0.0025, up_fold)
        th_edge = side * (0.46 + (math.pi - 0.46) * t ** 0.85)
        up_edge = float(np.interp(t, [0.0, 0.12, 0.30, 0.50, 0.75, 1.0], [1.418, 1.432, 1.452, 1.468, 1.480, 1.486]))
        if t < 0.02:
            edge = from_front(tree, side * 0.046, 1.418, 0.0025)  # the collar point, on the chest
        else:
            edge = from_outside(tree, th_edge, up_edge, 0.0025)
        # A curve from the fold out and down to the edge, so the collar rolls over.
        outward = np.array([math.sin(th_fold), 0.0, math.cos(th_fold)])
        control = fold + outward * 0.013 + np.array([0.0, 0.003, 0.0])
        column = []
        for u in np.linspace(0.0, 1.0, rows):
            q = (1 - u) ** 2 * fold + 2 * u * (1 - u) * control + u * u * edge
            column.append(gk.V(*q))
        grid.append(column)
    verts = [p for column in grid for p in column]
    faces = []
    for c in range(len(grid) - 1):
        for r in range(rows - 1):
            a = c * rows + r
            b = (c + 1) * rows + r
            faces.append((a, b, b + 1, a + 1))
    leaf = gk.mesh_object("CollarLeaf", verts, faces, col, mats["shirt"])
    m = leaf.modifiers.new("Subdivision", "SUBSURF")
    m.levels = 1
    gk.apply_all(leaf)
    solidify(leaf, CLOTH)
    return leaf


def strip(name, tree, xs, ups, lifts, col, mat):
    """A thin piece lying on the surface: a grid seen from the front, lifted by lifts[i] per column."""
    verts = []
    for up in ups:
        for x, lift in zip(xs, lifts):
            p = from_front(tree, x, up, lift)
            verts.append(gk.V(*p))
    faces = []
    w = len(xs)
    for r in range(len(ups) - 1):
        for c in range(w - 1):
            a = r * w + c
            faces.append((a, a + 1, a + w + 1, a + w))
    return gk.mesh_object(name, verts, faces, col, mat)


def build_placket(shirt, mats, col):
    tree = gk.bvh(shirt)
    ups = list(np.arange(HEM + 0.004, neckline_up(0.062) - 0.002, 0.008))
    xs = [-0.0180, -0.0172, -0.0160, 0.0, 0.0160, 0.0172, 0.0180]
    lifts = [0.0000, 0.0009, 0.0012, 0.0012, 0.0012, 0.0009, 0.0000]
    return strip("Placket", tree, xs, ups, lifts, col, mats["shirt"])


def build_buttons(placket, mats, col):
    tree = gk.bvh(placket)
    profile = [(0.0, 0.0), (0.0054, 0.0), (0.0056, 0.0010), (0.0050, 0.0018), (0.0030, 0.0015), (0.0, 0.0016)]
    n = 20
    objs = []
    for i, up in enumerate(BUTTONS):
        p, nrm = surface_hit(tree, (0.0, up, 0.5), (0, 0, -1))
        if nrm[2] < 0:
            nrm = -nrm
        side = np.cross(nrm, np.array([0.0, 1.0, 0.0]))
        side /= np.linalg.norm(side)
        upv = np.cross(side, nrm)
        verts, faces = [], []
        for radius, height in profile:
            for k in range(n):
                ang = 2 * math.pi * k / n
                q = p + nrm * height + (side * math.cos(ang) + upv * math.sin(ang)) * radius
                verts.append(gk.V(*q))
        for r in range(len(profile) - 1):
            for k in range(n):
                j = (k + 1) % n
                faces.append((r * n + k, r * n + j, (r + 1) * n + j, (r + 1) * n + k))
        objs.append(gk.mesh_object(f"Button{i}", verts, faces, col, mats["button"]))
    return gk.join("Buttons", objs, col, mats["button"])


def build_stripe(shirt, mats, col):
    tree = gk.bvh(shirt)
    objs = []
    xs = list(np.linspace(STRIPE_X[0], STRIPE_X[1], 24))
    for key, lo, hi in STRIPES:
        ups = [lo - 0.0004, lo, (lo + hi) / 2, hi, hi + 0.0004]
        verts, faces = [], []
        for r, up in enumerate(ups):
            edge_row = r in (0, len(ups) - 1)
            for c, x in enumerate(xs):
                edge = edge_row or c in (0, len(xs) - 1)
                verts.append(gk.V(*from_front(tree, x, up, 0.0001 if edge else 0.0008)))
        w = len(xs)
        for r in range(len(ups) - 1):
            for c in range(w - 1):
                a = r * w + c
                faces.append((a, a + 1, a + w + 1, a + w))
        objs.append(gk.mesh_object(f"Stripe_{key}", verts, faces, col, mats[key]))
    return gk.join("ChestStripe", objs, col, None)


def build():
    col = gk.collection("Guide")
    mats = materials()
    shirt = build_body(mats, col)
    band = build_band(shirt, mats, col)
    leaf = build_collar_leaf(shirt, band, mats, col)
    placket = build_placket(shirt, mats, col)
    build_buttons(placket, mats, col)
    stripe = build_stripe(shirt, mats, col)
    # join() keeps only the first object's material list; give the stripe both colors.
    stripe.data.materials.clear()
    stripe.data.materials.append(mats["stripe_top"])
    stripe.data.materials.append(mats["stripe_bottom"])
    centers = gk.face_centers(stripe)
    idx = (centers[:, 1] < STRIPES[0][1]).astype(np.int32)
    stripe.data.polygons.foreach_set("material_index", idx)
    solidify(shirt, CLOTH)
    return shirt
