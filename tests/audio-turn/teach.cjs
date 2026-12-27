// The Thai training page: matching, the order of cards, the index it builds, and the page itself in a browser with a stand-in speech service.
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=path.join(__dirname,'../..'),T=fs.readFileSync(path.join(root,'chatlink-teach.html'),'utf8'),N=fs.readFileSync(path.join(root,'chatlink-next.html'),'utf8');
const cut=(h,n)=>{const a='/* ===== '+n+': begin ===== */',b='/* ===== '+n+': end ===== */';assert.equal(h.split(a).length,2,n);return h.slice(h.indexOf(a)+a.length,h.indexOf(b))};
assert.equal(cut(T,'match').trim(),cut(N,'match').trim(),'the app and the training page match words with the same code');
const c={Date,Math,JSON};vm.createContext(c);vm.runInContext(cut(T,'match')+cut(T,'plan'),c);
// matching
assert.equal(c.thaiNorm('โอ เค ครับ'),'โอเค');assert.equal(c.thaiNorm('ตะนกตะนก'),'ตะนก');assert.equal(c.thaiNorm('จริงๆ'),'จริง');
const W=c.DECK.map(x=>x.w);assert.equal(c.soundMatch('ตะนก',W),'ตลก');assert.equal(c.soundMatch('หัววิจทำเก็บมาก',W),null);assert.equal(c.soundMatch('เสียบวา',W),null);
assert.equal(new Set(W.map(c.thaiNorm)).size,W.length,'no two cards are the same word');
// a simulated speaker: some words always heard wrong the same way, some at random, the rest right
const run=(rounds,hear)=>{const st={tries:{},sit:{},turn:0,end:'ครับ'};let n=0,shown=[];for(let i=0;i<rounds*c.ROUND;i++){const o=c.pick(st);if(!o)break;n++;shown.push(o);const h=hear(o,n),x={f:o.form,h,c:h?.9:0,n:st.turn,ok:c.heardRight(h,o.card,o.form)};if(o.form==='sit')st.sit[o.sit]=1;else(st.tries[o.card.w]=st.tries[o.card.w]||[]).push(x);st.turn++}return{st,n,shown}};
const clear=run(99,(o)=>o.text);assert.equal(Object.keys(clear.st.tries).length,W.length,'every word is reached');assert.ok(clear.n<W.length*2+40,'a clear speaker is not asked the same word more than twice ('+clear.n+')');
const bad=new Set(W.filter((w,i)=>i%4===1)),wob=new Set(W.filter((w,i)=>i%9===3&&!bad.has(w)));
const real=run(99,(o,n)=>o.form==='sit'?o.card.w:o.form==='sent'?o.card.s:bad.has(o.card.w)?'กฤ'+o.card.w.slice(1)+'ฎ':wob.has(o.card.w)?'ฬ'+n:o.text),ix=c.buildIndex(real.st),rp=c.report(real.st);
assert.ok([...bad].every(w=>ix.map[c.thaiNorm('กฤ'+w.slice(1)+'ฎ')]===w),'a mistake that repeats is learned');assert.equal(Object.keys(ix.map).length,bad.size,'random mistakes are not');
assert.equal(rp.same,bad.size);assert.ok(rp.repeat>=bad.size+wob.size-1);const twice=real.shown.map((o,i)=>i&&real.shown[i-1].card.w===o.card.w?real.n-i:0).filter(Boolean);assert.ok(twice.every(x=>x<12),JSON.stringify(twice)+'never the same word twice running, until the last few');
const first=run(1,(o)=>bad.has(o.card.w)?'กฤ'+o.card.w.slice(1)+'ฎ':o.text);assert.ok(Object.keys(c.buildIndex(first.st).map).length>=3,'one round already teaches something ('+Object.keys(c.buildIndex(first.st).map).length+')');
const amb={tries:{'ใกล้':[{f:'base',h:'ไกล',ok:false},{f:'base',h:'ไกล',ok:false}]}};assert.deepEqual(Object.keys(c.buildIndex(amb).map),[],'a word that is itself on the list is never rewritten');
// the app uses the index
const s={};const d={localStorage:{getItem:k=>s[k]||null}};vm.createContext(d);const said=cut(N,'said');vm.runInContext(said.slice(said.indexOf('/* ===== match: begin')),d);
assert.equal(d.fixThai('ตะนก',true),null,'no index: nothing changes');s.cl_thai_index=JSON.stringify({map:{'กบร':'กลับบ้าน'},words:W});
assert.equal(d.fixThai('กบ ร ครับ',false).text,'กลับบ้าน');assert.deepEqual([d.fixThai('ตะนกตะนก',true).text,d.fixThai('ตะนก',true).how],['ตลก','sound']);assert.equal(d.fixThai('ตะนก',false),null,'clear Thai is only changed by a learned mistake');assert.equal(d.fixThai('หัววิจทำเก็บมาก',true),null);
console.log('logic: all passed; cards',W.length,'clear speaker',clear.n,'prompts, difficult speaker',real.n);
(async()=>{
 const {chromium}=require('playwright'),server=http.createServer((q,r)=>{const f=q.url.split('?')[0].slice(1);if(!/^[a-z-]+\.html$/.test(f)){r.writeHead(404);return r.end()}r.setHeader('Content-Type','text/html; charset=utf-8');r.end(fs.readFileSync(path.join(root,f)))});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+'/',browser=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});
 try{
  const page=await (await browser.newContext({viewport:{width:360,height:740},deviceScaleFactor:2})).newPage(),socks={},errs=[],bytes={};page.on('pageerror',e=>errs.push(e.message));
  await page.routeWebSocket('wss://api.deepgram.com/**',ws=>{const l=new URL(ws.url()).searchParams.get('language');socks[l]=ws;bytes[l]=0;ws.onMessage(m=>{if(typeof m!=='string')bytes[l]+=m.byteLength})});
  await page.goto(base+'chatlink-teach.html');assert.ok(await page.locator('#go').isDisabled(),'the polite ending is asked first');
  const shot=async n=>process.env.SHOT_DIR&&page.screenshot({path:process.env.SHOT_DIR+'/teach-'+n+'.png'});await shot('start');
  await page.evaluate(()=>localStorage.setItem('tb_dg_key','synthetic'));await page.getByRole('button',{name:'ครับ',exact:true}).click();await page.locator('#go').click();await page.locator('#s-card').waitFor();await page.waitForFunction(()=>A.ready&&A.abs>20000);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await shot('card');
  const speak=async(t,conf=.97)=>{await page.waitForFunction(()=>cur&&A.abs-cur.start>9000);const at=await page.evaluate(()=>(cur.start+2000-socks.th.base)/16000);const w=[{start:at,end:at+.35}];socks.th.send(JSON.stringify({is_final:true,start:at,duration:.4,channel:{alternatives:[{transcript:t,confidence:conf,words:w}]}}));const e=await page.evaluate(()=>(cur.start+2000-socks['en-US'].base)/16000);socks['en-US'].send(JSON.stringify({is_final:true,start:e,duration:.4,channel:{alternatives:[{transcript:'no',confidence:.6,words:[{start:e,end:e+.35}]}]}}));const n=await page.evaluate(()=>st.turn);socks.th.send(JSON.stringify({type:'UtteranceEnd'}));await page.waitForFunction(n=>st.turn===n+1&&cur,n,{timeout:4000})};
  const w1=await page.locator('#word').textContent();await speak(w1.split('').join(' '));const a1=await page.evaluate(w=>st.tries[w][0],w1);assert.equal(a1.ok,true,'heard right, whatever the spacing');
  const w2=await page.locator('#word').textContent();assert.notEqual(w2,w1);await speak('กขค',.6);const a2=await page.evaluate(w=>st.tries[w][0],w2);assert.equal(a2.ok,false);assert.equal(a2.h,'กขค');assert.equal(a2.e,'no','the English listener is recorded too');
  const clip1=await page.evaluate(async id=>{const c=await clip('readonly',s=>s.get(id));return c&&{w:c.w,n:c.pcm.byteLength}},a2.id);assert.equal(clip1.w,w2);assert.ok(clip1.n>16000&&clip1.n<200000,'the recording is kept, trimmed ('+clip1.n+')');
  assert.ok(bytes.th>0&&bytes['en-US']>0);await page.locator('#skip').click();await page.waitForFunction(()=>st.turn===3&&cur);
  await page.locator('#stop').click();await page.locator('#s-break').waitFor();assert.equal(await page.evaluate(()=>A.stream.getTracks()[0].readyState),'ended','the microphone is off during a break');assert.ok(await page.evaluate(()=>JSON.parse(localStorage.cl_thai_index).words.length>200));await shot('break');
  await page.locator('#enough').click();await page.locator('#back').click();await page.reload();assert.equal(await page.locator('#go').textContent(),'ทำต่อ','progress is kept');
  await page.evaluate(()=>{const w=DECK[0].w;st.tries[w]=[1,2].map(n=>({f:'base',h:'กขค',c:.6,n,ok:false,id:'x'+n}));save()});await page.reload();await page.locator('#owner').click();await page.getByText('Heard instead').waitFor();await shot('owner');
  const [dl]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Export results'}).click()]);const out=JSON.parse(fs.readFileSync(await dl.path(),'utf8'));assert.equal(out.format,'chatlink-teach');assert.ok(!JSON.stringify(out).includes('"pcm"'),'results hold no voice');
  const [dl2]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Export recordings'}).click()]);const au=JSON.parse(fs.readFileSync(await dl2.path(),'utf8'));assert.ok(au.clips.length>=2&&Buffer.from(au.clips[0].pcm,'base64').length>8000);
  assert.deepEqual(errs,[]);console.log('page: all passed');
 }finally{await browser.close();server.close()}
})().catch(e=>{console.log('FAIL',e.message.slice(0,900),(e.stack||'').split('\n').find(l=>/teach\.cjs/.test(l)));process.exitCode=1});
