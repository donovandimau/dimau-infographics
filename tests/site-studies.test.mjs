import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const read=name=>readFileSync(new URL('../public/stories/'+name,import.meta.url),'utf8');
const html=read('site/index.html'),entry=read('site-entry.js');
const scripts=Array.from(html.matchAll(/<script>([\s\S]*?)<\/script>/g),x=>x[1]);
const context=vm.createContext({window:{}});
scripts.slice(0,3).forEach(src=>vm.runInContext(src,context));
const {DimauSite:S,SiteDrawing:D,SaunakaData:source}=context.window;
const profiles=JSON.parse(read('profiles.js').split(' = ')[1].trim().replace(/;$/,''));
const studio=read('studio.js');
const valid=vm.runInNewContext('const round=n=>Math.round(n*100)/100;'+studio.match(/function valid\(n\)[^\n]+/)[0]+'\n'+studio.match(/function validate\(p\)\{[\s\S]*?\n\}/)[0]+';validate');
const fiji=S.geo(source,true);
test('drawing scripts and styles are inline with unique IDs and valid label references',()=>{
 assert.equal(scripts.length,4);assert.doesNotMatch(html,/<script src=|<link rel="stylesheet"|\bfetch\(|XMLHttpRequest/);
 const ids=Array.from(html.split('<script>')[0].matchAll(/\bid="([^"]+)"/g),m=>m[1]);
 assert.equal(ids.length,new Set(ids).size);
 for(const m of html.matchAll(/<label for="([^"]+)"/g))assert.ok(ids.includes(m[1]));
});
test('launcher follows every studio topic and hides on imports or challenges',()=>{
 const alias=vm.runInNewContext('('+studio.match(/const aliases=(\{[^;]+\});/)[1]+')');
 const seen=new Set();
 for(const name of [...Object.keys(profiles),'toString','constructor','__proto__']){
  let blocked=false;
  const l={},panel={hidden:true,addEventListener(k,f){this[k]=f}},host={count:0,appendChild(f){this.frame=f;this.count++}},layout={classList:{contains:()=>blocked}},window={addEventListener:(name,fn)=>window[name]=fn};
  const scope={kind:alias[name]&&typeof alias[name]==='string'?alias[name]:name,window,project:false,document:{getElementById:k=>({'site-study':l,'site-panel':panel,'site-frame':host,'site-label':{},layout})[k],createElement:()=>({style:{}})},MutationObserver:class{observe(){}}};
  vm.runInNewContext(entry,scope);
  assert.equal(!panel.hidden,!!S.topic(name),name);if(panel.hidden)continue;
  seen.add(scope.kind);assert.equal(l.href,'./site/?topic='+scope.kind);
  assert.equal(host.count,0);panel.open=true;panel.toggle();panel.toggle();assert.equal(host.count,1);
  assert.equal(host.frame.src,l.href);assert.equal(host.frame.referrerPolicy,'no-referrer');
  blocked=true;window.chartupdate();assert.equal(panel.hidden,true);
  blocked=false;scope.project=true;window.chartupdate();assert.equal(panel.hidden,true);
 }
 assert.equal(seen.size,12);
 assert.match(read('index.html'),/id="site-study" target="_blank" rel="noopener noreferrer"/);
 assert.match(read('../sw.js'),/site-entry\.js\?v=coast1/);
});
for(const layout of ['home','farm','village','blank']){
 test(layout+' grid conserves area across edits and grouped canopy placement',()=>{
  let cells=layout==='blank'?Array(S.full).fill(0):S.make(layout);
  assert.equal(cells.length,315);if(layout!=='blank')assert.ok(S.path(cells).length>=21);
  for(let n=0;n<315;n++){
   cells=S.edit(cells,n,n%8,true);
   assert.equal(cells.length,315);assert.equal(S.amounts(cells).reduce((a,b)=>a+b),1260);
  }
  assert.equal(S.edit(Array(315).fill(0),20,6,true)[21],0);
 });
}
test('non-diagonal circulation, no false row wrap and a broken entrance',()=>{
 const a=S.make('home');assert.equal((S.path(a).length-1)*2,44);a[147]=0;assert.equal(S.path(a).length,0);
 const b=Array(315).fill(0);[147,146,167].forEach(k=>b[k]=2);assert.equal(S.path(b).length,0);
});
test('litres are conserved in dry, empty and overflowing examples',()=>{
 const a=S.make('home');
 for(let mm=0;mm<=200;mm+=5)for(let depth=0;depth<=250;depth+=5){
  const r=S.rain(a,mm,depth);assert.equal(r.run,316*mm);assert.equal(r.store,84*depth);
  assert.equal(r.run,r.caught+r.excess);assert.ok(r.caught<=r.store);
 }
 assert.equal(S.rain(a,40,100).excess,4240);
 assert.equal(S.rain(S.edit(a,8*21+5,4,false),40,100).excess,3680);
});
test('ground profile readings use the preceding two-metre segment',()=>{
 assert.equal(S.profile([0,1,0],2).slope,-50);assert.equal(S.profile([0,1,0],0).slope,50);
 assert.equal(S.profile([0,1,0],2).distance,4);
});
test('saved plan format excludes malformed grids, non-numeric samples and styles',()=>{
 const s=D.makeState();const a={format:'dimau-site-1',cells:s.cells,heights:s.heights,palette:s.palette};
 assert.deepEqual(S.checked(a).cells,s.cells);
 for(const bad of [{cells:[0]},{cells:Array(315).fill(8)},{heights:Array(21).fill(Infinity)},{palette:Array(8).fill('red')}])assert.throws(()=>S.checked({...a,...bad}));
});
test('Nadi source attribution and subset, exact radius membership and local projection',()=>{
 assert.equal(fiji.out.length,84);assert.equal(fiji.out.filter(f=>f.distance<=160).length,84);
 assert.ok(fiji.out.some(f=>f.distance<0.001));assert.ok(fiji.out.filter(f=>f.distance<=60).length<84);
 assert.match(source.licence,/ODbL/);assert.match(source.attribution,/OpenStreetMap/);
 assert.equal(S.area([[2,0],[0,0],[0,5],[2,5]]),10);
});
const point=(type,coordinates,properties={})=>({type:'Feature',properties,geometry:{type,coordinates}});
const collection=(...features)=>({type:'FeatureCollection',features});
test('GeoJSON recognises buildings, trees, roads and water across the date line',()=>{
 const v=S.geo(collection(point('Point',[179.9999,-17],{natural:'tree'}),point('LineString',[[179.9998,-17],[-179.9998,-17]]),
 point('Polygon',[[[179.9995,-17],[179.9996,-17],[179.9996,-17.0001],[179.9995,-17]]],{building:'house'}),point('MultiPoint',[[180,-17]],{natural:'water'})));
 assert.equal(v.out.map(x=>x.t).join(','),'6,2,1,7');assert.ok(v.reach<100);
});
test('large, empty, malformed and unsupported files leave the drawing intact',()=>{
 for(const a of [collection(),collection(point('Point',[0,88])),collection(point('Point',['2',0])),collection(point('Polygon',[[[1,2],[2,3],[3,4],[1,4]]])),
  collection(point('LineString',[[0,0],[50,50]])),collection(point('MultiPoint',Array(12001).fill([0,0]))),collection(point('GeometryCollection',[[1,1]]))])assert.throws(()=>S.geo(a));
});
test('all six views and map exports are complete vector documents',()=>{
 for(const s of [D.makeState(),{...D.makeState(),map:fiji}]) {
  for(const mode of (s.map?['plan','model','layers']:['plan','model','layers','section','water'])){
   for(const angle of [-180,-45,0,90,135,180]){
    const svg=D.draw({...s,angle,mode});assert.match(svg,/^<svg[^>]+>/);assert.match(svg,/<\/svg>$/);assert.doesNotMatch(svg,/Infinity|NaN|undefined/);
    if(s.map)assert.match(svg,/OpenStreetMap/);
   }
  }
  assert.match(D.board(s),/04    /);assert.equal(D.animation(s).match(/<animate /g).length,24);
  const data=JSON.parse(JSON.stringify(D.schedule(s)));const parsed=valid(data);assert.deepEqual(parsed.values,data.values);
 }
});
class Element {
 constructor(text=''){this.textContent=text;this.dataset={};this.style={};this.children=[];this.checked=false;this.hidden=false}
 append(...nodes){this.children.push(...nodes)}
 add(node){this.children.push(node)}
 replaceChildren(...nodes){this.children=nodes}
 setAttribute(k,v){this[k]=v}
 querySelector(){return null}
 focus(){}scrollIntoView(){}setPointerCapture(){}remove(){}click(){this.onclick?.()}
 get selectedOptions(){return this.children.filter(n=>n.value===this.value)}
 getBoundingClientRect(){return {left:0,top:0,width:1000,height:680}}
}
function harness(topic){
 const nodes={};
 for(const a of html.split('<script>')[0].matchAll(/\bid="([^"]+)"/g))nodes[a[1]]=new Element();
 for(const m of html.matchAll(/<option value="([^"]+)">([^<]*)<\/option>/g))nodes.site.add(Object.assign(new Element(m[2]),{value:m[1]}));
 const tabs=Array.from(html.matchAll(/data-mode="([^"]+)"/g),m=>Object.assign(new Element(),{dataset:{mode:m[1]}}));
 const doc={getElementById:k=>nodes[k],createElement:()=>new Element(),createTextNode:t=>new Element(t),querySelectorAll:()=>tabs,addEventListener(){},body:new Element()};
 const win={};const scope=vm.createContext({document:doc,window:win,URLSearchParams,location:{search:'?topic='+topic},confirm:()=>true,Option:class extends Element{constructor(text,value){super(text);this.value=value}},requestAnimationFrame:cb=>{cb();return 0},clearInterval(){}});
 scripts.forEach(code=>vm.runInContext(code,scope));return {nodes,tabs};
}
test('app controls initialise for every launch key and select the intended view',()=>{
 for(const key of Object.keys(S.themes)){
  const {nodes:n,tabs}=harness(key);
  assert.equal(n.title.textContent,S.topic(key)[0]);assert.match(n.drawing.innerHTML,/^<svg/);
  assert.equal(tabs.find(t=>t['aria-pressed']==='true').dataset.mode,S.topic(key)[2]);
  assert.equal(n.stats.children.length,3);
 }
});
test('simulate painting, undo/redo, compare and a rain change with UI handlers',()=>{
 const {nodes:n,tabs}=harness('fiji-homes');tabs[0].click();
 const e={isPrimary:true,button:0,clientX:300,clientY:378};
 n.drawing.onpointerdown(e);n.drawing.onpointerup();
 const changed=n.drawing.innerHTML;n.undo.click();const initial=n.drawing.innerHTML;
 assert.notEqual(changed,initial);n.redo.click();n.before.click();assert.equal(n.drawing.innerHTML,initial);
 n.before.click();tabs[4].click();n.mm.value='0';n.mm.oninput();assert.match(n.drawing.innerHTML,/0 L held/);
 n.mm.value='40';n.mm.oninput();assert.match(n.drawing.innerHTML,/3,680 L above capacity/);
});
test('simulate keyboard editing, rotation, local imports and recovery',async()=>{
 const {nodes:n,tabs}=harness('fiji-homes');
 const key=k=>n.drawing.onkeydown({key:k,preventDefault(){}});
 key('ArrowRight');assert.equal(n.angleOut.textContent,'-18°');
 tabs[0].click();key('ArrowDown');key(' ');assert.match(n.status.textContent,/Rain gardens/);
 const good=n.drawing.innerHTML;
 n.file.files=[{size:1,text:async()=>'{'}];await n.file.onchange();assert.equal(n.drawing.innerHTML,good);
 n.file.files=[{size:30,text:async()=>JSON.stringify(collection(point('Point',[179,-18])))}];await n.file.onchange();
 assert.equal(n.site.value,'local');assert.match(n.drawing.innerHTML,/Local GeoJSON/);
});
test('OBJ geometry uses finite coordinates and references existing vertices only',()=>{
 for(const s of [D.makeState(),{...D.makeState(),map:fiji}]){
  const obj=D.modelFile(s);let count=0;let faces=0;
  for(const line of obj.split('\n')){
   const [code,...values]=line.split(' ');
   if(code==='v'){count++;assert.equal(values.length,3);assert.ok(values.every(v=>Number.isFinite(+v)))}
   if(code==='f'){faces++;assert.ok(values.length>=3&&values.every(v=>Number.isInteger(+v)&&+v>0&&+v<=count))}
  }
  assert.ok(faces>100);if(s.map)assert.match(obj,/OpenStreetMap contributors/);
  s.show.fill(false);assert.throws(()=>D.modelFile(s));
 }
});
