// Local browser regression test. Run with Playwright and node tests/inside-model.cjs.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');
async function check(browser,width,height){
  const page=await browser.newPage({viewport:{width,height},hasTouch:width<1000,serviceWorkers:'block'});
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  page.setDefaultTimeout(3500);
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    const resource=path.join(__dirname,'../public',url.pathname,url.pathname.endsWith('/')?'index.html':'');
    if(url.hostname==='localhost'&&fs.existsSync(resource))return route.fulfill({path:resource});
    return route.abort();
  });
  const go=async topic=>{
    await page.goto('http://localhost/stories/?tool=inside&topic='+topic);
    await page.locator('#inside-stage section').waitFor();
  };
  await go('fiji-tap');
  const topics=await page.evaluate(()=>Object.keys(window.storyProfiles));
  for(const topic of topics){
    await go(topic);
    const result=await page.evaluate(()=>{
      const root=document.querySelector('#inside-stage').shadowRoot;
      const select=root.querySelector('select');
      const issues=[];
      if(!select.hidden){
        if(root.querySelector('canvas').clientHeight<1)issues.push('missing interactive model');
        select.value='story';select.dispatchEvent(new Event('change'));
      }
      const buttons=root.querySelectorAll('section > .bar button');
      buttons[1].click();
      const items=root.querySelectorAll('.steps button');
      items[1].click();
      if(selected!==1)issues.push('selection');
      const input=root.querySelector('input');
      if(input.parentElement.hidden!==reference())issues.push('read-only mode');
      if(!reference()){
        const trial=root.querySelector('.copy > button.go');
        if(trial.hidden)issues.push('no example');
        trial.click();
        if(d.values[selected]===base[selected]||!trial.textContent.startsWith('Restore '))issues.push('trial');
        trial.click();
        if(d.values.some((value,i)=>value!==base[i]))issues.push('restore');
        items[1].click();
        input.value='4';input.dispatchEvent(new Event('input'));
        if(d.values[1]!==4||(pay()&&d.values[0]!==46))issues.push('edit');
      }
      const meter=root.querySelector('.meter').textContent;
      for(const i of [2,0,1]){
        buttons[i].click();
        if(root.querySelector('.meter').textContent!==meter||items[1].getAttribute('aria-pressed')!=='true')issues.push('view change');
        if(root.querySelector('table').rows.length!==d.values.length)issues.push('missing row');
        if(buttons[i].getAttribute('aria-pressed')!=='true')issues.push('view state');
        if(document.documentElement.scrollWidth>innerWidth+1)issues.push('overflow');
        if(/NaN|undefined|Infinity/.test(root.textContent))issues.push('invalid text');
      }
      if(!reference()){
        document.querySelector('#undo').click();
        if(d.values[1]!==base[1])issues.push('undo');
      }
      document.querySelector('#next').click();
      if(items[selected].getAttribute('aria-pressed')!=='true')issues.push('chart change');
      return issues;
    });
    assert.deepEqual(result,[],topic+' '+width+' '+result);
    assert.deepEqual(errors,[],topic+' '+errors);
  }
  await go('create');
  await page.fill('#rows','Label,Value\n"A, B",20\nC,30');
  await page.locator('#apply').click();
  const stage=page.locator('#inside-stage');
  assert.equal(await stage.locator('.copy > button.go').isVisible(),false);
  await stage.getByText('Table',{exact:true}).click();
  assert.match(await stage.locator('table').innerText(),/A, B[\s\S]*20[\s\S]*C[\s\S]*30/);
  await page.locator('#test summary').click();
  await page.locator('#challenge').click();
  await page.locator('#inside').waitFor({state:'hidden'});
  await page.fill('#guess','25');
  await page.locator('#guess').press('Enter');
  await page.locator('#inside').waitFor({state:'visible'});
  assert.deepEqual(errors,[]);
  console.log(width,topics.length,'studio topics, view selection, totals, undo, import and challenge passed');
  await page.close();
}
(async()=>{
  const b=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined});
  try{await Promise.all([[390,844],[820,1180],[1440,900]].map(size=>check(b,...size)))}
  finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
