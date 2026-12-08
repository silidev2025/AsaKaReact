"""The guide's hair: very short at the sides and back, longer on top, combed
up and back into a quiff at the front.

The hair is a layer over the head's own distance field (build_head.head_sdf):
thickness T at each spot, only above the hairline. Its color comes from a
per-vertex color: skin shows through the faded sides, the top is dark.
Run in Blender: build_hair.build(step).
"""

import math

import bpy
import numpy as np

import build_head as head
import guidekit as gk
from guidekit import sd_ellipsoid, smax, smin

CENTER = np.array([0.0, 1.660, -0.010])  # angles around the head are measured from here

# The hairline's height around the head, by azimuth (0 = front, pi = back):
# the forehead, temples, sideburns, over the ears, behind them, the nape.
HAIRLINE_AZ = [0.0, 0.50, 0.90, 1.10, 1.25, 1.45, 1.62, 2.05, 2.35, 2.75, math.pi]
HAIRLINE_UP = [1.716, 1.706, 1.692, 1.668, 1.645, 1.645, 1.667, 1.665, 1.598, 1.580, 1.577]

SIDE = 0.0030        # hair thickness on the faded sides and back (m)
TOP = 0.010          # on top
TOP_FRONT = 0.016    # extra toward the front
QUIFF = ((0.008, 1.738, 0.040), (0.052, 0.026, 0.042))  # the swept-up volume at the front: center, radii

# Colors (sRGB): the top, the faded sides, and right at the hairline.
HAIR_TOP = 0x15110F
HAIR_SIDE = 0x2C2420
HAIR_EDGE = 0x6A5043

BOX_LO = (-0.093, 1.55, -0.123)
BOX_HI = (0.093, 1.795, 0.114)


def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def placement(X, U, F):
    """How far above the hairline (m) and how much 'top' (0 sides .. 1 top) each point is."""
    rx, ru, rf = X - CENTER[0], U - CENTER[1], F - CENTER[2]
    r = np.sqrt(rx * rx + ru * ru + rf * rf) + 1e-9
    elevation = np.arcsin(np.clip(ru / r, -1.0, 1.0))
    signed = np.arctan2(rx, rf)
    azimuth = np.abs(signed)
    # A hairline is never a clean curve: small uneven steps along it.
    jitter = (0.0003 * np.sin(37.0 * signed + 0.7) + 0.0002 * np.sin(83.0 * signed + 2.1)
              + 0.00015 * np.sin(151.0 * signed + 4.0))
    above = U - np.interp(azimuth, HAIRLINE_AZ, HAIRLINE_UP) + jitter
    return above, smoothstep(0.25, 0.85, elevation), rf


def strands(X, rf, U):
    """Shallow grooves of hair combed back on top: clumps of uneven width and depth,
    with finer strands between them."""
    tau = 2.0 * np.pi
    flow = X + 0.25 * rf + 0.004 * np.sin(tau * rf / 0.05)
    wobble = 2.2 * np.sin(tau * flow / 0.031 + 0.4) + 1.3 * np.sin(tau * flow / 0.017 + 1.9)
    clumps = np.sin(tau * flow / 0.0095 + wobble + 1.6 * np.sin(tau * rf / 0.07 + X / 0.012))
    fine = np.sin(tau * flow / 0.0043 + 1.3 + 0.8 * np.sin(U / 0.009))
    depth = 0.6 + 0.4 * np.sin(tau * flow / 0.023 + 2.5)
    return depth * (0.65 * clumps + 0.35 * fine)


def hair_sdf(X, U, F):
    dh = head.head_sdf(X, U, F)
    above, top, rf = placement(X, U, F)
    front = smoothstep(-0.03, 0.06, rf)
    T = SIDE + (TOP + TOP_FRONT * front - SIDE) * top
    # 0.6 mm at the hairline (no step to catch the light, and still clear of the skin), growing above it.
    T = 0.0006 + (T - 0.0006) * smoothstep(0.0, 0.028, above)
    T = T + 0.0006 * top * strands(X, rf, U)
    d = dh - T
    quiff = smax(sd_ellipsoid(X, U, F, *QUIFF), -(above - 0.004), 0.006)
    quiff = quiff - 0.0005 * strands(X, rf, U)
    d = smin(d, quiff, 0.012)
    d = smax(d, -above, 0.0025)  # only above the hairline
    return smax(d, -(dh + 0.003), 0.0)  # and not deep inside the head


def fade_material():
    """Base color from the mesh's 'Fade' color attribute."""
    return gk.attribute_material("HairFade", "Fade", HAIR_TOP, 0.58, **{"Specular IOR Level": 0.35})


def build(step=0.0012):
    col = gk.collection("Guide")
    verts, faces = gk.surface_nets(hair_sdf, BOX_LO, BOX_HI, step)
    verts, faces = gk.components(verts, faces)
    verts = gk.taubin(verts, faces, 4)
    ob = gk.nets_object("Hair", verts, faces, col, fade_material())
    # Per-vertex color: dark grey on the sides, black on top, thinning to a skin-tinted
    # brown along the whole hairline.
    above, top, _ = placement(verts[:, 0], verts[:, 1], verts[:, 2])
    edge = smoothstep(0.0, 0.010, above)
    base = np.tile(np.array(gk.lin(HAIR_SIDE)[:3]), (len(verts), 1))
    color = gk.mix_colors(base, [(HAIR_TOP, top), (HAIR_EDGE, 1.0 - edge)])
    gk.set_vertex_colors(ob, "Fade", color)
    return ob
