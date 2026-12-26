/* Add a site exercise only to a matching Story studio route. */
(function(){
 'use strict';
 const link=document.getElementById('site-study'),layout=document.getElementById('layout');
 const panel=document.getElementById('site-panel'),host=document.getElementById('site-frame');
 if(!panel||!host||!link||!layout||typeof kind==='undefined')return;
 const names={
  'fiji-homes':'Try a house and garden plan',
  'fiji-3d':'Explore the buildings around Saunaka Village Community Hall',
  'fiji-navigate':'Join two entrances with a path',
  'fijilearn':'Try a rain garden experiment',
  'village':'Design a village space',
  'vanua-os':'Review a village layout in layers',
  'qele':'Compare land uses on a practice plot',
  'vanua-grow':'Lay out growing beds',
  'teitei':'Plan a path between growing beds',
  '3d-studio':'Animate a site model',
  'dimau-visuals':'Create an editable site diagram',
  'create':'Build a site presentation board'
 };
 if(!Object.prototype.hasOwnProperty.call(names,kind))return;
 document.getElementById('site-label').textContent=names[kind];
 link.href='./site/?topic='+encodeURIComponent(kind);
 const land=document.getElementById('site-land');
 if(land)land.hidden=kind!=='vanua-os';
 let frame;
 const update=()=>{
  panel.hidden=layout.classList.contains('quiz')||typeof project!=='undefined'&&project;
  if(panel.hidden||!panel.open){
   if(frame&&frame.contentWindow)frame.contentWindow.postMessage('dimau-site-pause',window.location.origin);
   return;
  }
  if(frame)return;
  frame=document.createElement('iframe');
  frame.title=names[kind];
  frame.referrerPolicy='no-referrer';
  frame.style.cssText='display:block;width:100%;height:80vh;min-height:420px;border:0;border-radius:12px;background:#edf2ef';
  frame.src=link.href;
  host.appendChild(frame);
 };
 panel.addEventListener('toggle',()=>{
  update();
  const summary=panel.firstElementChild;
  if(!summary)return;
  if(panel.open)summary.setAttribute('aria-label','Back to Story studio');
  else summary.removeAttribute('aria-label');
 });
 if(typeof params!=='undefined'&&params.get('tool')==='site')panel.open=true;
 window.addEventListener('chartupdate',update);
 new MutationObserver(update).observe(layout,{attributes:true,attributeFilter:['class']});
 update();
})();
