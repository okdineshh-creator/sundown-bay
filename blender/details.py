# Model the modular gardens, brass inlay and boardwalk lighting for a 64 metre block.
from math import sin,cos,pi,sqrt
rng=random.Random(7854)
rv=rng.uniform
objects=[]
def finish(name,c,metal=0,rough=.54,glow=0):
 m,bs=material(name,c,rough,metal)
 if glow:
  bs.inputs['Emission Color'].default_value=(*c,1)
  bs.inputs['Emission Strength'].default_value=glow
 return m
brass=finish('Brushed brass',(.57,.29,.087),.78,.3)
iron=finish('Powder coated steel',(.028,.039,.051),.46,.34)
masonry=finish('Coral limestone',(.61,.48,.37))
soil=finish('Earth',(.041,.02,.013))
lightbulb=finish('Incandescent bulbs',(1,.54,.18),0,.29,6)
foliage=[finish('Bromeliad',c) for c in [(.08,.26,.044),(.026,.125,.032),(.014,.104,.047),(.28,.41,.078)]]
flowers=[finish('Bird of paradise',c) for c in [(.88,.025,.057),(.94,.133,.01),(.77,.012,.18)]]
parts={}
def poly(m,p,f):
 vs,fs=parts.setdefault(m,([],[]))
 base=len(vs);vs.extend((x,-z,y) for x,y,z in p)
 fs.extend(tuple(base+i for i in face) for face in f)
def tube(m,a,b,r,r2=None,n=10):
 a=Vector(a);b=Vector(b);axis=(b-a).normalized();v=axis.orthogonal().normalized();w=axis.cross(v)
 p=[];fs=[]
 for side in range(2):
  for j in range(n):
   t=2*pi*j/n;p.append((b if side else a)+(v*cos(t)+w*sin(t))*(r2 if side and r2!=None else r))
 for i in range(n):fs.append((i,(i+1)%n,(i+1)%n+n,i+n))
 fs.append(tuple(reversed(range(n))));fs.append(tuple(range(n,n*2)));poly(m,p,fs)
def pole(m,x,z,h,k,r,r2=None,n=12):tube(m,(x,h,z),(x,k,z),r,r2,n)
def box(m,x,y,z,sx,sy,sz):
 p=[(x+i*sx/2,y+j*sy/2,z+k*sz/2) for j in [-1,1] for k in [-1,1] for i in [-1,1]]
 poly(m,p,[(0,1,3,2),(4,6,7,5),(0,4,5,1),(3,7,6,2),(2,6,4,0),(1,5,7,3)])
def leaf(x,h,z,t,l,w,mat,bend):
 p=[];faces=[]
 for k in range(6):
  u=k/5;r=l*(u**1.55);dy=l*(1.17*u-bend*u*u)
  for i in [-1,0,1]:
   off=i*w*(.023+sin(u*pi)**.67)
   p.append((x+r*cos(t)-off*sin(t),h+dy-abs(off)*.44,z+r*sin(t)+off*cos(t)))
  if k:
   a=3*k
   for j in range(2):
    i=a+j;faces.append((i-3,i-2,i+1,i))
 poly(mat,p,faces)
def plant(x,h,z,s):
 for i in range(12):
  t=i*2.399+rv(-.15,.15);l=rv(.25,.66)*s
  leaf(x,h,z,t,l,l*.19,rng.choice(foliage),rv(.26,1.33))
 for j in range(2):
  t=rv(0,6.28);dx=x+cos(t)*.23*s;dz=z+sin(t)*.23*s;dh=h+rv(.39,.69)*s
  tube(foliage[1],(x,h,z),(dx,dh,dz),.012*s,n=5)
  for i in range(5):leaf(dx,dh,dz,t+i*1.226,.11*s,.034*s,rng.choice(flowers),.23)
for z in [-21.2,-10.8,-.8,10.8,21]:
 x=12.71
 box(masonry,x,.254,z,1.14,.51,3.73)
 box(iron,x,.14,z,1.18,.08,3.76)
 box(brass,x,.40,z,1.157,.029,3.747)
 box(soil,x,.517,z,1.037,.025,3.63)
 for i in range(-3,4):
  # Leave the palm itself a clear opening through the foliage.
  plant(x+rv(-.23,.23),.53,z+i*.49,rv(.88,1.6))
 for side in [-1,1]:
  box(iron,x-.601,.268,z+1.36*side,.074,.16,.29)
  box(lightbulb,x-.645,.273,z+1.36*side,.025,.061,.19)
for x in [18.4]:
 for i in range(-3,4):
  z=i*9.75
  pole(iron,x,z,.03,3.86,.055,.048)
  pole(iron,x,z,.03,.48,.12,.094)
  pole(brass,x,z,.42,.49,.108)
  pole(brass,x,z,3.8,3.94,.088,.055)
  if i==3:break
  for j in range(11):
   y=3.81-.56*sin(j*pi/11);dy=3.81-.56*sin((j+1)*pi/11)
   zz=z+j*9.75/11
   tube(iron,(x,y,zz),(x,dy,zz+9.75/11),.012,n=4)
   pole(iron,x,zz,y-.115,y,.022,n=5)
   pole(lightbulb,x,zz,y-.186,y-.112,.046,.029,n=7)
for sign in [-1,1]:
 z=sign*12.23
 for s in [-1,1]:
  p=z+s*3.28
  pole(iron,-11.07,p,0,3.5,.165,n=16)
  for j in range(10):
   t=j*2*pi/10
   pole(brass,-11.07+cos(t)*.16,p+sin(t)*.16,.27,3.16,.018,n=5)
  for y in [.08,.22,3.22,3.32]:pole(brass,-11.07,p,y,y+.065,.195,n=16)
  for j in range(3):
   zz=z+s*(3.57+j*1.49)
   pole(iron,-10.07,zz,.02,.085,.14,.092)
   pole(brass,-10.07,zz,.08,.83,.034)
   pole(brass,-10.07,zz,.83,.93,.081,.053)
   if j<2:
    for k in range(6):
     tube(iron,(-10.07,.78-.225*sin(k*pi/6),zz+s*k*1.49/6),(-10.07,.78-.225*sin((k+1)*pi/6),zz+s*(k+1)*1.49/6),.021,n=6)
 for j in range(19):
  box(brass,-10.91,3.39,z+(j-9)*.358,2.31,.061,.052)
 for j in range(9):pole(lightbulb,-10.36,z+(j-4)*.718,3.308,3.36,.074)
 for x in [3.36,-3.36]:
  pole(iron,x,z,.014,.028,.373,n=28)
  pole(brass,x,z,.028,.029,.352,n=28)
  pole(iron,x,z,.029,.032,.347,n=28)
  for j in range(-4,5):
   box(soil,x,.033,z+j*.06,.58*sqrt(1-(j/5)**2),.005,.025)
for m,(verts,faces) in parts.items():
 obj=mesh(m.name,verts,faces,m,plants)
 objects.append(obj)
 if m in [masonry,brass,iron]:
  mod=obj.modifiers.new('Rounded edges','BEVEL');mod.width=.012;mod.segments=2;mod.angle_limit=.82
bpy.ops.object.select_all(action='DESELECT')
for o in objects:o.select_set(True)
bpy.context.view_layer.objects.active=objects[0]
bpy.ops.export_scene.gltf(filepath=str(pub/'models/block.glb'),export_format='GLB',use_selection=True,export_apply=True,export_yup=True,export_animations=False,export_cameras=False,export_lights=False)
for k in [-2,-1,0,1,2]:
 if k:
  for obj in objects:
   other=obj.copy();plants.objects.link(other);other.location.y=k*64
 for j in range(-3,4):
  light('Lantern strand',18.4,3.04,k*64+j*9.75,(1,.53,.21),42,.55)
 for z in [-21.2,-10.8,-.8,10.8,21]:
  light('Garden accent',11.72,.38,z+k*64,(1,.45,.19),12,.28)
