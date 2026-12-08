"""Exports the guide for the app: public/models/guide.glb.

The app shows the guide small, so it gets a lighter copy of every part
(decimated to about BUDGET triangles each), skinned to GuideRig, with the
Walk and Idle animations. The procedural bump detail (materials.py) is
unplugged while the file is written, since glTF can't carry it.
Run after build_all.build(). In Blender:

    import export
    export.export()
"""

import os

import bpy

import guidekit as gk
import materials
import rig

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, "..", "..", "public", "models", "guide.glb"))

# Triangles per part in the exported copy; parts not listed keep DEFAULT_BUDGET.
BUDGET = {
    "Head": 5000, "Hair": 2000, "Brows": 300, "Lashes": 200, "EyeL": 400, "EyeR": 400,
    "ArmL": 2200, "ArmR": 2200, "Watch": 400,
    "Shirt": 3800, "CollarBand": 400, "CollarLeaf": 600, "Placket": 240, "Buttons": 240, "ChestStripe": 400,
    "Tie": 400, "Lanyard": 400,
    "Trousers": 2400, "ShoeL": 1200, "ShoeR": 1200,
}
DEFAULT_BUDGET = 120


def triangles(ob):
    return sum(len(p.vertices) - 2 for p in ob.data.polygons)


def light_copy(ob, col, armature):
    """A copy of a part, decimated to its budget, skinned like the original."""
    copy = ob.copy()
    copy.data = ob.data.copy()
    copy.name = ob.name + "_lod"
    col.objects.link(copy)
    tris = triangles(copy)
    ratio = min(1.0, BUDGET.get(ob.name, DEFAULT_BUDGET) / max(tris, 1))
    if ratio < 0.999:
        # Decimate before the Armature modifier, on the mesh at rest; vertex groups
        # and color attributes are carried over.
        dec = copy.modifiers.new("Decimate", "DECIMATE")
        dec.decimate_type = "COLLAPSE"
        dec.ratio = ratio
        dec.use_collapse_triangulate = True
        with bpy.context.temp_override(object=copy, active_object=copy):
            bpy.ops.object.modifier_move_to_index(modifier=dec.name, index=0)
            bpy.ops.object.modifier_apply(modifier=dec.name)
    for mod in copy.modifiers:
        if mod.type == "ARMATURE":
            mod.object = armature
    return copy, tris, triangles(copy)


def export(path=OUT):
    scene = bpy.context.scene
    armature = bpy.data.objects[rig.RIG]
    guide = bpy.data.collections["Guide"]
    parts = [ob for ob in guide.objects if ob.type == "MESH"]

    # Export from the rest of the scene's state: the standing pose, frame 0.
    armature.animation_data.action = bpy.data.actions["Pose"]
    scene.frame_set(0)

    col = gk.collection("GuideExport")
    copies, before, after = [], 0, 0
    removed = []
    try:
        for ob in parts:
            copy, a, b = light_copy(ob, col, armature)
            copies.append(copy)
            before += a
            after += b
        print(f"triangles: {before} -> {after}")

        # Every action of the rig becomes a clip in the file (Walk, Idle, and the
        # one-frame Pose); the app picks Walk and Idle by name.
        armature.animation_data.action = None
        removed = materials.unplug_details()
        bpy.ops.object.select_all(action="DESELECT")
        armature.select_set(True)
        for c in copies:
            c.select_set(True)
        bpy.context.view_layer.objects.active = armature
        os.makedirs(os.path.dirname(path), exist_ok=True)
        options = dict(
            filepath=path,
            export_format="GLB",
            use_selection=True,
            export_apply=False,
            export_yup=True,
            export_texcoords=True,
            export_normals=True,
            export_tangents=False,
            export_materials="EXPORT",
            export_cameras=False,
            export_lights=False,
            export_extras=False,
            export_skins=True,
            export_influence_nb=4,
            export_all_influences=False,
            export_def_bones=True,
            export_morph=False,
            export_animations=True,
            export_animation_mode="ACTIONS",
            export_force_sampling=True,
            export_frame_step=1,
            export_optimize_animation_size=True,
            export_reset_pose_bones=True,
            export_draco_mesh_compression_enable=False,
            export_vertex_color="MATERIAL",
        )
        known = bpy.ops.export_scene.gltf.get_rna_type().properties.keys()
        skipped = [k for k in options if k not in known]
        bpy.ops.export_scene.gltf(**{k: v for k, v in options.items() if k in known})
        if skipped:
            print("options this Blender doesn't have:", skipped)
    finally:
        materials.replug(removed)
        for c in copies:
            data = c.data
            bpy.data.objects.remove(c, do_unlink=True)
            if data.users == 0:
                bpy.data.meshes.remove(data)
        bpy.data.collections.remove(col)
        armature.animation_data.action = bpy.data.actions["Pose"]
    size = os.path.getsize(path)
    print(f"wrote {path} ({size / 1024:.0f} KB)")
    return path
