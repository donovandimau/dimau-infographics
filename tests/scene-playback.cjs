// Run with node tests/scene-playback.cjs and Playwright. No external requests.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const folder=path.join(__dirname,'../public/stories');
async function run(browser,width,height){
  const touch=width<1000;
  const p=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,serviceWorkers:'block'});
  p.setDefaultTimeout(5500);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  const keys=['ark','drua','motor','transformer','arm'];
  let offline=false;
  await p.route('**/*',route=>{
    const u=new URL(route.request().url());
    if(u.origin!=='https://localhost')return route.abort();
    if(u.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><main style="max-width:1050px;margin:auto"></main>'});
    if(!offline&&keys.some(k=>u.pathname==='/stories/inside-'+k+'.webp')){
      assert.equal(route.request().headers().referer,undefined);
      return route.fulfill({path:path.join(folder,path.basename(u.pathname))});
    }
    return route.abort();
  });
  await p.goto('https://localhost/');
  await p.addScriptTag({path:path.join(folder,'inside.js')});
  await p.evaluate(keys=>{window.demo=DimauInside.attach(document.querySelector('main'),keys)},keys);
  const root=p.locator('main'),canvas=root.locator('canvas');
  const action=l=>touch?l.tap():l.click();
  const click=name=>action(root.getByRole('button',{name,exact:true}));
  const play=root.locator('.screenPlay');
  const stopped=()=>play.filter({hasText:'Play'}).waitFor();
  const playing=()=>play.filter({hasText:'Pause'}).waitFor();
  for(const key of keys){
    await root.locator('header select').selectOption(key);
    await root.locator('.photo').waitFor();
    await canvas.scrollIntoViewIfNeeded();
    await stopped();
    if(touch)await action(play);else await canvas.hover();
    await playing();
    await p.waitForFunction(()=>{
      const s=document.querySelector('main').shadowRoot;
      const c=s.querySelector('canvas'),ctx=c.getContext('2d');
      return ctx.getImageData(4,c.height-2,1,1).data[0]>205;
    });
    if(touch)await action(play);else await p.mouse.move(0,0);
    await stopped();
    await click('Next part');
    assert.match(await root.locator('.text h3').innerText(),/^2/);
    await click('3D model');
    await canvas.scrollIntoViewIfNeeded();
    if(touch)await action(play);else await canvas.hover();
    await playing();await action(play);await stopped();
    await click('Table');await click('Steps');await click('Scene');
    assert.ok(await root.locator('section').evaluate(s=>s.scrollWidth<=s.clientWidth+1));
    if(!touch){
      await p.emulateMedia({reducedMotion:'reduce'});
      await canvas.hover();await stopped();
      await p.mouse.move(0,0);await p.emulateMedia({reducedMotion:'no-preference'});
    }
  }
  await p.evaluate(()=>window.demo.dispose());
  offline=true;
  await p.reload();
  await p.addScriptTag({path:path.join(folder,'inside.js')});
  await p.evaluate(()=>DimauInside.attach(document.querySelector('main'),['ark'])&&true);
  await click('Table');await click('3D model');
  assert.ok(await canvas.isVisible());
  assert.deepEqual(errors,[]);
  await p.close();
  console.log(width,'five scenes, playback, motion preferences and offline model passed');
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined});
  try{for(const [w,h] of [[390,844],[820,1180],[1440,900]])await run(browser,w,h)}
  finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
