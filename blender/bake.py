import bpy,os,sys
from pathlib import Path
sc=bpy.context.scene
for obj in sc.objects:
 if obj.type=='MESH':
  obj.visible_camera=False
  if any(col.name.startswith(('02','05')) for col in obj.users_collection):obj.hide_render=True
 if obj.type=='LIGHT' and obj.name.startswith(('Headlight','Tail light','Camera fill')):obj.hide_render=True
bpy.ops.mesh.primitive_plane_add(size=270,location=(-8,0,.003))
mat=bpy.data.materials.new('Diffuse lighting receiver')
mat.use_nodes=True
shader=mat.node_tree.nodes.get('Principled BSDF')
shader.inputs['Base Color'].default_value=(.72,.72,.72,1)
shader.inputs['Roughness'].default_value=1
bpy.context.object.data.materials.append(mat)
cam=sc.camera
cam.data.type='ORTHO';cam.data.ortho_scale=256
cam.location=(-8,0,90);cam.rotation_euler=(0,0,0)
cam.data.clip_end=200
sc.view_settings.view_transform='Standard'
sc.view_settings.exposure=-.35
sc.cycles.samples=8
sc.render.resolution_x=1024;sc.render.resolution_y=2048
sc.render.filepath=str(Path.cwd()/'public/textures/irradiance.png')
bpy.ops.render.render(write_still=True)
