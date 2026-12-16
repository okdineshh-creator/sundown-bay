"""Reconstruct the game in Blender, then bake diffuse night lighting with Cycles."""
import bpy, json, math, os, sys, random
from pathlib import Path
from mathutils import Vector
import numpy as np
root=Path.cwd()
tmp=root/'.tmp/bake'
pub=root/'public'
dest=root/'blender'
sc=bpy.context.scene
sc.name='Sundown Bay | Night Shift'
sc.render.engine='CYCLES'
sc.cycles.samples=5
sc.cycles.use_denoising=True
sc.cycles.max_bounces=3
sc.cycles.diffuse_bounces=2
sc.cycles.glossy_bounces=2
sc.cycles.transparent_max_bounces=6
sc.cycles.sample_clamp_indirect=4
sc.render.resolution_percentage=100
sc.render.image_settings.file_format='PNG'
sc.render.image_settings.color_mode='RGB'
sc.render.film_transparent=False
sc.render.resolution_x,sc.render.resolution_y=960,540
sc.world.use_nodes=True
sc.world.node_tree.nodes['Background'].inputs[0].default_value=(.015,.022,.065,1)
sc.world.node_tree.nodes['Background'].inputs[1].default_value=.56
sc.view_settings.view_transform='AgX'
sc.view_settings.exposure=.75
bpy.data.objects.remove(bpy.data.objects['Cube'],do_unlink=True)
bpy.data.objects.remove(bpy.data.objects['Light'],do_unlink=True)
def group(name):
 c=bpy.data.collections.new(name);sc.collection.children.link(c);return c
city=group('01 Ocean Avenue')
cast=group('02 Vehicles and people | posed')
plants=group('03 Gardens and street furniture')
lights=group('04 Practical lights')
street=group('05 Roads and tide')
def material(name,color,rough=.65,metal=0):
 m=bpy.data.materials.new(name);m.use_nodes=True
 bs=m.node_tree.nodes.get('Principled BSDF')
 bs.inputs['Base Color'].default_value=(*color,1)
 bs.inputs['Roughness'].default_value=rough
 bs.inputs['Metallic'].default_value=metal
 return m,bs
def texture(m,path):
 node=m.node_tree.nodes.new('ShaderNodeTexImage')
 node.location=(-680,220)
 node.image=bpy.data.images.load(str(path),check_existing=True)
 return node
def light(name,x,y,z,col,w,r=.34):
 l=bpy.data.lights.new(name,'POINT')
 l.energy=w;l.color=col;l.shadow_soft_size=r
 o=bpy.data.objects.new(name,l);lights.objects.link(o);o.location=(x,-z,y)
def mesh(name,verts,faces,m,collection,uv=None,colors=None):
 data=bpy.data.meshes.new(name)
 data.from_pydata(verts,[],faces)
 data.materials.append(m)
 data.update()
 if uv is not None:
  layer=data.uv_layers.new(name='Material coordinates')
  layer.data.foreach_set('uv',np.ascontiguousarray(uv,dtype=np.float32).ravel())
 if colors is not None:
  layer=data.color_attributes.new(name='Tint',type='FLOAT_COLOR',domain='POINT')
  layer.data.foreach_set('color',np.ascontiguousarray(colors,dtype=np.float32).ravel())
 o=bpy.data.objects.new(name,data);collection.objects.link(o)
 return o
def ground(name,x,z,w,d,m,tx,ty,y):
 return mesh(name,[(x-w/2,-z-d/2,y),(x+w/2,-z-d/2,y),(x+w/2,-z+d/2,y),(x-w/2,-z+d/2,y)],[(0,1,2,3)],m,street,[(0,0),(tx,0),(tx,ty),(0,ty)])
def pose(o,p,target):
 o.location=p;o.rotation_euler=(Vector(target)-Vector(p)).to_track_quat('-Z','Y').to_euler()
cam=sc.camera
pose(cam,(8.35,-18,1.84),(6.43,-10,1.13))
cam.data.lens=22;cam.data.clip_end=640
data=json.load(open(tmp/'street.json'))
mats={}
for uid,u in data['mats'].items():
 f=u['file']
 m,bs=material(u['name'] or f[:28] or 'Architectural finishes',u['col'],u.get('rough',.53),u.get('metal',0))
 nt=m.node_tree
 tint=nt.nodes.new('ShaderNodeVertexColor');tint.layer_name='Tint';tint.location=(-680,-110)
 color=tint.outputs['Color']
 if f:
  path=pub/'textures'/f
  if not path.exists():path=tmp/f
  tex=texture(m,path)
  multiply=nt.nodes.new('ShaderNodeMixRGB');multiply.blend_type='MULTIPLY';multiply.inputs[0].default_value=1
  multiply.location=(-340,100)
  nt.links.new(tex.outputs['Color'],multiply.inputs[1]);nt.links.new(color,multiply.inputs[2])
  color=multiply.outputs[0]
  if u['cut']:nt.links.new(tex.outputs['Alpha'],bs.inputs['Alpha'])
 nt.links.new(color,bs.inputs['Base Color'])
 if u.get('glow'):
  nt.links.new(color,bs.inputs['Emission Color'])
  bs.inputs['Emission Strength'].default_value=1.6 if f else 4.5
 if 'glass' in m.name.lower():bs.inputs['Alpha'].default_value=.71
 mats[uid]=m
for n,item in enumerate(data['meshes']):
 g=data['assets'][item['id']];u=data['mats'][item['mat']]
 pos=np.asarray(g['v']).reshape((-1,3))
 idx=np.array(g['f']).reshape((-1,3))
 uv=np.asarray(g['uv']).reshape((-1,2))
 if uv.size and item['dynamic'] and u['file']:uv[:,1]=1-uv[:,1]
 if uv.size:uv=uv*u.get('repeat',[1,1])+u.get('offset',[0,0])
 inst=item['instances']
 matrix=np.array([i[0] for i in inst]).reshape((-1,4,4))
 co=pos@matrix[:,:3,:3]+matrix[:,3:4,:3]
 co=co.reshape((-1,3))[:,[0,2,1]];co[:,1]*=-1
 faces=(idx[None,:,:]+np.arange(len(inst))[:,None,None]*len(pos)).reshape((-1,3))
 tint=np.array([i[1] for i in inst])*u['col']
 colors=np.repeat(np.column_stack((tint,np.ones(len(inst)))),len(pos),axis=0)
 obj=mesh(u['name'] or ('Street set %03d'%n),co.tolist(),faces.tolist(),mats[item['mat']],cast if item['dynamic'] else city,np.tile(uv[idx],(len(inst),1,1)) if uv.size else None,colors)
 if item['dynamic'] and len(pos)>1500:
  obj.data.polygons.foreach_set('use_smooth',np.ones(len(faces),dtype=bool))
print('Scene imported',len(sc.objects),flush=True)
def roadmat(name,f,r):
 m,bs=material(name,(.15,.15,.15),r)
 tex=texture(m,pub/'textures'/(f+'_diff.jpg'))
 m.node_tree.links.new(tex.outputs['Color'],bs.inputs['Base Color'])
 normal=texture(m,pub/'textures'/(f+'_nor_gl.jpg'));normal.image.colorspace_settings.name='Non-Color';normal.location=(-660,-90)
 b=m.node_tree.nodes.new('ShaderNodeNormalMap');b.location=(-310,-95);b.inputs[0].default_value=.52
 m.node_tree.links.new(normal.outputs['Color'],b.inputs[1]);m.node_tree.links.new(b.outputs[0],bs.inputs['Normal'])
 return m
pave=roadmat('Ocean pavers','concrete_pavement',.29)
asphalt=roadmat('Rain on asphalt','asphalt_02',.22)
ground('Pedestrian surface',-38,0,115,295,pave,27,68,-.002)
for x in (0,-54):ground('Ocean drive',x,0,12.43,295,asphalt,2,50,0)
for z in [-96,-32,32,96]:ground('Cross street',-30,z,88,12.43,asphalt,16,2,.001)
water,_=material('Ocean',(.014,.065,.09),.18,.52)
ground('Bay',220,0,344,650,water,1,1,0)
for k in range(-2,3):
 z=k*64
 for s in [-1,1]:
  for x in [-5.48,5.48]:light('Sodium lamp',x,6.08,z+s*18,(1,.58,.24),480,.31)
  for j in range(-2,3):
   light('Canopy lights',-10.46,3.02,z+s*12.23+j*4.53,(1,.6,.34),105,.24)
  light('Blade sign',-10.12,5,z+s*12.23-6,(1,.035,.29) if k%2 else (.09,.84,1),210,.9)
 for j in range(-2,3):
  light('Palm uplight',12.08,.54,z+j*10.8+2.7,[(1,.025,.115),(.04,.52,1),(.03,1,.52)][(k+j)%3],48,.19)
 if -2<k<2:
  light('Boardwalk',18,4.1,z,(.4,.81,1),240,.64)
light('Headlight',5.08,.76,5.92,(.8,.9,1),100,.55)
light('Tail light',5.08,.67,10.68,(1,.015,.01),24,.52)
light('Camera fill',10,4,16,(.4,.55,1),45,1.8)
if (dest/'details.py').exists():exec((dest/'details.py').read_text())
bpy.context.preferences.filepaths.save_version=0
bpy.ops.file.pack_all()
sc.render.filepath=str(dest/'night.png')
bpy.ops.wm.save_as_mainfile(filepath=str(dest/'Sundown.blend'),compress=True)
sc.render.filepath=str(tmp/'preview.png')
bpy.ops.render.render(write_still=True)
