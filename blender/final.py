from pathlib import Path
import bpy
sc=bpy.context.scene
folder=Path.cwd()/'blender'
assert sc.camera is not None
assert all(i.packed_file or i.source!='FILE' or not i.filepath for i in bpy.data.images)
print('Reopened',len(sc.objects),'scene objects;',len([i for i in bpy.data.images if i.packed_file]),'packed textures',flush=True)
bpy.context.preferences.filepaths.save_version=0
for obj in sc.objects:
 if obj.type!='MESH' or not obj.data.materials:continue
 mat=obj.data.materials[0]
 if mat.name.startswith(('Hair','Racer shirt underarm lining')):
  # Avoid noisy alpha on the snapshot's fine hair cards at the back of the head.
  bs=mat.node_tree.nodes['Principled BSDF']
  for slot in ('Alpha','Base Color'):
   inp=bs.inputs[slot]
   for link in list(inp.links):mat.node_tree.links.remove(link)
  bs.inputs['Alpha'].default_value=1
  bs.inputs['Base Color'].default_value=(.021,.009,.007,1) if mat.name.startswith('Hair') else (.015,.013,.024,1)
sc.render.resolution_x=1600;sc.render.resolution_y=900
sc.cycles.samples=18
sc.render.filepath='//night.png'
bpy.ops.wm.save_as_mainfile(filepath=str(folder/'Sundown.blend'),compress=True)
bpy.ops.render.render(write_still=True)
