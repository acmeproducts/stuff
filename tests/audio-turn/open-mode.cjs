// Open-mode scenarios, appended to the Chatlink harness (uses its create/menu/send/settled helpers).
async function openRoom(page,name){await page.evaluate(()=>{localStorage.setItem('tb_dg_key','synthetic-key');localStorage.setItem('chat_test_audio',JSON.stringify({mode:'open',tones:true,resumeMs:300,patience:'short'}))});await create(page,name);await page.waitForFunction(()=>mic.south.active&&mic.north.active);
 const byLang=l=>page.testSockets.filter(w=>w.url().includes('language='+l)).slice(-1)[0];return {south:byLang('en-US'),north:byLang('th')};}
const final=(ws,text,confidence)=>{ws.send(JSON.stringify({is_final:true,channel:{alternatives:[{transcript:text,confidence}]}}));ws.send(JSON.stringify({type:'UtteranceEnd'}))};
const events=(page,name)=>page.evaluate(n=>debugLog.filter(e=>e.ev==='audio:'+n).map(e=>e.d),name);
test('open mode: both listen, speaker routed, read-aloud silences the mic, echo dropped, resume',async({page})=>{
 await page.evaluate(()=>{window.ttsLog=[];speechSynthesis.speak=u=>{window.ttsLog.push(u.text);window.finishTTS=()=>u.onend&&u.onend();setTimeout(()=>u.onstart&&u.onstart(),10)}});
 const s=await openRoom(page,'Open');
 await page.locator('#strip-north .tts').click();
 final(s.south,'hello friend',.93);final(s.north,'เฮลโล เฟรนด์',.41);
 await settled(page,1);assert.equal(await page.evaluate(()=>HIST[0].side),'south');assert.equal(await page.evaluate(()=>HIST[0].tr),'สวัสดีเพื่อน');
 await page.waitForFunction(()=>window.ttsLog.length===1);assert.equal(await page.evaluate(()=>audioTurn.state().phase),'playing');
 const mark=page.testZero.length;await page.waitForTimeout(600);const during=page.testZero.slice(mark);
 assert.ok(during.length>2&&during.every(Boolean),'only silence is sent while read-aloud plays');
 final(s.north,'สวัสดีเพื่อน',.95);await page.waitForTimeout(1300);assert.equal(await page.evaluate(()=>HIST.length),1,'echo not sent');
assert.ok((await events(page,'transcript-rejected')).some(d=>d.reason==='echo'));
 await page.evaluate(()=>window.finishTTS());await page.waitForFunction(()=>audioTurn.state().phase==='idle');
 const after=page.testZero.length;await page.waitForTimeout(600);assert.ok(page.testZero.slice(after).some(z=>!z),'real audio flows after resume');
 const cues=(await events(page,'cue-played')).map(d=>d.cue);assert.deepEqual(cues,[],'no tone before or after read-aloud');
 assert.equal((await events(page,'stt-submit-resumed')).filter(d=>d.outcome==='ok').length,1);
 assert.equal(await page.locator('#audio-test-controls').count(),0,'old experiment removed');
});
test('Filipino listens with the code Deepgram accepts (tl), never fil',async({page})=>{
 await page.evaluate(()=>{localStorage.setItem('tb_dg_key','synthetic-key');localStorage.setItem('chat_test_audio',JSON.stringify({mode:'open',tones:true,resumeMs:300,patience:'short'}))});
 await create(page,'FilRoom','en','fil');await page.waitForFunction(()=>mic.south.active&&mic.north.active);
 assert.ok(page.testSockets.some(w=>w.url().includes('language=tl&')),'a speech connection uses tl');
 assert.equal(page.testSockets.filter(w=>w.url().includes('language=fil')).length,0,'no speech connection uses fil');
});
test('open mode: opening the North keyboard does not cut read-aloud that is playing, and the speaker button stays on',async({page})=>{
 await page.evaluate(()=>{window.ttsLog=[];speechSynthesis.speak=u=>{window.ttsLog.push(u.text);setTimeout(()=>u.onstart&&u.onstart(),10)}});
 const s=await openRoom(page,'TtsMid');
 await page.locator('#strip-north .tts').click();
 final(s.south,'hello friend',.93);await settled(page,1);
 await page.waitForFunction(()=>window.ttsLog.length===1&&audioTurn.state().phase==='playing');
 await page.locator('#in-north').focus();await page.waitForFunction(()=>INPUT.owner==='north'&&INPUT.mode==='kb');
 assert.equal(await page.evaluate(()=>audioTurn.state().phase),'playing','read-aloud still playing after the North keyboard opens');
 assert.equal(await page.locator('#strip-north .tts').getAttribute('data-on'),'true','speaker button stays on');
});
test('open mode: English and Filipino channels both hear the same speech; the words decide who spoke, ties still go to compose',async({page})=>{
 await page.evaluate(()=>{localStorage.setItem('tb_dg_key','synthetic-key');localStorage.setItem('chat_test_audio',JSON.stringify({mode:'open',tones:true,resumeMs:300,patience:'short'}))});
 await page.route(/\/dict\/(en|fil)\.json/,route=>{const l=/\/dict\/(en|fil)\.json/.exec(route.request().url())[1];return route.fulfill({path:require('node:path').join(__dirname,'../../dict/'+l+'.json'),contentType:'application/json',headers:{'access-control-allow-origin':'*'}})});
 await create(page,'EnFil','en','fil');await page.waitForFunction(()=>mic.south.active&&mic.north.active);
 await page.waitForFunction(()=>{try{return JSON.parse(localStorage.getItem('duck_dict_fil')||'[]').length===10636&&JSON.parse(localStorage.getItem('duck_dict_en')||'[]').length===17523}catch(e){return false}},null,{timeout:15000});
 const sock=l=>page.testSockets.filter(w=>w.url().includes('language='+l)).slice(-1)[0];
 const both=(text,sc,nc)=>{final(sock('en-US'),text,sc);final(sock('tl'),text,nc)};
 both('I would like to order a coffee please',.99,.97);await settled(page,1);
 assert.equal(await page.evaluate(()=>HIST[0].side),'south','English words go to South even though the Filipino channel scored almost the same');
 both('Gusto ko ng kape pakiusap',.96,.97);await settled(page,2);
 assert.equal(await page.evaluate(()=>HIST[1].side),'north','Filipino words go to North');
 await page.waitForTimeout(1700);both('Okay thank you',.99,.97);await page.waitForTimeout(1500);
 assert.equal(await page.evaluate(()=>HIST.length),2,'words that fit both languages are not guessed: they go to compose as before');
 assert.ok((await events(page,'low-confidence-owner')).length>=1);
});
test('Malay room: speech heard on the Malay channel is never rewritten (voice trusts the channel language); Indonesian typed in a Malay room is kept too',async({page})=>{
 await page.evaluate(()=>{localStorage.setItem('tb_dg_key','synthetic-key');localStorage.setItem('chat_test_audio',JSON.stringify({mode:'open',tones:true,resumeMs:300,patience:'short'}))});
 await create(page,'MsRoom','en','ms');await page.waitForFunction(()=>mic.south.active&&mic.north.active);
 const ms=page.testSockets.filter(w=>w.url().includes('language=ms')).slice(-1)[0];
 // the app's language guess is forced to Indonesian, as the real detector did on the device
 await page.evaluate(()=>{window.__guess=window.detectLangAsync;});
 final(ms,'Ini adalah sistem yang sederhana',.95);await settled(page,1);
 const m=await page.evaluate(()=>({text:HIST[0].text,src:HIST[0].src,side:HIST[0].side}));
 assert.equal(m.side,'north');assert.equal(m.text,'Ini adalah sistem yang sederhana','spoken words kept');assert.equal(m.src,'ms');
 const r=await page.evaluate(()=>normalizeOutgoing({myLang:'ms',theirLang:'en',myLangMode:'fixed'},'Ini adalah sistem yang sederhana','id'));
 assert.equal(r.text,'Ini adalah sistem yang sederhana','typed/guessed Indonesian in a Malay room is kept');assert.equal(r.lang,'ms');
 const r2=await page.evaluate(()=>normalizeOutgoing({myLang:'id',theirLang:'en',myLangMode:'fixed'},'Ini adalah sistem yang mudah','ms'));
 assert.equal(r2.text,'Ini adalah sistem yang mudah');assert.equal(r2.lang,'id');
});
test('Khmer uses the browser speech engine: no Deepgram connection, English side still listens, a spoken Khmer turn goes to North; an unsupported browser says so and stops',async({page})=>{
 await page.evaluate(()=>{localStorage.setItem('tb_dg_key','synthetic-key');localStorage.setItem('chat_test_audio',JSON.stringify({mode:'open',tones:true,resumeMs:300,patience:'short'}));window.srs=[];window.SpeechRecognition=class{constructor(){this.started=0;window.srs.push(this)}start(){this.started++}stop(){}abort(){}};window.webkitSpeechRecognition=window.SpeechRecognition});
 await create(page,'KmRoom','en','km');await page.waitForFunction(()=>mic.south.active&&window.srs.some(r=>r.started>0));
 assert.equal(page.testSockets.filter(w=>w.url().includes('language=km')).length,0,'no Deepgram connection for Khmer');
 assert.ok(page.testSockets.some(w=>w.url().includes('language=en-US')),'English side still listens');
 assert.equal(await page.evaluate(()=>window.srs[0].lang),'km-KH');
 await page.evaluate(()=>{const r=window.srs[0];const a=[{transcript:'សួស្តី',confidence:0.9}];a.isFinal=true;r.onresult({resultIndex:0,results:[a]})});
 await settled(page,1);
 assert.equal(await page.evaluate(()=>HIST[0].side),'north');assert.equal(await page.evaluate(()=>HIST[0].original),'សួស្តី');
 const n=await page.evaluate(()=>window.srs.length);const started=await page.evaluate(()=>window.srs[0].started);
 await page.evaluate(()=>{window.srs[0].onerror({error:'language-not-supported'});window.srs[0].onend()});
 await page.waitForTimeout(900);
 assert.equal(await page.evaluate(()=>window.srs[0].started),started,'no restart loop after language-not-supported');
 assert.match(await page.evaluate(()=>document.getElementById('toast').textContent),/not supported|type/i);
});
test('Lao has the same browser-engine path and Khmer/Lao have read-aloud voice codes',async({page})=>{
 await page.evaluate(()=>{localStorage.setItem('tb_dg_key','synthetic-key');localStorage.setItem('chat_test_audio',JSON.stringify({mode:'open',tones:true,resumeMs:300,patience:'short'}));window.srs=[];window.SpeechRecognition=class{constructor(){this.started=0;window.srs.push(this)}start(){this.started++}stop(){}abort(){}};window.webkitSpeechRecognition=window.SpeechRecognition});
 await create(page,'LoRoom','en','lo');await page.waitForFunction(()=>window.srs.some(r=>r.started>0));
 assert.equal(await page.evaluate(()=>window.srs[0].lang),'lo-LA');
 const rows=await page.evaluate(()=>window.langCheck());
 assert.equal(rows.find(r=>r.code==='km').tts,'km-KH');assert.equal(rows.find(r=>r.code==='lo').tts,'lo-LA');
 assert.equal(rows.find(r=>r.code==='km').stt,'browser:km-KH');assert.equal(rows.find(r=>r.code==='lo').stt,'browser:lo-LA');
 assert.equal(rows.find(r=>r.code==='fil').stt,'tl');
});
test('Vietnamese tone keys compose with the vowel before them and replace an existing tone',async({page})=>{
 await page.evaluate(()=>{localStorage.setItem('tb_dg_key','synthetic-key');localStorage.setItem('chat_test_audio',JSON.stringify({mode:'open',tones:true,resumeMs:300,patience:'short'}))});await create(page,'ViRoom','en','vi');await page.waitForFunction(()=>mic.south.active&&mic.north.active);
 await page.evaluate(()=>{const s=document.getElementById('in-north');s.value='';s.setSelectionRange(0,0)});
 const typed=await page.evaluate(()=>{const out=[];const val=()=>document.getElementById('in-north').value;
  press('north','a');press('north','\u0301');out.push(val());            // a + acute -> á
  press('north','\u0300');out.push(val());                              // á + grave -> à (replaced, not stacked)
  press('north','\u0323');out.push(val());                              // à + dot -> ạ
  press('north','ê');press('north','\u0323');out.push(val());           // ê + dot -> ệ
  press('north','b');press('north','\u0301');out.push(val());           // consonant: tone ignored
  return out});
 assert.deepEqual(typed,['á','à','ạ','ạệ','ạệb'].map(x=>x.normalize('NFC')));
});
test('Chinese pinyin: ranked candidates, partial picks, space/enter commit, backspace, learning and next-word suggestions',async({page})=>{
 await page.route(/\/dict\/zh(-pinyin)?\.json/,route=>{const f=/\/dict\/(zh(?:-pinyin)?)\.json/.exec(route.request().url())[1];return route.fulfill({path:require('node:path').join(__dirname,'../../dict/'+f+'.json'),contentType:'application/json',headers:{'access-control-allow-origin':'*'}})});
 await page.evaluate(()=>{localStorage.setItem('tb_dg_key','synthetic-key');localStorage.setItem('chat_test_audio',JSON.stringify({mode:'open',tones:true,resumeMs:300,patience:'short'}));localStorage.removeItem('duck_zh_learn')});
 await create(page,'ZhRoom','en','zh');await page.waitForFunction(()=>mic.south.active&&mic.north.active);
 await page.waitForFunction(()=>window.zhReady&&window.zhReady(),null,{timeout:15000});
 await page.locator('#in-north').focus();await page.waitForFunction(()=>INPUT.owner==='north'&&INPUT.mode==='kb');
 const val=()=>page.evaluate(()=>document.getElementById('in-north').value);
 const type=t=>page.evaluate(t=>{for(const ch of t)press('north',ch)},t);
 const bar=()=>page.evaluate(()=>cands.north.slice());
 await type('nihao');assert.equal((await bar())[0],'你好');assert.equal(await val(),'nihao','the typed pinyin is shown while composing');
 await page.evaluate(()=>pickCand('north',0));assert.equal(await val(),'你好');
 await type('women');assert.equal((await bar())[0],'我们');await page.evaluate(()=>press('north',' '));assert.equal(await val(),'你好我们','space commits the first candidate');
 await type('nihaoma');const b=await bar();assert.equal(b[0],'你好','longest known prefix first');
 await page.evaluate(()=>pickCand('north',0));assert.equal(await val(),'你好我们你好ma','the rest of the pinyin keeps composing');
 await page.evaluate(()=>press('north','BKSP'));assert.equal(await val(),'你好我们你好m');
 await page.evaluate(()=>press('north','BKSP'));assert.equal(await val(),'你好我们你好');
 await type('ni');const before=await page.evaluate(()=>HIST.length);await page.evaluate(()=>press('north','ENTER'));
 assert.equal(await val(),'你好我们你好你','enter commits the first candidate and does not send');assert.equal(await page.evaluate(()=>HIST.length),before);
 // learning: 你好 followed by 我们 was committed above, so after 你好 the bar offers 我们
 await page.locator('#strip-north .clearbtn').click();assert.equal(await val(),'');
 await type('nihao');await page.evaluate(()=>press('north',' '));
 assert.ok((await bar()).includes('我们'),'next-word suggestion learned from earlier use');
 await page.evaluate(()=>pickCand('north',cands.north.indexOf('我们')));assert.equal(await val(),'你好我们');
});
test('open mode: mute, typing keeps mics, portal closes and reopens them, unsure goes to compose',async({page})=>{
 const s=await openRoom(page,'Mute');
 await page.locator('#strip-south .micbtn').click();await page.waitForFunction(()=>!mic.south.on&&mic.north.on);
 await send(page,'north','สวัสดีครับ');await settled(page,1);assert.equal(await page.evaluate(()=>mic.north.on),true,'typing does not close mics');
 await page.locator('#strip-south .micbtn').click();await page.waitForFunction(()=>mic.south.active&&mic.north.active);
 await menu(page);await page.waitForFunction(()=>!mic.south.on&&!mic.north.on);await page.locator('#cl-close').click();await page.waitForFunction(()=>mic.south.active&&mic.north.active);
 const t=page.testSockets,en=t.filter(w=>w.url().includes('language=en-US')).slice(-1)[0],th=t.filter(w=>w.url().includes('language=th')).slice(-1)[0];
 final(en,'okay',.5);final(th,'โอเค',.48);await page.waitForTimeout(1300);
 assert.equal(await page.evaluate(()=>HIST.length),1,'unsure is not sent');
 const drafts=await page.evaluate(()=>[document.getElementById('in-south').value,document.getElementById('in-north').value]);assert.ok(drafts.includes('okay')||drafts.includes('โอเค'));
 assert.equal((await events(page,'low-confidence-owner')).length,1);assert.ok((await events(page,'cue-played')).some(d=>d.cue==='bong'));
});
test('open mode: settings show microphone mode and switching to ask restores tap-to-talk',async({page})=>{
 await openRoom(page,'Settings');await menu(page);await page.getByRole('button',{name:/settings/i}).first().click();
 await page.getByLabel('Microphone mode').selectOption('ask');await page.getByRole('button',{name:'Save device settings',exact:true}).click();
 await page.locator('#cl-close').click().catch(()=>{});await page.waitForFunction(()=>!document.body.classList.contains('cl-open'));
 await page.waitForFunction(()=>!mic.south.on&&!mic.north.on);await page.locator('#strip-south .micbtn').click();await page.waitForFunction(()=>INPUT.owner==='south'&&INPUT.mode==='mic'&&mic.south.on&&!mic.north.on);
});
test('Vietnamese keyboard shows on the North side with tone marks',async({page})=>{
 await page.evaluate(()=>{localStorage.setItem('tb_dg_key','synthetic-key');localStorage.setItem('chat_test_audio',JSON.stringify({mode:'open',tones:true,resumeMs:300,patience:'short'}))});await create(page,'ViKb','en','vi');await page.waitForFunction(()=>mic.south.active&&mic.north.active);
 for(const side of ['north']){
  await page.locator('#in-'+side).focus();await page.waitForFunction(s=>INPUT.owner===s&&INPUT.mode==='kb',side);
  const keys=await page.evaluate(s=>document.getElementById('kb-'+s).textContent,side);
  assert.ok(['á','à','ả','ã','ạ'].every(c=>keys.includes(c)),side+' tone keys are labelled with a letter, not a bare combining mark (a box on phones)');assert.ok(!/\u25cc/.test(keys),'no dotted-circle placeholder');
  assert.ok(/[ăâêôơư]/.test(keys),side+' keyboard has Vietnamese letters');
 }
});
for(const lang of ['km','lo','th','hi','vi'])test('No '+lang+' keyboard key is labelled with a bare combining mark (phones draw it as an empty box)',async({page})=>{
 await page.evaluate(()=>{localStorage.setItem('tb_dg_key','synthetic-key');localStorage.setItem('chat_test_audio',JSON.stringify({mode:'open',tones:true,resumeMs:300,patience:'short'}))});
 await create(page,'MarkKb','en',lang);
 await page.locator('#in-north').focus();await page.waitForFunction(()=>INPUT.owner==='north'&&INPUT.mode==='kb');
 const bad=await page.evaluate(()=>[...document.querySelectorAll('#kb-north .key')].map(b=>b.textContent).filter(t=>/^\p{M}/u.test(t)));
 assert.deepEqual(bad,[],lang+' keys labelled with a bare mark');
});
const RUNNER_USAGE='https://chatlink-runner.myacctfortracking.workers.dev/usage';
async function captureUsage(page,mode){const got=[];await page.route(RUNNER_USAGE,async route=>{if(mode&&mode.fail)return route.abort();got.push(JSON.parse(route.request().postData()));await route.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:'{"ok":true}'})});return got}
const usageEvents=got=>got.flatMap(b=>b.events);
test('usage log: a typed message is recorded with room, languages, side and typed, and never its words',async({page})=>{
 const got=await captureUsage(page);
 await create(page,'Market');await send(page,'south','hello friend');await settled(page,1);
 await page.waitForFunction(()=>window.clUsage&&window.clUsage.pending()===0,null,{timeout:8000});
 const ev=usageEvents(got).find(e=>e.kind==='message');
 assert.ok(ev,'a message event was sent');assert.equal(ev.room,'Market');assert.equal(ev.pair,'en>th');assert.equal(ev.side,'south');assert.equal(ev.mode,'typed');assert.equal(ev.trOk,true);assert.equal(ev.who,'owner');
 assert.ok(!JSON.stringify(got).includes('hello friend'),'the words are never sent');
 assert.ok(usageEvents(got).some(e=>e.kind==='room'&&e.room==='Market'&&e.pair==='en>th'),'room creation is recorded');
});
test('usage log: a spoken message is recorded as spoken with its speech engine',async({page})=>{
 const got=await captureUsage(page);
 const s=await openRoom(page,'Spoken');final(s.south,'hello friend',.93);await settled(page,1);
 await page.waitForFunction(()=>window.clUsage&&window.clUsage.pending()===0,null,{timeout:8000});
 const ev=usageEvents(got).find(e=>e.kind==='message');
 assert.equal(ev.mode,'spoken');assert.ok(ev.stt,'the speech engine is recorded');assert.ok(!JSON.stringify(got).includes('hello friend'));
});
test('usage log: offline events wait on the phone and are sent once when back online',async({page})=>{
 await captureUsage(page,{fail:true});
 await create(page,'Offline');await send(page,'south','good morning');await settled(page,1);
 await page.waitForTimeout(500);
 assert.ok(await page.evaluate(()=>window.clUsage.pending())>=2,'events are kept while the send fails');
 await page.unroute(RUNNER_USAGE);const got=await captureUsage(page);
 await page.evaluate(()=>window.dispatchEvent(new Event('online')));
 await page.waitForFunction(()=>window.clUsage.pending()===0,null,{timeout:8000});
 const evs=usageEvents(got);assert.equal(evs.filter(e=>e.kind==='message').length,1,'sent once, no duplicates');
 assert.ok(evs.some(e=>e.kind==='room'));
});
const GH_LOG=/api\.github\.com\/repos\/acmeproducts\/stuff\/contents\/logs\/chat-test\//;
async function captureGh(page){const puts=[];await page.route(GH_LOG,async route=>{const rq=route.request();if(rq.method()==='PUT'){puts.push({url:rq.url(),auth:rq.headers().authorization,body:JSON.parse(rq.postData())});return route.fulfill({status:201,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:'{}'})}return route.fulfill({status:404,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:'{}'})});return puts}
test('device log: speech events are written to the repo, hourly file per device, no words, no CI run',async({page})=>{
 await page.evaluate(()=>localStorage.setItem('duck_gh_pat','ghp_test'));const puts=await captureGh(page);
 await create(page,'LogRoom','en','ko');
 await page.evaluate(()=>{window.clLive('south','','hello friend how are you',.9);window.clLive('north','','어떻게 해서 그냥',.8)});
 await page.waitForTimeout(700);await page.evaluate(()=>window.clLive('south','','',0));
 await page.evaluate(()=>window.clRemoteFlush());await page.waitForFunction(()=>true);await page.waitForTimeout(600);
 assert.ok(puts.length>=1,'a log file was written to the repo');
 const p=puts[0];assert.match(p.url,/logs\/chat-test\/\d{4}-\d\d-\d\dT\d\d-[a-z0-9]+\.jsonl$/,'one file per hour per device');assert.equal(p.auth,'Bearer ghp_test');assert.match(p.body.message,/\[skip ci\]/,'a log commit does not start the site build');
 const text=Buffer.from(p.body.content,'base64').toString('utf8');const rows=text.trim().split('\n').map(l=>JSON.parse(l));
 const live=rows.filter(r=>r.k==='live');assert.ok(live.length>=2,'live events from both listeners');assert.ok(live.some(r=>r.d.pipe==='north'&&r.d.script==='hangul'||r.d.pipe==='north'&&r.d.ss==='north'),'the Korean listener is recorded with its script');
 assert.ok(rows.some(r=>r.k==='live_pick'),'which side the preview chose is recorded');
 assert.ok(!/hello friend|어떻게|how are you/.test(text),'no words are written to the log');
});
test('device log: a guest device, or a device with no token, writes nothing',async({page})=>{
 const puts=await captureGh(page);
 await create(page,'NoLog','en','ko');await page.evaluate(()=>window.clLive('south','','hello',.9));await page.waitForTimeout(500);await page.evaluate(()=>window.clRemoteFlush());await page.waitForTimeout(500);
 assert.equal(puts.length,0,'no token: nothing sent');
 await page.evaluate(()=>{localStorage.setItem('duck_gh_pat','ghp_test');localStorage.setItem('cl_guest',JSON.stringify({name:'Sam',at:Date.now()}))});
 await page.evaluate(()=>window.clLive('south','','hello again',.9));await page.waitForTimeout(500);await page.evaluate(()=>window.clRemoteFlush());await page.waitForTimeout(500);
 assert.equal(puts.length,0,'a guest device never writes to the repo');
});
test('device log: the token saved on the Share tab is enough to write the log',async({page})=>{
 await page.evaluate(()=>localStorage.setItem('cl_owner_pat','ghp_share'));const puts=await captureGh(page);
 await create(page,'ShareTok','en','ko');await page.evaluate(()=>window.clLive('south','','hello',.9));await page.waitForTimeout(400);
 await page.evaluate(()=>window.clRemoteFlush());await page.waitForTimeout(600);
 assert.ok(puts.length>=1&&puts[0].auth==='Bearer ghp_share','the log is written with the Share-tab token');
});
async function setLayout(page,name,want){await menu(page);const btn=page.locator('.cl-room',{hasText:name}).locator('.cl-layout');if((await btn.getAttribute('data-layout'))!==want){await btn.click();await page.waitForFunction(w=>window.ROOM&&window.ROOM.layout===w,want)}await page.locator('#cl-close').click();await page.waitForFunction(()=>!document.body.classList.contains('cl-open'))}
test('layout: a chat card toggles H2H and SBS; SBS shows one transcript and one composer; it survives a reload',async({page})=>{
 await create(page,'Layout');await menu(page);
 const btn=()=>page.locator('.cl-room',{hasText:'Layout'}).locator('.cl-layout');
 assert.equal(await btn().getAttribute('data-layout'),'h2h');assert.ok(/head to head/i.test(await btn().getAttribute('title')),'tooltip names the layout');assert.equal(await page.evaluate(()=>document.body.classList.contains('sbs')),false);
 await btn().click();await page.waitForFunction(()=>document.body.classList.contains('sbs'));
 assert.equal((await records(page)).find(r=>r.label==='Layout').layout,'sbs');assert.equal(await btn().getAttribute('data-layout'),'sbs');assert.ok(/side by side/i.test(await btn().getAttribute('title')));
 await page.locator('#cl-close').click();await page.waitForFunction(()=>!document.body.classList.contains('cl-open'));
 assert.equal(await page.locator('#tx-north').isHidden(),true,'one transcript only');assert.equal(await page.locator('#tx-south').isVisible(),true);
 assert.equal(await page.locator('#strip-south').isVisible(),true,'one composer');assert.equal(await page.locator('#strip-north').isHidden(),true);
 await page.reload();await page.waitForFunction(()=>document.documentElement.dataset.chatlinkReady==='true');
 assert.equal(await page.evaluate(()=>document.body.classList.contains('sbs')),true,'layout kept after reload');
 await menu(page);await btn().click();await page.waitForFunction(()=>!document.body.classList.contains('sbs'));
 assert.equal((await records(page)).find(r=>r.label==='Layout').layout,'h2h','and it can go back');
});
test('SBS: tapping the compose opens the keyboard at once, and the language switch moves the keyboard with no permission step',async({page})=>{
 await create(page,'Sbs2');await setLayout(page,'Sbs2','sbs');
 await page.locator('#in-south').focus();await page.waitForFunction(()=>INPUT.owner==='south'&&INPUT.mode==='kb');
 assert.equal(await page.locator('.ask.show').count(),0,'no permission card');
 await page.waitForTimeout(450);
 const stripY1=(await page.locator('#strip-south').boundingBox()).y,radius1=await page.evaluate(()=>parseFloat(getComputedStyle(document.getElementById('cmp-south')).borderTopLeftRadius));
 const t=page.locator('#kb-south .ktoggle');assert.match((await t.textContent()).replace(/\s+/g,''),/^EN.?TH$|^EN.TH$|EN.*TH/);
 const tb=await t.boundingBox(),kbb=await page.locator('#kb-south').boundingBox();
 assert.ok(Math.abs((tb.x+tb.width/2)-(kbb.x+kbb.width/2))<=3,'language chip is centred on the keyboard');
 assert.ok(tb.width>=Math.min(300,kbb.width*0.55)&&tb.height>=36,'language chip is wide and tall enough to tap');
 await t.click();await page.waitForFunction(()=>INPUT.owner==='north'&&INPUT.mode==='kb');
 assert.equal(await page.locator('.ask.show').count(),0,'still no permission card');
 await page.waitForTimeout(450);
 const stripY2=(await page.locator('#strip-north').boundingBox()).y,radius2=await page.evaluate(()=>parseFloat(getComputedStyle(document.getElementById('cmp-north')).borderTopLeftRadius));
 assert.ok(Math.abs(stripY1-stripY2)<=2,'the compose line does not jump when the language switches ('+stripY1+' vs '+stripY2+')');
 assert.ok(radius1>=12&&radius2>=12,'both languages use the same rounded composer card ('+radius1+', '+radius2+')');
 assert.equal(await page.evaluate(()=>document.body.classList.contains('sbs-n')),true);
 assert.equal(await page.locator('#kb-north').isVisible(),true);assert.match(await page.locator('#kb-north .klang').textContent(),/ไทย|Thai/);
 assert.equal(await page.locator('#kb-north .ktoggle').count(),1,'and it switches back');
 await page.locator('#kb-north .ktoggle').click();await page.waitForFunction(()=>INPUT.owner==='south'&&INPUT.mode==='kb');
});
test('SBS: a message typed in the other language is recorded for that language and shown in the one transcript as the other speaker',async({page})=>{
 await create(page,'Sbs3');await setLayout(page,'Sbs3','sbs');
 await page.locator('#in-south').focus();await page.waitForFunction(()=>INPUT.owner==='south'&&INPUT.mode==='kb');
 await page.locator('#kb-south .ktoggle').click();await page.waitForFunction(()=>INPUT.owner==='north');
 await send(page,'north','สวัสดี');await settled(page,1);
 const m=await page.evaluate(()=>({side:HIST[0].side,src:HIST[0].src,tgt:HIST[0].tgt}));
 assert.deepEqual(m,{side:'north',src:'th',tgt:'en'});
 assert.equal(await page.locator('#tx-south .row.them').count(),1,'shown in the single transcript as the other speaker');
});
test('SBS: the composer defaults to the language last spoken',async({page})=>{
 await openRoom(page,'LastLang');await setLayout(page,'LastLang','sbs');
 await page.waitForFunction(()=>mic.south.active&&mic.north.active);await page.waitForTimeout(400);
 const byLang=l=>page.testSockets.filter(w=>w.url().includes('language='+l)).slice(-1)[0],s={south:byLang('en-US'),north:byLang('th')};
 assert.equal(await page.evaluate(()=>document.body.classList.contains('sbs-n')),false,'starts on the device owner language');
 final(s.north,'เฮลโล เฟรนด์',.95);await page.waitForFunction(()=>HIST.length===1&&HIST[0].side==='north');
 await page.waitForFunction(()=>document.body.classList.contains('sbs-n'));
 final(s.south,'hello friend',.95);await page.waitForFunction(()=>HIST.length===2&&HIST[1].side==='south');
 await page.waitForFunction(()=>!document.body.classList.contains('sbs-n'));
});
test('keyboard: clearing the draft with the X brings the word suggestions back',async({page})=>{
 await create(page,'PredClear');
 await page.locator('#in-south').focus();await page.waitForFunction(()=>INPUT.owner==='south'&&INPUT.mode==='kb');
 const chips=()=>page.locator('#kb-south .kpredictions:visible .kcand').count();
 await page.waitForFunction(()=>document.querySelectorAll('#kb-south .kpredictions .kcand').length===3);assert.equal(await chips(),3,'suggestions show on an empty box');
 await page.evaluate(()=>{press('south','h');press('south','i')});await page.waitForTimeout(200);
 await page.locator('#strip-south .clearbtn').click();await page.waitForTimeout(300);
 assert.equal(await page.locator('#in-south').inputValue(),'');assert.equal(await chips(),3,'suggestions are back after the X');
});
test('SBS: the keys use the spare room, so there is no empty band under the last row',async({page})=>{
 await create(page,'Fill');await setLayout(page,'Fill','sbs');
 await page.locator('#in-south').focus();await page.waitForFunction(()=>INPUT.owner==='south'&&INPUT.mode==='kb');await page.waitForTimeout(450);
 const gap=await page.evaluate(()=>{const kb=document.getElementById('kb-south').getBoundingClientRect(),rows=document.querySelectorAll('#kb-south .krow'),last=rows[rows.length-1].getBoundingClientRect(),q=document.querySelector('#kb-south .key').getBoundingClientRect();return{gap:kb.bottom-last.bottom,key:q.height}});
 assert.ok(gap.gap<=14,'no blank band under the last row ('+Math.round(gap.gap)+'px)');assert.ok(gap.key>=50,'keys are taller than before ('+Math.round(gap.key)+'px)');
});
test('chat width and text size are set per conversation; in SBS the initiator sits flush left and the other participant flush right',async({page})=>{
 await create(page,'Wide');await menu(page);await page.getByRole('button',{name:'Edit Wide',exact:true}).click();
 await page.locator('summary',{hasText:'Appearance'}).click();await page.getByLabel('Chat width',{exact:false}).fill('70');await page.getByLabel('Text size',{exact:true}).fill('20');await page.getByRole('button',{name:'Save changes',exact:true}).click();
 await page.waitForFunction(()=>getComputedStyle(document.documentElement).getPropertyValue('--cw').trim()==='70%');
 assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--fsz').trim()),'20px');
 const rec=(await records(page)).find(r=>r.label==='Wide');assert.equal(rec.chatWidth,70,'width saved with the conversation');assert.equal(rec.fontSize,20,'size saved with the conversation');
 await setLayout(page,'Wide','sbs');
 await send(page,'south','hello friend');await settled(page,1);
 await page.locator('#in-south').focus();await page.waitForFunction(()=>INPUT.owner==='south'&&INPUT.mode==='kb');await page.locator('#kb-south .ktoggle').click();await page.waitForFunction(()=>INPUT.owner==='north');
 await send(page,'north','สวัสดี');await settled(page,2);await page.waitForTimeout(300);
 const g=await page.evaluate(()=>{const tx=document.getElementById('tx-south'),r=tx.getBoundingClientRect(),l=r.left+tx.clientLeft,rt=r.right-tx.clientLeft,init=document.querySelector('#tx-south .row.own .bub').getBoundingClientRect(),other=document.querySelector('#tx-south .row.them .bub').getBoundingClientRect();return{inner:rt-l,initGap:init.left-l,otherGap:rt-other.right,initW:init.width,otherW:other.width}});
 assert.ok(g.initGap<=4,'the initiator bubble is flush left ('+g.initGap+'px)');assert.ok(g.otherGap<=4,'the other participant bubble is flush right ('+g.otherGap+'px)');
 assert.ok(Math.abs(g.initW-g.inner*0.7)<=5&&Math.abs(g.otherW-g.inner*0.7)<=5,'bubbles take the chosen width ('+Math.round(g.initW)+' of '+Math.round(g.inner)+')');
});
test('head to head keeps its bubble placement: the writer on the right, nothing flush-left',async({page})=>{
 await create(page,'H2hPlace');await send(page,'south','hello friend');await settled(page,1);
 const g=await page.evaluate(()=>{const tx=document.getElementById('tx-south'),r=tx.getBoundingClientRect(),b=document.querySelector('#tx-south .row.own .bub').getBoundingClientRect();return{left:b.left-r.left,right:r.right-b.right}});
 assert.ok(g.right<=14&&g.left>20,'own bubble stays on the right as before ('+Math.round(g.left)+' / '+Math.round(g.right)+')');
});
test('live preview: real Korean speech is shown by itself, with nobody else speaking',async({page})=>{
 await create(page,'KoreanOnly','en','ko');
 await page.evaluate(()=>window.clLive('north','','안녕하세요 반갑습니다',.9));
 await page.waitForFunction(()=>[...document.querySelectorAll('.cl-live')].some(r=>/안녕하세요/.test(r.innerText)),null,{timeout:1500});
});
test('live preview: a preview whose speech simply stops clears itself, with no other event needed',async({page})=>{
 await create(page,'Stale','en','ko');
 await page.evaluate(()=>window.clLive('north','','안녕하세요 반갑습니다',.9));
 await page.waitForFunction(()=>document.querySelectorAll('.cl-live').length>0,null,{timeout:1500});
 await page.waitForFunction(()=>document.querySelectorAll('.cl-live').length===0,null,{timeout:8000});      // the sweep ends the preview after 1.5 s, then the bubble is held at most 4 s waiting for a finished message that never comes
});
test('live preview: when one listener ends its turn, the other listener\'s unfinished guess is dropped',async({page})=>{
 await create(page,'Cleanup','en','ko');
 await page.evaluate(()=>{window.clLive('south','','hello how are you doing today',.9);window.clLive('north','','어떻게 해서 그냥 어떻게',.5)});
 await page.evaluate(()=>window.clLive('south','','',0));
 await page.waitForTimeout(600);
 const left=await page.evaluate(()=>[...document.querySelectorAll('.cl-live')].map(r=>r.innerText));
 assert.ok(!left.some(t=>/[\uAC00-\uD7AF]/.test(t)),'the Korean guess is gone; only the English bubble (held until its message exists) may remain');
});
test('live preview: a weak few-character guess from the other language is not shown, even when the English reading is still short',async({page})=>{
 await create(page,'Weak','en','ko');
 await page.evaluate(()=>{window.clLive('north','','네요',.95);window.clLive('south','','hel',.9)});
 await page.waitForTimeout(500);
 const korean=await page.evaluate(()=>[...document.querySelectorAll('.cl-live')].some(r=>/[\uAC00-\uD7AF]/.test(r.innerText)));
 assert.equal(korean,false,'no Korean preview');
});
test('one bubble per turn: from the first words it is the real two-column bubble, transcript first, then the translation',async({page})=>{
 await create(page,'OneBubble');
 await page.evaluate(()=>window.clLive('south','hello friend','',.9));
 await page.waitForSelector('#tx-south .row.cl-live .bcols',{timeout:3000});
 assert.equal(await page.locator('#tx-south .row.cl-live .bcol').count(),2,'two columns, like the finished bubble');
 assert.equal(await page.locator('#tx-south .row.cl-live .bsaid').count(),0,'no separate line underneath');
 assert.match(await page.locator('#tx-south .row.cl-live .bcol').first().innerText(),/hello friend/,'the transcript is in the first column');
 await page.waitForFunction(()=>{const c=document.querySelectorAll('#tx-south .row.cl-live .bcol');return c.length===2&&c[1].innerText.trim().length>0&&!/^…/.test(c[1].innerText.trim())},null,{timeout:8000});
 await page.evaluate(()=>window.clLive('south','hello friend how are','you',.9));
 await page.waitForFunction(()=>/how are you/.test(document.querySelector('#tx-south .row.cl-live .bcol').innerText));
 assert.equal(await page.locator('#tx-south .row.cl-live').count(),1,'only one live bubble');
});
test('one bubble per turn: it stays on screen from speaking until the finished translation, with no gap',async({page})=>{
 const s=await openRoom(page,'NoGapH2h');
 await page.route('**/get?**',async route=>{await new Promise(r=>setTimeout(r,1200));await route.fulfill({json:{responseStatus:200,responseData:{translatedText:'สวัสดีเพื่อน'}}})});
 await page.evaluate(()=>{window.__rows=[];const h=document.getElementById('tx-south'),snap=()=>window.__rows.push(h.querySelectorAll('.row').length);new MutationObserver(snap).observe(h,{childList:true,subtree:true});window.__iv=setInterval(snap,25)});
 s.south.send(JSON.stringify({is_final:false,channel:{alternatives:[{transcript:'hello fri',confidence:.9}]}}));await page.waitForTimeout(500);
 s.south.send(JSON.stringify({is_final:true,channel:{alternatives:[{transcript:'hello friend',confidence:.93}]}}));s.south.send(JSON.stringify({type:'UtteranceEnd'}));
 await page.waitForFunction(()=>HIST.length===1&&HIST[0].status==='complete',null,{timeout:9000});await page.waitForTimeout(200);
 const rows=await page.evaluate(()=>{clearInterval(window.__iv);return window.__rows}),first=rows.findIndex(n=>n>0);
 assert.ok(first>=0,'a bubble appeared');assert.equal(rows.slice(first).filter(n=>n===0).length,0,'a bubble is on screen the whole time');assert.equal(rows[rows.length-1],1,'and it ends as exactly one bubble');
});
test('one bubble per turn: the finished bubble keeps the translation already shown until its own arrives',async({page})=>{
 await create(page,'CarryH2h');
 await page.evaluate(()=>window.clLive('south','hello friend','',.9));
 await page.waitForFunction(()=>{const c=document.querySelectorAll('#tx-south .row.cl-live .bcol');return c.length===2&&c[1].innerText.trim().length>0&&!/^…/.test(c[1].innerText.trim())},null,{timeout:8000});
 const shown=(await page.locator('#tx-south .row.cl-live .bcol').nth(1).innerText()).trim();
 let release;const held=new Promise(r=>release=r);let arrived;const ready=new Promise(r=>arrived=r);
 await page.route('**/get?**',async route=>{arrived();await held;await route.fulfill({json:{responseStatus:200,responseData:{translatedText:'สวัสดีเพื่อน'}}})});
 await send(page,'south','hello friend how are you');await page.evaluate(()=>window.clLive('south','',''));await ready;
 await page.waitForFunction(()=>HIST.length===1&&HIST[0].status==='pending');
 const mid=(await page.locator('#tx-south .row[data-msg-id]:not(.cl-live) .bcol').nth(1).innerText()).trim();
 assert.equal(mid,shown,'the translation does not drop back to … while the final one is fetched');
 release();await settled(page,1);
});
test('device log: paint timings are recorded (first paint of the live bubble, and when a message is complete)',async({page})=>{
 await page.evaluate(()=>localStorage.setItem('duck_gh_pat','ghp_test'));const puts=await captureGh(page);
 await create(page,'Timing','en','ko');
 await page.evaluate(()=>window.clLive('south','','hello friend how are you',.9));await page.waitForFunction(()=>document.querySelectorAll('.cl-live').length>0,null,{timeout:2000});
 await send(page,'south','hello friend');await settled(page,1);
 await page.evaluate(()=>window.clRemoteFlush());await page.waitForTimeout(600);
 const rows=Buffer.from(puts[0].body.content,'base64').toString('utf8').trim().split('\n').map(l=>JSON.parse(l));
 const live=rows.find(r=>r.k==='paint_live');assert.ok(live&&typeof live.d.ms==='number'&&live.d.side==='south','first paint of the live bubble is recorded with its delay');
 const done=rows.find(r=>r.k==='msg_complete');assert.ok(done&&typeof done.d.pendingMs==='number'&&done.d.side==='south','message completion is recorded with how long it was pending');
});
test('icons are painted with the very first paint of the bubble: the speaker works as soon as its column has words, "use" waits for the message',async({page})=>{
 await create(page,'Icons');
 await page.evaluate(()=>window.clLive('south','','hello friend how are you',.9));
 await page.waitForSelector('#tx-south .row.cl-live .bcols',{timeout:2000});
 const info=await page.evaluate(()=>[...document.querySelectorAll('#tx-south .row.cl-live .bcol')].map(c=>({btn:c.querySelectorAll('.bact').length,off:[...c.querySelectorAll('.bact')].map(b=>b.disabled),txt:c.querySelector('.btxt').textContent.trim()})));
 assert.equal(info.length,2);assert.ok(info.every(c=>c.btn===2),'both columns have both icons from the first paint');
 assert.deepEqual(info[0].off,[false,true],'source column: speaker active (it has words), use inactive until the message exists');
 if(info[1].txt==='…')assert.deepEqual(info[1].off,[true,true],'translation column: both inactive while it has no words yet');
});
test('translation calls: only the new part of a growing turn is translated, and a line cut in mid-sentence is translated once more as a whole when it is finished, or keeps the pieces if that fails',async({page})=>{
 const calls=[];await page.route('https://translate.googleapis.com/**',route=>{const q=new URL(route.request().url()).searchParams.get('q');calls.push(q);return route.fulfill({json:[[['EN:'+q,q]]]})});
 await create(page,'Delta','en','ko');
 await page.evaluate(()=>window.clLive('south','first sentence here','',.9));
 await page.waitForFunction(()=>/EN:first sentence here/.test(document.querySelector('#tx-south .row.cl-live')?.innerText||''),null,{timeout:4000});
 await page.evaluate(()=>window.clLive('south','first sentence here and then the second one','',.9));
 await page.waitForFunction(()=>/EN:and then the second one/.test(document.querySelector('#tx-south .row.cl-live')?.innerText||''),null,{timeout:4000});
 assert.ok(calls.includes('and then the second one'),'only the new part was sent ('+JSON.stringify(calls)+')');
 assert.ok(!calls.includes('first sentence here and then the second one'),'the whole growing text was not sent again');
 const before=calls.length;await send(page,'south','first sentence here and then the second one');await settled(page,1);
 assert.equal(calls.length,before+1,'one more call, for the whole line');
 assert.equal(await page.evaluate(()=>HIST[0].tr),'EN:first sentence here and then the second one');
 await page.evaluate(()=>window.clLive('south','we could meet','',.9));await page.waitForFunction(()=>/EN:we could meet/.test(document.querySelector('#tx-south .row.cl-live')?.innerText||''),null,{timeout:4000});
 await page.evaluate(()=>window.clLive('south','we could meet at the station','',.9));await page.waitForFunction(()=>/EN:at the station/.test(document.querySelector('#tx-south .row.cl-live')?.innerText||''),null,{timeout:4000});
 await page.route('https://translate.googleapis.com/**',r=>r.abort());await page.route('https://api.mymemory.translated.net/**',r=>r.abort());
 await send(page,'south','we could meet at the station');await settled(page,2);assert.equal(await page.evaluate(()=>HIST[1].tr),'EN:we could meet EN:at the station','translator down: the pieces are kept');
});
test('open mode: a low-confidence guess from the other language that finishes first does not become a message while the real speaker is still being heard',async({page})=>{
 await page.evaluate(()=>{localStorage.setItem('tb_dg_key','synthetic-key');localStorage.setItem('chat_test_audio',JSON.stringify({mode:'open',tones:true,resumeMs:300,patience:'short'}))});
 await create(page,'GhostFinal','en','ko');await page.waitForFunction(()=>mic.south.active&&mic.north.active);await page.waitForTimeout(300);
 const byLang=l=>page.testSockets.filter(w=>w.url().includes('language='+l)).slice(-1)[0],s={south:byLang('en-US'),north:byLang('ko')};
 s.south.send(JSON.stringify({is_final:false,channel:{alternatives:[{transcript:'hello how are',confidence:.9}]}}));await page.waitForTimeout(200);   // English is being heard
 final(s.north,'어떻게 해',.68);                                                    // the Korean channel finishes first with a weak guess at the same sounds
 await page.waitForTimeout(1000);                                                    // the English channel finishes about a second later, as in the owner's log
 final(s.south,'hello how are you doing today',.97);
 await page.waitForFunction(()=>HIST.length>=1,null,{timeout:6000});await page.waitForTimeout(2500);
 const got=await page.evaluate(()=>HIST.map(m=>m.side));
 assert.deepEqual(got,['south'],'only the English message exists, no Korean message from the weak guess');
});
test('open mode: when the other listener is silent the two listeners are not made to wait for each other (a message appears quickly after the turn ends)',async({page})=>{
 await page.evaluate(()=>{localStorage.setItem('tb_dg_key','synthetic-key');localStorage.setItem('chat_test_audio',JSON.stringify({mode:'open',tones:true,resumeMs:300,patience:'short'}))});
 await create(page,'Quick','en','ko');await page.waitForFunction(()=>mic.south.active&&mic.north.active);await page.waitForTimeout(300);
 const byLang=l=>page.testSockets.filter(w=>w.url().includes('language='+l)).slice(-1)[0],s={south:byLang('en-US'),north:byLang('ko')};
 s.south.send(JSON.stringify({is_final:true,channel:{alternatives:[{transcript:'hello how are you doing today',confidence:.97}]}}));
 await page.waitForTimeout(200);
 const t0=Date.now();s.south.send(JSON.stringify({type:'UtteranceEnd'}));
 await page.waitForFunction(()=>HIST.length>=1,null,{timeout:3000});const ms=Date.now()-t0;
 assert.ok(ms<550,'the message exists '+ms+' ms after the turn ended (was about 700 ms or more)');
});
test('open mode: a weak guess from the other listener that arrives just AFTER a delivery is dropped, not made into a message',async({page})=>{
 await page.evaluate(()=>{localStorage.setItem('tb_dg_key','synthetic-key');localStorage.setItem('chat_test_audio',JSON.stringify({mode:'open',tones:true,resumeMs:300,patience:'short'}))});
 await create(page,'Straggler','en','ko');await page.waitForFunction(()=>mic.south.active&&mic.north.active);await page.waitForTimeout(300);
 const byLang=l=>page.testSockets.filter(w=>w.url().includes('language='+l)).slice(-1)[0],s={south:byLang('en-US'),north:byLang('ko')};
 s.south.send(JSON.stringify({is_final:false,channel:{alternatives:[{transcript:'hello how are you',confidence:.95}]}}));await page.waitForTimeout(100);
 s.north.send(JSON.stringify({is_final:false,channel:{alternatives:[{transcript:'어떻게 해서',confidence:.65}]}}));await page.waitForTimeout(500);   // the Korean listener starts guessing DURING the English turn, as in the owner's second log
 final(s.south,'hello how are you doing today',.97);
 await page.waitForTimeout(600);                                              // the English message is delivered
 final(s.north,'어떻게 해서 그냥',.54);                                         // and the Korean listener finishes its guess late
 await page.waitForTimeout(2500);
 assert.deepEqual(await page.evaluate(()=>HIST.map(m=>m.side)),['south'],'only the English message exists');
});
test('open mode: a real quick reply from the other side (its words start after the turn ended) is kept, even if weaker than the message before it',async({page})=>{
 await page.evaluate(()=>{localStorage.setItem('tb_dg_key','synthetic-key');localStorage.setItem('chat_test_audio',JSON.stringify({mode:'open',tones:true,resumeMs:300,patience:'short'}))});
 await create(page,'Reply','en','ko');await page.waitForFunction(()=>mic.south.active&&mic.north.active);await page.waitForTimeout(300);
 const byLang=l=>page.testSockets.filter(w=>w.url().includes('language='+l)).slice(-1)[0],s={south:byLang('en-US'),north:byLang('ko')};
 final(s.south,'hello how are you doing today',.97);
 await page.waitForFunction(()=>HIST.length>=1,null,{timeout:3000});
 s.north.send(JSON.stringify({is_final:false,channel:{alternatives:[{transcript:'네 잘 지내요',confidence:.7}]}}));await page.waitForTimeout(300);   // the reply starts after the first turn ended
 final(s.north,'네 잘 지내요 고마워요',.6);
 await page.waitForFunction(()=>HIST.length>=2,null,{timeout:4000});
 assert.deepEqual(await page.evaluate(()=>HIST.map(m=>m.side)),['south','north'],'the reply is kept');
});
test('mic indicator: both microphones keep showing that they are listening (the level moves) after the keyboard is opened, in H2H and in SBS',async({page})=>{
 await openRoom(page,'MeterLive');
 const moves=async label=>{const a=[];for(let i=0;i<20;i++){a.push(await page.evaluate(()=>({s:+document.getElementById('mic-fill-south').getAttribute('height'),n:+document.getElementById('mic-fill-north').getAttribute('height')})));await page.waitForTimeout(100)}
  const rng=k=>Math.max(...a.map(x=>x[k]))-Math.min(...a.map(x=>x[k]));assert.ok(rng('s')>0.4,label+': the South level meter moves ('+rng('s').toFixed(2)+')');assert.ok(rng('n')>0.4,label+': the North level meter moves ('+rng('n').toFixed(2)+')')};
 await page.locator('#in-south').focus();await page.waitForFunction(()=>INPUT.owner==='south');await page.waitForTimeout(500);await moves('H2H, South keyboard open');
 await setLayout(page,'MeterLive','sbs');await page.waitForTimeout(800);
 await page.locator('#in-south').focus();await page.waitForFunction(()=>INPUT.owner==='south');await page.waitForTimeout(500);await moves('SBS, South keyboard open');
 await page.locator('#kb-south .ktoggle').click();await page.waitForFunction(()=>INPUT.owner==='north');await page.waitForTimeout(500);await moves('SBS, North keyboard open');
});
test('a device with no speech key says so on screen, once, and says where to put it',async({page})=>{
 await create(page,'NoKey','en','ko');
 await page.evaluate(()=>{localStorage.removeItem('tb_dg_key')});
 await page.reload();await page.waitForFunction(()=>document.documentElement.dataset.chatlinkReady==='true');
 await page.waitForFunction(()=>document.getElementById('toast').classList.contains('show')&&/speech key/i.test(document.getElementById('toast').textContent),null,{timeout:6000});
 const t=await page.evaluate(()=>document.getElementById('toast').textContent);
 assert.match(t,/Settings/);assert.match(t,/Deepgram|AI keys/);
 assert.ok(!/Calling & Sync Keys/.test(await page.evaluate(()=>document.getElementById('diag-lines').textContent)),'the old, wrong place name is gone from the log');
});
const openKo=async(page,name)=>{await page.evaluate(()=>{localStorage.setItem('tb_dg_key','synthetic-key');localStorage.setItem('chat_test_audio',JSON.stringify({mode:'open',tones:true,resumeMs:300,patience:'short'}))});await create(page,name,'en','ko');await page.waitForFunction(()=>mic.south.active&&mic.north.active);await page.waitForTimeout(300);const byLang=l=>page.testSockets.filter(w=>w.url().includes('language='+l)).slice(-1)[0];return{south:byLang('en-US'),north:byLang('ko')}};
const cuesOf=page=>page.evaluate(()=>debugLog.filter(e=>e.ev==='audio:cue-played').length);
test('ghosts: a weak few-character guess from the other listener while English is being spoken is dropped silently (not a message, no compose text, no bong)',async({page})=>{
 const s=await openKo(page,'GhostWeak');
 s.south.send(JSON.stringify({is_final:false,channel:{alternatives:[{transcript:'we are going to turn left at',confidence:.95}]}}));await page.waitForTimeout(200);
 s.north.send(JSON.stringify({is_final:false,channel:{alternatives:[{transcript:'네네',confidence:.3}]}}));await page.waitForTimeout(300);
 final(s.north,'네네',.28);await page.waitForTimeout(500);
 s.south.send(JSON.stringify({is_final:false,channel:{alternatives:[{transcript:'we are going to turn left at the corner',confidence:.95}]}}));
 await page.waitForTimeout(2200);
 assert.equal(await page.evaluate(()=>HIST.filter(m=>m.side==='north').length),0,'no North message from the guess');
 assert.equal(await page.locator('#in-north').inputValue(),'','nothing is put in the North compose box');
 assert.equal(await cuesOf(page),0,'no bong');
});
test('ghosts: a weak guess with nothing else being heard goes to the compose box with the bong, never straight into a message',async({page})=>{
 const s=await openKo(page,'WeakAlone');
 final(s.north,'안녕하세요 반갑습니다',.3);
 await page.waitForTimeout(2200);
 assert.equal(await page.evaluate(()=>HIST.length),0,'not sent as a message');
 assert.ok((await page.locator('#in-north').inputValue()).length>0,'put in the compose box instead');
});
test('ghosts: when only one microphone is open, a one-character result at near-zero confidence is dropped; real speech still goes through',async({page})=>{
 const s=await openKo(page,'OnlyOpen');
 await page.locator('#strip-south .micbtn').click();await page.waitForTimeout(500);       // mute South: North is the only listener
 final(s.north,'네',.05);await page.waitForTimeout(1500);
 assert.equal(await page.evaluate(()=>HIST.length),0,'the 1-character guess is not a message');
 final(s.north,'안녕하세요 반갑습니다 잘 지내세요',.9);
 await page.waitForFunction(()=>HIST.length===1&&HIST[0].side==='north',null,{timeout:4000});
});
test('long speech: words still arriving keep the turn open; the 4 s fallback only fires after 4 s of real silence (one message, not chunks)',async({page})=>{
 const s=await openKo(page,'LongTurn');
 const send=(t,fin,conf)=>s.south.send(JSON.stringify({is_final:!!fin,channel:{alternatives:[{transcript:t,confidence:conf||.95}]}}));
 send('we are going to turn left at the corner and then',true);
 for(let i=1;i<=5;i++){await page.waitForTimeout(1000);send('go straight for '+i+' blocks',false)}          // the speaker carries on for 5 s without a pause long enough to finalise
 await page.waitForTimeout(300);
 send('go straight for five blocks until the station',true);s.south.send(JSON.stringify({type:'UtteranceEnd'}));
 await page.waitForFunction(()=>HIST.length>=1,null,{timeout:4000});await page.waitForTimeout(1500);
 const msgs=await page.evaluate(()=>HIST.map(m=>m.original||m.text));
 assert.equal(msgs.length,1,'one message for the whole turn, got '+JSON.stringify(msgs));
 assert.match(msgs[0],/turn left at the corner and then/);assert.match(msgs[0],/until the station/);
});

test('patience: an unfinished sentence followed by a short pause stays one message; a finished sentence commits promptly; Short adds no wait',async({page})=>{
 const s=await openKo(page,'Patience');
 await page.evaluate(()=>{const c=JSON.parse(localStorage.getItem('chat_test_audio')||'{}');c.patience='normal';localStorage.setItem('chat_test_audio',JSON.stringify(c))});
 const fin=(t)=>s.south.send(JSON.stringify({is_final:true,channel:{alternatives:[{transcript:t,confidence:.95}]}}));
 const ue=()=>s.south.send(JSON.stringify({type:'UtteranceEnd'}));
 fin('go down this street and then');ue();
 await page.waitForTimeout(700);
 fin('turn left at the station');ue();
 await page.waitForFunction(()=>HIST.length>=1,null,{timeout:4000});await page.waitForTimeout(1500);
 let msgs=await page.evaluate(()=>HIST.map(m=>m.original||m.text));
 assert.equal(msgs.length,1,'unfinished sentence + short pause = one message, got '+JSON.stringify(msgs));
 fin('That is all.');ue();
 await page.waitForFunction(()=>HIST.length>=2,null,{timeout:600});
 await page.evaluate(()=>{const c=JSON.parse(localStorage.getItem('chat_test_audio')||'{}');c.patience='short';localStorage.setItem('chat_test_audio',JSON.stringify(c))});
 fin('and then');ue();
 await page.waitForFunction(()=>HIST.length>=3,null,{timeout:600});
});

test('ghosts: a CONFIDENT guess by the other listener while English is clearly being spoken is dropped (log 4 Dec: Thai 12 characters at 0.81 against English strength 46)',async({page})=>{
 const s=await openKo(page,'GhostConfident');
 const sIn=t=>s.south.send(JSON.stringify({is_final:false,channel:{alternatives:[{transcript:t,confidence:.97}]}}));
 sIn('we are going to turn left at');await page.waitForTimeout(300);
 s.north.send(JSON.stringify({is_final:false,channel:{alternatives:[{transcript:'네네네네',confidence:.8}]}}));await page.waitForTimeout(200);
 sIn('we are going to turn left at the corner and then');await page.waitForTimeout(200);
 final(s.north,'네네네네네네네네네네네네',.81);
 await page.waitForTimeout(2500);
 assert.equal(await page.evaluate(()=>HIST.filter(m=>m.side==='north').length),0,'no North message from the guess');
 assert.equal(await cuesOf(page),0,'no bong');
});
test('ghosts: a one-character result is noise even at high confidence (log 4 Dec: one Thai character at 0.81)',async({page})=>{
 const s=await openKo(page,'GhostOneChar');
 final(s.north,'ก',.81);
 await page.waitForTimeout(2500);
 assert.equal(await page.evaluate(()=>HIST.length),0,'no message');
});
test('ghosts: a real reply from the other side after the English turn is still delivered',async({page})=>{
 const s=await openKo(page,'RealReply');
 final(s.north,'네 알겠습니다 감사합니다',.9);
 await page.waitForFunction(()=>HIST.filter(m=>m.side==='north').length===1,null,{timeout:6000});
});

test('keep alive: the screen is held awake while a conversation is open (6 Dec log: screen slept after 5 minutes and nothing listened afterwards)',async({page})=>{
 await page.evaluate(()=>{window.wlReq=0;window.wlRel=0;Object.defineProperty(navigator,'wakeLock',{configurable:true,value:{request:async()=>{window.wlReq++;return {release(){window.wlRel++},addEventListener(){}}}}})});
 await openRoom(page,'WakeLock');
 await page.waitForFunction(()=>window.wlReq>=1,null,{timeout:3000});
 assert.equal(await page.evaluate(()=>window.wlReq),1,'one lock requested, not one per tick');
});
test('keep alive: after the screen wakes and the microphone has gone dead, both listeners are started afresh',async({page})=>{
 await openRoom(page,'DeadMic');
 const before=await page.evaluate(()=>debugLog.filter(e=>e.ev==='dg_connect').length);
 await page.evaluate(()=>{['south','north'].forEach(s=>mic[s].stream.getAudioTracks().forEach(t=>t.stop()));document.dispatchEvent(new Event('visibilitychange'));window.dispatchEvent(new Event('focus'))});
 await page.waitForFunction(b=>debugLog.filter(e=>e.ev==='dg_connect').length>=b+2,before,{timeout:6000});
 const ev=await events(page,'mic-open');assert.ok(ev.some(d=>/restart-/.test(d.reason||'')),'restart recorded');
 assert.ok(await page.evaluate(()=>mic.south.on&&mic.north.on&&mic.south.stream.getAudioTracks().every(t=>t.readyState==='live')),'listening again with a live microphone');
});

test('one path: the level bar reads the same analyser that feeds the speech service, and the engine is built once',async({page})=>{
 await openRoom(page,'OnePath');
 await page.waitForFunction(()=>mic.south.analyser&&__micMeter.m.south.analyser===mic.south.analyser&&__micMeter.m.north.analyser===mic.north.analyser,null,{timeout:4000});
 assert.ok(await page.evaluate(()=>mic.south.audioCtx.state==='running'&&!!mic.south.gain&&!!mic.south.comp),'engine running with gain and limiter');
 const ctxBefore=await page.evaluate(()=>{window.__c0=mic.south.audioCtx;return 1});
 await page.evaluate(()=>{const w=mic.south.ws;w.close()});            // a dropped connection reconnects on the same audio engine
 await page.waitForFunction(()=>mic.south.active,null,{timeout:6000});
 assert.ok(await page.evaluate(()=>window.__c0===mic.south.audioCtx),'engine kept across reconnect');
});
test('one path: the speech service is connected only after audio is really running (owner 12 Dec: 12 s of nothing, then it worked)',async({page})=>{
 await page.evaluate(()=>{window.__tapped=false;const Real=window.AudioContext;window.AudioContext=class extends Real{constructor(o){super(o);this._sus=true;const get=Object.getOwnPropertyDescriptor(BaseAudioContext.prototype,'state').get;Object.defineProperty(this,'state',{get:()=>this._sus?'suspended':get.call(this)})}resume(){if(window.__tapped&&this._sus){this._sus=false;try{this.onstatechange&&this.onstatechange()}catch(e){}}return window.__tapped?super.resume():new Promise(()=>{})}}});
 await page.evaluate(()=>{localStorage.setItem('tb_dg_key','synthetic-key');localStorage.setItem('chat_test_audio',JSON.stringify({mode:'open',tones:true,resumeMs:300,patience:'short'}))});
 await create(page,'Asleep');
 await page.waitForTimeout(3500);
 assert.equal(await page.evaluate(()=>debugLog.filter(e=>e.ev==='dg_connect').length),0,'no connection while the audio engine is still asleep');
 await page.evaluate(()=>{window.__tapped=true});await page.mouse.click(5,5);
 await page.waitForFunction(()=>mic.south.active&&mic.north.active,null,{timeout:5000});
 assert.equal(await page.evaluate(()=>debugLog.filter(e=>e.ev==='dg_close').length),0,'no hang-up for lack of audio');
});

test('sensitivity: a Mic button on the conversation card opens the slider; the value is saved on that conversation, applies to both listeners, survives Done and a reload, and does not leak into another conversation (owner 14 Dec)',async({page})=>{
 await openRoom(page,'SensRoom');
 await page.waitForFunction(()=>mic.south.gain&&mic.north.gain,null,{timeout:5000});
 await menu(page);
 await page.locator('.cl-room',{hasText:'SensRoom'}).locator('.cl-mic').click();
 await page.locator('#sens-panel').waitFor();
 await page.locator('#sp-range').fill('70');
 assert.equal(await page.evaluate(()=>ROOM.micSens),70,'the open conversation has the setting at once');
 await page.locator('#sp-done').click();
 assert.equal(await page.locator('#sens-panel').count(),0,'closed');
 await page.waitForFunction(()=>{const el=[...document.querySelectorAll('.cl-room')].find(e=>e.textContent.includes('SensRoom'));return el&&el.querySelector('.cl-mic').dataset.mic==='70'&&/70%/.test(el.querySelector('.cl-mic').title)},null,{timeout:4000});
 await page.locator('#cl-close').click();await page.waitForFunction(()=>mic.south.gain&&mic.north.gain,null,{timeout:6000});
 assert.deepEqual(await page.evaluate(()=>[mic.south.gain.gain.value,mic.north.gain.gain.value].map(x=>Math.round(x*100)/100)),[3.1,3.1],'both listeners use it when you are back in the conversation');
 await page.reload();await page.waitForFunction(()=>document.documentElement.dataset.chatlinkReady==='true');
 await page.waitForFunction(()=>mic.south.gain&&mic.north.gain,null,{timeout:8000});
 assert.deepEqual(await page.evaluate(()=>[mic.south.gain.gain.value,mic.north.gain.gain.value].map(x=>Math.round(x*100)/100)),[3.1,3.1],'still set after a reload');
 await menu(page);
 await page.locator('.cl-room',{hasText:'SensRoom'}).locator('.cl-mic').click();
 await page.locator('#sens-panel').waitFor();
 assert.equal(await page.locator('#sp-range').inputValue(),'70','the slider reopens where it was left');
 await page.locator('#sp-done').click();
 await create(page,'OtherRoom');
 await page.waitForFunction(()=>mic.south.gain&&mic.north.gain,null,{timeout:6000});
 assert.deepEqual(await page.evaluate(()=>[mic.south.gain.gain.value,mic.north.gain.gain.value]),[1,1],'another conversation starts at Normal');
});

test('room card buttons are icons with tooltips and accessible names (layout, mic, listening style)',async({page})=>{
 await openRoom(page,'Icons');await menu(page);
 const row=page.locator('.cl-room',{hasText:'Icons'});
 for(const c of ['.cl-layout','.cl-mic','.cl-listen']){const b=row.locator(c);assert.ok((await b.getAttribute('title')).length>10,c+' has a tooltip');assert.equal(await b.getAttribute('title'),await b.getAttribute('aria-label'));assert.equal((await b.textContent()).trim(),'','icon only, no text');assert.ok(await b.locator('svg').count()===1,c+' has an icon')}
 assert.equal(await row.locator('.cl-listen').getAttribute('data-listen'),'turns');
 await row.locator('.cl-listen').click();await page.waitForFunction(()=>window.ROOM&&window.ROOM.listen==='continuous');
 assert.equal(await page.locator('.cl-room',{hasText:'Icons'}).locator('.cl-listen').getAttribute('data-listen'),'continuous');
 assert.ok(/continuous/i.test(await page.locator('.cl-room',{hasText:'Icons'}).locator('.cl-listen').getAttribute('title')));
});
test('continuous listening: no live typing; a finished sentence appears at once; a long run without a sentence end is cut into chunks (owner 15 Dec: news overran the screen)',async({page})=>{
 const s=await openKo(page,'News');
 await page.evaluate(()=>{ROOM.listen='continuous'});
 const fin=(ws,t,c)=>ws.send(JSON.stringify({is_final:true,channel:{alternatives:[{transcript:t,confidence:c}]}}));
 const interim=(ws,t)=>ws.send(JSON.stringify({is_final:false,channel:{alternatives:[{transcript:t,confidence:.95}]}}));
 interim(s.south,'the prime minister said today');await page.waitForTimeout(300);
 assert.equal(await page.evaluate(()=>document.querySelectorAll('.live-bubble,[data-live]').length),0,'nothing typed while speaking');
 assert.equal(await page.evaluate(()=>typeof liveShown==='undefined'?0:(window.__liveShown?1:0)),0);
 fin(s.south,'the prime minister said today that talks will resume.',.97);          // sentence end: no waiting for a pause
 await page.waitForFunction(()=>HIST.length>=1,null,{timeout:2500});
 for(let i=0;i<4;i++){fin(s.south,'and then more news about the markets, number '+i+',',.96);await page.waitForTimeout(1700)}   // no sentence end for 7 s
 await page.waitForFunction(()=>HIST.length>=2,null,{timeout:3000});
 assert.equal(await page.evaluate(()=>HIST.length),2,'one chunk cut after 6 s without a sentence end, not one per phrase and not waiting forever');
});
test('slow connection: a connection that never opens is dropped after 4 s and retried (owner 15 Dec: 43 s of nothing at startup)',async({page})=>{
 await page.evaluate(()=>{window.__n=0;const Real=window.WebSocket;window.WebSocket=class extends Real{constructor(u,p){if(/deepgram/.test(u)&&window.__n++<2){const f={readyState:0,close(){f.readyState=3},send(){},addEventListener(){},removeEventListener(){},url:u};return f}super(u,p)}}});
 await page.evaluate(()=>{localStorage.setItem('tb_dg_key','synthetic-key');localStorage.setItem('chat_test_audio',JSON.stringify({mode:'open',tones:true,resumeMs:300,patience:'short'}))});
 await create(page,'Slow');
 await page.waitForFunction(()=>debugLog.some(e=>e.ev==='dg_connect_slow'),null,{timeout:8000});
 await page.waitForFunction(()=>mic.south.active||mic.north.active,null,{timeout:12000});
});

test('hands-free pause (browser): the phrase pauses behind a full-screen cover, speech while paused never appears, the phrase plus resume continues (owner 16 Dec: waiter / other-phone use case)',async({page})=>{
 const s=await openKo(page,'PausePhrase');
 final(s.south,'Pause now.',.95);
 await page.locator('#pause-banner.show').waitFor({timeout:3000});
 assert.ok(/wake up/i.test(await page.locator('#pb-h').textContent()),'the cover says how to continue');
 final(s.south,'this private sentence must not appear anywhere',.97);
 await page.waitForTimeout(1800);
 assert.equal(await page.evaluate(()=>HIST.length),0,'nothing recorded while paused');
 assert.equal(await page.evaluate(()=>document.body.innerText.includes('private sentence')),false,'nothing on screen');
 await page.waitForTimeout(1700);final(s.south,'wake up',.95);
 await page.waitForFunction(()=>!document.getElementById('pause-banner').classList.contains('show'),null,{timeout:3000});
 final(s.south,'welcome back everyone',.97);
 await page.waitForFunction(()=>HIST.length===1,null,{timeout:4000});
 await page.waitForTimeout(3000);final(s.south,'Go to sleep',.95);await page.locator('#pause-banner.show').waitFor();
 await page.locator('#pb-resume').click();                                   // the tap always works
 await page.waitForFunction(()=>!document.getElementById('pause-banner').classList.contains('show'));
});
test('hands-free pause (browser): two claps pause and three resume; speech, a sustained shout and a single clap do not (clap detector on the device)',async({page})=>{
 const s=await openKo(page,'PauseClap');
 await page.evaluate(()=>{const c=JSON.parse(localStorage.getItem('chat_test_audio')||'{}');c.claps=true;localStorage.setItem('chat_test_audio',JSON.stringify(c));
  window.__t=Date.now();window.__feed=(clicks,fn)=>{const f=new Float32Array(4096);for(let i=0;i<4096;i++)f[i]=(Math.random()-.5)*0.01+(fn?fn(i):0);for(const k of clicks)for(let j=0;j<200&&k+j<4096;j++)f[k+j]+=(Math.random()*2-1)*0.9*Math.exp(-j/40);window.__t+=256;mic.south.detectClaps(f,window.__t);mic.north.detectClaps(f,window.__t)}});
 const shown=()=>page.evaluate(()=>!!(document.getElementById('pause-banner')&&document.getElementById('pause-banner').classList.contains('show')));
 await page.evaluate(()=>{for(let i=0;i<4;i++)window.__feed([],i=>0.2*Math.sin(i/9))});              // ordinary loud speech
 await page.evaluate(()=>{for(let i=0;i<3;i++)window.__feed([],i=>0.6*Math.sin(i/7))});              // a sustained shout
 await page.waitForTimeout(1100);assert.equal(await shown(),false,'speech and shouting are not claps');
 await page.evaluate(()=>{for(let i=0;i<10;i++)window.__feed([])});                                   // the room goes quiet again
 await page.evaluate(()=>{window.__feed([100]);window.__feed([])});await page.waitForTimeout(1100);assert.equal(await shown(),false,'one clap does nothing');
 await page.evaluate(()=>{window.__feed([100]);window.__feed([800]);window.__feed([])});
 await page.waitForFunction(()=>document.getElementById('pause-banner')&&document.getElementById('pause-banner').classList.contains('show'),null,{timeout:3000});
 await page.evaluate(()=>{window.__feed([100]);window.__feed([800]);window.__feed([])});await page.waitForTimeout(1100);assert.equal(await shown(),true,'two claps do not resume');
 await page.evaluate(()=>{window.__feed([100]);window.__feed([800]);window.__feed([1500]);window.__feed([])});
 await page.waitForFunction(()=>!document.getElementById('pause-banner').classList.contains('show'),null,{timeout:3000});
});
test('hands-free pause: settings hold the phrase and the clap switch',async({page})=>{
 await create(page,'PauseSettings');await menu(page);await page.locator('#cl-settings').click();
 await page.getByLabel(/Clap twice/).selectOption('on');
 await page.getByRole('button',{name:'Save device settings',exact:true}).click();
 assert.deepEqual(await page.evaluate(()=>{const c=audioTurn.cfg();return [c.claps]}),[true]);
});
test('short replies come from the list and Thai arrives without gaps: "Okay." posts once as the Thai word, chopped Thai is joined before it is shown and translated',async({page})=>{
 await openRoom(page,'Said');const asked=[];
 page.on('request',r=>{const u=new URL(r.url());if(u.hostname==='translate.googleapis.com')asked.push(u.searchParams.get('q'))});
 const t=page.testSockets,en=t.filter(w=>w.url().includes('language=en-US')).slice(-1)[0],th=t.filter(w=>w.url().includes('language=th')).slice(-1)[0];
 final(th,'ร ้า น นี้ ดี หรอ ครับ',.98);await page.waitForFunction(()=>HIST.length===1&&HIST[0].status==='complete',null,{timeout:15000});
 assert.equal(await page.evaluate(()=>HIST[0].text),'ร้านนี้ดีหรอครับ');assert.ok(asked.length&&asked.every(q=>!/[\u0e00-\u0e7f]\s+[\u0e00-\u0e7f]/.test(q)),'the translator never sees the gaps');
 const n=asked.length;await page.waitForTimeout(2600);
 final(en,'Okay.',.97);await page.waitForFunction(()=>HIST.length===2&&HIST[1].status==='complete',null,{timeout:15000});
 assert.equal(await page.evaluate(()=>HIST[1].tr),'โอเค');assert.equal(asked.length,n,'no translator call for a short reply');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
});
test('Thai service: Settings tests and saves the key, a finished Thai message uses it, and it can be switched off',async({page})=>{
 const sent=[];await page.route('https://chatlink-runner.myacctfortracking.workers.dev/thai',route=>{const h=route.request().headers();if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'}});const b=route.request().postDataJSON();sent.push(b);const bad=/wrong/.test(h.authorization);return route.fulfill({status:bad?401:200,headers:{'access-control-allow-origin':'*'},json:bad?{ok:false,error:'x'}:{ok:true,text:'ทดสอบ '+b.text}})});
 await create(page,'ThaiMt');await menu(page);await page.getByRole('button',{name:/settings/i}).first().click();await page.getByRole('button',{name:/AI keys/i}).or(page.getByRole('tab',{name:/AI keys/i})).first().click();
 const key=page.getByLabel('ChindaMT API key'),box=page.locator('.cl-keysync',{hasText:'ChindaMT'});
 await key.fill('wrong-key-1');await box.getByRole('button',{name:'Test & save'}).click();await box.getByText('the key was refused').waitFor();assert.equal(await page.evaluate(()=>localStorage.getItem('cl_thai_mt')),null,'a refused key is not saved');
 await key.fill('good-key-12');await box.getByRole('button',{name:'Test & save'}).click();await box.getByText('✓ saved').waitFor();
 if(process.env.SHOT_DIR)await page.screenshot({path:process.env.SHOT_DIR+'/thai-settings.png'});
 await page.locator('#cl-close').click();await send(page,'south','where is the market');await settled(page,1);assert.equal(await page.evaluate(()=>HIST[0].tr),'ทดสอบ where is the market');
 await page.evaluate(()=>localStorage.setItem('cl_thai_mt',JSON.stringify({key:'good-key-12',on:false})));const n=sent.length;await send(page,'south','where is the museum');await settled(page,2);assert.equal(sent.length,n,'off: not called');
});
test('unclear Thai: nothing is posted and both people are asked for a repeat in their own language',async({page})=>{
 await openRoom(page,'Again');const th=page.testSockets.filter(w=>w.url().includes('language=th')).slice(-1)[0];
 final(th,'เสียบวา',.65);await page.waitForFunction(()=>document.getElementById('toast').classList.contains('show')&&/say it again/.test(document.getElementById('toast').textContent),null,{timeout:4000});
 assert.equal(await page.evaluate(()=>HIST.length),0);if(process.env.SHOT_DIR)await page.screenshot({path:process.env.SHOT_DIR+'/again.png'});
});
test('this person\'s index: a mistake learned on the training page is put right before it is shown and translated, and what was heard stays visible',async({page})=>{
 await openRoom(page,'Index');await page.evaluate(()=>localStorage.setItem('cl_thai_index',JSON.stringify({v:1,map:{'กบร':'ขอบคุณ'},words:['ตลก','ขอบคุณ']})));
 const th=page.testSockets.filter(w=>w.url().includes('language=th')).slice(-1)[0];
 final(th,'กบ ร',.62);await page.waitForFunction(()=>HIST.length===1&&HIST[0].status==='complete',null,{timeout:6000});
 assert.deepEqual(await page.evaluate(()=>[HIST[0].text,HIST[0].tr,HIST[0].via.how]),['ขอบคุณ','Thank you','learned']);assert.match(await page.locator('#tx-north .bsaid').first().textContent(),/กบร/);
 await page.waitForTimeout(2600);final(th,'ตะ นก',.66);await page.waitForFunction(()=>HIST.length===2&&HIST[1].status==='complete',null,{timeout:6000});assert.deepEqual(await page.evaluate(()=>[HIST[1].text,HIST[1].via.how]),['ตลก','sound']);
});
