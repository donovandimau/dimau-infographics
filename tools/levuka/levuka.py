# Levuka from the sea, in three pictures from one camera: land, land and roads, land roads and buildings. python levuka.py OUT [draft]
# Heights: Copernicus GLO-30. Roads and buildings: OpenStreetMap. Building heights are the map app's estimates; roof colours are only for looks.
import bpy, sys, math, json, random
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from bpy_extras.object_utils import world_to_camera_view
import plants as P
OUT=sys.argv[1]; DRAFT='draft' in sys.argv; TOP='top' in sys.argv; BOX=(-1250,750,-900,800); # west, east, south, north in metres from the middle of the town: the piece of land for Pullapart
R=random.Random(5); NP=np.random.default_rng(5); D='/tmp/lev/'
LON,LAT=178.8335,-17.6812; KX=111320*math.cos(math.radians(LAT)); KY=110574
xy=lambda c:((c[0]-LON)*KX,(c[1]-LAT)*KY)
d=json.load(open(D+'heights.json')); H=np.array([0 if v is None else v for v in d['h']],float).reshape(d['ny'],d['nx'])
roads=[(r['t'],[xy(c) for c in r['c']]) for r in json.load(open(D+'roads.json'))]; blds=[(b['n'],b['h'],[xy(c) for c in b['c']][:-1]) for b in json.load(open(D+'b.json'))]
def blur(a,s):
    r=max(1,int(s*3)); k=np.exp(-.5*(np.arange(-r,r+1)/s)**2); k/=k.sum()
    for ax in (0,1): a=np.apply_along_axis(lambda v:np.convolve(np.pad(v,r,'edge'),k,'valid'),ax,a)
    return a
STEP=14 if DRAFT else 7; X0,Y0=xy((d['W'],d['S'])); X1,Y1=xy((d['E'],d['N'])); nx,ny=int((X1-X0)/STEP),int((Y1-Y0)/STEP); xs=X0+np.arange(nx)*STEP; ys=Y0+np.arange(ny)*STEP
def sample(a,x,y):
    c=np.clip((x-X0)/(X1-X0)*(d['nx']-1),0,d['nx']-1.001); r=np.clip((y-Y0)/(Y1-Y0)*(d['ny']-1),0,d['ny']-1.001); i,j=c.astype(int),r.astype(int); u,v=c-i,r-j
    return (a[j,i]*(1-u)+a[j,i+1]*u)*(1-v)+(a[j+1,i]*(1-u)+a[j+1,i+1]*u)*v
GX,GY=np.meshgrid(xs,ys); Z=sample(blur(H,1.0),GX,GY)
# places people use: near a road or a building. The shore is where the land rises above a metre, or where people have built.
use=np.zeros((ny,nx))
def dab(x,y,r):
    i,j=(x-X0)/STEP,(y-Y0)/STEP; q=r/STEP; a,b=max(0,int(j-q)),max(0,int(i-q))
    if a>=ny or b>=nx or j<0 or i<0: return
    jj,ii=np.mgrid[a:min(ny,int(j+q)+2),b:min(nx,int(i+q)+2)]; use[jj,ii]=np.maximum(use[jj,ii],np.clip(1.6-np.hypot(jj-j,ii-i)/q,0,1))
for t,c in roads:
    for (ax,ay),(bx,by) in zip(c,c[1:]):
        n=max(1,int(math.hypot(bx-ax,by-ay)/8))
        for k in range(n+1): dab(ax+(bx-ax)*k/n,ay+(by-ay)*k/n,13)
for n,h,c in blds:
    for x,y in c: dab(x,y,17)
    dab(sum(p[0] for p in c)/len(c),sum(p[1] for p in c)/len(c),17)
    x0,x1,y0,y1=min(p[0] for p in c),max(p[0] for p in c),min(p[1] for p in c),max(p[1] for p in c)
    if max(x1-x0,y1-y0)>24: # a big roof is wider than one dab: cover all of it, so no tree grows through it
        for gx in np.arange(x0,x1,9):
            for gy in np.arange(y0,y1,9):
                if sum((a[1]>gy)!=(b[1]>gy) and gx<(b[0]-a[0])*(gy-a[1])/(b[1]-a[1])+a[0] for a,b in zip(c,c[1:]+c[:1]))%2: dab(gx,gy,17)
land=blur(np.maximum((Z>1.4)*1.,(use>.5)*1.),14/STEP*1.0); Z=np.where(land>.5,np.maximum(Z,1.0)+1.2*np.clip((land-.5)*4,0,1),-9*(.5-land)*2-.4)
wild=np.clip(1-use*1.3,0,1)*np.clip((Z-3)/6,0,1); n1=NP.normal(size=Z.shape); bump=blur(n1,1.0); bump/=bump.std(); big=blur(NP.normal(size=Z.shape),60/STEP); big/=big.std()
ZG=Z.copy(); Z=Z+wild*(6+3.4*bump+1.2*big)
s,cam=P.reset(); s.render.film_transparent=False; cam.data.type='PERSP'; cam.data.lens=40; cam.data.clip_end=30000; cam.location=(1650,-560,700); cam.rotation_euler=(Vector((-215,20,18))-cam.location).to_track_quat('-Z','Y').to_euler()
s.render.resolution_x,s.render.resolution_y=((1000,850) if TOP else (800,500)) if DRAFT else (1600,1360) if TOP else (1600,1000);
if TOP: cam.data.type='ORTHO'; cam.data.ortho_scale=BOX[1]-BOX[0]; cam.location=((BOX[0]+BOX[1])/2,(BOX[2]+BOX[3])/2,1500); cam.rotation_euler=(0,0,0)
s.cycles.samples=20 if DRAFT else 40; s.cycles.max_bounces=4; s.view_settings.exposure=.05
l=bpy.data.objects['sun']; l.rotation_euler=(math.radians(50),0,math.radians(28)); l.data.energy=4.4; l.data.angle=.01
n=s.world.node_tree.nodes; k=s.world.node_tree.links; co=n.new('ShaderNodeTexCoord'); sp=n.new('ShaderNodeSeparateXYZ'); k.new(co.outputs['Generated'],sp.inputs[0]); r=n.new('ShaderNodeValToRGB'); e=r.color_ramp; e.elements[0].position=0; e.elements[0].color=(.62,.76,.86,1); e.elements[1].position=.35; e.elements[1].color=(.13,.36,.68,1); k.new(sp.outputs[2],r.inputs[0]); k.new(r.outputs[0],n['Background'].inputs[0]); n['Background'].inputs[1].default_value=.75
def vmat(name,rough,haze=True):
    m=bpy.data.materials.new(name); m.use_nodes=True; t=m.node_tree; b=t.nodes['Principled BSDF']; b.inputs['Roughness'].default_value=rough; a=t.nodes.new('ShaderNodeAttribute'); a.attribute_name='col'; t.links.new(a.outputs['Color'],b.inputs['Base Color'])
    if haze: # far land turns pale blue
        c=t.nodes.new('ShaderNodeCameraData'); q=t.nodes.new('ShaderNodeMapRange'); q.inputs[1].default_value=1700; q.inputs[2].default_value=9000; q.inputs[4].default_value=.62; t.links.new(c.outputs['View Distance'],q.inputs[0]); em=t.nodes.new('ShaderNodeEmission'); em.inputs[0].default_value=(.50,.67,.80,1); x=t.nodes.new('ShaderNodeMixShader'); t.links.new(q.outputs[0],x.inputs[0]); t.links.new(b.outputs[0],x.inputs[1]); t.links.new(em.outputs[0],x.inputs[2]); t.links.new(x.outputs[0],t.nodes['Material Output'].inputs[0])
    return m,b
def mesh(name,v,f,m,col=None,smooth=False):
    me=bpy.data.meshes.new(name); me.from_pydata(v,[],f); me.materials.append(m)
    if col is not None: a=me.color_attributes.new('col','FLOAT_COLOR','POINT'); a.data.foreach_set('color',np.c_[col,np.ones(len(col))].astype('f').ravel())
    if smooth: me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    o=bpy.data.objects.new(name,me); s.collection.objects.link(o); return o
mix=lambda a,b,t:np.asarray(a)*(1-t[...,None])+np.asarray(b)*t[...,None]
tone=np.clip(.5+.22*blur(NP.normal(size=Z.shape),1.2)/.24+.0*big,0,1); forest=mix((.018,.055,.012),(.060,.125,.026),tone); forest=mix(forest,(.085,.13,.035),np.clip(big*.35-.1,0,.5)); lawn=mix((.10,.17,.045),(.17,.21,.075),tone); col=mix(lawn,forest,wild)
shore=np.clip((2.6-ZG)/1.2,0,1); col=mix(col,(.36,.31,.22),shore*.7)
idx=np.arange(nx*ny).reshape(ny,nx); q=(ZG[:-1,:-1]>-6)|(ZG[1:,1:]>-6); F=np.stack([idx[:-1,:-1],idx[:-1,1:],idx[1:,1:],idx[1:,:-1]],-1)[q]
m,_=vmat('land',.95); mesh('land',np.c_[GX.ravel(),GY.ravel(),Z.ravel()].tolist(),F.tolist(),m,col.reshape(-1,3),True)
# sea: pale by the shore, deep further out
deep=np.clip((.5-blur((land>.5)*1.,90/STEP))*2,0,1); st=4; sx,sy=np.meshgrid(np.r_[xs[::st],np.linspace(xs[-1]+200,15000,30)],np.r_[np.linspace(-15000,ys[0]-200,20),ys[::st],np.linspace(ys[-1]+200,15000,20)]); ii=np.clip((sx-X0)/STEP,0,nx-1).astype(int); jj=np.clip((sy-Y0)/STEP,0,ny-1).astype(int); dp=deep[jj,ii]; sc=mix(mix((.10,.36,.34),(.018,.17,.25),np.clip(dp*1.6,0,1)),(.008,.065,.15),np.clip(dp*2-1,0,1)); a,b=sx.shape; idx=np.arange(a*b).reshape(a,b)
m,bs=vmat('sea',.16); t=m.node_tree; ns=t.nodes.new('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value=.035; ns.inputs['Detail'].default_value=8; g=t.nodes.new('ShaderNodeNewGeometry'); t.links.new(g.outputs['Position'],ns.inputs['Vector']); bp=t.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.35; bp.inputs['Distance'].default_value=2; t.links.new(ns.outputs[0],bp.inputs['Height']); t.links.new(bp.outputs[0],bs.inputs['Normal'])
mesh('sea',np.c_[sx.ravel(),sy.ravel(),np.zeros(a*b)].tolist(),np.stack([idx[:-1,:-1],idx[:-1,1:],idx[1:,1:],idx[1:,:-1]],-1).reshape(-1,4).tolist(),m,sc.reshape(-1,3))
def ground(x,y):
    c,r=(x-X0)/STEP,(y-Y0)/STEP; i,j=int(np.clip(c,0,nx-2)),int(np.clip(r,0,ny-2)); u,v=c-i,r-j; return float((Z[j,i]*(1-u)+Z[j,i+1]*u)*(1-v)+(Z[j+1,i]*(1-u)+Z[j+1,i+1]*u)*v)
# roads
v=[];f=[]
for t,c in roads:
    w={1:9,2:9,3:6,4:3}[t]/2; pts=[]
    for (ax,ay),(bx,by) in zip(c,c[1:]):
        n=max(1,int(math.hypot(bx-ax,by-ay)/6)); pts+=[(ax+(bx-ax)*k/n,ay+(by-ay)*k/n) for k in range(n)]
    pts.append(c[-1])
    for i,(x,y) in enumerate(pts):
        a,b=pts[max(0,i-1)],pts[min(len(pts)-1,i+1)]; L=math.hypot(b[0]-a[0],b[1]-a[1]) or 1; ox,oy=-(b[1]-a[1])/L*w,(b[0]-a[0])/L*w; z=max(ground(x+ox,y+oy),ground(x-ox,y-oy),ground(x,y),1)+.7; v+=[(x+ox,y+oy,z),(x-ox,y-oy,z)]
        if i: q=len(v); f.append((q-4,q-3,q-1,q-2))
RO=mesh('roads',v,f,P.plain('road',(.50,.46,.40),.9))
# buildings: walls and a roof, hipped when the outline has four corners
v=[];f=[];C=[]; roofs=[(.62,.64,.64),(.42,.12,.08),(.50,.20,.12),(.16,.30,.26),(.20,.33,.45),(.66,.60,.48),(.36,.37,.38)]
for name,h,c in blds:
    if abs(c[0][0])>2600: continue
    if sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(c,c[1:]+c[:1]))<0: c=c[::-1]
    g=[ground(*p) for p in c]; z0,z1=min(g)-1,max(g)+max(3,h or 4)*.72; rc=roofs[R.choices(range(7),(5,2,2,2,1,2,3))[0]]; wc=R.choice([(.60,.57,.50),(.66,.65,.62),(.48,.52,.50),(.62,.54,.40)]); k=len(v); N=len(c)
    v+=[(x,y,z0) for x,y in c]+[(x,y,z1) for x,y in c]; C+=[wc]*(2*N); f+=[(k+i,k+(i+1)%N,k+N+(i+1)%N,k+N+i) for i in range(N)]; k=len(v); mx,my=sum(p[0] for p in c)/N,sum(p[1] for p in c)/N; eave=[(mx+(x-mx)*1.06,my+(y-my)*1.06,z1+.05) for x,y in c]
    if N==4:
        e=[math.hypot(c[(i+1)%4][0]-c[i][0],c[(i+1)%4][1]-c[i][1]) for i in range(4)]; o=0 if e[0]>=e[1] else 1; p=[Vector(eave[(i+o)%4]) for i in range(4)]; wd=min(e); ln=max(e); a=(p[0]+p[3])/2; b=(p[1]+p[2])/2; q=min(.5,wd*.5/ln); ra=a.lerp(b,q); rb=b.lerp(a,q); up=min(3.2,wd*.26); ra.z+=up; rb.z+=up; v+=[tuple(x) for x in p]+[tuple(ra),tuple(rb)]; C+=[rc]*6; f+=[(k,k+1,k+5,k+4),(k+2,k+3,k+4,k+5),(k+1,k+2,k+5),(k+3,k,k+4)]
    else: v+=eave; C+=[rc]*N; f.append(tuple(range(k,k+N)))
m,_=vmat('b',.6); BO=mesh('buildings',v,f,m,np.array(C))
# trees: one small crown shown many times, thick on wild land and thin in the town
import bmesh
def crown(i):
    me=bpy.data.meshes.new('c'); bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=3,radius=1)
    from mathutils import noise
    for q in bm.verts: w=q.co.normalized(); q.co=w*(1+.34*noise.noise(w*2.1+Vector((i*9,0,0)))+.20*noise.noise(w*5.5+Vector((0,i*7,0)))); q.co.z*=.78
    bm.to_mesh(me); bm.free(); me.polygons.foreach_set('use_smooth',[True]*len(me.polygons)); me.materials.append(leaf); o=bpy.data.objects.new('crown%d'%i,me); s.collection.objects.link(o); return o
leaf=bpy.data.materials.new('leaf'); leaf.use_nodes=True; t=leaf.node_tree; oi=t.nodes.new('ShaderNodeObjectInfo'); rr=t.nodes.new('ShaderNodeValToRGB'); e=rr.color_ramp; e.elements[0].color=(.014,.045,.010,1); e.elements[1].color=(.075,.135,.028,1); w=e.elements.new(.6); w.color=(.035,.090,.018,1); t.links.new(oi.outputs['Random'],rr.inputs[0]); b=t.nodes['Principled BSDF']; b.inputs['Roughness'].default_value=.85; t.links.new(rr.outputs[0],b.inputs['Base Color'])
c=t.nodes.new('ShaderNodeCameraData'); q=t.nodes.new('ShaderNodeMapRange'); q.inputs[1].default_value=1700; q.inputs[2].default_value=9000; q.inputs[4].default_value=.62; t.links.new(c.outputs['View Distance'],q.inputs[0]); em=t.nodes.new('ShaderNodeEmission'); em.inputs[0].default_value=(.50,.67,.80,1); x=t.nodes.new('ShaderNodeMixShader'); t.links.new(q.outputs[0],x.inputs[0]); t.links.new(b.outputs[0],x.inputs[1]); t.links.new(em.outputs[0],x.inputs[2]); t.links.new(x.outputs[0],t.nodes['Material Output'].inputs[0])
bpy.context.view_layer.update(); count=0
for kind in range(9):
    size=(4.2,5.4,6.8)[kind%3]; pts=[]
    for _ in range(26000):
        x,y=NP.uniform(-3000,560),NP.uniform(-1500,2600); p=world_to_camera_view(s,cam,Vector((x,y,60)))
        if not(-.03<p.x<1.03 and -.05<p.y<1.1): continue
        c,r=int((x-X0)/STEP),int((y-Y0)/STEP); w_=wild[r,c]
        if land[r,c]<.6 or ZG[r,c]<1.6: continue
        if w_>.45 or (use[r,c]<.55 and NP.random()<.16): pts.append((x,y,ground(x,y)+size*.25))
    o=crown(kind); o.scale=(size,)*3; o.rotation_euler=(0,0,kind*2.4); me=bpy.data.meshes.new('pts'); me.from_pydata(pts,[],[]); e=bpy.data.objects.new('e%d'%kind,me); s.collection.objects.link(e); e.instance_type='VERTS'; o.parent=e; count+=len(pts)
print('trees',count,flush=True)
bpy.context.view_layer.update(); W,Hh=1600,1000
def shot(x,y,z): p=world_to_camera_view(s,cam,Vector((x,y,z))); return (round(p.x*W,1),round((1-p.y)*Hh,1),p.z)
tree=BVHTree.FromObject(bpy.data.objects['land'],bpy.context.evaluated_depsgraph_get())
def seen(x,y,z):
    q=Vector((x,y,z)); u=(q-cam.location); L=u.length; hit=tree.ray_cast(cam.location,u.normalized(),L-14); return hit[0] is None
lines=[]
for t,c in roads:
    run=[]; pts=[]
    for (ax,ay),(bx,by) in zip(c,c[1:]):
        n=max(1,int(math.hypot(bx-ax,by-ay)/15)); pts+=[(ax+(bx-ax)*k/n,ay+(by-ay)*k/n) for k in range(n)]
    for x,y in pts+[c[-1]]:
        z=max(ground(x,y),1)+1.5; p=shot(x,y,z)
        if p[2]>0 and -20<p[0]<W+20 and -20<p[1]<Hh+20 and seen(x,y,z+2): run.append(p[:2])
        else:
            if len(run)>2: lines.append((t,run))
            run=[]
    if len(run)>2: lines.append((t,run))
names={}
for n,h,c in blds:
    if n: x,y=sum(p[0] for p in c)/len(c),sum(p[1] for p in c)/len(c); names[n]=shot(x,y,ground(x,y)+(h or 4)+2)
for p in json.load(open(D+'places.json')): x,y=xy((p['lon'],p['lat'])); names['*'+p['name']]=shot(x,y,ground(x,y)+8)
if TOP: # straight down: the land with its trees, the sea alone, and which part is land
    from PIL import Image
    n=200; hx=np.linspace(BOX[0],BOX[1],n); hy=np.linspace(BOX[3],BOX[2],int(n*.85)); q=lambda a:a[np.clip(((hy-Y0)/STEP).round().astype(int),0,ny-1)][:,np.clip(((hx-X0)/STEP).round().astype(int),0,nx-1)]
    np.savez(OUT+'/top.npz',z=q(ZG),land=q(land),use=q(use)); RO.hide_render=BO.hide_render=True
    for k in ('land','sea'):
        if k=='sea':
            for o in s.collection.objects:
                if o.name!='sea' and o.type=='MESH': o.hide_render=True
        s.render.filepath=f'{OUT}/top-{k}.png'; bpy.ops.render.render(write_still=True); print('done top',k,flush=True)
    sys.exit()
json.dump(dict(lines=lines,names=names),open(OUT+'/levuka.json','w'))
for k,a,b in (('land',0,0),('roads',1,0),('town',1,1)):
    if DRAFT and k!='town': continue
    RO.hide_render=not a; BO.hide_render=not b; s.render.filepath=f'{OUT}/levuka-{k}.png'; bpy.ops.render.render(write_still=True); print('done',k,flush=True)
