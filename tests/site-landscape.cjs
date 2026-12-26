// Run against the real public directory, or point STORY_ORIGIN at a deployment.
// Exercises all twelve entry points. A successful canvas draw is mandatory.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
const origin=process.env.STORY_ORIGIN||'http://127.0.0.1:8491';
const topics={'fiji-homes':'home','fiji-3d':'map',village:'village','vanua-grow':'farm',
 'fiji-navigate':'home','vanua-os':'village',qele:'village',teitei:'farm',fijilearn:'home',
 '3d-studio':'village','dimau-visuals':'home','dimau-infographics':'home'};
const sizes=[[390,844],[820,1180],[1440,900]];
// Inspect pixels from the visible viewport. An allocated canvas or a loading still is insufficient.
async function renderedView(p,canvas,rect,path){
 const image=await p.screenshot({path,timeout:90000,animations:'disabled'});
 assert.equal(await canvas.evaluate(el=>getComputedStyle(el).opacity),'1');
 const data=await p.evaluate(async({src,rect})=>{
  const pixels=Uint8Array.from(atob(src),c=>c.charCodeAt(0));
  const bitmap=await createImageBitmap(new Blob([pixels],{type:'image/png'}));
  const sample=document.createElement('canvas');sample.width=64;sample.height=40;
  const ctx=sample.getContext('2d');
  const scale=bitmap.width/window.innerWidth;
  const top=Math.max(0,rect.y+rect.height*.10);
  const bottom=Math.min(innerHeight,rect.y+rect.height*.76);
  if(bottom-top<90)throw Error('Scene does not fit the viewport');
  ctx.drawImage(bitmap,(rect.x+rect.width*.09)*scale,top*scale,rect.width*.82*scale,(bottom-top)*scale,0,0,64,40);
  bitmap.close();
  const a=ctx.getImageData(0,0,64,40).data,tones=new Set();
  let dark=0,light=0;
  for(let i=0;i<a.length;i+=4){
   const y=.2126*a[i]+.7152*a[i+1]+.0722*a[i+2];
   if(y<110)dark++;if(y>115)light++;
   tones.add((a[i]>>4)*256+(a[i+1]>>4)*16+(a[i+2]>>4));
  }
  return {tones:tones.size,dark,light};
 },{src:image.toString('base64'),rect});
 assert.ok(data.tones>=18&&data.light>=8&&data.dark>=8,'Blank, obscured or unfinished scene '+JSON.stringify(data));
 return data.tones;
}
async function run(b,[width,height]){
 const snap=process.env.SITE_SCREENSHOTS;
 const seen=[];
 for(const [topic,layout] of Object.entries(topics)){
  if(process.env.ONLY&&!process.env.ONLY.split(',').includes(topic+'-'+width))continue;
  // Use a fresh context for each visit so inactive 3D canvases cannot accumulate.
  const mobile=width<1000,p=await b.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile,serviceWorkers:'block',reducedMotion:'reduce'});
  const press=l=>mobile?l.tap():l.click();
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(65000);
  const f=p.frameLocator('#site-frame iframe'),field=id=>f.locator('#'+id);
  const row={topic,width,height};
  try{
   const r=await p.goto(origin+'/stories/?topic='+topic+'&tool=site',{waitUntil:'domcontentloaded',timeout:100000});
   assert.ok(r.ok());
   const canvas=f.locator('#drawing[data-ready=true] canvas[data-triangles]');
   await canvas.waitFor({timeout:105000});
   assert.equal(await field('topic').inputValue(),topic==='dimau-infographics'?'create':topic);
   assert.equal(await field('site').inputValue(),layout);
   assert.equal(await f.locator('[data-mode=model]').getAttribute('aria-pressed'),'true');
   assert.equal(await p.locator('#site-land a').isVisible(),topic==='vanua-os');
   const rect=await canvas.boundingBox();
   assert.ok(rect.width>=width*.51&&rect.height>290,JSON.stringify(rect));
   assert.ok(rect.y<height*.61,JSON.stringify(rect));
   assert.ok((await f.locator('html').evaluate(e=>e.scrollWidth-e.clientWidth))<=1,'inner overflow');
   assert.ok((await p.locator('html').evaluate(e=>e.scrollWidth-e.clientWidth))<=1,'outer overflow');
   row.triangles=Number(await canvas.getAttribute('data-triangles'));assert.ok(row.triangles>5000);
   row.title=await field('title').innerText();
   await canvas.evaluate(el=>new Promise(res=>requestAnimationFrame(()=>requestAnimationFrame(()=>res()))));
   row.colours=await renderedView(p,canvas,rect,snap?snap+'/'+width+'-'+topic+'.png':undefined);
   assert.ok(await field('tryIt').isVisible());
   assert.ok(await field('goExport').isVisible());
   if(topic!=='fiji-3d')assert.ok(await field('save').isVisible());
   if(['fiji-navigate','teitei'].includes(topic)){
    assert.equal(await field('routeOn').isChecked(),true);
    await press(field('routeOn'));
    await f.locator('#drawing[data-ready=true] canvas[data-triangles]:not([data-triangles="'+row.triangles+'"])').waitFor({timeout:30000});
    assert.ok(Number(await canvas.getAttribute('data-triangles'))<row.triangles);
    await press(field('routeOn'));
    await f.locator('#drawing[data-ready=true] canvas[data-triangles="'+row.triangles+'"]').waitFor({timeout:30000});
    row.route=true;
   }
   if(topic==='fiji-homes'){
    // Capture only scenery, excluding the button strip, angle control and header.
    const clip={x:rect.x+.22*rect.width,y:rect.y+.20*rect.height,width:rect.width*.56,height:rect.height*.44};
    const scenePixels=()=>p.screenshot({clip,timeout:60000,animations:'disabled'});
    const startingView=await scenePixels();
    const angle=await field('angle').inputValue();
    const point=t=>({x:rect.x+t*rect.width,y:rect.y+rect.height*.42});
    if(mobile){
     const c=await p.context().newCDPSession(p);
     const touch=(type,at)=>c.send('Input.dispatchTouchEvent',{type,touchPoints:at?[point(at)]:[]});
     await touch('touchStart',.35);await touch('touchMove',.48);await touch('touchMove',.58);await touch('touchEnd');
     await c.detach();
    }else{
     const a=point(.34),b=point(.57);
     await p.mouse.move(a.x,a.y);await p.mouse.down();await p.mouse.move(b.x,b.y,{steps:2});await p.mouse.up();
    }
    assert.notEqual(await field('angle').inputValue(),angle);
    // Finish the pointer-capture cycle and the draw caused by the gesture before tapping.
    await canvas.evaluate(el=>new Promise(res=>requestAnimationFrame(()=>requestAnimationFrame(()=>res()))));
    const rotatedView=await scenePixels();
    assert.ok(!rotatedView.equals(startingView),'Angle changed without a visible rotation');
    await press(field('lens-site'));await f.locator('#lens-site[aria-pressed=true]').waitFor({timeout:30000});assert.equal(await field('tilt').inputValue(),'60');
    await canvas.evaluate(el=>new Promise(res=>requestAnimationFrame(()=>requestAnimationFrame(()=>res()))));
    assert.ok(!(await scenePixels()).equals(rotatedView),'Aerial camera did not change the picture');
    row.rotation=true;
    await press(field('zoom-in'));await press(field('focus'));assert.equal(await field('focus').getAttribute('aria-pressed'),'true');
    await press(field('focus'));await press(field('lens-walk'));await f.locator('#lens-walk[aria-pressed=true]').waitFor({timeout:30000});assert.equal(await field('tilt').inputValue(),'4');
    const pending=p.waitForEvent('download',{timeout:90000});await press(field('png'));
    const download=await pending;assert.equal(download.suggestedFilename(),'Dimau-Landscape.png');
    const data=fs.readFileSync(await download.path());assert.ok(data.length>26000);
    assert.equal(data.readUInt32BE(0),0x89504e47);row.png=data.length;
    await press(f.locator('[data-mode=plan]'));await press(field('brushes').getByRole('button',{name:'Buildings',exact:true}));await press(field('drawing'));
    await field('draftTools').waitFor();
    await f.locator('[data-mode=model]').scrollIntoViewIfNeeded();
    await press(f.locator('[data-mode=model]'));await canvas.waitFor();assert.notEqual(Number(await canvas.getAttribute('data-triangles')),row.triangles);
    await press(p.locator('#site-panel summary'));assert.ok(!await p.locator('#site-panel').evaluate(el=>el.open));
   }
   assert.deepEqual(errors,[]);row.pass=true;
  }catch(e){
   row.error=e.message.slice(0,1200);row.errors=errors.slice(0,2);process.exitCode=1;
   if(snap)await p.screenshot({path:snap+'/error-'+width+'-'+topic+'.png',timeout:9000}).catch(()=>{});
  }
  await p.close();
  console.log(JSON.stringify(row));seen.push(row);if(row.error&&process.env.FAIL_FAST)break;
 }
 return seen;
}
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args:process.env.SOFTWARE_GL?['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']:[]});
 try{
  const results=[];
  for(const size of sizes){
   if(process.env.WIDTH&&+process.env.WIDTH!==size[0])continue;
   results.push(...await run(b,size));
   if(process.env.FAIL_FAST&&process.exitCode)break;
  }
  console.log('3D visual checks '+results.filter(r=>r.pass).length+' of '+results.length+' on '+origin);
  if(!results.length)process.exitCode=1;
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
