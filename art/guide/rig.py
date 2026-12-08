"""The guide's skeleton, skin weights and animations.

Weights: Blender's automatic (bone heat) weights on a simple closed body made
of capsules, copied to every part from the nearest point of that body. Parts
that lie over each other (sleeve and arm, shirt and trousers, tie and shirt)
get the same weights and move together.

Animations (30 fps), made from the same motions as the code-built guide in
guideFigure.ts:
  Walk  1 s loop: legs swing, knees bend, arms swing against the legs,
        hips bob and turn, chest turns back.
  Idle  4 s loop: arms down, breathing, a slow small sway.
  Pose  1 frame: standing with the arms down, for the renders.
Run in Blender: rig.build(parts).
"""

import math

import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector
from mathutils.bvhtree import BVHTree

import build_legs
import guidekit as gk
from guidekit import V, sd_ellipsoid, sd_round_cone, smin

RIG = "GuideRig"
FPS = 30
WALK_FRAMES = 30
IDLE_FRAMES = 120


def arm(side, along):
    """A point `along` meters down the arm line (character coords)."""
    o, a, _, _ = gk.arm_frame(side)
    return tuple(o + a * along)


def foot(side, s, h):
    origin, forward, _ = build_legs.shoe_frame(side)
    return tuple(origin + s * forward + np.array([0.0, h, 0.0]))


def bone_list():
    bones = [
        ("hips", (0, 0.930, -0.005), (0, 1.050, -0.005), None),
        ("spine", (0, 1.050, -0.005), (0, 1.220, -0.002), "hips"),
        ("chest", (0, 1.220, -0.002), (0, 1.430, -0.012), "spine"),
        ("neck", (0, 1.450, -0.018), (0, 1.575, -0.012), "chest"),
        ("head", (0, 1.575, -0.012), (0, 1.760, -0.010), "neck"),
    ]
    for tag, s in (("L", 1), ("R", -1)):
        bones += [
            (f"shoulder.{tag}", (s * 0.030, 1.425, -0.012), (s * 0.160, 1.405, -0.006), "chest"),
            (f"upper_arm.{tag}", arm(s, 0.0), arm(s, 0.295), f"shoulder.{tag}"),
            (f"forearm.{tag}", arm(s, 0.295), arm(s, 0.549), f"upper_arm.{tag}"),
            (f"hand.{tag}", arm(s, 0.549), arm(s, 0.660), f"forearm.{tag}"),
            (f"thigh.{tag}", (s * 0.088, 0.900, -0.005), (s * 0.095, 0.480, 0.000), "hips"),
            (f"shin.{tag}", (s * 0.095, 0.480, 0.000), foot(s, -0.010, 0.085), f"thigh.{tag}"),
            (f"foot.{tag}", foot(s, -0.010, 0.085), foot(s, 0.125, 0.022), f"shin.{tag}"),
            (f"toe.{tag}", foot(s, 0.125, 0.022), foot(s, 0.205, 0.020), f"foot.{tag}"),
        ]
    return bones


def build_armature(col):
    gk.remove_object(RIG)
    data = bpy.data.armatures.get(RIG)
    if data is not None:
        bpy.data.armatures.remove(data)
    data = bpy.data.armatures.new(RIG)
    rig = bpy.data.objects.new(RIG, data)
    col.objects.link(rig)
    data.display_type = "STICK"
    view_layer = bpy.context.view_layer
    for ob in bpy.context.selected_objects:
        ob.select_set(False)
    view_layer.objects.active = rig
    rig.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    edit = {}
    for name, head, tail, parent in bone_list():
        b = data.edit_bones.new(name)
        b.head = V(*head)
        b.tail = V(*tail)
        b.roll = 0.0
        if parent:
            b.parent = edit[parent]
            b.use_connect = (Vector(b.parent.tail) - Vector(b.head)).length < 1e-4
        edit[name] = b
    bpy.ops.object.mode_set(mode="OBJECT")
    for pb in rig.pose.bones:
        pb.rotation_mode = "QUATERNION"
    return rig


def proxy_sdf(X, U, F):
    """A plain closed body around the bones, only used to work out the weights."""
    d = sd_ellipsoid(X, U, F, (0, 1.300, 0.005), (0.158, 0.175, 0.112))
    d = smin(d, sd_ellipsoid(X, U, F, (0, 1.070, 0.005), (0.148, 0.170, 0.106)), 0.03)
    d = smin(d, sd_ellipsoid(X, U, F, (0, 0.890, -0.005), (0.158, 0.120, 0.108)), 0.03)
    d = smin(d, sd_round_cone(X, U, F, (0, 1.420, -0.020), (0, 1.585, -0.012), 0.058, 0.054), 0.02)
    d = smin(d, sd_ellipsoid(X, U, F, (0, 1.650, 0.002), (0.078, 0.108, 0.102)), 0.02)
    for s in (1, -1):
        d = smin(d, sd_round_cone(X, U, F, arm(s, 0.0), arm(s, 0.295), 0.052, 0.040), 0.02)
        d = smin(d, sd_round_cone(X, U, F, arm(s, 0.295), arm(s, 0.549), 0.040, 0.026), 0.01)
        d = smin(d, sd_round_cone(X, U, F, arm(s, 0.549), arm(s, 0.720), 0.030, 0.020), 0.01)
        d = smin(d, sd_round_cone(X, U, F, (s * 0.090, 0.880, -0.005), (s * 0.095, 0.480, 0.0), 0.085, 0.064), 0.02)
        d = smin(d, sd_round_cone(X, U, F, (s * 0.095, 0.480, 0.0), foot(s, -0.010, 0.085), 0.064, 0.046), 0.01)
        d = smin(d, sd_round_cone(X, U, F, foot(s, -0.050, 0.040), foot(s, 0.190, 0.030), 0.040, 0.032), 0.02)
    return d


def build_proxy(col):
    verts, faces = gk.surface_nets(proxy_sdf, (-0.45, -0.02, -0.16), (0.45, 1.80, 0.26), 0.008)
    verts, faces = gk.components(verts, faces)
    verts = gk.taubin(verts, faces, 4)
    return gk.nets_object("WeightProxy", verts, faces, col)


def auto_weights(rig, proxy):
    for ob in bpy.context.selected_objects:
        ob.select_set(False)
    proxy.select_set(True)
    rig.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.parent_set(type="ARMATURE_AUTO")
    proxy.select_set(False)


def proxy_weights(proxy, bone_names):
    """(vertex count, bone count) weights of the proxy."""
    me = proxy.data
    index = {g.index: bone_names.index(g.name) for g in proxy.vertex_groups if g.name in bone_names}
    W = np.zeros((len(me.vertices), len(bone_names)))
    for v in me.vertices:
        for g in v.groups:
            if g.group in index:
                W[v.index, index[g.group]] = g.weight
    total = W.sum(axis=1, keepdims=True)
    return W / np.maximum(total, 1e-9)


class Proxy:
    """The proxy body's surface and weights, for looking up the nearest point."""

    def __init__(self, ob, W):
        self.points = np.array([tuple(v.co) for v in ob.data.vertices])
        self.polys = np.array([list(p.vertices) for p in ob.data.polygons], dtype=np.int64)
        self.tree = BVHTree.FromPolygons([Vector(p) for p in self.points], self.polys.tolist())
        self.W = W


def transfer_weights(proxy, bone_names, ob, rig, rigid=None):
    """Gives ob the proxy's weights at its nearest point (or one bone for all of it: rigid),
    at most 4 bones per vertex, and an Armature modifier."""
    ob.vertex_groups.clear()
    groups = [ob.vertex_groups.new(name=name) for name in bone_names]
    me = ob.data
    n = len(me.vertices)
    if rigid:
        groups[bone_names.index(rigid)].add(list(range(n)), 1.0, "REPLACE")
    else:
        co = np.empty(n * 3)
        me.vertices.foreach_get("co", co)
        mw = np.array(ob.matrix_world)
        co = co.reshape(-1, 3) @ mw[:3, :3].T + mw[:3, 3]
        locs = np.empty((n, 3))
        faces = np.empty(n, dtype=np.int64)
        find = proxy.tree.find_nearest
        for i in range(n):
            loc, _, f, _ = find(Vector(co[i]))
            locs[i] = loc
            faces[i] = f
        weights = np.zeros((n, len(bone_names)))
        for start in range(0, n, 40000):
            part = slice(start, start + 40000)
            corners = proxy.polys[faces[part]]
            d = np.linalg.norm(proxy.points[corners] - locs[part, None, :], axis=2)
            k = 1.0 / np.maximum(d, 1e-6) ** 2
            k /= k.sum(axis=1, keepdims=True)
            weights[part] = np.einsum("mc,mcb->mb", k, proxy.W[corners])
        drop = np.argsort(weights, axis=1)[:, :-4]
        np.put_along_axis(weights, drop, 0.0, axis=1)
        weights /= np.maximum(weights.sum(axis=1, keepdims=True), 1e-9)
        levels = np.round(weights * 255).astype(np.int32)
        for b, group in enumerate(groups):
            column = levels[:, b]
            for level in np.unique(column[column > 0]):
                group.add(np.nonzero(column == level)[0].tolist(), level / 255.0, "REPLACE")
    for m in list(ob.modifiers):
        if m.type == "ARMATURE":
            ob.modifiers.remove(m)
    mod = ob.modifiers.new("Armature", "ARMATURE")
    mod.object = rig
    ob.parent = rig
    ob.matrix_parent_inverse = rig.matrix_world.inverted()


# Parts that move with one bone only.
RIGID = {"Watch": "forearm.L", "WatchGlass": "forearm.L", "EyeL": "head", "EyeR": "head", "IDCard": "spine",
         "CardClip": "spine", "CardSwivel": "spine"}


def skin(rig, parts, col):
    body = build_proxy(col)
    auto_weights(rig, body)
    names = [b.name for b in rig.data.bones]
    proxy = Proxy(body, proxy_weights(body, names))
    for ob in parts:
        transfer_weights(proxy, names, ob, rig, RIGID.get(ob.name))
    gk.remove_object(body.name)


# ---------- Posing ----------

AXIS = {"x": Vector((1, 0, 0)), "back": Vector((0, 1, 0)), "up": Vector((0, 0, 1))}


def rotation(*turns):
    """A rotation from (axis, degrees) turns in Blender space; axes: x (person's left), back, up."""
    q = Quaternion()
    for axis, degrees in turns:
        q = Quaternion(AXIS[axis], math.radians(degrees)) @ q
    return q


def set_bone(rig, name, q_world, location=None):
    """Sets a pose bone's rotation from an armature-space rotation about its head."""
    rest = rig.data.bones[name].matrix_local.to_quaternion()
    pb = rig.pose.bones[name]
    pb.rotation_quaternion = rest.inverted() @ q_world @ rest
    if location is not None:
        # Armature-space offset to the bone's local space.
        pb.location = rest.inverted() @ Vector(location)


def clear_pose(rig):
    for pb in rig.pose.bones:
        pb.rotation_quaternion = Quaternion()
        pb.location = Vector()
        pb.scale = Vector((1, 1, 1))


ARMS_DOWN = 10.0  # degrees from the A-pose toward the body


def walk_pose(rig, phase, amount=1.0):
    """The walk at phase (radians, one step of each leg per 2 pi). Matches guideFigure.ts."""
    clear_pose(rig)
    s = math.sin(phase)
    bob = 0.012 * (1 - math.cos(2 * phase)) / 2
    set_bone(rig, "hips", rotation(("up", 4.0 * s * amount), ("back", 2.0 * math.cos(phase) * amount)),
             (0.008 * s * amount, 0.0, -bob * amount))
    # For a bone pointing up, + about x leans it forward; for one pointing down,
    # + about x swings it back.
    set_bone(rig, "spine", rotation(("x", 2.0 * amount), ("up", -3.0 * s * amount)))
    set_bone(rig, "chest", rotation(("up", -4.0 * s * amount)))
    set_bone(rig, "neck", rotation(("up", 3.5 * s * amount), ("x", -1.5 * amount)))
    for tag, side, leg_phase in (("L", 1, phase), ("R", -1, phase + math.pi)):
        swing = math.degrees(math.radians(22) * math.sin(leg_phase) * amount)  # + forward
        knee = math.degrees(amount * (0.08 + 0.85 * max(0.0, -math.cos(leg_phase + 0.4))))  # + bent
        set_bone(rig, f"thigh.{tag}", rotation(("x", -swing)))
        set_bone(rig, f"shin.{tag}", rotation(("x", knee)))
        # The shin points (knee - swing) degrees back; turning the foot most of
        # that way back keeps it close to level.
        set_bone(rig, f"foot.{tag}", rotation(("x", (swing - knee) * 0.8)))
        arm_phase = leg_phase + math.pi  # each arm swings with the other leg
        arm_swing = 16.0 * math.sin(arm_phase) * amount
        set_bone(rig, f"upper_arm.{tag}", rotation(("back", side * ARMS_DOWN), ("x", -arm_swing)))
        bend = 10.0 + 14.0 * max(0.0, math.sin(arm_phase)) * amount
        set_bone(rig, f"forearm.{tag}", rotation(("x", -bend)))


def idle_pose(rig, t):
    """Standing: arms down, breathing (t in seconds, 4 s loop)."""
    clear_pose(rig)
    breath = math.sin(2 * math.pi * t / 4.0)
    sway = math.sin(2 * math.pi * t / 4.0 + 0.6)
    set_bone(rig, "hips", rotation(("back", 0.6 * sway)), (0.003 * sway, 0.0, 0.0))
    set_bone(rig, "spine", rotation(("x", -0.6 * breath)))
    set_bone(rig, "chest", rotation(("x", -0.8 * breath)))
    set_bone(rig, "neck", rotation(("x", 0.6 * breath), ("up", 1.5 * math.sin(2 * math.pi * t / 4.0 + 1.3))))
    for tag, side in (("L", 1), ("R", -1)):
        set_bone(rig, f"shoulder.{tag}", rotation(("back", -side * 0.8 * breath)))
        set_bone(rig, f"upper_arm.{tag}", rotation(("back", side * ARMS_DOWN), ("x", -2.0)))
        set_bone(rig, f"forearm.{tag}", rotation(("x", -7.0)))
        set_bone(rig, f"thigh.{tag}", rotation(("back", side * 0.6 * sway)))


def key_all(rig, frame):
    for pb in rig.pose.bones:
        pb.keyframe_insert("rotation_quaternion", frame=frame)
        if pb.name == "hips":
            pb.keyframe_insert("location", frame=frame)


def new_action(rig, name):
    old = bpy.data.actions.get(name)
    if old is not None:
        bpy.data.actions.remove(old)
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    rig.animation_data_create()
    rig.animation_data.action = act
    return act


def make_actions(rig):
    scene = bpy.context.scene
    scene.render.fps = FPS
    new_action(rig, "Walk")
    for f in range(WALK_FRAMES + 1):
        walk_pose(rig, 2 * math.pi * f / WALK_FRAMES)
        key_all(rig, f)
    new_action(rig, "Idle")
    for f in range(0, IDLE_FRAMES + 1, 4):
        idle_pose(rig, f / FPS)
        key_all(rig, f)
    new_action(rig, "Pose")
    idle_pose(rig, 0.0)
    key_all(rig, 0)
    rig.animation_data.action = bpy.data.actions["Pose"]
    scene.frame_set(0)


def build(parts):
    col = gk.collection("Guide")
    rig = build_armature(col)
    skin(rig, parts, col)
    make_actions(rig)
    return rig
