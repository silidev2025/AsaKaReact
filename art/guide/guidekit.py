"""Helpers for building the walking guide character in Blender with Python.

Character coordinates: x = the person's left, up = height above the soles,
fwd = forward, in meters. Blender is Z-up and the character faces -Y, so a
point (x, up, fwd) is Blender (x, -fwd, up): see V(). glTF export turns
Blender -Y into +Z, which is the way the guide faces in three.js.

Two ways of making shapes:
- Lofts: rings of points joined into a tube (loft, hring, tube_rings),
  usually fused and evened out with a voxel remesh (remesh).
- Signed distance fields (SDF): a function that is negative inside the shape
  and positive outside, built from spheres, ellipsoids and cones blended with
  smin. surface_nets() turns it into a mesh. Used for the head and hands.
"""

import math

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree


# ---------- Coordinates and materials ----------

def V(x, up, fwd):
    """Character coords (x = person's left, up, fwd = forward) -> Blender (character faces -Y)."""
    return Vector((x, -fwd, up))


def to_blender(points):
    """(N, 3) character coords -> (N, 3) Blender coords."""
    p = np.asarray(points, dtype=np.float64)
    return np.stack([p[:, 0], -p[:, 2], p[:, 1]], axis=1)


def to_character(points):
    """(N, 3) Blender coords -> (N, 3) character coords."""
    p = np.asarray(points, dtype=np.float64)
    return np.stack([p[:, 0], p[:, 2], -p[:, 1]], axis=1)


def lin(c):
    """sRGB 0xRRGGBB (or an (r, g, b) tuple of 0-255) -> linear RGBA."""
    if isinstance(c, int):
        c = ((c >> 16) & 255, (c >> 8) & 255, c & 255)

    def f(v):
        v = v / 255.0
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4

    return (f(c[0]), f(c[1]), f(c[2]), 1.0)


def bsdf_of(mat):
    return next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")


def socket(node, identifier):
    return next((s for s in node.inputs if s.identifier == identifier), None)


def material(name, color, roughness=0.6, metallic=0.0, **extra):
    """A Principled material. extra: other inputs by identifier, like Subsurface Weight."""
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    b = bsdf_of(m)
    socket(b, "Base Color").default_value = lin(color)
    socket(b, "Roughness").default_value = roughness
    socket(b, "Metallic").default_value = metallic
    for key, value in extra.items():
        s = socket(b, key)
        if s is not None:
            s.default_value = value
    m.diffuse_color = lin(color)
    return m


def attribute_material(name, attr, viewport_color, roughness=0.6, **extra):
    """A Principled material whose base color is the mesh's color attribute attr
    (glTF exports it as the vertex colors, COLOR_0)."""
    m = material(name, 0xFFFFFF, roughness, **extra)
    nodes, links = m.node_tree.nodes, m.node_tree.links
    node = next((n for n in nodes if n.type == "VERTEX_COLOR"), None) or nodes.new("ShaderNodeVertexColor")
    node.layer_name = attr
    node.location = (-400, 200)
    links.new(node.outputs["Color"], socket(bsdf_of(m), "Base Color"))
    m.diffuse_color = lin(viewport_color)
    return m


def set_vertex_colors(ob, attr, rgb):
    """Writes (N, 3) linear colors, one per vertex, into the mesh's color attribute attr."""
    rgb = np.asarray(rgb, dtype=np.float32)
    rgba = np.concatenate([rgb, np.ones((len(rgb), 1), dtype=np.float32)], axis=1)
    me = ob.data
    layer = me.color_attributes.get(attr) or me.color_attributes.new(attr, "BYTE_COLOR", "POINT")
    layer.data.foreach_set("color", rgba.ravel())
    me.color_attributes.active_color = layer
    me.update()
    return layer


def mix_colors(base, pairs):
    """Linear colors: base (N, 3) blended toward each (color, weight per vertex) in turn."""
    out = np.array(base, dtype=np.float64)
    for color, w in pairs:
        c = np.array(lin(color)[:3])
        w = np.clip(np.asarray(w, dtype=np.float64), 0.0, 1.0)[:, None]
        out = out * (1.0 - w) + c[None, :] * w
    return out


def collection(name):
    col = bpy.data.collections.get(name)
    if col is None:
        col = bpy.data.collections.new(name)
        bpy.context.scene.collection.children.link(col)
    return col


def remove_object(name):
    ob = bpy.data.objects.get(name)
    if ob is not None:
        data = ob.data
        bpy.data.objects.remove(ob, do_unlink=True)
        if data is not None and getattr(data, "users", 1) == 0:
            if isinstance(data, bpy.types.Mesh):
                bpy.data.meshes.remove(data)


# ---------- Meshes from points ----------

def mesh_object(name, verts, faces, col, mat=None, smooth=True, recalc=True):
    remove_object(name)
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], [tuple(f) for f in faces])
    me.validate()
    if recalc:
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(me)
        bm.free()
    me.update()
    if smooth:
        me.shade_smooth()
    ob = bpy.data.objects.new(name, me)
    col.objects.link(ob)
    if mat is not None:
        me.materials.append(mat)
    return ob


def loft(name, rings, col, mat=None, cap_start=True, cap_end=True, closed=True, recalc=True):
    n = len(rings[0])
    verts = []
    faces = []
    for ring in rings:
        verts.extend(ring)
    span = n if closed else n - 1
    for r in range(len(rings) - 1):
        a = r * n
        b = (r + 1) * n
        for i in range(span):
            j = (i + 1) % n
            faces.append((a + i, a + j, b + j, b + i))
    if cap_start and closed:
        c = len(verts)
        verts.append(sum(rings[0], Vector()) / n)
        for i in range(n):
            faces.append((c, (i + 1) % n, i))
    if cap_end and closed:
        c = len(verts)
        verts.append(sum(rings[-1], Vector()) / n)
        base = (len(rings) - 1) * n
        for i in range(n):
            faces.append((c, base + i, base + (i + 1) % n))
    return mesh_object(name, verts, faces, col, mat, recalc=recalc)


def superellipse(t, e):
    ct, st = math.cos(t), math.sin(t)
    return (math.copysign(abs(ct) ** (2.0 / e), ct), math.copysign(abs(st) ** (2.0 / e), st))


def hring(up, a, b, c=0.0, x0=0.0, n=40, e=2.0):
    """Horizontal cross-section: half width a (x), half depth b (fwd), centered at (x0, up, c)."""
    pts = []
    for i in range(n):
        sx, sf = superellipse(2 * math.pi * i / n, e)
        pts.append(V(x0 + a * sx, up, c + b * sf))
    return pts


def tube_rings(points, radii, n=24, e=2.0, ref=Vector((1, 0, 0))):
    """Rings along a path (Blender coords). radii: (side, front) half sizes per point.
    side follows ref (person's x), front is the person's forward when the path goes down."""
    rings = []
    count = len(points)
    for i, p in enumerate(points):
        a = points[max(i - 1, 0)]
        b = points[min(i + 1, count - 1)]
        t = (b - a).normalized()
        side = (ref - ref.dot(t) * t).normalized()
        front = t.cross(side).normalized()
        ra, rb = radii[i]
        ring = []
        for k in range(n):
            sx, sf = superellipse(2 * math.pi * k / n, e)
            ring.append(p + side * (ra * sx) + front * (rb * sf))
        rings.append(ring)
    return rings


def resample(points, radii, step):
    """Densify a polyline (with per-point radii) so lofts bend smoothly; Catmull-Rom through points."""
    out_p, out_r = [], []
    pts = [points[0]] + list(points) + [points[-1]]
    rr = [radii[0]] + list(radii) + [radii[-1]]
    for i in range(1, len(pts) - 2):
        p0, p1, p2, p3 = pts[i - 1], pts[i], pts[i + 1], pts[i + 2]
        r1, r2 = rr[i], rr[i + 1]
        seg = max(1, int(math.ceil((p2 - p1).length / step)))
        for k in range(seg):
            s = k / seg
            s2, s3 = s * s, s * s * s
            q = 0.5 * ((2 * p1) + (-p0 + p2) * s + (2 * p0 - 5 * p1 + 4 * p2 - p3) * s2 + (-p0 + 3 * p1 - 3 * p2 + p3) * s3)
            out_p.append(q)
            out_r.append(tuple(a + (b - a) * s for a, b in zip(r1, r2)))
    out_p.append(points[-1])
    out_r.append(radii[-1])
    return out_p, out_r


# ---------- Modifiers, joining and cutting ----------

def apply_all(ob):
    """Applies every modifier of ob (keeps its materials)."""
    dg = bpy.context.evaluated_depsgraph_get()
    ev = ob.evaluated_get(dg)
    me = bpy.data.meshes.new_from_object(ev, preserve_all_data_layers=True, depsgraph=dg)
    old = ob.data
    mats = list(old.materials)
    ob.modifiers.clear()
    ob.data = me
    name = old.name
    if old.users == 0:
        bpy.data.meshes.remove(old)
    me.name = name
    if len(me.materials) == 0:
        for m in mats:
            me.materials.append(m)


def remesh(ob, voxel, smooth_iter=0, smooth_factor=0.5):
    m = ob.modifiers.new("Remesh", "REMESH")
    m.mode = "VOXEL"
    m.voxel_size = voxel
    m.use_smooth_shade = True
    if smooth_iter:
        s = ob.modifiers.new("Smooth", "SMOOTH")
        s.factor = smooth_factor
        s.iterations = smooth_iter
    apply_all(ob)


def join(name, objs, col, mat=None):
    bm = bmesh.new()
    for ob in objs:
        tmp = ob.data.copy()
        tmp.transform(ob.matrix_world)
        bm.from_mesh(tmp)
        bpy.data.meshes.remove(tmp)
    for ob in objs:
        remove_object(ob.name)
    remove_object(name)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    col.objects.link(ob)
    if mat is not None:
        me.materials.append(mat)
    me.shade_smooth()
    return ob


def join_parts(name, parts, col):
    """Joins (object, material) pairs into one object that keeps each part's material."""
    mats = []
    for ob, mat in parts:
        if mat.name not in [m.name for m in mats]:
            mats.append(mat)
        index = [m.name for m in mats].index(mat.name)
        ob.data.polygons.foreach_set("material_index", [index] * len(ob.data.polygons))
    joined = join(name, [ob for ob, _ in parts], col, None)
    for m in mats:
        joined.data.materials.append(m)
    return joined


def cut(ob, co, no):
    """Deletes everything on the side the normal points to."""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
    bmesh.ops.bisect_plane(bm, geom=geom, plane_co=co, plane_no=no, clear_outer=True)
    bm.to_mesh(ob.data)
    bm.free()
    ob.data.update()


def cut_where(ob, co, no, pred):
    """Like cut(), but only for faces whose every corner passes pred(char_x, up, fwd)."""
    bm = bmesh.new()
    bm.from_mesh(ob.data)

    def ok(v):
        x, by, bz = v.co
        return pred(x, bz, -by)

    faces = [f for f in bm.faces if all(ok(v) for v in f.verts)]
    verts = list({v for f in faces for v in f.verts})
    edges = list({e for f in faces for e in f.edges})
    bmesh.ops.bisect_plane(bm, geom=verts + edges + faces, plane_co=co, plane_no=no, clear_outer=True)
    bm.to_mesh(ob.data)
    bm.free()
    ob.data.update()


def bvh(ob):
    dg = bpy.context.evaluated_depsgraph_get()
    return BVHTree.FromObject(ob, dg)


def bvh_many(objs):
    """One ray-cast tree over several mesh objects (world space)."""
    verts, polys = [], []
    for ob in objs:
        mw = ob.matrix_world
        base = len(verts)
        verts.extend(mw @ v.co for v in ob.data.vertices)
        polys.extend([base + i for i in p.vertices] for p in ob.data.polygons)
    return BVHTree.FromPolygons(verts, polys)


def surface_fwd(tree, x, up, start=0.5):
    """Where the surface is when looking from the front at (x, up): returns the hit (Blender coords) and normal."""
    hit = tree.ray_cast(V(x, up, start), Vector((0, 1, 0)))
    return hit[0], hit[1]


def on_surface(tree, x, up, lift=0.0, start=0.5):
    """The point on the surface seen from the front at (x, up), moved `lift` m toward the viewer (Blender coords)."""
    hit, normal = surface_fwd(tree, x, up, start)
    if hit is None:
        return None
    return hit + Vector((0, -lift, 0))


# ---------- The arm line ----------

ARM_ABDUCTION = math.radians(15)  # the A-pose: arms 15 degrees out from the sides
SHOULDER = (0.178, 1.395)  # the shoulder joint: x, up


def arm_point(side, drop, fwd=0.0, out=0.0):
    """A point on the arm line `drop` meters below the shoulder joint (Blender coords)."""
    return V(side * (SHOULDER[0] + drop * math.tan(ARM_ABDUCTION) + out), SHOULDER[1] - drop, fwd)


def arm_frame(side):
    """The arm's frame in character coords: origin (shoulder joint), along (down the arm),
    forward, outward (away from the body). (along, forward, outward) is right-handed for side=+1."""
    a = ARM_ABDUCTION
    origin = np.array([side * SHOULDER[0], SHOULDER[1], 0.0])
    along = np.array([side * math.sin(a), -math.cos(a), 0.0])
    forward = np.array([0.0, 0.0, 1.0])
    outward = np.array([side * math.cos(a), math.sin(a), 0.0])
    return origin, along, forward, outward


# ---------- Signed distance fields (numpy, character coords) ----------

def smin(a, b, k):
    """Smooth union: like min(a, b), rounded over a distance k."""
    if k <= 0:
        return np.minimum(a, b)
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0.0, 1.0)
    return b + (a - b) * h - k * h * (1.0 - h)


def smax(a, b, k):
    """Smooth intersection; smax(d, -cutter, k) is a smooth subtraction."""
    return -smin(-a, -b, k)


def sd_sphere(X, U, F, c, r):
    return np.sqrt((X - c[0]) ** 2 + (U - c[1]) ** 2 + (F - c[2]) ** 2) - r


def sd_ellipsoid(X, U, F, c, r):
    """Close to the true distance near the surface (Inigo Quilez's bound)."""
    px, pu, pf = X - c[0], U - c[1], F - c[2]
    k0 = np.sqrt((px / r[0]) ** 2 + (pu / r[1]) ** 2 + (pf / r[2]) ** 2)
    k1 = np.sqrt((px / (r[0] * r[0])) ** 2 + (pu / (r[1] * r[1])) ** 2 + (pf / (r[2] * r[2])) ** 2)
    return k0 * (k0 - 1.0) / np.maximum(k1, 1e-12)


def sd_round_box(X, U, F, c, half, r):
    """A box with rounded edges: center c, half sizes, edge radius r."""
    qx = np.abs(X - c[0]) - (half[0] - r)
    qu = np.abs(U - c[1]) - (half[1] - r)
    qf = np.abs(F - c[2]) - (half[2] - r)
    outside = np.sqrt(np.maximum(qx, 0) ** 2 + np.maximum(qu, 0) ** 2 + np.maximum(qf, 0) ** 2)
    return outside + np.minimum(np.maximum(qx, np.maximum(qu, qf)), 0.0) - r


def local(X, U, F, origin, axes):
    """Coordinates of the points along the given axes (unit vectors in character coords)."""
    px, pu, pf = X - origin[0], U - origin[1], F - origin[2]
    return [px * a[0] + pu * a[1] + pf * a[2] for a in axes]


def sd_round_cone(X, U, F, a, b, r1, r2):
    """A capsule whose radius goes from r1 at a to r2 at b (exact; Inigo Quilez)."""
    a = np.asarray(a, dtype=np.float64)
    b = np.asarray(b, dtype=np.float64)
    ba = b - a
    l2 = float(ba @ ba)
    rr = r1 - r2
    a2 = l2 - rr * rr
    il2 = 1.0 / l2
    pax, pau, paf = X - a[0], U - a[1], F - a[2]
    y = pax * ba[0] + pau * ba[1] + paf * ba[2]
    z = y - l2
    qx, qu, qf = pax * l2 - ba[0] * y, pau * l2 - ba[1] * y, paf * l2 - ba[2] * y
    x2 = qx * qx + qu * qu + qf * qf
    y2 = y * y * l2
    z2 = z * z * l2
    k = math.copysign(1.0, rr) * rr * rr * x2
    d_end = np.sqrt(x2 + z2) * il2 - r2
    d_start = np.sqrt(x2 + y2) * il2 - r1
    d_side = (np.sqrt(np.maximum(x2 * a2 * il2, 0.0)) + y * rr) * il2 - r1
    return np.where(np.sign(z) * a2 * z2 > k, d_end, np.where(np.sign(y) * a2 * y2 < k, d_start, d_side))


def sd_chain(X, U, F, points, radii):
    """Round cones through a list of points with a radius at each point."""
    d = None
    for i in range(len(points) - 1):
        s = sd_round_cone(X, U, F, points[i], points[i + 1], radii[i], radii[i + 1])
        d = s if d is None else np.minimum(d, s)
    return d


def surface_nets(sdf, lo, hi, step, frame=None, slab=16):
    """Meshes the zero surface of sdf(X, U, F) inside the box lo..hi (naive surface nets).

    frame: (origin, axis0, axis1, axis2) to lay the grid along other axes; lo/hi are
    then in that frame. Returns (verts in character coords, quads), outward-facing
    when the frame is right-handed.
    """
    lo = np.asarray(lo, dtype=np.float64)
    hi = np.asarray(hi, dtype=np.float64)
    n = np.maximum(np.ceil((hi - lo) / step).astype(int) + 1, 2)
    axes = [(lo[i] + step * np.arange(n[i])).astype(np.float32) for i in range(3)]
    D = np.empty(tuple(n), dtype=np.float32)
    for i0 in range(0, n[0], slab):
        A, B, C = np.meshgrid(axes[0][i0:i0 + slab], axes[1], axes[2], indexing="ij")
        if frame is None:
            X, U, F = A, B, C
        else:
            o, e0, e1, e2 = (np.asarray(v, dtype=np.float32) for v in frame)
            X = o[0] + A * e0[0] + B * e1[0] + C * e2[0]
            U = o[1] + A * e0[1] + B * e1[1] + C * e2[1]
            F = o[2] + A * e0[2] + B * e1[2] + C * e2[2]
        D[i0:i0 + slab] = sdf(X, U, F)
    inside = D < 0
    nc = n - 1
    any_in = np.zeros(tuple(nc), dtype=bool)
    all_in = np.ones(tuple(nc), dtype=bool)
    for i in (0, 1):
        for j in (0, 1):
            for k in (0, 1):
                c = inside[i:i + nc[0], j:j + nc[1], k:k + nc[2]]
                any_in |= c
                all_in &= c
    active = any_in & ~all_in
    cells = np.argwhere(active)
    vid = np.full(tuple(nc), -1, dtype=np.int32)
    vid[active] = np.arange(len(cells), dtype=np.int32)
    ci, cj, ck = cells[:, 0], cells[:, 1], cells[:, 2]
    psum = np.zeros((len(cells), 3))
    count = np.zeros(len(cells))
    edges = [((0, 0, 0), (1, 0, 0)), ((0, 1, 0), (1, 1, 0)), ((0, 0, 1), (1, 0, 1)), ((0, 1, 1), (1, 1, 1)),
             ((0, 0, 0), (0, 1, 0)), ((1, 0, 0), (1, 1, 0)), ((0, 0, 1), (0, 1, 1)), ((1, 0, 1), (1, 1, 1)),
             ((0, 0, 0), (0, 0, 1)), ((1, 0, 0), (1, 0, 1)), ((0, 1, 0), (0, 1, 1)), ((1, 1, 0), (1, 1, 1))]
    for a, b in edges:
        da = D[ci + a[0], cj + a[1], ck + a[2]].astype(np.float64)
        db = D[ci + b[0], cj + b[1], ck + b[2]].astype(np.float64)
        crosses = (da < 0) != (db < 0)
        t = np.where(crosses, da / np.where(crosses, da - db, 1.0), 0.0)
        pa = np.array(a, dtype=np.float64)
        pb = np.array(b, dtype=np.float64)
        p = pa[None, :] + t[:, None] * (pb - pa)[None, :]
        psum[crosses] += p[crosses]
        count[crosses] += 1
    grid_pts = lo + step * (cells + psum / np.maximum(count, 1)[:, None])

    quads = []
    # Edges along axis 0, then 1, then 2; the 4 cells around each edge, counterclockwise
    # seen from the + end of the axis. Flipped when the outside is at the edge's low end.
    s0, s1 = inside[:-1, 1:-1, 1:-1], inside[1:, 1:-1, 1:-1]
    e = np.argwhere(s0 != s1)
    i, j, k = e[:, 0], e[:, 1] + 1, e[:, 2] + 1
    q = np.stack([vid[i, j - 1, k - 1], vid[i, j, k - 1], vid[i, j, k], vid[i, j - 1, k]], 1)
    flip = ~inside[i, j, k]
    q[flip] = q[flip][:, ::-1]
    quads.append(q)
    s0, s1 = inside[1:-1, :-1, 1:-1], inside[1:-1, 1:, 1:-1]
    e = np.argwhere(s0 != s1)
    i, j, k = e[:, 0] + 1, e[:, 1], e[:, 2] + 1
    q = np.stack([vid[i - 1, j, k - 1], vid[i - 1, j, k], vid[i, j, k], vid[i, j, k - 1]], 1)
    flip = ~inside[i, j, k]
    q[flip] = q[flip][:, ::-1]
    quads.append(q)
    s0, s1 = inside[1:-1, 1:-1, :-1], inside[1:-1, 1:-1, 1:]
    e = np.argwhere(s0 != s1)
    i, j, k = e[:, 0] + 1, e[:, 1] + 1, e[:, 2]
    q = np.stack([vid[i - 1, j - 1, k], vid[i, j - 1, k], vid[i, j, k], vid[i - 1, j, k]], 1)
    flip = ~inside[i, j, k]
    q[flip] = q[flip][:, ::-1]
    quads.append(q)
    quads = np.concatenate(quads)

    if frame is None:
        verts = grid_pts
    else:
        o, e0, e1, e2 = (np.asarray(v, dtype=np.float64) for v in frame)
        verts = o[None, :] + grid_pts[:, :1] * e0[None, :] + grid_pts[:, 1:2] * e1[None, :] + grid_pts[:, 2:3] * e2[None, :]
    return verts, quads


def _edges(faces):
    k = faces.shape[1]
    e = np.concatenate([faces[:, [i, (i + 1) % k]] for i in range(k)])
    e = np.sort(e, axis=1)
    return np.unique(e, axis=0)


def taubin(verts, faces, iterations=8, lam=0.5, mu=-0.53, weight=None):
    """Smooths without shrinking (Taubin). weight: per-vertex 0..1 (0 = pinned)."""
    v = np.asarray(verts, dtype=np.float64).copy()
    n = len(v)
    e = _edges(faces)
    i, j = e[:, 0], e[:, 1]
    deg = (np.bincount(i, minlength=n) + np.bincount(j, minlength=n)).astype(np.float64)
    deg = np.maximum(deg, 1.0)[:, None]
    w = np.ones((n, 1)) if weight is None else np.asarray(weight, dtype=np.float64)[:, None]

    def lap(p):
        s = np.stack([np.bincount(i, weights=p[j, c], minlength=n) + np.bincount(j, weights=p[i, c], minlength=n)
                      for c in range(3)], axis=1)
        return s / deg - p

    for _ in range(iterations):
        v += lam * w * lap(v)
        v += mu * w * lap(v)
    return v


def components(verts, faces, min_fraction=0.02):
    """Keeps the connected pieces with at least min_fraction of the biggest piece's vertices."""
    n = len(verts)
    parent = list(range(n))

    def find(a):
        root = a
        while parent[root] != root:
            root = parent[root]
        while parent[a] != root:
            parent[a], a = root, parent[a]
        return root

    for a, b in _edges(faces).tolist():
        ra, rb = find(a), find(b)
        if ra != rb:
            parent[ra] = rb
    labels = np.array([find(a) for a in range(n)])
    values, counts = np.unique(labels, return_counts=True)
    keep_labels = values[counts >= counts.max() * min_fraction]
    keep = np.isin(labels, keep_labels)
    remap = np.full(n, -1)
    remap[keep] = np.arange(keep.sum())
    face_keep = keep[faces[:, 0]]
    return verts[keep], remap[faces[face_keep]]


def nets_object(name, verts, faces, col, mat=None):
    """A Blender mesh from character-coord verts and faces (from surface_nets)."""
    remove_object(name)
    me = bpy.data.meshes.new(name)
    me.from_pydata(to_blender(verts).tolist(), [], np.asarray(faces).tolist())
    me.validate()
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    me.update()
    me.shade_smooth()
    ob = bpy.data.objects.new(name, me)
    col.objects.link(ob)
    if mat is not None:
        me.materials.append(mat)
    return ob


def object_points(ob):
    """(N, 3) vertex positions of a mesh object in character coords."""
    me = ob.data
    co = np.empty(len(me.vertices) * 3)
    me.vertices.foreach_get("co", co)
    co = co.reshape(-1, 3)
    mw = np.array(ob.matrix_world)
    co = co @ mw[:3, :3].T + mw[:3, 3]
    return to_character(co)


def set_object_points(ob, pts):
    """Writes character-coord positions back (object must have an identity transform)."""
    ob.data.vertices.foreach_set("co", to_blender(pts).ravel())
    ob.data.update()


def face_centers(ob):
    """(M, 3) face centers of a mesh object in character coords."""
    me = ob.data
    c = np.empty(len(me.polygons) * 3)
    me.polygons.foreach_get("center", c)
    return to_character(c.reshape(-1, 3))


def assign_material(ob, mat, mask):
    """Gives the faces where mask is True the material mat (added to the object if needed)."""
    me = ob.data
    if mat.name not in [m.name for m in me.materials if m]:
        me.materials.append(mat)
    index = [m.name if m else "" for m in me.materials].index(mat.name)
    idx = np.empty(len(me.polygons), dtype=np.int32)
    me.polygons.foreach_get("material_index", idx)
    idx[np.asarray(mask)] = index
    me.polygons.foreach_set("material_index", idx)
    me.update()
