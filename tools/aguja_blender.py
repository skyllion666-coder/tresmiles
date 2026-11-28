"""OBJ de una aguja (tools/aguja_malla.py) + textura → GLB para la web (js/agujas.js). Se ejecuta con Blender sin ventana:
blender -b --python tools/aguja_blender.py -- <malla.obj> <textura.jpg> <salida.glb>"""
import sys, bpy, bmesh
obj_p, tex_p, out_p = sys.argv[sys.argv.index('--') + 1:][:3]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.wm.obj_import(filepath=obj_p, forward_axis='NEGATIVE_Z', up_axis='Y')   # el OBJ ya va en ejes de three.js (y arriba, z sur)
o = bpy.context.selected_objects[0]; o.name = 'Aguja'
bpy.context.view_layer.objects.active = o; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)   # sin rotación en el nodo del GLB
bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()
for p in o.data.polygons: p.use_smooth = True
m = bpy.data.materials.new('Roca'); m.use_nodes = True; nt = m.node_tree
bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
img = nt.nodes.new('ShaderNodeTexImage'); img.image = bpy.data.images.load(tex_p)
nt.links.new(img.outputs['Color'], bsdf.inputs['Base Color'])
bsdf.inputs['Roughness'].default_value = 0.92
for k in ('Specular IOR Level', 'Specular'):
    if k in bsdf.inputs: bsdf.inputs[k].default_value = 0.15
o.data.materials.clear(); o.data.materials.append(m)
bpy.ops.export_scene.gltf(filepath=out_p, export_format='GLB', export_yup=True, export_image_format='JPEG', export_normals=True, export_materials='EXPORT')
print('GLB', out_p)
