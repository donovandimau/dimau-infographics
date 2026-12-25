'use strict';
(()=>{
 const canvas=$('frame'),g=canvas.getContext('2d'),timeline=$('seek');
 let snap,script,secs,voice,music,voiceURL,filmURL,mic,recording,animation,job,audio,feeds=[],active=false;
 const tell=text=>$('filmState').textContent=text;
 const duration=()=>secs*snap.values.length;
 function lines(value,x,y,w,size,max=2,color=look?look.ink:'#f1fbff',weight=500){
  g.font=weight+' '+size+'px '+(look?Look.fonts[look.font].family:'system-ui');g.fillStyle=color;let row='',all=[];
  for(const word of value.split(/\s+/)){
   if(row&&g.measureText(row+' '+word).width>w){all.push(row);row=word}else row+=(row?' ':'')+word
  }
  all.push(row);
  all.slice(0,max).forEach((part,i)=>g.fillText(part+(i===max-1&&all.length>max?'…':''),x,y+size*1.22*i,w));
 }
 function sync(reset=false){
  if(active)return;
  if(reset||!snap||JSON.stringify(d)!==JSON.stringify(snap)){
   snap=structuredClone(d);
   $('script').value=d.labels.map((l,i)=>note(i)).join('\n');
  }
  script=$('script').value.split('\n');
  secs=Math.min(20,Math.max(2,+$('pace').value||5));
  [canvas.width,canvas.height]=({wide:[1280,720],square:[960,960],tall:[720,1280]})[$('aspect').value];
  timeline.max=duration();draw(+timeline.value);
  tell(snap.labels.length+' chapters · '+fmt(duration())+' seconds · '+canvas.width+' × '+canvas.height+(look&&Look.sentence(look)?'. '+Look.sentence(look):''))
 }
 function draw(t){
  const w=canvas.width,h=canvas.height,pad=w*.065,wide=w>h;
  const i=Math.min(snap.values.length-1,Math.floor(t/secs)),n=snap.values[i],f=Math.min(1,(t-i*secs)/Math.min(1,secs*.45)),smooth=1-(1-f)**3;
  const own=look&&Look.shades(look);
  let bg=look?.bg;if(!own){bg=g.createRadialGradient(w*(.68+.15*smooth),h*.28,1,w*.7,h*.3,w);bg.addColorStop(0,'#17485a');bg.addColorStop(1,'#041522')}g.fillStyle=bg;g.fillRect(0,0,w,h);
  const accent=(look||(typeof plain==='undefined'?Look.standard:plain)).bar;
  lines(($('studioBrand').value||'Dimau Infographics')+'    /    '+(i+1)+' of '+snap.values.length,pad,h*.091,w*.68,22,1,own?look.ink:accent,700);
  const logo=$('brandmark');
  if(!logo.hidden&&logo.naturalWidth){const k=Math.min(.14*w/logo.naturalWidth,.09*h/logo.naturalHeight);g.drawImage(logo,w-pad-k*logo.naturalWidth,h*.025,logo.naturalWidth*k,logo.naturalHeight*k)}
  lines(snap.title,pad,h*.19,w-2*pad,wide?44:39,2);
  const baseY=wide?h*.47:h*.38;
  lines(snap.labels[i],pad,baseY,wide?w*.41:w-2*pad,wide?38:34,1,own?look.ink:'#ffcf89',650);
  lines(fmt(n)+' '+snap.unit,pad,baseY+(wide?88:68),wide?w*.4:w-2*pad,wide?70:57,1,own?look.ink:'#f5ffff',750);
  const max=Math.max(1,...snap.values),start=Math.max(0,Math.min(i-2,snap.values.length-5)),x=wide?w*.54:pad,y=wide?h*.31:h*.49,bw=w-x-pad;
  for(let j=start;j<Math.min(start+5,snap.values.length);j++){
   const top=y+(j-start)*(wide?58:h*.046);
   lines(snap.labels[j],x,top+17,bw,17,1,own?j===i?look.ink:own.soft:j===i?'white':'#c0d6df');
   g.fillStyle=own?own.field:'#345464';g.fillRect(x,top+25,bw,13);g.fillStyle=j===i?accent:own?own.rest:'#7199ac';
   g.fillRect(x,top+25,bw*snap.values[j]/max*(j===i?smooth:1),13);
  }
  lines(script[i]||snap.labels[i],pad,h*.78,w-2*pad,wide?25:23,wide?3:5);
  lines(snap.source,pad,h*.958,w-2*pad,16,1,own?own.soft:'#b4cddd');
  g.fillStyle=accent;g.fillRect(0,h-7,w*t/duration(),7)
 }
 function stop(cancel=true){
  active=false;cancelAnimationFrame(animation);
  if(job){job.cancel=cancel;if(job.recorder.state!=='inactive')job.recorder.stop();job.stream.getTracks().forEach(t=>t.stop());job=null}
  for(const source of feeds)try{source.stop()}catch{}
  feeds=[];audio?.close().catch(()=>{});audio=null;
  if(cancel)tell('Stopped.');
  for(const id of ['produce','preview','aspect','pace','script','seek','record','rescript','speechFile','bed','muteClip'])$(id).disabled=false
 }
 async function play(exporting){
  if(active||mic)return;
  sync();if(duration()>600&&exporting)return tell('For export choose a shorter pace or a project under ten minutes.');
  if(exporting&&(!window.MediaRecorder||!canvas.captureStream))return tell('Recording is unavailable. Use the MP4 or GIF chart export instead.');
  active=true;
  for(const id of ['produce','preview','aspect','pace','script','seek','record','rescript','speechFile','bed','muteClip'])$(id).disabled=true;
  try{
   const begin=exporting||+timeline.value>=duration()?0:+timeline.value;
   let destination;
   if(voice||music){
    const ac=audio=new AudioContext();tell('Starting audio…');await Promise.race([ac.resume(),new Promise((_,reject)=>setTimeout(()=>reject(Error('Audio did not start. Allow playback or remove the audio tracks and retry.')),4000))]);
    if(!active||audio!==ac)return;
    destination=exporting?ac.createMediaStreamDestination():ac.destination;
    for(const [file,vol,loop] of [[voice,1,false],[music,+$('volume').value,true]]){
     if(!file)continue;
     if(file.size>35000000)throw Error('Use audio files smaller than 35 MB.');
     const buffer=await ac.decodeAudioData(await file.arrayBuffer());
     if(!active||audio!==ac)return;
     if(!loop&&begin>=buffer.duration)continue;
     const src=ac.createBufferSource(),gain=ac.createGain();src.buffer=buffer;src.loop=loop;gain.gain.value=vol;src.connect(gain).connect(destination);feeds.push(src)
    }
   }
   if(exporting){
    const stream=canvas.captureStream(24);if(destination)stream.addTrack(destination.stream.getAudioTracks()[0]);
    const mimeType=['video/mp4','video/webm;codecs=vp8,opus','video/webm'].find(type=>MediaRecorder.isTypeSupported(type));
    if(!mimeType){stream.getTracks().forEach(t=>t.stop());throw Error('This browser cannot encode a film.')}
    const recorder=new MediaRecorder(stream,{mimeType}),parts=[],state=job={stream,recorder,cancel:false};
    recorder.ondataavailable=e=>{if(e.data.size)parts.push(e.data)};
    recorder.onerror=()=>{stop();tell('Recording failed. Check codec support.')};
    recorder.onstop=()=>{
     if(state.cancel)return;
     if(!parts.length)return tell('No frames recorded. Try a different browser.');
     if(filmURL)URL.revokeObjectURL(filmURL);
     filmURL=URL.createObjectURL(new Blob(parts,{type:mimeType}));$('moviePreview').src=filmURL;
     $('filmSave').href=filmURL;$('filmSave').download='dimau-film.'+(mimeType.includes('mp4')?'mp4':'webm');
     $('moviePreview').hidden=$('filmSave').hidden=false;tell('Film ready. Check playback before saving.')
    };
    recorder.start()
   }
   for(const src of feeds)src.start(0,begin%src.buffer.duration);
   const start=performance.now();
   function tick(now){
    if(!active)return;
    const t=Math.min(duration(),begin+Math.max(0,now-start)/1000);timeline.value=t;draw(t);
    tell((exporting?'Recording':'Playing')+' · '+Math.floor(t)+' / '+duration()+' s');
    if(t>=duration()){stop(false);tell(exporting?'Finishing…':'Preview finished.');return}
    animation=requestAnimationFrame(tick)
   }
   tick(start)
  }catch(e){stop();tell(e.message)}
 }
 function setVoice(file){
  voice=file;if(voiceURL)URL.revokeObjectURL(voiceURL);
  $('listen').hidden=!file;$('listen').removeAttribute('src');
  if(file){voiceURL=URL.createObjectURL(file);$('listen').src=voiceURL}
 }
 $('speechFile').onchange=e=>setVoice(e.target.files[0]);$('bed').onchange=e=>music=e.target.files[0];
 $('muteClip').onclick=()=>{setVoice(null);$('speechFile').value=''};
 $('record').onclick=async()=>{
  if(mic){if(mic.state==='recording')mic.stop();return}
  if(recording||active)return;
  recording=true;let stream;
  try{
   stream=await navigator.mediaDevices.getUserMedia({audio:true});
   if(!$('film').open||document.hidden||active){stream.getTracks().forEach(t=>t.stop());return}
   const chunks=[],rec=mic=new MediaRecorder(stream);
   const timeout=setTimeout(()=>{if(rec.state==='recording')rec.stop()},600000);
   rec.ondataavailable=e=>chunks.push(e.data);
   rec.onstop=()=>{clearTimeout(timeout);stream.getTracks().forEach(t=>t.stop());mic=null;$('record').textContent='Record my voice';setVoice(new Blob(chunks,{type:rec.mimeType}));tell('Narration ready for preview.')};
   rec.start();$('record').textContent='Stop recording';tell('Recording your voice · ten minute limit.')
  }catch{stream?.getTracks().forEach(t=>t.stop());mic=null;tell('Microphone unavailable. Choose an existing audio file instead.')}finally{recording=false}
 };
 function halt(){if(mic?.state==='recording')mic.stop();if(active)stop()}
 window.addEventListener('chartupdate',()=>{if($('film').open&&snap&&!active)draw(+timeline.value)});
 $('film').ontoggle=()=>{if($('film').open)sync();else halt()};
 for(const id of ['aspect','pace','studioBrand','script'])$(id).onchange=()=>sync();
 timeline.oninput=()=>draw(+timeline.value);$('rescript').onclick=()=>sync(true);
 $('preview').onclick=()=>play(false);$('produce').onclick=()=>play(true);$('halt').onclick=halt;
 $('subtitles').onclick=()=>{
  if(active)return;sync();
  const stamp=n=>new Date(n*1000).toISOString().slice(11,23);
  const cues=snap.labels.map((l,i)=>stamp(i*secs)+' --> '+stamp((i+1)*secs)+'\n'+(script[i]||l).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;'));
  download(new Blob(['WEBVTT\n\n'+cues.join('\n\n')+'\n'],{type:'text/vtt'}),'vtt')
 };
 window.addEventListener('pagehide',halt);document.addEventListener('visibilitychange',()=>{if(document.hidden)halt()});
})();
