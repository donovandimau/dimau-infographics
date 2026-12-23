'use strict';
(()=>{
 const panel=$('atlas'),canvas=$('islands'),ctx=canvas.getContext('2d'),picker=$('area'),layer=$('indicator');
 const fields=[
  ['Population · 2017',2,'people'],['Children under 5 · 2017',3,'children'],['Children aged 5–14 · 2017',4,'children'],['Households · 2017',6,'households'],
  ['Homes without power · 2017',7,'%'],['Homes using solar · 2017',8,'%'],['Homes on the main grid · 2017',9,'%'],['Metered water · 2017',10,'%'],
  ['Health centres · 2020',10,'centres',true],['Nursing stations · 2020',11,'stations',true],['Primary schools · 2023',12,'schools',true],['Secondary schools · 2023',13,'schools',true],
  ['Foundational reading, age 7–14 · 2021',8,'%',true],['Foundational numeracy, age 7–14 · 2021',9,'%',true]
 ];
 fields.forEach(([label],i)=>layer.add(new Option(label,i)));
 let areas=[],data,focus=0,rotation=-.09,scale=1,tilt=.65,start,paths=[],quakes=[],pending;
 const norm=lon=>((lon-179+540)%360)-180;
 const keyName=s=>s.replace('-','/');
 function paint(){
  if(!areas.length||!panel.open)return;
  const [name,column,unit,division]=fields[+layer.value];
  const province=areas[focus],selectedRow=division?province.div:province.row;
  const rows=division?data.division:data.province;
  const peak=Math.max(...rows.map(r=>r[column]));
  const w=Math.max(220,canvas.clientWidth),h=canvas.clientHeight,ratio=Math.min(2,devicePixelRatio||1);
  canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);ctx.setTransform(ratio,0,0,ratio,0,0);
  const bg=ctx.createLinearGradient(0,0,0,h);bg.addColorStop(0,'#071929');bg.addColorStop(1,'#0d3549');ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
  const sc=Math.min((w-40)/6.4,(h-65)/8.8)*scale,co=Math.cos(rotation),si=Math.sin(rotation);
  const cx=scale>1?province.mid[0]:0,cy=scale>1?province.mid[1]:0;
  function project(x,y,z=0){
   const a=(x-cx)*co-(y-cy)*si,b=(x-cx)*si+(y-cy)*co;
   const depth=1/(1-b*sc*Math.sin(tilt)/(h*3));
   return [w*.5+a*sc*depth,h*.55+(b*sc*Math.cos(tilt)-z*Math.sin(tilt))*depth]
  }
  ctx.strokeStyle='#8adce522';ctx.lineWidth=1;
  for(let i=-5;i<=5;i++){
   ctx.beginPath();ctx.moveTo(...project(-5,i));ctx.lineTo(...project(5,i));ctx.moveTo(...project(i,-5));ctx.lineTo(...project(i,5));ctx.stroke()
  }
  const parts=[];
  for(let a of areas){
   const row=division?a.div:a.row,value=row[column],rel=value/peak;
   const z=3+rel*Math.min(86,w*.16),on=row===selectedRow;
   for(let poly of a.polys){
    const path=new Path2D(),floor=new Path2D(),walls=new Path2D();let max=-Infinity;
    for(let ring of poly){
     let last,prev;
     for(const [x,y] of ring){
      const top=project(x,y,z),base=project(x,y);
      if(!last){path.moveTo(...top);floor.moveTo(...base)}
      else{path.lineTo(...top);floor.lineTo(...base);walls.moveTo(...last);walls.lineTo(...top);walls.lineTo(...base);walls.lineTo(...prev);walls.closePath()}
      last=top;prev=base;max=Math.max(max,base[1])
     }
     path.closePath();floor.closePath()
    }
    parts.push({a,path,floor,walls,max,on,rel})
   }
  }
  paths=parts.sort((a,b)=>a.max-b.max);
  for(const p of paths){
   ctx.fillStyle=p.on?'#a36125':'#077481';ctx.fill(p.floor,'evenodd');ctx.fill(p.walls);
   ctx.fillStyle=p.on?'#ffd08a':'hsl(174 64% '+(36+p.rel*36)+'%)';ctx.fill(p.path,'evenodd');ctx.strokeStyle=p.on?'#fff5cf':'#83f2da';ctx.lineWidth=p.on?1.6:.65;ctx.stroke(p.path)
  }
  const pin=project(...province.mid,3+selectedRow[column]/peak*Math.min(86,w*.16));
  ctx.font='600 13px system-ui';const label=selectedRow[0]+' · '+fmt(selectedRow[column])+' '+unit,tw=ctx.measureText(label).width;
  const x=Math.max(10,Math.min(w-tw-12,pin[0]-tw/2)),y=Math.max(22,Math.min(h-35,pin[1]-14));
  ctx.fillStyle='#031421ee';ctx.fillRect(x-6,y-16,tw+12,23);ctx.fillStyle='#ffe5b4';ctx.fillText(label,x,y);
  for(const e of quakes){ctx.beginPath();ctx.arc(...project(e.x,e.y),e.mag*1.6,0,Math.PI*2);ctx.fillStyle='#ff6c6399';ctx.fill();ctx.strokeStyle='#ffafa7';ctx.stroke()}
  ctx.fillStyle='#c6e7ef';ctx.font='11px system-ui';ctx.fillText('FIJI   /   '+(division?'DIVISIONS':'PROVINCES')+'   ·   '+(tilt?'RAISED VIEW':'PLAN VIEW'),12,h-13);
  $('areaRead').textContent=label+' · '+name+(division?' · Same value across this division.':'');
  $('rank').replaceChildren(...rows.slice().sort((a,b)=>b[column]-a[column]).map(r=>{
   const b=button(r[0]+' · '+fmt(r[column])+' '+unit,()=>{focus=areas.findIndex(a=>(division?a.div:a.row)===r);picker.value=focus;paint()},r===selectedRow);return b
  }));
  $('metricSource').textContent='Village Digital Hub • '+(division?'division.csv':'province.csv')+' · '+name+'. Column height is proportional to the selected indicator. Rotuma is grouped with Eastern for division statistics.'
 }
 function loadAtlas(){
  if(pending)return pending;
  pending=Promise.all(['provinces.json','indicators.json'].map(async name=>{const r=await fetch('/stories/'+name);if(!r.ok)throw Error();return r.json()})).then(([geo,table])=>{
   data=table;
   areas=geo.features.map(f=>{
    const row=data.province.find(r=>keyName(r[0])===f.properties.name),div=data.division.find(r=>r[0]===row[1]);
    const polys=(f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates).map(p=>p.map(r=>r.map(([lon,lat])=>[norm(lon)*.956,-lat-16.65])));
    const ring=polys.slice().sort((a,b)=>b[0].length-a[0].length)[0][0];
    return {row,div,polys,mid:[0,1].map(j=>ring.reduce((v,p)=>v+p[j],0)/ring.length)}
   }).sort((a,b)=>a.row[0].localeCompare(b.row[0]));
   areas.forEach((a,i)=>picker.add(new Option(a.row[0],i)));
   $('mapStatus').textContent='Drag to rotate. Select an island or use the area list.';paint()
  }).catch(()=>{pending=null;$('mapStatus').textContent='Map unavailable. Reopen to retry.'});
  return pending
 }
 panel.ontoggle=()=>{if(panel.open)loadAtlas().then(paint)};
 picker.onchange=()=>{focus=+picker.value;paint()};layer.onchange=paint;
 $('tilt').oninput=e=>{tilt=+e.target.value;paint()};$('distance').oninput=e=>{scale=+e.target.value;paint()};
 $('north').onclick=()=>{rotation=0;tilt=0;scale=1;$('tilt').value=0;$('distance').value=1;paint()};
 canvas.onpointerdown=e=>{start={x:e.clientX,a:rotation};canvas.setPointerCapture(e.pointerId)};
 canvas.onpointermove=e=>{if(start&&Math.abs(e.clientX-start.x)>4){rotation=start.a+(e.clientX-start.x)/170;paint()}};
 canvas.onpointercancel=()=>start=null;
 canvas.onpointerup=e=>{
  if(start&&Math.abs(start.x-e.clientX)<=4){
   const rect=canvas.getBoundingClientRect(),x=(e.clientX-rect.left)*canvas.width/rect.width,y=(e.clientY-rect.top)*canvas.height/rect.height;
   const hit=paths.slice().reverse().find(p=>ctx.isPointInPath(p.path,x,y,'evenodd')||ctx.isPointInPath(p.walls,x,y));
   if(hit){focus=areas.indexOf(hit.a);picker.value=focus;paint()}
  }
  start=null
 };
 canvas.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();rotation+=e.key==='ArrowLeft'?-.2:.2;paint()}};
 new ResizeObserver(()=>requestAnimationFrame(paint)).observe(canvas);
 $('quakes').onclick=async()=>{
  const box=$('events');$('quakes').disabled=true;box.textContent='Requesting the USGS day feed…';quakes=[];
  try{
   const response=await fetch('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson',{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000),cache:'no-store'});
   if(!response.ok)throw Error();
   const feed=await response.json();
   if(!Array.isArray(feed.features)||!Number.isFinite(feed.metadata?.generated))throw Error();
   for(const e of feed.features){
    const [lon,lat]=e.geometry?.coordinates||[],mag=e.properties?.mag,time=e.properties?.time;
    if(![lon,lat,mag,time].every(Number.isFinite)||Math.abs(lon)>180||Math.abs(norm(lon))>3||lat< -21||lat> -12||mag<2.5)continue;
    quakes.push({x:norm(lon)*.956,y:-lat-16.65,mag,time})
   }
   box.textContent=quakes.length+' earthquakes in the map region · M2.5+ · USGS day feed issued '+new Date(feed.metadata.generated).toUTCString();
   for(const e of quakes)box.append(node('p','M'+fmt(e.mag)+' · '+new Date(e.time).toUTCString()));
  }catch{box.textContent='USGS feed unavailable. No live measurements shown.'}
  finally{$('quakes').disabled=false;paint()}
 };
 $('mapBars').onclick=()=>{
  if(!data)return;
  const [name,col,unit,div]=fields[+layer.value];
  if(unit==='%')return msg('Percentages have different population bases. Compare them in the map.');
  const rows=div?data.division:data.province;
  openProject({title:name,labels:rows.map(r=>r[0]),unit,values:rows.map(r=>r[col]),source:'Village Digital Hub · '+name+' · data snapshot, editable copy'});
  panel.open=false;
 };
 if(kind==='fiji-3d')panel.open=true;
})();
