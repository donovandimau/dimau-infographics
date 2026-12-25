'use strict';
// Local inference only. Neither the original nor the extracted text is sent to a service.
async function readScan(source) {
 const vendor = new URL('/stories/vendor/',location.href).href;
 if(!window.Tesseract)await new Promise((ok,fail)=>{
  const lib=node('script');lib.src=vendor+'tesseract.min.js';lib.onload=ok;
  lib.onerror=()=>fail(Error('The local reader could not load. Check the connection.'));document.head.append(lib);
 });
 const worker=await Tesseract.createWorker('eng',1,{
  workerPath:vendor+'worker.min.js',workerBlobURL:false,corePath:vendor+'tesseract-core-lstm.js',
  langPath:vendor.slice(0,-1),cacheMethod:'none',gzip:true,logger:progress=>{
   if(progress.status==='recognizing text')$('scanNote').textContent='Reading on this device · '+Math.round(progress.progress*100)+'%';
  }
 });
 try{return (await worker.recognize(source)).data.text}finally{await worker.terminate()}
}
function getPairs(text){
 const pairs=[],skipped=[];
 for(const row of text.split(/\r?\n/)){
  const line=row.trim();if(!line)continue;
  const m=line.match(/^(.+?)\s+(?:(?:FJ|US)?[$£€]\s*)?((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?)$/i);
  if(!m||m[1].length>60||/^(?:sub\s*total|total|balance|amount due|grand total)\b/i.test(m[1])||+m[2].replaceAll(',','')>1e9)skipped.push(line);
  else pairs.push(m[1].replaceAll('\t',' ')+'\t'+m[2].replaceAll(',',''));
 }
 return {pairs,skipped}
}
const PHOTO_INSTEAD='Take a photo or a screenshot of the page and choose that here instead.';
// The PDF reader walks through a stream with "for await", which Chrome before 124 and many iPhones cannot do by themselves.
function walkStreams(){
 const streams=window.ReadableStream&&ReadableStream.prototype;
 if(!streams||streams[Symbol.asyncIterator])return;
 Object.defineProperty(streams,Symbol.asyncIterator,{configurable:true,writable:true,value:async function*(){
  const reader=this.getReader();let over=false;
  try{for(;;){
   const part=await reader.read().catch(e=>{over=true;throw e});
   if(part.done){over=true;return}
   yield part.value
  }}finally{if(!over)await reader.cancel();reader.releaseLock()}
 }})
}
// A browser never asks again for a script it could not load, so each new try has its own address.
let pdfTry='';
const pdfLost=()=>{pdfTry='?try='+Date.now();return Error('The PDF reader could not load. Check the connection and press Read this page again.')};
async function openPdfReader(){
 walkStreams();
 try{return await import('./vendor/pdf.min.mjs'+pdfTry)}
 catch(e){throw e instanceof SyntaxError?Error('This browser is too old to read a PDF. '+PHOTO_INSTEAD):pdfLost()}
}
async function pdfText(file,pageNumber){
 const pdf=await openPdfReader();
 pdf.GlobalWorkerOptions.workerSrc='/stories/vendor/pdf.worker.min.mjs'+pdfTry;
 const job=pdf.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false,disableFontFace:true,maxImageSize:16000000,stopAtErrors:true});
 try{
  const doc=await job.promise;
  $('pageNumber').max=doc.numPages;$('pages').textContent='of '+doc.numPages;
  if(pageNumber>doc.numPages)throw Error('Choose a page within this PDF.');
  const page=await doc.getPage(pageNumber);
  const words=(await page.getTextContent()).items.filter(x=>x.str?.trim());
  if(words.length){
   const lines=[];
   for(const w of words){
    const y=w.transform[5];
    let line=lines.find(l=>Math.abs(l.y-y)<2);
    if(!line){line={y,parts:[]};lines.push(line)}
    line.parts.push(w);
   }
   return lines.sort((a,b)=>b.y-a.y).map(l=>l.parts.sort((a,b)=>a.transform[4]-b.transform[4]).map(w=>w.str.trim()).join(' ')).join('\n')
  }
  const first=page.getViewport({scale:1});
  const view=page.getViewport({scale:Math.min(3,2400/Math.max(first.width,first.height))});
  const canvas=node('canvas');canvas.width=Math.ceil(view.width);canvas.height=Math.ceil(view.height);
  await page.render({canvasContext:canvas.getContext('2d'),viewport:view}).promise;
  return await readScan(canvas)
 }catch(e){
  if(/^Setting up fake worker failed/.test(e?.message))throw pdfLost();
  // A person cannot use the reader's own fault text, so say what to do instead and keep the fault as the cause.
  throw /^(Type|Reference)Error$/.test(e?.name)?Error('Something went wrong inside the PDF reader. '+PHOTO_INSTEAD,{cause:e}):e
 }finally{await job.destroy()}
}
async function inspectDocument(){
 const file=$('photo').files[0],num=+$('pageNumber').value;
 if(!file)return msg('Choose an image or PDF first.');
 if(file.size>15000000)return msg('Choose a file no larger than 15 MB.');
 $('extract').disabled=true;$('photo').disabled=true;$('review').hidden=true;
 $('scanNote').textContent='Reading one page on this device…';
 try{
  if(!Number.isInteger(num)||num<1)throw Error('Choose a positive page number.');
  let text;
  if(file.type==='application/pdf')text=await pdfText(file,num);
  else{
   await $('scan').decode();
   if($('scan').naturalWidth*$('scan').naturalHeight>18000000)throw Error('Use an image under 18 megapixels.');
   text=await readScan($('scan'));
  }
  if(text.length>70000)throw Error('Select a shorter page.');
  const {pairs,skipped}=getPairs(text);
  $('draftRows').value=pairs.join('\n');$('excluded').textContent=skipped.join('\n');
  $('scanNote').textContent=pairs.length+' candidate rows · '+skipped.length+' lines excluded. Check for taxes, repeated labels, errors and double counting.';
  $('review').hidden=false;
 }catch(e){$('scanNote').textContent='Unable to read the document. '+(e.message||'Try a smaller, clear image.')}
 finally{$('extract').disabled=false;$('photo').disabled=false}
}
$('photo').onchange=()=>{
 const file=$('photo').files[0],pdf=file?.type==='application/pdf',img=$('scan');
 if(img.src)URL.revokeObjectURL(img.src);
 $('pagePick').hidden=!pdf;$('review').hidden=true;$('scanNote').textContent='';$('pageNumber').value=1;$('pages').textContent='';
 $('pageNumber').removeAttribute('max');img.hidden=true;$('draftRows').value='';$('excluded').textContent='';
 if(file&&file.size<=15000000&&/^image\/(png|jpeg|webp)$/.test(file.type)){img.src=URL.createObjectURL(file);img.hidden=false}
};
$('extract').onclick=inspectDocument;
$('transfer').onclick=()=>{
 $('rows').value=$('draftRows').value;$('source').value='Local document • check figures against the original';$('unit').value='units';$('name').value='Document comparison';
 $('rows').focus();msg('Review the label, unit and source, then draw the chart.');
};
