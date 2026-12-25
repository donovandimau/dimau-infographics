const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
const origin=process.env.STORY_ORIGIN||'http://127.0.0.1:8091';
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined});
 try{
 await Promise.all([[390,844],[820,1180],[1440,900]].map(async ([width,height])=>{
 const p=await b.newPage({viewport:{width,height},hasTouch:width<1000});
 p.setDefaultTimeout(4000);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const go=async topic=>{await p.goto(origin+'/stories/?topic='+topic);await p.waitForSelector('#chart .row')};
 const click=id=>p.locator('#'+id).click();
 const read=id=>p.locator('#'+id).innerText();
 await go('fiji-tap');
 const topics=await p.evaluate(()=>Object.keys(window.storyProfiles));
 for(const topic of topics){
  await go(topic);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,topic+' overflow '+width);
  await p.evaluate(()=>{document.querySelector('#next').click();document.querySelectorAll('#views button')[1].click()});
  assert.equal(await p.locator('#chart svg').count(),1);
  assert.equal(await p.locator('#chart .row[aria-pressed=true]').count(),1);
  assert.equal(errors.length,0,topic+' '+errors);
 }
 console.log(width,topics.length,'topics');
 await go('budget');await click('next');await p.fill('#amount','400');await p.locator('#amount').press('Enter');await p.locator('#amount').blur();
 assert.equal(await read('leader'),'300');await click('undo');assert.equal(await read('leader'),'200');await click('redo');assert.equal(await read('leader'),'300');
 await click('play');await click('play');await click('present');await p.keyboard.press('Escape');
 await go('fiji-tap');await click('next');await p.fill('#amount','4');await p.locator('#amount').blur();assert.equal(await read('leader'),'46');
 await go('museum');await p.locator('#special input').press('Home');assert.match(await read('total'),/^1 events/);
 await go('fiji-3d');await p.locator('#tiles button').first().click();assert.match(await read('special'),/Rotuma/);
 await go('fijilearn');await p.getByText('Chapters',{exact:true}).click();assert.match(await read('total'),/chapters/);
 await go('create');await p.fill('#rows','A,2\nB,not a number');await click('apply');assert.match(await read('message'),/row 2/);
 await p.fill('#rows','Label,Value\n"A, B",20\nC,30');await click('apply');assert.equal(await read('total'),'50 units');
 await click('save');await click('restore');
 await p.locator('summary').filter({hasText:'Ask about'}).click();await p.fill('#query','largest');await p.locator('#query').press('Enter');assert.match(await read('answer'),/30/);
 await p.locator('#test summary').click();await click('challenge');await p.fill('#guess','25');await p.locator('#guess').press('Enter');assert.match(await read('result'),/5 away/);
 await p.locator('summary').filter({hasText:'Export & share'}).click();
 for(const id of ['csv','svg','png','project',...(width===1440?['gif','mp4']:[])]){
  const file=p.waitForEvent('download',{timeout:45000});await click(id);
  const dl=await file;const size=fs.statSync(await dl.path()).size;assert(size>10);console.log(width,id,size);
 }
 assert.deepEqual(errors,[]);await p.close();
 }));
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
