// Exercise every control, export and recovery path in the drawing fallback with Chromium at three viewport sizes.
// CHROME_PATH selects a local test executable. STORY_ORIGIN selects the public Worker or a local static server.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
const origin=process.env.STORY_ORIGIN||'http://127.0.0.1:8091';
const routes={
 'fiji-homes':['home','model'],'fiji-3d':['map','model'],'fiji-navigate':['home','plan'],
 village:['village','model'],'vanua-os':['village','layers'],qele:['village','plan'],
 'vanua-grow':['farm','plan'],teitei:['farm','plan'],fijilearn:['home','water'],
 '3d-studio':['village','model'],'dimau-visuals':['home','layers'],'dimau-infographics':['home','layers']
};
const widths=[[390,844],[820,1180],[1440,900]];
async function run(browser,[width,height]){
 const mobile=width<1000;
 const page=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce',serviceWorkers:'block'});
 const errors=[],report=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.setDefaultTimeout(8000);
 const press=async l=>mobile?l.tap():l.click();
 const snap=process.env.SITE_SCREENSHOTS;
 const f=page.frameLocator('#site-frame iframe'),field=id=>f.locator('#'+id);
 const tab=m=>f.locator('[data-mode="'+m+'"]');
 const verify=async (loc,key)=>{const overflow=await loc.evaluate(el=>el.scrollWidth-el.clientWidth);assert.ok(overflow<=1,key+' overflow '+overflow+'px')};
 for(const [topic,[layout,mode]] of Object.entries(routes)){
  const result={topic,width,height};
  try{
   errors.length=0;
   const response=await page.goto(origin+'/stories/?topic='+topic,{waitUntil:'domcontentloaded',timeout:35000});
   assert.ok(response.ok(),'Story response '+response.status());
   await page.locator('#site-panel summary').waitFor({timeout:16000});
   await verify(page.locator('html'),topic);
   assert.equal(await page.locator('#site-frame iframe').count(),0);
   await press(page.locator('#site-panel summary'));
   await field('drawing').locator('svg').first().waitFor({timeout:20000});
   assert.equal(await page.locator('#site-land a').isVisible(),topic==='vanua-os');
   if(topic==='vanua-os'){
    const land=new URL(await page.locator('#site-land a').getAttribute('href'),page.url());
    assert.equal(land.href,origin+'/stories/?topic=qele&tool=site');
   }
   assert.equal(await field('topic').inputValue(),topic==='dimau-infographics'?'create':topic);
   assert.equal(await field('site').inputValue(),layout);
   assert.equal(await tab(mode).getAttribute('aria-pressed'),'true');
   assert.equal(await field('stats').locator('b').count(),3);
   result.title=await field('title').innerText();
   if(snap){await field('drawing').scrollIntoViewIfNeeded();await page.screenshot({path:snap+'/'+width+'-'+topic+'.png'})}
   const modes=layout==='map'?['plan','model','layers','board']:['plan','model','layers','water','section','board'];
   for(const m of modes){
    await press(tab(m));
    assert.equal(await tab(m).getAttribute('aria-pressed'),'true');
    await verify(f.locator('html'),topic+' '+m);
    const box=await field('drawing').boundingBox();
    assert.ok(box.width>200&&box.height>110,'collapsed drawing');
    assert.doesNotMatch(await field('drawing').innerHTML(),/NaN|undefined|Infinity/);
    if(m==='plan'&&layout!=='map'){
     await press(field('brushes').getByRole('button',{name:'Water',exact:true}));
     const before=await field('legend').innerText();
     await press(field('drawing'));
     await field('undo').waitFor();await press(field('undo'));
     assert.equal(await field('legend').innerText(),before);
     await press(field('redo'));assert.notEqual(await field('legend').innerText(),before);
     await press(field('undo'));
    }
    if(m==='model'){
     const angle=await field('angle').inputValue();
     await field('drawing').press('ArrowRight');assert.notEqual(await field('angle').inputValue(),angle);
     if(!mobile){
      const a=await field('angle').inputValue();
      await field('drawing').scrollIntoViewIfNeeded();const r=await field('drawing').boundingBox();
      await page.mouse.move(r.x+r.width*.4,r.y+r.height/2);await page.mouse.down();
      await page.mouse.move(r.x+r.width*.6,r.y+r.height/2,{steps:4});await page.mouse.up();
      assert.notEqual(await field('angle').inputValue(),a,'desktop drag did not rotate the drawing');
     }
    }
    if(m==='layers'){
     const cb=field('legend').locator('input[type=checkbox]').nth(1);
     await press(cb);assert.equal(await cb.isChecked(),false);await press(field('all'));assert.ok(await cb.isChecked());
    }
    if(m==='section'){
     await field('level').fill('12.4');await press(field('setLevel'));assert.match(await field('readPoint').innerText(),/12.4/);
    }
    if(m==='water'){await field('mm').press('Home');await field('stats').getByText('0 L',{exact:true}).first().waitFor();assert.match(await field('drawing').innerText().catch(()=>'' )||await field('drawing').textContent(),/0 L held/)}
   }
   if(layout==='map'){
    await field('radius').press('Home');await field('radiusOut').getByText('10 m',{exact:true}).waitFor();
    assert.ok(Number(await field('stats').locator('b').first().innerText())<84);
    await field('radius').press('End');await field('stats').getByText('84',{exact:true}).first().waitFor();
   }
   if(topic==='fiji-homes'){
    for(const id of ['save','vector','png','obj','movie','chart']){
     const pending=page.waitForEvent('download',{timeout:16000});await press(field(id));const dl=await pending;
     const path=await dl.path();assert.ok(fs.statSync(path).size>90);
     if(id==='chart')assert.equal(JSON.parse(fs.readFileSync(path)).values.reduce((a,b)=>a+b,0),1260);
     if(id==='save')result.saved=path;
    }
    if(result.saved){
     page.once('dialog',d=>d.accept());await field('file').setInputFiles(result.saved);
     await field('status').getByText('File opened here.',{exact:false}).waitFor();delete result.saved;
    }
    await field('file').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{')});
    await field('status').getByText('This file could not be read',{exact:false}).waitFor();
   }
   await press(tab('model'));await press(field('play'));
   await field('play').getByText('Pause',{exact:true}).waitFor();await press(page.locator('#site-panel summary'));
   await press(page.locator('#site-panel summary'));await field('play').getByText('Play turn',{exact:true}).waitFor();
   await verify(page.locator('html'),topic+' guide');assert.deepEqual(errors,[]);
   result.pass=true;result.views=modes.length;
  }catch(e){
   result.error=e.message.slice(0,350);result.errors=errors.slice();
   if(snap)await page.screenshot({path:snap+'/failure-'+width+'-'+topic+'.png'}).catch(()=>{});
  }
  console.log(JSON.stringify(result));report.push(result);
  if(!result.pass&&process.env.FAIL_FAST)break;
 }
 await page.goto(origin+'/stories/?topic=qele&tool=site',{waitUntil:'domcontentloaded',timeout:35000});
 await field('drawing').locator('svg').first().waitFor({timeout:20000});
 assert.equal(await field('topic').inputValue(),'qele');
 assert.equal(await tab('plan').getAttribute('aria-pressed'),'true');
 await page.close();return report;
}
(async()=>{
 const browser=await chromium.launch({args:['--disable-webgl'],executablePath:process.env.CHROME_PATH||undefined});
 try{
  const reports=(await Promise.all(widths.map(size=>run(browser,size)))).flat();
  console.log('Verified '+reports.filter(r=>r.pass).length+' of 36 topic × size pairs on '+origin);
  if(reports.length!==36||reports.some(r=>!r.pass))process.exitCode=1;
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
