"""Builds and renders the 1950s console-television plates used by the promo's opening and closing shots.

Run headless:
  blender -b --factory-startup -P build_tv_scene.py -- --assets <dir> --out <dir> \
      --passes off,spill,matte,reflection --width 3840 --samples 512 [--lens 85] [--suffix _tele]

`--assets` is the folder filled by fetch_assets.mjs (CC0 Poly Haven files, see ASSETS.md).
Each pass writes one image; `plate<suffix>.json` holds the screen rectangle in pixels.
The television, side table, lamp, antenna, outlet and room are modelled here; only textures,
the books and the HDRI are downloaded assets.
"""
import bpy, bmesh, sys, os, math, json, time
from mathutils import Vector, Matrix
from bpy_extras.object_utils import world_to_camera_view

# ---------------------------------------------------------------- arguments
def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    opts = {"assets": None, "out": None, "passes": "off", "width": "1280", "samples": "64",
            "lens": "85", "suffix": "", "badge": "CRONISTA", "hdri_rot": "200", "exposure": "0.0",
            "screen_frac": "0.30"}
    i = 0
    while i < len(argv):
        key = argv[i].lstrip("-")
        opts[key] = argv[i + 1]
        i += 2
    return opts

OPT = parse_args()
ASSETS = OPT["assets"]
OUT = OPT["out"]
WIDTH = int(OPT["width"])
HEIGHT = WIDTH * 9 // 16
SAMPLES = int(OPT["samples"])
LENS = float(OPT["lens"])
SUFFIX = OPT["suffix"]
os.makedirs(OUT, exist_ok=True)

# ---------------------------------------------------------------- dimensions (metres)
SCR_H = 0.28125                   # visible glass height
SCR_W = SCR_H * 16.0 / 9.0 * 1.0052  # 16:9 as seen by the camera: the side lips sit deeper than the top and
                                  # bottom ones on the spherical tube, so perspective narrows them slightly
SCR_R = 0.036                     # corner radius of the visible glass
GLASS_R = 1.10                    # radius of the spherical tube face
GLASS_YC = 0.026                  # depth of the glass centre behind the cabinet front
MASK_GROW = 0.042                 # width of the sloped mask around the glass
CAB_X0, CAB_X1 = -0.38, 0.64      # cabinet left / right (screen centre is x = 0)
CAB_D = 0.46
LEG_H = 0.16
CAB_H = 0.56
CAB_Z0, CAB_Z1 = LEG_H, LEG_H + CAB_H
SCR_CZ = (CAB_Z0 + CAB_Z1) / 2.0  # screen centre height
FRAME_T = 0.024                   # thickness of the cabinet's front frame
RECESS = 0.012                    # how far the front panel sits behind the frame
WALL_Y = CAB_D + 0.04
SCREEN_FRAC = float(OPT["screen_frac"])  # screen width as a fraction of frame width at --lens 85

def sag(x, z):
    """Depth of the tube face behind its centre at (x, z) measured from the screen centre."""
    return GLASS_R - math.sqrt(max(GLASS_R * GLASS_R - x * x - z * z, 1e-9))

# ---------------------------------------------------------------- scene reset
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
COL = scene.collection

def link(obj):
    COL.objects.link(obj)
    return obj

def new_mesh_obj(name, bm, mats=()):
    me = bpy.data.meshes.new(name)
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    for m in mats:
        me.materials.append(m)
    for p in me.polygons:
        p.use_smooth = True
    return link(bpy.data.objects.new(name, me))

def hard_surface(obj, bevel=0.003, segments=3, angle=30):
    if bevel > 0:
        b = obj.modifiers.new("Bevel", "BEVEL")
        b.width = bevel
        b.segments = segments
        b.limit_method = 'ANGLE'
        b.angle_limit = math.radians(angle)
        b.miter_outer = 'MITER_ARC'
        b.harden_normals = False
    w = obj.modifiers.new("WeightedNormal", "WEIGHTED_NORMAL")
    w.keep_sharp = False
    w.weight = 60
    return obj

def mark_sharp(obj, angle=35):
    """Smooth shading with hard creases above `angle` degrees (no bevel)."""
    me = obj.data
    bm = bmesh.new()
    bm.from_mesh(me)
    lim = math.radians(angle)
    for e in bm.edges:
        if len(e.link_faces) == 2:
            e.smooth = e.calc_face_angle(0.0) < lim
    bm.to_mesh(me)
    bm.free()

# ---------------------------------------------------------------- materials
def tex_image(path, colorspace="sRGB"):
    img = bpy.data.images.load(path, check_existing=True)
    img.colorspace_settings.name = colorspace
    return img

def new_mat(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    return m, nt, bsdf

def set_in(bsdf, **kw):
    for k, v in kw.items():
        bsdf.inputs[k.replace("_", " ")].default_value = v

def box_tex(nt, path, scale, colorspace="sRGB", rot=(0, 0, 0), blend=0.25):
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (scale, scale, scale)
    mp.inputs["Rotation"].default_value = rot
    im = nt.nodes.new("ShaderNodeTexImage")
    im.image = tex_image(path, colorspace)
    im.projection = 'BOX'
    im.projection_blend = blend
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
    nt.links.new(mp.outputs["Vector"], im.inputs["Vector"])
    return im

def noise(nt, scale, detail=6.0, rough=0.6):
    tc = nt.nodes.new("ShaderNodeTexCoord")
    n = nt.nodes.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value = scale
    n.inputs["Detail"].default_value = detail
    n.inputs["Roughness"].default_value = rough
    nt.links.new(tc.outputs["Object"], n.inputs["Vector"])
    return n

def ramp(nt, src, lo, hi, v0, v1):
    r = nt.nodes.new("ShaderNodeMapRange")
    r.inputs["From Min"].default_value = lo
    r.inputs["From Max"].default_value = hi
    r.inputs["To Min"].default_value = v0
    r.inputs["To Max"].default_value = v1
    nt.links.new(src, r.inputs["Value"])
    return r.outputs["Result"]

def T(*parts):
    return os.path.join(ASSETS, *parts)

def mat_walnut(name, tint, coat=0.55, tex_scale=0.9, rot=(0, 0, 0)):
    m, nt, b = new_mat(name)
    im = box_tex(nt, T("black_walnut_veneer_02", "black_walnut_veneer_02_Diffuse.jpg"), tex_scale, rot=rot)
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = 'RGBA'
    mix.blend_type = 'MULTIPLY'
    mix.inputs["Factor"].default_value = 1.0
    mix.inputs["B"].default_value = (*tint, 1.0)
    nt.links.new(im.outputs["Color"], mix.inputs["A"])
    nt.links.new(mix.outputs["Result"], b.inputs["Base Color"])
    rg = box_tex(nt, T("black_walnut_veneer_02", "black_walnut_veneer_02_Rough.jpg"), tex_scale, "Non-Color", rot=rot)
    nt.links.new(ramp(nt, rg.outputs["Color"], 0.0, 1.0, 0.28, 0.5), b.inputs["Roughness"])
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.12
    bump.inputs["Distance"].default_value = 0.0006
    nt.links.new(im.outputs["Color"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])
    # aged lacquer: a clear coat whose gloss is broken up by handling marks
    smudge = noise(nt, 9.0, 8.0, 0.7)
    nt.links.new(ramp(nt, smudge.outputs["Fac"], 0.3, 0.75, 0.07, 0.22), b.inputs["Coat Roughness"])
    set_in(b, Coat_Weight=coat, Coat_IOR=1.5)
    return m

def mat_plain(name, color, rough=0.5, metallic=0.0, coat=0.0, rough_var=0.0, var_scale=40.0):
    m, nt, b = new_mat(name)
    set_in(b, Base_Color=(*color, 1.0), Roughness=rough, Metallic=metallic, Coat_Weight=coat)
    if rough_var > 0:
        n = noise(nt, var_scale, 6.0, 0.65)
        nt.links.new(ramp(nt, n.outputs["Fac"], 0.3, 0.75, max(rough - rough_var, 0.02), rough + rough_var),
                     b.inputs["Roughness"])
    return m

MATS = {}

def build_materials():
    MATS["walnut"] = mat_walnut("walnut", (0.62, 0.40, 0.27))
    MATS["walnut_panel"] = mat_walnut("walnut_panel", (0.40, 0.25, 0.17), coat=0.4, tex_scale=1.3)
    MATS["walnut_leg"] = mat_walnut("walnut_leg", (0.50, 0.31, 0.20), tex_scale=2.0, rot=(0, math.radians(90), 0))
    MATS["brass"] = mat_plain("brass", (0.78, 0.57, 0.26), rough=0.24, metallic=1.0, rough_var=0.09, var_scale=60)
    MATS["mask"] = mat_plain("mask", (0.36, 0.30, 0.20), rough=0.46, metallic=0.25, rough_var=0.06, var_scale=220)
    MATS["bronze"] = mat_plain("bronze", (0.075, 0.058, 0.040), rough=0.5, metallic=0.3, rough_var=0.08, var_scale=150)
    MATS["bakelite"] = mat_plain("bakelite", (0.035, 0.022, 0.016), rough=0.22, coat=0.3, rough_var=0.08, var_scale=90)
    MATS["ivory"] = mat_plain("ivory", (0.72, 0.66, 0.52), rough=0.38, rough_var=0.08)
    MATS["chrome"] = mat_plain("chrome", (0.86, 0.86, 0.87), rough=0.12, metallic=1.0, rough_var=0.05, var_scale=120)
    MATS["enamel"] = mat_plain("enamel", (0.012, 0.011, 0.010), rough=0.35)
    MATS["rubber"] = mat_plain("rubber", (0.02, 0.018, 0.016), rough=0.55)
    MATS["ceramic"] = mat_plain("ceramic", (0.085, 0.105, 0.095), rough=0.14, coat=0.7, rough_var=0.05, var_scale=30)
    MATS["baseboard"] = mat_plain("baseboard", (0.42, 0.39, 0.32), rough=0.4, rough_var=0.08, var_scale=25)

    # pilot jewel: dark red glass, unlit
    m, nt, b = new_mat("jewel")
    set_in(b, Base_Color=(0.25, 0.012, 0.01, 1.0), Roughness=0.08, Transmission_Weight=0.6, IOR=1.5)
    MATS["jewel"] = m

    # speaker cloth: warm woven fabric with a faint gold thread
    m, nt, b = new_mat("cloth")
    im = box_tex(nt, T("rough_linen", "rough_linen_Diffuse.jpg"), 9.0)
    bw = nt.nodes.new("ShaderNodeRGBToBW")
    nt.links.new(im.outputs["Color"], bw.inputs["Color"])
    cr = nt.nodes.new("ShaderNodeValToRGB")
    cr.color_ramp.elements[0].position = 0.15
    cr.color_ramp.elements[0].color = (0.085, 0.058, 0.032, 1)
    cr.color_ramp.elements[1].position = 0.85
    cr.color_ramp.elements[1].color = (0.52, 0.40, 0.22, 1)
    nt.links.new(bw.outputs["Val"], cr.inputs["Fac"])
    nt.links.new(cr.outputs["Color"], b.inputs["Base Color"])
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.9
    bump.inputs["Distance"].default_value = 0.0012
    nt.links.new(bw.outputs["Val"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])
    set_in(b, Roughness=0.85, Sheen_Weight=0.35, Sheen_Roughness=0.5)
    MATS["cloth"] = m

    # lamp shade: linen that glows from the bulb behind it
    m, nt, b = new_mat("shade")
    im = box_tex(nt, T("rough_linen", "rough_linen_Diffuse.jpg"), 7.0)
    bw = nt.nodes.new("ShaderNodeRGBToBW")
    nt.links.new(im.outputs["Color"], bw.inputs["Color"])
    cr = nt.nodes.new("ShaderNodeValToRGB")
    cr.color_ramp.elements[0].color = (0.42, 0.33, 0.20, 1)
    cr.color_ramp.elements[1].color = (0.80, 0.70, 0.52, 1)
    nt.links.new(bw.outputs["Val"], cr.inputs["Fac"])
    nt.links.new(cr.outputs["Color"], b.inputs["Base Color"])
    em = nt.nodes.new("ShaderNodeValToRGB")
    em.color_ramp.elements[0].color = (0.80, 0.30, 0.07, 1)
    em.color_ramp.elements[1].color = (1.0, 0.50, 0.17, 1)
    nt.links.new(bw.outputs["Val"], em.inputs["Fac"])
    # hotter band where the bulb sits, cooler toward the rims
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(tc.outputs["Generated"], sep.inputs["Vector"])
    hot = nt.nodes.new("ShaderNodeMath")
    hot.operation = 'SUBTRACT'
    hot.inputs[1].default_value = 0.42
    nt.links.new(sep.outputs["Z"], hot.inputs[0])
    absn = nt.nodes.new("ShaderNodeMath")
    absn.operation = 'ABSOLUTE'
    nt.links.new(hot.outputs[0], absn.inputs[0])
    fall = ramp(nt, absn.outputs[0], 0.0, 0.6, 1.0, 0.35)
    mul = nt.nodes.new("ShaderNodeMath")
    mul.operation = 'MULTIPLY'
    mul.name = "shade_emission_strength"
    mul.inputs[1].default_value = 1.3
    nt.links.new(fall, mul.inputs[0])
    nt.links.new(em.outputs["Color"], b.inputs["Emission Color"])
    nt.links.new(mul.outputs[0], b.inputs["Emission Strength"])
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.5
    bump.inputs["Distance"].default_value = 0.001
    nt.links.new(bw.outputs["Val"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])
    set_in(b, Roughness=0.9)
    MATS["shade"] = m

    # wall: old painted plaster, a muted warm grey-green
    m, nt, b = new_mat("wall")
    im = box_tex(nt, T("beige_wall_001", "beige_wall_001_Diffuse.jpg"), 0.55)
    bw = nt.nodes.new("ShaderNodeRGBToBW")
    nt.links.new(im.outputs["Color"], bw.inputs["Color"])
    big = noise(nt, 1.3, 5.0, 0.6)
    mixv = nt.nodes.new("ShaderNodeMath")
    mixv.operation = 'MULTIPLY'
    nt.links.new(ramp(nt, bw.outputs["Val"], 0.25, 0.85, 0.75, 1.05), mixv.inputs[0])
    nt.links.new(ramp(nt, big.outputs["Fac"], 0.3, 0.7, 0.86, 1.06), mixv.inputs[1])
    col = nt.nodes.new("ShaderNodeMix")
    col.data_type = 'RGBA'
    col.blend_type = 'MULTIPLY'
    col.inputs["Factor"].default_value = 1.0
    col.inputs["A"].default_value = (0.30, 0.31, 0.25, 1.0)
    nt.links.new(mixv.outputs[0], col.inputs["B"])
    nt.links.new(col.outputs["Result"], b.inputs["Base Color"])
    rg = box_tex(nt, T("beige_wall_001", "beige_wall_001_Rough.jpg"), 0.55, "Non-Color")
    nt.links.new(ramp(nt, rg.outputs["Color"], 0.0, 1.0, 0.55, 0.9), b.inputs["Roughness"])
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.35
    bump.inputs["Distance"].default_value = 0.002
    nt.links.new(bw.outputs["Val"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])
    MATS["wall"] = m

    # floor: varnished parquet
    m, nt, b = new_mat("floor")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (0.8, 0.8, 0.8)
    mp.inputs["Rotation"].default_value = (0, 0, math.radians(8))
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
    di = nt.nodes.new("ShaderNodeTexImage")
    di.image = tex_image(T("herringbone_parquet", "herringbone_parquet_Diffuse.jpg"))
    nt.links.new(mp.outputs["Vector"], di.inputs["Vector"])
    dark = nt.nodes.new("ShaderNodeMix")
    dark.data_type = 'RGBA'
    dark.blend_type = 'MULTIPLY'
    dark.inputs["Factor"].default_value = 1.0
    dark.inputs["B"].default_value = (0.55, 0.42, 0.32, 1.0)
    nt.links.new(di.outputs["Color"], dark.inputs["A"])
    nt.links.new(dark.outputs["Result"], b.inputs["Base Color"])
    ro = nt.nodes.new("ShaderNodeTexImage")
    ro.image = tex_image(T("herringbone_parquet", "herringbone_parquet_Rough.jpg"), "Non-Color")
    nt.links.new(mp.outputs["Vector"], ro.inputs["Vector"])
    nt.links.new(ramp(nt, ro.outputs["Color"], 0.0, 1.0, 0.16, 0.42), b.inputs["Roughness"])
    nm = nt.nodes.new("ShaderNodeTexImage")
    nm.image = tex_image(T("herringbone_parquet", "herringbone_parquet_nor_gl.jpg"), "Non-Color")
    nt.links.new(mp.outputs["Vector"], nm.inputs["Vector"])
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.2
    bump.inputs["Distance"].default_value = 0.001
    nt.links.new(di.outputs["Color"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])
    MATS["floor"] = m

    # picture tube: dark grey-green phosphor behind thick glass, with handling smudges and dust
    m, nt, b = new_mat("glass")
    sm = noise(nt, 7.0, 9.0, 0.72)
    fine = noise(nt, 260.0, 3.0, 0.5)
    r1 = ramp(nt, sm.outputs["Fac"], 0.35, 0.8, 0.012, 0.075)
    nt.links.new(r1, b.inputs["Roughness"])
    dust = ramp(nt, fine.outputs["Fac"], 0.62, 0.9, 0.0, 1.0)
    colmix = nt.nodes.new("ShaderNodeMix")
    colmix.data_type = 'RGBA'
    colmix.name = "glass_color"
    colmix.inputs["A"].default_value = (0.022, 0.026, 0.022, 1.0)
    colmix.inputs["B"].default_value = (0.10, 0.10, 0.09, 1.0)
    dfac = nt.nodes.new("ShaderNodeMath")
    dfac.operation = 'MULTIPLY'
    dfac.inputs[1].default_value = 0.35
    nt.links.new(dust, dfac.inputs[0])
    nt.links.new(dfac.outputs[0], colmix.inputs["Factor"])
    nt.links.new(colmix.outputs["Result"], b.inputs["Base Color"])
    set_in(b, IOR=1.52, Coat_Weight=0.0)
    MATS["glass"] = m

    # helpers for the technical passes
    m, nt, b = new_mat("bounce")
    set_in(b, Base_Color=(0.74, 0.72, 0.68, 1.0), Roughness=0.9)
    MATS["bounce"] = m

# ---------------------------------------------------------------- geometry helpers
def rounded_rect(w, h, r, seg=12):
    """Outline points (x, z), counter-clockwise seen from -Y, starting at the right edge."""
    pts = []
    hw, hh = w / 2.0, h / 2.0
    corners = [(hw - r, hh - r, 0.0), (-hw + r, hh - r, 90.0), (-hw + r, -hh + r, 180.0), (hw - r, -hh + r, 270.0)]
    for cx, cz, a0 in corners:
        for i in range(seg + 1):
            a = math.radians(a0 + 90.0 * i / seg)
            pts.append((cx + r * math.cos(a), cz + r * math.sin(a)))
    return pts

def densify(pts, max_len=0.01):
    """Insert points on long straight runs so lofted surfaces follow curved depth profiles."""
    out = []
    n = len(pts)
    for i in range(n):
        a = Vector(pts[i])
        bpt = Vector(pts[(i + 1) % n])
        out.append(tuple(a))
        d = (bpt - a).length
        k = int(d // max_len)
        for j in range(1, k + 1):
            t = j / (k + 1)
            out.append(tuple(a.lerp(bpt, t)))
    return out

def prism(name, outline, y0, y1, cx=0.0, cz=0.0):
    bm = bmesh.new()
    front = [bm.verts.new((cx + x, y0, cz + z)) for x, z in outline]
    back = [bm.verts.new((cx + x, y1, cz + z)) for x, z in outline]
    n = len(outline)
    bm.faces.new(front)
    bm.faces.new(list(reversed(back)))
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((front[i], back[i], back[j], front[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return new_mesh_obj(name, bm)

def tube_along(name, pts3d, radius, mat, cyclic=True, res=6):
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions = '3D'
    sp = cu.splines.new('POLY')
    sp.points.add(len(pts3d) - 1)
    for p, co in zip(sp.points, pts3d):
        p.co = (*co, 1.0)
    sp.use_cyclic_u = cyclic
    cu.bevel_depth = radius
    cu.bevel_resolution = res
    cu.use_fill_caps = not cyclic
    cu.materials.append(mat)
    return link(bpy.data.objects.new(name, cu))

def lathe(name, profile, mat, steps=64, mats=None, mat_index=None):
    """Spins a profile of (radius, height) pairs around Z."""
    bm = bmesh.new()
    verts = [bm.verts.new((r, 0.0, h)) for r, h in profile]
    edges = [bm.edges.new((verts[i], verts[i + 1])) for i in range(len(verts) - 1)]
    bmesh.ops.spin(bm, geom=verts + edges, cent=(0, 0, 0), axis=(0, 0, 1), dvec=(0, 0, 0),
                   angle=math.tau, steps=steps, use_merge=True, use_duplicate=False)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return new_mesh_obj(name, bm, mats or (mat,))

def frustum_between(name, top, foot, r_top, r_foot, mat, seg=32):
    top, foot = Vector(top), Vector(foot)
    axis = foot - top
    length = axis.length
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r_top, radius2=r_foot, depth=length)
    rot = Vector((0, 0, 1)).rotation_difference(axis.normalized()).to_matrix().to_4x4()
    bmesh.ops.transform(bm, matrix=Matrix.Translation((top + foot) / 2.0) @ rot, verts=bm.verts)
    obj = new_mesh_obj(name, bm, (mat,))
    mark_sharp(obj, 40)
    return obj

def box(name, x0, x1, y0, y1, z0, z1, mat, bevel=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(x1 - x0, y1 - y0, z1 - z0), verts=bm.verts)
    bmesh.ops.translate(bm, vec=((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), verts=bm.verts)
    obj = new_mesh_obj(name, bm, (mat,))
    for p in obj.data.polygons:
        p.use_smooth = bevel > 0
    if bevel > 0:
        hard_surface(obj, bevel)
    return obj

# ---------------------------------------------------------------- television
def build_television():
    objs = {}
    cab_cx = (CAB_X0 + CAB_X1) / 2.0
    cab_w = CAB_X1 - CAB_X0

    # cabinet: a box whose front face is inset and pushed back, leaving a frame around the panel
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(cab_w, CAB_D, CAB_H), verts=bm.verts)
    bmesh.ops.translate(bm, vec=(cab_cx, CAB_D / 2.0, (CAB_Z0 + CAB_Z1) / 2.0), verts=bm.verts)
    bm.faces.ensure_lookup_table()
    front = min(bm.faces, key=lambda f: f.calc_center_median().y)
    bmesh.ops.inset_region(bm, faces=[front], thickness=FRAME_T, depth=0.0)     # flat frame face
    bmesh.ops.inset_region(bm, faces=[front], thickness=0.0025, depth=0.0)      # steep step down to the panel
    bmesh.ops.translate(bm, vec=(0, RECESS, 0), verts=front.verts)
    front.material_index = 1
    cab = new_mesh_obj("tv_cabinet", bm, (MATS["walnut"], MATS["walnut_panel"]))

    # openings: one pocket for the picture tube and one for the speaker cloth
    mask_outer = densify(rounded_rect(SCR_W + 2 * MASK_GROW, SCR_H + 2 * MASK_GROW, SCR_R + 0.028, 16), 0.012)
    cut_scr = prism("cut_screen", rounded_rect(SCR_W + 2 * MASK_GROW, SCR_H + 2 * MASK_GROW, SCR_R + 0.028, 16),
                    -0.05, 0.16, 0.0, SCR_CZ)
    GR_CX, GR_CZ, GR_W, GR_H = 0.474, SCR_CZ + 0.055, 0.224, 0.262
    cut_spk = prism("cut_speaker", rounded_rect(GR_W, GR_H, 0.018, 10), -0.05, RECESS + 0.010, GR_CX, GR_CZ)
    for c in (cut_scr, cut_spk):
        c.hide_render = True
        c.display_type = 'WIRE'
        mod = cab.modifiers.new("cut_" + c.name, "BOOLEAN")
        mod.operation = 'DIFFERENCE'
        mod.object = c
        mod.solver = 'EXACT'
    hard_surface(cab, bevel=0.0035, segments=3)
    objs["cabinet"] = cab

    # sloped mask from the panel down to the edge of the glass (deeper toward the corners, like a real tube mask)
    outer = mask_outer
    inner_base = densify(rounded_rect(SCR_W, SCR_H, SCR_R, 16), 0.012)
    # same parametrisation on both loops: resample both to a common count by arc length
    def resample(pts, n):
        P = [Vector((p[0], p[1])) for p in pts]
        L = [0.0]
        for i in range(len(P)):
            L.append(L[-1] + (P[(i + 1) % len(P)] - P[i]).length)
        total = L[-1]
        out = []
        j = 0
        for k in range(n):
            s = total * k / n
            while L[j + 1] < s:
                j += 1
            t = (s - L[j]) / max(L[j + 1] - L[j], 1e-12)
            out.append(P[j].lerp(P[(j + 1) % len(P)], t))
        return out
    N = 240
    o_pts = resample(outer, N)
    i_pts = resample(inner_base, N)
    bm = bmesh.new()
    rings = []
    y_panel = RECESS - 0.0025            # the mask's brass-trimmed rim sits just proud of the panel
    # (blend toward inner outline, depth factor): flat rim, long slope, short lip against the glass
    profile = [(0.0, 0.0), (0.07, 0.0), (0.94, 0.965), (1.0, 1.0)]
    for bl, df in profile:
        ring = []
        for k in range(N):
            p = o_pts[k].lerp(i_pts[k], bl)
            y_in = GLASS_YC + sag(i_pts[k].x, i_pts[k].y) - 0.0012
            y = y_panel + (y_in - y_panel) * df
            ring.append(bm.verts.new((p.x, y, SCR_CZ + p.y)))
        rings.append(ring)
    for a, b_ in zip(rings[:-1], rings[1:]):
        for k in range(N):
            j = (k + 1) % N
            bm.faces.new((a[k], a[j], b_[j], b_[k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mask = new_mesh_obj("tv_mask", bm, (MATS["mask"],))
    # make sure the mask faces the viewer
    if sum(p.normal.y for p in mask.data.polygons) > 0:
        mask.data.flip_normals()
    mark_sharp(mask, 14)
    objs["mask"] = mask

    # brass bead around the mask and a thin one at the glass edge
    objs["trim_outer"] = tube_along("tv_trim_outer", [(p.x, y_panel - 0.001, SCR_CZ + p.y) for p in o_pts], 0.0034, MATS["brass"])
    objs["trim_inner"] = tube_along(
        "tv_trim_inner",
        [(p.x * 1.004, GLASS_YC + sag(p.x, p.y) - 0.0022, SCR_CZ + p.y * 1.004) for p in i_pts], 0.0013, MATS["brass"])

    # picture tube face: a spherical cap, slightly larger than the opening so its edge hides behind the mask
    bm = bmesh.new()
    nx, nz = 192, 108
    gw, gh = SCR_W + 0.02, SCR_H + 0.02
    grid = [[bm.verts.new((gw * (i / nx - 0.5), GLASS_YC + sag(gw * (i / nx - 0.5), gh * (j / nz - 0.5)),
                           SCR_CZ + gh * (j / nz - 0.5))) for i in range(nx + 1)] for j in range(nz + 1)]
    for j in range(nz):
        for i in range(nx):
            bm.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    glass = new_mesh_obj("tv_glass", bm, (MATS["glass"],))
    if sum(p.normal.y for p in glass.data.polygons) > 0:
        glass.data.flip_normals()
    objs["glass"] = glass

    # speaker cloth and its brass frame
    cloth = prism("tv_cloth", rounded_rect(GR_W + 0.01, GR_H + 0.01, 0.02, 10), RECESS + 0.005, RECESS + 0.008, GR_CX, GR_CZ)
    cloth.data.materials.append(MATS["cloth"])
    objs["cloth"] = cloth
    gpts = densify(rounded_rect(GR_W, GR_H, 0.018, 10), 0.02)
    objs["grille_trim"] = tube_along("tv_grille_trim", [(GR_CX + x, RECESS - 0.0005, GR_CZ + z) for x, z in gpts], 0.0026, MATS["brass"])
    # vertical walnut slats in front of the cloth, the classic speaker grille
    n_slats = 13
    pitch = (GR_W - 0.016) / n_slats
    for k in range(n_slats):
        sx = GR_CX - GR_W / 2 + 0.008 + pitch * (k + 0.5)
        box(f"tv_grille_slat{k}", sx - 0.0042, sx + 0.0042, RECESS - 0.0022, RECESS + 0.0052,
            GR_CZ - GR_H / 2 + 0.006, GR_CZ + GR_H / 2 - 0.006, MATS["walnut_leg"], bevel=0.0016)

    # knobs: fluted bakelite with a brass cap, on brass escutcheons with tick marks
    def knob(name, cx, cz, pointer_deg):
        R = 0.0225
        N_ = 144
        flutes = 20
        rings = [  # (depth toward viewer, radius factor, flute amount, material)
            (0.000, 1.00, 1.0, 0), (0.016, 0.985, 1.0, 0), (0.0195, 0.93, 0.5, 0), (0.021, 0.82, 0.0, 0),
            (0.0212, 0.60, 0.0, 0), (0.0200, 0.585, 0.0, 1), (0.0206, 0.40, 0.0, 1), (0.0210, 0.0, 0.0, 1)]
        bm = bmesh.new()
        prev = None
        for depth, rf, fl, mi in rings:
            if rf == 0.0:
                c = bm.verts.new((cx, RECESS - 0.002 - depth, cz))
                for k in range(N_):
                    f = bm.faces.new((prev[k], prev[(k + 1) % N_], c))
                    f.material_index = mi
                break
            ring = []
            for k in range(N_):
                a = math.tau * k / N_
                r = R * rf * (1.0 + 0.045 * fl * math.cos(flutes * a))
                ring.append(bm.verts.new((cx + r * math.cos(a), RECESS - 0.002 - depth, cz + r * math.sin(a))))
            if prev:
                for k in range(N_):
                    f = bm.faces.new((prev[k], prev[(k + 1) % N_], ring[(k + 1) % N_], ring[k]))
                    f.material_index = mi
            prev = ring
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        kn = new_mesh_obj(name, bm, (MATS["bakelite"], MATS["brass"]))
        mark_sharp(kn, 50)
        # escutcheon
        esc = lathe(name + "_plate", [(0.0, 0.0), (0.033, 0.0), (0.034, 0.0008), (0.034, 0.0018), (0.0325, 0.0024), (0.0, 0.0024)], MATS["brass"], 72)
        esc.rotation_euler = (math.radians(90), 0, 0)
        esc.location = (cx, RECESS + 0.0004, cz)
        mark_sharp(esc, 30)
        for k in range(11):
            a = math.radians(210 - k * 24)
            tick = box(f"{name}_tick{k}", -0.0005, 0.0005, -0.0003, 0.0003, -0.0022, 0.0022, MATS["enamel"])
            tick.location = (cx + 0.0285 * math.cos(a), RECESS - 0.0022, cz + 0.0285 * math.sin(a))
            tick.rotation_euler = (0, -(a - math.radians(90)), 0)
        # ivory pointer line on the knob face
        ptr = box(name + "_pointer", -0.0007, 0.0007, -0.0003, 0.0003, 0.008, 0.0185, MATS["ivory"])
        ptr.location = (cx, RECESS - 0.002 - 0.0213, cz)
        ptr.rotation_euler = (0, math.radians(pointer_deg), 0)
        return kn

    knob("tv_knob_a", 0.415, SCR_CZ - 0.150, -35)
    knob("tv_knob_b", 0.533, SCR_CZ - 0.150, 60)

    # pilot jewel between the knobs
    bez = lathe("tv_jewel_bezel", [(0.0, 0.0), (0.0075, 0.0), (0.0075, 0.003), (0.0055, 0.0042), (0.0055, 0.002), (0.0, 0.002)], MATS["brass"], 48)
    bez.rotation_euler = (math.radians(90), 0, 0)
    bez.location = (0.474, RECESS, SCR_CZ - 0.150)
    mark_sharp(bez, 30)
    jw = lathe("tv_jewel", [(0.0, 0.0048), (0.003, 0.0044), (0.0052, 0.003), (0.0052, 0.0015), (0.0, 0.0015)], MATS["jewel"], 48)
    jw.rotation_euler = (math.radians(90), 0, 0)
    jw.location = (0.474, RECESS, SCR_CZ - 0.150)

    # maker's plate under the screen
    plate_z = SCR_CZ - SCR_H / 2 - MASK_GROW - 0.036
    plate = prism("tv_nameplate", rounded_rect(0.092, 0.0165, 0.003, 6), RECESS - 0.0016, RECESS + 0.001, 0.0, plate_z)
    plate.data.materials.append(MATS["bronze"])
    hard_surface(plate, 0.0005, 2)
    if OPT["badge"]:
        fc = bpy.data.curves.new("tv_badge_text", 'FONT')
        fc.body = OPT["badge"]
        for cand in (r"C:\Windows\Fonts\bahnschrift.ttf", r"C:\Windows\Fonts\arialbd.ttf"):
            if os.path.exists(cand):
                try:
                    fc.font = bpy.data.fonts.load(cand)
                    break
                except Exception:
                    pass
        fc.align_x = 'CENTER'
        fc.align_y = 'CENTER'
        fc.size = 0.0086
        fc.space_character = 1.5
        fc.extrude = 0.00025
        fc.materials.append(MATS["ivory"])
        txt = link(bpy.data.objects.new("tv_badge_text", fc))
        txt.rotation_euler = (math.radians(90), 0, 0)
        txt.location = (0.0, RECESS - 0.0018, plate_z - 0.0002)

    # four splayed, tapered legs with brass ferrules
    for sx, x_edge in ((-1, CAB_X0 + 0.085), (1, CAB_X1 - 0.085)):
        for sy, y_edge in ((-1, 0.075), (1, CAB_D - 0.075)):
            top = Vector((x_edge, y_edge, CAB_Z0 + 0.012))
            foot = Vector((x_edge + sx * 0.040, y_edge + sy * 0.030, -0.001))
            split = top.lerp(foot, 0.74)
            frustum_between("tv_leg", top, split, 0.0215, 0.0142, MATS["walnut_leg"])
            frustum_between("tv_ferrule", split, foot, 0.0150, 0.0105, MATS["brass"])
    return objs

# ---------------------------------------------------------------- set dressing
def normalise_import(name):
    """Imports a glTF asset and returns its mesh objects with transforms baked into the mesh."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=T(name, name + ".gltf"))
    new = [o for o in bpy.data.objects if o not in before]
    bpy.context.view_layer.update()
    meshes = []
    for o in new:
        if o.type == 'MESH':
            mw = o.matrix_world.copy()
            o.parent = None
            o.rotation_mode = 'XYZ'
            o.data.transform(mw)
            o.matrix_world = Matrix.Identity(4)
            meshes.append(o)
    for o in new:
        if o.type != 'MESH':
            bpy.data.objects.remove(o)
    return meshes

def recentre(obj):
    """Moves the mesh so its bounding-box base centre is at the object origin."""
    vs = [v.co for v in obj.data.vertices]
    mn = Vector((min(v.x for v in vs), min(v.y for v in vs), min(v.z for v in vs)))
    mx = Vector((max(v.x for v in vs), max(v.y for v in vs), max(v.z for v in vs)))
    c = Vector(((mn.x + mx.x) / 2, (mn.y + mx.y) / 2, mn.z))
    obj.data.transform(Matrix.Translation(-c))
    return mx - mn

def build_room():
    # wall, floor, baseboard
    wall = box("wall", -4.0, 4.0, WALL_Y, WALL_Y + 0.1, -0.2, 3.0, MATS["wall"])
    floor = box("floor", -4.0, 4.0, -8.0, WALL_Y, -0.1, 0.0, MATS["floor"])
    bb = box("baseboard", -4.0, 4.0, WALL_Y - 0.016, WALL_Y, 0.0, 0.095, MATS["baseboard"], bevel=0.004)
    bb2 = box("baseboard_cap", -4.0, 4.0, WALL_Y - 0.020, WALL_Y, 0.095, 0.108, MATS["baseboard"], bevel=0.0035)

    # round side table with three splayed legs
    TX, TY, TZ = -0.615, 0.265, 0.50
    top = lathe("table_top", [(0.0, 0.0), (0.172, 0.0), (0.180, 0.004), (0.180, 0.017), (0.176, 0.022), (0.0, 0.022)], MATS["walnut"], 96)
    top.location = (TX, TY, TZ - 0.022)
    mark_sharp(top, 28)
    for k in range(3):
        a = math.radians(90 + k * 120)
        t = Vector((TX + 0.10 * math.cos(a), TY + 0.10 * math.sin(a), TZ - 0.02))
        f = Vector((TX + 0.185 * math.cos(a), TY + 0.185 * math.sin(a), -0.001))
        sp = t.lerp(f, 0.80)
        frustum_between("table_leg", t, sp, 0.017, 0.0115, MATS["walnut_leg"])
        frustum_between("table_ferrule", sp, f, 0.0122, 0.009, MATS["brass"])

    # table lamp: glazed ceramic base, brass neck, linen drum shade
    base = lathe("lamp_base", [(0.0, 0.0), (0.050, 0.0), (0.055, 0.004), (0.055, 0.010), (0.047, 0.018), (0.062, 0.050),
                               (0.068, 0.078), (0.060, 0.112), (0.038, 0.140), (0.022, 0.156), (0.018, 0.166), (0.0, 0.166)],
                 MATS["ceramic"], 96)
    base.location = (TX, TY, TZ)
    neck = lathe("lamp_neck", [(0.0, 0.0), (0.020, 0.0), (0.021, 0.003), (0.012, 0.008), (0.0085, 0.012), (0.0085, 0.070),
                               (0.013, 0.074), (0.013, 0.100), (0.0, 0.100)], MATS["brass"], 48)
    neck.location = (TX, TY, TZ + 0.166)
    mark_sharp(neck, 30)
    SH_Z0, SH_H = TZ + 0.176, 0.205
    bm = bmesh.new()
    seg = 96
    r0, r1 = 0.132, 0.098
    lo = [bm.verts.new((r0 * math.cos(math.tau * k / seg), r0 * math.sin(math.tau * k / seg), 0.0)) for k in range(seg)]
    hi = [bm.verts.new((r1 * math.cos(math.tau * k / seg), r1 * math.sin(math.tau * k / seg), SH_H)) for k in range(seg)]
    for k in range(seg):
        bm.faces.new((lo[k], lo[(k + 1) % seg], hi[(k + 1) % seg], hi[k]))
    shade = new_mesh_obj("lamp_shade", bm, (MATS["shade"],))
    shade.location = (TX, TY, SH_Z0)
    shade.rotation_euler = (math.radians(0.9), math.radians(-1.3), 0.0)
    so = shade.modifiers.new("Solidify", "SOLIDIFY")
    so.thickness = 0.0016
    for z, r in ((SH_Z0 + 0.001, r0 + 0.0006), (SH_Z0 + SH_H - 0.001, r1 + 0.0006)):
        tube_along("lamp_shade_rim", [(TX + r * math.cos(math.tau * k / 96), TY + r * math.sin(math.tau * k / 96), z) for k in range(96)],
                   0.0016, MATS["brass"])
    bulb = bpy.data.lights.new("lamp_bulb", 'POINT')
    bulb.energy = 15.0
    bulb.color = (1.0, 0.58, 0.27)
    bulb.shadow_soft_size = 0.03
    bo = link(bpy.data.objects.new("lamp_bulb", bulb))
    bo.location = (TX, TY, SH_Z0 + 0.085)

    # rabbit-ear aerial on the set
    AX, AY = 0.40, 0.24
    ab = lathe("aerial_base", [(0.0, 0.0), (0.058, 0.0), (0.060, 0.003), (0.057, 0.012), (0.040, 0.030), (0.020, 0.040), (0.0, 0.043)],
               MATS["bakelite"], 64)
    ab.location = (AX, AY, CAB_Z1)
    for sgn in (-1, 1):
        root = Vector((AX + sgn * 0.012, AY, CAB_Z1 + 0.036))
        tip = root + Vector((sgn * 0.33, 0.03 * sgn, 0.62))
        frustum_between("aerial_rod", root, tip, 0.0032, 0.0022, MATS["chrome"], 16)
        ball = lathe("aerial_ball", [(0.0, -0.007), (0.005, -0.005), (0.007, 0.0), (0.005, 0.005), (0.0, 0.007)], MATS["chrome"], 24)
        ball.location = root

    # a few old books lying on the set
    books = sorted(normalise_import("book_encyclopedia_set_01"), key=lambda o: o.name)
    keep = books[:3]
    for o in books[3:]:
        bpy.data.objects.remove(o)
    zc = CAB_Z1
    for k, o in enumerate(keep):
        size = recentre(o)                       # upright: x = thickness, y = depth, z = height
        o.rotation_euler = (0.0, math.radians(-90), math.radians((-4, 3, -7)[k]))
        thick = size.x
        o.location = (-0.11 + (0.0, 0.006, -0.004)[k] + size.z / 2.0, 0.20, zc + thick / 2.0)
        zc += thick

    # wall outlet and the set's power cord
    plate = box("outlet_plate", 0.722, 0.792, WALL_Y - 0.006, WALL_Y, 0.235, 0.350, MATS["ivory"], bevel=0.003)
    plug = box("outlet_plug", 0.742, 0.772, WALL_Y - 0.030, WALL_Y - 0.006, 0.300, 0.330, MATS["rubber"], bevel=0.004)
    cu = bpy.data.curves.new("cord", 'CURVE')
    cu.dimensions = '3D'
    sp = cu.splines.new('BEZIER')
    pts = [(0.60, WALL_Y - 0.03, 0.42), (0.66, WALL_Y - 0.035, 0.20), (0.74, WALL_Y - 0.045, 0.19), (0.757, WALL_Y - 0.030, 0.300)]
    sp.bezier_points.add(len(pts) - 1)
    for bp, co in zip(sp.bezier_points, pts):
        bp.co = co
        bp.handle_left_type = bp.handle_right_type = 'AUTO'
    cu.bevel_depth = 0.0032
    cu.bevel_resolution = 4
    cu.resolution_u = 24
    cu.materials.append(MATS["rubber"])
    link(bpy.data.objects.new("cord", cu))

def build_lights():
    # world: a real room at night, mostly for reflections in the glass, brass and lacquer
    w = bpy.data.worlds.new("world")
    scene.world = w
    w.use_nodes = True
    nt = w.node_tree
    nt.nodes.clear()
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Rotation"].default_value = (0, 0, math.radians(float(OPT["hdri_rot"])))
    env = nt.nodes.new("ShaderNodeTexEnvironment")
    env.image = bpy.data.images.load(T("fireplace", "fireplace.exr"))
    bg = nt.nodes.new("ShaderNodeBackground")
    bg.name = "bg"
    lp = nt.nodes.new("ShaderNodeLightPath")
    # strength: none for camera rays, low for diffuse lighting, fuller for glossy reflections
    s_diff = nt.nodes.new("ShaderNodeMath"); s_diff.operation = 'MULTIPLY'; s_diff.inputs[1].default_value = 0.10
    s_diff.name = "hdri_diffuse"
    s_gloss = nt.nodes.new("ShaderNodeMath"); s_gloss.operation = 'MULTIPLY'; s_gloss.inputs[1].default_value = 0.25
    s_gloss.name = "hdri_glossy"
    add = nt.nodes.new("ShaderNodeMath"); add.operation = 'ADD'
    out = nt.nodes.new("ShaderNodeOutputWorld")
    nt.links.new(tc.outputs["Generated"], mp.inputs["Vector"])
    nt.links.new(mp.outputs["Vector"], env.inputs["Vector"])
    nt.links.new(env.outputs["Color"], bg.inputs["Color"])
    nt.links.new(lp.outputs["Is Diffuse Ray"], s_diff.inputs[0])
    nt.links.new(lp.outputs["Is Glossy Ray"], s_gloss.inputs[0])
    nt.links.new(s_diff.outputs[0], add.inputs[0])
    nt.links.new(s_gloss.outputs[0], add.inputs[1])
    nt.links.new(add.outputs[0], bg.inputs["Strength"])
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])

    # a window with venetian blinds behind the camera: faint cool fill and a striped glint on the tube
    m, mnt, b = new_mat("window")
    mnt.nodes.remove(b)
    tc = mnt.nodes.new("ShaderNodeTexCoord")
    sep = mnt.nodes.new("ShaderNodeSeparateXYZ")
    mnt.links.new(tc.outputs["Generated"], sep.inputs["Vector"])
    sl = mnt.nodes.new("ShaderNodeMath"); sl.operation = 'MULTIPLY'; sl.inputs[1].default_value = 15.0
    fr = mnt.nodes.new("ShaderNodeMath"); fr.operation = 'FRACT'
    gt = mnt.nodes.new("ShaderNodeMath"); gt.operation = 'GREATER_THAN'; gt.inputs[1].default_value = 0.42
    mnt.links.new(sep.outputs["Y"], sl.inputs[0])
    mnt.links.new(sl.outputs[0], fr.inputs[0])
    mnt.links.new(fr.outputs[0], gt.inputs[0])
    st = mnt.nodes.new("ShaderNodeMath"); st.operation = 'MULTIPLY'; st.inputs[1].default_value = 4.0
    st.name = "window_strength"
    mnt.links.new(gt.outputs[0], st.inputs[0])
    em = mnt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (0.55, 0.68, 1.0, 1.0)
    mnt.links.new(st.outputs[0], em.inputs["Strength"])
    out = next(n for n in mnt.nodes if n.type == 'OUTPUT_MATERIAL')
    mnt.links.new(em.outputs["Emission"], out.inputs["Surface"])
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=0.5)
    win = new_mesh_obj("window", bm, (m,))
    win.scale = (1.15, 1.7, 1.0)
    win.location = (-1.9, -5.6, 1.55)
    aim = Vector((0.0, 0.0, SCR_CZ)) - Vector(win.location)
    win.rotation_euler = aim.to_track_quat('Z', 'Y').to_euler()
    win.visible_camera = False

    # very soft warm fill from the room side so the front of the set keeps its form
    fl = bpy.data.lights.new("fill", 'AREA')
    fl.shape = 'RECTANGLE'
    fl.size, fl.size_y = 2.4, 1.6
    fl.energy = 30.0
    fl.color = (1.0, 0.72, 0.48)
    fo = link(bpy.data.objects.new("fill", fl))
    fo.location = (1.9, -3.6, 1.9)
    fo.rotation_euler = (Vector((0.1, 0.0, SCR_CZ)) - Vector(fo.location)).to_track_quat('-Z', 'Y').to_euler()
    fo.visible_glossy = False

    # cool dusk coming through that window: keeps the shadows from going monochrome orange
    dk = bpy.data.lights.new("dusk", 'AREA')
    dk.shape = 'RECTANGLE'
    dk.size, dk.size_y = 1.6, 2.0
    dk.energy = 22.0
    dk.color = (0.50, 0.66, 1.0)
    do = link(bpy.data.objects.new("dusk", dk))
    do.location = (-2.3, -4.4, 1.7)
    do.rotation_euler = (Vector((0.2, 0.0, SCR_CZ)) - Vector(do.location)).to_track_quat('-Z', 'Y').to_euler()
    do.visible_glossy = False

def build_bounce_proxies():
    """The rest of the room, only enabled for the spill pass so the screen's light can come back."""
    objs = [
        box("proxy_ceiling", -2.6, 2.8, -6.0, WALL_Y, 2.5, 2.6, MATS["bounce"]),
        box("proxy_back", -2.6, 2.8, -6.1, -6.0, 0.0, 2.5, MATS["bounce"]),
        box("proxy_left", -2.7, -2.6, -6.0, WALL_Y, 0.0, 2.5, MATS["bounce"]),
        box("proxy_right", 2.8, 2.9, -6.0, WALL_Y, 0.0, 2.5, MATS["bounce"]),
    ]
    for o in objs:
        o.hide_render = True
    return objs

# ---------------------------------------------------------------- camera
def build_camera():
    cd = bpy.data.cameras.new("cam")
    cd.sensor_width = 36.0
    cd.lens = LENS
    # distance chosen so the screen is SCREEN_FRAC of the frame width with the 85 mm lens;
    # longer lenses from the same position are an exact optical zoom of that plate
    dist = (SCR_W / SCREEN_FRAC) * 85.0 / 36.0
    cam = link(bpy.data.objects.new("cam", cd))
    cam.location = (0.0, -dist + GLASS_YC, SCR_CZ)
    cam.rotation_euler = (math.radians(90), 0, 0)
    cd.dof.use_dof = True
    cd.dof.focus_distance = dist
    cd.dof.aperture_fstop = 1.8
    cd.dof.aperture_blades = 9
    scene.camera = cam
    return cam

# ---------------------------------------------------------------- render setup
def setup_render():
    scene.render.engine = 'CYCLES'
    scene.render.resolution_x = WIDTH
    scene.render.resolution_y = HEIGHT
    scene.render.resolution_percentage = 100
    cy = scene.cycles
    cy.samples = SAMPLES
    cy.use_adaptive_sampling = True
    cy.adaptive_threshold = 0.012
    cy.max_bounces = 8
    cy.diffuse_bounces = 4
    cy.glossy_bounces = 4
    cy.transmission_bounces = 6
    cy.caustics_reflective = False
    cy.caustics_refractive = False
    cy.sample_clamp_indirect = 6.0
    cy.use_denoising = True
    cy.denoiser = 'OPENIMAGEDENOISE'
    try:
        cy.denoising_input_passes = 'RGB_ALBEDO_NORMAL'
    except Exception:
        pass
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGB'
    scene.render.image_settings.color_depth = '16'
    scene.render.image_settings.compression = 60
    scene.render.use_persistent_data = True

# Render devices are tried in this order; a device whose kernel fails to load is dropped for the session.
DEVICES = [d for d in os.environ.get("TV3D_DEVICES", "OPTIX,CUDA,CPU").split(",") if d]
ACTIVE_DEVICE = [None]

def use_device(kind):
    cy = scene.cycles
    if kind == 'CPU':
        cy.device = 'CPU'
        return True
    prefs = bpy.context.preferences.addons['cycles'].preferences
    try:
        prefs.compute_device_type = kind
        prefs.get_devices()
    except Exception as e:
        print("device", kind, "unavailable:", e)
        return False
    gpus = [d for d in prefs.devices if d.type == kind]
    if not gpus:
        return False
    for d in prefs.devices:
        d.use = d.type == kind
    cy.device = 'GPU'
    return True

def render_with_fallback():
    while DEVICES:
        kind = DEVICES[0]
        if use_device(kind):
            try:
                bpy.ops.render.render(write_still=True)
                ACTIVE_DEVICE[0] = kind
                return
            except RuntimeError as e:
                print("RENDER FAILED on", kind, ":", str(e).splitlines()[0])
        DEVICES.pop(0)
    raise RuntimeError("no working render device")

# Shared-machine etiquette: one render per lock hold, never while someone else holds a heavy lock.
LOCKS = os.environ.get("TV3D_LOCKS")
MY_LOCK = os.path.join(LOCKS, "heavy-tv3d.lock") if LOCKS else None

def others_busy():
    names = os.listdir(LOCKS)
    return any((n.startswith("heavy-") and n.endswith(".lock") and n != "heavy-tv3d.lock") or n == "want-perf.flag"
               for n in names)

def acquire_lock():
    if not LOCKS:
        return
    os.makedirs(LOCKS, exist_ok=True)
    waited = False
    while True:
        while others_busy():
            if not waited:
                print("LOCK waiting for other heavy work", flush=True)
                waited = True
            # the benchmark flag asks for a slow poll; plain locks are checked more often
            time.sleep(20 if os.path.exists(os.path.join(LOCKS, "want-perf.flag")) else 4)
        with open(MY_LOCK, "w") as fh:
            fh.write(time.strftime("%Y-%m-%d %H:%M:%S"))
        time.sleep(1.0)
        if not others_busy():
            return
        os.remove(MY_LOCK)          # someone else arrived at the same moment: back off

def release_lock():
    if LOCKS and os.path.exists(MY_LOCK):
        os.remove(MY_LOCK)

def set_view(photographic, exposure=0.0):
    vs = scene.view_settings
    if photographic:
        vs.view_transform = 'AgX'
        for look in ('AgX - Medium High Contrast', 'Medium High Contrast'):
            try:
                vs.look = look
                break
            except Exception:
                continue
    else:
        vs.view_transform = 'Standard'
        try:
            vs.look = 'None'
        except Exception:
            pass
    vs.exposure = exposure
    vs.gamma = 1.0

def glass_nodes():
    m = MATS["glass"]
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    return m, b

def render_pass(name, state):
    cy = scene.cycles
    world_bg = scene.world.node_tree.nodes["bg"]
    world_links = scene.world.node_tree.links
    gm, gb = glass_nodes()
    bulb = bpy.data.objects["lamp_bulb"].data
    fill = bpy.data.objects["fill"].data
    dusk = bpy.data.objects["dusk"].data
    shade_strength = MATS["shade"].node_tree.nodes["shade_emission_strength"].inputs[1]
    win_strength = bpy.data.materials["window"].node_tree.nodes["window_strength"].inputs[1]
    proxies = state["proxies"]
    glass = bpy.data.objects["tv_glass"]

    # defaults (the photographic plate)
    for o in scene.objects:
        if o.type in {'MESH', 'CURVE', 'FONT'} and o.name != "window" and not o.name.startswith(("cut_", "proxy_")):
            o.visible_camera = True
    for p in proxies:
        p.hide_render = True
    bulb.energy, fill.energy, dusk.energy = state["bulb"], state["fill"], state["dusk"]
    shade_strength.default_value = state["shade"]
    win_strength.default_value = state["window"]
    scene.world.node_tree.nodes["hdri_diffuse"].inputs[1].default_value = state["hdri_diffuse"]
    scene.world.node_tree.nodes["hdri_glossy"].inputs[1].default_value = state["hdri_glossy"]
    gb.inputs["Emission Strength"].default_value = 0.0
    gb.inputs["Specular IOR Level"].default_value = 0.5
    gm.node_tree.nodes["glass_color"].mute = False
    gm.cycles.emission_sampling = 'AUTO'
    glass.visible_diffuse = glass.visible_glossy = glass.visible_transmission = True
    cy.samples = SAMPLES
    cy.max_bounces = 8
    cy.use_denoising = True
    set_view(True, float(OPT["exposure"]))

    def lights_off():
        bulb.energy = fill.energy = dusk.energy = 0.0
        shade_strength.default_value = 0.0
        win_strength.default_value = 0.0
        scene.world.node_tree.nodes["hdri_diffuse"].inputs[1].default_value = 0.0
        scene.world.node_tree.nodes["hdri_glossy"].inputs[1].default_value = 0.0

    if name == "spill":
        lights_off()
        for p in proxies:
            p.hide_render = False
        gb.inputs["Emission Color"].default_value = (1, 1, 1, 1)
        gb.inputs["Emission Strength"].default_value = state["spill_emission"]
        gb.inputs["Specular IOR Level"].default_value = 0.0
        set_view(True, state["spill_exposure"])
    elif name == "matte":
        lights_off()
        gb.inputs["Emission Color"].default_value = (1, 1, 1, 1)
        gb.inputs["Emission Strength"].default_value = 1.0
        gb.inputs["Specular IOR Level"].default_value = 0.0
        gm.node_tree.nodes["glass_color"].mute = True
        gm.cycles.emission_sampling = 'NONE'
        glass.visible_diffuse = glass.visible_glossy = glass.visible_transmission = False
        cy.max_bounces = 0
        cy.samples = 96
        cy.use_denoising = False
        set_view(False, 0.0)
    elif name == "reflection":
        # only the glass is seen; everything else still exists for it to reflect
        for o in scene.objects:
            if o.type in {'MESH', 'CURVE', 'FONT'} and o is not glass:
                o.visible_camera = False
        col = gm.node_tree.nodes["glass_color"]
        state["_glass_links"] = [(l.from_socket, l.to_socket) for l in gb.inputs["Base Color"].links]
        for l in list(gb.inputs["Base Color"].links):
            gm.node_tree.links.remove(l)
        gb.inputs["Base Color"].default_value = (0, 0, 0, 1)

    scene.render.filepath = os.path.join(OUT, f"{state['prefix'][name]}{SUFFIX}.png")
    print("RENDER", name, "->", scene.render.filepath)
    acquire_lock()
    try:
        t0 = time.time()
        render_with_fallback()
        print("RENDER TIME", name, round(time.time() - t0, 1), "s on", ACTIVE_DEVICE[0])
    finally:
        release_lock()

    if name == "reflection":
        for a, b_ in state["_glass_links"]:
            gm.node_tree.links.new(a, b_)

# ---------------------------------------------------------------- plate.json
def write_plate_json(cam):
    bpy.context.view_layer.update()

    def px(co):
        v = world_to_camera_view(scene, cam, Vector(co))
        return [round(v.x * WIDTH, 2), round((1.0 - v.y) * HEIGHT, 2)]
    hw, hh = SCR_W / 2.0, SCR_H / 2.0
    def lip_y(x, z):
        return GLASS_YC + sag(x, z) - 0.0012
    # extremes of the visible opening (mid-edges lie on the mask lip; corners are the bounding box's)
    left = px((-hw, lip_y(-hw, 0), SCR_CZ))
    right = px((hw, lip_y(hw, 0), SCR_CZ))
    top = px((0, lip_y(0, hh), SCR_CZ + hh))
    bottom = px((0, lip_y(0, -hh), SCR_CZ - hh))
    bbox = {"x": left[0], "y": top[1], "width": round(right[0] - left[0], 2), "height": round(bottom[1] - top[1], 2)}
    r_px = SCR_R / SCR_W * bbox["width"]
    data = {
        "image_size": [WIDTH, HEIGHT],
        "screen_bbox": bbox,
        "screen_corners": {
            "top_left": [bbox["x"], bbox["y"]],
            "top_right": [round(bbox["x"] + bbox["width"], 2), bbox["y"]],
            "bottom_right": [round(bbox["x"] + bbox["width"], 2), round(bbox["y"] + bbox["height"], 2)],
            "bottom_left": [bbox["x"], round(bbox["y"] + bbox["height"], 2)],
        },
        "screen_center": px((0, GLASS_YC, SCR_CZ)),
        "screen_aspect": round(bbox["width"] / bbox["height"], 5),
        "corner_radius_px": round(r_px, 2),
        "screen_width_fraction_of_frame": round(bbox["width"] / WIDTH, 5),
        "scale_to_fill_frame": round(WIDTH / bbox["width"], 5),
        "camera": {"focal_length_mm": LENS, "sensor_width_mm": 36.0, "f_stop": cam.data.dof.aperture_fstop,
                   "distance_to_screen_m": round(-cam.location.y + GLASS_YC, 4),
                   "off_axis_degrees": 0.0},
        "screen_metres": {"width": SCR_W, "height": round(SCR_H, 5), "corner_radius": SCR_R,
                          "tube_face_radius": GLASS_R},
        "notes": "Projected with world_to_camera_view from the mask lip that bounds the visible glass. "
                 "The glass is a 16:9 rounded rectangle; use screen_matte for the exact antialiased edge.",
    }
    with open(os.path.join(OUT, f"plate{SUFFIX}.json"), "w", encoding="utf-8") as fh:
        json.dump(data, fh, indent=2)
    print("PLATE", json.dumps(data["screen_bbox"]), "aspect", data["screen_aspect"])

# ---------------------------------------------------------------- main
build_materials()
build_television()
build_room()
build_lights()
PROXIES = build_bounce_proxies()
CAM = build_camera()
setup_render()
write_plate_json(CAM)

STATE = {
    "proxies": PROXIES,
    "bulb": bpy.data.objects["lamp_bulb"].data.energy,
    "fill": bpy.data.objects["fill"].data.energy,
    "dusk": bpy.data.objects["dusk"].data.energy,
    "shade": MATS["shade"].node_tree.nodes["shade_emission_strength"].inputs[1].default_value,
    "window": bpy.data.materials["window"].node_tree.nodes["window_strength"].inputs[1].default_value,
    "hdri_diffuse": 0.10,
    "hdri_glossy": 0.25,
    "spill_emission": float(OPT.get("spill_emission", 6.0)),
    "spill_exposure": float(OPT.get("spill_exposure", 0.0)),
    "prefix": {"off": "plate_off", "spill": "plate_spill", "matte": "screen_matte", "reflection": "glass_reflection_raw"},
}
if os.environ.get("TV3D_SAVE_BLEND"):
    bpy.ops.wm.save_as_mainfile(filepath=os.environ["TV3D_SAVE_BLEND"])
for p in [s for s in OPT["passes"].split(",") if s]:
    render_pass(p, STATE)
print("DONE")
