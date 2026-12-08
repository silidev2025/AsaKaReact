"""The guide's head and neck, eyes, lash lines and eyebrows.

The head is one signed distance field (see guidekit.py): skull, face, nose,
lips, ears and neck as blended ellipsoids and cones, with the eye openings
carved out. surface_nets() turns it into a mesh. Proportions are for an adult
of about 1.75 m: the eyes are halfway between the top of the skull (1.752)
and the chin (1.522). x > 0 is the person's left; most features are mirrored
by using |x|.

Run in Blender (see build_all.py): build_head.build(step).
"""

import math

import bpy
import numpy as np

import guidekit as gk
from guidekit import sd_chain, sd_ellipsoid, sd_round_cone, sd_sphere, smax, smin

# The left eyeball's center and radius; the right eye mirrors it.
EYE = (0.031, 1.642, 0.058)
EYE_R = 0.0122

# The eye opening, as angles (radians) around the eyeball's center: h is
# sideways (+ toward the ear), v is up.
OPEN_MID = 0.03       # the middle of the opening, sideways
OPEN_HALF = 1.45      # half its width
OPEN_UP = 0.42        # the upper lid's height at the middle
OPEN_DOWN = 0.33      # the lower lid's depth at the middle (a smile lifts it)
CANTHAL_TILT = 0.06   # the outer corner sits higher than the inner one

# The mouth line: a gentle closed smile, the corners a little higher.
MOUTH_Y = 1.5713
MOUTH_CORNER_X = 0.0275
MOUTH_LIFT = 0.0025
# The lips: points from the left corner to the middle (x, up, fwd), and radii.
UPPER_LIP = ([(0.026, 1.5750, 0.0725), (0.012, 1.5766, 0.0850), (0.0, 1.5773, 0.0882)], [0.0024, 0.0038, 0.0042])
LOWER_LIP = ([(0.024, 1.5730, 0.0725), (0.010, 1.5672, 0.0842), (0.0, 1.5665, 0.0855)], [0.0024, 0.0044, 0.0047])

# The left ear's frame: center on the side of the head, outward normal
# turned 20 degrees forward, long axis tilted back 15 degrees.
EAR_CENTER = np.array([0.071, 1.629, -0.012])


def _ear_axes():
    n = np.array([math.cos(math.radians(20)), 0.0, math.sin(math.radians(20))])
    a = np.array([0.0, math.cos(math.radians(15)), -math.sin(math.radians(15))])
    a = a - (a @ n) * n
    a /= np.linalg.norm(a)
    w = np.cross(n, a)
    return w, a, n


EAR_AXES = _ear_axes()  # w (toward the face), a (up the ear), n (out of the ear)
HELIX = ([(0.008, 0.017, 0.0065), (0.001, 0.0275, 0.0075), (-0.009, 0.025, 0.008), (-0.0155, 0.013, 0.008),
          (-0.0165, 0.000, 0.0075), (-0.013, -0.013, 0.007), (-0.006, -0.021, 0.0065)],
         [0.0022, 0.0028, 0.0030, 0.0030, 0.0030, 0.0028, 0.0025])
ANTIHELIX = ([(-0.009, 0.019, 0.0065), (-0.0095, 0.006, 0.0068), (-0.006, -0.009, 0.0062)], [0.0018, 0.0018, 0.0016])

# The grid the head is meshed in (character coords).
BOX_LO = (-0.097, 1.43, -0.127)
BOX_HI = (0.097, 1.768, 0.116)

COLORS = {
    "skin": 0xAD7556,
    "lips": 0x92584A,
    "flush": 0xAC624F,    # warmer skin: cheeks, nose, ears
    "shade": 0x8B5B47,    # the darker skin around the eyes
    "brow": 0x241B17,
    "sclera": 0xE2DAD0,
    "iris": 0x3A2418,
    "pupil": 0x060606,
}

SSS = {"Subsurface Weight": 0.10, "Subsurface Radius": (1.0, 0.4, 0.25), "Subsurface Scale": 0.003,
       "Specular IOR Level": 0.38}


def materials():
    return {
        "skin": gk.material("Skin", COLORS["skin"], 0.55, **SSS),
        # The face's color varies (cheeks, lips, around the eyes): it comes from the "Tone" color attribute.
        "face": gk.attribute_material("Face", "Tone", COLORS["skin"], 0.55, **SSS),
        "hair": gk.material("Brow", COLORS["brow"], 0.72, **{"Specular IOR Level": 0.3}),
        "brows": gk.attribute_material("BrowFade", "Fade", COLORS["brow"], 0.7, **{"Specular IOR Level": 0.3}),
        "sclera": gk.material("EyeWhite", COLORS["sclera"], 0.12),
        "iris": gk.material("Iris", COLORS["iris"], 0.12),
        "pupil": gk.material("Pupil", COLORS["pupil"], 0.08),
    }


def ear_sdf(AX, U, F):
    w, a, n = gk.local(AX, U, F, EAR_CENTER, EAR_AXES)
    d = sd_ellipsoid(w, a, n, (-0.002, 0.002, 0.004), (0.0155, 0.029, 0.0045))
    d = smin(d, sd_chain(w, a, n, *HELIX), 0.003)
    d = smin(d, sd_ellipsoid(w, a, n, (-0.001, -0.0225, 0.0045), (0.0085, 0.0085, 0.0042)), 0.004)
    d = smin(d, sd_chain(w, a, n, *ANTIHELIX), 0.002)
    d = smin(d, sd_ellipsoid(w, a, n, (0.0105, -0.004, 0.0060), (0.004, 0.0052, 0.003)), 0.002)
    # The bowl in the middle of the ear.
    d = smax(d, -sd_ellipsoid(w, a, n, (0.003, -0.001, 0.0092), (0.0090, 0.0120, 0.0055)), 0.003)
    return d


def lid_curves(h):
    """The upper and lower lid edges (angle v) at sideways angle h."""
    s = np.clip((h - OPEN_MID) / OPEN_HALF, -1.0, 1.0)
    base = np.clip(1.0 - s * s, 0.0, None)
    tilt = CANTHAL_TILT * s
    return OPEN_UP * base ** 0.55 + tilt, -OPEN_DOWN * base ** 0.7 + tilt


def eye_opening(AX, U, F):
    """Negative inside the region carved away to show the eyeball: the almond-shaped
    window, only through the skin over the eye."""
    rx, ru, rf = AX - EYE[0], U - EYE[1], F - EYE[2]
    rho = np.sqrt(rx * rx + ru * ru + rf * rf)
    h = np.arctan2(rx, rf)
    v = np.arctan2(ru, np.sqrt(rx * rx + rf * rf))
    v_up, v_lo = lid_curves(h)
    outside = np.maximum(np.maximum(v - v_up, v_lo - v), np.abs(h - OPEN_MID) - OPEN_HALF)
    d = outside * np.maximum(rho, 1e-4)
    d = np.maximum(d, EYE_R * 0.55 - rho)
    return np.maximum(d, rho - (EYE_R + 0.0035))


def mouth_slit(AX, U, F):
    t = np.clip(AX / MOUTH_CORNER_X, 0.0, 1.5)
    line = MOUTH_Y + MOUTH_LIFT * t * t
    back = 0.080 - 0.012 * t * t
    return np.maximum(np.maximum(np.abs(U - line) - 0.0005, back - F), AX - MOUTH_CORNER_X)


def head_sdf(X, U, F):
    AX = np.abs(X)
    # The skull: the main ellipsoid, the forehead, the back of the head and
    # the width above the ears.
    d = sd_ellipsoid(X, U, F, (0, 1.670, -0.012), (0.0745, 0.078, 0.092))
    d = smin(d, sd_ellipsoid(X, U, F, (0, 1.682, 0.024), (0.065, 0.062, 0.063)), 0.02)
    d = smin(d, sd_ellipsoid(X, U, F, (0, 1.655, -0.054), (0.063, 0.062, 0.052)), 0.02)
    d = smin(d, sd_ellipsoid(X, U, F, (0, 1.630, -0.018), (0.069, 0.050, 0.068)), 0.02)
    # The face: the middle of the face, cheekbones, small cheek pads lifted by
    # the smile, a lean jaw with a defined edge, and the chin.
    d = smin(d, sd_ellipsoid(X, U, F, (0, 1.598, 0.030), (0.056, 0.060, 0.052)), 0.022)
    d = smin(d, sd_ellipsoid(X, U, F, (0, 1.570, 0.016), (0.053, 0.044, 0.054)), 0.026)
    d = smin(d, sd_ellipsoid(AX, U, F, (0.046, 1.582, 0.002), (0.010, 0.026, 0.022)), 0.022)
    d = smin(d, sd_ellipsoid(AX, U, F, (0.051, 1.623, 0.038), (0.018, 0.012, 0.024)), 0.018)
    d = smin(d, sd_ellipsoid(AX, U, F, (0.040, 1.604, 0.056), (0.015, 0.014, 0.013)), 0.018)
    # The jaw line runs on through the chin, so the two sides meet in one curve.
    d = smin(d, sd_chain(AX, U, F, [(0.051, 1.568, -0.018), (0.046, 1.547, 0.022), (0.026, 1.531, 0.051),
                                    (0.0, 1.528, 0.061)], [0.0080, 0.0080, 0.0085, 0.0095]), 0.020)
    d = smin(d, sd_ellipsoid(X, U, F, (0, 1.536, 0.066), (0.020, 0.014, 0.014)), 0.014)
    # The neck, the two muscles down its sides, the Adam's apple.
    d = smin(d, sd_round_cone(X, U, F, (0, 1.40, -0.022), (0, 1.590, -0.012), 0.057, 0.051), 0.012)
    d = smin(d, sd_round_cone(AX, U, F, (0.050, 1.600, -0.030), (0.014, 1.450, 0.038), 0.011, 0.009), 0.012)
    d = smin(d, sd_ellipsoid(X, U, F, (0, 1.505, 0.037), (0.007, 0.011, 0.007)), 0.006)
    # The brow ridge.
    d = smin(d, sd_chain(AX, U, F, [(0.010, 1.664, 0.0755), (0.030, 1.666, 0.0705), (0.050, 1.662, 0.057)],
                         [0.0105, 0.010, 0.008]), 0.015)
    # The eye sockets, then the lids: skin over the eyeballs.
    d = smax(d, -sd_ellipsoid(AX, U, F, (0.031, 1.645, 0.077), (0.0195, 0.0145, 0.0135)), 0.010)
    d = smin(d, sd_sphere(AX, U, F, EYE, EYE_R + 0.0013), 0.004)
    # The nose: bridge, body, tip, wings, nostrils, and the folds from the
    # nose to the mouth corners.
    d = smin(d, sd_round_cone(X, U, F, (0, 1.650, 0.0770), (0, 1.607, 0.0960), 0.0058, 0.0082), 0.010)
    d = smin(d, sd_ellipsoid(X, U, F, (0, 1.616, 0.0805), (0.0150, 0.0220, 0.0140)), 0.012)
    d = smin(d, sd_sphere(X, U, F, (0, 1.6025, 0.0965), 0.0100), 0.008)
    d = smin(d, sd_ellipsoid(AX, U, F, (0.0135, 1.5980, 0.0850), (0.0075, 0.0075, 0.0095)), 0.006)
    d = smax(d, -sd_ellipsoid(AX, U, F, (0.0075, 1.5928, 0.0905), (0.0040, 0.0022, 0.0055)), 0.002)
    d = smax(d, -sd_round_cone(AX, U, F, (0.0235, 1.601, 0.080), (0.031, 1.580, 0.071), 0.0017, 0.0017), 0.005)
    # The mouth: the area around it, upper and lower lips, the line between
    # them, the ridges under the nose, the dip above the chin, the corners.
    d = smin(d, sd_ellipsoid(X, U, F, (0, 1.574, 0.068), (0.028, 0.022, 0.018)), 0.016)
    d = smin(d, sd_chain(AX, U, F, *UPPER_LIP), 0.004)
    d = smin(d, sd_chain(AX, U, F, *LOWER_LIP), 0.004)
    d = smax(d, -mouth_slit(AX, U, F), 0.0010)
    d = smin(d, sd_round_cone(AX, U, F, (0.0048, 1.590, 0.0860), (0.0055, 1.580, 0.0885), 0.0014, 0.0014), 0.003)
    d = smax(d, -sd_round_cone(X, U, F, (-0.012, 1.5545, 0.0835), (0.012, 1.5545, 0.0835), 0.0020, 0.0020), 0.006)
    d = smax(d, -sd_sphere(AX, U, F, (0.0285, 1.5745, 0.0685), 0.0026), 0.004)
    # The ears.
    d = smin(d, ear_sdf(AX, U, F), 0.005)
    # Open the eyes.
    return smax(d, -eye_opening(AX, U, F), 0.0012)


def surface_point(sdf, x, up, start=0.13, end=0.0, step=0.0002):
    """The first point on the surface when looking from the front at (x, up)."""
    f = np.arange(start, end, -step, dtype=np.float32)
    d = sdf(np.full_like(f, x), np.full_like(f, up), f)
    hit = np.argmax(d < 0)
    return np.array([x, up, f[hit]])


def build_eyes(mats, col):
    """Each eyeball: a sphere whose pole looks forward, with the iris and pupil on the front."""
    segments, rings = 40, 24
    for side, name in ((1, "EyeL"), (-1, "EyeR")):
        c = np.array([side * EYE[0], EYE[1], EYE[2]])
        verts = [c + np.array([0, 0, EYE_R])]
        for r in range(1, rings):
            th = math.pi * r / rings
            for s in range(segments):
                ph = 2 * math.pi * s / segments
                verts.append(c + EYE_R * np.array([math.sin(th) * math.cos(ph), math.sin(th) * math.sin(ph), math.cos(th)]))
        verts.append(c + np.array([0, 0, -EYE_R]))
        faces = []
        for s in range(segments):
            faces.append((0, 1 + s, 1 + (s + 1) % segments))
        for r in range(rings - 2):
            a, b = 1 + r * segments, 1 + (r + 1) * segments
            for s in range(segments):
                t = (s + 1) % segments
                faces.append((a + s, b + s, b + t, a + t))
        last = len(verts) - 1
        base = 1 + (rings - 2) * segments
        for s in range(segments):
            faces.append((base + s, last, base + (s + 1) % segments))
        ob = gk.mesh_object(name, gk.to_blender(np.array(verts)), faces, col, mats["sclera"])
        centers = gk.face_centers(ob)
        angle = np.arccos(np.clip((centers[:, 2] - c[2]) / np.linalg.norm(centers - c, axis=1), -1, 1))
        gk.assign_material(ob, mats["iris"], angle < 0.50)
        gk.assign_material(ob, mats["pupil"], angle < 0.21)


def build_lashes(mats, col):
    """A thin dark line along each upper lid's edge: the lashes, seen from afar."""
    from mathutils import Vector
    objs = []
    for side in (1, -1):
        hs = np.linspace(OPEN_MID - OPEN_HALF * 0.97, OPEN_MID + OPEN_HALF * 0.97, 36)
        v_up, _ = lid_curves(hs)
        rho = EYE_R + 0.0011
        pts, radii = [], []
        for h, v in zip(hs, v_up - 0.025):
            p = np.array([EYE[0] + rho * math.cos(v) * math.sin(h), EYE[1] + rho * math.sin(v), EYE[2] + rho * math.cos(v) * math.cos(h)])
            p[0] *= side
            pts.append(gk.V(*p))
            t = (h - (OPEN_MID - OPEN_HALF)) / (2 * OPEN_HALF)
            r = 0.00045 + 0.0006 * math.sin(math.pi * min(1.0, t * 1.15)) if t < 0.87 else 0.0004
            radii.append((r, r * 1.6))
        rings = gk.tube_rings(pts, radii, n=6, ref=Vector((0, 0, 1)))
        objs.append(gk.loft(f"Lashes{side}", rings, col, mats["hair"]))
    return gk.join("Lashes", objs, col, mats["hair"])


BROW = ([(0.010, 1.6625), (0.021, 1.6660), (0.034, 1.6672), (0.047, 1.6652), (0.056, 1.6612)],
        [0.0048, 0.0050, 0.0045, 0.0034, 0.0020])


def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def blob(AX, U, F, center, sigma):
    """A soft round weight (0..1) around center, for painting the skin."""
    cx, cu, cf = center
    return np.exp(-((AX - cx) ** 2 + (U - cu) ** 2 + (F - cf) ** 2) / (2.0 * sigma * sigma))


def build_brows(mats, col, step):
    """The eyebrows: a thin layer of hair on the skin, shaped by a tube along each
    brow, densest along the middle and fading into the skin at the edges."""
    pts = [tuple(surface_point(head_sdf, x, up)) for x, up in BROW[0]]

    def band(AX, U, F):
        return sd_chain(AX, U, F, pts, BROW[1])

    def brow_sdf(X, U, F):
        return smax(head_sdf(X, U, F) - 0.0010, band(np.abs(X), U, F), 0.0010)

    lo = (-0.064, 1.645, 0.045)
    hi = (0.064, 1.680, 0.095)
    verts, faces = gk.surface_nets(brow_sdf, lo, hi, min(step, 0.0007))
    verts, faces = gk.components(verts, faces, 0.2)
    verts = gk.taubin(verts, faces, 4)
    ob = gk.nets_object("Brows", verts, faces, col, mats["brows"])
    AX, U, F = np.abs(verts[:, 0]), verts[:, 1], verts[:, 2]
    density = smoothstep(0.0, 0.0014, -band(AX, U, F))
    density *= 1.0 - 0.30 * (1.0 - smoothstep(0.008, 0.020, AX))  # sparser where the brows start
    density *= 1.0 - 0.35 * smoothstep(0.046, 0.058, AX)            # and toward the tails
    base = np.tile(np.array(gk.lin(COLORS["skin"])[:3]), (len(verts), 1))
    gk.set_vertex_colors(ob, "Fade", gk.mix_colors(base, [(COLORS["brow"], density)]))
    return ob


def paint_face(head):
    """The face's colors, as the "Tone" color attribute: warmer cheeks, nose and ears,
    darker around the eyes, and the lips with soft edges."""
    p = gk.object_points(head)
    AX, U, F = np.abs(p[:, 0]), p[:, 1], p[:, 2]
    front = smoothstep(0.02, 0.05, F)
    cheeks = 0.24 * blob(AX, U, F, (0.046, 1.600, 0.052), 0.014) * front
    nose = 0.20 * blob(AX, U, F, (0.0, 1.604, 0.094), 0.010)
    ears = 0.22 * blob(AX, U, F, tuple(EAR_CENTER), 0.017)
    eyes = 0.28 * blob(AX, U, F, (EYE[0], EYE[1] - 0.002, EYE[2] + 0.010), 0.010)
    lips = np.minimum(
        sd_chain(AX, U, F, UPPER_LIP[0], [r + 0.0012 for r in UPPER_LIP[1]]),
        sd_chain(AX, U, F, LOWER_LIP[0], [r + 0.0014 for r in LOWER_LIP[1]]),
    )
    lips = smoothstep(0.0012, -0.0004, lips) * smoothstep(0.064, 0.070, F) * smoothstep(0.031, 0.026, AX)
    base = np.tile(np.array(gk.lin(COLORS["skin"])[:3]), (len(p), 1))
    tone = gk.mix_colors(base, [(COLORS["flush"], cheeks + nose + ears), (COLORS["shade"], eyes),
                                (COLORS["lips"], lips)])
    gk.set_vertex_colors(head, "Tone", tone)


def build(step=0.0011):
    col = gk.collection("Guide")
    mats = materials()
    verts, faces = gk.surface_nets(head_sdf, BOX_LO, BOX_HI, step)
    verts, faces = gk.components(verts, faces)
    verts = gk.taubin(verts, faces, 6)
    head = gk.nets_object("Head", verts, faces, col, mats["face"])
    paint_face(head)
    build_eyes(mats, col)
    build_lashes(mats, col)
    build_brows(mats, col, step)
    return head
