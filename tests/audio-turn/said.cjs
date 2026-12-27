// What was said: Thai gaps and short replies; and no page rewrites Thai words (the Northern Thai swap was removed 24 Dec). No browser, no network.
const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const h=fs.readFileSync(path.join(__dirname,'../..',process.env.CHAT_FILE||'chatlink-next.html'),'utf8');
const cut=(a,b)=>{const i=h.indexOf(a),j=h.indexOf(b,i);assert.ok(i>=0&&j>i,a);return h.slice(i,j)};
const asked=[],c={log(){},norm:s=>String(s||'').replace(/\s+/g,' ').trim(),translateWithRetry:(t,f,to)=>{asked.push(t);return Promise.resolve({ok:true,text:'<'+t+'>'})}};
vm.createContext(c);vm.runInContext(cut('/* ===== said: begin','/* ===== said: end'),c);
const R=(t,f,to,q)=>c.shortReply(t,f,to,q||'');
(async()=>{
 // Thai gaps
 assert.equal(c.tidyThai('ร ้า น นี้ ดี หรอ'),'ร้านนี้ดีหรอ');assert.equal(c.tidyThai('ไป ทํา'),'ไปทำ','the split vowel is joined');assert.equal(c.tidyThai('ไป BTS สยาม 2 คน'),'ไป BTS สยาม 2 คน','spaces around English and numbers stay');
 // okay / no, from the field conversation
 for(const t of ['Okay.','ok','OK','okay okay','Okay lah'])assert.equal(R(t,'en','th'),'โอเค',t);
 assert.equal(R('Okay?','en','th'),'โอเคไหม');assert.equal(R('No.','en','th'),'ไม่');assert.equal(R('No.','en','vi'),'Không');assert.equal(R('Okay','en','vi'),'Ok');
 // yes / no follow the question
 assert.equal(R('Yes','en','th','ช่วยหน่อยได้ไหมครับ'),'ได้');assert.equal(R('No','en','th','เอาน้ำไหม'),'ไม่เอา');assert.equal(R('Yeah','en','th','มีเวลาไหม'),'มี');assert.equal(R('Yes','en','th','วันนี้ร้อนมาก'),'ใช่');
 assert.equal(R('Yes','en','vi','Chụp ảnh được không?'),'Được');assert.equal(R('No','en','vi','Anh có muốn uống nước không?'),'Không');
 assert.equal(R("I'm okay",'en','th','เอาน้ำไหม'),'ไม่เป็นไร ขอบคุณ');assert.equal(R("I'm good",'en','th','สบายดีไหม'),'สบายดี');
 // into English, polite endings ignored
 assert.equal(R('โอ เค ครับ','th','en'),'Okay');assert.equal(R('ได้ค่ะ','th','en'),'Sure');assert.equal(R('ไม่ ใช่','th','en'),'No');assert.equal(R('Dạ vâng','vi','en'),'Yes');assert.equal(R('Cảm ơn ạ','vi','en'),'Thank you');
 // not a short reply
 for(const t of ['How much is the big one?','No spicy please','Okay so we go','Can I show you?'])assert.equal(R(t,'en','th'),null,t);
 assert.equal(R('Okay','en','ms'),null,'other languages unchanged');
 // inside a longer line
 let r=await c.translateSaid('Okay. So we meet tomorrow','en','th',2,'');assert.equal(r.text,'โอเค <So we meet tomorrow>');
 r=await c.translateSaid('You know it? No.','en','th',2,'');assert.equal(r.text,'<You know it?> ไม่');
 r=await c.translateSaid('No. 5 is mine','en','th',2,'');assert.equal(r.text,'<No. 5 is mine>','a number is not a refusal');
 r=await c.translateSaid('It costs 3.50 today. Cheap.','en','th',2,'');assert.equal(r.text,'<It costs 3.50 today. Cheap.>','nothing on the list: sent whole');
 r=await c.translateSaid('Vâng. Tôi hiểu ý anh.','vi','en',2,'');assert.equal(r.text,'Yes. <Tôi hiểu ý anh.>');
 // Thai service: finished messages only, Google when off, slow, failing or refused
 const store={},calls=[];let reply=async()=>({ok:true,status:200,json:async()=>({ok:true,text:'ไทย'})});
 Object.assign(c,{localStorage:{getItem:k=>store[k]||null},window:{clRunner:()=>'https://r'},fetch:(u,o)=>{calls.push([u,o]);return reply(o)},setTimeout,clearTimeout,AbortController,Promise,Date,Map});
 r=await c.translateSaid('Where is the station','en','th',2,'',true);assert.equal(r.text,'<Where is the station>','no key: Google');assert.equal(calls.length,0);
 store.cl_thai_mt=JSON.stringify({key:'k1234567',on:true});
 r=await c.translateSaid('Where is the station','en','th',2,'',true);assert.equal(r.text,'ไทย');assert.equal(calls[0][0],'https://r/thai');
 r=await c.translateSaid('Where is the station','en','th',2,'',false);assert.equal(r.text,'<Where is the station>','the live preview stays with Google');
 r=await c.translateSaid('Okay. So we go','en','th',2,'',true);assert.equal(r.text,'โอเค ไทย','the short-reply list still comes first');
 const n0=calls.length;await c.translateSaid('Okay.','en','th',2,'',true);await c.translateSaid('Where is it','en','vi',2,'',true);r=await c.translateSaid('ไปตลาดกัน','th','en',2,'',true);assert.equal(r.text,'<ไปตลาดกัน>','Thai to English stays with Google');assert.equal(calls.length,n0,'no credit spent on short replies or other languages');
 reply=async()=>{throw new Error('down')};for(let i=0;i<3;i++){r=await c.translateSaid('line '+i,'en','th',2,'',true);assert.equal(r.text,'<line '+i+'>','falls back')}
 const n1=calls.length;await c.translateSaid('one more','en','th',2,'',true);assert.equal(calls.length,n1,'paused after three failures');
 vm.runInContext('THAI.offUntil=0',c);reply=async()=>({ok:false,status:401,json:async()=>({ok:false,error:'x'})});await c.translateSaid('refused','en','th',2,'',true);const n2=calls.length;await c.translateSaid('again','en','th',2,'',true);assert.equal(calls.length,n2,'a refused key pauses at once');
 vm.runInContext('THAI.offUntil=0;THAI_MS=60',c);reply=o=>new Promise((k,x)=>o.signal.addEventListener('abort',()=>{const e=new Error('a');e.name='AbortError';x(e)}));r=await c.translateSaid('slow one','en','th',2,'',true);assert.equal(r.text,'<slow one>','too slow: Google');
 store.cl_thai_mt=JSON.stringify({key:'k1234567',on:false});vm.runInContext('THAI.offUntil=0',c);const n3=calls.length;await c.translateSaid('switched off','en','th',2,'',true);assert.equal(calls.length,n3);
 for(const f of ['chat-test','chatlink-app'])assert.ok(!fs.readFileSync(path.join(__dirname,'../..',f+'.html'),'utf8').includes('chindamt'),f+' is untouched');
 // question lookup
 const L=[{side:'north',ts:1000,text:'q'},{side:'south',ts:5000,text:'a'}];assert.equal(c.askedBefore(L,'south',5000),'q');assert.equal(c.askedBefore(L,'south',9000),'','their own line is not a question');assert.equal(c.askedBefore(L.slice(0,1),'south',200000),'','too long ago');
 // Thai is passed on exactly as heard, on every page
 for(const f of ['chat-test','chatlink-app','chatlink-next']){
  const s=fs.readFileSync(path.join(__dirname,'../..',f+'.html'),'utf8');assert.ok(!/NorthernThai|NT_WORD_MAP|NT_PHRASE_MAP/.test(s),f);
  const i=s.indexOf('async function normalizeOutgoing'),body=s.slice(i,s.indexOf('\n}\n',i)+3),x={resolveEffectiveLang:()=>({srcLang:'th',normalizeFrom:null}),detectLangAsync:async()=>'th'};vm.createContext(x);vm.runInContext(body,x);
  for(const w of ['มื้อเย็น','หลายคน','ปาร์ตี้','ผ่อนคลาย'])assert.equal((await x.normalizeOutgoing({},w,'th')).text,w,f+' '+w);
 }
 console.log('said: all passed');
})().catch(e=>{console.log('FAIL',e.message,e.stack.split('\n')[1]);process.exitCode=1});
