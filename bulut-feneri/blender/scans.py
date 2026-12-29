"""Poly Haven (CC0) taranmış modelleri oyuna uygun boyuta indirir -> blender/scans.glb
Çalıştır: python blender/scans.py <indirilen gltf klasörü>"""
import bpy, os, sys, glob, numpy as np
from mathutils import Matrix
D = sys.argv[1]; HERE = os.path.dirname(os.path.abspath(__file__))
#        dosya, nesne, yeni ad, malzeme, hedef üçgen, boy (yatay çap), gömme
JOBS = [('rock_moss_set_02', 'rock07', 'rock1', 'x_mossb', 1800, 1.5, .06), ('rock_moss_set_02', 'rock12', 'rock2', 'x_mossb', 1800, 1.4, .06), ('rock_moss_set_02', 'rock13', 'rock3', 'x_mossb', 1800, 1.5, .12),
        ('rock_moss_set_01', 'rock01', 'rim1', 'x_mossa', 1500, 2.4, 0), ('rock_moss_set_01', 'rock04', 'rim2', 'x_mossa', 1500, 2.2, 0), ('rock_moss_set_01', 'rock06', 'rim3', 'x_mossa', 1500, 2.4, 0),
        ('tree_stump_01', '', 'stump', 'x_stump', 3500, 1.7, .06), ('wine_barrel_01', '', 'barrel', 'x_barrel', 2600, .8, 0), ('wooden_crate_01', '', 'crate', 'x_crate', 2200, .95, 0),
        ('Lantern_01', 'Lantern_01', 'scanlamp', 'x_brass', 3200, .3, 0),
        ('fern_02', 'fern_02_b', 'fern1', 'p_fern', 1500, 1.5, .02), ('fern_02', 'fern_02_c', 'fern2', 'p_fern', 1500, 1.3, .02),
        ('celandine_01', 'celandine_01_b', 'flower0', 'p_celandine', 500, .5, .01), ('flower_gazania', 'gazania_d', 'flower1', 'p_gazania', 620, .5, .01), ('periwinkle_plant', 'plant_06', 'flower2', 'p_periwinkle', 700, .24, .01)]
bpy.ops.wm.read_factory_settings(use_empty=True)
def tris(o): o.data.calc_loop_triangles(); return len(o.data.loop_triangles)
for f, sub, name, mt, goal, size, sink in JOBS:
    old = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{D}/{f}/{f}.gltf'); new = [o for o in bpy.data.objects if o not in old]
    ms = [o for o in new if o.type == 'MESH' and (sub in o.name) and not (f == 'Lantern_01' and 'glass' in o.name)]
    rest = [q.name for q in new if q not in ms]; bpy.ops.object.select_all(action='DESELECT')
    for o in ms: o.select_set(True)
    o = bpy.context.view_layer.objects.active = ms[0]
    if len(ms) > 1: bpy.ops.object.join()
    o.data.transform(o.matrix_world); o.parent = None; o.matrix_world = Matrix.Identity(4)
    if tris(o) > goal:
        m = o.modifiers.new('d', 'DECIMATE'); m.ratio = goal/tris(o); bpy.ops.object.modifier_apply(modifier='d')
    c = np.array([v.co[:] for v in o.data.vertices]); a, b = c.min(0), c.max(0); k = size/max(b[0]-a[0], b[1]-a[1])
    base = 0 if mt[0] == 'p' or mt == 'x_mossb' else a[2] if mt != 'x_mossa' else (a[2]+b[2])/2
    o.data.transform(Matrix.Translation((0, 0, -sink)) @ Matrix.Scale(k, 4) @ Matrix.Translation((-(a[0]+b[0])/2, -(a[1]+b[1])/2, -base)))
    for q in rest:
        if q in bpy.data.objects: bpy.data.objects.remove(bpy.data.objects[q])
    for l in list(o.data.color_attributes): o.data.color_attributes.remove(l)
    m = bpy.data.materials.get(mt) or bpy.data.materials.new(mt); o.data.materials.clear(); o.data.materials.append(m); o.name = o.data.name = name
    print(name, tris(o), np.round((b-a)*k, 2))
for o in list(bpy.data.objects):
    if o.name not in [j[2] for j in JOBS]: bpy.data.objects.remove(o)
bpy.ops.export_scene.gltf(filepath=f'{HERE}/scans.glb', export_format='GLB', export_animations=False, export_image_format='NONE')
