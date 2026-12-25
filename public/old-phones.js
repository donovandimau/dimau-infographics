/* Fill-ins for older phones, mainly iPhones before iOS 15.4: pop-ups (<dialog>), Array.at, Object.hasOwn,
   structuredClone, crypto.randomUUID and AbortSignal.timeout. Loaded first on every page. Same file in
   every Dimau app; first written for dimau-3d-studio. Each part does nothing
   when the browser already has the feature. Written in plain ES2015 so the phones that need it can read it. */
(function(){
 'use strict';
 function define(target,name,value){if(target&&typeof target[name]!=='function')Object.defineProperty(target,name,{value:value,writable:true,configurable:true});}

 function at(index){var i=Math.trunc(index)||0;if(i<0)i+=this.length;return i<0||i>=this.length?undefined:this[i];}
 define(Array.prototype,'at',at);
 define(Object.getPrototypeOf(Uint8Array.prototype),'at',at);
 define(String.prototype,'at',function(index){var text=String(this),i=Math.trunc(index)||0;if(i<0)i+=text.length;return i<0||i>=text.length?undefined:text.charAt(i);});
 define(Object,'hasOwn',function(object,key){return Object.prototype.hasOwnProperty.call(object,key);});

 if(window.crypto&&crypto.getRandomValues)define(crypto,'randomUUID',function(){
  var b=crypto.getRandomValues(new Uint8Array(16));b[6]=b[6]&15|64;b[8]=b[8]&63|128;
  var hex=Array.prototype.map.call(b,function(n){return(n+256).toString(16).slice(1);}).join('');
  return hex.slice(0,8)+'-'+hex.slice(8,12)+'-'+hex.slice(12,16)+'-'+hex.slice(16,20)+'-'+hex.slice(20);
 });

 if(window.AbortSignal&&window.AbortController)define(AbortSignal,'timeout',function(ms){
  var controller=new AbortController();setTimeout(function(){controller.abort(new DOMException('The operation timed out.','TimeoutError'));},ms);return controller.signal;
 });

 // Files and images cannot change, so they are shared, not copied.
 define(window,'structuredClone',function(value){
  var seen=new Map();
  return (function copy(v){
   function keep(target,k){Object.defineProperty(target,k,{value:copy(v[k]),writable:true,enumerable:true,configurable:true});}
   if(typeof v==='function'||typeof v==='symbol')throw new DOMException('This value could not be cloned.','DataCloneError');
   if(v===null||typeof v!=='object')return v;
   if(seen.has(v))return seen.get(v);
   var out;
   if(Array.isArray(v)){out=new Array(v.length);seen.set(v,out);Object.keys(v).forEach(function(k){keep(out,k);});return out;}
   if(v instanceof Date)out=new Date(v.getTime());
   else if(v instanceof RegExp)out=new RegExp(v.source,v.flags);
   else if(v instanceof ArrayBuffer)out=v.slice(0);
   else if(ArrayBuffer.isView(v)){var buffer=copy(v.buffer);out=new v.constructor(buffer,v.byteOffset,v instanceof DataView?v.byteLength:v.length);}
   else if(v instanceof Map){out=new Map();seen.set(v,out);v.forEach(function(item,key){out.set(copy(key),copy(item));});return out;}
   else if(v instanceof Set){out=new Set();seen.set(v,out);v.forEach(function(item){out.add(copy(item));});return out;}
   else if(window.Blob&&v instanceof Blob||window.ImageBitmap&&v instanceof ImageBitmap)out=v;
   else if(v instanceof Error){out=new Error(v.message);out.name=v.name;seen.set(v,out);if(Object.prototype.hasOwnProperty.call(v,'cause'))Object.defineProperty(out,'cause',{value:copy(v.cause),writable:true,configurable:true});}
   else if(Object.prototype.toString.call(v)!=='[object Object]')throw new DOMException('This value could not be cloned.','DataCloneError');
   else{out={};seen.set(v,out);Object.keys(v).forEach(function(k){keep(out,k);});return out;}
   seen.set(v,out);return out;
  })(value);
 });

 // With data-styled on the script tag, the page's own stylesheet holds the pop-up rules (React pages, strict security policy). A copy built into a module counts too.
 var styled=!document.currentScript||document.currentScript.hasAttribute('data-styled');
 var sample=document.createElement('dialog');
 if(typeof sample.showModal==='function')return;

 // The browser's own look for a pop-up. :where() keeps it weaker than every page rule.
 var CSS=':where(dialog){position:absolute;left:0;right:0;width:-webkit-fit-content;width:fit-content;height:-webkit-fit-content;height:fit-content;margin:auto;padding:1em;border:solid;background:#fff;color:#000}'+
  'dialog:not([open]){display:none!important}'+
  ':where(dialog[data-modal]){top:0;bottom:0;overflow:auto;max-width:calc(100% - 2em - 6px);max-height:calc(100vh - 2em - 6px)}'+
  'dialog[data-modal]{position:fixed!important}';
 var proto=Object.getPrototypeOf(sample),opened=[],pressed=null;
 function isDialog(el){return el&&el.localName==='dialog';}
 function addStyle(root){
  if(styled&&root===document)return;
  var home=root===document?document.head:root;
  if(!home||home.querySelector('style[data-old-phones]'))return;
  var style=document.createElement('style');style.setAttribute('data-old-phones','');style.textContent=CSS;home.insertBefore(style,home.firstChild);
 }
 addStyle(document);
 // Phones without <dialog> also lack its onclose and oncancel properties, so call those by hand.
 function send(el,name,cancelable){
  var event=new Event(name,{cancelable:!!cancelable}),allowed=el.dispatchEvent(event),handler=el['on'+name];
  if(!('on'+name in HTMLElement.prototype)&&typeof handler==='function'&&handler.call(el,event)===false&&cancelable)event.preventDefault();
  return allowed&&!event.defaultPrevented;
 }
 // A pop-up taken off the page, or hidden by removing its open attribute, must not leave its shade behind.
 function tidy(){opened.slice().forEach(function(entry){if(!entry.el.isConnected||!entry.el.hasAttribute('open'))drop(entry);});}
 var watcher=new MutationObserver(tidy);
 function watch(root){watcher.observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:['open']});}
 function top(){tidy();return opened[opened.length-1];}
 function drop(entry){opened.splice(opened.indexOf(entry),1);entry.shade.remove();entry.el.removeAttribute('data-modal');entry.el.removeAttribute('aria-modal');entry.el.style.zIndex=entry.zIndex;if(!opened.length)watcher.disconnect();}
 function stops(el){
  return Array.prototype.filter.call(el.querySelectorAll('a[href],button,input,select,textarea,summary,[tabindex]'),function(item){return !item.disabled&&item.tabIndex>=0&&item.getClientRects().length;});
 }
 function active(el){var root=el.getRootNode();return root.activeElement||document.activeElement;}
 function cancel(entry){if(send(entry.el,'cancel',true))entry.el.close();}
 function method(name,value){Object.defineProperty(proto,name,{value:value,writable:true,configurable:true});}

 if(!('open' in sample))Object.defineProperty(proto,'open',{configurable:true,
  get:function(){return isDialog(this)?this.hasAttribute('open'):undefined;},
  set:function(on){if(!isDialog(this))Object.defineProperty(this,'open',{value:on,writable:true,enumerable:true,configurable:true});else if(on)this.setAttribute('open','');else this.removeAttribute('open');}});
 method('show',function(){addStyle(this.getRootNode());this.setAttribute('data-shown','');this.setAttribute('open','');});
 method('showModal',function(){
  tidy();
  if(this.hasAttribute('open')&&this.hasAttribute('data-modal'))return;
  if(this.hasAttribute('open'))throw new DOMException('This pop-up is already open.','InvalidStateError');
  if(!this.isConnected)throw new DOMException('This pop-up is not on the page.','InvalidStateError');
  if(this.returnValue===undefined)this.returnValue='';
  var el=this,under=top(),level=under?under.level+2:2147483000,shade=document.createElement('div');
  addStyle(el.getRootNode());
  shade.setAttribute('data-old-phones-shade','');
  shade.style.cssText='position:fixed;top:0;right:0;bottom:0;left:0;margin:0;background:rgba(6,20,32,.6);z-index:'+level;
  el.parentNode.insertBefore(shade,el);
  opened.push({el:el,level:level,shade:shade,zIndex:el.style.zIndex,back:active(el)});
  el.style.zIndex=level+1;el.setAttribute('role',el.getAttribute('role')||'dialog');el.setAttribute('aria-modal','true');
  el.setAttribute('data-modal','');el.setAttribute('open','');
  watch(document);if(el.getRootNode()!==document)watch(el.getRootNode());
  var first=el.querySelector('[autofocus]')||stops(el)[0];
  if(!first){if(!el.hasAttribute('tabindex'))el.setAttribute('tabindex','-1');first=el;}
  first.focus();
 });
 method('close',function(value){
  if(!this.hasAttribute('open'))return;
  var el=this,entry=opened.filter(function(item){return item.el===el;})[0];
  if(value!==undefined)el.returnValue=String(value);
  el.removeAttribute('open');el.removeAttribute('data-shown');
  if(entry){drop(entry);if(entry.back&&entry.back.isConnected&&entry.back.focus)entry.back.focus({preventScroll:true});}
  setTimeout(function(){send(el,'close');},0);
 });

 // Enter in a text field also clicks the form's send button, so this is always the button that sent the form.
 document.addEventListener('click',function(event){
  var button=event.target.closest&&event.target.closest('button,input');
  pressed=button&&button.form&&/^(submit|image)$/.test(button.type)?button:null;
 },true);
 document.addEventListener('submit',function(event){
  var form=event.target,button=pressed;pressed=null;
  if(event.defaultPrevented||!/^dialog$/i.test(form.getAttribute('method')||''))return;
  event.preventDefault(); // never leave the page, even when the form is not in a pop-up
  var dialog=form.closest('dialog');if(dialog)dialog.close(button&&button.form===form&&button.hasAttribute('value')?button.value:undefined);
 });
 // Escape closes the top pop-up even when the page stops the key from travelling, unless the page handled it itself.
 window.addEventListener('keydown',function(event){
  var entry=top();if(!entry||event.key!=='Escape')return;
  setTimeout(function(){if(!event.defaultPrevented&&top()===entry)cancel(entry);},0);
 },true);
 document.addEventListener('keydown',function(event){
  var entry=top();if(!entry||event.defaultPrevented||event.key!=='Tab')return;
  var list=stops(entry.el),now=active(entry.el),i=list.indexOf(now);
  if(!list.length){event.preventDefault();return;}
  if(i<0||(event.shiftKey?i===0:i===list.length-1)){event.preventDefault();list[event.shiftKey?list.length-1:0].focus();}
 });
})();
