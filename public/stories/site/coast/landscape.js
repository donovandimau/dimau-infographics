/* Coordinates are metres east, up and south. This module renders the editor's
   current state directly. No remote renderer or customer data transfer. */
import * as T from './three.module.min.js';

const pi=Math.PI,rad=pi/180,cos=Math.cos,sin=Math.sin;
const v=(x,y,z)=>new T.Vector3(x,y,z);
const add=(p,x,y,z)=>v(p.x+x,p.y+y,p.z+z);
const mul=(p,k)=>p.clone().multiplyScalar(k);
const mix=(a,b,t)=>a.clone().lerp(b,t);
const tint=(c,n=1)=>new T.Color(c).multiplyScalar(n);
const white=0xffffff;
const asset=name=>new URL(name+'.webp',import.meta.url).href;
function random(seed){
 return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296};
}
function surface(key,options={}){
 const mat=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.8,...options});
 mat.name=key;
 return mat;
}
async function materials(maxAnisotropy){
 const loader=new T.TextureLoader(),bank={},textures=[];
 const init=async name=>{
  const tex=await loader.loadAsync(asset(name));
  tex.colorSpace=name.endsWith('-n')?T.NoColorSpace:T.SRGBColorSpace;
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.anisotropy=Math.min(maxAnisotropy,6);textures.push(tex);return tex;
 };
 const names=['sky','lawn','edge','bark','earth','clad','deck','pavers','stone','shingle','thatch','tree','reed','canopy'];
 const normal=new Set(['lawn','clad','deck','pavers','stone','thatch']);
 await Promise.all(names.map(async key=>{
  const [map,normalMap]=await Promise.all([init(key),normal.has(key)?init(key+'-n'):null]);
  if(key==='sky'){map.mapping=T.EquirectangularReflectionMapping;bank.sky=map;return}
  const cutout=['tree','reed','canopy'].includes(key);
  if(cutout){map.wrapS=map.wrapT=T.ClampToEdgeWrapping}
  bank[key]=surface(key,{map,normalMap,normalScale:new T.Vector2(.64,.64),
    alphaTest:cutout?.35:0,shadowSide:T.DoubleSide,roughness:key==='deck'?.57:.94});
 }));
 bank.wayfinding=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,toneMapped:false});
 for(const label of ['A','B']){
  const c=document.createElement('canvas');c.width=c.height=128;
  const ctx=c.getContext('2d');
  ctx.fillStyle='#113930';ctx.fillRect(0,0,128,128);
  ctx.fillStyle='#f7ecd3';ctx.fillRect(0,118,128,10);
  ctx.fillStyle='white';ctx.font='600 84px Arial,sans-serif';ctx.textAlign='center';ctx.fillText(label,64,88);
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;textures.push(tex);
  bank[label]=new T.SpriteMaterial({map:tex,toneMapped:false,depthWrite:false});
 }
 bank.solid=surface('timber');
 bank.metal=surface('standing-seam',{roughness:.49,metalness:.29});
 bank.glass=surface('glazing',{roughness:.12,metalness:.71,envMapIntensity:1.42});
 bank.leaf=surface('foliage',{roughness:.83,emissive:0x0b1204});
 bank.pool=surface('water',{roughness:.15,metalness:.36,envMapIntensity:1.16});
 // Contact under eaves, trees, plants and garden edging.
 const pixels=new Uint8Array(64*64*4);
 for(let i=0;i<4096;i++){
  const r=Math.hypot((i%64-31.5)/32,((i>>6)-31.5)/32);
  pixels.set([255,255,255,Math.round(Math.max(0,1-r*r)**3*149)],i*4);
 }
 for(const key of ['tree','reed','leaf','bark']){
  bank[key].onBeforeCompile=shader=>{
   shader.fragmentShader=shader.fragmentShader.replace('#include <alphatest_fragment>',
    '#include <alphatest_fragment>\n if(length(vViewPosition)<2.65)discard;');
  };
 }
 const map=new T.DataTexture(pixels,64,64);map.needsUpdate=true;map.magFilter=T.LinearFilter;textures.push(map);
 bank.shade=new T.MeshBasicMaterial({map,color:0x101811,vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide});
 return {bank,dispose(){textures.forEach(t=>t.dispose());Object.values(bank).forEach(m=>m.dispose())}};
}

// A single vertex/color batch for each surface keeps draw calls independent of plot size.
function siteMesh(s,bank){
 const batches=new Map(),rng=random(12053),root=new T.Group();
 const choose=list=>list[Math.floor(rng()*list.length)];
 const geo=!!s.map, extent=geo?Math.max(s.radius,...s.map.out.filter(f=>f.distance<=s.radius).flatMap(f=>f.points.map(p=>Math.hypot(...p)))):26;
 const far=geo?Math.max(360,extent*9):340;
 const palette=window.DimauSite.colours;
 function dye(i,c){return s.palette[i]===palette[i]?c:s.palette[i]}
 function tri(key,a,b,c,col,uv0=[0,0],uv1=[1,0],uv2=[1,1]){
  let buf=batches.get(key);
  if(!buf){buf={p:[],uv:[],c:[]};batches.set(key,buf)}
  buf.p.push(a.x,a.y,a.z,b.x,b.y,b.z,c.x,c.y,c.z);
  buf.uv.push(...uv0,...uv1,...uv2);
  const color=col?.isColor?col:new T.Color(col);
  for(let j=0;j<3;j++)buf.c.push(color.r,color.g,color.b);
 }
 function face(key,a,b,c,d,col,u=1,w=1,du=0,dv=0){
  const p=[du,dv],q=[du+u,dv],r=[du+u,dv+w],t=[du,dv+w];
  tri(key,a,b,c,col,p,q,r);tri(key,a,c,d,col,p,r,t);
 }
 function plane(key,x,y,z,w,d,col,scale){
  face(key,v(x-w/2,y,z+d/2),v(x+w/2,y,z+d/2),v(x+w/2,y,z-d/2),v(x-w/2,y,z-d/2),
    col,scale?w/scale:1,scale?d/scale:1,scale?(x-w/2)/scale:0,scale?-(z+d/2)/scale:0);
 }
 function shadow(x,z,w,d,y=.013){plane('shade',x,y,z,w,d,white)}
 function block(key,mid,X,Y,Z,col,unit=3){
  const p=(i,j,k)=>mid.clone().addScaledVector(X,i*.5).addScaledVector(Y,j*.5).addScaledVector(Z,k*.5);
  const a=p(-1,-1,1),b=p(1,-1,1),c=p(1,1,1),d=p(-1,1,1),
        e=p(-1,-1,-1),f=p(1,-1,-1),g=p(1,1,-1),h=p(-1,1,-1);
  const w=X.length()/unit,y=Y.length()/unit,z=Z.length()/unit;
  face(key,a,b,c,d,col,w,y);face(key,f,e,h,g,col,w,y);
  face(key,b,f,g,c,col,z,y);face(key,e,a,d,h,col,z,y);
  face(key,d,c,g,h,col,w,z);face(key,a,e,f,b,col,w,z);
 }
 function box(key,x,y,z,w,h,d,c,scale){block(key,v(x,y,z),v(w,0,0),v(0,h,0),v(0,0,d),c,scale)}
 function beam(p,q,diam,c,key='solid',depth=diam){
  const Y=q.clone().sub(p),X=Y.clone().cross(Math.abs(Y.y)>.98*Y.length()?v(0,0,1):v(0,1,0)).normalize();
  const Z=X.clone().cross(Y).normalize();
  block(key,mix(p,q,.5),mul(X,diam),Y,mul(Z,depth),c);
 }
 function card(key,origin,angle,w,h,c,lean=0){
  const dx=cos(angle)*w/2,dz=sin(angle)*w/2;
  face(key,add(origin,-dx,0,-dz),add(origin,dx,0,dz),add(origin,dx-sin(angle)*lean,h,dz+cos(angle)*lean),add(origin,-dx-sin(angle)*lean,h,-dz+cos(angle)*lean),c);
 }
 function grove(x,z,h,tall=false){
  const w=h*(tall?.64:1.24),y=-h*.115;
  const col=tint(dye(6,0xbbda91),.67+rng()*.44);
  for(let n=0;n<3;n++)card('tree',v(x,y,z),n*pi/3,w,h*1.18,col);
  plane('canopy',x,h*.71,z,w*.76,w*.83,col);
  shadow(x,z,w*1.35,w*1.27);
 }
 function palm(x,z,height,detail=true){
  const h=height*.81,turn=rng()*pi*2,lean=(rng()-.45)*.26;
  const trunk=f=>v(x+lean*h*f*f,h*f,z+lean*h*f*.41);
  const sides=detail?8:5,segments=detail?9:4,r=h*.017;
  const side=(j,t)=>add(trunk(t),cos(j*2*pi/sides)*r*(1.5-.65*t),0,sin(j*2*pi/sides)*r*(1.5-.65*t));
  for(let i=0;i<segments;i++)for(let j=0;j<sides;j++){
   const a=i/segments,b=(i+1)/segments;
   face('bark',side(j,a),side(j+1,a),side(j+1,b),side(j,b),tint(0xffe8c9,1.1+rng()*.74),1/sides,1.35,j/sides,a);
  }
  const top=trunk(1);
  for(let i=0;i<(detail?15:11);i++){
   const l=h*(.52+rng()*.21),a=turn+i*2.4,ca=cos(a),sa=sin(a),arc=.28+i*.061;
   const shade=tint(dye(6,choose([0x3f632a,0x798537,0x445f2b,0x274b28,0x557233])),.8+i*.05);
   function at(t,dist=0){
    const sag=t*t*(.85+arc*.18);
    return add(top,l*ca*t*(1.15-.47*arc)-sa*dist,l*(arc*t-sag)-Math.abs(dist)*.78,l*sa*t*(1.15-.47*arc)+ca*dist);
   }
   const parts=detail?28:9;
   for(let k=0;k<parts;k++){
    const t=k/parts,u=(k+1)/parts;
    const width=l*(.024+.128*sin(pi*t)**.75);
    for(const sign of [-1,1]){
     const tw=sign*width*(.83+rng()*.31);
     const start=at(t),end=at(u),tip=at(t+.07,tw),tip2=at(t+.07+(u-t)*(.4+rng()*.32),tw*.95);
     tip.y-=l*.043;tip2.y-=l*.05;
     const mid=at(t+.033,tw*.49),mid2=at(u+.026,tw*.48);
     if(!detail){face('leaf',start,end,tip2,tip,tint(shade,.83+.2*rng()));continue}
     face('leaf',start,end,mid2,mid,tint(shade,.7+.35*rng()));
     face('leaf',mid,mid2,tip2,tip,tint(shade,.66+.34*rng()));
    }
   }
  }
  shadow(x,z,height*.91,height*.92);
 }
 function plant(x,z,h,kind=0,small=false){
  const a=rng()*pi*2,leafCount=small?8:16;
  const color=dye(3,choose(kind===1?[0x38682f,0x6a8722,0x3b7124,0x507c37]:[0x2d5727,0x427639,0x768d30,0x719939,0x224f2b]));
  for(let j=0;j<leafCount;j++){
   const b=a+j*2.4,dx=cos(b),dz=sin(b),l=h*(.39+rng()*.49);
   const rise=h*(.35+j/leafCount*.72),w=h*(kind===1?.065:.111);
   const p=v(x,.032,z),q=v(x+dx*l*.49,rise*.89,z+dz*l*.49),tip=v(x+dx*l,rise*(.75+rng()*.29),z+dz*l);
   const end=mix(q,tip,.6);end.y+=h*.037;
   const base=mix(p,q,.54);base.y+=h*.034;
   for(let k of [-1,1]){
    const edge=add(q,k*w*dz,-.07*h,-k*w*dx);
    if(small){tri('leaf',p,q,edge,tint(color,.59+.24*rng()));tri('leaf',q,tip,edge,tint(color,.8+.44*rng()));continue}
    const inner=add(base,k*w*dz*.54,-.03*h,-k*w*dx*.54),outer=add(end,k*w*dz*.65,-.05*h,-k*w*dx*.65);
    tri('leaf',p,base,inner,tint(color,.4));face('leaf',base,q,edge,inner,tint(color,.67));
    face('leaf',q,end,outer,edge,tint(color,.86+.17*rng()));tri('leaf',end,tip,outer,tint(color,.96+.28*rng()));
   }
  }
  if(!small)shadow(x,z,h*1.65,h*1.5,.068);
 }

 // Four sloping roof planes, hip cappings, standing seams, fascia and ridge.
 function hipRoof(x,z,w,d,h,rise,tone,straw=false){
  const axis=w>=d,half=Math.max(w,d)/2,span=Math.min(w,d)/2,ridge=Math.max(0,half-span);
  const p=(i,j,y=0)=>axis?v(x+i,h+y,z+j):v(x-j,h+y,z+i);
  const a=p(-half,span),b=p(half,span),c=p(half,-span),e=p(-half,-span),l=p(-ridge,0,rise),r=p(ridge,0,rise);
  const mat=straw?'thatch':'metal',color=straw?0xdfc08c:tone;
  function slope(left,right,lt,rt){
   const u=left.distanceTo(right)/2,n=Math.ceil(u*5);
   const offset=left.distanceTo(lt)/2;
   const top=(u-lt.distanceTo(rt)/2)/2;
   tri(mat,left,right,rt,color,[0,0],[u,0],[u-top,offset]);
   if(lt.distanceTo(rt)>.001)tri(mat,left,rt,lt,color,[0,0],[u-top,offset],[top,offset]);
   beam(left,right,.14,straw?0x7b5836:0xded6bd);
   beam(left,lt,.092,straw?0x97754e:tint(color,1.25),mat);
   if(!straw)for(let j=1;j<n;j++){
    const t=j/n,point=mix(left,right,t),ratio=Math.min(t,1-t),f=top/u;
    let end;
    if(ratio<f)end=mix(t<.5?left:right,t<.5?lt:rt,ratio/f);
    else end=mix(lt,rt,(t-f)/Math.max(.0001,1-2*f));
    beam(point,end,.032,tint(color,1.12),'metal',.048);
   }
  }
  slope(a,b,l,r);slope(c,e,r,l);slope(b,c,r,r);slope(e,a,l,l);
  if(ridge>.01)beam(l,r,.155,straw?0x97754e:tint(color,1.12),mat);
  plane('deck',x,h-.02,z,w,d,0x706355,3);
 }
 function house(x,z,w,d,fullDetail=true){
  const h=s.roof,big=w>=5.5&&d>=5.5,porch=big?Math.min(2,d*.24):.26,base=Math.min(.55,h*.128);
  const front=z+d/2,wallZ=front-porch,back=z-d/2;
  const timber=0xf4d39b,trim=0xfbf2de,post=0x563b28;
  const straw=s.layout==='village'&&w>=9;
  const wall=dye(1,big?0xf7efda:0xe4ddca);
  const tone=choose([0x647175,0x444c50,0x565655]);
  shadow(x,z,w*1.69,d*1.82,.027);
  box('solid',x,base*.4,z,w-.18,base*.82,d-.18,0x575647);
  box('deck',x,base-.08,z,w,.17,d,timber,2.3);
  box('clad',x,(h+base)/2,z-porch/2,w-.08,h-base,d-porch,wall,3.15);
  for(const i of [-1,1])for(const j of [back,wallZ])box('solid',x+i*(w/2-.04),h/2,j,.17,h,.14,trim);
  const steps=Math.max(2,Math.ceil(base/.17));
  const bay=Math.max(1,Math.floor(w/2.7)),span=w/bay;
  const entry=Math.floor((bay-1)*.5),doorX=x-w/2+span*(entry+.5);
  for(let j=0;j<steps;j++)box('deck',doorX,base*(j+1)/steps-.075,front+.34*(steps-j)-.16,Math.min(span,2),.14,.37,timber);
  function windowAt(cx,cz,across,faceDir,breadth,isDoor){
   const wy=base+(h-base)*(isDoor?.015:.22),top=base+(h-base)*.83,ww=breadth*(isDoor?.83:.695);
   function frame(dx,y,depth,width,height,thick,col,mat='solid'){
    if(across)box(mat,cx+dx,y,cz+depth*faceDir,width,height,thick,col);
    else box(mat,cx+depth*faceDir,y,cz+dx,thick,height,width,col)
   }
   const mid=(wy+top)/2;
   frame(0,mid,.045,ww+.17,top-wy+.17,.08,0x372d22);
   frame(0,mid,.093,ww,top-wy,.035,isDoor?0x658487:0x738580,'glass');
   frame(0,top+.082,.12,ww+.36,.072,.31,0xe8deca);
   if(isDoor)for(let k=0;k<2;k++){
    const dx=ww*(k?.25:-.25);
    frame(dx,mid,.12,.028,top-wy,.055,0x866244);
    frame(dx,wy+.19,.134,ww*.47,.36,.06,0xb18b63,'deck');
   }
   for(const a of [-.5,0,.5])frame(ww*a,mid,.119,.066,top-wy+.065,.06,post);
   frame(0,top,.125,ww+.15,.095,.07,post);
   frame(0,wy,.113,ww+.24,.08,.19,trim);
   frame(0,top-(top-wy)*.22,.123,ww,.044,.06,post);
   if(isDoor){
    frame(ww*.057,mid-.26,.158,.032,.4,.03,0xc89746,'metal');
   }else if(fullDetail){
    for(let j=1;j<9;j++)frame(0,wy+(top-wy)*j/12,.128,ww,.022,.048,0x87938e);
    for(const side of [-1,1]){
     const dx=side*(ww*.5+breadth*.079);
     frame(dx,mid,.09,breadth*.121,top-wy+.15,.11,0x664931,'deck');
     for(let n=1;n<15;n++)frame(dx,wy+(top-wy)*n/15,.157,breadth*.11,.034,.035,0x382f26);
    }
   }
  }
  for(let i=0;i<bay;i++){
   const xx=x-w/2+span*(i+.5);
   windowAt(xx,wallZ,true,1,span,i===entry);
   windowAt(xx,back,true,-1,span,false);
  }
  const count=Math.max(1,Math.floor((d-porch)/2.85));
  for(const t of [-1,1])for(let i=0;i<count;i++)windowAt(x+t*(w/2-.04),back+(i+.5)*(d-porch)/count,false,t,(d-porch)/count,false);
  if(big){
   for(let i=0;i<=bay;i++){
    const xx=x-w/2+i*span,zz=front-.13;
    box('deck',xx,(base+h)/2,zz,.17,h-base,.17,timber);
    box('solid',xx,base+.12,zz,.22,.26,.22,post);
    if(i<bay){
     beam(v(xx,h-.72,zz),v(xx+.6,h-.1,zz),.09,post);
     beam(v(xx+span,h-.72,zz),v(xx+span-.6,h-.1,zz),.09,post);
     if(i!==entry){
      box('deck',xx+span*.5,base+.83,zz,span,.088,.14,timber);
      for(let n=1;n<11;n++)box('solid',xx+n*span/11,base+.42,zz,.045,.82,.045,trim);
     }
    }
   }
   for(let k=0;k<2;k++){
    const xx=x+(k?1:-1)*(w/2-.68),zz=front-.66;
    box('solid',xx,base+.245,zz,.55,.49,.55,0x9c6341);
    plant(xx,zz,1.6);
   }
   for(let j=0;j<=Math.ceil(w/.55);j++)box('deck',x-w/2+j*w/Math.ceil(w/.55),h-.085,front-porch*.5,.06,.13,porch+1,timber);
   for(let i=0;i<Math.ceil(w/.145);i++)box('solid',x-w/2+i*.145,base+.009,front-porch/2,.006,.005,porch,0x584131);
  }
  const extra=w>=4?.73:.19;
  hipRoof(x,z,w+extra*2,d+extra*2,h,Math.min(w,d)*(straw?.49:.26),tone,straw);
  if(big&&fullDetail){
   const end=x+w/2-1.42;
   for(let n=0;n<2;n++){
    const cx=end-1.22*n,cz=front-.9;
    box('deck',cx,base+.39,cz,.85,.12,.75,timber);
    box('solid',cx,base+.48,cz,.81,.12,.7,0xe5dbc1);
    box('solid',cx,base+.765,cz-.32,.82,.54,.13,0xc6bda8);
    for(const j of [-1,1])for(const k of [-1,1])box('deck',cx+j*.36,base+.22,cz+k*.29,.066,.43,.066,timber);
   }
  }
  if(big&&s.show[3]){
   for(let j=0;j<33;j++){
    const xx=x+(rng()-.5)*(w+.5);
    if(Math.abs(xx-doorX)>1.48)plant(xx,front+.27+rng()*.42,.49+rng()*.69);
   }
  }
 }
 function mapObjects(){
  const roofs=[0x859193,0x75898c,0x646c70,0x964e3e,0xc0b6a8,0x687e82,0x866762];
  const occupied=[];
  for(const shape of s.map.out){
   if(shape.distance>s.radius||!s.show[shape.t])continue;
   const pts=shape.points,t=shape.t;
   if(shape.kind==='Point'){
    const [x,z]=pts[0];
    if(t===6)grove(x,z,s.tree);else box('solid',x,.45,z,.44,.9,.44,dye(t,0x9c703e));
    continue;
   }
   if(shape.kind==='LineString'){
    for(let j=1;j<pts.length;j++){
     const a=pts[j-1],b=pts[j];
     beam(v(a[0],.08,a[1]),v(b[0],.08,b[1]),t===2?2:.7,dye(t,0xae9e80),'solid',.09)
    }
    continue;
   }
   const h=t===1?shape.levels*s.roof:.08, poly=pts.map(([x,z])=>new T.Vector2(x,z));
   const top=pts.map(([x,z])=>v(x,h,z)),mat=t===1?'metal':t===7?'pool':'lawn';
   const c=dye(t,t===1?choose(roofs):t===7?0x317b88:0x869e50);
   const faces=T.ShapeUtils.triangulateShape(poly,[]);
   const xs=pts.map(p=>p[0]),zs=pts.map(p=>p[1]);
   const x=(Math.min(...xs)+Math.max(...xs))/2,z=(Math.min(...zs)+Math.max(...zs))/2;
   const w=Math.max(...xs)-Math.min(...xs),d=Math.max(...zs)-Math.min(...zs);
   if(t===1){
    occupied.push([x,z,w/2,d/2]);
    shadow(x,z,w*1.8,d*1.8,.045);
   }
   const gable=t===1&&pts.length===4&&faces.length===2;
   if(gable){
    const first=top[0].distanceTo(top[1])<top[1].distanceTo(top[2])?0:1;
    const [a,b,c1,d1]=[0,1,2,3].map(i=>top[(i+first)%4]);
    const l=mix(a,b,.5),r=mix(c1,d1,.5),rise=Math.min(3,l.distanceTo(a)*.43);
    l.y+=rise;r.y+=rise;
    const L=mix(l,r,.19),R=mix(l,r,.81);
    tri(mat,a,b,L,c);tri(mat,c1,d1,R,c);face(mat,b,c1,R,L,c);face(mat,d1,a,L,R,c);
   }else for(const [a,b,c1] of faces)tri(mat,top[a],top[b],top[c1],c,...[a,b,c1].map(i=>pts[i].map(n=>n/5)));
   if(t!==1)continue;
   for(let j=0;j<pts.length;j++){
    const a=top[j],b=top[(j+1)%pts.length],len=a.distanceTo(b);
    face('clad',v(a.x,0,a.z),v(b.x,0,b.z),b,a,0xe8e2d1,len*.3,h*.3);
    if(len>3&&s.map.out.length<160){
     const n=Math.min(12,Math.floor(len/3.5));
     for(let k=0;k<n;k++){
      const va=mix(a,b,(k+.2)/n),vb=mix(a,b,(k+.72)/n);
      va.y=vb.y=h*.58;
      beam(va,vb,.092,0x38494a,'glass',Math.min(1.64,h*.4));
     }
    }
   }
  }
  // The bundled map has building footprints only. Context planting is illustrative.
  if(!s.local&&s.show[6])for(let j=0;j<1100;j++){
   const x=(rng()-.5)*480,z=(rng()-.5)*480;
   if(!occupied.some(([a,b,w,d])=>Math.abs(x-a)<w+2&&Math.abs(z-b)<d+2))grove(x,z,(.8+rng())*s.tree);
  }
 }

 function garden(){
  // Exact two-metre cell spans. A rectangular building gets one continuous roof.
  const covered=new Set(),objects=[];
  const isBuilding=(i,j)=>i<21&&j<15&&s.cells[j*21+i]===1&&!covered.has(j*21+i);
  for(let j=0;j<15;j++)for(let i=0;i<21;i++){
   if(!isBuilding(i,j))continue;
   let w=1,d=1;
   while(isBuilding(i+w,j))w++;
   nextRow:while(j+d<15){for(let p=0;p<w;p++)if(!isBuilding(i+p,j+d))break nextRow;d++}
   for(let p=0;p<w;p++)for(let q=0;q<d;q++)covered.add((j+q)*21+i+p);
   objects.push([2*i-21+w,2*j-15+d,w*2,d*2]);
  }
  const scale=objects.length>18;
  for(const [k,t] of s.cells.entries()){
   const x=(k%21)*2-20,z=Math.floor(k/21)*2-14;
   if(!s.show[t]||t===1||!t)continue;
   if(t===2){
    const [tex,tone]=({Stone:['stone',0xe9e7da],Stripe:['deck',0xdcb996],Check:['pavers',k%2?0xa99580:0xf6efdf],Brick:['pavers',0xf7e9d1]})[s.pattern];
    plane(tex,x,.052,z,2,2,dye(t,tone),3.4);
   }
   if(t===3){
    const farm=s.layout==='farm';
    plane('earth',x,.046,z,2,2,dye(3,0x896644),4);
    if(farm){
     for(let i=0;i<3;i++){
      const xx=x+(i-1)*.62;
      box('earth',xx,.14,z,.48,.21,2,0xa88367);
      for(let n=0;n<4;n++)plant(xx,z-.74+n*.5,.62+rng()*.32,0,true);
     }
    }else{
     for(let i=0;i<5;i++)plant(x+rng()*1.8-.9,z+rng()*1.8-.9,.56+rng()*1.08,0,i%2===0);
     for(let i=0;i<4;i++)card('reed',v(x+rng()*2-1,.04,z+rng()*2-1),rng()*pi,1.6,1+rng()*.84,0xa2c06e);
    }
   }
   if(t===6){
    const h=s.tree*(.8+(k*47%13)*.026);
    if(s.crown==='Palm')palm(x,z,h,k%3!==1&&!scale&&s.cells.filter(v=>v===6).length<40);
    else grove(x,z,h,s.crown==='Narrow');
    for(let n=0;n<5;n++)plant(x+rng()*1.8-.9,z+rng()*1.8-.9,rng()*.65+.27,0,true);
   }
   if([4,5,7].includes(t)){
    plane('shingle',x,.021,z,2,2,0xa39980,3);
    const water=t===7||s.mm>0;
    if(water){
     const level=t===7?.08:.029+.025*Math.min(1,s.mm/75);
     const n=16;
     const rip=(i,j)=>v(x-1+i*2/n,level+(i*j&&i<n&&j<n?(rng()-.5)*.015:0),z-1+j*2/n);
     const vertices=Array.from({length:n+1},(_,i)=>Array.from({length:n+1},(_,j)=>rip(i,j)));
     for(let i=0;i<n;i++)for(let j=0;j<n;j++)face('pool',vertices[i][j],vertices[i+1][j],vertices[i+1][j+1],vertices[i][j+1],dye(t,t===5?0x405d4e:0x355648));
    }
    if(t!==7)for(let j=0;j<14;j++){
     const xx=x+(j%2===1?-1:1)*(.66+rng()*.38),zz=z+rng()*2-1;
     plant(xx,zz,.28+rng()*.62,1,true);
     card('reed',v(xx,.04,zz),rng()*pi,.77,.9+rng()*.23,0x77984f);
    }
   }
  }
  if(s.show[1])for(const obj of objects)house(...obj,!scale);
  // Route overlays follow the exact cell centres used by the distance readout.
  if(s.route&&s.show[2]){
   const route=window.DimauSite.path(s.cells);
   const centre=k=>[(k%21)*2-20,Math.floor(k/21)*2-14];
   for(let i=1;i<route.length;i++){
    const [a,b]=centre(route[i-1]),[x,z]=centre(route[i]);
    for(const [w,y,c] of [[.52,.084,0x163932],[.29,.098,0xffe499]]){
     plane('wayfinding',(a+x)*.5,y,(b+z)*.5,Math.abs(x-a)+w,Math.abs(z-b)+w,c);
    }
   }
   for(const [label,x] of [['A',-20],['B',20]]){
    const sign=new T.Sprite(bank[label]);
    sign.position.set(x,.3,0);sign.center.set(.5,0);sign.renderOrder=3;root.add(sign);
   }
  }
  // The practice setting continues beyond the plot edge. These trees are scenery only.
  for(let n=0;n<154;n++){
   const a=n*2.4,dist=40+rng()*46;
   const x=cos(a)*dist,z=sin(a)*dist;
   grove(x,z,6+rng()*12);
   if(n%5===0)palm(x,z,10+rng()*6,false);
  }
  for(let i=0;i<135;i++){
   const edge=i%2===0,sign=rng()<.5?-1:1;
   const x=edge?sign*(22+rng()*5):(rng()-.5)*50,z=edge?(rng()-.5)*38:sign*(16+rng()*6);
   if(Math.abs(z)>2 && !(z>14||x>19&&z>0))grove(x,z,1.8+rng()*4.2);
  }
  if(s.show[0]){
   // Irregular grass tufts and contact mottling at the edges of the laid surfaces.
   for(let n=0;n<5000;n++){
    const x=rng()*52-26,z=rng()*40-20;
    const i=Math.floor((x+21)/2),j=Math.floor((z+15)/2);
    if(i>=0&&i<21&&j>=0&&j<15&&s.cells[j*21+i]!==0)continue;
    for(let q=0;q<3;q++){
     const dx=(rng()-.5)*.17,dz=(rng()-.5)*.17,r=.025+rng()*.058;
     tri('leaf',v(x+dx,.001,z+dz),v(x+dx+.016,.001,z+dz+.009),v(x+dx*.72,r,z+dz*.73),choose([0x8f9e3f,0x587235,0x7b8c46]));
    }
   }
  }
 }
 if(s.show[0]){
  plane('lawn',0,-.06,0,2*far,far*2,0x92ac6a,geo?Math.max(8,extent/9):8);
  if(!geo)plane('edge',0,0,0,42,30,dye(0,0x92aa66),5.8);
 }else plane('solid',0,-.08,0,2*far,2*far,0xaca491);
 if(geo)mapObjects();else garden();
 for(const [key,{p,uv,c}] of batches){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setAttribute('color',new T.Float32BufferAttribute(c,3));
  g.computeVertexNormals();g.computeBoundingSphere();
  const mesh=new T.Mesh(g,bank[key]);
  mesh.castShadow=!['wayfinding','lawn','edge','earth','shade','pool','shingle','pavers','stone'].includes(key);
  mesh.receiveShadow=key!=='shade';
  root.add(mesh);
 }
 return {root,extent,dispose(){root.children.forEach(m=>{if(m.isMesh)m.geometry.dispose()})}};
}

export async function openScene(canvas,drawn,failed){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
 const {bank,dispose}=await materials(renderer.capabilities.getMaxAnisotropy()).catch(e=>{renderer.dispose();throw e});
 renderer.shadowMap.enabled=true;
 renderer.shadowMap.type=T.PCFShadowMap;
 renderer.shadowMap.autoUpdate=false;
 renderer.toneMapping=T.ACESFilmicToneMapping;
 renderer.toneMappingExposure=1.03;
 renderer.outputColorSpace=T.SRGBColorSpace;
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(45,1,.15,1300);
 scene.background=bank.sky;
 scene.environment=bank.sky;
 scene.environmentIntensity=.34;
 scene.backgroundIntensity=.99;
 scene.backgroundRotation.y=1.2;
 scene.fog=new T.FogExp2(0xd8e4da,.0095);
 const sun=new T.DirectionalLight(0xffecd0,3.32),dome=new T.HemisphereLight(0xd9ebff,0xf4e3c5,1.15);
 sun.castShadow=true;const resolution=canvas.clientWidth<640?1024:2048;sun.shadow.mapSize.set(resolution,resolution);sun.shadow.radius=1.5;
 sun.shadow.normalBias=.025;sun.shadow.bias=-.00017;
 scene.add(dome,sun,sun.target);
 let model,lastKey,lastMap,sunKey,current,queued=0,dead=false;
 function draw(){
  queued=0;
  if(dead||!current||!canvas.clientWidth||!canvas.clientHeight)return;
  const s=current;
  try{
   const W=canvas.clientWidth,H=canvas.clientHeight;
   const ratio=Math.min(window.devicePixelRatio||1,1.8,Math.sqrt(1400000/(W*H)));
   if(canvas.width!==Math.floor(W*ratio)||canvas.height!==Math.floor(H*ratio)){
    renderer.setPixelRatio(ratio);renderer.setSize(W,H,false);
   }
   const signature=[s.layout,s.route,s.radius,s.roof,s.tree,s.crown,s.pattern,s.palette,s.show,s.cells,s.mm].join('|');
   if(lastKey!==signature||lastMap!==s.map){
    if(model){scene.remove(model.root);model.dispose()}
    model=siteMesh(s,bank);scene.add(model.root);lastMap=s.map;lastKey=signature;sunKey=null;
   }
   const ext=model.extent,geo=!!s.map;
   const aspect=W/H,overview=s.lens==='site',a=s.angle*rad,elevation=s.tilt*rad;
   const home=s.layout==='home',farm=s.layout==='farm',village=s.layout==='village';
   const target=geo?v(0,1,0):overview?v(0,1.8,0):home&&s.studyRain?v(5.7,1.3,3.2):home?v(-7.3,2.45,-3.05):farm?v(-1,1,0):village?v(1,2,-4):v(0,1,0);
   const tall=Math.min(1.55,1/Math.min(aspect,1));
   const span=(geo?ext*(overview?2.5:1.14):overview?56:home?22.3:farm?32:village?36:40);
   const fov=Math.min(70,Math.max(35,48*tall));
   const distance=Math.max(home?10:0,span*.5/Math.tan(fov*rad*.5)/Math.min(aspect,1.57)/s.zoom);
   camera.aspect=aspect;camera.fov=fov;
   camera.near=geo?Math.max(.15,ext/350):.12;
   camera.far=Math.max(900,ext*9,distance*2+farDistance(ext));
   if(s.lens==='walk'&&!geo){target.y=1.62}
   camera.position.set(target.x+distance*sin(a)*cos(elevation),s.lens==='walk'&&!geo?1.68+(s.tilt-4)*.1:target.y+distance*sin(elevation),target.z+distance*cos(a)*cos(elevation));
   camera.lookAt(target);camera.updateProjectionMatrix();
   scene.fog.density=(geo?.24/Math.max(15,ext):.0078);
   if(bank.tree){
    bank.canopy.visible=s.tilt>38;
    bank.tree.visible=s.tilt<68;
   }
   const sk=[s.sun,s.light,overview,s.tilt>38].join('|');
   if(sk!==sunKey){
    const u=s.sun*rad,b=s.light*rad,L=Math.max(ext*2.4,78),width=geo?ext*1.3:overview?34:26;
    sun.position.set(L*sin(b)*cos(u),L*sin(u),-L*cos(b)*cos(u));
    sun.color.set(s.sun<21?0xffc992:0xffe8c8);
    sun.intensity=s.sun<21?3.1:3.45;
    Object.assign(sun.shadow.camera,{left:-width,right:width,top:width,bottom:-width,near:.1,far:L*2.5});
    sun.shadow.camera.updateProjectionMatrix();
    renderer.shadowMap.needsUpdate=true;
    sunKey=sk;
   }
   for(const item of model.root.children)if(item.isSprite){
    const h=Math.max(19,Math.min(29,W*.046));
    item.scale.setScalar(2*item.position.distanceTo(camera.position)*Math.tan(fov*rad*.5)*h/H);
   }
   renderer.render(scene,camera);drawn(renderer.info.render.triangles);
  }catch(e){dead=true;failed(e)}
 }
 function farDistance(ext){return Math.max(250,ext*1.7)}
 function redraw(){if(!queued&&!dead)queued=requestAnimationFrame(draw)}
 const observe=new ResizeObserver(redraw);observe.observe(canvas);
 const lost=e=>{e.preventDefault();dead=true;failed(new Error('Graphics context lost'))};
 canvas.addEventListener('webglcontextlost',lost);
 return {
  render(state){current=state;redraw()},
  capture(callback){draw();canvas.toBlob(callback,'image/png')},
  dispose(){dead=true;cancelAnimationFrame(queued);observe.disconnect();canvas.removeEventListener('webglcontextlost',lost);
   model?.dispose();dispose();sun.shadow.dispose();renderer.dispose()}
 };
}
