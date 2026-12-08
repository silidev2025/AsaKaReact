"""Builds the whole walking guide in Blender: body, clothes, rig, animations
and the studio for renders.

In Blender's Python console (or Text Editor):

    import sys
    sys.path.insert(0, r"<this folder>")
    import build_all
    build_all.build()          # fine meshes, about a minute
    build_all.build(fine=False)  # quicker preview

Then render.py makes the front/side/back pictures and export.py the .glb
the app loads.
"""

import sys

MODULES = ["guidekit", "build_head", "build_hair", "build_arms", "build_shirt", "build_accessories", "build_legs",
           "rig", "materials", "scene_setup", "render", "export"]


def reload():
    """Forgets the loaded build modules so the next import reads the files again."""
    for name in MODULES:
        sys.modules.pop(name, None)


def build(fine=True):
    import bpy

    import build_accessories
    import build_arms
    import build_hair
    import build_head
    import build_legs
    import build_shirt
    import guidekit as gk
    import materials
    import rig
    import scene_setup

    col = gk.collection("Guide")
    old_rig = bpy.data.objects.get(rig.RIG)
    if old_rig is not None:
        old_rig.animation_data_clear()
    for ob in list(col.objects):
        gk.remove_object(ob.name)
    step = 0.0012 if fine else 0.0016
    build_head.build(step)
    build_hair.build(step)
    build_arms.build(step)
    build_shirt.build()
    build_accessories.build()
    build_legs.build()
    parts = [ob for ob in col.objects if ob.type == "MESH"]
    rig.build(parts)
    materials.finish()
    scene_setup.build()
    return parts
