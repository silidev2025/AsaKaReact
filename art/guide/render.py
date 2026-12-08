"""Renders the guide standing (the "Pose" action): front, side, back and
three-quarter full-body pictures and a close-up of the face, into
art/guide/renders/. Run build_all.build() first. In Blender:

    import render
    render.render_all()
"""

import math
import os

import bpy
from mathutils import Vector

import guidekit as gk
import scene_setup

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "renders")


def backdrop(col):
    """A floor that curves up into a wall behind the guide, so there's no horizon line."""
    gk.remove_object("Backdrop")
    gk.remove_object("Floor")
    verts, faces = [], []
    profile = [(-6.0, 0.0), (1.5, 0.0)]
    for k in range(1, 13):
        a = math.radians(90 * k / 12)
        profile.append((1.5 + 1.6 * math.sin(a), 1.6 * (1 - math.cos(a))))
    profile.append((3.1, 8.0))
    for y, z in profile:
        verts.append((-8.0, y, z))
        verts.append((8.0, y, z))
    for i in range(len(profile) - 1):
        faces.append((2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2))
    mat = gk.material("Backdrop", 0x9DA1A7, 0.9)
    ob = gk.mesh_object("Backdrop", verts, faces, col, mat, smooth=True, recalc=False)
    return ob


def setup(samples=96):
    scene = bpy.context.scene
    col = gk.collection("Studio")
    backdrop(col)
    rig = bpy.data.objects["GuideRig"]
    rig.animation_data.action = bpy.data.actions["Pose"]
    scene.frame_set(0)
    try:
        scene.eevee.taa_render_samples = samples
    except AttributeError:
        pass
    for attr, value in (("use_shadows", True), ("use_raytracing", True)):
        if hasattr(scene.eevee, attr):
            setattr(scene.eevee, attr, value)
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast" if "AgX - Medium High Contrast" in [
        i.identifier for i in bpy.types.ColorManagedViewSettings.bl_rna.properties["look"].enum_items] else "None"
    scene.render.image_settings.file_format = "PNG"
    scene.render.film_transparent = False


def shot(name, angle, distance=4.25, height=0.93, target=(0, 0, 0.89), lens=70, size=(1200, 1800), write=True):
    """Points the camera (angle: degrees around from the front) and renders to renders/<name>.png."""
    scene = bpy.context.scene
    cam = bpy.data.objects["Camera"]
    cam.data.lens = lens
    scene.render.resolution_x, scene.render.resolution_y = size
    a = math.radians(angle)
    cam.location = (distance * math.sin(a), -distance * math.cos(a), height)
    cam.rotation_euler = (Vector(target) - cam.location).to_track_quat("-Z", "Y").to_euler()
    # Keep the backdrop and the lights behind/around the guide as seen from the camera.
    back = bpy.data.objects["Backdrop"]
    back.rotation_euler = (0.0, 0.0, a)
    for light in ("KeyLight", "FillLight", "RimLight"):
        ob = bpy.data.objects[light]
        base = ob.get("base_location")
        if base is None:
            ob["base_location"] = list(ob.location)
            base = ob["base_location"]
        loc = Vector(base)
        ob.location = (loc.x * math.cos(a) - loc.y * math.sin(a), loc.x * math.sin(a) + loc.y * math.cos(a), loc.z)
        ob.rotation_euler = (Vector((0, 0, 1.2)) - ob.location).to_track_quat("-Z", "Y").to_euler()
    os.makedirs(OUT, exist_ok=True)
    scene.render.filepath = os.path.join(OUT, f"{name}.png")
    if write:
        bpy.ops.render.render(write_still=True)
    return scene.render.filepath


FACE = dict(distance=0.95, height=1.66, target=(0, 0, 1.635), lens=85, size=(1200, 1200))


def render_all(samples=96):
    setup(samples)
    paths = [
        shot("guide_front", 0),
        shot("guide_side", 90),
        shot("guide_back", 180),
        shot("guide_three_quarter", -35),
        shot("guide_face", -12, **FACE),
    ]
    shot("guide_front", 0, write=False)  # leave the camera at the front view
    return paths
