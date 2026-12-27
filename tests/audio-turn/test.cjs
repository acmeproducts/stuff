// Controller gates, run without a browser: fake clock, fake speech, fake audio.
const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
// The controller lives inside chat-test.html; test it from there.
const html=fs.readFileSync(__dirname+'/../../'+(process.env.CHAT_FILE||'chatlink-next.html'),'utf8'),B='/* ===== audio-turn: begin ===== */',E='/* ===== audio-turn: end ===== */';
if(html.split(B).length!==2||html.split(E).length!==2)throw new Error('audio-turn markers missing');
const code=html.slice(html.indexOf(B)+B.length,html.indexOf(E));
function world(opts){
 opts=opts||{};let now=10000,timers=[],spoken=[],cancels=0,logs=[],diags=[],sent=[],composed=[],store={};
 const synth={cancel(){cancels++},speak(u){spoken.push(u)}};
 const osc=()=>({type:'',frequency:{value:0},connect(){},start(){},stop(){}}),gain=()=>({gain:{setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){}});
 const AC=opts.noAudio?undefined:function(){return{state:'running',currentTime:0,destination:{},createOscillator:osc,createGain:gain,decodeAudioData:(b,ok,bad)=>{bad(new Error('bad'))}}};
 const body={classList:{contains:c=>c==='cl-empty-room'?!!opts.empty:false}};
 const mk=side=>({on:false,started:0,stopped:0,start(){this.started++;if(opts.deny)return Promise.reject({name:'NotAllowedError'});this.on=true;return Promise.resolve()},hardStop(){this.stopped++;this.on=false}});
 const mic={south:mk('south'),north:mk('north')};
 const w={speechSynthesis:synth,localStorage:{getItem:k=>store[k]==null?null:store[k],setItem:(k,v)=>{store[k]=String(v)}},AudioContext:AC};
 const ctx={window:w,document:{hidden:false,body,addEventListener(){}},SpeechSynthesisUtterance:function(t){this.text=t},gL:l=>({tts:l}),norm:s=>String(s||'').trim(),
  log:(ev,d,l)=>logs.push({ev,d,l}),Date:{now:()=>now},setTimeout:(f,ms)=>{const t={at:now+ms,f};timers.push(t);return t},clearTimeout:t=>{timers=timers.filter(x=>x!==t)},Math,JSON,Object,String,Number,Array,Promise,Uint8Array,atob:x=>Buffer.from(x,'base64').toString('binary')};
 vm.runInNewContext(code,ctx);const a=w.audioTurn;
 const langs=Object.assign({south:'en',north:'th'},opts.langs);
 const toasts=[],liveEv={south:0,north:0};a.bind({words:opts.words,liveEv:s=>liveEv[s],speakerOn:()=>!!opts.speaker,mic,langOf:s=>langs[s],diag:(m,e)=>diags.push(m),toast(m){toasts.push(m)},send:(s,t)=>sent.push([s,t]),ownsMic:()=>false,paint(){},compose:(s,t)=>composed.push([s,t])});
 const advance=ms=>{const end=now+ms;for(;;){timers.sort((x,y)=>x.at-y.at);const t=timers[0];if(!t||t.at>end)break;timers.shift();now=t.at;t.f()}now=end};
 return {a,mic,logs,diags,sent,composed,spoken,store,langs,synth,advance,toasts,liveEv,now:()=>now,get cancels(){return cancels},tick:()=>new Promise(r=>setImmediate(r)),ev:n=>logs.filter(x=>x.ev==='audio:'+n)};
}
const tests=[];const test=(n,f)=>tests.push([n,f]);
test('Built-in words: pause words pause (partial or final, a little mis-heard), resume words resume, nothing is sent or kept meanwhile, a sentence that merely contains one is ordinary speech, and a spoken confirmation plays only if the speaker is on',async()=>{
 const t=world();t.a.sync();await t.tick();
 assert.equal(t.a.peek('Please, pause.'),true);assert.equal(t.a.state().paused,true,'paused by the words');
 assert.equal(t.a.peek('please pause'),true);assert.equal(t.a.state().paused,true,'the other listener hearing it does not undo it');
 t.advance(2000);assert.equal(t.a.peek('stop listening'),false,'a pause word while paused is not a command (it is dropped as speech while paused)');
 t.a.heard('south','we are talking about private things','en',{confidence:.97});t.advance(2000);
 assert.equal(t.sent.length,0,'nothing sent while paused');assert.ok(!JSON.stringify(t.logs).includes('private things'),'not kept');
 assert.equal(t.a.peek('Wake up'),true);assert.equal(t.a.state().paused,false,'resume word resumes');
 assert.equal(t.a.peek('wake app'),true);assert.equal(t.a.state().paused,false,'its echo is swallowed, not toggled back');
 t.a.heard('south','start now','en',{confidence:.9});t.advance(100);assert.equal(t.sent.length,0,'the resume words themselves are never sent');
 t.advance(3000);assert.equal(t.a.peek('please resume'),false,'a resume word while listening is ordinary speech');
 t.a.heard('south','go to sleep is what my dog never does','en',{confidence:.97});t.advance(2000);assert.equal(t.a.state().paused,false);assert.equal(t.sent.length,1,'a sentence containing the words is just speech');
 assert.equal(t.spoken.length,0,'no spoken confirmation while the speaker is off');t.advance(3000);assert.equal(t.a.peek('GO TO SLEEP'),true);assert.equal(t.a.state().paused,true);t.advance(3000);assert.equal(t.a.peek('please listen'),true);assert.equal(t.a.state().paused,false);
});
test('Hands-free pause: pausing stops read-aloud; claps (when on) pause on two and resume on three, never resume on two, count both listeners hearing one clap once',async()=>{
 const t=world();t.store.chat_test_audio=JSON.stringify({claps:true});t.a.sync();await t.tick();
 t.a.speak('hello there','en');t.advance(300);assert.equal(t.a.state().phase,'playing');
 t.a.clap(1000);t.a.clap(1030);t.a.clap(1400);t.advance(1000);       // 1030 is the other listener hearing the same first clap
 assert.equal(t.a.state().paused,true,'two claps pause');assert.equal(t.a.state().phase,'idle','read-aloud stopped');
 t.a.clap(5000);t.a.clap(5300);t.advance(1000);assert.equal(t.a.state().paused,true,'two claps do not resume');
 t.a.clap(9000);t.a.clap(9300);t.a.clap(9600);t.advance(1000);assert.equal(t.a.state().paused,false,'three claps resume');
 t.a.clap(12000);t.a.clap(12300);t.a.clap(12600);t.a.clap(12900);t.advance(1000);assert.equal(t.a.state().paused,false,'four claps are ignored');
 t.store.chat_test_audio=JSON.stringify({claps:false});t.a.clap(20000);t.a.clap(20300);t.advance(1000);assert.equal(t.a.state().paused,false,'claps do nothing while the setting is off');
});
test('Read-aloud whose end event never fires is noticed by asking the engine, and listening resumes within about a second (not after the long safety timer)',()=>{
 const t=world();t.synth.speaking=false;t.synth.pending=false;
 t.a.speak('a fairly long sentence that takes a while to read aloud','en');t.synth.speaking=true;t.spoken[0].onstart();
 t.advance(1500);assert.equal(t.a.state().phase,'playing','still speaking');
 t.synth.speaking=false;                                   // the engine finished but never sent its end event
 t.advance(500);assert.equal(t.ev('tts-completed').length,1,'the end is noticed within 500 ms');assert.equal(t.ev('tts-completed')[0].d.reason,'completed-by-poll');
 t.advance(300);assert.equal(t.a.state().phase,'idle','and listening resumes after the usual short pause');
 t.advance(20000);assert.equal(t.ev('tts-failed').length,0,'the safety timer never has to fire');
});
test('Read-aloud with an engine that cannot say whether it is speaking still relies on the end event and the safety timer',()=>{
 const t=world();t.a.speak('hello there','en');t.advance(1000);assert.equal(t.a.state().phase,'playing');t.spoken[0].onend();t.advance(400);assert.equal(t.a.state().phase,'idle');
});

test('TTS start blocks both sides; resume exactly once after the decay pause, with no tone',async()=>{
 const t=world();t.a.speak('สวัสดี','th');
 assert.equal(t.a.admit('south'),false);assert.equal(t.a.admit('north'),false);
 assert.equal(t.spoken.length,1,'speech starts at once, no tone first');t.advance(500);
 t.spoken[0].onstart();t.spoken[0].onend();t.spoken[0].onend();t.spoken[0].onerror({error:'interrupted'});
 assert.equal(t.ev('tts-completed').length,1);assert.ok(t.ev('tts-end').every(x=>x.d.outcome==='blocked'),'duplicate callbacks are blocked, not repeated');
 t.advance(299);assert.equal(t.a.admit('south'),false,'still in decay');
 t.advance(1);assert.equal(t.a.state().phase,'idle','listening resumes when the pause ends, with no tone');assert.equal(t.a.admit('north'),true);
 t.advance(500);assert.equal(t.a.state().phase,'idle');assert.equal(t.a.admit('south'),true);assert.equal(t.a.admit('north'),true);
 assert.equal(t.ev('stt-submit-resumed').filter(x=>x.d.outcome==='ok').length,1);
 assert.deepEqual(t.ev('cue-played').map(x=>x.d.cue),[],'no tone before or after read-aloud');
});
test('Cancel during playback resumes immediately with no speak tone; stale end ignored',()=>{
 const t=world();t.a.speak('hello there','en');t.advance(500);const u=t.spoken[0];
 t.a.cancel('room switch');assert.equal(t.a.state().phase,'idle');u.onend();t.advance(2000);
 assert.equal(t.ev('cue-played').filter(x=>x.d.cue==='speak').length,0);assert.equal(t.ev('tts-cancelled').length,1);
});
test('Playback error is an error record and still resumes',()=>{
 const t=world();t.a.speak('hello there','en');t.advance(500);t.spoken[0].onerror({error:'synthesis-failed'});t.advance(1000);
 assert.equal(t.ev('tts-failed')[0].d.outcome,'error');assert.equal(t.a.state().phase,'idle');
});
test('New playback during decay supersedes the old resume timer',()=>{
 const t=world();t.a.speak('one','en');t.advance(500);t.spoken[0].onend();t.a.speak('two','en');t.advance(1000);
 assert.equal(t.a.state().phase,'playing');assert.equal(t.spoken.length,2);
});
test('No tones when turned off; no audio device logs cue-unavailable',()=>{
 const t=world();t.store.chat_test_audio=JSON.stringify({tones:false});t.a.speak('hi there','en');t.advance(1);assert.equal(t.spoken.length,1);assert.equal(t.ev('cue-played').length,0);
 const u=world({noAudio:true});u.a.speak('hi there','en');assert.equal(u.spoken.length,1,'speech starts at once, with no tone before it');assert.equal(u.ev('cue-played').length,0);u.spoken[0].onend();u.advance(300);assert.equal(u.ev('cue-played').length,0,'no tone after speech either');assert.equal(u.a.state().phase,'idle','listening resumes after the pause');
});
test('Echo of read-aloud text is rejected before routing (ask mode too)',()=>{
 const t=world();t.store.chat_test_audio=JSON.stringify({mode:'ask'});t.a.speak('Where is the train station?','en');t.advance(500);t.spoken[0].onend();t.advance(1000);
 t.a.heard('south','where is the train station.',null,{confidence:.9});assert.equal(t.sent.length,0);assert.equal(t.ev('transcript-rejected')[0].d.reason,'echo');
 t.a.heard('south','I need coffee.','en',{confidence:.9});assert.deepEqual(t.sent,[['south','I need coffee.']]);
});
test('Open mode: both mics open; mute toggles one side only',async()=>{
 const t=world();t.a.sync();await t.tick();assert.equal(t.mic.south.on,true);assert.equal(t.mic.north.on,true);assert.equal(t.ev('mic-open').length,2);
 assert.equal(t.a.toggleMute('north'),true);assert.equal(t.mic.north.on,false);assert.equal(t.mic.south.on,true);
 t.a.speak('hi there','en');t.advance(500);t.spoken[0].onend();t.advance(1000);
 assert.equal(t.mic.north.on,false,'mute survives TTS resume');assert.ok(t.ev('stt-submit-resumed').some(x=>x.d.outcome==='blocked'&&x.d.reason==='user-muted'));
 t.a.sync();await t.tick();assert.equal(t.mic.north.on,false);assert.equal(t.mic.north.started,1,'no duplicate starts');
});
test('Open mode: routing picks the confident language before normalization',async()=>{
 const t=world();t.a.sync();await t.tick();
 t.a.heard('south','I would like two coffees please.','en',{confidence:.93});t.a.heard('north','ไอ วู้ด ไลค์.','th',{confidence:.41});
 assert.equal(t.sent.length,0,'waits for the group window');t.advance(700);
 assert.deepEqual(t.sent,[['south','I would like two coffees please.']]);
 t.advance(5000);t.a.heard('north','ขอบคุณครับ.','th',{confidence:.88});t.a.heard('south','cop coon.','en',{confidence:.52});t.advance(700);
 assert.deepEqual(t.sent[1],['north','ขอบคุณครับ.']);assert.equal(t.ev('transcript-routed').length,2);
 assert.ok(t.ev('transcript-routed').every(x=>x.d.src&&x.d.tgt&&typeof x.d.conf==='number'&&x.d.tts));
});
test('Open mode: English channel on the Thai socket routes to the English side',async()=>{
 const t=world();t.a.sync();await t.tick();t.a.heard('north','the bill please.','en',{confidence:.9});t.advance(700);assert.deepEqual(t.sent,[['south','the bill please.']]);
});
test('Open mode: unsure goes to compose with bong, not sent',async()=>{
 const t=world();t.a.sync();await t.tick();
 t.a.heard('south','okay.','en',{confidence:.5});t.a.heard('north','โอเค.','th',{confidence:.48});t.advance(700);
 assert.equal(t.sent.length,0);assert.equal(t.composed.length,1);assert.equal(t.ev('low-confidence-owner')[0].d.outcome,'blocked');
 assert.equal(t.ev('cue-played').slice(-1)[0].d.cue,'bong');
});
test('The compose bong blocks the mic only for the length of the tone (no extra tail)',async()=>{
 const t=world();t.a.sync();await t.tick();
 t.a.heard('south','okay.','en',{confidence:.5});t.a.heard('north','โอเค.','th',{confidence:.48});
 let n=0;while(!t.ev('cue-played').length&&n++<100)t.advance(10);
 assert.ok(t.ev('cue-played').length,'bong played');
 t.advance(100);assert.equal(t.a.admit('south'),false,'blocked while the tone plays');
 t.advance(300);assert.equal(t.a.admit('south'),true,'open again once the tone has ended (about 0.4 s), no extra tail');
});
test('Script veto: Thai characters cannot be owned by the English side',()=>{
 const t=world();assert.equal(t.a.scriptSide('สวัสดีครับ'),'north');assert.equal(t.a.scriptSide('hello'),'south');
});
test('Only one side open: that side owns speech directly',async()=>{
 const t=world();t.a.sync();await t.tick();t.a.toggleMute('south');t.a.heard('north','ขอบคุณ.','th',{confidence:.9});assert.deepEqual(t.sent,[['north','ขอบคุณ.']]);
 t.a.heard('north','สวัสดีครับ.','th',{confidence:.3});assert.equal(t.sent.length,1,'a weak result is not sent as a message even when only one side is open');assert.equal(t.composed.length,1,'it goes to the compose box instead');
 t.a.heard('north','ก','th',{confidence:.05});assert.equal(t.sent.length,1);assert.equal(t.composed.length,1,'a one-character, near-zero-confidence result is dropped silently');
});
test('Same-language room falls back to ask mode',async()=>{
 const t=world({langs:{north:'en'}});t.a.sync();await t.tick();assert.equal(t.mic.south.on,false);assert.equal(t.a.toggleMute('south'),false);assert.equal(t.ev('mode-fallback').length,1);
 t.a.heard('north','hello.','en',{confidence:.9});assert.deepEqual(t.sent,[['north','hello.']]);
});
test('Room switch discards a pending group; keyboard teardown keeps mics',async()=>{
 const t=world();t.a.sync();await t.tick();
 assert.equal(t.a.keepsMic('sent'),true);assert.equal(t.a.keepsMic('acquire:south/kb'),true);assert.equal(t.a.keepsMic('room switch'),false);
 t.a.heard('south','hello friend.','en',{confidence:.9});t.a.afterTeardown('room switch');t.advance(1000);
 assert.equal(t.sent.length,0);assert.ok(t.ev('stale-session').length>=1);
});
test('Permission denied is an error record and marks the side muted',async()=>{
 const t=world({deny:true});t.a.sync();await t.tick();await t.tick();
 assert.equal(t.ev('mic-open').filter(x=>x.d.reason==='permission-denied').length,2);assert.equal(t.a.state().muted.south,true);
});
test('Every record carries outcome and generation; no key-like values',async()=>{
 const t=world();t.a.sync();await t.tick();t.a.speak('hi there','en');t.advance(500);t.spoken[0].onend();t.advance(1000);
 t.logs.filter(x=>x.ev.startsWith('audio:')).forEach(x=>{assert.ok(['ok','blocked','error'].includes(x.d.outcome));assert.equal(typeof x.d.gen,'number')});
 assert.ok(t.diags.every(d=>/\[(ok|blocked|error)\]/.test(d)));assert.ok(!t.diags.some(d=>/token|key=/.test(d)));
});
test('Playback that never ends times out and resumes',()=>{
 const t=world();t.a.speak('hi','en');t.advance(500);t.advance(3000);assert.equal(t.ev('tts-failed')[0].d.reason,'tts-timeout');t.advance(1000);assert.equal(t.a.state().phase,'idle');
});
test('Chosen tones never play around read-aloud (only the compose-box bong still sounds); gain raised 50%',()=>{
 const t=world();t.store.chat_test_audio=JSON.stringify({startTone:'chime',doneTone:'none',volume:0.2});
 t.a.speak('hi there','en');assert.equal(t.spoken.length,1,'no Done Speaking tone: speech starts at once');assert.equal(t.ev('cue-played').length,0);
 t.spoken[0].onend();t.advance(300);assert.equal(t.ev('cue-played').length,0,'no tone after speech');t.advance(2000);assert.equal(t.a.state().phase,'idle');
 assert.ok(/GAIN=1\.5/.test(code));
});
test('A custom tone setting changes nothing about read-aloud: it still resumes',async()=>{
 const t=world();t.store.chat_test_audio=JSON.stringify({startTone:'custom'});t.store.chat_test_tone_start='data:audio/mpeg;base64,AAAA';
 t.a.speak('hi there','en');t.advance(500);t.spoken[0].onend();t.advance(300);await t.tick();await t.tick();t.advance(1000);
 assert.equal(t.ev('cue-played').length,0,'no tone to fail to decode: read-aloud has none');assert.equal(t.a.state().phase,'idle');
});
test('Settings persist mode, tones, delay',()=>{
 const t=world();const ui={mode:{value:'ask'},tones:{value:'off'},volume:{value:'0.2'},resume:{value:'450'}};t.a.saveSettings(ui);
 const c=t.a.cfg();assert.equal(c.mode,'ask');assert.equal(c.tones,false);assert.equal(c.resumeMs,450);
});

test('Built-in words: with the speaker on, pausing and resuming are confirmed out loud (and the confirmation is not heard back as speech)',async()=>{
 const t=world({speaker:true});t.a.sync();await t.tick();
 t.a.peek('pause now');t.advance(100);assert.ok(t.spoken.length>=1&&/paused/i.test(t.spoken[t.spoken.length-1].text),'says listening paused');
 t.spoken[t.spoken.length-1].onend&&t.spoken[t.spoken.length-1].onend();t.advance(3000);
 const n=t.spoken.length;t.a.peek('wake up');t.advance(100);assert.ok(t.spoken.length>n&&/resumed/i.test(t.spoken[t.spoken.length-1].text),'says listening resumed');
 t.a.heard('south','listening resumed','en',{confidence:.9});t.advance(2000);assert.equal(t.sent.length,0,'its echo is not translated');
});

test('Microphone whose sound stopped arriving (engine stalled, track still looks live) is restarted by the 5 s check, not left until the speech service hangs up',async()=>{
 const t=world();t.a.sync();await t.tick();
 const P=t.mic.south;P.on=true;P.stream={getAudioTracks:()=>[{readyState:'live',muted:false}]};P.audioCtx={state:'running'};
 P.lastFrameAt=9000;t.a.keep('check');assert.equal(P.stopped||0,0,'sound arrived a second ago: fine');
 P.lastFrameAt=3000;t.a.keep('check');assert.equal(P.stopped,1,'no sound for 6 s: restarted');
});
/* Replays of the 23 Dec field conversation: listener timings and confidences from the device log. */
const TH=new Set(JSON.parse(fs.readFileSync(__dirname+'/../../dict/th.json','utf8')).map(x=>String(x).toLowerCase())),EN=new Set(JSON.parse(fs.readFileSync(__dirname+'/../../dict/en.json','utf8')).map(x=>String(x).toLowerCase()));
async function twin(langs){const t=world({langs,words:l=>l==='th'?TH:l==='en'?EN:null});t.a.sync();await t.tick();
 ['south','north'].forEach(s=>{const P=t.mic[s];P.utt=[];P.flushNow=()=>{const p=P.utt.splice(0);if(p.length)t.a.heard(s,p.map(x=>x.t).join(' '),s==='south'?'en':(langs&&langs.north||'th'),{confidence:Math.min(...p.map(x=>x.c)),finals:p.map(x=>x.at)})}});
 t.fin=(s,txt,c)=>t.mic[s].utt.push({t:txt,c,at:t.now()});t.end=s=>t.mic[s].flushNow();return t}
test('One sound, one message: "Okay" heard by both listeners at once is posted once, to whoever did not speak last (14:14)',async()=>{
 const t=await twin();t.a.heard('south','and then you go to the market','en',{confidence:1,finals:[1]});t.advance(6000);assert.equal(t.sent.length,1);
 t.fin('south','Okay. Talk.',.96);t.fin('north','โอ เค',1);t.advance(1040);t.end('south');t.advance(1000);t.end('north');t.advance(4000);
 assert.equal(t.sent.length,2,'one more message, not two');assert.deepEqual(Array.from(t.sent[1]),['north','โอ เค']);assert.equal(t.composed.length,0);
});
test('One sound, one message: "Yeah" / Thai "oh okay wait" 0.25 s apart, Thai clearly stronger (12:34)',async()=>{
 const t=await twin();t.fin('north','อ๋อ',.99);t.advance(1780);t.fin('north','โอ เค เดี๋ยว',.98);t.advance(250);t.fin('south','Yeah.',.75);t.advance(770);t.end('south');t.advance(1010);t.end('north');t.advance(4000);
 assert.equal(t.sent.length,1);assert.equal(t.sent[0][0],'north');
});
test('English spelled out in Thai letters loses to the English version of the same sound (14:51)',async()=>{
 const t=await twin();t.fin('south','every time you say okay it',.76);t.fin('north','เอ ด ยู เซ ก โอ เค ท รา น เซ ต',.88);t.advance(4380);t.fin('south','translates but okay',.61);t.advance(20);t.fin('north','ก ลง บ ัตร ชี ทาง แท ร ็ ก ต. ก. ลอง.',.7);
 t.advance(1030);t.end('north');t.advance(1000);t.end('south');t.advance(4000);
 assert.equal(t.sent.length,1);assert.equal(t.sent[0][0],'south');
});
test('Real back-and-forth is untouched: two different phrases 1.5 s apart both post, and someone still talking is not cut off',async()=>{
 const t=await twin();t.fin('south','Do you want some water?',.98);t.advance(600);t.end('south');t.advance(900);t.fin('north','เอา ครับ',.97);t.advance(1000);t.end('north');t.advance(3000);
 assert.deepEqual(t.sent.map(x=>x[0]),['south','north']);
 t.fin('north','ร้าน ที่ ฉัน ไป',.97);t.fin('south','more tea',.4);t.advance(50);t.mic.north.partAt=t.now();t.end('south');t.advance(500);assert.equal(t.mic.north.utt.length,1,'the speaker still talking keeps their sentence');
});
test('Vietnamese rooms get the same rule; other languages keep the old behaviour',async()=>{
 for(const [north,n] of [['vi',1],['ms',2]]){const t=await twin({south:'en',north});t.fin('south','Okay.',.96);t.fin('north','Ok',1);t.mic.north.utt[0].t='Oke bạn';t.advance(1000);t.end('south');t.advance(1000);t.end('north');t.advance(4000);assert.equal(t.sent.length,n,north)}
});
test('A short Thai word heard wrongly is not shown or translated: the speaker is asked to say it again, twice in a row, and no made-up "No." appears (27 Dec 09:39)',async()=>{
 const t=await twin();t.a.heard('south','Was that a good movie last night?','en',{confidence:1,finals:[1]});t.advance(19000);assert.equal(t.sent.length,1);
 t.fin('south','Okay. No. Right',.92);t.advance(40);t.fin('north','ตะนกตะนก',.88);t.advance(1000);t.end('south');t.advance(4000);
 t.fin('south','No.',.79);t.fin('north','ตะนก',.89);t.advance(250);t.end('south');t.advance(1000);t.end('north');t.advance(4000);
 assert.equal(t.sent.length,1,'neither the garbled Thai nor an invented English line is posted');assert.equal(t.toasts.length,2);assert.match(t.toasts[0],/say it again/);assert.equal(t.composed.length,0);
});
test('Weakly heard Thai asks for a repeat; clear Thai, short or long, is posted (27 Dec 14:36 and 09:40)',async()=>{
 const t=await twin();for(const [x,c] of [['เสียบวา',.65],['อืมอือ',.59],['เก็บมาก',.45]]){t.fin('north',x,c);t.end('north');t.advance(6000)}
 assert.equal(t.sent.length,0);assert.equal(t.toasts.length,3);
 for(const [x,c] of [['หนังเมื่อคืนสนุกและตลกดี',.98],['ไป',1],['ตลก',.85]]){t.fin('north',x,c);t.end('north');t.advance(6000)}
 assert.equal(t.sent.length,3);
});
test('"Yes." straight after the English speaker asked a question is the other person answering; without a question it stays theirs (14:35)',async()=>{
 const t=await twin();t.a.heard('south','Did you get them a long time ago?','en',{confidence:1,finals:[1]});t.advance(8000);t.a.heard('south','Yes.','en',{confidence:.98,finals:[9000]});t.advance(3000);
 assert.deepEqual(Array.from(t.sent[1]),['north','Yes.']);t.a.heard('south','I like it here.','en',{confidence:.98,finals:[20000]});t.advance(5000);t.a.heard('south','Yes.','en',{confidence:.98,finals:[27000]});t.advance(3000);assert.equal(t.sent[3][0],'south');
});
test('Clear Thai of real length is not thrown away because the English listener is guessing more words at it (14:35)',async()=>{
 const t=await twin();t.liveEv.south=62;t.fin('south','a new law could be some one',.86);t.fin('north','ทำมานานแล้วตั้งแต่เด็ก',.94);t.advance(50);t.mic.south.partAt=t.now();t.advance(3500);t.end('north');t.advance(900);t.fin('south','one can tell the name and take it for that',.96);t.advance(500);t.end('south');t.advance(4000);
 assert.equal(t.sent.length,1);assert.equal(t.sent[0][0],'north');
});
(async()=>{let fail=0;for(const [n,f] of tests){try{await f();console.log('PASS',n)}catch(e){fail++;console.log('FAIL',n);console.log(e)}}if(fail){process.exitCode=1;console.log(fail+' failed')}else console.log('all '+tests.length+' passed')})();
