const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {JSDOM, ResourceLoader, VirtualConsole} = require('jsdom');
const root = path.resolve(__dirname,'../..');
class Assets extends ResourceLoader {
  fetch(url) {
    const file = new URL(url).pathname.replace('/garage-gsm-test/','');
    return Promise.resolve(fs.readFileSync(path.join(root,file)));
  }
}
async function exercise(legacy,oldKey) {
  const dir=legacy?'legacy/':'';
  const prefix='garage.'+(legacy?'legacy':'test')+'.cloud.';
  const localKey=oldKey?'garage_gsm_proto_v1':legacy?'garage_gsm_proto_v1_legacy':'garage_gsm_test_local';
  const fixture={winterStart:'11-01',winterEnd:'03-31',cars:[{id:'car',plate:'ДЕМО'}],drivers:[{id:'driver',name:'Демо'}],entries:[{id:'sheet',carId:'car',driverId:'driver',sheet:'1',date:'2026-01-01',status:'added'}],departments:[{id:'dept',name:'Демо'}],editLog:[{id:'sheet',action:'edit'},{id:'sheet',action:'close'}]};
  fixture.cars.push({...fixture.cars[0]}, {id:'car',plate:'ДЕМО-2'}, {id:'car-import-2',plate:'РЕЗЕРВ'});
  const source=JSON.stringify(fixture);
  const settings={winterStart:'10-15',winterEnd:'04-15'};
  let release,cloud=Object.keys(settings).map(record_id=>({collection:'setting',record_id,payload:{value:settings[record_id]},revision:1,deleted:false})),calls=0,accept=true,prompt='';
  const gate=new Promise(resolve=>{release=resolve;});
  const profile={role:'admin',driver_id:null};
  const dom=new JSDOM(fs.readFileSync(path.join(root,dir,'index.html'),'utf8'),{
    url:'https://bvl63.github.io/garage-gsm-test/'+dir, resources:new Assets(),runScripts:'dangerously',virtualConsole:new VirtualConsole(),
    beforeParse(w){
      w.localStorage.setItem(localKey,source);
      w.localStorage.setItem(prefix+'session', JSON.stringify({user:{id:'mock',email:'mock@example.invalid'},role:'admin',expires_at:1e12}));
      w.localStorage.setItem(prefix+'mock.db',JSON.stringify({cars:[],drivers:[],departments:[],entries:[]}));
      w.matchMedia=()=>({matches:false,addListener(){}});w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=()=>{};
      w.confirm=text=>{prompt=text;return accept;};
      w.fetch=async(url,options)=>{
        const args=JSON.parse(options.body);
        if(url.endsWith('garage_changes')){await gate;return Response.json({profile,records:cloud});}
        assert.ok(url.endsWith('garage_initial_import'),url);
        calls++;
        if(cloud.some(r=>r.collection!=='setting'))return Response.json({message:'Первоначальный импорт разрешён только в пустую базу'},{status:400});
        cloud.push(...args.rows.filter(r=>!cloud.some(c=>c.collection===r.collection && c.record_id===r.record_id)).map(r=>({...r,revision:1,deleted:false})));return Response.json(args.rows.length);
      };
    }
  });
  try {
    const w=dom.window;
    await new Promise(resolve=>w.addEventListener('load',resolve,{once:true}));
    const button=Array.from(w.document.querySelectorAll('#appSettings button')).find(b=>b.textContent==='Импорт локальной базы');
    const result=w.document.querySelector('#appSettings [role=status]');
    accept=false;await button.onclick();assert.equal(calls,0);assert.match(result.textContent,/отменён/);
    accept=true;const pending=button.onclick();assert.equal(button.disabled,true);assert.match(prompt,/Автомобилей: 3, водителей: 1, путевых листов: 1, других записей: 5/);
    assert.match(result.textContent,/Ожидание/);release();await pending;
    assert.match(result.textContent,/Импорт завершён/);assert.equal(cloud.length,10);assert.equal(w.eval('db.entries[0].id'),'sheet');
    assert.equal(w.eval('db.entries[0].carId'),'car');
    assert.equal(w.eval('db.winterStart'),'10-15');
    assert.equal(w.eval('db.winterEnd'),'04-15');
    assert.equal(w.eval("db.cars.find(c=>c.id==='car-import-3').plate"),'ДЕМО-2');
    assert.equal(w.eval('JSON.stringify(db.editLog)'),JSON.stringify(fixture.editLog));
    assert.match(prompt,/Новые ID: 1, совпадающих копий: 1/);
    await button.onclick();assert.match(result.textContent,/только в пустую базу/);
    assert.equal(cloud.length,10);assert.equal(w.localStorage.getItem(localKey),source);
  }finally{dom.window.close();}
}
(async()=>{for(const legacy of [false,true])for(const oldKey of [false,true])await exercise(legacy,oldKey);console.log('Passed import UI: both builds, current and historical local keys, busy sync, counts, cancel, duplicate ID, refresh, repeat, source preservation.');})().catch(e=>{console.error(e);process.exitCode=1;});
