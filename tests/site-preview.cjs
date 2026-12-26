// Hold the real starting preview until the drawing is ready, then finish loading it.
const {chromium}=require('playwright'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args:['--disable-webgl']});
 try{
  const files=path.join(__dirname,'../public/stories/site');
  for(const [width,height] of [[1440,900],[820,1180],[390,844]]){
   const p=await b.newPage({viewport:{width,height},isMobile:width<1000,hasTouch:width<1000});
   let done,start=new Promise(r=>done=r);
   await p.route('**/*',async route=>{
    const u=new URL(route.request().url());
    if(u.pathname.endsWith('/site/'))return route.fulfill({path:path.join(files,'index.html')});
    if(u.pathname.endsWith('map-start.webp')){
     await start;return route.fulfill({path:path.join(files,'coast/map-start.webp')});
    }
    return route.abort();
   });
   await p.goto('https://localhost/stories/site/?topic=fiji-3d',{waitUntil:'domcontentloaded'});
   const box=p.locator('#drawing');
   await box.locator('svg').first().waitFor();
   await box.scrollIntoViewIfNeeded();
   const a=await box.boundingBox();
   done();
   await p.locator('#still').evaluate(e=>e.decode());
   const after=await box.boundingBox();
   console.log(width,a.y,after.y,'moved',Math.round(after.y-a.y));
   assert.ok(Math.abs(a.y-after.y)<=1,'The starting image moved the drawing');
   if(width===1440){
    const angle=await p.locator('#angle').inputValue();
    await p.mouse.move(a.x+a.width*.4,a.y+a.height*.5);
    await p.mouse.down();
    await p.mouse.move(a.x+a.width*.6,a.y+a.height*.5,{steps:4});
    await p.mouse.up();
    assert.notEqual(await p.locator('#angle').inputValue(),angle);
   }
   await p.close()
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
