// node scripts/check-site-release.mjs
// node scripts/check-site-release.mjs --live <deployed revision>
// Requires Playwright with Chromium. Local runs serve public/ on loopback only.
// Set SITE_SCREENSHOTS to choose the parent directory for a new, isolated verification run.
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {mkdirSync,mkdtempSync,readFileSync,statSync,writeFileSync,realpathSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {dirname,join,resolve,extname,sep} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const files=realpathSync(join(root,'public'));
const args=process.argv.slice(2);
const live=args[0]==='--live';
if(args.length&&(!live||args.length!==2||!/^[\da-f]{40}$/.test(args[1])))throw Error('Use no arguments for local tests or --live followed by the full deployed commit.');
const folder=resolve(process.env.SITE_SCREENSHOTS||tmpdir());
mkdirSync(folder,{recursive:true});
const directory=mkdtempSync(join(folder,live?'production-site-':'local-site-'));
const revision=args[1],proof={environment:live?'production':'local',revision,started:new Date().toISOString(),suites:{},complete:false};
let server;
const widths=[390,820,1440];
const topics=['fiji-homes','fiji-3d','fiji-navigate','village','vanua-os','qele','vanua-grow','teitei','fijilearn','3d-studio','dimau-visuals','dimau-infographics'];
const matrix=new Set(topics.flatMap(t=>widths.map(w=>t+'/'+w)));
const mime={'.js':'text/javascript','.mjs':'text/javascript','.jpg':'image/jpeg','.jpeg':'image/jpeg','.txt':'text/plain','.ico':'image/x-icon','.mp4':'video/mp4','.html':'text/html','.css':'text/css','.json':'application/json','.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'};
async function start(){
 if(live)return 'https://infographics.dimau-fintech.com';
 server=createServer((req,res)=>{
  try{
   const url=new URL(req.url,'http://127.0.0.1');
   const path=decodeURIComponent(url.pathname);
   const file=realpathSync(resolve(files,'.'+path+(path.endsWith('/')?'index.html':'')));
   if(!file.startsWith(files+sep)||!statSync(file).isFile())throw Error('not public');
   const data=readFileSync(file);
   res.setHeader('Content-Type',mime[extname(file)]||'application/octet-stream');
   res.end(data);
  }catch{res.writeHead(404);res.end()}
 });
 await new Promise((ok,fail)=>server.once('error',fail).listen(0,'127.0.0.1',ok));
 return 'http://127.0.0.1:'+server.address().port;
}
async function checkRevision(){
 if(!live)return;
 const r=await fetch(proof.origin+'/ops-build.json?revision='+revision+'&t='+Date.now(),{cache:'no-store',signal:AbortSignal.timeout(30000)});
 assert.ok(r.ok,'No production build identifier');
 const data=await r.json();
 assert.equal(data.repository,'donovandimau/dimau-infographics');
 assert.equal(data.commit,revision,'Production changed. Repeat the checks on the deployed revision.');
 assert.ok(data.build_id);proof.build=data.build_id;
}
async function suite(name){
 const screenshots=join(directory,name);
 mkdirSync(screenshots);
 const env={...process.env,STORY_ORIGIN:proof.origin,SITE_SCREENSHOTS:screenshots};
 for(const k of ['WIDTH','ONLY','FAIL_FAST'])delete env[k];
 let out='';
 const child=spawn(process.execPath,['tests/'+name+'.cjs'],{cwd:root,env,stdio:['ignore','pipe','pipe']});
 child.stdout.on('data',chunk=>{out+=chunk;process.stdout.write(chunk)});
 let errors='';
 child.stderr.on('data',chunk=>{errors+=chunk;process.stderr.write(chunk)});
 const code=await new Promise((ok,fail)=>child.once('error',fail).once('close',ok));
 writeFileSync(join(directory,name+'.log'),out+errors);
 const rows=out.split('\n').filter(s=>s.startsWith('{')).map(s=>JSON.parse(s));
 proof.suites[name]={code,rows};
 writeFileSync(join(directory,'verification.json'),JSON.stringify(proof,null,2)+'\n');
 assert.equal(code,0,name+' failed');
 if(name==='site-preview'||name==='site-recovery'){
  const checks=out.split('\n').filter(line=>line.includes(name==='site-preview'?' moved ':'missing WebGL module, drawing, edit and undo passed'));
  assert.deepEqual(checks.map(line=>Number(line.split(' ')[0])).sort((a,b)=>a-b),widths);
  proof.suites[name].checks=checks;
 }
 if(name==='site-workflow'){
  assert.deepEqual(rows.map(r=>r.width).sort((a,b)=>a-b),widths);
  assert.ok(rows.every(r=>r.experiments===12&&r.pass&&r.roundTrip&&r.recovery&&r.legacy));
 }
 if(['site-studies','site-landscape'].includes(name)){
  assert.equal(rows.length,matrix.size);
  assert.deepEqual(new Set(rows.map(r=>r.topic+'/'+r.width)),matrix);
  for(const r of rows){
   assert.equal(r.pass,true);
   const image=readFileSync(join(screenshots,r.width+'-'+r.topic+'.png'));
   assert.equal(image.readUInt32BE(0),0x89504e47);
   assert.equal(image.readUInt32BE(16),r.width);
   assert.equal(image.readUInt32BE(20),r.height);
   r.screenshotSHA256=createHash('sha256').update(image).digest('hex');
   if(name==='site-landscape'){
    assert.ok(r.triangles>5000&&r.colours>=18);
    if(r.topic==='fiji-homes')assert.ok(r.png>26000&&r.rotation===true);
    if(['teitei','fiji-navigate'].includes(r.topic))assert.equal(r.route,true);
   }
  }
 }
}
try{
 proof.origin=await start();
 console.log('Evidence folder',directory);
 await checkRevision();
 const checks=live?['site-workflow','site-studies','site-landscape']:['site-preview','site-recovery','site-workflow','site-studies','site-landscape'];
 for(const name of checks)await suite(name);
 await checkRevision();
 proof.complete=true;
 console.log('Automated checks passed. Inspect the captured views before visual sign-off.');
}catch(e){proof.failure=e.message;console.error(e);process.exitCode=1}
finally{
 proof.finished=new Date().toISOString();
 writeFileSync(join(directory,'verification.json'),JSON.stringify(proof,null,2)+'\n');
 server?.close();
}
