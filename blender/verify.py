import bpy
s=bpy.context.scene
images=[i for i in bpy.data.images if i.source=='FILE' and i.filepath]
assert not [i for i in images if not i.packed_file]
assert s.camera and s.render.engine=='CYCLES'
assert len(s.objects)>800
assert bpy.data.collections.get('03 Gardens and street furniture')
print('Saved scene verified:',len(s.objects),'objects',len(images),'embedded images',s.camera.name,s.render.resolution_x,s.render.resolution_y)
