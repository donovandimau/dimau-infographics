# Writes the sample data and the three pictures for Pullapart. python pullapart-data.py RENDERS   (RENDERS holds top-land.png, top-sea.png and top.npz from: levuka.py RENDERS top)
import sys, json, math, os
import numpy as np
from PIL import Image
SRC=sys.argv[1]; D='/tmp/lev/'; HERE=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../public/templates/pullapart/'); os.makedirs(HERE,exist_ok=True)
W0,E0,S0,N0=-1250,750,-900,800; W,H=E0-W0,N0-S0; LON,LAT=178.8335,-17.6812; KX=111320*math.cos(math.radians(LAT)); KY=110574
xy=lambda c:((c[0]-LON)*KX-W0,N0-(c[1]-LAT)*KY)
t=np.load(SRC+'/top.npz'); z,land=t['z'],t['land']; h,w=z.shape
def grid(a,cols,rows): return np.asarray(Image.fromarray(a.astype('float32')).resize((cols,rows),Image.BICUBIC))
Z=np.where(land>.5,np.maximum(z,1),0); COLS,ROWS=81,69; G=np.round(np.clip(grid(Z,COLS,ROWS),0,None)).astype(int)
img=lambda k:Image.open(f'{SRC}/top-{k}.png').convert('RGB')
L=img('land'); size=(1536,round(1536*H/W)); L=L.resize(size,Image.LANCZOS)
m=np.asarray(Image.fromarray(np.clip(land*255,0,255).astype('uint8')).resize(size,Image.BICUBIC)).astype(float)/255; alpha=np.clip((m-.42)/.10,0,1)
L.putalpha(Image.fromarray((alpha*255).astype('uint8'))); L.save(HERE+'levuka-land.webp',quality=76,method=6)
img('sea').resize((512,round(512*H/W)),Image.LANCZOS).save(HERE+'levuka-sea.webp',quality=80,method=6)
# slope from the heights, on a 25 metre grid
g25=grid(Z,W//25+1,H//25+1); gy,gx=np.gradient(g25,25); deg=np.degrees(np.arctan(np.hypot(gx,gy))); lg=grid(land,W//25+1,H//25+1)>.55
big=lambda a:np.asarray(Image.fromarray(a.astype('float32')).resize((768,round(768*H/W)),Image.BICUBIC)); s=big(deg); on=np.clip((big(lg*1.)-.5)*8,0,1)
c=np.zeros(s.shape+(4,)); soft=lambda v,a:np.clip((v-a)/1.2+.5,0,1)[...,None]
col=np.array([255,178,62.])*(1-soft(s,30))+np.array([226,62,44.])*soft(s,30); c[...,:3]=col; c[...,3]=soft(s,15)[...,0]*on*225; Image.fromarray(c.astype('uint8')).save(HERE+'levuka-steep.webp',quality=80,method=6)
share=[float((deg[lg]>v).mean()) for v in (15,30)]; print('steep share',share)
# roads cut at the edge, buildings whose middle is inside
def cut(p):
    out=[];run=[]
    for a,b in zip(p,p[1:]):
        t0,t1=0,1;dx,dy=b[0]-a[0],b[1]-a[1];ok=True
        for q,r in ((-dx,a[0]),(dx,W-a[0]),(-dy,a[1]),(dy,H-a[1])):
            if q==0:
                if r<0: ok=False
            elif q<0: t0=max(t0,r/q)
            else: t1=min(t1,r/q)
        if not ok or t0>=t1:
            if run: out.append(run)
            run=[];continue
        s,e=(a[0]+dx*t0,a[1]+dy*t0),(a[0]+dx*t1,a[1]+dy*t1)
        run=run+[e] if run and t0==0 else (out.append(run) if run else None) or [s,e]
        if t1<1: out.append(run);run=[]
    if run: out.append(run)
    return [r for r in out if len(r)>1]
flat=lambda p:[round(v) for q in p for v in q]
lines=[dict(w={1:12,2:12,3:8,4:5}[r['t']],p=flat(c)) for r in json.load(open(D+'roads.json')) for c in cut([xy(q) for q in r['c']])]
blocks=[]
for b in json.load(open(D+'b.json')):
    p=[xy(q) for q in b['c'][:-1]]; x=sum(q[0] for q in p)/len(p); y=sum(q[1] for q in p)/len(p)
    if 0<x<W and 0<y<H and all(0<=q[0]<=W and 0<=q[1]<=H for q in p): blocks.append(dict(h=round(b['h'] or 4,1),p=[round(v,1) for q in p for v in q]))
names={b['n']:b['c'] for b in json.load(open(D+'b.json')) if b['n']}; pl={p['name']:(p['lon'],p['lat']) for p in json.load(open(D+'places.json'))}
def at(n):
    c=[pl[n]] if n in pl else names[n][:-1]; q=[xy(v) for v in c]; return round(sum(v[0] for v in q)/len(q)),round(sum(v[1] for v in q)/len(q))
places=[dict(x=at(n)[0],y=at(n)[1],text=n) for n in ('Levuka Public School','Levuka Hospital','PAFCO','Sacred Heart','Post Office')]
high=int(G.max()); pc=lambda v:round(v*100)
data=dict(title='Levuka taken to pieces',size=[W,H],credit='Land heights: Copernicus. Roads, buildings and names © OpenStreetMap contributors. The shore is approximate and building heights are estimates.',layers=[
 dict(id='sea',label='Sea',color='#2f8fc4',src='/templates/pullapart/levuka-sea.webp',flat=True,text='Pale water by the shore, deep blue further out. The colours show distance from the shore, not measured depth.'),
 dict(id='land',label='Land',color='#6fae5a',src='/templates/pullapart/levuka-land.webp',text=f'A narrow strip by the sea, then hills that climb to about {round(high,-1)} metres in this piece of Ovalau.',soil=dict(depth=60,color='#7a5638'),heights=dict(cols=COLS,rows=ROWS,values=G.ravel().tolist())),
 dict(id='steep',label='Steep land',color='#ffb23e',sheet=True,aside=True,src='/templates/pullapart/levuka-steep.webp',text=f'Orange is steeper than 15 degrees, red steeper than 30. That is {pc(share[0])}% and {pc(share[1])}% of the land here. The flatter ground is by the shore and up the valley.'),
 dict(id='roads',label='Roads',color='#ffe08a',lines=lines,text='One road follows the shore. Short streets climb from it into the valley.'),
 dict(id='buildings',label='Buildings',color='#ff8b6b',blocks=blocks,text=f'{len(blocks)} buildings, close together by the shore and up the valley.',places=places)])
js=json.dumps(data,ensure_ascii=False,separators=(',',':')).replace(',"layers":',',\n"layers":').replace('{"id"','\n{"id"')
open(HERE+'sample-data.js','w').write('/* Real data: Levuka on Ovalau, 2 km by 1.7 km. Heights from Copernicus GLO-30; roads, buildings and names from OpenStreetMap (17 December 2026), ODbL.\n   Written by tools/levuka/pullapart-data.py. The slope is worked out on a 25 metre grid. The shore is approximate, building heights are estimates, trees are only for looks. */\nwindow.PULLAPART_DATA = '+js+';\n')
print(len(lines),'roads',len(blocks),'buildings','highest',high,places); [print(f,os.path.getsize(HERE+f)//1024,'KB') for f in sorted(os.listdir(HERE))]
