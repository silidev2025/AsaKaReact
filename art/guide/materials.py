"""Fine surface detail for the renders: skin pores, hair strands, fabric weave.

These are procedural bump nodes, which glTF can't carry: export.py unplugs
them while it writes the .glb, so the app gets the plain colors.
Run after the parts are built: materials.finish().
"""

import bpy

import guidekit as gk

# kind, scale (features per meter), bump strength, bump distance
DETAIL = {
    "Skin": ("noise", 900.0, 0.10, 0.0004),
    "Face": ("noise", 900.0, 0.14, 0.0004),
    "HairFade": ("strands", 600.0, 0.35, 0.0008),
    "BrowFade": ("strands", 1500.0, 0.25, 0.0004),
    "Shirt": ("weave", 1600.0, 0.10, 0.0003),
    "Trousers": ("noise", 2400.0, 0.08, 0.0003),
    "Tie": ("weave", 1000.0, 0.12, 0.0003),
    "Lanyard": ("weave", 1800.0, 0.15, 0.0002),
}


def add_bump(mat, kind, scale, strength, distance):
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    for n in [n for n in nodes if n.get("guide_detail")]:
        nodes.remove(n)
    coords = nodes.new("ShaderNodeTexCoord")
    if kind == "noise":
        tex = nodes.new("ShaderNodeTexNoise")
        tex.inputs["Scale"].default_value = scale
        tex.inputs["Detail"].default_value = 6.0
        height = tex.outputs["Fac"]
    elif kind == "strands":
        # Fine bands that run front to back across the top of the head.
        tex = nodes.new("ShaderNodeTexWave")
        tex.wave_type = "BANDS"
        tex.bands_direction = "X"
        tex.inputs["Scale"].default_value = scale
        tex.inputs["Distortion"].default_value = 6.0
        tex.inputs["Detail"].default_value = 4.0
        height = tex.outputs["Fac"]
    else:
        tex = nodes.new("ShaderNodeTexChecker")
        tex.inputs["Scale"].default_value = scale
        height = tex.outputs["Fac"]
    links.new(coords.outputs["Object"], tex.inputs["Vector"])
    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = strength
    bump.inputs["Distance"].default_value = distance
    links.new(height, bump.inputs["Height"])
    links.new(bump.outputs["Normal"], gk.socket(gk.bsdf_of(mat), "Normal"))
    for i, n in enumerate((coords, tex, bump)):
        n["guide_detail"] = True
        n.location = (-900 + 220 * i, -360)


def finish():
    for name, (kind, scale, strength, distance) in DETAIL.items():
        mat = bpy.data.materials.get(name)
        if mat is not None:
            add_bump(mat, kind, scale, strength, distance)


def unplug_details():
    """Removes the links from the detail nodes (for glTF export); returns what to plug back."""
    removed = []
    for mat in bpy.data.materials:
        if not mat.use_nodes:
            continue
        for link in list(mat.node_tree.links):
            if link.from_node.get("guide_detail") and link.to_node.type == "BSDF_PRINCIPLED":
                removed.append((mat, link.from_socket, link.to_socket))
                mat.node_tree.links.remove(link)
    return removed


def replug(removed):
    for mat, a, b in removed:
        mat.node_tree.links.new(a, b)
