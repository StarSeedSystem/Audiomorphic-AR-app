#!/usr/bin/env python3
"""
StarSeed · Colección "Pioneros" v2 — 12 tarjetas NFT 3D/4D + símbolo StarSeed 3D rediseñado.

Cada tarjeta tiene:
  - Un símbolo StarSeed 3D rediseñado (dos círculos Luz/Materia con bisel metálico en "8",
    diamante de doble trinidad RGB arriba / RYB abajo y ojo central con destello).
    Tres estilos de construcción: vitral de cristal facetado, esmalte cloisonné y neón.
  - Una geometría sagrada única que rodea el símbolo (Flor de la Vida, Semilla de la Vida,
    astrolabio, Sri Yantra, Fruto de la Vida, Cubo de Metatrón, Árbol de la Vida, sólidos
    platónicos, toroide, espiral áurea, red de vector equilibrio, Merkaba).
  - Un material base hiperrealista único (nogal tallado, mármol con vetas de oro, bronce con
    pátina, obsidiana, nácar, titanio anodizado, raíz de madera, geoda de amatista, meteorito,
    cobre martillado, lapislázuli, acero damasco) horneado a texturas para el .glb.
  - Capas animables por el visor web (SacredGeometry4D, OuterOrbit4D, FlowerOfLifeLayer) con
    la propiedad extra "spin" (0 = no gira, solo paralaje).

Uso (Blender 5.2 o el módulo `bpy` de PyPI):
  blender -b --factory-startup -P scripts/blender/generate_pioneros_v2.py
  blender -b --factory-startup -P scripts/blender/generate_pioneros_v2.py -- --only 1,4 --samples 64
  blender -b --factory-startup -P scripts/blender/generate_pioneros_v2.py -- --symbol-only
  python generate_pioneros_v2.py --only 1           (con `pip install bpy`)
Opciones: --only N,N  --samples N  --no-glb  --no-render  --symbol-only  --no-symbol  --draft
"""

import math
import os
import random
import sys
import time

import bpy
import bmesh
from mathutils import Matrix, Vector

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
FONT_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "fonts", "Cinzel.ttf")
CARDS_OUT_DIR = os.path.join(ROOT_DIR, "public", "cards")
PREVIEWS_DIR = os.path.join(CARDS_OUT_DIR, "previews")
RENDERS_DIR = os.path.join(ROOT_DIR, "docs", "cards", "renders")
SYMBOL_OUT = os.path.join(ROOT_DIR, "public", "starseed", "starseed-simbolo-3d.png")
BAKE_DIR = os.path.join(ROOT_DIR, "docs", "cards", "bake")

PHI = (1.0 + 5.0 ** 0.5) / 2.0

# ---------------------------------------------------------------------------
# Card layout constants (metres, card lies in XY, front faces +Z)
# ---------------------------------------------------------------------------
HW, HH, CR = 0.315, 0.440, 0.040          # card half width / half height / corner radius
# StarSeed symbol = vesica piscis: two circles of radius SYM_R with centres SYM_R apart
# (±SYM_R/2 on y). Total height 3·SYM_R (pole to pole), width 2·SYM_R.
SYM_R = 0.160
SYM_BAND = 0.011                          # width of each circle's metal ring


def col(hex_or_tuple, a=1.0):
    if isinstance(hex_or_tuple, str):
        h = hex_or_tuple.lstrip("#")
        r, g, b = (int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4))
        # sRGB -> linear
        lin = lambda c: c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
        return (lin(r), lin(g), lin(b), a)
    return tuple(hex_or_tuple) if len(hex_or_tuple) == 4 else (*hex_or_tuple, a)


# ---------------------------------------------------------------------------
# Metal / mineral presets (linear base colours, PBR)
# ---------------------------------------------------------------------------
METALS = {
    "steel": dict(base=col("#c9ccd1"), rough=0.26, aniso=0.75),
    "silver": dict(base=col("#e8eaee"), rough=0.18, aniso=0.6),
    "platinum": dict(base=col("#dcdde2"), rough=0.14, aniso=0.4),
    "gold": dict(base=col("#f2c25c"), rough=0.20, aniso=0.3),
    "rose_gold": dict(base=col("#ecb39b"), rough=0.20, aniso=0.4),
    "copper": dict(base=col("#e39a6c"), rough=0.27, aniso=0.3),
    "bronze": dict(base=col("#b98a52"), rough=0.34, aniso=0.2),
    "verdigris_bronze": dict(base=col("#8f7a55"), rough=0.42, aniso=0.1),
    "titanium": dict(base=col("#9ea3ab"), rough=0.24, aniso=0.8),
    "black_titanium": dict(base=col("#3a3d44"), rough=0.22, aniso=0.6),
    "gunmetal": dict(base=col("#5b6068"), rough=0.30, aniso=0.6),
    "black_gold": dict(base=col("#2b2418"), rough=0.18, aniso=0.3),
}

# ---------------------------------------------------------------------------
# The 12 designs
# ---------------------------------------------------------------------------
SPECS = [
    dict(num=1, slug="pioneros-01", title="TEJEDORES DEL MICELIO", plate="walnut", geometry="flower_of_life",
         symbol="glass", eye="porcelain", ring="steel", frame="bronze", inlay="gold",
         upper="steel_disc", lower="obsidian_disc", crystals=("quartz", "amethyst"), rocks=True,
         film=(380, 620), accent=col("#f5b547"), cam=(-0.20, -0.10, 1.55)),
    dict(num=2, slug="pioneros-02", title="SEMILLA DE LA LUZ", plate="marble_gold", geometry="seed_of_life",
         symbol="enamel", eye="porcelain", ring="gold", frame="gold", inlay="gold",
         upper="pearl_disc", lower="obsidian_disc", crystals=("quartz", "citrine"), rocks=False,
         film=(320, 540), accent=col("#ffd36b"), cam=(0.20, -0.10, 1.55)),
    dict(num=3, slug="pioneros-03", title="OJO DE LA VESICA", plate="bronze_patina", geometry="astrolabe",
         symbol="neon", eye="crystal_lens", ring="verdigris_bronze", frame="verdigris_bronze", inlay="bronze",
         upper="steel_disc", lower="circuit_disc", crystals=("quartz", "smoky"), rocks=True,
         film=(420, 650), accent=col("#39e1ff"), cam=(-0.18, -0.12, 1.55)),
    dict(num=4, slug="pioneros-04", title="PRISMA DE LA TRINIDAD", plate="obsidian", geometry="sri_yantra",
         symbol="glass", eye="crystal_orb", ring="platinum", frame="black_titanium", inlay="platinum",
         upper="platinum_disc", lower="obsidian_disc", crystals=("quartz", "quartz"), rocks=False,
         film=(350, 680), accent=col("#ffffff"), cam=(0.18, -0.12, 1.55)),
    dict(num=5, slug="pioneros-05", title="FLOR DEL ÉTER", plate="nacre", geometry="fruit_of_life",
         symbol="enamel", eye="porcelain", ring="rose_gold", frame="rose_gold", inlay="rose_gold",
         upper="pearl_disc", lower="lacquer_disc", crystals=("moonstone", "rose_quartz"), rocks=False,
         film=(400, 600), accent=col("#f8a8d8"), cam=(-0.20, -0.08, 1.55)),
    dict(num=6, slug="pioneros-06", title="CUBO DE METATRÓN", plate="anodized_titanium", geometry="metatron",
         symbol="glass", eye="crystal_lens", ring="titanium", frame="titanium", inlay="gold",
         upper="steel_disc", lower="gunmetal_disc", crystals=("quartz", "aquamarine"), rocks=False,
         film=(370, 590), accent=col("#4fd1ff"), cam=(0.20, -0.08, 1.55)),
    dict(num=7, slug="pioneros-07", title="RAÍCES CUÁNTICAS", plate="burl_wood", geometry="tree_of_life",
         symbol="neon", eye="crystal_orb", ring="copper", frame="copper", inlay="copper",
         upper="steel_disc", lower="obsidian_disc", crystals=("emerald", "smoky"), rocks=True,
         film=(410, 610), accent=col("#3dffa0"), cam=(-0.18, -0.10, 1.55)),
    dict(num=8, slug="pioneros-08", title="CRISTAL DE AMATISTA", plate="amethyst_geode", geometry="platonic",
         symbol="glass", eye="crystal_orb", ring="silver", frame="silver", inlay="silver",
         upper="silver_disc", lower="obsidian_disc", crystals=("amethyst", "quartz"), rocks=True,
         film=(460, 700), accent=col("#c58cff"), cam=(0.18, -0.10, 1.55)),
    dict(num=9, slug="pioneros-09", title="PUERTA DE LA MALLA", plate="meteorite", geometry="torus",
         symbol="neon", eye="crystal_lens", ring="gunmetal", frame="gunmetal", inlay="titanium",
         upper="steel_disc", lower="circuit_disc", crystals=("black_tourmaline", "quartz"), rocks=True,
         film=(340, 560), accent=col("#5cc8ff"), cam=(-0.20, -0.12, 1.55)),
    dict(num=10, slug="pioneros-10", title="ALQUIMISTA DEL SONIDO", plate="hammered_copper", geometry="golden_spiral",
         symbol="enamel", eye="porcelain", ring="copper", frame="copper", inlay="gold",
         upper="silver_disc", lower="lacquer_disc", crystals=("citrine", "carnelian"), rocks=False,
         film=(390, 640), accent=col("#ff9a5c"), cam=(0.20, -0.12, 1.55)),
    dict(num=11, slug="pioneros-11", title="CORONA DE NEURONAS", plate="lapis", geometry="vector_equilibrium",
         symbol="glass", eye="crystal_lens", ring="gold", frame="gold", inlay="gold",
         upper="pearl_disc", lower="obsidian_disc", crystals=("sapphire", "quartz"), rocks=False,
         film=(360, 580), accent=col("#38c6ff"), cam=(-0.18, -0.08, 1.55)),
    dict(num=12, slug="pioneros-12", title="NEXO SOBERANO", plate="damascus", geometry="merkaba",
         symbol="neon", eye="crystal_orb", ring="black_gold", frame="black_gold", inlay="gold",
         upper="platinum_disc", lower="obsidian_disc", crystals=("quartz", "amethyst"), rocks=True,
         film=(300, 720), accent=col("#f3d27a"), cam=(0.18, -0.08, 1.55)),
]

CRYSTALS = {
    "quartz": dict(color=col("#f4f8ff"), ior=1.544, rough=0.03),
    "amethyst": dict(color=col("#9b4dff"), ior=1.544, rough=0.04),
    "citrine": dict(color=col("#ffb21e"), ior=1.544, rough=0.04),
    "smoky": dict(color=col("#7a6a5a"), ior=1.544, rough=0.05),
    "rose_quartz": dict(color=col("#ffb6cf"), ior=1.544, rough=0.08),
    "moonstone": dict(color=col("#dfe9ff"), ior=1.52, rough=0.12),
    "aquamarine": dict(color=col("#7fe3ff"), ior=1.57, rough=0.03),
    "emerald": dict(color=col("#2bd17a"), ior=1.57, rough=0.04),
    "black_tourmaline": dict(color=col("#15171c"), ior=1.62, rough=0.10),
    "carnelian": dict(color=col("#ff5a2a"), ior=1.54, rough=0.10),
    "sapphire": dict(color=col("#2f62ff"), ior=1.77, rough=0.03),
}

TRINITY = {
    "red": col("#ff1a12"),
    "green": col("#12e040"),
    "blue": col("#1d4dff"),
    "yellow": col("#ffd400"),
}


# ---------------------------------------------------------------------------
# Scene helpers
# ---------------------------------------------------------------------------
def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def new_collection(name, parent=None):
    c = bpy.data.collections.new(name)
    (parent.children if parent else bpy.context.scene.collection.children).link(c)
    return c


def link(obj, collection):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    collection.objects.link(obj)


def obj_from_bm(name, bm, mat, collection, smooth=True, location=None, uv_box=None):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if uv_box is not None:
        (x0, y0, x1, y1) = uv_box
        uv = bm.loops.layers.uv.new("UVMap")
        for f in bm.faces:
            for lp in f.loops:
                co = lp.vert.co
                lp[uv].uv = ((co.x - x0) / (x1 - x0), (co.y - y0) / (y1 - y0))
    mesh = bpy.data.meshes.new(name + "_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    mesh.polygons.foreach_set("use_smooth", [smooth] * len(mesh.polygons))
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    if location is not None:
        obj.location = Vector(location)
    if mat is not None:
        obj.data.materials.append(mat)
    link(obj, collection)
    return obj


def bevel(obj, width=0.0010, segments=2, angle=35.0):
    m = obj.modifiers.new("Bevel", "BEVEL")
    m.width = width
    m.segments = segments
    m.limit_method = "ANGLE"
    m.angle_limit = math.radians(angle)
    m.harden_normals = False
    wn = obj.modifiers.new("WeightedNormal", "WEIGHTED_NORMAL")
    wn.keep_sharp = True
    return obj


# ---------------------------------------------------------------------------
# 2D profiles
# ---------------------------------------------------------------------------
def circle_pts(cx, cy, r, n=96, start=0.0):
    return [(cx + r * math.cos(start + 2 * math.pi * i / n), cy + r * math.sin(start + 2 * math.pi * i / n)) for i in range(n)]


def rounded_rect(hw, hh, r, n_corner=10):
    pts = []
    corners = [(hw - r, hh - r, 0.0), (-hw + r, hh - r, 0.5 * math.pi), (-hw + r, -hh + r, math.pi), (hw - r, -hh + r, 1.5 * math.pi)]
    for cx, cy, a0 in corners:
        for k in range(n_corner + 1):
            a = a0 + 0.5 * math.pi * k / n_corner
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def almond_pts(rx, ry, n=64, power=1.30):
    pts = []
    for i in range(n):
        a = 2 * math.pi * i / n
        ca, sa = math.cos(a), math.sin(a)
        pts.append((rx * ca, math.copysign(abs(sa) ** power, sa) * ry))
    return pts


# ---------------------------------------------------------------------------
# Mesh primitives
# ---------------------------------------------------------------------------
def bm_prism(bm, pts, z0, z1):
    bot = [bm.verts.new((x, y, z0)) for x, y in pts]
    top = [bm.verts.new((x, y, z1)) for x, y in pts]
    n = len(pts)
    bm.faces.new(list(reversed(bot)))
    bm.faces.new(top)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new([bot[i], bot[j], top[j], top[i]])


def bm_band(bm, outer, inner, z0, z1):
    n = len(outer)
    ob = [bm.verts.new((x, y, z0)) for x, y in outer]
    ot = [bm.verts.new((x, y, z1)) for x, y in outer]
    ib = [bm.verts.new((x, y, z0)) for x, y in inner]
    it = [bm.verts.new((x, y, z1)) for x, y in inner]
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new([ob[i], ob[j], ot[j], ot[i]])
        bm.faces.new([it[i], it[j], ib[j], ib[i]])
        bm.faces.new([ot[i], ot[j], it[j], it[i]])
        bm.faces.new([ib[i], ib[j], ob[j], ob[i]])


def bm_torus(bm, center, radius, minor, segs=72, msegs=8, rot=None, scale_z=1.0):
    rot = rot or Matrix.Identity(3)
    c = Vector(center)
    rings = []
    for i in range(segs):
        th = 2 * math.pi * i / segs
        ring = []
        for j in range(msegs):
            ph = 2 * math.pi * j / msegs
            rr = radius + minor * math.cos(ph)
            p = Vector((rr * math.cos(th), rr * math.sin(th), minor * math.sin(ph)))
            p = rot @ p
            p.z *= scale_z
            ring.append(bm.verts.new(c + p))
        rings.append(ring)
    for i in range(segs):
        ni = (i + 1) % segs
        for j in range(msegs):
            nj = (j + 1) % msegs
            bm.faces.new([rings[i][j], rings[ni][j], rings[ni][nj], rings[i][nj]])


def bm_strut(bm, p1, p2, radius=0.0014, segs=8):
    v1, v2 = Vector(p1), Vector(p2)
    d = v2 - v1
    if d.length < 1e-6:
        return
    rot = d.normalized().to_track_quat("Z", "Y").to_matrix()
    r1, r2 = [], []
    for i in range(segs):
        a = 2 * math.pi * i / segs
        off = rot @ Vector((radius * math.cos(a), radius * math.sin(a), 0.0))
        r1.append(bm.verts.new(v1 + off))
        r2.append(bm.verts.new(v2 + off))
    bm.faces.new(list(reversed(r1)))
    bm.faces.new(r2)
    for i in range(segs):
        j = (i + 1) % segs
        bm.faces.new([r1[i], r1[j], r2[j], r2[i]])


def bm_polyline(bm, pts, radius=0.0014, closed=False, segs=8):
    """Swept tube along a polyline with mitred joints (no gaps)."""
    pts = [Vector(p) for p in pts]
    n = len(pts)
    if n < 2:
        return
    rings = []
    count = n if closed else n
    for i in range(count):
        p = pts[i]
        if closed:
            t_in = (p - pts[i - 1]).normalized()
            t_out = (pts[(i + 1) % n] - p).normalized()
        else:
            t_in = (p - pts[i - 1]).normalized() if i > 0 else (pts[1] - p).normalized()
            t_out = (pts[i + 1] - p).normalized() if i < n - 1 else t_in
        t = (t_in + t_out)
        if t.length < 1e-6:
            t = t_out
        t.normalize()
        rot = t.to_track_quat("Z", "Y").to_matrix()
        ring = []
        for k in range(segs):
            a = 2 * math.pi * k / segs
            ring.append(bm.verts.new(p + rot @ Vector((radius * math.cos(a), radius * math.sin(a), 0.0))))
        rings.append(ring)
    last = len(rings) if closed else len(rings) - 1
    for i in range(last):
        a_r, b_r = rings[i], rings[(i + 1) % len(rings)]
        for k in range(segs):
            kk = (k + 1) % segs
            bm.faces.new([a_r[k], a_r[kk], b_r[kk], b_r[k]])
    if not closed:
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])


def bm_sphere(bm, center, radius, u=16, v=10, scale_z=1.0):
    m = Matrix.Translation(Vector(center)) @ Matrix.Diagonal((1.0, 1.0, scale_z, 1.0))
    bmesh.ops.create_uvsphere(bm, u_segments=u, v_segments=v, radius=radius, matrix=m)


def bm_ico(bm, center, radius, subdiv=1):
    m = Matrix.Translation(Vector(center))
    bmesh.ops.create_icosphere(bm, subdivisions=subdiv, radius=radius, matrix=m)


def bm_circle_wire(bm, cx, cy, z, r, tube, segs=72):
    bm_torus(bm, (cx, cy, z), r, tube, segs, 6)


def faceted_triangle(bm, apex, left, right, z0, height, ridge=True, inset=0.0):
    """Faceted glass/enamel triangle tile with optional central ridge (pyramid facets)."""
    cx = (apex[0] + left[0] + right[0]) / 3.0
    cy = (apex[1] + left[1] + right[1]) / 3.0

    def ins(p, f):
        return (cx + (p[0] - cx) * f, cy + (p[1] - cy) * f)

    a, l, r = ins(apex, 1 - inset), ins(left, 1 - inset), ins(right, 1 - inset)
    ba = bm.verts.new((a[0], a[1], z0))
    bl = bm.verts.new((l[0], l[1], z0))
    br = bm.verts.new((r[0], r[1], z0))
    if ridge:
        top = bm.verts.new((cx, cy, z0 + height))
        ea = bm.verts.new((*ins(apex, 0.92), z0 + height * 0.35))
        el = bm.verts.new((*ins(left, 0.92), z0 + height * 0.35))
        er = bm.verts.new((*ins(right, 0.92), z0 + height * 0.35))
        bm.faces.new([ba, br, bl])
        bm.faces.new([ba, bl, el, ea])
        bm.faces.new([bl, br, er, el])
        bm.faces.new([br, ba, ea, er])
        bm.faces.new([ea, el, top])
        bm.faces.new([el, er, top])
        bm.faces.new([er, ea, top])
    else:
        ta = bm.verts.new((*ins(apex, 0.94), z0 + height))
        tl = bm.verts.new((*ins(left, 0.94), z0 + height))
        tr = bm.verts.new((*ins(right, 0.94), z0 + height))
        bm.faces.new([ba, br, bl])
        bm.faces.new([ta, tl, tr])
        bm.faces.new([bl, br, tr, tl])
        bm.faces.new([br, ba, ta, tr])
        bm.faces.new([ba, bl, tl, ta])


def hex_crystal(bm, base, direction, length, radius, twist=0.0):
    segs = 6
    shoulder = length * 0.74
    rot = Vector(direction).normalized().to_track_quat("Z", "Y").to_matrix().to_4x4()
    tf = Matrix.Translation(Vector(base)) @ rot @ Matrix.Rotation(twist, 4, "Z")
    ring_b, ring_s = [], []
    for i in range(segs):
        a = 2 * math.pi * i / segs
        ring_b.append(bm.verts.new(tf @ Vector((radius * math.cos(a), radius * math.sin(a), 0.0))))
        ring_s.append(bm.verts.new(tf @ Vector((radius * 0.96 * math.cos(a), radius * 0.96 * math.sin(a), shoulder))))
    tip = bm.verts.new(tf @ Vector((radius * 0.08, 0.0, length)))
    bm.faces.new(list(reversed(ring_b)))
    for i in range(segs):
        j = (i + 1) % segs
        bm.faces.new([ring_b[i], ring_b[j], ring_s[j], ring_s[i]])
        bm.faces.new([ring_s[i], ring_s[j], tip])


def text_obj(name, body, pos, size, depth, mat, collection, rot=(0.0, 0.0, 0.0), spacing=1.08):
    curve = bpy.data.curves.new(name + "_Txt", type="FONT")
    curve.body = body
    if os.path.exists(FONT_PATH):
        try:
            curve.font = bpy.data.fonts.load(FONT_PATH, check_existing=True)
        except Exception:
            pass
    curve.align_x = "CENTER"
    curve.align_y = "CENTER"
    curve.size = size
    curve.resolution_u = 2
    curve.extrude = depth
    curve.bevel_depth = 0.0
    curve.space_character = spacing
    tmp = bpy.data.objects.new(name + "_Tmp", curve)
    link(tmp, collection)
    bpy.context.view_layer.update()
    mesh = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(tmp, do_unlink=True)
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=depth * 0.05)
    bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(2.0), verts=bm.verts, edges=bm.edges)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    while mesh.uv_layers:
        mesh.uv_layers.remove(mesh.uv_layers[0])
    mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(pos)
    obj.rotation_euler = rot
    obj.data.materials.append(mat)
    link(obj, collection)
    return obj


# ---------------------------------------------------------------------------
# Node graph helper
# ---------------------------------------------------------------------------
class Graph:
    def __init__(self, mat):
        self.nt = mat.node_tree
        self.nt.nodes.clear()
        self.out = self.nt.nodes.new("ShaderNodeOutputMaterial")
        self.bsdf = self.nt.nodes.new("ShaderNodeBsdfPrincipled")
        self.nt.links.new(self.bsdf.outputs["BSDF"], self.out.inputs["Surface"])

    def n(self, kind, **inputs):
        node = self.nt.nodes.new(kind)
        for k, v in inputs.items():
            if k.startswith("_"):
                setattr(node, k[1:], v)
            elif k in node.inputs:
                node.inputs[k].default_value = v
        return node

    def l(self, a, b):
        self.nt.links.new(a, b)

    def set(self, **inputs):
        for k, v in inputs.items():
            key = k.replace("_", " ")
            if key in self.bsdf.inputs:
                self.bsdf.inputs[key].default_value = v

    def coords(self, scale=(1, 1, 1), loc=(0, 0, 0), rot=(0, 0, 0), space="Object"):
        tc = self.n("ShaderNodeTexCoord")
        mp = self.n("ShaderNodeMapping")
        mp.inputs["Scale"].default_value = scale
        mp.inputs["Location"].default_value = loc
        mp.inputs["Rotation"].default_value = rot
        self.l(tc.outputs[space], mp.inputs["Vector"])
        return mp.outputs["Vector"]

    def noise(self, vec, scale=5.0, detail=6.0, rough=0.55, distortion=0.0):
        nz = self.n("ShaderNodeTexNoise", Scale=scale, Detail=detail, Roughness=rough, Distortion=distortion)
        self.l(vec, nz.inputs["Vector"])
        return nz

    def ramp(self, fac, stops, interp="LINEAR"):
        r = self.n("ShaderNodeValToRGB")
        r.color_ramp.interpolation = interp
        el = r.color_ramp.elements
        el[0].position, el[0].color = stops[0][0], stops[0][1]
        el[1].position, el[1].color = stops[-1][0], stops[-1][1]
        for p, c in stops[1:-1]:
            e = el.new(p)
            e.color = c
        self.l(fac, r.inputs["Fac"])
        return r.outputs["Color"]

    def mix(self, fac, a, b, blend="MIX"):
        m = self.n("ShaderNodeMix", _data_type="RGBA", _blend_type=blend)
        if isinstance(fac, (int, float)):
            m.inputs[0].default_value = fac
        else:
            self.l(fac, m.inputs[0])
        for idx, v in ((6, a), (7, b)):
            if isinstance(v, tuple):
                m.inputs[idx].default_value = v
            else:
                self.l(v, m.inputs[idx])
        return m.outputs[2]

    def math(self, op, a, b=0.0, clamp=False):
        m = self.n("ShaderNodeMath", _operation=op, _use_clamp=clamp)
        for idx, v in ((0, a), (1, b)):
            if isinstance(v, (int, float)):
                m.inputs[idx].default_value = v
            else:
                self.l(v, m.inputs[idx])
        return m.outputs[0]

    def maprange(self, v, a0, a1, b0, b1):
        m = self.n("ShaderNodeMapRange")
        m.inputs["From Min"].default_value = a0
        m.inputs["From Max"].default_value = a1
        m.inputs["To Min"].default_value = b0
        m.inputs["To Max"].default_value = b1
        self.l(v, m.inputs["Value"])
        return m.outputs["Result"]

    def bump(self, height, strength=0.3, distance=0.002, normal=None):
        b = self.n("ShaderNodeBump", Strength=strength, Distance=distance)
        self.l(height, b.inputs["Height"])
        if normal is not None:
            self.l(normal, b.inputs["Normal"])
        return b.outputs["Normal"]

    def tag(self, label, socket):
        """Reroute node tagged for baking (BAKE_COLOR / BAKE_ROUGH / BAKE_METAL)."""
        rr = self.nt.nodes.new("NodeReroute")
        rr.label = label
        self.l(socket, rr.inputs[0])
        return rr.outputs[0]


def pbr(name, base, metallic=0.0, rough=0.3, coat=0.0, coat_rough=0.05, ior=1.5, trans=0.0,
        emit=None, emit_strength=0.0, film=0.0, film_ior=1.4, aniso=0.0, sheen=0.0, spec=0.5):
    mat = bpy.data.materials.new(name)
    g = Graph(mat)
    g.set(Base_Color=base, Metallic=metallic, Roughness=rough, Coat_Weight=coat, Coat_Roughness=coat_rough,
          IOR=ior, Transmission_Weight=trans, Thin_Film_Thickness=film, Thin_Film_IOR=film_ior,
          Anisotropic=aniso, Sheen_Weight=sheen)
    if emit is not None:
        g.set(Emission_Color=emit, Emission_Strength=emit_strength)
    return mat


def metal_mat(name, key, film=0.0, hammer=0.0, glow=None, glow_strength=0.0):
    m = METALS[key]
    mat = pbr(name, m["base"], metallic=1.0, rough=m["rough"], aniso=m["aniso"], film=film, film_ior=1.30,
              emit=glow, emit_strength=glow_strength, coat=0.25 if key in ("black_gold", "black_titanium") else 0.0)
    if key == "verdigris_bronze" or hammer > 0:
        g = Graph.__new__(Graph)
        g.nt = mat.node_tree
        g.bsdf = [n for n in g.nt.nodes if n.type == "BSDF_PRINCIPLED"][0]
        vec = g.coords((1, 1, 1))
        nz = g.noise(vec, 60.0, 8.0, 0.6)
        g.l(g.bump(nz.outputs["Fac"], 0.25 + hammer, 0.0008), g.bsdf.inputs["Normal"])
        if key == "verdigris_bronze":
            patina = g.noise(vec, 18.0, 10.0, 0.7, 0.4)
            mask = g.maprange(patina.outputs["Fac"], 0.60, 0.70, 0.0, 1.0)
            g.l(g.mix(mask, m["base"], col("#3a8f7c")), g.bsdf.inputs["Base Color"])
            g.l(g.maprange(patina.outputs["Fac"], 0.60, 0.70, 1.0, 0.0), g.bsdf.inputs["Metallic"])
            g.l(g.maprange(patina.outputs["Fac"], 0.60, 0.70, 0.35, 0.8), g.bsdf.inputs["Roughness"])
    return mat


def crystal_mat(name, key, film=520.0):
    c = CRYSTALS[key]
    opaque = key in ("black_tourmaline",)
    return pbr(name, c["color"], metallic=0.0, rough=c["rough"], ior=c["ior"], trans=0.0 if opaque else 0.85,
               coat=1.0, coat_rough=0.02, film=film, film_ior=1.36,
               emit=c["color"], emit_strength=0.0 if opaque else 0.25)


# ---------------------------------------------------------------------------
# Hyper-real plate materials (procedural, baked to textures for the .glb)
# ---------------------------------------------------------------------------
def plate_material(kind, spec):
    mat = bpy.data.materials.new("Mat_Plate_" + kind)
    g = Graph(mat)
    metal = 0.0
    coat = 0.0
    film = 0.0

    if kind in ("walnut", "burl_wood"):
        if True:
            burl = kind == "burl_wood"
            vec = g.coords((1.0, 1.0, 1.0))
            warp = g.noise(g.coords((2.0, 0.6, 2.0) if not burl else (3.0, 3.0, 3.0)), 1.6 if not burl else 3.5, 8.0, 0.62)
            wv = g.n("ShaderNodeVectorMath", _operation="ADD")
            g.l(vec, wv.inputs[0])
            sc = g.n("ShaderNodeVectorMath", _operation="SCALE", Scale=0.10 if not burl else 0.35)
            g.l(warp.outputs["Color"], sc.inputs[0])
            g.l(sc.outputs["Vector"], wv.inputs[1])
            mp = g.n("ShaderNodeMapping")
            mp.inputs["Scale"].default_value = (1.0, 0.08, 1.0) if not burl else (1.0, 0.5, 1.0)
            g.l(wv.outputs["Vector"], mp.inputs["Vector"])
            wave = g.n("ShaderNodeTexWave", _wave_type="RINGS", _rings_direction="Y", Scale=14.0, Distortion=2.5,
                       Detail=4.0, **{"Detail Scale": 3.0, "Detail Roughness": 0.6})
            g.l(mp.outputs["Vector"], wave.inputs["Vector"])
            grain = g.math("POWER", wave.outputs["Fac"], 1.6)
            tone = g.noise(g.coords((3.0, 0.5, 3.0)), 2.0, 4.0, 0.5)
            if burl:
                colr = g.ramp(grain, [(0.0, col("#7a4a22")), (0.45, col("#5a3216")), (0.8, col("#2e180a")), (1.0, col("#170b04"))])
                colr = g.mix(g.math("MULTIPLY", tone.outputs["Fac"], 0.6), colr, col("#a8692e"))
            else:
                colr = g.ramp(grain, [(0.0, col("#3a2213")), (0.55, col("#2a170c")), (0.85, col("#1c0f07")), (1.0, col("#140a05"))])
                colr = g.mix(g.math("MULTIPLY", tone.outputs["Fac"], 0.55), colr, col("#5a3a22"))
            pores = g.noise(g.coords((600.0, 12.0, 600.0)), 1.0, 2.0, 0.5)
            pmask = g.maprange(pores.outputs["Fac"], 0.62, 0.72, 0.0, 1.0)
            colr = g.mix(g.math("MULTIPLY", pmask, 0.5), colr, col("#0c0603"))
            rough = g.maprange(pmask, 0.0, 1.0, 0.30, 0.55)
            height = g.math("SUBTRACT", g.math("MULTIPLY", grain, 0.4), pmask)
            nrm = g.bump(height, 0.18, 0.0008)
            coat = 0.7

    elif kind == "marble_gold":
        vec = g.coords((2.2, 2.2, 2.2))
        nz = g.noise(vec, 2.5, 12.0, 0.62, 2.2)
        wave = g.n("ShaderNodeTexWave", _wave_type="BANDS", _bands_direction="DIAGONAL", Scale=1.6, Distortion=18.0,
                   Detail=10.0, **{"Detail Roughness": 0.7})
        g.l(vec, wave.inputs["Vector"])
        vein = g.maprange(wave.outputs["Fac"], 0.0, 0.08, 1.0, 0.0)
        gold = g.maprange(wave.outputs["Fac"], 0.0, 0.03, 1.0, 0.0)
        base = g.ramp(nz.outputs["Fac"], [(0.0, col("#e9e7e2")), (0.6, col("#f7f6f3")), (1.0, col("#d9d7d3"))])
        base = g.mix(g.math("MULTIPLY", vein, 0.55), base, col("#8a8c92"))
        colr = g.mix(gold, base, col("#e8b04a"))
        metal = g.tag("BAKE_METAL", gold)
        rough = g.maprange(gold, 0.0, 1.0, 0.12, 0.18)
        nrm = g.bump(gold, 0.15, 0.0006)
        coat = 0.8

    elif kind == "bronze_patina":
        vec = g.coords((2.0, 2.0, 2.0))
        nz = g.noise(vec, 5.0, 12.0, 0.65, 0.6)
        pits = g.noise(vec, 90.0, 4.0, 0.5)
        mask = g.maprange(nz.outputs["Fac"], 0.56, 0.68, 0.0, 1.0)
        bronze = g.ramp(pits.outputs["Fac"], [(0.0, col("#3e2812")), (0.6, col("#8a6236")), (1.0, col("#b08450"))])
        patina = g.ramp(nz.outputs["Fac"], [(0.0, col("#1d5a50")), (0.7, col("#3a8f7c")), (1.0, col("#7cc4ad"))])
        colr = g.mix(mask, bronze, patina)
        metal = g.tag("BAKE_METAL", g.math("SUBTRACT", 1.0, mask, True))
        rough = g.maprange(mask, 0.0, 1.0, 0.32, 0.85)
        nrm = g.bump(g.math("ADD", mask, g.math("MULTIPLY", pits.outputs["Fac"], 0.4)), 0.4, 0.0012)

    elif kind == "obsidian":
        vec = g.coords((1.5, 1.5, 1.5))
        nz = g.noise(vec, 3.0, 8.0, 0.6, 1.2)
        wave = g.n("ShaderNodeTexWave", _wave_type="BANDS", Scale=3.0, Distortion=6.0, Detail=4.0)
        g.l(vec, wave.inputs["Vector"])
        sheen = g.maprange(nz.outputs["Fac"], 0.55, 0.75, 0.0, 1.0)
        colr = g.mix(g.math("MULTIPLY", sheen, 0.35), col("#040506"), col("#2a2238"))
        colr = g.mix(g.math("MULTIPLY", nz.outputs["Fac"], 0.3), colr, col("#0b1a24"))
        rough = g.maprange(nz.outputs["Fac"], 0.0, 1.0, 0.04, 0.10)
        nrm = g.bump(nz.outputs["Fac"], 0.05, 0.0006)
        coat = 1.0
        film = 520.0

    elif kind == "nacre":
        vec = g.coords((2.0, 2.0, 2.0))
        nz = g.noise(vec, 4.0, 6.0, 0.6, 3.0)
        wave = g.n("ShaderNodeTexWave", _wave_type="RINGS", Scale=7.0, Distortion=10.0, Detail=6.0)
        g.l(vec, wave.inputs["Vector"])
        colr = g.ramp(g.math("ADD", wave.outputs["Fac"], g.math("MULTIPLY", nz.outputs["Fac"], 0.5)),
                      [(0.0, col("#e7dcf7")), (0.25, col("#c9e7f2")), (0.5, col("#f6d6e6")), (0.75, col("#d6f0dd")), (1.0, col("#efe4c8"))], "B_SPLINE")
        rough = g.maprange(nz.outputs["Fac"], 0.0, 1.0, 0.10, 0.20)
        nrm = g.bump(wave.outputs["Fac"], 0.12, 0.0006)
        coat = 1.0
        film = 680.0

    elif kind == "anodized_titanium":
        vec = g.coords((1.0, 1.0, 1.0))
        grad = g.n("ShaderNodeTexGradient", _gradient_type="SPHERICAL")
        g.l(g.coords((2.6, 2.0, 1.0)), grad.inputs["Vector"])
        nz = g.noise(vec, 4.0, 6.0, 0.55, 0.8)
        f = g.math("ADD", grad.outputs["Fac"], g.math("MULTIPLY", nz.outputs["Fac"], 0.25))
        colr = g.ramp(f, [(0.0, col("#3a2a6a")), (0.25, col("#2f5fd0")), (0.45, col("#28b7c6")), (0.65, col("#d6b45a")), (0.85, col("#a8551f")), (1.0, col("#5a2c6c"))], "B_SPLINE")
        brush = g.noise(g.coords((400.0, 2.0, 2.0)), 1.0, 2.0, 0.5)
        metal = 1.0
        rough = g.maprange(brush.outputs["Fac"], 0.0, 1.0, 0.18, 0.30)
        nrm = g.bump(brush.outputs["Fac"], 0.08, 0.0005)

    elif kind == "amethyst_geode":
        vec = g.coords((1.0, 1.0, 1.0))
        vor = g.n("ShaderNodeTexVoronoi", Scale=34.0, Randomness=0.9)
        g.l(vec, vor.inputs["Vector"])
        edge = g.n("ShaderNodeTexVoronoi", _feature="DISTANCE_TO_EDGE", Scale=34.0, Randomness=0.9)
        g.l(vec, edge.inputs["Vector"])
        grad = g.n("ShaderNodeTexGradient", _gradient_type="SPHERICAL")
        g.l(g.coords((2.4, 1.8, 1.0)), grad.inputs["Vector"])
        tone = g.math("ADD", grad.outputs["Fac"], g.math("MULTIPLY", vor.outputs["Distance"], 0.4))
        colr = g.ramp(tone, [(0.0, col("#1d0b2f")), (0.35, col("#4a1a7a")), (0.7, col("#8f4fe0")), (1.0, col("#e6d4ff"))])
        rough = g.maprange(edge.outputs["Distance"], 0.0, 0.1, 0.4, 0.05)
        nrm = g.bump(g.math("MINIMUM", edge.outputs["Distance"], 0.12), 1.0, 0.004)
        coat = 0.6
        film = 580.0

    elif kind == "meteorite":
        vec = g.coords((1.0, 1.0, 1.0))
        a = g.n("ShaderNodeTexWave", _wave_type="BANDS", _bands_direction="X", Scale=26.0, Distortion=1.5, Detail=2.0)
        b = g.n("ShaderNodeTexWave", _wave_type="BANDS", _bands_direction="Y", Scale=21.0, Distortion=1.5, Detail=2.0)
        c = g.n("ShaderNodeTexWave", _wave_type="BANDS", _bands_direction="DIAGONAL", Scale=17.0, Distortion=1.5, Detail=2.0)
        rot = g.coords((1, 1, 1), rot=(0, 0, 0.5))
        for w, v in ((a, vec), (b, rot), (c, vec)):
            g.l(v, w.inputs["Vector"])
        vor = g.n("ShaderNodeTexVoronoi", Scale=5.0)
        g.l(vec, vor.inputs["Vector"])
        sel = vor.outputs["Color"]
        sep = g.n("ShaderNodeSeparateColor")
        g.l(sel, sep.inputs["Color"])
        m1 = g.mix(sep.outputs["Red"], a.outputs["Fac"], b.outputs["Fac"])
        m2 = g.mix(sep.outputs["Green"], m1, c.outputs["Fac"])
        bw = g.n("ShaderNodeRGBToBW")
        g.l(m2, bw.inputs["Color"])
        streak = g.maprange(bw.outputs["Val"], 0.42, 0.58, 0.0, 1.0)
        colr = g.mix(streak, col("#5d6168"), col("#aeb3ba"))
        metal = 1.0
        rough = g.maprange(streak, 0.0, 1.0, 0.45, 0.22)
        nrm = g.bump(streak, 0.12, 0.0006)

    elif kind == "hammered_copper":
        vec = g.coords((1.0, 1.0, 1.0))
        vor = g.n("ShaderNodeTexVoronoi", Scale=26.0, Randomness=0.85, _feature="SMOOTH_F1")
        g.l(vec, vor.inputs["Vector"])
        nz = g.noise(vec, 6.0, 8.0, 0.6)
        colr = g.ramp(g.math("ADD", vor.outputs["Distance"], g.math("MULTIPLY", nz.outputs["Fac"], 0.5)),
                      [(0.0, col("#7a3a1c")), (0.4, col("#c46a3c")), (0.8, col("#e9a06e")), (1.0, col("#f6c8a0"))])
        metal = 1.0
        rough = g.maprange(nz.outputs["Fac"], 0.0, 1.0, 0.18, 0.36)
        nrm = g.bump(vor.outputs["Distance"], 0.6, 0.003)

    elif kind == "lapis":
        vec = g.coords((1.6, 1.6, 1.6))
        nz = g.noise(vec, 3.0, 12.0, 0.66, 1.0)
        fleck = g.n("ShaderNodeTexVoronoi", Scale=70.0, Randomness=1.0)
        g.l(vec, fleck.inputs["Vector"])
        fl = g.maprange(fleck.outputs["Distance"], 0.0, 0.16, 1.0, 0.0)
        flm = g.math("MULTIPLY", fl, g.maprange(nz.outputs["Fac"], 0.42, 0.6, 0.0, 1.0))
        calcite = g.maprange(nz.outputs["Fac"], 0.66, 0.74, 0.0, 1.0)
        base = g.ramp(nz.outputs["Fac"], [(0.0, col("#06104a")), (0.45, col("#132c8c")), (0.7, col("#1f40b8")), (1.0, col("#3456d0"))])
        base = g.mix(g.math("MULTIPLY", calcite, 0.6), base, col("#c9d2e8"))
        colr = g.mix(flm, base, col("#e7c35a"))
        metal = g.tag("BAKE_METAL", flm)
        rough = g.maprange(flm, 0.0, 1.0, 0.16, 0.12)
        nrm = g.bump(nz.outputs["Fac"], 0.06, 0.0006)
        coat = 0.9

    elif kind == "damascus":
        vec = g.coords((1.0, 1.0, 1.0))
        nz = g.noise(vec, 2.0, 4.0, 0.5)
        wave = g.n("ShaderNodeTexWave", _wave_type="BANDS", _bands_direction="Y", Scale=18.0, Distortion=12.0, Detail=5.0)
        g.l(vec, wave.inputs["Vector"])
        f = wave.outputs["Fac"]
        colr = g.ramp(f, [(0.0, col("#0c0c0e")), (0.45, col("#1c1b1d")), (0.55, col("#5a5048")), (1.0, col("#2a2620"))])
        metal = 1.0
        rough = g.maprange(f, 0.0, 1.0, 0.30, 0.16)
        nrm = g.bump(f, 0.10, 0.0006)
        coat = 0.4
    else:
        raise ValueError(kind)

    colr = g.tag("BAKE_COLOR", colr)
    rough = g.tag("BAKE_ROUGH", rough)
    g.l(colr, g.bsdf.inputs["Base Color"])
    g.l(rough, g.bsdf.inputs["Roughness"])
    if isinstance(metal, (int, float)):
        g.set(Metallic=metal)
    else:
        g.l(metal, g.bsdf.inputs["Metallic"])
    g.l(nrm, g.bsdf.inputs["Normal"])
    g.set(Coat_Weight=coat, Coat_Roughness=0.04, Thin_Film_Thickness=film, Thin_Film_IOR=1.4)
    mat["plate_metal_const"] = metal if isinstance(metal, (int, float)) else -1.0
    return mat


# ---------------------------------------------------------------------------
# Material set per card
# ---------------------------------------------------------------------------
def make_materials(spec):
    m = {}
    film = sum(spec["film"]) / 2.0
    m["plate"] = plate_material(spec["plate"], spec)
    m["frame"] = metal_mat("Mat_FrameMetal", spec["frame"], film=0.0, hammer=0.1)
    m["ring"] = metal_mat("Mat_SymbolRing", spec["ring"], film=280.0)
    m["inlay"] = metal_mat("Mat_SacredInlay", spec["inlay"], film=film, glow=METALS[spec["inlay"]]["base"], glow_strength=0.15)
    m["orbit"] = pbr("Mat_OrbitAccent", spec["accent"], metallic=0.5, rough=0.15, coat=1.0,
                     emit=spec["accent"], emit_strength=1.6, film=film)
    m["came"] = metal_mat("Mat_Came", "black_titanium" if spec["symbol"] == "glass" else spec["ring"])
    m["text"] = pbr("Mat_TextInlay", METALS[spec["inlay"]]["base"], metallic=1.0, rough=0.16,
                    emit=METALS[spec["inlay"]]["base"], emit_strength=0.9)
    m["cartouche"] = pbr("Mat_Cartouche", col("#07080c"), metallic=0.3, rough=0.08, coat=1.0, film=film, film_ior=1.4)
    m["rim"] = metal_mat("Mat_IridescentRim", spec["frame"], film=film * 0.55)

    # Symbol discs (Light top / Matter bottom)
    disc = {
        "steel_disc": dict(base=METALS["steel"]["base"], metallic=1.0, rough=0.24, aniso=0.9),
        "silver_disc": dict(base=METALS["silver"]["base"], metallic=1.0, rough=0.16, aniso=0.8),
        "platinum_disc": dict(base=METALS["platinum"]["base"], metallic=1.0, rough=0.12, aniso=0.7),
        "pearl_disc": dict(base=col("#f4f1ec"), metallic=0.0, rough=0.18, coat=1.0, film=420.0, sheen=0.4),
        "obsidian_disc": dict(base=col("#060608"), metallic=0.0, rough=0.05, coat=1.0, film=460.0),
        "gunmetal_disc": dict(base=METALS["gunmetal"]["base"], metallic=1.0, rough=0.26, aniso=0.9),
        "lacquer_disc": dict(base=col("#0a0712"), metallic=0.2, rough=0.08, coat=1.0, film=540.0),
        "circuit_disc": dict(base=col("#0b0d12"), metallic=0.6, rough=0.22, coat=0.6, film=500.0),
    }
    for key, tag in ((spec["upper"], "upper"), (spec["lower"], "lower")):
        d = dict(disc[key])
        m[tag] = pbr("Mat_Vesica" + ("Upper" if tag == "upper" else "Lower"), d.pop("base"),
                     metallic=d.get("metallic", 0.0), rough=d.get("rough", 0.2), aniso=d.get("aniso", 0.0),
                     coat=d.get("coat", 0.0), film=d.get("film", 0.0), sheen=d.get("sheen", 0.0))

    style = spec["symbol"]
    for k, c in TRINITY.items():
        if style == "glass":
            m["tri_" + k] = pbr(f"Mat_Trinity_{k}", c, rough=0.05, ior=1.62, trans=0.0, coat=1.0, coat_rough=0.01,
                                emit=c, emit_strength=0.45, film=0.0)
        elif style == "enamel":
            m["tri_" + k] = pbr(f"Mat_Trinity_{k}", c, rough=0.10, coat=1.0, coat_rough=0.02,
                                emit=c, emit_strength=0.30)
        else:  # neon tubes
            m["tri_" + k] = pbr(f"Mat_Trinity_{k}", c, rough=0.05, coat=1.0, emit=c, emit_strength=3.2)
    for k, c in TRINITY.items():
        hm = bpy.data.materials.new(f"Mat_NeonHalo_{k}")
        nt = hm.node_tree
        nt.nodes.clear()
        o = nt.nodes.new("ShaderNodeOutputMaterial")
        mx = nt.nodes.new("ShaderNodeMixShader")
        tr = nt.nodes.new("ShaderNodeBsdfTransparent")
        em = nt.nodes.new("ShaderNodeEmission")
        em.inputs["Color"].default_value = c
        em.inputs["Strength"].default_value = 2.5
        lw = nt.nodes.new("ShaderNodeLayerWeight")
        lw.inputs["Blend"].default_value = 0.35
        inv = nt.nodes.new("ShaderNodeMath")
        inv.operation = "MULTIPLY"
        inv.inputs[1].default_value = 0.0
        one = nt.nodes.new("ShaderNodeMath")
        one.operation = "SUBTRACT"
        one.inputs[0].default_value = 0.55
        nt.links.new(lw.outputs["Facing"], one.inputs[1])
        nt.links.new(one.outputs[0], mx.inputs["Fac"])
        nt.links.new(tr.outputs[0], mx.inputs[1])
        nt.links.new(em.outputs[0], mx.inputs[2])
        nt.links.new(mx.outputs[0], o.inputs["Surface"])
        hm.blend_method = "BLEND" if hasattr(hm, "blend_method") else None
        m["halo_" + k] = hm
    m["diamond_inlay"] = pbr("Mat_DiamondInlay", col("#050507"), metallic=0.4, rough=0.12, coat=1.0, film=500.0)

    m["sclera"] = pbr("Mat_EyeSclera", col("#f5f6f8"), rough=0.08, coat=1.0, coat_rough=0.02, sheen=0.3,
                      emit=col("#f5f6f8"), emit_strength=0.08)
    m["crystal_lens"] = pbr("Mat_EyeCrystal", col("#f6fbff"), rough=0.0, ior=1.9, trans=1.0, coat=1.0, film=560.0)
    m["pupil"] = pbr("Mat_EyePupil", col("#010102"), rough=0.03, coat=1.0, coat_rough=0.01, spec=0.8)
    m["catch"] = pbr("Mat_EyeCatchlight", col("#ffffff"), emit=col("#ffffff"), emit_strength=6.0)
    m["iris_ring"] = pbr("Mat_EyeIrisRing", spec["accent"], metallic=0.4, rough=0.1, coat=1.0, emit=spec["accent"],
                         emit_strength=2.4, film=film)

    a, b = spec["crystals"]
    m["crystal_a"] = crystal_mat("Mat_CrystalA", a, film=spec["film"][0])
    m["crystal_b"] = crystal_mat("Mat_CrystalB", b, film=spec["film"][1])
    m["rock"] = pbr("Mat_Rock", col("#2a2622"), metallic=0.55, rough=0.55)
    rk = m["rock"].node_tree
    g = Graph.__new__(Graph)
    g.nt = rk
    g.bsdf = [n for n in rk.nodes if n.type == "BSDF_PRINCIPLED"][0]
    nz = g.noise(g.coords((1, 1, 1)), 140.0, 8.0, 0.7)
    g.l(g.bump(nz.outputs["Fac"], 0.8, 0.002), g.bsdf.inputs["Normal"])
    g.l(g.ramp(nz.outputs["Fac"], [(0.0, col("#1a1714")), (0.6, col("#5a4c40")), (1.0, col("#9a8a6a"))]), g.bsdf.inputs["Base Color"])
    return m


# ---------------------------------------------------------------------------
# The redesigned StarSeed 3D symbol
# ---------------------------------------------------------------------------
def lens_pts(r, n=48):
    """Vesica piscis lens of the two symbol circles (centres at y=+-r/2, radius r).

    Top lid = arc of the LOWER circle, bottom lid = arc of the UPPER circle.
    Tips at (+-sqrt(3)/2 r, 0), height = r.  Counter-clockwise from the right tip.
    """
    pts = []
    a0 = math.radians(30.0)
    for i in range(n):            # top lid: lower circle, angle 30 -> 150 deg
        a = a0 + (math.pi - 2 * a0) * i / n
        pts.append((r * math.cos(a), -r / 2 + r * math.sin(a)))
    for i in range(n):            # bottom lid: upper circle, angle 210 -> 330 deg
        a = math.pi + a0 + (math.pi - 2 * a0) * i / n
        pts.append((r * math.cos(a), r / 2 + r * math.sin(a)))
    return pts


def gable_triangle(bm, apex, left, right, z0, height, inset=0.0):
    """Triangle tile with a ridge from the apex to the middle of its base (two flat facets),
    which reproduces the light/shadow halves of each colour wedge of the original symbol."""
    cx = (apex[0] + left[0] + right[0]) / 3.0
    cy = (apex[1] + left[1] + right[1]) / 3.0

    def ins(p):
        return (cx + (p[0] - cx) * (1 - inset), cy + (p[1] - cy) * (1 - inset))

    a, l, r = ins(apex), ins(left), ins(right)
    mid = ((l[0] + r[0]) / 2, (l[1] + r[1]) / 2)
    ba, bl, br = (bm.verts.new((p[0], p[1], z0)) for p in (a, l, r))
    bmid = bm.verts.new((mid[0], mid[1], z0))
    ta = bm.verts.new((a[0], a[1], z0 + height * 0.55))
    tl = bm.verts.new((l[0], l[1], z0 + height * 0.25))
    tr = bm.verts.new((r[0], r[1], z0 + height * 0.25))
    tm = bm.verts.new((mid[0], mid[1], z0 + height))
    bm.faces.new([ba, br, bmid, bl])
    bm.faces.new([ta, tl, tm])
    bm.faces.new([ta, tm, tr])
    bm.faces.new([bl, bmid, tm, tl])
    bm.faces.new([bmid, br, tr, tm])
    bm.faces.new([br, ba, ta, tr])
    bm.faces.new([ba, bl, tl, ta])


def gable_disc(bm, r, z0, z_edge, z_ridge, n=128):
    """Disc whose two halves meet in a soft vertical crease (the two-tone halves of the original)."""
    pts = circle_pts(0, 0, r, n, math.pi / 2)      # starts at the top, counter-clockwise
    half = n // 2
    rim_b = [bm.verts.new((x, y, z0)) for x, y in pts]
    rim_t = [bm.verts.new((x, y, z_edge)) for x, y in pts]
    ridge = {0: rim_t[0], half: rim_t[half]}
    for i in range(1, half):
        y = pts[i][1]
        h = math.sqrt(max(r * r - y * y, 0.0)) / r
        ridge[i] = bm.verts.new((0.0, y, z_edge + (z_ridge - z_edge) * h))

    def rv(i):                                     # ridge vertex at the same height as rim vertex i
        return ridge[i] if i <= half else ridge[n - i]

    for i in range(n):
        j = (i + 1) % n
        bm.faces.new([rim_b[i], rim_b[j], rim_t[j], rim_t[i]])
        quad = [rim_t[i], rim_t[j], rv(j), rv(i)]
        uniq = []
        for v in quad:
            if v not in uniq:
                uniq.append(v)
        if len(uniq) >= 3:
            bm.faces.new(uniq)
    bm.faces.new(list(reversed(rim_b)))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)


def build_symbol(spec, m, collection, z0=0.0):
    """StarSeed symbol rebuilt on the construction of the original 2D emblem:

    * Vesica piscis: two circles of radius r whose centres are r apart (each passes through
      the other's centre). Upper = Light (white, RGB additive primaries); lower = Matter
      (black, RYB pigment primaries).
    * Diamond = two equilateral triangles sharing the common chord of the vesica. Their apexes
      are the outer poles (0, +-3r/2) and the chord ends (+-sqrt(3)/2 r, 0); each triangle is
      inscribed in its own circle.
    * Inner division lines run from each pole through (+-r/2, -+r/2) and meet the chord at
      +-3/8 r, so the middle wedge (green / yellow) is ~28 deg and the side wedges ~16 deg.
    * The eye IS the vesica lens: its lids are the arcs of the two circles, its tips are the
      diamond's side vertices; the iris (radius r/2) is inscribed in the lens; the catchlight
      sits up-right at (0.22r, 0.21r), radius ~0.11r.
    """
    objs = []
    r, d = SYM_R, SYM_R / 2.0           # circle radius, centre offset (centres r apart)
    s3 = math.sqrt(3.0) / 2.0
    band = SYM_BAND

    # Discs, each with a vertical crease (light / shade halves)
    for tag, cy in (("upper", d), ("lower", -d)):
        bm = bmesh.new()
        gable_disc(bm, r - 0.001, z0 + 0.002, z0 + 0.0075, z0 + 0.0115)
        o = obj_from_bm("Vesica" + ("UpperLight" if tag == "upper" else "LowerMatter"), bm, m[tag], collection,
                        smooth=False, location=(0, cy, 0))
        objs.append(o)

    # Rings: the full outlines of both circles. Where they cross inside the other disc they become
    # the eyelids, exactly like the line work of the original.
    for tag, cy, zb in (("Top", d, 0.0), ("Bot", -d, -0.0012)):
        bm = bmesh.new()
        bm_band(bm, circle_pts(0, 0, r + band * 0.5, 160), circle_pts(0, 0, r - band * 0.5, 160),
                z0 + 0.019 + zb, z0 + 0.030 + zb)
        o = obj_from_bm(f"SymbolBezel_{tag}", bm, m["ring"], collection, location=(0, cy, 0))
        bevel(o, 0.0022, 3, 30.0)
        objs.append(o)

    # Diamond (two equilateral triangles)
    A_up, A_dn = (0.0, 1.5 * r), (0.0, -1.5 * r)
    L, R = (-s3 * r, 0.0), (s3 * r, 0.0)
    xm = 0.375 * r
    ML, MR = (-xm, 0.0), (xm, 0.0)
    zt = z0 + 0.0118
    style = spec["symbol"]

    if style in ("glass", "enamel"):
        tiles = [
            ("UpperTrinity_Red", A_up, L, ML, "red"),
            ("UpperTrinity_Green", A_up, ML, MR, "green"),
            ("UpperTrinity_Blue", A_up, MR, R, "blue"),
            ("LowerTrinity_Red", A_dn, L, ML, "red"),
            ("LowerTrinity_Yellow", A_dn, ML, MR, "yellow"),
            ("LowerTrinity_Blue", A_dn, MR, R, "blue"),
        ]
        h = 0.0075 if style == "glass" else 0.0032
        for name, ap, lp, rp, key in tiles:
            bm = bmesh.new()
            gable_triangle(bm, ap, lp, rp, zt, h, inset=0.006)
            objs.append(obj_from_bm(name, bm, m["tri_" + key], collection, smooth=False))
        bm = bmesh.new()
        wire_r = 0.0016 if style == "glass" else 0.0012
        zw = zt + (0.0035 if style == "glass" else 0.003)
        for p, q in ((A_up, L), (A_up, R), (A_dn, L), (A_dn, R), (A_up, ML), (A_up, MR), (A_dn, ML), (A_dn, MR)):
            bm_strut(bm, (p[0], p[1], zw), (q[0], q[1], zw), wire_r, 8)
        for p in (A_up, A_dn):
            bm_sphere(bm, (p[0], p[1], zw), wire_r * 1.8, 12, 8)
        objs.append(obj_from_bm("DiamondCame", bm, m["came"], collection))
    else:
        # Neon: dark inlaid diamond + one glowing tube along each wedge's bisector
        bm = bmesh.new()
        bm_prism(bm, [A_up, L, A_dn, R][::-1], zt - 0.001, zt + 0.0015)
        objs.append(obj_from_bm("DiamondInlay", bm, m["diamond_inlay"], collection, smooth=False))
        for side, s, keys in (("Upper", 1, ("red", "green", "blue")), ("Lower", -1, ("red", "yellow", "blue"))):
            for t, key in zip((-1, 0, 1), keys):
                xb = t * (s3 + 0.375) / 2 * r          # wedge bisector foot on the chord
                apex = (0.0, s * 1.5 * r)
                # from just outside the lens to near the pole
                def lerp(u):
                    return (apex[0] + (xb - apex[0]) * u, apex[1] + (0.0 - apex[1]) * u)
                lens_edge = 0.62 if t == 0 else 0.80
                p0 = (*lerp(lens_edge), zt + 0.006)
                p1 = (*lerp(0.14 if t == 0 else 0.22), zt + 0.006)
                bm = bmesh.new()
                bm_strut(bm, p0, p1, 0.0040, 12)
                bm_sphere(bm, p0, 0.0040, 12, 8)
                bm_sphere(bm, p1, 0.0040, 12, 8)
                objs.append(obj_from_bm(f"{side}Trinity_Neon{key.title()}", bm, m["tri_" + key], collection))
                bm = bmesh.new()
                bm_strut(bm, p0, p1, 0.0100, 16)
                bm_sphere(bm, p0, 0.0100, 16, 10)
                bm_sphere(bm, p1, 0.0100, 16, 10)
                halo = obj_from_bm(f"NeonHalo_{side}{key.title()}", bm, m["halo_" + key], collection)
                halo["render_only"] = 1
        bm = bmesh.new()
        for p, q in ((A_up, L), (A_up, R), (A_dn, L), (A_dn, R), (A_up, ML), (A_up, MR), (A_dn, ML), (A_dn, MR)):
            bm_strut(bm, (p[0], p[1], zt + 0.003), (q[0], q[1], zt + 0.003), 0.0022, 10)
        for p in (A_up, A_dn):
            bm_sphere(bm, (p[0], p[1], zt + 0.003), 0.0042, 14, 8)
        objs.append(obj_from_bm("DiamondCame", bm, m["came"], collection))

    # Eye = the vesica lens itself (lids are the ring arcs above)
    ze = z0 + 0.0225                    # sclera sits above the wedges, below the ring lids
    eye = spec["eye"]
    rim = lens_pts(r - band * 0.2, 48)
    bm = bmesh.new()
    rv = [bm.verts.new((x, y, ze - 0.003)) for x, y in rim]
    rings = [rv]
    for f, dz in ((0.82, 0.0035), (0.58, 0.0055), (0.30, 0.0065)):
        rings.append([bm.verts.new((x * f, y * f, ze - 0.003 + dz)) for x, y in rim])
    top = bm.verts.new((0, 0, ze + 0.0038))
    n = len(rim)
    for a_r, b_r in zip(rings[:-1], rings[1:]):
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new([a_r[i], a_r[j], b_r[j], b_r[i]])
    for i in range(n):
        bm.faces.new([rings[-1][i], rings[-1][(i + 1) % n], top])
    bm.faces.new(list(reversed(rv)))
    if eye == "crystal_lens":
        bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(1.0), verts=bm.verts, edges=bm.edges)
        sclera = obj_from_bm("EyeScleraCrystal", bm, m["crystal_lens"], collection, smooth=False)
    else:
        sclera = obj_from_bm("EyeSclera", bm, m["sclera"], collection)
    objs.append(sclera)

    pr = r / 2.0 - band * 0.35          # iris inscribed in the lens (touches both lids)
    bm = bmesh.new()
    bm_sphere(bm, (0, 0, ze + 0.002), pr, 64, 28, scale_z=0.30)
    objs.append(obj_from_bm("EyePupil", bm, m["pupil"], collection))
    bm = bmesh.new()
    bm_torus(bm, (0, 0, ze + 0.0025), pr + 0.0010, 0.0013, 128, 8)
    objs.append(obj_from_bm("EyeIrisRing", bm, m["iris_ring"], collection))
    if eye == "crystal_orb":
        bm = bmesh.new()
        bm_ico(bm, (0, 0, ze + 0.004), pr + 0.004, 2)
        for v in bm.verts:
            v.co.z = ze + 0.004 + (v.co.z - ze - 0.004) * 0.45
        objs.append(obj_from_bm("EyeCrystalOrb", bm, m["crystal_lens"], collection, smooth=False))
    bm = bmesh.new()
    zc = ze + 0.002 + pr * 0.30 * 0.93 + (0.004 if eye == "crystal_orb" else 0.0)
    bm_sphere(bm, (0.22 * r, 0.21 * r, zc), 0.11 * r, 20, 12, scale_z=0.35)
    objs.append(obj_from_bm("EyeCatchlight", bm, m["catch"], collection))
    return objs


# ---------------------------------------------------------------------------
# Unique sacred geometry around the symbol
# ---------------------------------------------------------------------------
def build_sacred_geometry(spec, m, collection):
    """Returns objects. Layers: SacredGeometry4D (main), OuterOrbit4D, FlowerOfLifeLayer (optional)."""
    kind = spec["geometry"]
    sacred, orbit, flower = bmesh.new(), bmesh.new(), None
    spin_sacred, spin_orbit, spin_flower = 1.0, 1.0, 1.0
    zi = 0.0016  # inlay height (half sunk into the plate)
    t = 0.0016   # inlay tube radius

    def inside(x, y, mx=0.280, my=0.336):
        return abs(x) <= mx and abs(y) <= my

    if kind == "flower_of_life":
        R = SYM_R / 2.0   # flower unit = half the symbol radius: symbol circles sit on flower centres
        centers = [(0.0, 0.0)]
        for k in range(6):
            a = math.pi / 6 + k * math.pi / 3
            centers.append((R * math.cos(a), R * math.sin(a)))
            centers.append((2 * R * math.cos(a), 2 * R * math.sin(a)))
            b = k * math.pi / 3
            centers.append((R * math.sqrt(3) * math.cos(b), R * math.sqrt(3) * math.sin(b)))
        for cx, cy in centers:
            bm_circle_wire(sacred, cx, cy, zi, R, t, 96)
        bm_circle_wire(orbit, 0, 0, zi + 0.001, 3 * R, t * 1.6, 160)
        bm_circle_wire(orbit, 0, 0, zi + 0.001, 3 * R + 0.009, t * 0.9, 160)
        # Mycelium roots weaving from the bottom corners (static)
        flower = bmesh.new()
        spin_flower = 0.0
        rng = random.Random(7)
        for sx in (-1, 1):
            for b in range(5):
                pts = []
                x, y = sx * 0.04, -0.33
                ang = math.pi / 2 + sx * (0.35 + b * 0.22)
                for s in range(18):
                    ang += rng.uniform(-0.25, 0.25) - sx * 0.03
                    x += 0.022 * math.cos(ang)
                    y += 0.022 * math.sin(ang)
                    if not inside(x, y, 0.278, 0.33):
                        break
                    pts.append((x, y, 0.003 + 0.0015 * math.sin(s)))
                if len(pts) > 2:
                    bm_polyline(flower, pts, 0.0022 - b * 0.0002, segs=6)

    elif kind == "seed_of_life":
        R = 0.100
        bm_circle_wire(sacred, 0, 0, zi, R, t, 120)
        for k in range(6):
            a = k * math.pi / 3 + math.pi / 2
            bm_circle_wire(sacred, R * math.cos(a), R * math.sin(a), zi, R, t, 120)
        bm_circle_wire(sacred, 0, 0, zi, 2 * R, t * 1.5, 160)
        golden = math.pi * (3 - math.sqrt(5))
        for i in range(1, 900):
            rr = 0.0098 * math.sqrt(i)
            if rr < 0.212:
                continue
            a = i * golden
            x, y = rr * math.cos(a), rr * math.sin(a)
            if rr > 0.40:
                break
            if inside(x, y, 0.276, 0.334):
                bm_sphere(orbit, (x, y, 0.0022), 0.0034 + 0.0016 * min(1, (rr - 0.21) / 0.15), 8, 6)

    elif kind == "astrolabe":
        for rad, tub in ((0.205, 0.0016), (0.222, 0.0011), (0.268, 0.0022)):
            bm_circle_wire(sacred, 0, 0, zi, rad, tub, 160)
        for k in range(72):
            a = 2 * math.pi * k / 72
            l = 0.020 if k % 6 == 0 else 0.010
            bm_strut(sacred, (0.226 * math.cos(a), 0.226 * math.sin(a), zi), ((0.226 + l) * math.cos(a), (0.226 + l) * math.sin(a), zi), 0.0009, 6)
        for k in range(12):
            a = 2 * math.pi * k / 12 + math.pi / 12
            bm_sphere(sacred, (0.256 * math.cos(a), 0.256 * math.sin(a), 0.003), 0.0052, 12, 8)
        # Tilted gimbal rings floating in front of the plate (true 3D)
        for ax, ang in (("X", 0.10), ("Y", -0.10), ("X", -0.07)):
            rot = Matrix.Rotation(ang, 3, ax)
            bm_torus(orbit, (0, 0, 0.030), 0.244 if ax == "X" else 0.232, 0.0019, 160, 8, rot=rot)
        # Rete pointer star
        for k in range(8):
            a = k * math.pi / 4
            bm_strut(sacred, (0.150 * math.cos(a), 0.150 * math.sin(a), zi), (0.205 * math.cos(a), 0.205 * math.sin(a), zi), 0.0012, 6)

    elif kind == "sri_yantra":
        S = 0.205
        ups = [(-0.79, 1.00, 1.00), (-0.48, 0.68, 0.80), (-0.25, 0.46, 0.62), (-0.02, 0.24, 0.42)]
        dns = [(0.79, -1.00, 1.00), (0.55, -0.72, 0.84), (0.33, -0.50, 0.66), (0.14, -0.30, 0.48), (-0.06, -0.10, 0.30)]
        for base, apex, k in ups + dns:
            hwid = math.sqrt(max(0.0, 1 - base * base)) * k
            p1, p2, p3 = (-hwid * S, base * S, zi), (hwid * S, base * S, zi), (0.0, apex * S, zi)
            bm_polyline(sacred, [p1, p2, p3], 0.0013, closed=True, segs=6)
        bm_circle_wire(sacred, 0, 0, zi, S * 1.02, 0.0014, 160)
        # Lotus petals (8 + 16)
        for count, r0, r1 in ((8, S * 1.02, S * 1.18), (16, S * 1.18, S * 1.31)):
            for k in range(count):
                a0 = 2 * math.pi * k / count
                a1 = 2 * math.pi * (k + 1) / count
                am = (a0 + a1) / 2
                pts = []
                for s in range(9):
                    u = s / 8
                    a = a0 + (a1 - a0) * u
                    rr = r0 + (r1 - r0) * math.sin(math.pi * u) ** 0.7
                    pts.append((rr * math.cos(a), rr * math.sin(a), zi + 0.0008))
                bm_polyline(orbit, pts, 0.0011, segs=6)
        # Bhupura (square gates) — static frame
        flower = bmesh.new()
        spin_flower = 0.0
        g, w, gt = 0.276, 0.040, 0.020
        sq = [(-g, -g), (-w, -g), (-w, -g - 0.0), (-w, -g + gt), (w, -g + gt), (w, -g), (g, -g),
              (g, -w), (g - gt, -w), (g - gt, w), (g, w), (g, g), (w, g), (w, g - gt), (-w, g - gt), (-w, g),
              (-g, g), (-g, w), (-g + gt, w), (-g + gt, -w), (-g, -w)]
        bm_polyline(flower, [(x, y * 1.18, zi + 0.0006) for x, y in sq], 0.0017, closed=True, segs=6)
        spin_sacred = 0.0
        spin_orbit = 0.4

    elif kind == "fruit_of_life":
        R = 0.058
        centers = [(0.0, 0.0)]
        for k in range(6):
            a = k * math.pi / 3 + math.pi / 2
            centers.append((2 * R * math.cos(a), 2 * R * math.sin(a)))
            b = a + math.pi / 6
            centers.append((2 * math.sqrt(3) * R * math.cos(b), 2 * math.sqrt(3) * R * math.sin(b)))
        for cx, cy in centers:
            bm_circle_wire(sacred, cx, cy, zi, R, t, 80)
            bm_sphere(sacred, (cx, cy, 0.003), 0.004, 10, 6)
        # Spherical "ether flower": flattened meridian rings floating in 3D
        for k in range(6):
            rot = Matrix.Rotation(math.pi / 2, 3, "X")
            rot = Matrix.Rotation(k * math.pi / 6, 3, "Z") @ Matrix.Rotation(math.radians(80), 3, "Y")
            bm_torus(orbit, (0, 0, 0.026), 0.262, 0.0016, 160, 6, rot=rot, scale_z=0.18)
        bm_circle_wire(orbit, 0, 0, 0.003, 0.270, 0.0018, 160)

    elif kind == "metatron":
        d1, d2, R = 0.125, 0.250, 0.0625
        nodes = [(0.0, 0.0)]
        for k in range(6):
            a = math.pi / 2 + k * math.pi / 3
            nodes.append((d1 * math.cos(a), d1 * math.sin(a)))
            nodes.append((d2 * math.cos(a), d2 * math.sin(a)))
        for i in range(len(nodes)):
            for j in range(i + 1, len(nodes)):
                (x1, y1), (x2, y2) = nodes[i], nodes[j]
                bm_strut(sacred, (x1, y1, zi + 0.0006), (x2, y2, zi + 0.0006), 0.0009, 6)
        for x, y in nodes:
            bm_circle_wire(orbit, x, y, zi, R, 0.0013, 72)
            bm_sphere(orbit, (x, y, 0.0045), 0.0058, 14, 8)

    elif kind == "tree_of_life":
        seph = {
            "keter": (0, 0.0), "chokmah": (1, 0.8), "binah": (-1, 0.8), "chesed": (1, 2.2), "gevurah": (-1, 2.2),
            "tiferet": (0, 3.0), "netzach": (1, 4.2), "hod": (-1, 4.2), "yesod": (0, 5.0), "malkuth": (0, 6.2),
        }
        pos = {k: (x * 0.205, 0.300 - y * 0.0968) for k, (x, y) in seph.items()}
        paths = [("keter", "chokmah"), ("keter", "binah"), ("keter", "tiferet"), ("chokmah", "binah"),
                 ("chokmah", "chesed"), ("chokmah", "tiferet"), ("binah", "gevurah"), ("binah", "tiferet"),
                 ("chesed", "gevurah"), ("chesed", "tiferet"), ("chesed", "netzach"), ("gevurah", "tiferet"),
                 ("gevurah", "hod"), ("tiferet", "netzach"), ("tiferet", "hod"), ("tiferet", "yesod"),
                 ("netzach", "hod"), ("netzach", "yesod"), ("netzach", "malkuth"), ("hod", "yesod"),
                 ("hod", "malkuth"), ("yesod", "malkuth")]
        for a, b in paths:
            bm_strut(sacred, (*pos[a], zi + 0.0008), (*pos[b], zi + 0.0008), 0.0017, 8)
        for k, (x, y) in pos.items():
            bm_circle_wire(orbit, x, y, 0.004, 0.024, 0.0016, 48)
            bm_sphere(orbit, (x, y, 0.004), 0.016, 24, 12, scale_z=0.55)
        spin_sacred = spin_orbit = 0.0
        # Quantum roots from the base
        flower = bmesh.new()
        spin_flower = 0.0
        rng = random.Random(11)
        for b in range(9):
            x, y = 0.0, -0.300
            ang = -math.pi / 2 + (b - 4) * 0.30
            pts = [(x, y, 0.003)]
            for s in range(14):
                ang += rng.uniform(-0.22, 0.22)
                x += 0.016 * math.cos(ang)
                y += 0.016 * math.sin(ang)
                if not inside(x, y, 0.278, 0.338):
                    break
                pts.append((x, y, 0.003))
            if len(pts) > 2:
                bm_polyline(flower, pts, 0.0024, segs=6)
        for b in range(6):
            x, y = 0.0, 0.300
            ang = math.pi / 2 + (b - 2.5) * 0.45
            pts = [(x, y, 0.003)]
            for s in range(10):
                ang += rng.uniform(-0.2, 0.2)
                x += 0.016 * math.cos(ang)
                y += 0.016 * math.sin(ang)
                if not inside(x, y, 0.278, 0.338):
                    break
                pts.append((x, y, 0.003))
            if len(pts) > 2:
                bm_polyline(flower, pts, 0.0018, segs=6)

    elif kind == "platonic":
        ico = [(0, s1, s2 * PHI) for s1 in (-1, 1) for s2 in (-1, 1)] + \
              [(s1, s2 * PHI, 0) for s1 in (-1, 1) for s2 in (-1, 1)] + \
              [(s2 * PHI, 0, s1) for s1 in (-1, 1) for s2 in (-1, 1)]
        dod = [(a, b, c) for a in (-1, 1) for b in (-1, 1) for c in (-1, 1)] + \
              [(0, a / PHI, b * PHI) for a in (-1, 1) for b in (-1, 1)] + \
              [(a / PHI, b * PHI, 0) for a in (-1, 1) for b in (-1, 1)] + \
              [(a * PHI, 0, b / PHI) for a in (-1, 1) for b in (-1, 1)]
        rot = Matrix.Rotation(0.35, 3, "X") @ Matrix.Rotation(0.55, 3, "Y")

        def solid(bm, verts, edge_len, radius, zc, scale_z, tube, node):
            vv = [rot @ Vector(v) for v in verts]
            norm = max(v.length for v in vv)
            pts = [Vector((v.x / norm * radius, v.y / norm * radius, zc + v.z / norm * radius * scale_z)) for v in vv]
            for i in range(len(verts)):
                for j in range(i + 1, len(verts)):
                    if abs((Vector(verts[i]) - Vector(verts[j])).length - edge_len) < 1e-3:
                        bm_strut(bm, pts[i], pts[j], tube, 8)
            for p in pts:
                bm_sphere(bm, p, node, 12, 8)

        solid(sacred, ico, 2.0, 0.272, 0.030, 0.12, 0.0020, 0.0055)
        solid(orbit, dod, 2.0 / PHI, 0.205, 0.028, 0.12, 0.0013, 0.0035)

    elif kind == "torus":
        n, Rm = 24, 0.132
        for k in range(n):
            a = 2 * math.pi * k / n
            bm_circle_wire(sacred, Rm * math.cos(a), Rm * math.sin(a), zi, Rm, 0.0010, 96)
        # Meridians of a true torus, floating in 3D (flattened)
        for k in range(18):
            a = 2 * math.pi * k / 18
            rot = Matrix.Rotation(a, 3, "Z") @ Matrix.Rotation(math.pi / 2, 3, "X")
            ring_center = Vector((0.200 * math.cos(a), 0.200 * math.sin(a), 0.026))
            bm_torus(orbit, ring_center, 0.068, 0.0013, 48, 6, rot=rot, scale_z=0.30)
        bm_circle_wire(orbit, 0, 0, 0.026, 0.200, 0.0016, 160)

    elif kind == "golden_spiral":
        b = math.log(PHI) / (math.pi / 2)
        for k in range(2):
            pts = []
            th = 0.0
            while True:
                rr = 0.0045 * math.exp(b * th)
                if rr > 0.29:
                    break
                a = th + k * math.pi
                x, y = rr * math.cos(a), rr * math.sin(a) * 1.18
                if not inside(x, y, 0.279, 0.336):
                    break
                pts.append((x, y, zi + 0.0006))
                th += 0.06
            bm_polyline(sacred, pts, 0.0021, segs=8)
        # Golden-ratio squares (Fibonacci rectangle subdivision outline)
        for k in range(6):
            s = 0.016 * PHI ** k
            bm_polyline(sacred, [(-s, -s * 1.18, zi), (s, -s * 1.18, zi), (s, s * 1.18, zi), (-s, s * 1.18, zi)], 0.0008, closed=True, segs=6) if s < 0.28 else None
        # Cymatic standing-wave rings
        for i, (rad, lobes) in enumerate(((0.170, 6), (0.198, 8), (0.226, 10), (0.252, 12), (0.274, 16))):
            pts = []
            for s in range(240):
                a = 2 * math.pi * s / 240
                rr = rad + 0.0055 * math.cos(lobes * a)
                x, y = rr * math.cos(a), rr * math.sin(a) * 1.18
                pts.append((x, y, 0.002))
            pts = [p for p in pts]
            if all(inside(p[0], p[1], 0.285, 0.34) for p in pts):
                bm_polyline(orbit, pts, 0.0012, closed=True, segs=6)
        spin_sacred = 0.6

    elif kind == "vector_equilibrium":
        s = 0.056
        pts = {}
        for i in range(-7, 8):
            for j in range(-8, 9):
                x = s * (i + 0.5 * (j % 2))
                y = s * j * math.sqrt(3) / 2
                if math.hypot(x, y * 0.86) <= 0.272 and inside(x, y, 0.276, 0.33):
                    pts[(i, j)] = (x, y)
        keys = list(pts.values())
        for a in range(len(keys)):
            for b in range(a + 1, len(keys)):
                (x1, y1), (x2, y2) = keys[a], keys[b]
                if abs(math.hypot(x2 - x1, y2 - y1) - s) < 1e-4:
                    bm_strut(sacred, (x1, y1, zi + 0.0004), (x2, y2, zi + 0.0004), 0.0010, 6)
        rng = random.Random(3)
        for x, y in keys:
            bm_sphere(orbit, (x, y, 0.0035), 0.0042 + rng.random() * 0.0022, 12, 8)
        # Crown: 12 spires on an outer ring
        bm_circle_wire(orbit, 0, 0, 0.002, 0.276, 0.0018, 160)
        flower = bmesh.new()
        for k in range(6):
            a = k * math.pi / 3
            p = [(0.272 * math.cos(a + o), 0.272 * math.sin(a + o), 0.003) for o in (0.0, 2 * math.pi / 3, 4 * math.pi / 3)]
        tri_a = [(0.262 * math.cos(math.pi / 2 + k * 2 * math.pi / 3), 0.262 * math.sin(math.pi / 2 + k * 2 * math.pi / 3), 0.004) for k in range(3)]
        tri_b = [(0.262 * math.cos(-math.pi / 2 + k * 2 * math.pi / 3), 0.262 * math.sin(-math.pi / 2 + k * 2 * math.pi / 3), 0.004) for k in range(3)]
        bm_polyline(flower, tri_a, 0.0018, closed=True, segs=6)
        bm_polyline(flower, tri_b, 0.0018, closed=True, segs=6)

    elif kind == "merkaba":
        tet_a = [(1, 1, 1), (-1, -1, 1), (-1, 1, -1), (1, -1, -1)]
        tet_b = [(-x, -y, -z) for x, y, z in tet_a]
        align = Vector((1, 1, 1)).normalized().rotation_difference(Vector((0, 0, 1))).to_matrix()
        for idx, tet in enumerate((tet_a, tet_b)):
            pts = []
            for v in tet:
                p = align @ Vector(v)
                p = p / math.sqrt(3) * 0.270
                pts.append(Vector((p.x, p.y, 0.034 + p.z * 0.16)))
            for i in range(4):
                for j in range(i + 1, 4):
                    bm_strut(sacred, pts[i], pts[j], 0.0024, 10)
            for p in pts:
                bm_sphere(sacred, p, 0.0062, 14, 8)
        # 12-point star (two hexagrams) inlay
        star = []
        for k in range(24):
            a = math.pi / 2 + 2 * math.pi * k / 24
            rr = 0.276 if k % 2 == 0 else 0.214
            star.append((rr * math.cos(a), rr * math.sin(a), zi))
        bm_polyline(orbit, star, 0.0015, closed=True, segs=6)
        bm_circle_wire(orbit, 0, 0, zi, 0.214, 0.0012, 160)
        for k in range(12):
            a = math.pi / 2 + 2 * math.pi * k / 12
            bm_sphere(orbit, (0.276 * math.cos(a), 0.276 * math.sin(a), 0.004), 0.0048, 12, 8)
    else:
        raise ValueError(kind)

    objs = []
    o = obj_from_bm("SacredGeometry4D", sacred, m["inlay"], collection)
    o["spin"] = spin_sacred
    objs.append(o)
    o = obj_from_bm("OuterOrbit4D", orbit, m["orbit"], collection)
    o["spin"] = spin_orbit
    objs.append(o)
    if flower is not None and len(flower.verts) > 0:
        o = obj_from_bm("FlowerOfLifeLayer", flower, m["inlay"] if kind != "flower_of_life" else m["frame"], collection)
        o["spin"] = spin_flower
        objs.append(o)
    elif flower is not None:
        flower.free()
    return objs


# ---------------------------------------------------------------------------
# Card body: plate, frame, crystals, cartouches, back
# ---------------------------------------------------------------------------
def build_card(spec):
    clear_scene()
    root = new_collection("StarSeedCard_" + spec["slug"])
    m = make_materials(spec)
    objs = []

    # Plate (baked hyper-real material, planar UVs)
    bm = bmesh.new()
    bm_prism(bm, rounded_rect(HW - 0.004, HH - 0.004, CR - 0.004, 12), -0.012, 0.0)
    plate = obj_from_bm("CardPlate", bm, m["plate"], root, uv_box=(-HW, -HH, HW, HH))
    bevel(plate, 0.0012, 2)
    objs.append(plate)

    # Frame with iridescent outer rim + inner bead
    bm = bmesh.new()
    bm_band(bm, rounded_rect(HW + 0.004, HH + 0.004, CR + 0.004, 12), rounded_rect(HW - 0.017, HH - 0.017, CR - 0.014, 12), -0.014, 0.0085)
    fr = obj_from_bm("IridescentRim", bm, m["rim"], root)
    bevel(fr, 0.0022, 3, 30.0)
    objs.append(fr)
    bm = bmesh.new()
    bm_band(bm, rounded_rect(HW - 0.024, HH - 0.024, CR - 0.018, 12), rounded_rect(HW - 0.028, HH - 0.028, CR - 0.020, 12), -0.001, 0.0035)
    bead = obj_from_bm("FrameBead", bm, m["frame"], root)
    bevel(bead, 0.0012, 2)
    objs.append(bead)

    # Sacred geometry + symbol
    objs += build_sacred_geometry(spec, m, root)
    objs += build_symbol(spec, m, root, z0=0.002)

    # Corner crystal clusters (+ raw mineral rocks)
    rng = random.Random(spec["num"] * 31)
    bm_a, bm_b, bm_r = bmesh.new(), bmesh.new(), bmesh.new()
    for sx, sy in ((-1, 1), (1, 1), (-1, -1), (1, -1)):
        cx, cy = sx * (HW - 0.040), sy * (HH - 0.040)
        for k in range(7):
            spread = rng.uniform(-0.55, 0.55)
            ang = math.atan2(-sy, -sx) + spread
            dirv = Vector((math.cos(ang) * 0.75, math.sin(ang) * 0.75, rng.uniform(0.30, 0.65)))
            base = (cx + rng.uniform(-0.010, 0.010), cy + rng.uniform(-0.010, 0.010), 0.001)
            target = bm_a if k % 3 != 1 else bm_b
            hex_crystal(target, base, dirv, rng.uniform(0.045, 0.085), rng.uniform(0.0085, 0.0145), rng.uniform(0, 1))
        if spec["rocks"]:
            bm_ico(bm_r, (cx + sx * 0.004, cy - sy * 0.034, 0.005), 0.014, 2)
            bm_ico(bm_r, (cx - sx * 0.034, cy + sy * 0.002, 0.004), 0.010, 1)
    for v in bm_r.verts:
        v.co += v.co.normalized() * 0.0 + Vector((rng.uniform(-1, 1), rng.uniform(-1, 1), rng.uniform(-1, 1))) * 0.0025
    objs.append(obj_from_bm("CrystalClusterA", bm_a, m["crystal_a"], root, smooth=False))
    objs.append(obj_from_bm("CrystalClusterB", bm_b, m["crystal_b"], root, smooth=False))
    if spec["rocks"]:
        objs.append(obj_from_bm("CrystalRawMineral", bm_r, m["rock"], root, smooth=False))
    else:
        pass

    # Cartouches and typography
    for name, cy, hw, hh in (("TopCartouche", HH - 0.058, 0.170, 0.021), ("BottomCartouche", -HH + 0.066, 0.205, 0.030)):
        bm = bmesh.new()
        bm_prism(bm, rounded_rect(hw, hh, hh * 0.45, 8), 0.0, 0.006)
        o = obj_from_bm(name, bm, m["cartouche"], root, location=(0, cy, 0))
        bevel(o, 0.0010, 2)
        objs.append(o)
        bm = bmesh.new()
        bm_band(bm, rounded_rect(hw + 0.004, hh + 0.004, hh * 0.5, 8), rounded_rect(hw, hh, hh * 0.45, 8), 0.0, 0.0075)
        o = obj_from_bm(name + "Bezel", bm, m["frame"], root, location=(0, cy, 0))
        bevel(o, 0.0009, 2)
        objs.append(o)
    num = f"{spec['num']:03d}"
    objs.append(text_obj("Text_Header", "STARSEED OS · PIONEROS", (0, HH - 0.058, 0.0062), 0.0175, 0.0007, m["text"], root))
    tsize = 0.0185 if len(spec["title"]) < 20 else 0.0165
    objs.append(text_obj("Text_Title", spec["title"], (0, -HH + 0.074, 0.0062), tsize, 0.0008, m["text"], root))
    objs.append(text_obj("Text_Serial", f"SERIE {num} / 012 · EDICIÓN FUNDACIONAL", (0, -HH + 0.051, 0.0062), 0.0098, 0.0006, m["text"], root))

    # Reverse: engraved seal
    back = new_collection("BackSeal", root)
    bm = bmesh.new()
    bm_torus(bm, (0, 0.03, -0.0125), 0.205, 0.0035, 160, 8)
    bm_torus(bm, (0, 0.03, -0.0125), 0.180, 0.0018, 160, 8)
    k, yb = 0.62, 0.03                    # back seal = the symbol's construction lines at 62 %
    rb = SYM_R * k
    for cy in (rb / 2, -rb / 2):
        bm_torus(bm, (0, yb + cy, -0.0125), rb, 0.0024, 120, 8)
    s3 = math.sqrt(3.0) / 2.0
    bm_polyline(bm, [(0, yb + 1.5 * rb, -0.0125), (s3 * rb, yb, -0.0125), (0, yb - 1.5 * rb, -0.0125),
                     (-s3 * rb, yb, -0.0125)], 0.0020, closed=True)
    for sx in (-1, 1):
        for sy in (-1, 1):
            bm_strut(bm, (0, yb + sy * 1.5 * rb, -0.0125), (sx * 0.375 * rb, yb, -0.0125), 0.0014, 6)
    bm_torus(bm, (0, yb, -0.0125), rb / 2, 0.0018, 96, 8)
    bm_sphere(bm, (0, 0.03, -0.0125), SYM_R * 0.62 * 0.30, 24, 12, scale_z=0.4)
    objs.append(obj_from_bm("Back_Seal", bm, m["frame"], back))
    flip = (0.0, math.pi, 0.0)
    objs.append(text_obj("Back_TextBrand", "STARSEED OS", (0, 0.300, -0.0126), 0.030, 0.0009, m["text"], back, rot=flip))
    objs.append(text_obj("Back_TextEdition", f"PIONEROS · {num} / 012", (0, -0.235, -0.0126), 0.018, 0.0008, m["text"], back, rot=flip))
    objs.append(text_obj("Back_TextTitle", spec["title"], (0, -0.272, -0.0126), 0.0135, 0.0007, m["text"], back, rot=flip))
    return objs, m, plate


# ---------------------------------------------------------------------------
# Baking the plate to textures (so the .glb keeps the hyper-real look)
# ---------------------------------------------------------------------------
def bake_plate(plate, mat, slug, res=(768, 1072)):
    os.makedirs(BAKE_DIR, exist_ok=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 4
    scene.render.bake.margin = 8
    bpy.ops.object.select_all(action="DESELECT")
    plate.select_set(True)
    bpy.context.view_layer.objects.active = plate

    nt = mat.node_tree
    bsdf = [n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"][0]
    out = [n for n in nt.nodes if n.type == "OUTPUT_MATERIAL"][0]
    tags = {n.label: n for n in nt.nodes if n.type == "REROUTE" and n.label.startswith("BAKE_")}

    def new_img(name, non_color):
        img = bpy.data.images.new(name, res[0], res[1], alpha=False, float_buffer=False)
        if non_color:
            img.colorspace_settings.name = "Non-Color"
        return img

    tex = nt.nodes.new("ShaderNodeTexImage")
    nt.nodes.active = tex
    results = {}

    emit = nt.nodes.new("ShaderNodeEmission")
    for key, label, non_color in (("color", "BAKE_COLOR", False), ("rough", "BAKE_ROUGH", True), ("metal", "BAKE_METAL", True)):
        if label not in tags:
            continue
        img = new_img(f"{slug}_{key}", non_color)
        tex.image = img
        nt.links.new(tags[label].outputs[0], emit.inputs["Color"])
        nt.links.new(emit.outputs["Emission"], out.inputs["Surface"])
        bpy.ops.object.bake(type="EMIT")
        results[key] = img
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    img = new_img(f"{slug}_normal", True)
    tex.image = img
    scene.render.bake.normal_space = "TANGENT"
    bpy.ops.object.bake(type="NORMAL")
    results["normal"] = img
    nt.nodes.remove(tex)
    nt.nodes.remove(emit)

    # Export material: textures wired the way the glTF exporter expects
    em = bpy.data.materials.new("Mat_Plate_Baked")
    g = Graph(em)
    t_col = g.n("ShaderNodeTexImage")
    t_col.image = results["color"]
    g.l(t_col.outputs["Color"], g.bsdf.inputs["Base Color"])
    t_r = g.n("ShaderNodeTexImage")
    t_r.image = results["rough"]
    g.l(t_r.outputs["Color"], g.bsdf.inputs["Roughness"])
    if "metal" in results:
        t_m = g.n("ShaderNodeTexImage")
        t_m.image = results["metal"]
        g.l(t_m.outputs["Color"], g.bsdf.inputs["Metallic"])
    else:
        g.set(Metallic=float(mat.get("plate_metal_const", 0.0)))
    t_n = g.n("ShaderNodeTexImage")
    t_n.image = results["normal"]
    nm = g.n("ShaderNodeNormalMap")
    g.l(t_n.outputs["Color"], nm.inputs["Color"])
    g.l(nm.outputs["Normal"], g.bsdf.inputs["Normal"])
    g.set(Coat_Weight=bsdf.inputs["Coat Weight"].default_value, Coat_Roughness=0.04,
          Thin_Film_Thickness=bsdf.inputs["Thin Film Thickness"].default_value, Thin_Film_IOR=1.4)
    for img in results.values():
        img.file_format = "JPEG"
        img.filepath_raw = os.path.join(BAKE_DIR, f"{img.name}.jpg")
        scene.render.image_settings.quality = 86
        img.save()
    return em


# ---------------------------------------------------------------------------
# Studio, camera, render
# ---------------------------------------------------------------------------
def look_at(obj, loc, target=(0, 0, 0)):
    """Aim -Z at target keeping world +Y as screen-up (card stays upright)."""
    loc_v, tgt_v = Vector(loc), Vector(target)
    fwd = (tgt_v - loc_v).normalized()
    up_ref = Vector((0.0, 1.0, 0.0))
    if abs(fwd.dot(up_ref)) > 0.995:
        up_ref = Vector((0.0, 0.0, 1.0))
    right = fwd.cross(up_ref).normalized()
    up = right.cross(fwd).normalized()
    rot = Matrix(((right.x, up.x, -fwd.x, 0.0), (right.y, up.y, -fwd.y, 0.0), (right.z, up.z, -fwd.z, 0.0), (0, 0, 0, 1)))
    obj.matrix_world = Matrix.Translation(loc_v) @ rot


def setup_studio(spec, samples, res, transparent=False, accent=None):
    scene = bpy.context.scene
    studio = new_collection("StudioRig")
    world = bpy.data.worlds.new("Studio")
    scene.world = world
    g = world.node_tree
    g.nodes.clear()
    out = g.nodes.new("ShaderNodeOutputWorld")
    lp = g.nodes.new("ShaderNodeLightPath")
    mix = g.nodes.new("ShaderNodeMixShader")
    refl = g.nodes.new("ShaderNodeBackground")
    refl.inputs["Strength"].default_value = 1.4
    tc = g.nodes.new("ShaderNodeTexCoord")
    grad = g.nodes.new("ShaderNodeTexGradient")
    grad.gradient_type = "SPHERICAL"
    sep = g.nodes.new("ShaderNodeSeparateXYZ")
    ramp = g.nodes.new("ShaderNodeValToRGB")
    acc = accent or (0.4, 0.7, 1.0, 1.0)
    el = ramp.color_ramp.elements
    el[0].position, el[0].color = 0.0, (0.01, 0.012, 0.02, 1)
    e = el.new(0.45)
    e.color = (acc[0] * 0.35, acc[1] * 0.35, acc[2] * 0.35, 1)
    e = el.new(0.62)
    e.color = (0.9, 0.9, 0.95, 1)
    el[-1].position, el[-1].color = 1.0, (0.06, 0.05, 0.08, 1)
    g.links.new(tc.outputs["Generated"], sep.inputs[0])
    g.links.new(sep.outputs["Z"], ramp.inputs["Fac"])
    g.links.new(ramp.outputs["Color"], refl.inputs["Color"])
    cam_bg = g.nodes.new("ShaderNodeBackground")
    cam_bg.inputs["Color"].default_value = (0.006, 0.008, 0.016, 1)
    g.links.new(lp.outputs["Is Camera Ray"], mix.inputs["Fac"])
    g.links.new(refl.outputs["Background"], mix.inputs[1])
    g.links.new(cam_bg.outputs["Background"], mix.inputs[2])
    g.links.new(mix.outputs["Shader"], out.inputs["Surface"])

    def area(name, loc, energy, size, color, target=(0, 0, 0)):
        ld = bpy.data.lights.new(name, "AREA")
        ld.energy, ld.size, ld.color = energy, size, color
        lo = bpy.data.objects.new(name, ld)
        look_at(lo, loc, target)
        link(lo, studio)

    area("Key", (-0.9, 1.1, 1.6), 38.0, 0.9, (1.0, 0.93, 0.82))
    area("Rim", (1.2, 0.5, 0.9), 26.0, 0.8, (acc[0] * 0.6 + 0.4, acc[1] * 0.6 + 0.4, acc[2] * 0.6 + 0.4))
    area("Top", (0.2, 1.6, 0.8), 18.0, 1.4, (0.85, 0.9, 1.0))
    area("Fill", (0.6, -1.2, 1.3), 12.0, 1.4, (0.95, 0.75, 1.0))
    # Strip light for long specular streaks across metals
    area("Strip", (0.0, -0.2, 1.9), 10.0, 0.25, (1, 1, 1))

    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.02
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 8
    scene.cycles.glossy_bounces = 4
    scene.cycles.transmission_bounces = 8
    scene.cycles.caustics_reflective = False
    scene.cycles.caustics_refractive = False
    scene.render.resolution_x, scene.render.resolution_y = res
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = transparent
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA" if transparent else "RGB"
    try:
        scene.view_settings.view_transform = "AgX"
        scene.view_settings.look = "AgX - Punchy"
    except Exception:
        pass
    cam = bpy.data.cameras.new("HeroCam")
    cam.lens = 58.0
    cam.dof.use_dof = False
    co = bpy.data.objects.new("HeroCam", cam)
    link(co, studio)
    scene.camera = co
    return co


def save_webp(png_path, webp_path, size=None, quality=86):
    try:
        from PIL import Image
    except Exception:
        print("PIL not available; keeping PNG only", flush=True)
        return
    im = Image.open(png_path)
    if size:
        im = im.resize(size, Image.LANCZOS)
    im.save(webp_path, "WEBP", quality=quality, method=6)


def export_card(spec, args):
    t0 = time.time()
    objs, m, plate = build_card(spec)

    if args["glb"]:
        baked = bake_plate(plate, m["plate"], spec["slug"], res=(512, 716) if args["draft"] else (768, 1072))
    else:
        baked = None

    if args["render"]:
        cam = setup_studio(spec, args["samples"], (600, 800), accent=spec["accent"])
        look_at(cam, spec["cam"], (0, 0.0, 0.0))
        os.makedirs(RENDERS_DIR, exist_ok=True)
        os.makedirs(PREVIEWS_DIR, exist_ok=True)
        png = os.path.join(RENDERS_DIR, f"{spec['slug']}.png")
        bpy.context.scene.render.filepath = png
        bpy.ops.render.render(write_still=True)
        save_webp(png, os.path.join(PREVIEWS_DIR, f"{spec['slug']}.webp"))

    if args["glb"]:
        plate.data.materials[0] = baked
        bpy.ops.object.select_all(action="DESELECT")
        for o in objs:
            if o.name in bpy.data.objects:
                o.select_set(True)
        bpy.context.view_layer.objects.active = plate
        path = os.path.join(CARDS_OUT_DIR, f"{spec['slug']}.glb")
        bpy.ops.export_scene.gltf(
            filepath=path, export_format="GLB", use_selection=True, export_apply=True,
            export_materials="EXPORT", export_extras=True, export_image_format="JPEG",
            export_jpeg_quality=84, export_draco_mesh_compression_enable=False, export_yup=True,
        )
        print(f"GLB {path} {os.path.getsize(path) / 1048576:.2f} MB", flush=True)
    print(f"CARD_{spec['num']:02d}_DONE in {time.time() - t0:.1f}s", flush=True)


def export_symbol(args):
    """Standalone hero render of the redesigned StarSeed symbol (transparent background)."""
    clear_scene()
    spec = dict(SPECS[0])
    spec.update(symbol="glass", eye="porcelain", ring="steel", upper="steel_disc", lower="obsidian_disc",
                accent=col("#7fdcff"), film=(380, 620))
    root = new_collection("StarSeedSymbol")
    m = make_materials(spec)
    build_symbol(spec, m, root)
    cam = setup_studio(spec, max(64, args["samples"]), (512, 768), transparent=True, accent=spec["accent"])
    cam.data.lens = 85.0
    look_at(cam, (0.10, -0.05, 1.45), (0, 0, 0.01))
    png = os.path.join(RENDERS_DIR, "starseed-simbolo-3d.png")
    os.makedirs(RENDERS_DIR, exist_ok=True)
    bpy.context.scene.render.filepath = png
    bpy.ops.render.render(write_still=True)
    save_webp(png, SYMBOL_OUT.replace(".png", ".webp"), quality=90)
    print("SYMBOL_DONE", flush=True)


def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
    a = dict(only=None, samples=96, glb=True, render=True, symbol=True, symbol_only=False, draft=False)
    i = 0
    while i < len(argv):
        k = argv[i]
        if k == "--only":
            a["only"] = {int(x) for x in argv[i + 1].split(",") if x.strip()}
            i += 1
        elif k == "--samples":
            a["samples"] = int(argv[i + 1])
            i += 1
        elif k == "--no-glb":
            a["glb"] = False
        elif k == "--no-render":
            a["render"] = False
        elif k == "--no-symbol":
            a["symbol"] = False
        elif k == "--symbol-only":
            a["symbol_only"] = True
        elif k == "--draft":
            a["draft"] = True
        i += 1
    return a


def main():
    args = parse_args()
    if args["symbol_only"]:
        export_symbol(args)
        return
    for spec in SPECS:
        if args["only"] and spec["num"] not in args["only"]:
            continue
        export_card(spec, args)
    if args["symbol"] and not args["only"]:
        export_symbol(args)


if __name__ == "__main__":
    main()
