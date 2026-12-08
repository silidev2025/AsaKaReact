"""The necktie, the lanyard and the ID card.

They are laid on the shirt (build_shirt.py), so build the shirt first.
The card's face is a generic, generated picture: a maroon header, a photo
silhouette and grey text lines; no real logo, name or photo.
Run in Blender: build_accessories.build().
"""

import math

import bmesh
import bpy
import numpy as np

import build_shirt as shirt_kit
import guidekit as gk

COLORS = {"tie": 0x6E1D24, "lanyard": 0x9A2630, "card": 0xF7F6F2, "clip": 0x1B1C1F, "metal": 0xB8BCC2}

# The tie's knot: rings from the top down (height, half width, half depth, forward center).
KNOT = [(1.490, 0.0160, 0.0065, 0.0545), (1.483, 0.0175, 0.0080, 0.0575), (1.473, 0.0168, 0.0088, 0.0605),
        (1.463, 0.0145, 0.0085, 0.0630), (1.454, 0.0115, 0.0072, 0.0650), (1.447, 0.0085, 0.0052, 0.0660)]
# The blade's half width going down, and where it comes to a point.
BLADE = [(1.458, 0.0110), (1.400, 0.0160), (1.300, 0.0220), (1.180, 0.0270), (1.080, 0.0300), (1.054, 0.0305)]
TIE_TIP = 1.025

CARD_CENTER = (-0.060, 1.126)
CARD_SIZE = (0.054, 0.086)
CLIP_TOP = 1.205  # where the two strands of the lanyard meet
# The lanyard's path: (x, up) on the chest, or ("neck", angle, up) around the collar.
LANYARD = [
    (-0.060, 1.205), (-0.061, 1.250), (-0.062, 1.310), (-0.064, 1.370), (-0.068, 1.415),
    ("neck", -0.62, 1.452), ("neck", -0.95, 1.478), ("neck", -1.35, 1.492), ("neck", -1.90, 1.503),
    ("neck", -2.50, 1.508), ("neck", math.pi, 1.510), ("neck", 2.50, 1.508), ("neck", 1.90, 1.503),
    ("neck", 1.35, 1.492), ("neck", 0.95, 1.478), ("neck", 0.62, 1.452),
    (0.068, 1.415), (0.058, 1.385), (0.040, 1.355), (0.018, 1.325), (-0.005, 1.295), (-0.028, 1.262),
    (-0.048, 1.228), (-0.060, 1.205),
]


def materials():
    return {
        "tie": gk.material("Tie", COLORS["tie"], 0.55, **{"Sheen Weight": 0.3, "Sheen Roughness": 0.4}),
        "lanyard": gk.material("Lanyard", COLORS["lanyard"], 0.7, **{"Sheen Weight": 0.2}),
        "card": card_material(),
        "card_back": gk.material("CardBack", COLORS["card"], 0.35),
        "clip": gk.material("Clip", COLORS["clip"], 0.35, 0.0),
        "metal": gk.material("Metal", COLORS["metal"], 0.25, 1.0),
    }


def card_image():
    """A generic ID card face, 256 x 400 pixels."""
    w, h = 256, 400
    img = np.ones((h, w, 3)) * np.array([247, 246, 242])
    yy, xx = np.mgrid[0:h, 0:w]
    img[:72] = (125, 31, 36)                       # maroon header
    img[72:78] = (226, 178, 58)                    # gold line
    ring = np.hypot(xx - 42, yy - 36)
    img[(ring < 25) & (ring > 19)] = (226, 178, 58)  # a plain round emblem
    img[ring <= 13] = (226, 178, 58)
    img[24:32, 80:214] = (240, 228, 214)            # header text bars
    img[42:48, 80:180] = (214, 160, 150)
    box = (yy >= 98) & (yy < 246) & (xx >= 66) & (xx < 190)
    img[box] = (204, 210, 219)                      # photo area
    head = np.hypot((xx - 128) / 26.0, (yy - 152) / 31.0) < 1.0
    body = (np.hypot((xx - 128) / 52.0, (yy - 246) / 50.0) < 1.0) & box
    img[(head | body) & box] = (150, 158, 172)       # a plain silhouette
    for top, width in ((266, 150), (288, 118), (306, 92)):
        img[top:top + 10, 128 - width // 2:128 + width // 2] = (62, 62, 68)
    img[336:344, 52:204] = (150, 150, 156)
    img[384:] = (125, 31, 36)
    rgba = np.concatenate([img / 255.0, np.ones((h, w, 1))], axis=2)
    rgba = rgba[::-1]  # Blender images start at the bottom row
    image = bpy.data.images.get("IDCardFace") or bpy.data.images.new("IDCardFace", w, h, alpha=False)
    if image.size[0] != w or image.size[1] != h:
        image.scale(w, h)
    image.pixels.foreach_set(rgba.astype(np.float32).ravel())
    image.pack()
    return image


def card_material():
    m = gk.material("IDCard", COLORS["card"], 0.35)
    nodes, links = m.node_tree.nodes, m.node_tree.links
    tex = next((n for n in nodes if n.type == "TEX_IMAGE"), None) or nodes.new("ShaderNodeTexImage")
    tex.image = card_image()
    tex.location = (-420, 260)
    links.new(tex.outputs["Color"], gk.socket(gk.bsdf_of(m), "Base Color"))
    return m


def frame_at(tree, x, up, lift):
    """A point on the surface seen from the front, its normal, and sideways/up directions."""
    p, n = shirt_kit.surface_hit(tree, (x, up, 0.5), (0, 0, -1))
    if n[2] < 0:
        n = -n
    side = np.cross(np.array([0.0, 1.0, 0.0]), n)
    side /= np.linalg.norm(side)
    upv = np.cross(n, side)
    return p + n * lift, n, side, upv


def build_tie(mats, col, surfaces):
    tree = gk.bvh_many(surfaces)
    knot = gk.loft("TieKnot", [gk.hring(h, a, b, c, n=32, e=2.6) for (h, a, b, c) in KNOT], col, mats["tie"])
    ups = list(np.linspace(BLADE[0][0], BLADE[-1][0], 52)) + list(np.linspace(BLADE[-1][0], TIE_TIP, 8)[1:])
    rings = []
    for up in ups:
        if up >= BLADE[-1][0]:
            half = float(np.interp(-up, [-b[0] for b in BLADE], [b[1] for b in BLADE]))
        else:
            half = max(0.0006, BLADE[-1][1] * (up - TIE_TIP) / (BLADE[-1][0] - TIE_TIP))
        front, back = [], []
        for s in np.linspace(-1.0, 1.0, 11):
            x = s * half
            p, n, _, _ = frame_at(tree, x, up, 0.0)
            front.append(gk.V(*(p + n * (0.0022 + 0.0032 * (1 - s * s)))))
            back.append(gk.V(*(p + n * 0.0022)))
        rings.append(front + back[-2:0:-1])
    blade = gk.loft("TieBlade", rings, col, mats["tie"])
    return gk.join("Tie", [knot, blade], col, mats["tie"])


def lanyard_points(tree):
    pts, normals = [], []
    for entry in LANYARD:
        if entry[0] == "neck":
            _, theta, up = entry
            direction = np.array([math.sin(theta), 0.0, math.cos(theta)])
            origin = np.array([0.0, up, shirt_kit.NECK_AXIS_FWD]) + direction * 0.25
            p, n = shirt_kit.surface_hit(tree, origin, -direction)
            if n @ direction < 0:
                n = -n
        else:
            x, up = entry
            p, n = shirt_kit.surface_hit(tree, (x, up, 0.5), (0, 0, -1))
            if n[2] < 0:
                n = -n
        pts.append(p)
        normals.append(n)
    return pts, normals


def build_lanyard(mats, col, surfaces):
    """A flat ribbon lying on the shirt, collar and tie."""
    tree = gk.bvh_many(surfaces)
    pts, normals = lanyard_points(tree)
    path, nrm = gk.resample([gk.V(*p) for p in pts], [tuple(n) for n in normals], 0.006)
    half, thick, lift = 0.0065, 0.0011, 0.0016
    rings = []
    for i, p in enumerate(path):
        n = gk.V(*np.array(nrm[i]) / np.linalg.norm(nrm[i]))
        # Settle each point back onto the surface along its normal.
        hit = tree.ray_cast(p + n * 0.03, -n)
        base = hit[0] if hit[0] is not None else p
        a = path[max(i - 1, 0)]
        b = path[min(i + 1, len(path) - 1)]
        tangent = (b - a).normalized()
        width = tangent.cross(n).normalized()
        c = base + n * lift
        rings.append([c - width * half, c + width * half, c + width * half + n * thick, c - width * half + n * thick])
    return gk.loft("Lanyard", rings, col, mats["lanyard"])


def build_card(mats, col, surfaces):
    tree = gk.bvh_many(surfaces)
    center, n, side, upv = frame_at(tree, CARD_CENTER[0], CARD_CENTER[1], 0.0045)
    w, h, r, thick = CARD_SIZE[0], CARD_SIZE[1], 0.0035, 0.0009
    outline = []
    for cx, cy, start in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for k in range(6):
            ang = math.radians(start + 90 * k / 5)
            outline.append((cx + r * math.cos(ang), cy + r * math.sin(ang)))
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    front = [bm.verts.new(gk.V(*(center + side * x + upv * y + n * thick / 2))) for x, y in outline]
    back = [bm.verts.new(gk.V(*(center + side * x + upv * y - n * thick / 2))) for x, y in outline]
    f_front = bm.faces.new(front)
    f_back = bm.faces.new(back[::-1])
    f_back.material_index = 1
    m = len(outline)
    for i in range(m):
        j = (i + 1) % m
        f = bm.faces.new((front[j], front[i], back[i], back[j]))
        f.material_index = 1
    for loop in f_front.loops:
        k = front.index(loop.vert)
        x, y = outline[k]
        loop[uv].uv = (x / w + 0.5, y / h + 0.5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    gk.remove_object("IDCard")
    me = bpy.data.meshes.new("IDCard")
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mats["card"])
    me.materials.append(mats["card_back"])
    card = bpy.data.objects.new("IDCard", me)
    col.objects.link(card)
    # The clip at the top of the card, and the swivel up to the lanyard.
    clip_c = center + upv * (h / 2 + 0.0075) + n * 0.0015
    verts = []
    for dx, dy, dz in [(-1, -1, -1), (1, -1, -1), (1, 1, -1), (-1, 1, -1), (-1, -1, 1), (1, -1, 1), (1, 1, 1), (-1, 1, 1)]:
        verts.append(gk.V(*(clip_c + side * dx * 0.0075 + upv * dy * 0.0085 + n * dz * 0.0028)))
    faces = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    clip = gk.mesh_object("CardClip", verts, faces, col, mats["clip"], smooth=False)
    bevel = clip.modifiers.new("Bevel", "BEVEL")
    bevel.width = 0.0015
    bevel.segments = 2
    gk.apply_all(clip)
    swivel_from = clip_c + upv * 0.0085
    top, _, _, _ = frame_at(tree, CARD_CENTER[0], CLIP_TOP, 0.0035)
    pts = [gk.V(*swivel_from), gk.V(*((swivel_from + top) / 2)), gk.V(*top)]
    swivel = gk.loft("CardSwivel", gk.tube_rings(pts, [(0.0022, 0.0022)] * 3, n=10), col, mats["metal"])
    return card, clip, swivel


def build():
    col = gk.collection("Guide")
    mats = materials()
    obs = bpy.data.objects
    shirt_surfaces = [obs["Shirt"], obs["Placket"]]
    tie = build_tie(mats, col, shirt_surfaces)
    build_lanyard(mats, col, [obs["Shirt"], obs["Placket"], obs["CollarBand"], obs["CollarLeaf"], tie])
    build_card(mats, col, [obs["Shirt"], obs["Placket"]])
    return tie
