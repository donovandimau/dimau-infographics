'use strict';
// On a slow line, someone who has been here before gets the page their phone kept with today's scripts. A box that page does
// not have yet is given an empty stand-in off the screen, so the rest works. tests/story-old-page.cjs opens those pages.
const missing={};
const $=id=>document.getElementById(id)||(missing[id]??=(console.warn('This saved page has no #'+id),Object.assign(document.createElement('div'),{value:''})));
const node=(tag,text)=>{const el=document.createElement(tag);if(text!=null)el.textContent=text;return el};
const button=(text,fn,on)=>{const b=node('button',text);b.onclick=fn;if(on!==undefined)b.setAttribute('aria-pressed',on);return b};
const money=n=>['FJ$','£'].includes(d.unit)?d.unit+fmt(n):fmt(n)+' '+d.unit;
const fmt=n=>n.toLocaleString('en-GB',{maximumFractionDigits:2});
const sum=a=>round(a.reduce((v,n)=>v+n,0));
const round=n=>Math.round(n*100)/100;
const list=window.storyProfiles;
const params=new URLSearchParams(location.search);
let key=params.get('topic')||'fiji-tap';
if(!Object.hasOwn(list,key))key='fiji-tap';
const aliases={'dimau-fintech':'fiji-tap','dimau-infographics':'create',insight:'budget',learn:'fijilearn',basics:'create'};
const kind=aliases[key]||key;
const [title,unit,labels,values,template]=list[kind];
let d={title,unit,labels,values,source:'Dimau worked example • illustrative values only'};
let selected=0,mode='Bars',original=true,timer,toast,historyIndex=0,project=false,hidden=-1;
let past=[],future=[],base,events=[],map,periods=null,periodChart=null;
let look=null;
// The kept page may also be from before own colours, without look.js. Then there is only the standard look.
const ownLook=typeof Look!=='undefined'&&document.getElementById('look')!==null;
let plain=typeof Look!=='undefined'?Look.standard:{bar:'#5de2cb',bg:'#091f32',ink:'#ffffff',font:'plain',total:'Total'};
const lettering=l=>typeof Look!=='undefined'?Look.fonts[l.font]:{family:'sans-serif',weight:400};
const ruler=document.createElement('canvas').getContext('2d');
const msg=s=>{clearTimeout(toast);$('message').textContent=s;toast=setTimeout(()=>$('message').textContent='',5500)};
const guide={
 corridor:'Follow a fictional call through four stages. Shorten dispatch or travel and compare the total time. This is a training exercise with no live incident records.',
 ops:'Find the longest stage between building and releasing a change. Compare a revised plan with a teammate before changing the schedule.',
 pitch:'Practise each section against a timer. Record a rehearsal with captions in Film studio.',
 reels:'Try different lengths for the hook, action and result. Make a vertical film from your timing plan.',
 lessons:'Estimate how many minutes a learner spends practising. Test your prediction, then try a different balance.',
 marketing:'Compare example views by source. Views count repeat visits and cannot identify unique people.',
 corpus:'Estimate pages at each stage of archive work. Share a review copy without attaching source documents.',
 'fiji-tap':'A customer pays a market seller. Change the example fee and watch how much the seller keeps. No money moves.',
 budget:'A household earns FJ$2,000 each month. Reduce a bill and see what stays in the household.',
 village:'Divide FJ$10,000 between five village projects. Try to fund every service without going over budget.',
 museum:'Move through the library timeline. Counts cover selected events only.',
 'fiji-3d':'Choose an area on the schematic map to see its division. Tile positions are approximate.',
 fijilearn:'Compare subjects in the FijiLearn catalogue. Switch between courses and chapters.',
 create:'Try the example or open Make this mine to draw your own figures.'
};
for(const [k,p] of Object.entries(list).filter(([k])=>!aliases[k]).sort((a,b)=>a[1][0].localeCompare(b[1][0])))$('topics').add(new Option(p[0],k,false,k===kind));
$('topics').onchange=()=>location.assign('?topic='+$('topics').value);
$('related').href='/templates/'+template+'/';
function heading(){
 $('title').textContent=d.title;document.title=d.title+' · Dimau Infographics';
 $('intro').textContent=project?'Select a row to test a change. Your original values stay available for comparison.':guide[kind]||'Choose a category, change its value and compare the result with the original example.';
 $('status').textContent=project?'Your project · local':reference()?'Library data · '+(kind==='museum'?'selected events':'snapshot'):'Practice · sample figures';
}
function reference(){return !project&&['fijilearn','museum','fiji-3d'].includes(kind)}
function special(){
 const box=$('special');
 if(kind==='fijilearn'){
  const c=window.BARCHART_DATA;
  function metric(i){
   d.labels=c.categories;d.values=c.series[i].values.slice();d.unit=c.series[i].id;
   d.source='FijiLearn published catalogue • 11 November 2026 • subject counts';
   box.replaceChildren(...c.series.map((s,j)=>button(s.label,()=>{stop();metric(j);fresh()},i===j)));
  }
  metric(0);
 }
 if(kind==='museum'){
  events=window.RIVERLINE_DATA.events;
  const r=node('input'),out=node('p'),a=node('a');
  a.href='https://fijihistory.com/';a.textContent='Visit the museum ↗';
  r.type='range';r.min=0;r.max=events.length-1;r.value=events.length-1;r.setAttribute('aria-label','Explore dated events');
  box.append(out,r,a);
  d.labels=window.RIVERLINE_DATA.lanes.map(l=>l.label);
  function through(){
   historyIndex=Number(r.value);
   const e=events[historyIndex];
   out.textContent=(e.when||e.date)+' · '+e.title+' — '+e.summary;
   d.values=window.RIVERLINE_DATA.lanes.map(l=>events.slice(0,historyIndex+1).filter(e=>e.lane===l.id).length);
   d.source='Riverline sample timeline • selected entries through '+(e.when||e.date)+'. Historical summaries require museum review.';
  }
  r.oninput=()=>{stop();through();fresh()};through();
 }
 if(kind==='fiji-3d'){
  map=window.TILEMAP_DATA;
  d.labels=map.groups.map(g=>g.label);d.values=map.groups.map(g=>map.tiles.filter(t=>t.group===g.id).length);
  d.source='Dimau Tilemap library • provinces and the dependency of Rotuma • schematic only';
  const grid=node('div'),out=node('p'),a=node('a');grid.id='tiles';a.href='https://3d.fijimap.com/';a.textContent='Explore Fiji 3D Maps ↗';
  for(const t of map.tiles){
   const i=map.groups.findIndex(g=>g.id===t.group);
   const b=button(t.short,()=>{choose(i);out.textContent=t.label+' · '+d.labels[i]+' '+(t.note||'')});
   b.style.gridArea=(t.row+1)+' / '+(t.col+1);b.setAttribute('aria-label',t.label);grid.append(b);
  }
  box.append(grid,out,a);
 }
}
function fresh(){
 $('layout').classList.remove('quiz');base=d.values.slice();past=[];future=[];selected=0;hidden=-1;
 $('prediction').hidden=true;$('result').textContent='';$('answer').textContent='';
 $('name').value=d.title;$('unit').value=d.unit;$('source').value=d.source;
 formRows();heading();render();
}
function formRows(){$('rows').value=d.labels.map((l,i)=>l+'\t'+d.values[i]).join('\n')}
function pay(){return kind==='fiji-tap'&&!project}
function limit(){return !project&&({budget:2000,village:10000,'fiji-tap':50})[kind]}
function change(n,record=true){
 if(!Number.isFinite(n)||n<0||n>1000000000||(pay()&&n>50)){msg('Enter an amount within the available range.');render();return}
 n=round(n);if(n===d.values[selected])return;
 if(record){past.push(d.values.slice());if(past.length>100)past.shift()}future=[];
 d.values[selected]=n;if(pay())d.values[1-selected]=round(50-n);
 formRows();render();
}
function undo(from,to){if(!from.length)return;stop();to.push(d.values.slice());d.values=from.pop();formRows();render()}
function choose(i){const focus=$('chart').contains(document.activeElement);stop();selected=i;render();if(focus)$('chart').querySelector('[aria-pressed=true]')?.focus({preventScroll:true})}
function note(i){
 const v=d.values[i],diff=round(v-base[i]),share=sum(d.values)?fmt(100*v/sum(d.values))+'%':'no share';
 return d.labels[i]+': '+money(v)+' · '+share+' of the total. '+(diff?fmt(Math.abs(diff))+(diff>0?' above':' below')+' the original.':'Unchanged.')+(pay()?(i===0?' The seller checks their own confirmed receipt before handing over goods.':' This is an invented fee, not a provider quote.'):'');
}
const ns='http://www.w3.org/2000/svg';
function shape(tag,attrs,text){const el=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);if(text!=null)el.textContent=text;return el}
function drawing(){
 const s=shape('svg',{viewBox:'0 0 720 300',role:'img','aria-label':mode+' · '+d.title,...($('words').isConnected?{'aria-describedby':'words'}:{})});
 const vals=d.values,max=Math.max(1,...vals,...(original?base:[])),color=look?look.bar:getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
 const tone=look&&Look.contrast(look.bg,'#000000')>7?42:60;
 const x=i=>22+676*i/(vals.length-1),y=n=>267-225*n/max;
 if(mode==='Breakdown'){
  const total=sum(vals);
  const group=shape('g',{'text-anchor':'middle',fill:'currentColor','font-size':24});
  let offset=0;
  vals.forEach((v,i)=>{
   const height=total?210*v/total:0,mid=45+offset+height/2;
   const path=shape('path',{d:'M 150 '+mid+' C 330 '+mid+' 390 '+(mid-20+40*i/(vals.length-1))+' 570 '+(mid-20+40*i/(vals.length-1)),fill:'none',stroke:i===selected?color:'hsl('+((i*137+190)%360)+' 53% '+tone+'%)','stroke-width':height});
   path.onclick=()=>choose(i);path.append(shape('title',{},d.labels[i]+' · '+money(v)));group.append(path);offset+=height;
  });
  group.append(shape('text',{x:75,y:155},'100%'),shape('text',{x:645,y:155},total?fmt(vals[selected]*100/total)+'%':'0%'));
  s.append(group);
  if(!total)s.replaceChildren(shape('text',{x:360,y:150,'text-anchor':'middle',fill:'currentColor','font-size':28},'No positive values'));
 }else if(mode==='Trend'){
  for(const series of original?[base,vals]:[vals])s.append(shape('polyline',{points:series.map((v,i)=>x(i)+','+y(v)).join(' '),fill:'none',stroke:series===base?'var(--gold)':color,'stroke-width':5,'stroke-dasharray':series===base?'9 8':'none'}));
  vals.forEach((v,i)=>{const c=shape('circle',{cx:x(i),cy:y(v),r:i===selected?13:7,fill:color});c.onclick=()=>choose(i);s.append(c)});
 }else{
  let offset=0;
  vals.forEach((v,i)=>{
   const pct=sum(vals)?v*100/sum(vals):0;
   const c=shape('circle',{cx:360,cy:150,r:111,pathLength:100,fill:'none',stroke:i===selected?color:'hsl('+((i*137+190)%360)+' 53% '+tone+'%)','stroke-width':i===selected?49:32,'stroke-dasharray':pct+' '+(100-pct),'stroke-dashoffset':-offset,transform:'rotate(-90 360 150)'});
   c.onclick=()=>choose(i);s.append(c);offset+=pct;
  });
  s.append(shape('text',{x:360,y:162,'text-anchor':'middle',fill:'currentColor','font-size':36},sum(vals)?fmt(vals[selected]*100/sum(vals))+'%':'0'));
 }
 return s;
}
// What the chart shows, in words. `compare` adds what changed since the original figures (the gold ticks).
function inWords({compare=false,every=false}={}){
 if(typeof StoryWords==='undefined')return '';
 const timed=periods&&d===periodChart,from=+$('startPeriod').value,to=+$('endPeriod').value;
 const other=timed&&from!==to||d.values.some((v,i)=>v!==base[i]);
 return StoryWords.describe(d,{
  total:(look||plain).total,every,
  example:project?/illustrative|worked example|made[- ]?up|fictional/i.test(d.source):!reference(),
  period:timed&&{name:periods.periods[to],changed:d.values.some((v,i)=>v!==periods.series[to][i])},
  before:compare&&other?{name:timed?periods.periods[from]:'the original figures',values:base}:null
 });
}
function chart(){
 const box=$('chart'),max=Math.max(1,...d.values,...(original?base:[]));
 box.replaceChildren();
 if(mode!=='Bars')box.append(drawing());
 const table=node('table'),tr=node('tr');for(const h of ['Item','Original','Now'])tr.append(node('th',h));table.append(tr);
 d.labels.forEach((l,i)=>{
  const b=button('',()=>choose(i),i===selected);b.setAttribute('aria-label',l+' '+money(d.values[i])+' • original '+money(base[i]));b.className='row';
  const bar=node('b'),fill=node('i');fill.style.width=d.values[i]/max*100+'%';bar.append(fill);
  if(original){const mark=node('em');mark.style.left=base[i]/max*100+'%';bar.append(mark)}
  b.append(node('span',l),bar,node('span',fmt(d.values[i])));box.append(b);
  const row=node('tr');for(const v of [l,fmt(base[i]),fmt(d.values[i])])row.append(node('td',v));table.append(row);
 });
 $('table').replaceChildren(table);
}
function render(){
 const v=d.values,i=selected,total=sum(v),changeBy=round(total-sum(base)),remaining=round(limit()-total);
 $('editor').hidden=reference();
 $('metric').textContent=(look||plain).total;$('total').textContent=money(total);
 $('delta').textContent=(changeBy>0?'+':'')+fmt(pay()?round(v[0]-base[0]):changeBy);
 $('third').textContent=pay()?'Seller keeps':limit()?'Remaining':'Largest';
 $('leader').textContent=pay()?fmt(v[0]):limit()?fmt(remaining):d.labels[v.indexOf(Math.max(...v))];
 $('views').replaceChildren(...['Bars','Share','Trend','Breakdown'].map(m=>button(m,()=>{mode=m;render()},mode===m)));
 $('compare').setAttribute('aria-pressed',original);
 $('item').textContent=d.labels[i];$('amount').value=v[i];$('amount').max=pay()?50:1000000000;
 $('slider').max=pay()?50:Math.min(1e9,Math.max(10,base[i]*2,v[i],limit()||0));
 $('slider').step=pay()?0.01:base[i]<10?.1:1;$('slider').value=v[i];
 $('amountLabel').textContent='Adjust '+d.labels[i]+' ('+d.unit+')';
 $('undo').disabled=!past.length;$('redo').disabled=!future.length;
 $('effect').textContent=pay()?'Customer FJ$50 → fee FJ$'+fmt(v[1])+' → seller FJ$'+fmt(v[0])+'.':limit()?(remaining<0?'Over budget by ':'Left over: ')+'FJ$'+fmt(Math.abs(remaining))+(kind==='budget'?' · FJ$'+fmt(round(12*remaining))+' over 12 identical months.':''):'Change this row to see its effect on the total.';
 $('proof').textContent=d.source+'. Total = sum of rows. Share = row ÷ total. '+(pay()?'Change tracks what the seller keeps. Seller = 50 − fee.':limit()?'Remaining = '+limit()+' − total.':'Change = total − original total.')+' Gold ticks mark original values. Trend connects rows in input order.';
 $('caption').textContent=note(i);$('answer').textContent='';$('words').textContent=inWords({compare:original});$('inWords').hidden=!$('words').textContent;chart();window.dispatchEvent(new Event('chartupdate'));
}
function stop(){clearInterval(timer);timer=null;$('play').textContent='Play story';if(window.speechSynthesis?.speaking)speechSynthesis.cancel()}
function speak(){
 if(!$('voice').checked)return;
 if(!window.speechSynthesis){msg('Narration unavailable. Captions remain visible.');return}
 speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(note(selected));const local=speechSynthesis.getVoices().find(v=>v.localService&&/^en/i.test(v.lang));if(!local){msg('No English voice on this device. Follow the captions.');$('voice').checked=false;return}u.voice=local;u.lang=local.lang;u.onerror=e=>{if(!['canceled','interrupted'].includes(e.error))msg('Voice unavailable. Follow the captions.')};speechSynthesis.speak(u)
}
$('play').onclick=()=>{
 if(timer){stop();return}
 if(selected===d.values.length-1)selected=0;
 $('play').textContent='Pause';render();speak();
 timer=setInterval(()=>{if($('voice').checked&&window.speechSynthesis?.speaking)return;if(selected===d.values.length-1){stop();return}selected++;render();speak();$('chart').querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'})},4200);
};
$('voice').onchange=()=>{if($('voice').checked)speak();else window.speechSynthesis?.cancel()};
window.addEventListener('pagehide',stop);
$('prev').onclick=()=>choose((selected+d.values.length-1)%d.values.length);
$('next').onclick=()=>choose((selected+1)%d.values.length);
$('compare').onclick=()=>{original=!original;render()};
let adjusting=false;
$('slider').oninput=()=>{stop();change(+$('slider').value,!adjusting);adjusting=true};
$('slider').onchange=()=>{adjusting=false;change(+$('slider').value)};
$('amount').onchange=()=>{stop();change($('amount').valueAsNumber)};
$('undo').onclick=()=>undo(past,future);$('redo').onclick=()=>undo(future,past);
$('reset').onclick=()=>{stop();past.push(d.values.slice());future=[];d.values=base.slice();formRows();render()};
$('theme').onclick=()=>{const light=document.documentElement.classList.toggle('light');$('theme').textContent=light?'Dark mode':'Light mode';render()};
$('present').onclick=()=>{$('present').textContent=document.body.classList.toggle('present')?'Exit presentation':'Present'};
document.onkeydown=e=>{if(e.key==='Escape'){stop();if(document.body.classList.contains('present'))$('present').click()}if(document.body.classList.contains('present')&&!e.target.matches('input,textarea,select')){if(e.key==='ArrowRight')$('next').click();if(e.key==='ArrowLeft')$('prev').click()}};
special();fresh();
if(kind==='create')$('importer').open=true;
if(kind==='budget'||kind==='village') {mode='Share';render()}

function valid(n){return Number.isFinite(n)&&n>=0&&n<=1e9&&round(n)===n}
function validate(p){
 if(!p||typeof p.title!=='string'||!p.title.trim()||p.title.length>80||typeof p.source!=='string'||p.source.length>160||typeof p.unit!=='string'||p.unit.length>18||!Array.isArray(p.labels)||!Array.isArray(p.values)||p.labels.length!==p.values.length||p.labels.length<2||p.labels.length>100||!p.values.every(valid)||p.labels.some(l=>typeof l!=='string'||!l.trim()||l.length>60||/[\x00-\x1f]/.test(l))||new Set(p.labels).size!==p.labels.length)throw Error('Check the title, unique labels and numbers. Use 2–100 rows, each label up to 60 characters.');
 return {title:p.title,source:p.source||'User supplied • source unspecified',unit:p.unit,labels:p.labels,values:p.values};
}
function rows(){
 const labels=[],values=[];
 $('rows').value.trim().split(/\r?\n/).forEach((line,i)=>{
  const match=line.match(/^\s*(?:"((?:[^"]|"")*)"|([^,\t]+?))\s*[,\t]\s*(.*?)\s*$/);
  if(!match)throw Error('Row '+(i+1)+' needs a label and a number.');
  if(!i&&/^(value|amount|count)$/i.test(match[3]))return;
  if(!/^\d+(\.\d{1,2})?$/.test(match[3]))throw Error('Check the number on row '+(i+1)+'.');
  labels.push((match[1]??match[2]).replaceAll('""','"').trim());values.push(+match[3]);
 });
 return validate({labels,values,title:$('name').value.trim(),unit:$('unit').value.trim(),source:$('source').value.trim()});
}
function openProject(p){
 const checked=validate(p);usePeriods(null);stop();$('related').href='/templates/barchart/';project=true;d=checked;$('special').replaceChildren();fresh();$('title').scrollIntoView({block:'nearest'});msg('Project opened. Changes stay in this tab until saved.');
}
$('apply').onclick=()=>{try{const table=parsePeriods($('rows').value);if(table)usePeriods(table);else openProject(rows())}catch(e){msg(e.message)}};
$('file').onchange=async e=>{
 const f=e.target.files[0];if(!f)return;
 try{
  if(/\.xlsx$/i.test(f.name)){
   const book=await readWorkbook(f);
   $('rows').value=book.text;$('name').value=book.sheet;$('unit').value='units';$('source').value='Local workbook • '+book.sheet;
   msg('Review values from '+book.sheet+', then draw your chart.');return
  }
  if(f.size>150000)throw Error('Choose a file under 150 KB.');
  const raw=await f.text();
  if(/\.json$/i.test(f.name)){const p=JSON.parse(raw);openProject(p);lookFrom(p);return}
  $('rows').value=raw;$('name').value=f.name.replace(/\.[^.]+$/,'').slice(0,80);$('unit').value='units';$('source').value='Local import';if(!parsePeriods(raw))rows();msg('Review the rows, then draw your chart.');
 }catch(e){msg(e.message)}
};
for(const id of ['name','rows','unit'])$(id).oninput=()=>{if($('source').value===d.source)$('source').value='Edited locally'};
function imageInput(id,target){
 $(id).onchange=async e=>{
  const f=e.target.files[0];if(!f)return;
  if(!['image/png','image/jpeg','image/webp'].includes(f.type)||f.size>8000000)return msg('Choose a PNG, WebP or JPEG up to 8 MB.');
  const img=$(target);if(img.src)URL.revokeObjectURL(img.src);img.src=URL.createObjectURL(f);img.hidden=false;
  try{
   await img.decode();  }catch{msg('Could not read this image automatically.')}
 }
}
imageInput('logo','brandmark');
// Own colours, lettering and word for the total. `look` is null until something is chosen; then the chart card,
// the picture in the panel and everything saved use the same set.
const lookPlace='dimau.story.look';
const lookParts=[['bar','accent','barCode','Bars'],['bg','backdrop','bgCode','Background'],['ink','inkColour','inkCode','Words']];
if(ownLook)for(const [id,f] of Object.entries(Look.fonts))$('lettering').add(new Option(f.name,id));
function showLook(){
 if(!ownLook)return;
 const l=look||Look.standard,card=document.querySelector('article'),s=Look.shades(l),font=Look.fonts[l.font];
 card.classList.toggle('looked',!!look);
 for(const [name,value] of Object.entries({'--panel':l.bg,'--ink':l.ink,'--accent':l.bar,'--soft':s.soft,'--rule':s.rule,'--paper':s.field,'--gold':s.gold,'--on-bar':s.onBar,'--look-font':font.family,'--look-weight':font.weight}))
  if(look)card.style.setProperty(name,value);else card.style.removeProperty(name);
 for(const [part,pick,typed] of lookParts){$(pick).value=l[part];$(typed).value=l[part];$(typed).removeAttribute('aria-invalid')}
 $('lettering').value=l.font;$('totalWord').value=l.total;$('codeNote').textContent='';
 const poor=Look.sentence(l);
 $('lookWarn').hidden=!poor;$('lookWarnText').textContent=poor;$('standardLook').disabled=!look;
}
function setLook(next,keep=true){
 look=next;showLook();
 if(keep)try{if(look)sessionStorage.setItem(lookPlace,JSON.stringify(look));else sessionStorage.removeItem(lookPlace)}catch{}
 render();
}
const alterLook=change=>setLook({...(look||Look.standard),...change});
if(ownLook)for(const [part,pick,typed,name] of lookParts){
 $(pick).oninput=()=>alterLook({[part]:$(pick).value});
 $(typed).onchange=()=>{
  const c=Look.code($(typed).value);
  if(c){alterLook({[part]:c});return}
  $(typed).setAttribute('aria-invalid','true');
  $('codeNote').textContent=name+': that is not a colour code. Type # and six letters or numbers, like #0a7d4b. Still using '+(look||Look.standard)[part]+'.';
 };
}
$('lettering').onchange=()=>alterLook({font:$('lettering').value});
$('totalWord').onchange=()=>alterLook({total:$('totalWord').value.trim()||Look.standard.total});
$('mendLook').onclick=()=>{setLook(Look.mended(look||Look.standard));$('lookState').textContent='Changed so everything can be read.';$('standardLook').focus({preventScroll:true})};
$('standardLook').onclick=()=>{setLook(null);$('lookState').textContent='Back to the standard colours, lettering and word.';$('accent').focus({preventScroll:true})};
// Opening a file or a saved copy brings its look with it. One with no look in it leaves the present one alone.
function lookFrom(data){
 if(!data||typeof data!=='object'||!Object.hasOwn(data,'look'))return;
 if(!ownLook){if(data.look)msg('Project opened in the standard colours. Load this page again to see its own.');return}
 if(data.look===null){setLook(null);return}
 const l=Look.read(data.look);
 if(l)setLook(l);else msg('Project opened. The colours in this file could not be read, so yours are unchanged.');
}
function lookPicture(){
 if(!ownLook||!$('importer').open)return;
 const svg=artworkSvg();svg.removeAttribute('aria-labelledby');svg.setAttribute('aria-label','The picture you will save: '+d.title);
 $('lookPicture').replaceChildren(svg);
}
window.addEventListener('chartupdate',lookPicture);$('importer').addEventListener('toggle',lookPicture);
if(ownLook)try{look=Look.read(JSON.parse(sessionStorage.getItem(lookPlace)))}catch{}
if(!ownLook)$('accent').oninput=()=>{plain={...plain,bar:$('accent').value};document.documentElement.style.setProperty('--accent',plain.bar);render()};
showLook();render();
$('test').ontoggle=()=>{if(!$('test').open){$('layout').classList.remove('quiz');$('prediction').hidden=true}};
const storage='dimau.story.1.'+kind;
$('challenge').onclick=()=>{
 stop();hidden=Math.floor(Math.random()*d.values.length);
 $('question').textContent='Estimate '+d.labels[hidden]+' in '+d.unit+' from memory.';$('prediction').hidden=false;$('result').textContent='';$('guess').value='';
 $('layout').classList.add('quiz');$('guess').focus();
};
$('prediction').onsubmit=e=>{
 e.preventDefault();const i=hidden;const actual=d.values[i];$('layout').classList.remove('quiz');$('prediction').hidden=true;
 $('result').textContent='Actual: '+fmt(actual)+'. Your estimate was '+fmt(Math.abs(actual-$('guess').valueAsNumber))+' away.';choose(i);
};
function download(file,ext){
 if(look&&['svg','png','html','gif','mp4'].includes(ext)&&Look.sentence(look))msg('Saved. '+Look.sentence(look));
 const url=URL.createObjectURL(file),a=node('a');a.href=url;a.download='dimau-story.'+ext;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
$('project').onclick=()=>download(new Blob([JSON.stringify({...d,look},null,2)],{type:'application/json'}),'json');
$('csv').onclick=()=>download(new Blob(['Label,Value\r\n'+d.labels.map((l,i)=>'"'+l.replace(/^\s*[=+@-]/,m=>"'"+m).replaceAll('"','""')+'",'+d.values[i]).join('\r\n')],{type:'text/csv'}),'csv');
$('copyWords').onclick=async()=>{
 try{await navigator.clipboard.writeText($('words').textContent);msg('Words copied.')}
 catch{const all=document.createRange();all.selectNodeContents($('words'));getSelection().removeAllRanges();getSelection().addRange(all);msg('Could not copy by itself. The words are now selected, so you can copy them.')}
};
$('print').onclick=()=>window.print();
$('link').onclick=async()=>{try{await navigator.clipboard.writeText(location.origin+'/stories/?topic='+kind);msg('Original example link copied.')}catch{msg('Clipboard unavailable.')}};
function artworkSvg(){
 const w=1440,h=240+56*d.values.length,l=look||plain,font=lettering(l);
 // Someone who cannot see the saved picture gets its words and every figure from the file itself.
 const svg=shape('svg',{width:w,height:h,viewBox:'0 0 '+w+' '+h,role:'img','aria-labelledby':'story-title'}),said=inWords({every:true});
 svg.append(shape('title',{id:'story-title'},d.title));
 if(said){svg.setAttribute('aria-describedby','story-words');svg.append(shape('desc',{id:'story-words'},said))}
 svg.append(shape('rect',{width:w,height:h,fill:l.bg}));
 function line(x,y,text,size,max){
  const t=shape('text',{x,y,'font-size':size,fill:l.ink,'font-family':font.family,'font-weight':font.weight},text);
  ruler.font=font.weight+' '+size+'px '+font.family;
  if(ruler.measureText(text).width>max*.96){t.setAttribute('textLength',max);t.setAttribute('lengthAdjust','spacingAndGlyphs')}
  svg.append(t)
 }
 line(48,72,d.title,42,1320);line(48,120,l.total+': '+fmt(sum(d.values))+' '+d.unit,26,1320);
 d.labels.forEach((label,i)=>{const y=180+i*56;line(48,y,label,24,390);svg.append(shape('rect',{x:460,y:y-23,width:Math.max(0,650*d.values[i]/Math.max(1,...d.values)),height:24,rx:5,fill:l.bar}));line(1140,y,fmt(d.values[i]),24,280)});
 line(48,h-30,d.source,19,1330);
 return svg;
}
function artwork(){return new Blob([new XMLSerializer().serializeToString(artworkSvg())],{type:'image/svg+xml'})}
$('svg').onclick=()=>download(artwork(),'svg');
$('png').onclick=async()=>{
 const img=new Image();img.src=URL.createObjectURL(artwork());
 try{await img.decode();const c=node('canvas');c.width=img.width;c.height=img.height;c.getContext('2d').drawImage(img,0,0);c.toBlob(b=>b?download(b,'png'):msg('PNG unavailable.'))}catch{msg('PNG unavailable.')}finally{URL.revokeObjectURL(img.src)}
};
async function movie(format){
 if(d.values.length>12)return msg('Movies support up to 12 rows. No values were removed.');
 const story={size:$('size').value,theme:look?{base:'dark',bg:look.bg,ink:look.ink,muted:Look.shades(look).soft,rule:Look.shades(look).rule,series:[look.bar]}:'dark',font:look?Look.fonts[look.font].family:'system-ui, sans-serif',cards:[{type:'title',title:d.title,note:(look||plain).total+': '+fmt(sum(d.values))+' '+d.unit,seconds:2},{type:'bar',title:d.title,points:d.labels.map((label,i)=>({label,value:d.values[i]})),seconds:4,source:d.source}]};
 $('gif').disabled=$('mp4').disabled=true;$('progress').hidden=false;
 try{
  if(!window.DimauMotion)await new Promise((ok,bad)=>{const s=node('script');s.src='/v1/motion.js';s.onload=ok;s.onerror=()=>bad(Error('Movie engine unavailable.'));document.head.append(s)});
  const file=await DimauMotion.exportVideo(story,{format,onProgress:p=>$('progress').value=p});download(file,format);
 }catch(e){msg(e.message)}finally{$('gif').disabled=$('mp4').disabled=false;$('progress').hidden=true}
}
$('gif').onclick=()=>movie('gif');$('mp4').onclick=()=>movie('mp4');

function usePeriods(table){
 periods=table;
 $('time').hidden=!table;
 if(!table)return;
 const fill=(el,index)=>el.replaceChildren(...table.periods.map((label,i)=>new Option(label,i,false,i===index)));
 fill($('startPeriod'),0);fill($('endPeriod'),table.periods.length-1);
 $('scrub').max=table.periods.length-1;
 comparePeriods();
}
function comparePeriods(){
 const a=+$('startPeriod').value,b=+$('endPeriod').value;
 const p={title:$('name').value,unit:$('unit').value,source:$('source').value,labels:periods.labels,values:periods.series[b].slice()};
 stop();d=periodChart=validate(p);project=true;$('special').replaceChildren();fresh();
 base=periods.series[a].slice();$('scrub').value=b;
 $('intro').textContent='Compare '+periods.periods[a]+' with '+periods.periods[b]+'. Gold ticks show the first selection. Moving the timeline resets temporary edits. Exports use the current period.';
 $('related').href='/templates/dumbbell/';mode='Bars';render();
}
$('startPeriod').onchange=$('endPeriod').onchange=comparePeriods;
$('scrub').oninput=()=>{$('endPeriod').value=$('scrub').value;comparePeriods()};
$('tryPeriods').onclick=()=>{
 $('name').value='Market sales by month';$('source').value='Illustrative monthly figures';$('unit').value='FJ$';
 usePeriods(parsePeriods('Product,January,February,March,April\nCassava,120,145,130,168\nTaro,85,110,94,115\nBananas,48,36,63,74'));
};
$('web').onclick=()=>{
 const paper=document.implementation.createHTMLDocument(d.title);
 const meta=paper.createElement('meta');meta.name='viewport';meta.content='width=device-width, initial-scale=1';paper.head.append(meta);
 const css=node('style','body{max-width:940px;margin:auto;padding:5vw;font:17px/1.55 system-ui;color:#10263a;overflow-wrap:anywhere}h1{font:normal clamp(34px,6vw,62px) Georgia}svg{max-width:100%;height:auto}summary{cursor:pointer;font-weight:bold;border-top:1px solid #ccd;padding:12px}details p{margin:0 12px 20px}table{width:100%;border-collapse:collapse;table-layout:fixed}td,th{text-align:left;padding:8px;border-bottom:1px solid #ccd}'+(look?'body{background:'+look.bg+';color:'+look.ink+';font-family:'+Look.fonts[look.font].family+'}h1{font-family:inherit;font-weight:'+Look.fonts[look.font].weight+'}summary,td,th{border-color:'+Look.shades(look).rule+'}':''));
 paper.head.append(css);
 const logo=$('brandmark');
 if(!logo.hidden&&logo.naturalWidth){
  const c=node('canvas');c.width=160;c.height=80;const k=Math.min(160/logo.naturalWidth,80/logo.naturalHeight);c.getContext('2d').drawImage(logo,0,0,k*logo.naturalWidth,k*logo.naturalHeight);
  const image=node('img');image.src=c.toDataURL();image.alt='Project logo';paper.body.append(image);
 }
 if($('reportBy').value.trim())paper.body.append(node('p',$('reportBy').value.trim()));
 paper.body.append(node('h1',d.title),node('p',$('intro').textContent));
 if($('reportNote').value.trim())paper.body.append(node('p',$('reportNote').value.trim()));
 if($('scenarioReport').checked&&$('scenarios').open&&!$('applyCase').disabled){
  paper.body.append(node('h2','What if'),node('p',$('outcome').textContent),$('caseTable').cloneNode(true));
 }
 const b=artwork(),words=inWords({compare:original});
 b.text().then(svg=>{
  const graphic=new DOMParser().parseFromString(svg,'image/svg+xml').documentElement;
  graphic.querySelector('desc')?.remove();paper.body.append(graphic);
  if(words){const said=node('p',words);said.id='story-words';paper.body.append(node('h2','In words'),said)}
  paper.body.append(node('h2','Explore each value'));
  d.labels.forEach((l,i)=>{const section=node('details');section.append(node('summary',l+' · '+money(d.values[i])),node('p',note(i)+' Original: '+money(base[i])));paper.body.append(section)});
  paper.body.append(node('h2','Evidence'),node('p',$('proof').textContent.replace('Gold ticks mark original values. Trend connects rows in input order.','')));
  download(new Blob(['<!doctype html><html lang="en"><head><meta charset="utf-8">'+paper.head.innerHTML+'</head><body>'+paper.body.innerHTML+'</body></html>'],{type:'text/html'}),'html');
 });
};
function versions(){
 try{return JSON.parse(localStorage.getItem(storage+'.versions')||'[]').filter(v=>v&&typeof v.date==='string').slice(0,10)}catch{return []}
}
function revisions(){
 const saved=versions();
 $('versions').replaceChildren(...saved.map((v,i)=>new Option(v.date+' · '+v.data.title,i)));
 $('versions').hidden=!saved.length;
}
$('save').onclick=()=>{
 try{
  const revision={date:new Date().toLocaleString('en-GB'),data:{...d,look}};
  localStorage.setItem(storage+'.versions',JSON.stringify([revision,...versions()].slice(0,10)));
  revisions();msg('Saved locally. Up to ten copies are kept per example.');
 }catch{msg('Storage unavailable. Use a project file instead.')}
};
$('restore').onclick=()=>{
 try{const p=versions()[+$('versions').value]?.data||JSON.parse(localStorage.getItem(storage));openProject(p);lookFrom(p)}catch{msg('No readable saved chart for this topic.')}
};
$('forget').onclick=()=>{
 if(!confirm('Delete all saved copies for this topic on this device?'))return;
 try{localStorage.removeItem(storage);localStorage.removeItem(storage+'.versions');revisions();msg('Copies removed.')}catch{msg('Storage unavailable.')}
};
revisions();


document.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>{
 const target=$(b.dataset.open);
 target.open=true;
 if(b.dataset.at){$(b.dataset.at).focus({preventScroll:true});$('look').scrollIntoView({block:'start'});return}
 target.querySelector('summary').focus({preventScroll:true});
 target.scrollIntoView({block:'start'});
});
