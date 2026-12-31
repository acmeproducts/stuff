// A new conversation opens side by side on every page; an existing head-to-head room, and an old room with no saved layout, stay head to head.
const {chromium}=require('playwright'),http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.join(__dirname,'../..'),shot=process.env.SHOT_DIR;
(async()=>{
 const server=http.createServer((q,r)=>{const f=q.url.split('?')[0].slice(1);if(!/^[a-z-]+\.html$/.test(f)){r.writeHead(404);return r.end()}r.setHeader('Content-Type','text/html; charset=utf-8');r.end(fs.readFileSync(path.join(root,f)))});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+'/';
 const browser=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});let fail=0;
 await Promise.all((process.env.PAGES||'chat-test,chatlink-app,chatlink-next').split(',').map(async f=>{
  const c=await browser.newContext({viewport:{width:390,height:800}}),page=await c.newPage();
  try{
   await page.route(u=>!u.href.startsWith(base),r=>r.abort());await page.goto(base+f+'.html');await page.waitForFunction(()=>document.documentElement.dataset.chatBuild);await page.waitForTimeout(500);
   if(shot)await page.screenshot({path:shot+'/'+f+'-welcome.png'});
   const make=async name=>{await page.getByRole('button',{name:/new conversation/i}).first().click();await page.getByLabel('Conversation name').fill(name);await page.locator('#cl-body form button[type=submit]').click();await page.waitForFunction(n=>window.ROOM&&ROOM.label===n&&!document.body.classList.contains('cl-open'),name)};
   await make('First');assert.equal(await page.evaluate(()=>ROOM.layout),'sbs');assert.equal(await page.evaluate(()=>document.body.classList.contains('sbs')),true,'opens side by side');
   if(shot)await page.screenshot({path:shot+'/'+f+'-room.png'});
   for(const v of ['h2h',null]){
    await page.evaluate(async v=>{const db=await new Promise((k,x)=>{const r=indexedDB.open('chatlink-audio-test',1);r.onsuccess=()=>k(r.result);r.onerror=()=>x(r.error)});await new Promise((k,x)=>{const t=db.transaction('rooms','readwrite'),s=t.objectStore('rooms'),g=s.getAll();g.onsuccess=()=>{const r=g.result[0];if(v)r.layout=v;else delete r.layout;s.put(r)};t.oncomplete=k;t.onerror=()=>x(t.error)});db.close()},v);
    await page.reload();await page.waitForFunction(()=>window.ROOM&&ROOM.label==='First');assert.equal(await page.evaluate(()=>document.body.classList.contains('sbs')),false,'existing room keeps head to head ('+v+')');
   }
   console.log('PASS',f);
  }catch(e){fail++;console.log('FAIL',f,e.message.slice(0,600))}
  await c.close();
 }));
 await browser.close();server.close();process.exitCode=fail?1:0;
})();
