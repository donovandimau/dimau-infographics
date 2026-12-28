# One hillside from one camera: bare soil, then the same hill with grass strips and crops along the slope. python slope.py OUT [draft]
import sys
OUT=sys.argv[1]; D='draft' in sys.argv; sys.argv=['x',OUT,'none']+(['draft'] if D else [])
import scenes as S, plants as P, bpy
R=S.R; G=1.7
def base(kind):
    R.seed(11); S.start((-1.6,-10.5,6.6),(.8,7,4.3),23); s=bpy.context.scene; s.render.resolution_x,s.render.resolution_y=(600,400) if D else (1440,960); s.cycles.samples=20 if D else 56; S.far_hills(90,24); S.land(S.hill,S.ground_mat('soil'),-40,46,-9,42,.14,.03)
def bare():
    base('soil'); t=S.crop('t',P.rice); S.grass(t,S.hill,2600,-22,26,-8,34,(.10,.30))
def planted():
    base('soil'); v=S.crop('v',P.rice); d=S.crop('g',P.ginger)
    for i in range(-3,11):
        for k in range(2): S.along(S.hill,i*G+k*.10,-22-i*.6,27+i*.7,.34,lambda x,y,z: S.put(v,x,y,z-.02,R.uniform(1.05,1.45)) if y>-8.5 else None)
        for q in (.34,.52,.70,.86): S.along(S.hill,(i+q)*G,-21-i*.6,26+i*.7,.50,lambda x,y,z: S.put(d,x,y,z,R.uniform(.42,.58)) if y>-8.5 else None)
for k,f in dict(bare=bare,planted=planted).items(): f(); bpy.context.scene.render.filepath=f'{OUT}/slope-{k}.png'; bpy.ops.render.render(write_still=True); print('done',k,flush=True)
