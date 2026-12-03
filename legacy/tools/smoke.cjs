const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM, ResourceLoader, VirtualConsole } = require('jsdom');

const root = path.resolve(__dirname, '..');
const sourceKey = 'garage_gsm_proto_v1';
const legacyKey = sourceKey + '_legacy';
const fixture = {
  departments: [{ id: 'd', name: 'Гараж' }],
  drivers: [{ id: 'p', name: 'Иванов Иван', dept: 'd', carIds: ['c'], defaultCarId: 'c' }],
  cars: [{ id: 'c', plate: 'А001АА', model: 'ГАЗ', dept: 'd', initialOdo: 100, initialFuel: 20,
    norms: [{ from: '2020-01-01', summer: 10, winter: 12 }] }],
  entries: [], winterStart: '11-01', winterEnd: '03-31'
};
const original = JSON.stringify(fixture);
class LocalAssets extends ResourceLoader {
  fetch(url) {
    return Promise.resolve(fs.readFileSync(path.join(root, path.basename(new URL(url).pathname))));
  }
}
async function run() {
  const errors = [], alerts = [];
  let cachedResponse, cachedUrl;
  let file, download, confirmation = true, preview;
  const console = new VirtualConsole();
  console.on('jsdomError', error => errors.push(error));
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const dom = new JSDOM(html, {
    url: 'https://bvl63.github.io/garage-gsm-test/legacy/',
    runScripts: 'dangerously', resources: new LocalAssets(), virtualConsole: console,
    beforeParse(w) {
      w.localStorage.setItem(sourceKey, original);
      delete w.Array.prototype.flatMap;
      delete w.Object.fromEntries;
      delete w.String.prototype.matchAll;
      delete w.HTMLAnchorElement.prototype.download;
      w.matchMedia = () => ({ matches: true, addListener() {} });
      w.scrollTo = () => {};
      w.HTMLElement.prototype.scrollIntoView = () => {};
      w.alert = msg => alerts.push(msg);
      w.confirm = () => confirmation;
      w.fetch = async url => ({
        ok: true, text: async () => url.includes('isdayoff') ? '' : html
      });
      w.URL.createObjectURL = blob => { file = blob; return 'blob:https://bvl63.github.io/mock'; };
      w.URL.revokeObjectURL = () => {};
      w.Response = Response;
      w.navigator.serviceWorker = { register: async () => {}, ready: Promise.resolve({}) };
      w.caches = {open: async () => ({put: async (url, response) => {
        cachedUrl = url;
        cachedResponse = response;
      }})};
      w.open = () => {
        preview = w.document.implementation.createHTMLDocument();
        return { document: preview };
      };
    }
  });
  const w = dom.window, d = w.document;
  try {
    await new Promise(resolve => w.addEventListener('load', resolve, { once: true }));
    const element = id => d.getElementById(id);
    const visible = id => !element(id).classList.contains('hidden');
    const menu = action => {
      const button = d.querySelector(`.main-nav button[onclick="chooseMainMenu('${action}')"]`);
      button.closest('details').open = true;
      button.click();
      assert.equal(button.closest('details').open, false, action);
      assert.deepEqual(errors, []);
    };
    assert.ok(visible('driverJournal'));
    assert.equal(w.localStorage.getItem(legacyKey), null);
    assert.equal(typeof w.XLSX.read, 'function');
    assert.equal(w.eval("[[1]].flatMap(x => x)[0] + Object.fromEntries([['n', 2]]).n"), 3);
    assert.equal(w.eval("[...'P0001'.matchAll(/P[0-9]+/g)][0][0]"), 'P0001');
    assert.equal(await new w.Blob(['abc']).text(), 'abc');
    assert.equal((await new w.Blob(['abc']).arrayBuffer()).byteLength, 3);
    for (const [action, panel] of Object.entries({
      manager: 'manager', vacations: 'vacations', obd: 'obdPanel', driver: 'driverJournal', setup: 'appSettings'
    })) {
      menu(action);
      assert.ok(visible(panel), panel);
    }
    for (const action of ['cars', 'makes', 'models', 'variants', 'engines', 'drivers', 'departments', 'assignments', 'norms', 'calendar']) {
      menu(action);
      assert.ok(element('dir-' + action).classList.contains('active'), action);
    }
    menu('departments');
    element('newDept').value = 'Ремонт';
    d.querySelector('button[onclick="addDept()"]').click();
    assert.equal(JSON.parse(w.localStorage.getItem(legacyKey)).departments[1].name, 'Ремонт');

    menu('driver');
    w.openNewSheet();
    assert.ok(visible('entryEdit'));
    element('editSheetNumber').value = '42';
    element('editKm').value = '10';
    element('editOdometer').value = '110';
    await w.saveUnifiedWaybill(true);
    const saved = JSON.parse(w.localStorage.getItem(legacyKey));
    assert.equal(saved.entries[0].sheet, '42');
    assert.equal(saved.entries[0].status, 'closed');
    assert.ok(visible('entryEdit') || visible('journalOverlay'));
    menu('manager');
    assert.ok(visible('manager'));

    menu('update');
    await new Promise(resolve => setImmediate(resolve));
    assert.match(element('updateNotice').textContent, /актуальна/);
    menu('backup');
    download = JSON.parse(await file.text());
    await new Promise(resolve => setImmediate(resolve));
    const link = preview.querySelector('a');
    assert.match(link.textContent, /^ALLO_GARAGE_[0-9_-]+\.json$/);
    assert.equal(link.href, cachedUrl);
    assert.equal(new URL(cachedUrl).pathname.split('/').pop(), link.textContent);
    assert.equal(cachedResponse.headers.get('Content-Disposition'), 'attachment; filename="' + link.textContent + '"');
    assert.match(cachedResponse.headers.get('Content-Type'), /application\/json/);
    assert.equal(element('restoreBackupFile').hasAttribute('accept'), false);
    assert.equal(download.format, 'allo-garage-backup');
    assert.equal(download.version, 1);
    assert.deepEqual(download.data, saved);

    menu('restore');
    assert.ok(visible('restoreBackupPanel'));
    const restore = data => w.restoreLocalBackup({
      target: { value: '', files: [new w.File([JSON.stringify(data)], 'unknown')] }
    });
    await restore({ format: 'invalid' });
    assert.match(alerts.pop(), /Неизвестный формат/);
    confirmation = false;
    await restore(fixture);
    assert.deepEqual(JSON.parse(w.localStorage.getItem(legacyKey)), saved);
    confirmation = true;
    await restore({ ...download, data: fixture });
    assert.deepEqual(JSON.parse(w.localStorage.getItem(legacyKey)), fixture);
    assert.match(alerts.pop(), /Данные восстановлены/);
    await restore(saved);
    assert.deepEqual(JSON.parse(w.localStorage.getItem(legacyKey)), saved);
    assert.equal(w.localStorage.getItem(sourceKey), original);
    assert.deepEqual(errors.filter(error => !error.message.includes('Not implemented: navigation')), []);
    assert.deepEqual(alerts.slice(0, -1), []);
    process.stdout.write('Passed: menu, directories, closed waybill, update, JSON backup and restore, storage isolation.\n');
  } finally {
    w.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
