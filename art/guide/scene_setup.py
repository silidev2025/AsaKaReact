"""Studio lighting, a floor and a camera for rendering the guide.

Run in Blender: scene_setup.build(). Everything goes in the "Studio"
collection, which the glTF export leaves out.
"""

import math

import bpy
from mathutils import Vector

import guidekit as gk


def area_light(col, name, location, target, power, size, color=(1.0, 1.0, 1.0)):
    gk.remove_object(name)
    data = bpy.data.lights.get(name) or bpy.data.lights.new(name, "AREA")
    data.energy = power
    data.size = size
    data.color = color
    ob = bpy.data.objects.new(name, data)
    col.objects.link(ob)
    ob.location = location
    direction = Vector(target) - Vector(location)
    ob.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    return ob


def build():
    scene = bpy.context.scene
    col = gk.collection("Studio")

    world = scene.world or bpy.data.worlds.new("World")
    scene.world = world
    world.use_nodes = True
    bg = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs["Color"].default_value = (0.42, 0.44, 0.47, 1.0)
    bg.inputs["Strength"].default_value = 0.45

    # Key from the front left of the camera, fill from the right, rim from behind.
    area_light(col, "KeyLight", (-1.6, -2.2, 2.6), (0, 0, 1.25), 260, 1.4, (1.0, 0.97, 0.93))
    area_light(col, "FillLight", (2.2, -1.8, 1.5), (0, 0, 1.1), 90, 2.0, (0.92, 0.96, 1.0))
    area_light(col, "RimLight", (0.6, 2.4, 2.4), (0, 0, 1.4), 220, 1.2)

    # A floor that fades into the background.
    gk.remove_object("Floor")
    floor_mat = gk.material("Floor", 0x8E9094, 0.85)
    floor = gk.mesh_object("Floor", [(-6, -6, 0), (6, -6, 0), (6, 6, 0), (-6, 6, 0)], [(0, 1, 2, 3)], col, floor_mat,
                           smooth=False)

    gk.remove_object("Camera")
    cam_data = bpy.data.cameras.get("Camera") or bpy.data.cameras.new("Camera")
    cam_data.lens = 70
    cam = bpy.data.objects.new("Camera", cam_data)
    col.objects.link(cam)
    scene.camera = cam
    place_camera("front")

    scene.render.resolution_x = 1200
    scene.render.resolution_y = 1800
    try:
        scene.view_settings.view_transform = "AgX"
    except TypeError:
        pass
    return floor


VIEWS = {"front": 0.0, "side": 90.0, "back": 180.0, "three_quarter": 35.0}


def place_camera(view, distance=5.2, height=0.95, target=(0, 0, 0.9)):
    """Points the camera at the guide from a named direction (degrees around from the front)."""
    cam = bpy.data.objects["Camera"]
    angle = math.radians(VIEWS[view] if isinstance(view, str) else view)
    # The guide faces -Y; the front view looks at it from -Y.
    cam.location = (distance * math.sin(angle), -distance * math.cos(angle), height)
    direction = Vector(target) - cam.location
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    return cam
