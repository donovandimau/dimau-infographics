// Check the public planner end to end. No accounts, external writes or personal files.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs');
const origin=process.env.STORY_ORIGIN||'http://127.0.0.1:8491';
const sizes=[[390,844],[820,1180],[1440,900]];
const topics=['fiji-homes','fiji-3d','fiji-navigate','village','vanua-os','qele','vanua-grow','teitei','fijilearn','3d-studio','dimau-visuals','create'];
const results=['overflow','within 80 m','route','Planting','footprints','Planting','Four trees','route','capacity','elevation','separated','sections'];
async function run(b,[width,height]){
 const mobile=width<1000;
 const p=await b.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile,serviceWorkers:'block',reducedMotion:'reduce'});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(30000);
 const by=id=>p.locator('#'+id),press=loc=>mobile?loc.tap():loc.click(),click=id=>press(by(id));
 const shot=async key=>{if(process.env.SITE_SCREENSHOTS)await p.screenshot({path:process.env.SITE_SCREENSHOTS+'/'+width+'-'+key+'.png'})};
 const clean=async()=>assert.ok(await p.locator('html').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'page overflows on '+width);
 const confirm=()=>p.once('dialog',d=>d.accept());
 const save=async()=>{
  const promise=p.waitForEvent('download');
  await click('save');const dl=await promise;assert.equal(dl.suggestedFilename(),'Dimau-Plan.json');
  return JSON.parse(fs.readFileSync(await dl.path(),'utf8'));
 };
 const open=data=>by('file').setInputFiles({name:'Dimau-Plan.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
 const url=origin+'/stories/site/?topic=fiji-homes';
 try{
  await p.goto(url,{waitUntil:'domcontentloaded',timeout:70000});await by('title').waitFor();
  const first=await save();assert.equal(first.format,'dimau-site-1');
  for(const [index,key] of topics.entries()){
   if(index){p.on('dialog',accept);await by('topic').selectOption(key);p.off('dialog',accept)}
   function accept(d){d.accept()}
   await clean();await click('tryIt');await by('result').waitFor();
   const message=await by('resultText').innerText();assert.ok(message.includes(results[index]),key+' '+message);
   assert.doesNotMatch(message,/NaN|undefined|Infinity/);await clean();
   if(index===0){await shot('garden-experiment');assert.match(message,/4,240 L to 2,000 L/)}
   await click('undoTry');await by('result').waitFor({state:'hidden'});
   if(key==='fiji-3d')assert.equal(await by('radius').inputValue(),'160');
   if(index===0)assert.deepEqual(await save(),first);
  }
  await p.goto(url,{waitUntil:'domcontentloaded',timeout:70000});await by('title').waitFor();
  if(await by('recover').isVisible()){confirm();await click('discard')}
  await click('tryIt');await click('keepTry');await by('draftTools').waitFor();
  await by('pattern').selectOption('Stone');await by('crown').selectOption('Narrow');await by('sun').press('End');
  await by('angle').press('Home');await press(p.locator('[data-mode=water]'));
  await by('mm').press('End');await by('depth').press('Home');
  const saved=await save();
  assert.equal(saved.settings.pattern,'Stone');assert.equal(saved.settings.crown,'Narrow');
  assert.equal(saved.settings.sun,90);assert.equal(saved.settings.angle,-180);assert.equal(saved.settings.mm,200);
  assert.equal(saved.settings.depth,0);assert.equal(saved.settings.mode,'water');assert.notDeepEqual(saved.cells,first.cells);
  await p.reload({waitUntil:'domcontentloaded',timeout:70000});await by('recover').waitFor();await click('resume');
  assert.deepEqual(await save(),saved,'draft retained both design and settings');
  confirm();await click('clearDraft');await by('draftTools').waitFor({state:'hidden'});
  await p.reload({waitUntil:'domcontentloaded',timeout:70000});assert.ok(!await by('recover').isVisible());
  await open(saved);await by('status').getByText('File opened here.',{exact:false}).waitFor();
  assert.deepEqual(await save(),saved,'reopened file differs from download');
  const bad={...saved,settings:{...saved.settings,show:[1],layout:'map'}};
  await open(bad);await by('status').getByText('invalid',{exact:false}).waitFor();
  assert.deepEqual(await save(),saved,'invalid file changed the open plan');
  const legacy={...first};delete legacy.settings;
  await open(legacy);await by('status').getByText('File opened here.',{exact:false}).waitFor();
  assert.deepEqual((await save()).cells,legacy.cells);
  await click('goExport');await clean();await shot('export-options');
  assert.ok(await by('publish').evaluate(el=>el===document.activeElement));
  await click('returnToView');await clean();assert.ok(await by('drawing').evaluate(el=>el===document.activeElement));
  assert.deepEqual(errors,[]);console.log(JSON.stringify({width,height,experiments:topics.length,roundTrip:true,recovery:true,legacy:true,pass:true}));
 }finally{await p.close()}
}
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args:['--disable-webgl']});
 try{
  const outcomes=await Promise.allSettled(sizes.map(size=>run(b,size)));
  const failures=outcomes.filter(o=>o.status==='rejected').map(o=>o.reason);
  if(failures.length)throw new AggregateError(failures,'Planner workflow failed');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
