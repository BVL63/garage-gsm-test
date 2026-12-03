// Runs against a purpose-created garage driver and two isolated browser stores.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {JSDOM,ResourceLoader,VirtualConsole}=require('jsdom');
const root=path.resolve(__dirname,'../..'),tag=process.env.GARAGE_QA_TAG;
if(!/^qa[a-z0-9]+$/.test(tag||'') || !process.env.GARAGE_QA_PASSWORD)throw Error('Temporary QA fixture required');
class Assets extends ResourceLoader {
  fetch(url){const target=new URL(url);assert.equal(target.hostname,'bvl63.github.io');return Promise.resolve(fs.readFileSync(path.join(root,target.pathname.replace('/garage-gsm-test/',''))));}
}
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function wait(check,details){for(let i=0;i<150;i++){if(check())return;await delay(120);}throw Error(details());}
async function browser(legacy,stored={}){
  const name=legacy?'legacy/':'';
  const html=fs.readFileSync(path.join(root,name,'index.html'),'utf8');
  const dom=new JSDOM(html,{url:'https://bvl63.github.io/garage-gsm-test/'+name,resources:new Assets(),runScripts:'dangerously',virtualConsole:new VirtualConsole(),beforeParse(w){
    Object.entries(stored).forEach(([k,v])=>w.localStorage.setItem(k,v));
    w.fetch=fetch;w.matchMedia=()=>({matches:false,addListener(){}});w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=()=>{};
    w.confirm=()=>true;w.alert=msg=>{throw Error(msg);};w.prompt=()=>null;
  }});
  await new Promise(r=>dom.window.addEventListener('load',r,{once:true}));return dom.window;
}
async function login(legacy){
  let w=await browser(legacy);
  try{
    const form=w.document.querySelector('#appSettings form');form.elements.email.value=tag+'@example.invalid';form.elements.password.value=process.env.GARAGE_QA_PASSWORD;
    form.dispatchEvent(new w.Event('submit',{cancelable:true}));
    await wait(()=>Object.keys(w.localStorage).some(k=>k.endsWith('.session')),()=>w.document.querySelector('header [role=status]').textContent);
    const saved=Object.fromEntries(Object.keys(w.localStorage).map(k=>[k,w.localStorage.getItem(k)]));
    return await browser(legacy,saved);
  }finally{w.close();}
}
function status(w){return w.document.querySelector('header [role=status]').textContent;}
async function sync(w){
  w.document.querySelector('#appSettings button').click();
  await wait(()=>status(w)==='Синхронизировано',()=>status(w));
}
(async()=>{
  let a,b;
  try {
    a=await login(false);b=await login(true);
    await wait(()=>status(a)==='Синхронизировано' && status(b)==='Синхронизировано',()=>status(a)+' / '+status(b));
    const entry={id:tag+'-e',carId:tag+'-c',driverId:tag+'-d',date:'2026-06-12',year:2026,sheet:'918273',createdAt:'2026-06-12T10:00:00Z',odoStart:100,fuelStart:20,odoEnd:110,km:10,fuel:0,status:'added'};
    a.eval('db.entries.push('+JSON.stringify(entry)+');persist()');
    await wait(()=>status(a)==='Синхронизировано',()=>status(a));
    b.document.querySelector('#appSettings button').click();
    await wait(()=>b.eval('db.entries.length')===1,()=>status(b));
    Object.defineProperty(b.navigator,'onLine',{configurable:true,value:false});
    b.eval("db.entries[0].status='closed';persist()");
    await wait(()=>status(b).includes('Без сети'),()=>status(b));
    assert.equal(a.eval('db.entries[0].status'),'added');
    Object.defineProperty(b.navigator,'onLine',{configurable:true,value:true});b.dispatchEvent(new b.Event('online'));
    await wait(()=>status(b)==='Синхронизировано',()=>status(b));
    a.document.querySelector('#appSettings button').click();
    await wait(()=>a.eval('db.entries[0].status')==='closed',()=>status(a));
    assert.equal(a.eval('db.entries[0].fuelEnd'),19);
    console.log('Two isolated clients: password login, test -> Legacy, offline close -> reconnect -> test, server balance 19.');
  } finally {if(a)a.close();if(b)b.close();}
})().catch(e=>{console.error(e.message);process.exitCode=1;});
