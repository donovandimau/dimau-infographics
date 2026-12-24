'use strict';
(()=>{
 let pc,channel,pending,baseline;
 function packet(){return {format:'dimau-review-1',author:$('author').value.trim(),note:$('comment').value.trim(),data:structuredClone(d)}}
 function file(value,name){
  const url=URL.createObjectURL(new Blob([JSON.stringify(value)],{type:'application/json'})),a=node('a');
  a.href=url;a.download='dimau-'+name+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000)
 }
 const status=text=>$('roomState').textContent=text;
 function close(){
  const old=channel;channel=null;old?.close();pc?.close();pc=null;$('sendChart').disabled=true;status('Disconnected')
 }
 function log(action){$('actions').prepend(node('li',new Date().toLocaleString('en-GB')+' · '+action))}
 function clear(){
  pending=null;$('differences').replaceChildren();$('reject').disabled=$('accept').disabled=true;$('incoming').textContent='No pending edits.'
 }
 function stage(value){
  if(pending)throw Error('Accept or discard the current review first.');
  if(value?.format!=='dimau-review-1'||typeof value.author!=='string'||value.author.length>60||typeof value.note!=='string'||value.note.length>600)throw Error('Invalid review file.');
  const edit=validate(value.data);
  baseline=JSON.stringify(d);
  const compatible=d.unit===edit.unit&&JSON.stringify(d.labels)===JSON.stringify(edit.labels)&&d.title===edit.title;
  pending={...value,data:edit,compatible};
  $('incoming').textContent=(value.author||'Guest')+' · '+edit.title+' · '+edit.unit+' · '+(value.note||'No note')+' · Source: '+edit.source;
  const box=$('differences');box.replaceChildren();
  if(!compatible)box.append(node('p','Different title, labels or unit. Applying replaces all rows in this tab.'));
  edit.labels.forEach((l,i)=>{
   if(compatible&&d.values[i]===edit.values[i])return;
   const row=node('label'),check=node('input');check.type='checkbox';check.value=i;check.checked=true;check.disabled=!compatible;
   row.append(check,' '+l+' · '+(compatible?fmt(d.values[i])+' → ':'')+fmt(edit.values[i]));box.append(row);
  });
  $('accept').disabled=false;$('reject').disabled=false;$('room').open=true;
  $('accept').textContent=compatible?(box.children.length?'Apply selected edits':'Acknowledge note'):'Replace current chart';
 }
 $('accept').onclick=()=>{
  if(!pending)return;
  if(JSON.stringify(d)!==baseline)return msg('The chart changed during review. Discard and reopen the review to compare again.');
  const {author,note,compatible,data}=pending;
  const checks=[...$('differences').querySelectorAll('input:checked')];
  if(!compatible&&!confirm('Replace all rows with this project? Unsaved edits will be lost.'))return;
  if(!compatible||checks.length){
   const next=structuredClone(data);
   if(compatible){next.values=d.values.slice();for(const c of checks)next.values[+c.value]=data.values[+c.value];next.source=('Reviewed copy · '+d.source).slice(0,160)}
   openProject(next);
  }
  log('Accepted '+checks.length+' rows · '+(author||'Guest')+' · '+note);clear()
 };
 $('reject').onclick=()=>{log('Discarded review');clear()};
 $('handoff').onclick=()=>{file(packet(),'review');log('Exported '+d.title)};
 async function read(input){
  const f=input.files[0];input.value='';
  if(!f||f.size>64000)throw Error('Select a Dimau file up to 64 KB.');
  return JSON.parse(await f.text())
 }
 $('reviewFile').onchange=async e=>{try{stage(await read(e.target))}catch(error){msg(error.message)}};
 let room;
 const tabStatus=text=>$('tabStatus').textContent=text;
 function leave(){
  room?.close();room=null;
  $('postTabs').disabled=$('leaveTabs').disabled=true;
  $('roomCode').readOnly=false;$('roomCode').value='';tabStatus('No room open.')
 }
 function connectTabs(code){
  if(!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(code))return tabStatus('Enter the complete code from the first tab.');
  if(!window.BroadcastChannel)return tabStatus('Local rooms are unavailable. Exchange a review file instead.');
  leave();
  try{
   const active=room=new BroadcastChannel('dimau.story.review.'+code.toLowerCase());
   active.onmessage=e=>{
    if(active!==room)return;
    if(e.data==='hello'){active.postMessage('ready');tabStatus('Another tab joined. Send a chart when ready.');return}
    if(e.data==='ready'){tabStatus('Connected to another tab.');return}
    try{stage(e.data);tabStatus('Received a review. Check the changes before applying.')}catch(error){tabStatus(error.message)}
   };
   $('roomCode').value=code;$('roomCode').readOnly=true;
   $('postTabs').disabled=$('leaveTabs').disabled=false;
   tabStatus('Room open. Waiting for another tab.');active.postMessage('hello');
  }catch{leave();tabStatus('Unable to open this room. Use a review file instead.')}
 }
 $('startTabs').onclick=()=>{if(window.crypto?.randomUUID)connectTabs(crypto.randomUUID());else tabStatus('A secure browser context is required.')};
 $('joinTabs').onclick=()=>connectTabs($('roomCode').value.trim());
 $('leaveTabs').onclick=leave;
 $('postTabs').onclick=()=>{if(!room)return;room.postMessage(packet());log('Shared in local room · '+d.title);tabStatus('Broadcast to the room. Ask the reviewer to confirm receipt.')};
 window.addEventListener('pagehide',leave);
 function bind(c){
  if(channel){c.close();return}
  channel=c;
  c.onopen=()=>{if(channel===c){status('Connected. Nothing is shared until you send a chart.');$('sendChart').disabled=false}};
  c.onclose=()=>{if(channel===c)close()};
  c.onmessage=e=>{
   if(c!==channel)return;
   try{if(typeof e.data!=='string'||e.data.length>64000)throw Error('Message rejected.');stage(JSON.parse(e.data))}catch(error){status(error.message)}
  }
 }
 function begin(){
  close();
  if(!window.RTCPeerConnection)throw Error('Direct connections unavailable. Exchange review files instead.');
  const active=pc=new RTCPeerConnection({iceServers:[]});
  active.ondatachannel=e=>{if(pc===active&&e.channel.label==='review')bind(e.channel);else e.channel.close()};
  active.onconnectionstatechange=()=>{if(pc===active&&['failed','disconnected','closed'].includes(active.connectionState)){close();status('Connection ended. Use a new invitation or a file.')}};
  return active
 }
 async function signal(active,type){
  status('Preparing connection file…');
  await active.setLocalDescription(type==='offer'?await active.createOffer():await active.createAnswer());
  if(active.iceGatheringState!=='complete')await new Promise(ok=>{const timer=setTimeout(ok,6500);active.onicegatheringstatechange=()=>{if(active.iceGatheringState==='complete'){clearTimeout(timer);ok()}}});
  if(active!==pc)return;
  file({format:'dimau-pair-1',type,sdp:active.localDescription.sdp},type);
  status(type==='offer'?'Invitation saved. Open the guest reply here.':'Reply saved. Return it to the host.')
 }
 $('invite').onclick=async()=>{try{const active=begin();bind(active.createDataChannel('review'));await signal(active,'offer')}catch(e){close();status(e.message)}};
 $('pairFile').onchange=async e=>{
  try{
   const info=await read(e.target);
   if(info.format!=='dimau-pair-1'||!['offer','answer'].includes(info.type)||typeof info.sdp!=='string'||/m=(audio|video)/.test(info.sdp))throw Error('Invalid connection file.');
   const active=info.type==='offer'?begin():pc;
   if(!active)throw Error('Create an invitation in this tab first.');
   await active.setRemoteDescription({type:info.type,sdp:info.sdp});
   if(info.type==='offer')await signal(active,'answer')
  }catch(error){status(error.message)}
 };
 $('sendChart').onclick=()=>{try{channel.send(JSON.stringify(packet()));log('Sent '+d.title)}catch{status('Unable to send. Check the connection.')}};
 $('disconnect').onclick=close;window.addEventListener('pagehide',close)
})();
