// Simulate a failed optional module request after a WebGL-capable browser starts the planner.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const origin=process.env.STORY_ORIGIN||'http://127.0.0.1:8491';
async function recover(browser,width,height){
 const p=await browser.newPage({viewport:{width,height},hasTouch:width<1000,isMobile:width<1000,serviceWorkers:'block'});
 const errors=[];let failed=0;
 p.on('pageerror',e=>errors.push(e.message));
 try{
  await p.route('**/coast/landscape.js*',route=>{failed++;return route.abort('failed')});
  await p.goto(origin+'/stories/site/?topic=fiji-homes',{waitUntil:'domcontentloaded'});
  await p.locator('#noScene').waitFor({timeout:15000});
  assert.equal(failed,1,'expected an attempted 3D module request');
  await p.locator('#drawing svg').first().waitFor();
  assert.equal(await p.locator('#drawing canvas').count(),0);
  assert.equal(await p.locator('#views3d').isVisible(),false);
  const press=locator=>width<1000?locator.tap():locator.click();
  await press(p.locator('[data-mode="plan"]'));
  assert.equal(await p.locator('#noScene').isVisible(),false);
  await press(p.locator('#brushes').getByRole('button',{name:'Water',exact:true}));
  const before=await p.locator('#legend').innerText();
  await press(p.locator('#drawing'));
  await p.waitForFunction(previous=>document.getElementById('legend').innerText!==previous,before);
  assert.notEqual(await p.locator('#legend').innerText(),before);
  await press(p.locator('#undo'));
  await p.waitForFunction(previous=>document.getElementById('legend').innerText===previous,before);
  assert.equal(await p.locator('#legend').innerText(),before);
  await press(p.locator('[data-mode="model"]'));
  await p.locator('#noScene').waitFor();
  await p.locator('#drawing svg').first().waitFor();
  assert.equal(failed,1,'must not retry a failed module in a loop');
  assert.deepEqual(errors,[]);
  console.log(width,'missing WebGL module, drawing, edit and undo passed');
 }finally{await p.close()}
}
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args:process.env.SOFTWARE_GL?['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']:[]});
 try{await Promise.all([[390,844],[820,1180],[1440,900]].map(([w,h])=>recover(b,w,h)))}
 finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
