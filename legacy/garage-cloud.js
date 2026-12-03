/* Cloud workspaces are isolated from the original local journal. Classic ES2017 for iOS 12. */
var GarageCloud = (function () {
  'use strict';
  var endpoint = 'https://fxgvswhipadpmmdmokyo.supabase.co';
  var publicKey = 'sb_publishable_dfQUtQ8yLi0y-fX-rHCx2w_LUgpRdEd';
  var prefix = /\/legacy\//.test(location.pathname) ? 'garage.legacy.cloud.' : 'garage.test.cloud.';
  var session = JSON.parse(localStorage.getItem(prefix + 'session') || 'null');
  var importStatus, importButton, importing = false;
  var status, panel, busy = false, timer, blocked = false;
  var dict = function () { return Object.create(null); };
  var keyOf = function (r) { return JSON.stringify([r.collection, r.record_id]); };
  function workspace(localKey) { return session ? prefix + session.user.id + '.db' : localKey; }
  function remember() { localStorage.setItem(prefix + 'session', JSON.stringify(session)); }
  function message(s) { if (status) status.textContent = s; }
  async function request(path, body, token) {
    var headers={apikey:publicKey,'Content-Type':'application/json'};
    if(token) headers.Authorization='Bearer '+token;
    var response=await fetch(endpoint+path,{method:'POST',headers:headers,body:JSON.stringify(body)});
    var bodyText = await response.text();
    var data = bodyText ? JSON.parse(bodyText) : null;
    if (!response.ok) throw Error((data && (data.message || data.msg || data.error_description)) || 'Ошибка сервера');
    return data;
  }
  async function rpc(name, body) {
    if (!session) throw Error('Войдите в гараж');
    if (Date.now()/1000 + 90 >= session.expires_at) {
      var next = await request('/auth/v1/token?grant_type=refresh_token', {refresh_token:session.refresh_token});
      if (next.user.id !== session.user.id) throw Error('Учётная запись изменилась');
      next.role = session.role; next.driverId=session.driverId; session = next; remember();
    }
    return request('/rest/v1/rpc/garage_' + name, body, session.access_token);
  }
  function prepareImport(database) {
    var changed=0, identical=0, missing=[], ambiguous=0, collisions=dict(), available=dict();
    Object.keys(database).forEach(function (field) {
      var rows=database[field];
      if(!Array.isArray(rows))return;
      var reserved=dict(), seen=dict(), duplicates=dict();
      available[field]=reserved;collisions[field]=duplicates;
      rows.forEach(function (row) {
        if(row && typeof row.id==='string' && row.id)reserved[row.id]=true;
      });
      if(field==='editLog')return;
      database[field]=rows.filter(function (row) {
        if(!row || typeof row.id!=='string' || !row.id)return true;
        var id=row.id, group=seen[id];
        if(!group){seen[id]=[row];return true;}
        if(group.some(function (first) {
          return garageReconcile(null,row,{payload:first,revision:1}).action==='acknowledge';
        })){identical++;return false;}
        group.push(Object.assign({},row));
        duplicates[id]=true;
        var suffix=2, next;
        do {next=id+'-import-'+suffix++;} while(reserved[next]);
        reserved[next]=true;row.id=next;changed++;
        return true;
      });
    });
    function check(field,id,label) {
      if(id==null || id==='')return;
      if(!available[field] || !available[field][id])missing.push(label+' → '+field+' '+id);
      else if(collisions[field][id])ambiguous++;
    }
    var links={entries:{carId:'cars',driverId:'drivers'},cars:{dept:'departments',makeId:'makes',modelId:'models',engineId:'engines',variantId:'variants'},drivers:{dept:'departments',defaultCarId:'cars'},models:{makeId:'makes'},variants:{modelId:'models',engineId:'engines'},obdReports:{carId:'cars'},vacationRequests:{driverId:'drivers'},vacations:{driverId:'drivers'},vacationSchedules:{driverId:'drivers'}};
    Object.keys(links).forEach(function (field) {
      (database[field]||[]).forEach(function (row) {
        if(!row)return;
        Object.keys(links[field]).forEach(function (key) {check(links[field][key],row[key],field+' '+row.id);});
        if(field==='drivers' && Array.isArray(row.carIds))row.carIds.forEach(function (id) {check('cars',id,field+' '+row.id);});
      });
    });
    return {changed:changed,identical:identical,missing:missing,ambiguous:ambiguous};
  }
  function repeatedIds(rows) {
    var seen=dict();
    return rows.some(function (row) {
      if(!row || typeof row.id!=='string' || !row.id)return false;
      if(seen[row.id])return true;
      seen[row.id]=true;return false;
    });
  }
  function records(database) {
    var out = dict();
    function add(c,k,p) {
      var row = {collection:c,record_id:String(k),payload:p};
      var key = keyOf(row);
      if (out[key]) throw Error('Повтор идентификатора: ' + c + ' ' + k);
      out[key] = row;
    }
    Object.keys(database).forEach(function (field) {
      var value = database[field];
      if (Array.isArray(value)) {
        var byPosition=field==='editLog' && repeatedIds(value);
        value.forEach(function (item,i) {
          if (!byPosition && item && typeof item.id === 'string' && item.id) add(field,item.id,item);
          else add('list/'+field,i,{value:item});
        });
      } else if (value && typeof value === 'object') {
        Object.keys(value).forEach(function(k){add('map/'+field,k,{value:value[k]});});
      } else add('setting',field,{value:value});
    });
    return out;
  }
  function unpack(rows, template) {
    var result = dict();
    Object.keys(template).forEach(function(k){
      if (Array.isArray(template[k])) result[k]=[];
      else if (template[k] && typeof template[k]==='object') result[k]=dict();
    });
    Object.keys(rows).forEach(function(key){
      var r=rows[key], c=r.collection, k=r.record_id, p=r.payload;
      if(r.deleted) return;
      if(c==='setting') result[k]=p.value;
      else if(c.indexOf('map/')===0) {var m=c.slice(4); (result[m] || (result[m]=dict()))[k]=p.value;}
      else if(c.indexOf('list/')===0) {var a=c.slice(5); (result[a] || (result[a]=[]))[Number(k)]=p.value;}
      else (result[c] || (result[c]=[])).push(p);
    });
    return result;
  }
  function startupSetting(row) {
    return row.collection==='setting' && (row.record_id==='winterStart' || row.record_id==='winterEnd');
  }
  function empty() { return {entries:[],cars:[],drivers:[],departments:[],makes:[],models:[],variants:[],engines:[],obdReports:[],vacationRequests:[],productionCalendars:{},winterStart:'11-01',winterEnd:'03-31'}; }
  function baseline(){return JSON.parse(localStorage.getItem(KEY+'.base') || '{}');}
  function checkpoint(rows, data) {
    var checkpointKey = KEY+'.commit';
    localStorage.setItem(checkpointKey, JSON.stringify([rows,data]));
    localStorage.setItem(KEY,JSON.stringify(data));
    localStorage.setItem(KEY+'.base',JSON.stringify(rows));
    localStorage.removeItem(checkpointKey);
  }
  function recover(key) {
    var journal=localStorage.getItem(key+'.commit');
    if(journal){var pending=JSON.parse(journal);localStorage.setItem(key,JSON.stringify(pending[1]));localStorage.setItem(key+'.base',JSON.stringify(pending[0]));localStorage.removeItem(key+'.commit');}
    return key;
  }
  function byKey(rows){var map=dict();rows.forEach(function(r){map[keyOf(r)]=r;});return map;}
  function value(r){return r && !r.deleted ? r.payload : null;}
  function index(base){var idx=dict();Object.keys(base).forEach(function(k){var r=base[k];(idx[r.collection] || (idx[r.collection]=dict()))[r.record_id]=r.revision;});return idx;}
  function schedule(){if(session){message('Есть локальные изменения');clearTimeout(timer);timer=setTimeout(function(){sync(false);},900);}}
  async function sync(manual) {
    if(!session || busy || importing || blocked) return;
    if(!navigator.onLine){message('Без сети · изменения на устройстве');return;}
    if(!manual && (document.activeElement.matches('input,select,textarea') || !document.getElementById('entryEdit').classList.contains('hidden'))) return;
    busy=true;
    try {
      var base=baseline(), snapshot=await rpc('changes',{known:index(base)});
      if(!snapshot.profile){blocked=true;localStorage.removeItem(prefix+'session');alert('Доступ к гаражу отключён');location.reload();return;}
      session.role=snapshot.profile.role; session.driverId=snapshot.profile.driver_id; remember();
      if(session.role==='driver')localStorage.setItem(KEY+'.openings',JSON.stringify(await rpc('car_openings',{})));
      if(session.role!=='driver' && !snapshot.records.length && !Object.keys(base).length && !manual){message('Облако пусто · откройте настройки для первого импорта');return;}
      if(session.role!=='driver' && !snapshot.records.length && !Object.keys(base).length && manual && !confirm('Начать обмен с пустой облачной базой? Для загрузки прежних данных выберите «Импорт локальной базы».')) return;
      var remote=byKey(snapshot.records.map(function(r){return r.payload ? r : base[keyOf(r)];}));
      var local=records(db), work=Object.assign(dict(),local);
      var defaultsOnly=Object.values(local).every(function(r){
        return startupSetting(r) && r.payload.value===empty()[r.record_id];
      });
      var before=JSON.stringify(db), all=Object.assign(dict(),base,remote,local), conflicts=0;
      for (var key of Object.keys(all)) {
        var old=base[key], here=local[key], there=remote[key];
        if(old && !there){delete work[key];continue;}
        var decision=garageReconcile(value(old),value(here),there);
        if(decision.action==='conflict') {
          if(!manual){conflicts++;continue;}
          var choice=prompt('Конфликт '+key+'\nНа устройстве: '+JSON.stringify(value(here))+'\nВ облаке: '+JSON.stringify(value(there))+'\n1 — сохранить локальную, 2 — принять облачную, Отмена — отложить');
          if(choice!=='1' && choice!=='2'){conflicts++;continue;}
          decision.action=choice==='1'?'send':'receive';
        }
        if(decision.action==='send'){
          var r=here || there || old;
          if(!there && defaultsOnly && startupSetting(r))continue;
          if(session.role==='driver' && r.collection!=='entries'){if(there)work[key]=there;else delete work[key];continue;}
          there=await rpc('write',{c:r.collection,k:r.record_id,p:r.payload,expected:there?there.revision:0,erase:!here});
          remote[key]=there;
        }
        if(there && !there.deleted)work[key]=there;else delete work[key];
      }
      if(before!==JSON.stringify(db)){message('Новые локальные изменения · повторная сверка');return;}
      var nextBase=Object.assign(dict(),remote);
      if(conflicts)Object.keys(all).forEach(function(k){
        if(garageReconcile(value(base[k]),value(local[k]),remote[k]).action==='conflict' && work[k]===local[k]){if(base[k])nextBase[k]=base[k];else delete nextBase[k];}
      });
      var next=Object.assign(empty(),unpack(work,db));
      checkpoint(nextBase,next);
      if(JSON.stringify(next)!==before){db=next;refresh();}
      message(conflicts?'Конфликт · нажмите «Обновить»':'Синхронизировано');
    } catch(e){message('Синхронизация: '+e.message);}
    finally {busy=false;}
  }
  async function login(form){
    if(busy)return;busy=true;
    try {
      var candidate=await request('/auth/v1/token?grant_type=password',{email:form.elements.email.value.trim(),password:form.elements.password.value});
      form.elements.password.value='';
      var snapshot=await request('/rest/v1/rpc/garage_snapshot',{},candidate.access_token);
      if(!snapshot.profile)throw Error('Учётной записи не назначена роль гаража');
      var k=prefix+candidate.user.id+'.db';
      if(!localStorage.getItem(k)){
        var base=byKey(snapshot.records), data=Object.assign(empty(),unpack(base,empty()));
        localStorage.setItem(k,JSON.stringify(data));localStorage.setItem(k+'.base',JSON.stringify(base));
      }
      session=candidate;session.role=snapshot.profile.role;session.driverId=snapshot.profile.driver_id;remember();location.reload();
    }catch(e){message(e.message);}finally{busy=false;}
  }
  async function initialImport(){
    if(importing)return;
    importing=true;
    importButton.disabled=true;
    var committed=false;
    try {
      if(!session || session.role!=='admin')throw Error('Требуется вход под администратором.');
      var sourceKey=LOCAL_KEY;
      var raw=localStorage.getItem(sourceKey);
      if(raw===null){
        sourceKey='garage_gsm_proto_v1';
        raw=localStorage.getItem(sourceKey);
      }
      if(raw===null)throw Error('Локальный журнал не найден в этом браузере и на этом адресе.');
      var source;
      try {source=JSON.parse(raw);} catch(e){throw Error('Некорректный JSON в локальном журнале '+sourceKey);}
      if(!source || !['cars','drivers','entries'].every(function(k){return Array.isArray(source[k]);}))
        throw Error('В локальном журнале отсутствуют списки автомобилей, водителей или путевых листов.');
      var report=prepareImport(source);
      var rows=Object.values(records(source));
      var others=rows.length-source.cars.length-source.drivers.length-source.entries.length;
      var counts='Автомобилей: '+source.cars.length+', водителей: '+source.drivers.length+', путевых листов: '+source.entries.length+', других записей: '+others+'. Всего: '+rows.length+'.';
      if(!rows.length)throw Error('Локальный журнал пуст.');
      if(report.changed || report.identical)counts+=' Новые ID: '+report.changed+', совпадающих копий: '+report.identical+'.';
      if(report.ambiguous)counts+=' Ссылок на повторяющиеся ID: '+report.ambiguous+'. Они сохраняют привязку к первой записи с исходным ID.';
      if(report.missing.length)counts+=' Исходных ссылок без записи: '+report.missing.length+'. Примеры: '+report.missing.slice(0,3).join(', ')+'. Эти ссылки сохраняются.';
      importStatus.textContent=counts;
      if(!confirm(counts+'\nЗагрузить эти записи из локального журнала в общий гараж? Уже сохранённые в облаке даты зимнего периода будут использованы при расчётах.')){
        importStatus.textContent='Импорт отменён. '+counts;return;
      }
      if(!navigator.onLine)throw Error('Нет подключения к интернету.');
      importStatus.textContent='Ожидание завершения текущей синхронизации…';
      var until=Date.now()+30000;
      while(busy){
        if(Date.now()>=until)throw Error('Синхронизация ещё выполняется. Повторите импорт после её завершения.');
        await new Promise(function(resolve){setTimeout(resolve,100);});
      }
      importStatus.textContent='Загрузка в Supabase… '+counts;
      var written=await rpc('initial_import',{rows:rows});
      if(written!==rows.length)throw Error('Сервер вернул неожиданное число записей: '+written+'. Проверьте журнал через «Обновить».');
      committed=true;
      importStatus.textContent='Импорт завершён. '+counts;
    }catch(e){importStatus.textContent='Импорт: '+e.message;}
    finally{importing=false;importButton.disabled=false;}
    if(committed)await sync(false);
  }
  function button(label,handler,parent){var b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=handler;parent.appendChild(b);return b;}
  function init(){
    var host=document.getElementById('appSettings');panel=document.createElement('div');host.appendChild(panel);
    status=document.createElement('span');status.setAttribute('role','status');document.querySelector('header').appendChild(status);
    if(!session){message('Локальный режим');panel.innerHTML='<form><label>Электронная почта<input name="email" type="email" autocomplete="username" required></label><label>Пароль<input name="password" type="password" autocomplete="current-password" required></label><button>Войти в гараж</button></form>';panel.firstChild.onsubmit=function(e){e.preventDefault();login(e.target);};return;}
    panel.appendChild(document.createTextNode(({admin:'Администратор',manager:'Заведующий гаражом',driver:'Водитель'})[session.role]+' · '+session.user.email));
    button('Обновить',function(){sync(true);},panel);
    if(session.role==='admin'){
      importButton=button('Импорт локальной базы',initialImport,panel);
      importStatus=document.createElement('p');importStatus.setAttribute('role','status');panel.appendChild(importStatus);
      button('Назначить роль',async function(){
        var target=prompt('UID существующей учётной записи Supabase');if(!target)return;
        var role=prompt('Роль: admin — администратор, manager — заведующий, driver — водитель');
        if(['admin','manager','driver'].indexOf(role)<0)return;
        var driver=null;
        if(role==='driver'){
          var choices=(db.drivers||[]).map(function(d,i){return (i+1)+'. '+d.name;});
          var n=Number(prompt('Выберите номер водителя:\n'+choices.join('\n')));
          if(!Number.isInteger(n)||n<1||n>choices.length)return;
          driver=db.drivers[n-1].id;
        }
        if(!confirm('Назначить роль '+role+' учётной записи '+target+'?'))return;
        try{await rpc('assign_role',{target:target.trim(),assigned_role:role,driver_key:driver});message('Роль назначена');}catch(e){message(e.message);}
      },panel);
    }
    button('Выйти',function(){if(!busy && !importing){localStorage.removeItem(prefix+'session');location.reload();}},panel);
    window.addEventListener('online',function(){sync(false);});
    window.addEventListener('offline',function(){message('Без сети · изменения на устройстве');});
    setInterval(function(){if(!document.hidden)sync(false);},30000);
    sync(false);
  }
  document.addEventListener('DOMContentLoaded',init);
  function opening(carId,previous){
    if(!session || session.role!=='driver')return null;
    var item=JSON.parse(localStorage.getItem(KEY+'.openings')||'{}')[carId];
    if(!item || (previous && (previous.id===item.id || String(previous.date)+' '+String(previous.createdAt)>=String(item.date)+' '+String(item.createdAt))))return null;
    return {odo:item.odo,fuel:item.fuel};
  }
  window.addEventListener('storage',function(event){if(event.key===prefix+'session' && session){
    var current=JSON.parse(event.newValue||'null');
    if(!current || current.user.id!==session.user.id)location.reload();
  }});
  function canPersist(data) {
    if(!session || session.role!=='driver')return true;
    var old=JSON.parse(localStorage.getItem(KEY)||'null');
    if(!old)return false;
    var previous=records(old), current=records(data), keys=Object.keys(Object.assign(dict(),previous,current));
    for(var i=0;i<keys.length;i++){
      var key=keys[i], a=previous[key], b=current[key], row=b||a;
      if(row.collection==='list/editLog' || garageReconcile(value(a),value(b),a).action==='acknowledge')continue;
      if(row.collection==='entries' && b && (!a || !isClosedEntry(a.payload)) &&
        b.payload.driverId===session.driverId && ['added','closed'].indexOf(b.payload.status)>=0 &&
        (data.drivers||[]).some(function(d){return d.id===session.driverId && ((d.carIds||[]).indexOf(b.payload.carId)>=0 || d.defaultCarId===b.payload.carId);})) continue;
      alert('Водителю разрешено изменять только свои открытые листы для закреплённых автомобилей.');
      db=old;refresh();return false;
    }
    return true;
  }
  return {canPersist:canPersist,opening:opening,key:function(k){return recover(workspace(k));},schedule:schedule,role:function(){return session && session.role;}};
})();
