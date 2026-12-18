/* the learned pause word: synthetic "words" (vowel-like sounds with different resonances) are learned, then matched */
const fs=require('fs'),assert=require('assert');
const src=fs.readFileSync(__dirname+'/../../chat-test.html','utf8');
const a=src.indexOf('window.clVoiceKey=(function(){'),b=src.indexOf('/* VOICEKEY END */');
assert.ok(a>0&&b>a,'voice key code found');
const store={};global.localStorage={getItem:k=>k in store?store[k]:null,setItem:(k,v)=>{store[k]=v},removeItem:k=>{delete store[k]}};
global.window={};eval(src.slice(a,b));const VK=window.clVoiceKey;
let seed=7;const rnd=()=>{seed=(seed*1103515245+12345)&0x7fffffff;return seed/0x7fffffff};
function syl(out,f1,f2,ms,pitch,amp){const n=Math.floor(16*ms);for(let i=0;i<n;i++){const t=i/16000,env=Math.sin(Math.PI*i/n)**0.5;let v=0;for(let h=1;h<30;h++){const f=pitch*h;if(f>4000)break;v+=Math.exp(-Math.pow((f-f1)/180,2))*0.8/h**0.3*Math.sin(2*Math.PI*f*t)+Math.exp(-Math.pow((f-f2)/250,2))*0.5/h**0.3*Math.sin(2*Math.PI*f*t)}out.push(v*env*amp+(rnd()-.5)*0.004)}}
function word(spec,v){const pitch=(110+rnd()*0.0)*(1+(rnd()-.5)*0.2),st=1+(rnd()-.5)*0.24,amp=v||0.12,o=[];for(let i=0;i<3200;i++)o.push((rnd()-.5)*0.004);
 spec.forEach(([f1,f2,ms],k)=>{syl(o,f1*(1+(rnd()-.5)*0.08),f2*(1+(rnd()-.5)*0.08),ms*st,pitch,amp);for(let i=0;i<1000*(k<spec.length-1?1:0);i++)o.push((rnd()-.5)*0.004)});
 for(let i=0;i<8000;i++)o.push((rnd()-.5)*0.004);return Float32Array.from(o)}
const HEYDUDE=[[600,1700,160],[300,2300,260]],OTHER1=[[800,1200,200],[400,800,300]],OTHER2=[[350,2400,150],[700,1100,150],[500,1500,250]],OTHER3=[[300,900,400]];
function run(seg,sig){for(let i=0;i<sig.length;i+=4096)seg.feed(sig.subarray(i,Math.min(sig.length,i+4096)))}
let ok=0,bad=0;const t=(n,f)=>{try{f();console.log('PASS',n);ok++}catch(e){console.log('FAIL',n,e.message);bad++}};
function train(spec,k=5){const segs=[];const L=VK.learner(k,()=>{});const takes=[];const l2=VK.segmenter(s=>takes.push(s));for(let i=0;i<k;i++)run(l2,word(spec));return takes}
const takes=train(HEYDUDE);
t('five takes are found in the stream',()=>assert.equal(takes.length,5));
const rec=VK.build(takes,1);VK.save(rec);
t('the fingerprint is saved and loads back',()=>assert.ok(VK.ready()&&VK.load().t.length===5));
function hits(spec,n){const res=[];const L=VK.listener(r=>res.push(r));for(let i=0;i<n;i++)run(L,word(spec));return res}
t('the learned word is recognised',()=>{const r=hits(HEYDUDE,12);const h=r.filter(x=>x.ok).length;console.log('  hits',h,'/',r.length,'scores',r.map(x=>x.score.toFixed(2)).join(' '),'thr',rec.thr.toFixed(2));assert.ok(h>=10)});
t('other words are not',()=>{for(const [nm,sp] of [['o1',OTHER1],['o2',OTHER2],['o3',OTHER3]]){const r=hits(sp,10);const h=r.filter(x=>x.ok).length;console.log('  ',nm,h,'/',r.length,'scores',r.map(x=>x.score.toFixed(2)).join(' '));assert.ok(h<=1,nm)}});
t('quiet room noise and a long monologue do nothing',()=>{const res=[];const L=VK.listener(r=>res.push(r));const n=new Float32Array(16000*3).map(()=>(rnd()-.5)*0.01);run(L,n);const long=[];for(let i=0;i<6;i++)syl(long,500+i*60,1500,500,120,0.12);run(L,Float32Array.from(long));assert.equal(res.filter(x=>x.ok).length,0)});
t('the same word said softly still matches',()=>{const L=[];const l=VK.listener(r=>L.push(r));for(let i=0;i<8;i++)run(l,word(HEYDUDE,0.04));console.log('  soft',L.filter(x=>x.ok).length,'/',L.length);assert.ok(L.filter(x=>x.ok).length>=5)});
t('one wild take (a cough) is dropped when teaching',()=>{const tk=train(HEYDUDE,5);const cough=[];syl(cough,2000,3000,300,300,0.2);const c=Float32Array.from([...new Float32Array(3200),...cough,...new Float32Array(8000)]);const seg=[];run(VK.segmenter(x=>seg.push(x)),c);const mixed=tk.slice(0,4).concat(seg);const r=VK.build(mixed,1);assert.equal(r.takes.length,4)});
t('a recorded take is trimmed by its own loudness (quiet phone, noisy room) and still matches',()=>{
 for(const amp of [0.02,0.12]){VK.clear();const segs=[];for(let i=0;i<5;i++){const w=word(HEYDUDE,amp),pad=new Float32Array(48000).map(()=>(rnd()-.5)*0.004);pad.set(w.subarray(0,Math.min(w.length,48000)));const r=VK.fromAudio(pad);assert.ok(r.seg,'take '+i+' amp '+amp+' peak '+r.peak);segs.push(r.seg)}
  VK.save(VK.build(segs,1));const h=hits(HEYDUDE,8).filter(x=>x.ok).length,o=hits(OTHER1,8).filter(x=>x.ok).length;console.log('  amp',amp,'hits',h,'other',o);assert.ok(h>=6&&o===0)}
 const silent=VK.fromAudio(new Float32Array(48000));assert.ok(!silent.seg)});
t('clearing removes it',()=>{VK.clear();assert.ok(!VK.ready())});
console.log(ok+'/'+(ok+bad)+' voice key tests passed');process.exit(bad?1:0);
