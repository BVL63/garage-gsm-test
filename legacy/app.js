// Browser APIs absent from iOS 12.
[['text', 'readAsText'], ['arrayBuffer', 'readAsArrayBuffer']].forEach(function (pair) {
  if (Blob.prototype[pair[0]]) return;
  Blob.prototype[pair[0]] = function () {
    var blob = this;
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(reader.result); };
      reader.onerror = reader.onabort = function () {
        reject(reader.error || new Error('Не удалось прочитать файл'));
      };
      reader[pair[1]](blob);
    });
  };
});

if (!('download' in document.createElement('a'))) {
  window.legacyBackupWindow = function (blob, name) {
    var panel = document.createElement('section');
    panel.setAttribute('role', 'dialog');
    panel.style.cssText = 'position:fixed;top:5%;left:4%;right:4%;max-height:85%;overflow:auto;background:white;padding:18px;z-index:20000;border:2px solid #18324c';
    var title = document.createElement('h2');
    title.textContent = 'Сохранить резервную копию';
    panel.appendChild(title);
    var info = document.createElement('p');
    info.textContent = 'При первом сохранении добавьте команду ALLO-GARAGE в приложение «Команды». Затем нажмите «Выбрать папку».';
    panel.appendChild(info);
    var install = document.createElement('a');
    install.href = 'shortcuts://import-shortcut?name=ALLO-GARAGE&url=' + encodeURIComponent(new URL('./ALLO-GARAGE.shortcut', location.href).href);
    install.textContent = 'Добавить команду ALLO-GARAGE';
    panel.appendChild(install);
    var field = document.createElement('textarea');
    field.readOnly = true;
    field.style.cssText = 'display:block;width:100%;margin:12px 0;font-size:16px';
    field.setAttribute('aria-label', 'JSON резервной копии');
    panel.appendChild(field);
    var save = document.createElement('button');
    save.textContent = 'Выбрать папку';
    save.disabled = true;
    panel.appendChild(save);
    blob.text().then(function (json) {
      field.value = json;
      save.disabled = false;
    }).catch(function () { info.textContent = 'Не удалось прочитать копию. Повторите сохранение.'; });
    save.onclick = function () {
      field.focus();
      field.select();
      field.setSelectionRange(0, field.value.length);
      if (!document.execCommand('copy')) {
        info.textContent = 'Выберите «Скопировать» для выделенного JSON, затем запустите ALLO-GARAGE в приложении «Команды».';
        return;
      }
      location.href = 'shortcuts://run-shortcut?name=ALLO-GARAGE&input=clipboard';
    };
    var close = document.createElement('button');
    close.textContent = 'Закрыть';
    close.onclick = function () { panel.remove(); };
    panel.appendChild(close);
    document.body.appendChild(panel);
  };
}

function legacySyncLayout() {
  var journal = document.getElementById('driverJournal');
  journal.parentElement.classList.toggle('legacy-journal', !journal.classList.contains('hidden'));
  var date = document.getElementById('editDateDisplay');
  var dateWrap = date.closest('.uw-date-picker-wrap');
  if (dateWrap) dateWrap.classList.toggle('legacy-date-hidden', date.classList.contains('hidden'));
}

function legacyViewport() {
  document.documentElement.style.setProperty('--legacy-vh', window.innerHeight / 100 + 'px');
}

document.addEventListener('DOMContentLoaded', function () {
  legacySyncLayout();
  var observer = new MutationObserver(legacySyncLayout);
  ['driverJournal', 'editDateDisplay'].forEach(function (id) {
    observer.observe(document.getElementById(id), { attributes: true, attributeFilter: ['class'] });
  });
});
legacyViewport();
window.addEventListener('resize', legacyViewport);

const SOURCE_KEY = 'garage_gsm_proto_v1';
const LOCAL_KEY = 'garage_gsm_proto_v1_legacy';
const KEY = GarageCloud.key(LOCAL_KEY);
/* Reserve the footer's actual rendered height, including iPhone safe-area padding. */
(function initFooterAnchor() {
  const footer = document.querySelector('.foot');
  if (!footer) return;
  const update = () => document.body.style.setProperty('--allo-footer-height', Math.ceil(footer.getBoundingClientRect().height) + 'px');
  update();
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(update).observe(footer);
  window.addEventListener('resize', update);
})();
const tabletLayoutQuery = window.matchMedia('(min-width:650px)');
const desktopLayoutQuery = window.matchMedia('(min-width:1200px)');
function applyInterfaceMode() {
  const modeName = desktopLayoutQuery.matches ? 'desktop' : tabletLayoutQuery.matches ? 'tablet' : 'mobile';
  document.documentElement.dataset.uiMode = modeName;
  const mode = document.getElementById('interfaceMode');
  if (mode) mode.textContent = {
    desktop: 'Компьютер',
    tablet: 'Планшет',
    mobile: 'Телефон'
  }[modeName];
}
applyInterfaceMode();
for (const query of [tabletLayoutQuery, desktopLayoutQuery]) {
  if (query.addEventListener) query.addEventListener('change', applyInterfaceMode);else if (query.addListener) query.addListener(applyInterfaceMode);
}
const LEGACY_VERSION = '0.8.1-legacy.1';
function showUpdateNotice(message, isError = false) {
  const notice = document.getElementById('updateNotice');
  if (!notice) return;
  notice.textContent = message;
  notice.classList.toggle('update-error', isError);
  notice.classList.remove('hidden');
}
async function updateAlloGarage() {
  if (!navigator.onLine) {
    showUpdateNotice('Нет интернета. Обновление невозможно.', true);
    return;
  }
  showUpdateNotice('Проверяем обновления версии Safari 12…');
  try {
    const url = new URL('./index.html', location.href);
    url.searchParams.set('check', String(Date.now()));
    const response = await fetch(url.href, {
      cache: 'no-store'
    });
    if (!response.ok) throw Error('Сервер ответил: ' + response.status);
    const content = await response.text();
    const match = content.match(/name="allo-garage-version" content="([^"]+)"/);
    if (!match) throw Error('Сервер не предоставил номер сборки.');
    const available = match[1];
    if (available === LEGACY_VERSION) {
      showUpdateNotice('Версия Safari 12 актуальна: ' + LEGACY_VERSION + '. Данные сохранены.');
      return;
    }
    showUpdateNotice('Найдена новая сборка Safari 12 ' + available + '. Загружаем…');
    const target = new URL('./index.html', location.href);
    target.searchParams.set('updated', String(Date.now()));
    location.replace(target.href);
  } catch (e) {
    showUpdateNotice('Не удалось обновить тестовую версию: ' + e.message, true);
  }
}
function exitAlloGarage() {
  // iOS/Android installed web apps cannot be programmatically closed reliably.
  const standalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  if (standalone) {
    alert('Чтобы закрыть АЛЛО ГАРАЖ, проведите пальцем вверх от нижнего края экрана (или нажмите кнопку «Домой»). Данные журнала сохранены на телефоне.');
  } else {
    alert('Чтобы выйти из АЛЛО ГАРАЖ, закройте эту вкладку браузера или вернитесь на главный экран. Данные журнала сохранены.');
  }
}
function exportLocalBackup() {
  try {
    const raw = JSON.stringify(db);
    if (!raw) return alert('На этом устройстве нет данных для копирования.');
    const backup = {
      format: 'allo-garage-backup',
      version: 1,
      exportedAt: new Date().toISOString(),
      data: JSON.parse(raw)
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], {
      type: 'application/json;charset=utf-8'
    });
    const link = document.createElement('a'),
      url = URL.createObjectURL(blob);
    link.href = url;
    const now = new Date(),
      pad = n => String(n).padStart(2, '0');
    const stamp = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate()) + '_' + pad(now.getHours()) + '-' + pad(now.getMinutes()) + '-' + pad(now.getSeconds());
    link.download = 'ALLO_GARAGE_' + stamp + '.json';
    if (window.legacyBackupWindow) {
      URL.revokeObjectURL(url);
      window.legacyBackupWindow(blob, link.download);
    } else {
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    }
  } catch (e) {
    alert('Не удалось создать копию: ' + e.message);
  }
}
async function restoreLocalBackup(event) {
  var _event$target$files;
  const file = (_event$target$files = event.target.files) === null || _event$target$files === void 0 ? void 0 : _event$target$files[0];
  event.target.value = '';
  if (!file) return;
  if (file.size > 20 * 1024 * 1024) return alert('Файл слишком большой — более 20 МБ.');
  try {
    var _existing$entries, _existing$cars, _existing$drivers;
    const backup = JSON.parse(await new Promise(function (resolve, reject) {
      const reader = new FileReader();
      reader.onload = function () {
        resolve(reader.result);
      };
      reader.onerror = function () {
        reject(new Error('Не удалось прочитать файл'));
      };
      reader.readAsText(file);
    }));
    if (backup !== null && backup !== void 0 && backup.format && (backup.format !== 'allo-garage-backup' || backup.version !== 1)) throw Error('Неизвестный формат копии.');
    const next = backup !== null && backup !== void 0 && backup.format ? backup.data : backup;
    if (!next || !Array.isArray(next.cars) || !Array.isArray(next.drivers) || !Array.isArray(next.departments) || !Array.isArray(next.entries)) throw Error('Некорректные данные.');
    const existing = db;
    if (existing && ((_existing$entries = existing.entries) !== null && _existing$entries !== void 0 && _existing$entries.length || (_existing$cars = existing.cars) !== null && _existing$cars !== void 0 && _existing$cars.length || (_existing$drivers = existing.drivers) !== null && _existing$drivers !== void 0 && _existing$drivers.length)) {
      if (!confirm('ВНИМАНИЕ! Восстановление заменит ВСЕ существующие локальные журналы и справочники на этом устройстве.\n\nСначала сохраните текущую копию. Продолжить?')) return;
      if (!confirm('Подтвердите замену данных из файла ' + file.name + '. Объединение записей не выполняется.')) return;
    } else if (!confirm('Восстановить ' + next.entries.length + ' путевых листов и ' + next.cars.length + ' автомобилей из файла?')) return;
    const data = JSON.stringify(next);
    localStorage.setItem(KEY, data);
    if (localStorage.getItem(KEY) !== data) throw Error('Данные не записаны в память телефона.');
    alert('Данные восстановлены. Журнал перезагрузится.');
    location.reload();
  } catch (e) {
    alert('Не удалось восстановить данные: ' + e.message);
  }
}
function updateOfflineFlag() {
  const el = document.getElementById('offlineFlag');
  if (el) el.classList.toggle('hidden', navigator.onLine);
}
window.addEventListener('online', updateOfflineFlag);
window.addEventListener('offline', updateOfflineFlag);
window.addEventListener('load', () => {
  updateOfflineFlag();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js', {
    scope: './'
  }).catch(console.warn);
});
let db;
const $ = id => document.getElementById(id);
const today = () => (d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'))(new Date());
const uid = () => typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : String(Date.now()) + '-' + Math.random().toString(36).slice(2);
const num = x => Number(x || 0);
const fmtOdo = x => x === null || x === undefined || x === '' ? '—' : Number.isFinite(Number(x)) ? Math.trunc(Number(x)).toLocaleString('ru-RU').replace(/[\u00a0\u202f]/g, ' ') : String(x);
const round = x => Math.round((x + Number.EPSILON) * 10000) / 10000;
function init() {
  var _document$getElementB, _db, _db$entries, _db2, _db2$cars, _db3, _db3$drivers, _db4, _db4$departments, _db5, _db5$makes, _db6, _db6$models, _db7, _db7$engines, _db8, _db8$variants, _db9, _db9$obdReports, _db0, _db0$productionCalend, _db1, _db1$vacationRequests;
  (_document$getElementB = document.getElementById('settings')) === null || _document$getElementB === void 0 || _document$getElementB.classList.add('hidden');
  prepareRegistryLayout();
  try {
    var _localStorage$getItem;
    db = JSON.parse((_localStorage$getItem = localStorage.getItem(KEY)) !== null && _localStorage$getItem !== void 0 ? _localStorage$getItem : KEY === LOCAL_KEY ? localStorage.getItem('garage_gsm_proto_v1') : null);
  } catch {}
  if (!db) db = {
    departments: [{
      id: 'd1',
      name: 'Основное подразделение'
    }],
    drivers: [],
    cars: [],
    entries: [],
    winterStart: '11-01',
    winterEnd: '03-31'
  };
  (_db$entries = (_db = db).entries) !== null && _db$entries !== void 0 ? _db$entries : _db.entries = [];
  (_db2$cars = (_db2 = db).cars) !== null && _db2$cars !== void 0 ? _db2$cars : _db2.cars = [];
  (_db3$drivers = (_db3 = db).drivers) !== null && _db3$drivers !== void 0 ? _db3$drivers : _db3.drivers = [];
  (_db4$departments = (_db4 = db).departments) !== null && _db4$departments !== void 0 ? _db4$departments : _db4.departments = [];
  (_db5$makes = (_db5 = db).makes) !== null && _db5$makes !== void 0 ? _db5$makes : _db5.makes = [];
  (_db6$models = (_db6 = db).models) !== null && _db6$models !== void 0 ? _db6$models : _db6.models = [];
  (_db7$engines = (_db7 = db).engines) !== null && _db7$engines !== void 0 ? _db7$engines : _db7.engines = [];
  (_db8$variants = (_db8 = db).variants) !== null && _db8$variants !== void 0 ? _db8$variants : _db8.variants = [];
  (_db9$obdReports = (_db9 = db).obdReports) !== null && _db9$obdReports !== void 0 ? _db9$obdReports : _db9.obdReports = [];
  (_db0$productionCalend = (_db0 = db).productionCalendars) !== null && _db0$productionCalend !== void 0 ? _db0$productionCalend : _db0.productionCalendars = {};
  (_db1$vacationRequests = (_db1 = db).vacationRequests) !== null && _db1$vacationRequests !== void 0 ? _db1$vacationRequests : _db1.vacationRequests = [];
  $('vacationYear').value = new Date().getFullYear();
  $('vacationFrom').value = today();
  $('date').value = today();
  $('year').value = new Date().getFullYear();
  $('newFrom').value = today();
  $('normFrom').value = today();
  $('monthFilter').value = today().slice(0, 7);
  journalMonth = today().slice(0, 7);
  refresh();
  showDriverJournal();
}
;
function persist() {
  if (!GarageCloud.canPersist(db)) return;
  try {
    localStorage.setItem(KEY, JSON.stringify(db));
    GarageCloud.schedule();
  } catch (e) {
    alert('Браузер не разрешил сохранить данные. Откройте программу в Safari.');
  }
  refresh();
}
function options(id, items, placeholder) {
  const s = $(id),
    old = s.value;
  s.innerHTML = '<option value="">' + placeholder + '</option>' + items.map(i => `<option value="${esc(i.id)}">${esc(i.name)}</option>`).join('');
  if (items.some(i => i.id === old)) s.value = old;
}
function esc(s) {
  return String(s !== null && s !== void 0 ? s : '').replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[c]);
}
function filterSheetChoice(id) {
  const field = $(id === 'vehicle' ? 'vehicleQuickFind' : 'driverQuickFind'),
    select = $(id);
  if (!field || !select) return;
  const query = field.value.trim().toLocaleLowerCase('ru').replace(/\s+/g, '');
  const items = id === 'vehicle' ? db.cars.map(c => ({
    id: c.id,
    name: c.plate
  })) : db.drivers.map(d => ({
    id: d.id,
    name: d.name
  }));
  const old = select.value;
  const matches = items.filter(x => x.name.toLocaleLowerCase('ru').replace(/\s+/g, '').includes(query));
  select.innerHTML = '<option value="">' + (matches.length ? 'Выберите из ' + matches.length : 'Совпадений нет') + '</option>' + matches.map(x => '<option value="' + esc(x.id) + '">' + esc(x.name) + '</option>').join('');
  if (matches.some(x => x.id === old)) select.value = old;else if (matches.length === 1) {
    select.value = matches[0].id;
    select.dispatchEvent(new Event('change'));
  }
}
function sheetChoiceKey(event, id) {
  if (event.key !== 'Enter') return;
  const select = $(id);
  if (!select) return;
  const first = Array.from(select.options).find(x => x.value);
  if (first) {
    event.preventDefault();
    select.value = first.value;
    select.dispatchEvent(new Event('change'));
    event.target.blur();
  }
}
let sheetPickerType = 'vehicle';
function updateSheetPickerLabels() {
  const car = db.cars.find(c => c.id === $('vehicle').value),
    driver = db.drivers.find(d => d.id === $('driverId').value);
  const cb = $('vehiclePickButton'),
    dbtn = $('driverPickButton');
  if (cb) cb.textContent = car ? car.plate + ' · ' + (car.model || '') : 'Выбрать автомобиль';
  if (dbtn) dbtn.textContent = driver ? driver.name : 'Выбрать водителя';
}
function openSheetPicker(type) {
  sheetPickerType = type;
  $('sheetPickerTitle').textContent = type === 'vehicle' ? 'Выбор автомобиля' : 'Выбор водителя';
  $('sheetPickerSearch').value = '';
  $('sheetPickerSearch').placeholder = type === 'vehicle' ? 'Номер или модель, например 410' : 'Фамилия водителя';
  $('sheetPicker').classList.remove('hidden');
  renderSheetPicker();
  $('sheetPickerSearch').focus();
}
function closeSheetPicker() {
  $('sheetPicker').classList.add('hidden');
}
function renderSheetPicker() {
  const q = $('sheetPickerSearch').value.toLocaleLowerCase('ru').replace(/\s+/g, '');
  const items = sheetPickerType === 'vehicle' ? db.cars.map(c => ({
    id: c.id,
    name: c.plate,
    detail: c.model || ''
  })) : db.drivers.map(d => ({
    id: d.id,
    name: d.name,
    detail: ''
  }));
  const filtered = items.filter(x => (x.name + ' ' + x.detail).toLocaleLowerCase('ru').replace(/\s+/g, '').includes(q));
  $('sheetPickerResults').innerHTML = filtered.map(x => '<button type="button" class="sheet-picker-result" role="option" onclick="chooseSheetPicker(\'' + esc(x.id) + '\')"><strong>' + esc(x.name) + '</strong><small>' + esc(x.detail) + '</small></button>').join('') || '<p style="padding:12px">Совпадений нет</p>';
}
function chooseSheetPicker(id) {
  const select = $(sheetPickerType);
  select.value = id;
  select.dispatchEvent(new Event('change'));
  updateSheetPickerLabels();
  closeSheetPicker();
}
function sheetPickerKeys(event) {
  if (event.key === 'Escape') {
    closeSheetPicker();
    return;
  }
  if (event.key === 'Enter') {
    const first = $('sheetPickerResults').querySelector('.sheet-picker-result');
    if (first) {
      event.preventDefault();
      first.click();
    }
  }
}
function refresh() {
  options('obdCar', db.cars.map(c => ({
    id: c.id,
    name: c.plate + ' · ' + (c.model || '')
  })), 'Выберите автомобиль');
  options('assignDriver', db.drivers.map(d => ({
    id: d.id,
    name: d.name
  })), 'Выберите водителя');
  options('assignCar', db.cars.map(c => ({
    id: c.id,
    name: c.plate + ' · ' + c.model
  })), 'Выберите автомобиль');
  options('vehicle', db.cars.map(c => ({
    id: c.id,
    name: c.plate
  })), 'Выберите автомобиль');
  options('journalCar', db.cars.map(c => ({
    id: c.id,
    name: c.plate
  })), 'Выберите автомобиль');
  options('excelCar', db.cars.map(c => ({
    id: c.id,
    name: c.plate + ' · ' + c.model
  })), 'Выберите автомобиль');
  options('excelDriverAll', db.drivers.map(d => ({
    id: d.id,
    name: d.name
  })), '— Выберите водителя —');
  options('normCar', db.cars.map(c => ({
    id: c.id,
    name: c.plate + ' · ' + c.model
  })), 'Выберите автомобиль');
  options('driverId', db.drivers.map(d => ({
    id: d.id,
    name: d.name
  })), 'Выберите водителя');
  options('newCarDept', db.departments, 'Выберите подразделение');
  options('deptFilter', db.departments, 'Все подразделения');
  $('winterStart').value = db.winterStart;
  $('winterEnd').value = db.winterEnd;
  render();
  renderNorms();
  renderAssignments();
  renderDirectoryTables();
  renderCatalogs();
  preview();
  renderDriverJournal();
  renderVacations();
}
let selectedCarJournalId = null;
function selectCarJournal(id) {
  if (!db.cars.some(c => c.id === id)) return;
  selectedCarJournalId = id;
  document.querySelectorAll('#directoryRows-cars tr[data-car-id]').forEach(tr => tr.classList.toggle('cars-journal-selected', tr.dataset.carId === id));
}
function carJournalAction(action) {
  const c = db.cars.find(c => c.id === selectedCarJournalId);
  if (!c) return alert('Сначала выберите автомобиль.');
  if (action === 'view' || action === 'edit') {
    openCarCard(c.id);
    return;
  }
  if (action === 'delete') {
    var _db10, _db10$editLog;
    if (db.entries.some(e => e.carId === c.id)) return alert('Нельзя удалить автомобиль с путевыми листами.');
    if (db.drivers.some(d => (d.carIds || []).includes(c.id) || d.defaultCarId === c.id)) return alert('Автомобиль закреплён за водителем. Сначала снимите закрепление.');
    if (!confirm('Удалить автомобиль ' + c.plate + '?')) return;
    ((_db10$editLog = (_db10 = db).editLog) !== null && _db10$editLog !== void 0 ? _db10$editLog : _db10.editLog = []).push({
      time: new Date().toISOString(),
      action: 'delete_car',
      car: {
        ...c
      }
    });
    db.cars = db.cars.filter(x => x.id !== c.id);
    selectedCarJournalId = null;
    closeCarCard();
    persist();
  }
}
function focusCarsSearch() {
  var _$;
  (_$ = $('carsJournalSearch')) === null || _$ === void 0 || _$.focus();
}
function visibleCarsDirectory() {
  var _$2, _$3;
  const dept = ((_$2 = $('carsJournalDept')) === null || _$2 === void 0 ? void 0 : _$2.value) || '',
    q = (((_$3 = $('carsJournalSearch')) === null || _$3 === void 0 ? void 0 : _$3.value) || '').trim().toLocaleLowerCase('ru');
  return db.cars.filter(c => {
    var _db$departments$find;
    return (!dept || c.dept === dept) && (!q || [c.plate, c.model, (_db$departments$find = db.departments.find(d => d.id === c.dept)) === null || _db$departments$find === void 0 ? void 0 : _db$departments$find.name].join(' ').toLocaleLowerCase('ru').includes(q));
  });
}
function exportCarsDirectory() {
  const rows = [['Госномер', 'Модель', 'Подразделение', 'Начальный одометр, км', 'Начальный остаток, л'], ...visibleCarsDirectory().map(c => {
    var _db$departments$find2, _c$initialOdo, _c$initialFuel;
    return [c.plate, c.model || '', ((_db$departments$find2 = db.departments.find(d => d.id === c.dept)) === null || _db$departments$find2 === void 0 ? void 0 : _db$departments$find2.name) || '', (_c$initialOdo = c.initialOdo) !== null && _c$initialOdo !== void 0 ? _c$initialOdo : '', (_c$initialFuel = c.initialFuel) !== null && _c$initialFuel !== void 0 ? _c$initialFuel : ''];
  })];
  const csv = '\ufeff' + rows.map(row => row.map(v => '"' + String(v).replace(/"/g, '""') + '"').join(';')).join('\r\n');
  download('ALLO_GARAGE_avtomobili.csv', csv, 'text/csv;charset=utf-8');
}
function printCarsDirectory() {
  const headers = ['Госномер', 'Модель', 'Подразделение', 'Начальный одометр, км', 'Начальный остаток, л'];
  const data = visibleCarsDirectory().map(c => {
    var _db$departments$find3;
    return [c.plate, c.model || '—', ((_db$departments$find3 = db.departments.find(d => d.id === c.dept)) === null || _db$departments$find3 === void 0 ? void 0 : _db$departments$find3.name) || '—', fmtOdo(c.initialOdo), c.initialFuel == null ? '—' : Number(c.initialFuel).toFixed(4)];
  });
  const w = window.open('', '_blank');
  if (!w) return alert('Разрешите всплывающие окна для печати.');
  const html = '<!doctype html><html lang="ru"><head><meta charset="utf-8"><title>Автомобили · АЛЛО ГАРАЖ</title><style>body{font:14px Arial,sans-serif;margin:22px;color:#182334}table{border-collapse:collapse;width:100%}th,td{border:1px solid #b8c6d4;padding:8px;text-align:left}th{background:#eaf0f6}.close{float:right}@media print{.close{display:none}body{margin:0}}</style></head><body><button class="close" onclick="window.close()">× Закрыть</button><h2>Автомобили</h2><table><thead><tr>' + headers.map(h => '<th>' + esc(h) + '</th>').join('') + '</tr></thead><tbody>' + data.map(row => '<tr>' + row.map(v => '<td>' + esc(v) + '</td>').join('') + '</tr>').join('') + '</tbody></table></body></html>';
  w.document.open();
  w.document.write(html);
  w.document.close();
  w.addEventListener('load', () => {
    w.focus();
    w.print();
  }, {
    once: true
  });
}
function renderDirectoryTables() {
  const data = {
    departments: {
      columns: ['Подразделение'],
      rows: db.departments.map(d => [d.name])
    },
    drivers: {
      columns: ['Водитель', 'Основной автомобиль', 'Закреплено автомобилей', 'Отпуск, дней'],
      rows: db.drivers.map(d => {
        var _db$cars$find, _d$vacationDays;
        return [d.name, ((_db$cars$find = db.cars.find(c => c.id === d.defaultCarId)) === null || _db$cars$find === void 0 ? void 0 : _db$cars$find.plate) || '—', (d.carIds || []).length, (_d$vacationDays = d.vacationDays) !== null && _d$vacationDays !== void 0 ? _d$vacationDays : 36];
      })
    },
    assignments: {
      columns: ['Водитель', 'Автомобиль', 'По умолчанию'],
      rows: db.drivers.flatMap(d => (d.carIds || []).map(id => {
        var _db$cars$find2;
        return [d.name, ((_db$cars$find2 = db.cars.find(c => c.id === id)) === null || _db$cars$find2 === void 0 ? void 0 : _db$cars$find2.plate) || '—', d.defaultCarId === id ? 'Да' : 'Нет'];
      }))
    },
    cars: {
      columns: ['Госномер', 'Модель', 'Подразделение', 'Нач. одометр', 'Нач. остаток, л'],
      rows: db.cars.map(c => {
        var _db$departments$find4;
        return [c.plate, c.model || '—', ((_db$departments$find4 = db.departments.find(d => d.id === c.dept)) === null || _db$departments$find4 === void 0 ? void 0 : _db$departments$find4.name) || '—', fmtOdo(c.initialOdo), c.initialFuel == null ? '—' : Number(c.initialFuel).toFixed(4)];
      })
    },
    norms: {
      columns: ['Автомобиль', 'С даты', 'Лето, л/100 км', 'Зима, л/100 км', 'Приказ'],
      rows: db.cars.flatMap(c => (c.norms || []).map(n => [c.plate, n.from, n.summer, n.winter, n.order || '—']))
    }
  };
  for (const [id, def] of Object.entries(data)) {
    const head = $('directoryHead-' + id),
      body = $('directoryRows-' + id),
      count = $('directoryTotal-' + id);
    if (!head || !body) continue;
    head.innerHTML = '<tr>' + def.columns.map(h => '<th>' + esc(h) + '</th>').join('') + '</tr>';
    if (id === 'cars') {
      const field = $('carsJournalDept'),
        previous = (field === null || field === void 0 ? void 0 : field.value) || '';
      if (field) {
        field.innerHTML = '<option value="">Все подразделения</option>' + db.departments.map(d => '<option value="' + esc(d.id) + '">' + esc(d.name) + '</option>').join('');
        field.value = previous;
      }
      const found = visibleCarsDirectory();
      body.innerHTML = found.map(c => {
        var _db$departments$find5;
        return '<tr tabindex="0" role="button" data-car-id="' + esc(c.id) + '" class="' + (selectedCarJournalId === c.id ? 'cars-journal-selected' : '') + '" onclick="selectCarJournal(\'' + esc(c.id) + '\')" ondblclick="carJournalAction(\'view\')" onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();selectCarJournal(\'' + esc(c.id) + '\')}"><td>' + esc(c.plate) + '</td><td>' + esc(c.model || '—') + '</td><td>' + esc(((_db$departments$find5 = db.departments.find(d => d.id === c.dept)) === null || _db$departments$find5 === void 0 ? void 0 : _db$departments$find5.name) || '—') + '</td><td>' + esc(fmtOdo(c.initialOdo)) + '</td><td>' + esc(c.initialFuel == null ? '—' : Number(c.initialFuel).toFixed(4)) + '</td></tr>';
      }).join('') || '<tr><td colspan="5">Автомобили не найдены</td></tr>';
      if (count) count.textContent = 'Записей: ' + found.length;
      continue;
    }
    if (id === 'drivers') {
      body.innerHTML = db.drivers.map(d => {
        var _db$cars$find3, _d$vacationDays2;
        return '<tr><td><div style="display:flex;align-items:center;justify-content:space-between;gap:7px"><button class="secondary driver-edit-action" type="button" data-id="' + esc(d.id) + '" style="text-align:left;flex:1;min-width:100px">' + esc(d.name) + '</button><button type="button" class="secondary driver-delete-action" data-id="' + esc(d.id) + '" style="padding:6px 8px">Удалить</button></div></td><td>' + esc(((_db$cars$find3 = db.cars.find(c => c.id === d.defaultCarId)) === null || _db$cars$find3 === void 0 ? void 0 : _db$cars$find3.plate) || '—') + '</td><td>' + esc((d.carIds || []).length) + '</td><td><input type="number" min="0" max="366" step="1" aria-label="Дней отпуска: ' + esc(d.name) + '" style="width:82px;max-width:100%;padding:5px" value="' + esc((_d$vacationDays2 = d.vacationDays) !== null && _d$vacationDays2 !== void 0 ? _d$vacationDays2 : 36) + '" data-id="' + esc(d.id) + '" class="driver-vacation-inline"></td></tr>';
      }).join('') || '<tr><td colspan="4">Записей пока нет</td></tr>';
      body.querySelectorAll('.driver-edit-action').forEach(btn => btn.addEventListener('click', () => openDriverCard(btn.dataset.id)));
      body.querySelectorAll('.driver-delete-action').forEach(btn => btn.addEventListener('click', () => deleteDuplicateDriver(btn.dataset.id)));
      body.querySelectorAll('.driver-vacation-inline').forEach(input => input.addEventListener('change', () => setDriverVacationDays(input.dataset.id, input.value)));
    } else body.innerHTML = def.rows.map(row => '<tr>' + row.map(v => '<td>' + esc(v) + '</td>').join('') + '</tr>').join('') || '<tr><td colspan="' + def.columns.length + '">Записей пока нет</td></tr>';
    if (count) count.textContent = 'Записей: ' + def.rows.length;
    filterRegistryRows(id);
  }
}
function catalogMakeName(id) {
  var _db$makes$find;
  return ((_db$makes$find = db.makes.find(m => m.id === id)) === null || _db$makes$find === void 0 ? void 0 : _db$makes$find.name) || '—';
}
let editingMakeId = null,
  selectedMakeId = null,
  relatedMakeFilter = null;
let relatedModelFilter = null;
const variantFields = {
  name: 'variantName',
  factoryIndex: 'variantIndex',
  trim: 'variantTrim',
  year: 'variantYear',
  source: 'variantSource',
  status: 'variantStatus',
  engineId: 'variantEngine',
  fuel: 'variantFuel',
  gearbox: 'variantGearbox',
  drive: 'variantDrive',
  mass: 'variantMass',
  notes: 'variantNotes'
};
function openVariantsForModel(id) {
  const m = id ? db.models.find(x => x.id === id) : db.models.find(x => x.makeId === relatedMakeFilter);
  if (!m) return alert('Выберите модель.');
  relatedModelFilter = m.id;
  relatedMakeFilter = m.makeId;
  openDirectory('variants', true);
}
function variantEngineOptions() {
  const m = db.models.find(x => x.id === $('variantModel').value),
    el = $('variantEngine'),
    old = el.value;
  el.innerHTML = '<option value="">— Не указан —</option>' + db.engines.filter(e => !m || e.makeId === m.makeId).map(e => '<option value="' + esc(e.id) + '">' + esc(e.name) + '</option>').join('');
  if (db.engines.some(e => e.id === old)) el.value = old;
}
function clearVariant() {
  $('variantId').value = '';
  for (const id of Object.values(variantFields)) $(id).value = '';
  $('variantModel').value = relatedModelFilter || '';
  variantEngineOptions();
  $('variantTitle').textContent = 'Добавить модификацию';
}
function editVariant(id) {
  const v = db.variants.find(x => x.id === id);
  if (!v) return;
  $('variantId').value = v.id;
  $('variantModel').value = v.modelId;
  variantEngineOptions();
  for (const [key, el] of Object.entries(variantFields)) {
    var _v$key;
    $(el).value = (_v$key = v[key]) !== null && _v$key !== void 0 ? _v$key : '';
  }
  $('variantTitle').textContent = 'Редактировать модификацию';
  $('variantTitle').scrollIntoView({
    block: 'nearest'
  });
}
function saveVariant() {
  const id = $('variantId').value,
    x = {
      modelId: $('variantModel').value
    };
  for (const [key, el] of Object.entries(variantFields)) x[key] = $(el).value.trim();
  if (!db.models.some(m => m.id === x.modelId)) return alert('Выберите модель.');
  if (!x.name && !x.factoryIndex && !x.trim) return alert('Укажите исполнение.');
  if (x.mass !== '' && (!Number.isFinite(+x.mass) || +x.mass < 0)) return alert('Проверьте массу.');
  if (x.engineId && !db.engines.some(e => e.id === x.engineId && e.makeId === db.models.find(m => m.id === x.modelId).makeId)) return alert('Неверный двигатель.');
  if (db.variants.some(v => v.id !== id && v.modelId === x.modelId && x.factoryIndex && v.factoryIndex === x.factoryIndex)) return alert('Индекс уже есть.');
  if (id) {
    const v = db.variants.find(v => v.id === id);
    if (!v) return;
    Object.assign(v, x);
  } else db.variants.push({
    id: uid(),
    ...x
  });
  persist();
  clearVariant();
  $('directoryMessage').textContent = 'Модификация сохранена.';
}
function renderVariants() {
  var _db$models$find2;
  const sel = $('variantModel'),
    old = sel.value;
  sel.innerHTML = '<option value="">Выберите модель</option>' + db.models.filter(m => !relatedMakeFilter || m.makeId === relatedMakeFilter).map(m => '<option value="' + esc(m.id) + '">' + esc(catalogMakeName(m.makeId) + ' · ' + m.name) + '</option>').join('');
  sel.value = relatedModelFilter || old;
  variantEngineOptions();
  const rows = db.variants.filter(v => {
    var _db$models$find;
    return (!relatedModelFilter || v.modelId === relatedModelFilter) && (!relatedMakeFilter || ((_db$models$find = db.models.find(m => m.id === v.modelId)) === null || _db$models$find === void 0 ? void 0 : _db$models$find.makeId) === relatedMakeFilter);
  });
  $('catalogRows-variants').innerHTML = rows.map(v => {
    const m = db.models.find(x => x.id === v.modelId);
    return '<tr><td>' + esc(m ? catalogMakeName(m.makeId) : '—') + '</td><td>' + esc((m === null || m === void 0 ? void 0 : m.name) || '—') + '</td><td>' + esc(v.trim || v.name || '—') + '</td><td>' + esc(v.factoryIndex || '—') + '</td><td>' + esc(v.year || '—') + '</td><td><button class="secondary" onclick="editVariant(\'' + esc(v.id) + '\')">Характеристики / Изменить</button></td></tr>';
  }).join('') || '<tr><td colspan="6">Записей нет</td></tr>';
  $('directoryTotal-variants').textContent = 'Записей: ' + rows.length;
  $('variantsTitle').textContent = relatedModelFilter ? 'Модификации: ' + ((_db$models$find2 = db.models.find(m => m.id === relatedModelFilter)) === null || _db$models$find2 === void 0 ? void 0 : _db$models$find2.name) : 'Модификации автомобилей';
  filterRegistryRows('variants');
}
const uazModels = [['Патриот', '3163', 'Внедорожник'], ['Пикап', '', 'Пикап'], ['Хантер', '31519 / 315195', 'Внедорожник'], ['Профи', '', 'Коммерческий'], ['СГР («Буханка»)', '', 'Коммерческий'], ['УАЗ-469', '469', 'Внедорожник'], ['УАЗ-3160', '3160', 'Внедорожник'], ['Симбир', '3162', 'Внедорожник'], ['УАЗ-31512', '31512', 'Внедорожник'], ['УАЗ-31514', '31514', 'Внедорожник'], ['УАЗ-31519', '31519', 'Внедорожник'], ['УАЗ-3151', '3151', 'Внедорожник'], ['УАЗ-3741', '3741', 'Фургон'], ['УАЗ-2206', '2206', 'Микроавтобус'], ['УАЗ-3962', '3962', 'Специальный'], ['УАЗ-3303', '3303', 'Бортовой'], ['УАЗ-2206/22069', '22069', 'Микроавтобус'], ['Карго', '2360 / 23602', 'Коммерческий']];
const uazVariants = [[2, '31512-010'], [2, '31514-012'], [2, '31519-017'], [2, '315195-030'], [2, '315195-036'], [2, '315148-095'], [2, '315148-195'], [2, '315194-010'], [6, '31601'], [6, '31604'], [6, '31605'], [12, '37419'], [13, '22069'], [14, '39629'], [0, '', 'Классик Икар'], [1, '', 'Классик Икар'], [2, '', 'Классик'], [4, '', 'Комби 5 мест']];
function importUazCatalog() {
  if (!confirm('Добавить каталог УАЗ: 18 моделей и 18 модификаций? Данные автомобилей и путёвок не изменяются.')) return;
  let make = db.makes.find(m => m.name.toLocaleLowerCase('ru') === 'уаз');
  if (!make) {
    make = {
      id: uid(),
      name: 'УАЗ',
      country: 'Россия'
    };
    db.makes.push(make);
  }
  const ids = [];
  let mc = 0,
    vc = 0;
  for (const [name, factoryIndex, kind] of uazModels) {
    let m = db.models.find(m => m.makeId === make.id && m.name.toLocaleLowerCase('ru') === name.toLocaleLowerCase('ru'));
    if (!m) {
      m = {
        id: uid(),
        name,
        factoryIndex,
        kind,
        makeId: make.id,
        status: 'Рабочая запись',
        source: 'https://www.uaz.ru/cars'
      };
      db.models.push(m);
      mc++;
    }
    ids.push(m.id);
  }
  for (const [i, factoryIndex, trim = ''] of uazVariants) {
    const modelId = ids[i];
    if (db.variants.some(v => v.modelId === modelId && (factoryIndex ? v.factoryIndex === factoryIndex : !v.factoryIndex && v.trim === trim))) continue;
    db.variants.push({
      id: uid(),
      modelId,
      name: uazModels[i][0],
      factoryIndex,
      trim,
      year: trim ? '2026' : 'Архивный каталог',
      source: trim ? 'https://www.uaz.ru/cars' : 'https://uaz-nn.com/katalogi-uaz/',
      status: 'Проверить',
      engineId: '',
      fuel: '',
      gearbox: '',
      drive: '',
      mass: '',
      notes: ''
    });
    vc++;
  }
  selectedMakeId = make.id;
  persist();
  openDirectory('makes');
  $('directoryMessage').textContent = 'Добавлено моделей ' + mc + ', модификаций ' + vc + '. Исторические данные не изменены.';
}
function selectMakeRow(id) {
  if (editingMakeId && editingMakeId !== id) {
    if (!confirm('Отменить изменения текущей строки?')) return;
    editingMakeId = null;
  }
  if (selectedMakeId === id && !editingMakeId) editingMakeId = id;else selectedMakeId = id;
  renderCatalogs();
  if (editingMakeId) {
    const input = $('makeRowName');
    if (input) input.focus();
  }
}
function editMakeRow(id) {
  var _$4;
  selectedMakeId = id;
  editingMakeId = id;
  renderCatalogs();
  (_$4 = $('makeRowName')) === null || _$4 === void 0 || _$4.focus();
}
function cancelMakeRow() {
  editingMakeId = null;
  renderCatalogs();
}
function saveMakeRow() {
  var _$5, _$7, _$8;
  if (!editingMakeId && selectedMakeId && !((_$5 = $('makeRowName')) !== null && _$5 !== void 0 && _$5.value.trim())) {
    var _$6;
    editingMakeId = selectedMakeId;
    renderCatalogs();
    (_$6 = $('makeRowName')) === null || _$6 === void 0 || _$6.focus();
    return;
  }
  const name = ((_$7 = $('makeRowName')) === null || _$7 === void 0 ? void 0 : _$7.value.trim()) || '',
    country = ((_$8 = $('makeRowCountry')) === null || _$8 === void 0 ? void 0 : _$8.value.trim()) || '';
  if (!name) return alert('Введите название производителя в последней строке таблицы или выберите запись для изменения.');
  if (db.makes.some(m => m.id !== editingMakeId && m.name.toLocaleLowerCase('ru') === name.toLocaleLowerCase('ru'))) return alert('Такой производитель уже есть.');
  if (editingMakeId) {
    const m = db.makes.find(m => m.id === editingMakeId);
    if (!m) return alert('Производитель не найден.');
    m.name = name;
    m.country = country;
    selectedMakeId = m.id;
  } else {
    const id = uid();
    db.makes.push({
      id,
      name,
      country
    });
    selectedMakeId = id;
  }
  editingMakeId = null;
  persist();
  $('directoryMessage').textContent = 'Производитель сохранён.';
}
function openRelatedCatalog(name) {
  const make = db.makes.find(m => m.id === selectedMakeId);
  if (!make) return alert('Выберите производителя в таблице.');
  relatedMakeFilter = make.id;
  openDirectory(name, true);
}
function renderCatalogs() {
  for (const [id, selectId] of [['models', 'catalogModelMake'], ['engines', 'catalogEngineMake']]) {
    const select = $(selectId);
    if (!select) continue;
    const previous = select.value;
    select.innerHTML = '<option value="">Выберите производителя</option>' + db.makes.map(m => '<option value="' + esc(m.id) + '">' + esc(m.name) + '</option>').join('');
    if (db.makes.some(m => m.id === previous)) select.value = previous;
  }
  const makeRows = db.makes.map(m => editingMakeId === m.id ? '<tr class="make-selected"><td><input id="makeRowName" aria-label="Производитель" value="' + esc(m.name) + '"></td><td><input id="makeRowCountry" aria-label="Страна" value="' + esc(m.country || '') + '"></td></tr>' : '<tr class="' + (selectedMakeId === m.id ? 'make-selected' : '') + '" tabindex="0" role="button" onclick="selectMakeRow(\'' + esc(m.id) + '\')" onkeydown="if(event.key===\'Enter\'){selectMakeRow(\'' + esc(m.id) + '\')}"><td>' + esc(m.name) + '</td><td>' + esc(m.country || '—') + '</td></tr>');
  if (editingMakeId === null) makeRows.push('<tr><td><input id="makeRowName" placeholder="Новый производитель" aria-label="Новый производитель"></td><td><input id="makeRowCountry" placeholder="Страна" aria-label="Страна"></td></tr>');
  const activeFilter = relatedMakeFilter && db.makes.some(m => m.id === relatedMakeFilter) ? relatedMakeFilter : null;
  const modelRows = db.models.filter(m => !activeFilter || m.makeId === activeFilter).map(m => '<tr><td>' + esc(catalogMakeName(m.makeId)) + '</td><td>' + esc(m.name) + '</td><td>' + esc(m.factoryIndex || '—') + '</td><td>' + esc(m.kind || '—') + '</td><td>' + esc(m.status || '—') + '</td><td><button class="secondary" onclick="editCatalog(\'models\',\'' + esc(m.id) + '\')">Изменить</button> <button onclick="openVariantsForModel(\'' + esc(m.id) + '\')">Модификации</button></td></tr>');
  const engineRows = db.engines.filter(e => !activeFilter || e.makeId === activeFilter).map(e => '<tr><td>' + esc(catalogMakeName(e.makeId)) + '</td><td>' + esc(e.name) + '</td><td>' + esc(e.type || '—') + '</td><td>' + esc(e.fuel || '—') + '</td><td>' + esc(e.volume || '—') + '</td><td>' + esc(e.kw || '—') + '</td><td>' + esc(e.hp || '—') + '</td><td><button type="button" class="secondary" onclick="editCatalog(\'engines\',\'' + esc(e.id) + '\')">Изменить</button></td></tr>');
  for (const [name, rows, cols] of [['makes', makeRows, 3], ['models', modelRows, 6], ['engines', engineRows, 8]]) {
    $('catalogRows-' + name).innerHTML = rows.join('') || '<tr><td colspan="' + cols + '">Записей пока нет</td></tr>';
    $('directoryTotal-' + name).textContent = 'Записей: ' + (name === 'makes' ? db.makes.length : rows.length);
    filterRegistryRows(name);
  }
  renderVariants();
  const selected = db.makes.find(m => m.id === selectedMakeId);
  $('makeSelectionMessage').textContent = selected ? 'Выбран: ' + selected.name + '. Повторное нажатие на строку открывает редактирование.' : 'Выберите производителя в таблице, затем «Модели автомобилей» или «Двигатели».';
  for (const type of ['models', 'engines']) {
    const title = $(type + 'DirectoryTitle');
    if (title) title.textContent = activeFilter ? (type === 'models' ? 'Модели: ' : 'Двигатели: ') + catalogMakeName(activeFilter) : type === 'models' ? 'Модели автомобилей' : 'Двигатели';
    const bar = $(type + 'ReturnBar');
    if (bar) bar.classList.toggle('hidden', !activeFilter);
    const picker = $(type === 'models' ? 'catalogModelMake' : 'catalogEngineMake');
    if (picker && activeFilter) picker.value = activeFilter;
  }
}
const catalogInputs = {
  makes: {
    name: 'catalogMakeName',
    country: 'catalogMakeCountry'
  },
  models: {
    makeId: 'catalogModelMake',
    name: 'catalogModelName',
    factoryIndex: 'catalogModelIndex',
    kind: 'catalogModelKind',
    status: 'catalogModelStatus',
    source: 'catalogModelSource'
  },
  engines: {
    makeId: 'catalogEngineMake',
    name: 'catalogEngineName',
    type: 'catalogEngineType',
    fuel: 'catalogEngineFuel',
    volume: 'catalogEngineVolume',
    kw: 'catalogEngineKw',
    hp: 'catalogEngineHp'
  }
};
function clearCatalog(name) {
  $('catalogId-' + name).value = '';
  for (const input of Object.values(catalogInputs[name])) $(input).value = '';
  $('catalogTitle-' + name).textContent = {
    makes: 'Добавить производителя',
    models: 'Добавить модель',
    engines: 'Добавить двигатель'
  }[name];
}
function editCatalog(name, id) {
  var _$9;
  const item = db[name].find(x => x.id === id);
  if (!item) return;
  $('catalogId-' + name).value = id;
  for (const [key, input] of Object.entries(catalogInputs[name])) {
    var _item$key;
    $(input).value = (_item$key = item[key]) !== null && _item$key !== void 0 ? _item$key : '';
  }
  $('catalogTitle-' + name).textContent = 'Изменить запись';
  const editor = (_$9 = $('catalogTitle-' + name)) === null || _$9 === void 0 ? void 0 : _$9.closest('.catalog-editor');
  if (editor) {
    var _editor$querySelector;
    editor.scrollIntoView({
      block: 'center',
      behavior: 'smooth'
    });
    (_editor$querySelector = editor.querySelector('input:not([type=hidden])')) === null || _editor$querySelector === void 0 || _editor$querySelector.focus({
      preventScroll: true
    });
  }
}
function saveCatalog(name) {
  if (!catalogInputs[name]) return;
  const id = $('catalogId-' + name).value;
  const item = {};
  for (const [key, input] of Object.entries(catalogInputs[name])) item[key] = $(input).value.trim();
  if (!item.name) return alert('Введите наименование.');
  if (name !== 'makes' && !db.makes.some(m => m.id === item.makeId)) return alert('Выберите производителя.');
  for (const key of ['volume', 'kw', 'hp']) {
    if (item[key] !== undefined && item[key] !== '' && (!Number.isFinite(Number(item[key])) || Number(item[key]) < 0)) return alert('Проверьте числовые характеристики.');
  }
  const duplicate = db[name].some(x => x.id !== id && x.name.toLocaleLowerCase('ru') === item.name.toLocaleLowerCase('ru') && (name === 'makes' || x.makeId === item.makeId));
  if (duplicate) return alert('Такая запись уже есть.');
  if (id) {
    const old = db[name].find(x => x.id === id);
    if (!old) return alert('Запись не найдена.');
    Object.assign(old, item);
  } else db[name].push({
    id: uid(),
    ...item
  });
  clearCatalog(name);
  persist();
  $('directoryMessage').textContent = 'Справочник обновлён на этом устройстве.';
}
function vehicleCatalogControls(name) {
  const makeOptions = db.makes.map(m => '<option value="' + esc(m.id) + '">' + esc(m.name) + '</option>').join('');
  const selected = db.makes.find(m => m.name.toLocaleLowerCase('ru') === String(carCardDraft.make || '').toLocaleLowerCase('ru'));
  const makeId = (selected === null || selected === void 0 ? void 0 : selected.id) || '';
  const controls = name === 'main' ? '<label class="car-field"><span>Выбрать производителя из справочника</span><select id="carCatalogMake" onchange="vehicleCatalogChanged(\'make\')"><option value="">— Ручной ввод —</option>' + makeOptions + '</select></label><label class="car-field"><span>Выбрать модель из справочника</span><select id="carCatalogModel" onchange="vehicleCatalogChanged(\'model\')"><option value="">— Ручной ввод —</option></select></label>' : '<label class="car-field"><span>Выбрать двигатель из справочника</span><select id="carCatalogEngine" onchange="vehicleCatalogChanged(\'engine\')"><option value="">— Ручной ввод —</option></select></label>';
  return '<div class="car-catalog-controls">' + controls + '</div>';
}
function refreshVehicleCatalogChoices() {
  const makeSelect = $('carCatalogMake'),
    modelSelect = $('carCatalogModel'),
    engineSelect = $('carCatalogEngine');
  if (makeSelect) {
    var _$0;
    const name = ((_$0 = $('carField_make')) === null || _$0 === void 0 ? void 0 : _$0.value.trim()) || '';
    const make = db.makes.find(m => m.name.toLocaleLowerCase('ru') === name.toLocaleLowerCase('ru'));
    makeSelect.value = (make === null || make === void 0 ? void 0 : make.id) || '';
  }
  if (modelSelect) {
    const makeId = (makeSelect === null || makeSelect === void 0 ? void 0 : makeSelect.value) || '';
    modelSelect.innerHTML = '<option value="">— Ручной ввод —</option>' + db.models.filter(m => m.makeId === makeId).map(m => '<option value="' + esc(m.id) + '">' + esc(m.name) + '</option>').join('');
    const found = db.models.find(m => {
      var _$1;
      return m.makeId === makeId && m.name.toLocaleLowerCase('ru') === String(((_$1 = $('carField_model')) === null || _$1 === void 0 ? void 0 : _$1.value) || '').toLocaleLowerCase('ru');
    });
    modelSelect.value = (found === null || found === void 0 ? void 0 : found.id) || '';
  }
  if (engineSelect) {
    const makeName = String(carCardDraft.make || '');
    const make = db.makes.find(m => m.name.toLocaleLowerCase('ru') === makeName.toLocaleLowerCase('ru'));
    const engines = db.engines.filter(e => !make || e.makeId === make.id);
    engineSelect.innerHTML = '<option value="">— Ручной ввод —</option>' + engines.map(e => '<option value="' + esc(e.id) + '">' + esc(catalogMakeName(e.makeId) + ' · ' + e.name) + '</option>').join('');
    const found = engines.find(e => {
      var _$10;
      return e.name.toLocaleLowerCase('ru') === String(((_$10 = $('carField_engineModel')) === null || _$10 === void 0 ? void 0 : _$10.value) || '').toLocaleLowerCase('ru');
    });
    engineSelect.value = (found === null || found === void 0 ? void 0 : found.id) || '';
  }
}
function vehicleCatalogChanged(kind) {
  if (kind === 'make') {
    const make = db.makes.find(m => m.id === $('carCatalogMake').value);
    if (!make) return;
    $('carField_make').value = make.name;
    refreshVehicleCatalogChoices();
  } else if (kind === 'model') {
    const model = db.models.find(m => m.id === $('carCatalogModel').value);
    if (model) $('carField_model').value = model.name;
  } else if (kind === 'engine') {
    const engine = db.engines.find(e => e.id === $('carCatalogEngine').value);
    if (!engine) return;
    $('carField_engineModel').value = engine.name;
    for (const [field, key] of [['fuelType', 'fuel'], ['powerKw', 'kw'], ['powerHp', 'hp']]) {
      const input = $('carField_' + field);
      if (input && engine[key] !== undefined) input.value = engine[key];
    }
  }
}

// Vehicle card: extra fields are optional and never overwrite mileage/fuel history.
let carCardId = null,
  carCardTab = 'main',
  carCardDraft = null,
  carDocGroup = null,
  carDocEdit = null;
let ocrPreviewUrl = null,
  ocrWorker = null,
  ocrBusy = false,
  ocrProposals = {};
let stsScanUrls = {
  front: null,
  back: null
};
const carFieldSets = {
  main: [['plate', 'Регистрационный знак'], ['make', 'Марка'], ['model', 'Модель'], ['vehicleType', 'Тип транспортного средства'], ['category', 'Категория ТС'], ['year', 'Год выпуска', 'number'], ['dept', 'Подразделение', 'department'], ['initialOdo', 'Исходный одометр, км', 'baseline'], ['initialFuel', 'Исходный остаток топлива, л', 'baseline']],
  owner: [['ownerName', 'Наименование собственника'], ['ownerAddress', 'Адрес собственника'], ['ownerInn', 'ИНН'], ['ownerPhone', 'Телефон'], ['ownerNotes', 'Примечание', 'textarea']],
  docs: [['vin', 'VIN'], ['ptsType', 'Вид документа'], ['ptsSeries', 'Серия ПТС'], ['ptsNumber', 'Номер ПТС / ЭПТС'], ['ptsIssued', 'Дата выдачи ПТС', 'date'], ['ptsIssuer', 'Кем выдан ПТС'], ['ptsNotes', 'Примечание к ПТС', 'textarea'], ['stsSeries', 'Серия СТС'], ['stsNumber', 'Номер СТС'], ['stsIssued', 'Дата выдачи СТС', 'date'], ['stsIssuer', 'Кем выдано СТС'], ['stsNotes', 'Примечание к СТС', 'textarea'], ['osagoType', 'Вид документа ОСАГО'], ['osagoSeries', 'Серия ОСАГО'], ['osagoNumber', 'Номер полиса ОСАГО'], ['osagoIssued', 'Дата выдачи ОСАГО', 'date'], ['osagoIssuer', 'Кем выдан ОСАГО'], ['osagoInsurer', 'Страховая компания'], ['osagoFrom', 'ОСАГО действует с', 'date'], ['osagoUntil', 'ОСАГО действует до', 'date'], ['osagoNotes', 'Примечание к ОСАГО', 'textarea'], ['inspectionUntil', 'Техосмотр действует до', 'date'], ['docsNotes', 'Общее примечание', 'textarea']],
  specs: [['engineModel', 'Модель двигателя'], ['engineNumber', 'Номер двигателя'], ['chassis', 'Шасси (рама)'], ['bodyNumber', 'Кузов'], ['color', 'Цвет'], ['country', 'Страна производства'], ['maxMass', 'Разрешённая максимальная масса, кг', 'number'], ['emptyMass', 'Масса без нагрузки, кг', 'number'], ['powerKw', 'Мощность, кВт', 'number'], ['powerHp', 'Мощность, л. с.', 'number'], ['fuelType', 'Марка топлива'], ['specNotes', 'Примечание', 'textarea']]
};
function openCarCardByIndex(index) {
  const c = db.cars[index];
  if (c) openCarCard(c.id);
}
function openCarCard(id) {
  const c = db.cars.find(c => c.id === id);
  if (!c) return;
  carCardId = id;
  carCardTab = 'main';
  carDocGroup = null;
  carDocEdit = null;
  $('carCardFields').innerHTML = '';
  carCardDraft = {
    ...c,
    ...(c.card || {})
  };
  $('carCardTitle').textContent = c.plate + ' · ' + c.model;
  const card = $('carCard');
  card.classList.remove('hidden');
  $('carCardStatus').textContent = '';
  openCarTab('main');
  card.scrollIntoView({
    block: 'nearest',
    behavior: 'smooth'
  });
}
function closeCarCard() {
  resetCarOcr();
  carCardId = null;
  carCardDraft = null;
  carDocGroup = null;
  carDocEdit = null;
  $('carCard').classList.add('hidden');
}
function collectCarTab() {
  if (!carCardDraft) return;
  if (carCardTab === 'docs' && carDocGroup) {
    return;
  }
  for (const [name,, type] of carFieldSets[carCardTab]) {
    if (type === 'readonly') continue;
    if (type === 'baseline' && db.entries.some(e => e.carId === carCardId)) continue;
    const input = $('carField_' + name);
    if (input) carCardDraft[name] = input.value;
  }
}
function openCarTab(name) {
  if (!carCardDraft || !carFieldSets[name]) return;
  if (ocrBusy) return alert('Дождитесь завершения распознавания.');
  resetCarOcr();
  collectCarTab();
  carCardTab = name;
  carDocGroup = null;
  $('carCardFields').classList.toggle('car-documents', name === 'docs');
  document.querySelectorAll('[data-car-tab]').forEach(b => {
    const on = b.dataset.carTab === name;
    b.classList.toggle('active', on);
    b.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  if (name === 'docs') {
    renderCarDocumentGroups();
    return;
  }
  $('carCardFields').innerHTML = carFieldSets[name].map(([field, label, type]) => {
    var _carCardDraft$field;
    const val = (_carCardDraft$field = carCardDraft[field]) !== null && _carCardDraft$field !== void 0 ? _carCardDraft$field : '';
    const attr = 'id="carField_' + field + '"';
    const hasEntries = db.entries.some(e => e.carId === carCardId);
    const control = type === 'department' ? '<select ' + attr + '>' + db.departments.map(d => '<option value="' + esc(d.id) + '"' + (d.id === val ? ' selected' : '') + '>' + esc(d.name) + '</option>').join('') + '</select>' : type === 'textarea' ? '<textarea ' + attr + ' rows="3">' + esc(val) + '</textarea>' : '<input ' + attr + ' type="' + (type === 'number' || type === 'baseline' ? 'number' : type === 'date' ? 'date' : 'text') + '" ' + (type === 'number' ? 'step="any" ' : type === 'baseline' ? 'step="' + (field === 'initialOdo' ? '1' : '0.0001') + '" min="0" ' : '') + (type === 'readonly' || type === 'baseline' && hasEntries ? 'readonly ' : '') + 'value="' + esc(val) + '">';
    return '<label class="car-field"><span>' + esc(label) + '</span>' + control + '</label>';
  }).join('') + (name === 'main' || name === 'specs' ? vehicleCatalogControls(name) : '');
  if (name === 'main' || name === 'specs') refreshVehicleCatalogChoices();
}
const carDocumentGroups = {
  pts: {
    title: 'Паспорт транспортного средства (ПТС / ЭПТС)',
    fields: ['ptsType', 'ptsSeries', 'ptsNumber', 'ptsIssued', 'ptsIssuer', 'vin', 'ptsNotes'],
    summary: ['ptsSeries', 'ptsNumber']
  },
  sts: {
    title: 'Свидетельство о регистрации (СТС)',
    fields: ['stsSeries', 'stsNumber', 'stsIssued', 'stsIssuer', 'stsNotes'],
    summary: ['stsSeries', 'stsNumber']
  },
  osago: {
    title: 'Страховка ОСАГО',
    fields: ['osagoType', 'osagoSeries', 'osagoNumber', 'osagoIssued', 'osagoIssuer', 'osagoInsurer', 'osagoFrom', 'osagoUntil', 'osagoNotes'],
    summary: ['osagoSeries', 'osagoNumber', 'osagoUntil']
  }
};
function renderCarDocumentGroups() {
  if (!carCardDraft) return;
  carDocGroup = null;
  const fieldBox = $('carCardFields');
  fieldBox.classList.add('car-documents');
  const dash = value => esc(String(value !== null && value !== void 0 ? value : '').trim() || '—');
  const date = value => /^\d{4}-\d{2}-\d{2}$/.test(String(value || '')) ? esc(value.slice(8, 10) + '.' + value.slice(5, 7) + '.' + value.slice(0, 4)) : dash(value);
  const entries = [{
    id: 'pts',
    title: 'ПТС / ЭПТС',
    kind: 'ptsType',
    defaultKind: 'Паспорт транспортного средства',
    series: 'ptsSeries',
    number: 'ptsNumber',
    issued: 'ptsIssued',
    issuer: 'ptsIssuer'
  }, {
    id: 'sts',
    title: 'СТС',
    kind: null,
    defaultKind: 'Свидетельство о регистрации',
    series: 'stsSeries',
    number: 'stsNumber',
    issued: 'stsIssued',
    issuer: 'stsIssuer'
  }, {
    id: 'osago',
    title: 'ОСАГО',
    kind: 'osagoType',
    defaultKind: 'Страховой полис ОСАГО',
    series: 'osagoSeries',
    number: 'osagoNumber',
    issued: 'osagoIssued',
    issuer: 'osagoIssuer'
  }];
  fieldBox.innerHTML = '<div class="car-doc-table-wrap" tabindex="0" aria-label="Таблица документов автомобиля. Прокрутите в сторону для просмотра столбцов."><table class="car-doc-table"><thead><tr><th>Документ</th><th>Вид документа</th><th>Серия</th><th>Номер</th><th>Дата выдачи</th><th>Кем выдан</th><th>Действие</th></tr></thead><tbody>' + entries.map(d => '<tr><th scope="row"><button type="button" class="car-doc-name" onclick="openCarDocument(\'' + d.id + '\')" title="Открыть документ">' + esc(d.title) + ' ›</button></th><td>' + dash(d.kind ? carCardDraft[d.kind] || d.defaultKind : d.defaultKind) + '</td><td>' + dash(carCardDraft[d.series]) + '</td><td>' + dash(carCardDraft[d.number]) + '</td><td>' + date(carCardDraft[d.issued]) + '</td><td>' + dash(carCardDraft[d.issuer] || (d.id === 'osago' ? carCardDraft.osagoInsurer : '')) + '</td><td><button type="button" class="secondary" onclick="openCarDocument(\'' + d.id + '\')">Изменить</button></td></tr>').join('') + '</tbody></table></div><p class="muted">На телефоне таблицу можно прокручивать влево и вправо. Нажмите название документа в первом столбце, чтобы открыть его реквизиты.</p><div class="car-doc-extra"><label>Техосмотр действует до<input id="carField_inspectionUntil" type="date" value="' + esc(carCardDraft.inspectionUntil || '') + '"></label><label>Примечание<textarea id="carField_docsNotes" rows="2">' + esc(carCardDraft.docsNotes || '') + '</textarea></label></div>';
}
function openCarDocument(id) {
  try {
    resetCarOcr();
    if (!carCardDraft || !carDocumentGroups[id]) return;
    if (carDocGroup) cancelCarDocument();
    for (const field of ['inspectionUntil', 'docsNotes']) {
      const input = $('carField_' + field);
      if (input) carCardDraft[field] = input.value;
    }
    carDocGroup = id;
    const group = carDocumentGroups[id];
    carDocEdit = {};
    for (const field of group.fields) {
      var _carCardDraft$field2;
      carDocEdit[field] = String((_carCardDraft$field2 = carCardDraft[field]) !== null && _carCardDraft$field2 !== void 0 ? _carCardDraft$field2 : '');
    }
    const types = Object.fromEntries(carFieldSets.docs.map(([field, label, type]) => [field, {
      label,
      type
    }]));
    $('carCardFields').innerHTML = '<div class="car-document-editor" role="group" aria-label="' + esc(group.title) + '"><h4>Документ: ' + esc(group.title) + '</h4><div class="car-doc-form">' + group.fields.map(field => {
      const meta = types[field],
        value = carDocEdit[field];
      const control = meta.type === 'textarea' ? '<textarea id="carDoc_' + field + '" rows="2">' + esc(value) + '</textarea>' : '<input id="carDoc_' + field + '" type="' + (meta.type === 'date' ? 'date' : 'text') + '" value="' + esc(value) + '">';
      return '<label class="car-field"><span>' + esc(meta.label) + '</span>' + control + '</label>';
    }).join('') + '</div><section class="car-ocr"><h4>Распознавание скана</h4><p class="muted">JPG или PNG, до 8 МБ. Обработка в браузере; реквизиты не меняются без проверки.</p><label class="car-ocr-mode-label">Обработка изображения <select id="carOcrMode"><option value="contrast" selected>Усилить контраст (для СТС)</option><option value="gray">Оттенки серого</option><option value="original">Оригинал без обработки</option></select></label><p class="muted">Если результат плохой, выберите другой режим и распознайте повторно.</p>' + (id === 'sts' ? '<div class="sts-two-scans"><label>Лицевая сторона СТС<input type="file" id="stsScanFront" accept="image/jpeg,image/png" onchange="loadStsScan(event,\'front\')"></label><div id="stsPreviewFront"></div><label>Оборотная сторона СТС<input type="file" id="stsScanBack" accept="image/jpeg,image/png" onchange="loadStsScan(event,\'back\')"></label><div id="stsPreviewBack"></div></div>' : '<input type="file" id="carOcrFile" accept="image/jpeg,image/png" onchange="loadCarOcrFile(event)"><div id="carOcrPreview" class="hidden"></div>') + '<div class="car-doc-actions"><button type="button" id="carOcrStart" onclick="runCarOcr()" disabled>Распознать текст</button><button type="button" class="secondary" onclick="clearCarOcrFile()">Очистить скан</button></div><p id="carOcrStatus" class="muted" role="status">Выберите изображение.</p><div id="carOcrReview"></div></section><div class="car-doc-actions"><button type="button" onclick="acceptCarDocument()">ОК</button><button class="secondary" type="button" onclick="cancelCarDocument()">Отмена</button></div><p class="muted">«ОК» применяет изменения к карточке. Чтобы сохранить их на телефоне, нажмите «Сохранить» в карточке автомобиля.</p></div>';
    $('carCardFields').scrollIntoView({
      block: 'nearest'
    });
  } catch (err) {
    console.error('Ошибка открытия документа:', err);
    alert('Не удалось открыть ' + id.toUpperCase() + ': ' + ((err === null || err === void 0 ? void 0 : err.message) || String(err)));
  }
}
function acceptCarDocument() {
  if (ocrBusy) return alert('Дождитесь завершения распознавания.');
  resetCarOcr();
  if (!carDocGroup || !carDocEdit) return;
  for (const field of carDocumentGroups[carDocGroup].fields) {
    const input = $('carDoc_' + field);
    if (input) carCardDraft[field] = input.value.trim();
  }
  carDocGroup = null;
  carDocEdit = null;
  renderCarDocumentGroups();
}
function cancelCarDocument() {
  if (ocrBusy) return alert('Дождитесь завершения распознавания.');
  resetCarOcr();
  carDocGroup = null;
  carDocEdit = null;
  if (carCardTab === 'docs') renderCarDocumentGroups();
}
function closeCarDocument() {
  acceptCarDocument();
}
function resetCarOcr() {
  if (ocrPreviewUrl) {
    URL.revokeObjectURL(ocrPreviewUrl);
    ocrPreviewUrl = null;
  }
  for (const side of ['front', 'back']) {
    if (stsScanUrls[side]) URL.revokeObjectURL(stsScanUrls[side]);
    stsScanUrls[side] = null;
  }
  ocrProposals = {};
}
function clearCarOcrFile() {
  if (ocrBusy) return;
  resetCarOcr();
  for (const side of ['Front', 'Back']) {
    const f = $('stsScan' + side),
      p = $('stsPreview' + side);
    if (f) f.value = '';
    if (p) p.innerHTML = '';
  }
  const file = $('carOcrFile');
  if (file) file.value = '';
  const preview = $('carOcrPreview');
  if (preview) {
    preview.classList.add('hidden');
    preview.innerHTML = '';
  }
  const review = $('carOcrReview');
  if (review) review.innerHTML = '';
  const button = $('carOcrStart');
  if (button) button.disabled = true;
  const status = $('carOcrStatus');
  if (status) status.textContent = 'Изображения очищены.';
}
function loadCarOcrFile(event) {
  var _event$target$files2;
  if (ocrBusy) return;
  resetCarOcr();
  const file = (_event$target$files2 = event.target.files) === null || _event$target$files2 === void 0 ? void 0 : _event$target$files2[0];
  if (!file) return clearCarOcrFile();
  if (!['image/jpeg', 'image/png'].includes(file.type) || file.size > 8 * 1024 * 1024) {
    alert('Выберите JPG или PNG размером до 8 МБ.');
    return clearCarOcrFile();
  }
  ocrPreviewUrl = URL.createObjectURL(file);
  $('carOcrPreview').innerHTML = '<img src="' + esc(ocrPreviewUrl) + '" alt="Загруженный скан для проверки" class="car-ocr-img">';
  $('carOcrPreview').classList.remove('hidden');
  $('carOcrStart').disabled = false;
  $('carOcrStatus').textContent = 'Изображение выбрано. Нажмите «Распознать текст».';
  $('carOcrReview').innerHTML = '';
}
function loadStsScan(event, side) {
  var _event$target$files3, _$11, _$12, _$13, _$14;
  if (ocrBusy) return;
  const file = (_event$target$files3 = event.target.files) === null || _event$target$files3 === void 0 ? void 0 : _event$target$files3[0];
  const preview = $('stsPreview' + (side === 'front' ? 'Front' : 'Back'));
  if (stsScanUrls[side]) URL.revokeObjectURL(stsScanUrls[side]);
  stsScanUrls[side] = null;
  if (!file) {
    if (preview) preview.innerHTML = '';
  } else if (!['image/jpeg', 'image/png'].includes(file.type) || file.size > 8 * 1024 * 1024) {
    alert('Нужен JPG или PNG, максимум 8 МБ на каждую сторону.');
    event.target.value = '';
    if (preview) preview.innerHTML = '';
  } else {
    stsScanUrls[side] = URL.createObjectURL(file);
    if (preview) preview.innerHTML = '<img class="car-ocr-img" src="' + esc(stsScanUrls[side]) + '" alt="' + (side === 'front' ? 'Лицевая' : 'Оборотная') + ' сторона СТС">';
  }
  ocrProposals = {};
  const review = $('carOcrReview');
  if (review) review.innerHTML = '';
  const hasFile = !!((_$11 = $('stsScanFront')) !== null && _$11 !== void 0 && (_$11 = _$11.files) !== null && _$11 !== void 0 && _$11[0] || (_$12 = $('stsScanBack')) !== null && _$12 !== void 0 && (_$12 = _$12.files) !== null && _$12 !== void 0 && _$12[0]);
  $('carOcrStart').disabled = !hasFile;
  $('carOcrStatus').textContent = hasFile ? 'Готово к распознаванию ' + ((_$13 = $('stsScanFront')) !== null && _$13 !== void 0 && (_$13 = _$13.files) !== null && _$13 !== void 0 && _$13.length && (_$14 = $('stsScanBack')) !== null && _$14 !== void 0 && (_$14 = _$14.files) !== null && _$14 !== void 0 && _$14.length ? 'обеих сторон' : 'одной стороны') + '.' : 'Выберите изображение СТС.';
}
function stsSuggestions(front, back) {
  const merged = (front + '\n' + back).replace(/[\u00a0\u202f]/g, ' ');
  const suggestions = {
    ...ocrExtractSuggestions(merged, 'sts')
  };
  const frontLines = front.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const backLines = back.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const rexFromLines = (lines, re) => {
    for (let i = 0; i < lines.length; i++) {
      const m = lines[i].match(re);
      if (m !== null && m !== void 0 && m[1]) return m[1].trim();
    }
    return '';
  };
  // STS series/number typically appear together at the bottom of both sides.
  const code = merged.match(/(?:^|\s)(\d{2})\s*([А-ЯA-Z]{2})\s*(\d{6})(?=\s|$)/im);
  if (code) {
    const cyrMap = {
      A: 'А',
      B: 'В',
      C: 'С',
      E: 'Е',
      H: 'Н',
      K: 'К',
      M: 'М',
      O: 'О',
      P: 'Р',
      T: 'Т',
      X: 'Х',
      Y: 'У'
    };
    const normalizedLetters = [...code[2].toUpperCase()].map(ch => cyrMap[ch] || ch).join('');
    const newSeries = code[1] + ' ' + normalizedLetters;
    const newNumber = code[3];
    const matches = merged.match(new RegExp(code[1] + '\\s*' + code[2] + '\\s*' + code[3], 'gim')) || [];
    if (matches.length >= 1) {
      suggestions.stsSeries = newSeries;
      suggestions.stsNumber = newNumber;
    }
  }
  const plate = rexFromLines(frontLines, /(?:Регистрационн(?:ый|ого)\s+(?:знак|номер)|Гос\.?\s*номер)\s*[:№-]?\s*([А-ЯA-Z]\s*\d{3}\s*[А-ЯA-Z]{2}\s*\d{2,3}(?:\s*RUS)?)/i);
  if (plate) suggestions.plate = plate.replace(/\s/g, '').toUpperCase();
  const model = rexFromLines(frontLines, /(?:Марка[,\s]+модель)\s*[:№-]?\s*([А-ЯA-Z0-9][А-ЯA-Z0-9 -]{2,45})/i);
  if (model) suggestions.model = model;
  const year = rexFromLines(frontLines, /(?:Год\s+выпуска(?:\s+ТС)?)\s*[:.-]?\s*((?:19|20)\d{2})/i);
  if (year) suggestions.year = year;
  const color = rexFromLines(frontLines, /(?:^|\s)Цвет\s*[:.-]?\s*([А-ЯЁA-Z -]{3,28})/i);
  if (color) suggestions.color = color;
  const owner = rexFromLines(backLines, /(?:СОБСТВЕННИК|ВЛАДЕЛЕЦ)\s*[:.-]?\s*(.+)$/i);
  if (owner && owner.length > 5 && owner.length < 100) suggestions.ownerName = owner;
  const issuer = rexFromLines(backLines, /(?:Выдано|Кем\s+выдано)\s*[:.-]?\s*(.+)$/i);
  if (issuer && issuer.length > 5 && issuer.length < 110) suggestions.stsIssuer = issuer;
  const fullDate = back.match(/\b(\d{2})[.](\d{2})[.](\d{4})\b/);
  if (fullDate) {
    const iso = fullDate[3] + '-' + fullDate[2] + '-' + fullDate[1],
      d = new Date(iso + 'T12:00:00');
    if (d.getFullYear() === Number(fullDate[3]) && d.getMonth() + 1 === Number(fullDate[2]) && d.getDate() === Number(fullDate[1])) suggestions.stsIssued = iso;
  }
  return suggestions;
}
function loadCarOcrLibrary() {
  var _window$Tesseract;
  if ((_window$Tesseract = window.Tesseract) !== null && _window$Tesseract !== void 0 && _window$Tesseract.createWorker) return Promise.resolve();
  if (window.carOcrLibPromise) return window.carOcrLibPromise;
  window.carOcrLibPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
    script.onload = () => {
      var _window$Tesseract2;
      return (_window$Tesseract2 = window.Tesseract) !== null && _window$Tesseract2 !== void 0 && _window$Tesseract2.createWorker ? resolve() : reject(Error('Модуль OCR не загрузился.'));
    };
    script.onerror = () => reject(Error('Не удалось загрузить модуль OCR. Нужен интернет.'));
    document.head.appendChild(script);
  }).catch(e => {
    window.carOcrLibPromise = null;
    throw e;
  });
  return window.carOcrLibPromise;
}
function ocrExtractSuggestions(text, kind) {
  // Conservative first pass: suggest only items following clear printed labels.
  const lines = String(text || '').split(/\r?\n/).map(x => x.trim().replace(/\s+/g, ' ')).filter(Boolean);
  const result = {};
  const findValue = (patterns, max = 100) => {
    for (let i = 0; i < lines.length; i++) {
      for (const re of patterns) {
        const m = lines[i].match(re);
        if (m) {
          const found = String(m[1] || '').replace(/^[\s.:№#-]+/, '').trim();
          if (found && found.length <= max) return found;
          if (!found && i + 1 < lines.length && lines[i + 1].length <= max) return lines[i + 1];
        }
      }
    }
    return '';
  };
  const dateString = findValue([/(?:дата\s*(?:выдачи|оформления)|выдан[ао]?\s*|от\s*)(?:[:№\s]*)(\d{2}[.\/-]\d{2}[.\/-]\d{4})/i], 20);
  const normalizedDate = () => {
    const match = dateString.match(/^(\d{2})[.\/-](\d{2})[.\/-](\d{4})$/);
    if (!match) return '';
    const iso = match[3] + '-' + match[2] + '-' + match[1];
    const d = new Date(iso + 'T12:00:00');
    return d.getFullYear() === Number(match[3]) && d.getMonth() + 1 === Number(match[2]) && d.getDate() === Number(match[1]) ? iso : '';
  };
  const vin = findValue([/\bVIN\s*[:№#-]?\s*([A-HJ-NPR-Z0-9]{17})/i, /\bидентификационный\s+номер\s*[:№#-]?\s*([A-HJ-NPR-Z0-9]{17})/i], 17).toUpperCase();
  if (vin && /^[A-HJ-NPR-Z0-9]{17}$/.test(vin)) result.vin = vin;
  const typeKey = kind === 'pts' ? 'ptsType' : kind === 'osago' ? 'osagoType' : null;
  if (typeKey && kind === 'pts') result[typeKey] = /ЭЛЕКТРОНН|ЭПТС/i.test(text) ? 'ЭПТС' : 'ПТС';
  const prefix = kind === 'pts' ? 'pts' : kind === 'sts' ? 'sts' : 'osago';
  const series = findValue([/(?:серия|сер\.)\s*[:№#-]?\s*([0-9А-ЯA-Z]{2,6}(?:\s*[А-ЯA-Z]{1,3})?)/i], 15);
  const number = findValue([/(?:номер\s+(?:полиса|документа)|№|номер)\s*[:№#-]?\s*([0-9]{6,16})/i], 16);
  const issuer = findValue([/(?:кем\s+выдан[о]?|выдан\s+(?:кем|органом)|орган\s+выдачи|страховщик)\s*[:№#-]?\s*(.+)$/i], 110);
  if (series) result[prefix + 'Series'] = series.toUpperCase();
  if (number) result[prefix + 'Number'] = number;
  if (normalizedDate()) result[prefix + 'Issued'] = normalizedDate();
  if (issuer) result[prefix + 'Issuer'] = issuer;
  return result;
}
function showCarOcrReview(text) {
  const container = $('carOcrReview');
  if (!container) return;
  const fields = Object.fromEntries([...carFieldSets.docs, ...carFieldSets.main, ...carFieldSets.owner, ...carFieldSets.specs].map(([field, label]) => [field, label]));
  const rows = Object.entries(ocrProposals).filter(([field]) => {
    var _carDocumentGroups$ca;
    return ((_carDocumentGroups$ca = carDocumentGroups[carDocGroup]) === null || _carDocumentGroups$ca === void 0 ? void 0 : _carDocumentGroups$ca.fields.includes(field)) || ['plate', 'model', 'year', 'color', 'ownerName'].includes(field) && carDocGroup === 'sts';
  });
  container.innerHTML = '<h4>Проверка распознанных реквизитов</h4><p class="muted">Предложения могут содержать ошибки. Сравните со сканом и нажмите «Принять» для каждого проверенного поля.</p>' + (rows.length ? rows.map(([field, value]) => '<div class="car-ocr-suggestion"><label><strong>' + esc(fields[field] || field) + '</strong><input id="ocrSuggest_' + esc(field) + '" type="text" value="' + esc(value) + '" aria-label="Проверенное значение"></label><button type="button" class="secondary" onclick="acceptCarOcrField(\'' + field + '\')">Принять</button></div>').join('') : '<p class="muted">Надёжные совпадения не обнаружены. Заполните поля вручную по тексту ниже.</p>') + '<details><summary>Весь распознанный текст</summary><pre class="car-ocr-text">' + esc(text.slice(0, 20000)) + '</pre></details>';
}
function acceptCarOcrField(field) {
  var _$15;
  if (!Object.prototype.hasOwnProperty.call(ocrProposals, field)) return;
  const checked = (_$15 = $('ocrSuggest_' + field)) === null || _$15 === void 0 ? void 0 : _$15.value.trim();
  if (!checked) return alert('Проверьте значение по документу.');
  const input = $('carDoc_' + field);
  if (input) {
    input.value = checked;
    input.dispatchEvent(new Event('input', {
      bubbles: true
    }));
  } else if (['plate', 'model', 'year', 'color', 'ownerName'].includes(field) && carDocGroup === 'sts') {
    if (field === 'plate' && db.cars.some(c => c.id !== carCardId && c.plate === checked)) return alert('Этот госномер уже закреплён за другим автомобилем.');
    carCardDraft[field] = checked;
  } else return;
  document.querySelectorAll('.car-ocr-suggestion').forEach(row => {
    var _row$querySelector;
    if (((_row$querySelector = row.querySelector('button')) === null || _row$querySelector === void 0 ? void 0 : _row$querySelector.getAttribute('onclick')) === "acceptCarOcrField('" + field + "')") {
      row.querySelector('button').textContent = 'Принято';
      row.querySelector('button').disabled = true;
    }
  });
}
async function preprocessCarOcrImage(file, mode) {
  if (mode === 'original') return file;
  const url = URL.createObjectURL(file);
  let picture;
  try {
    picture = await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(Error('Не удалось открыть изображение.'));
      img.src = url;
    });
    const w = picture.naturalWidth,
      h = picture.naturalHeight;
    if (!w || !h) throw Error('Изображение пустое.');
    const maxSide = 2300,
      upscale = Math.min(2, 1600 / Math.max(w, h));
    const scale = Math.min(maxSide / Math.max(w, h), Math.max(1, upscale));
    const cw = Math.max(1, Math.round(w * scale)),
      ch = Math.max(1, Math.round(h * scale));
    const canvas = document.createElement('canvas');
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext('2d', {
      willReadFrequently: true
    });
    if (!ctx) throw Error('Не удалось подготовить изображение.');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, cw, ch);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(picture, 0, 0, cw, ch);
    const frame = ctx.getImageData(0, 0, cw, ch);
    const d = frame.data;
    for (let i = 0; i < d.length; i += 4) {
      const gray = Math.round(d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114);
      const mapped = mode === 'contrast' ? Math.max(0, Math.min(255, Math.round((gray - 135) * 2.15 + 205))) : gray;
      d[i] = d[i + 1] = d[i + 2] = mapped;
    }
    ctx.putImageData(frame, 0, 0);
    return await new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(Error('Не удалось подготовить скан.')), 'image/png'));
  } finally {
    URL.revokeObjectURL(url);
  }
}
async function runCarOcr() {
  var _$16, _$17, _$18, _$19;
  const kind = carDocGroup;
  const mode = ((_$16 = $('carOcrMode')) === null || _$16 === void 0 ? void 0 : _$16.value) || 'contrast';
  const inputs = kind === 'sts' ? [['Лицевая сторона', (_$17 = $('stsScanFront')) === null || _$17 === void 0 || (_$17 = _$17.files) === null || _$17 === void 0 ? void 0 : _$17[0]], ['Оборотная сторона', (_$18 = $('stsScanBack')) === null || _$18 === void 0 || (_$18 = _$18.files) === null || _$18 === void 0 ? void 0 : _$18[0]]].filter(([, f]) => !!f) : [['Документ', (_$19 = $('carOcrFile')) === null || _$19 === void 0 || (_$19 = _$19.files) === null || _$19 === void 0 ? void 0 : _$19[0]]].filter(([, f]) => !!f);
  if (ocrBusy || !inputs.length || !kind) return;
  const status = $('carOcrStatus'),
    button = $('carOcrStart');
  ocrBusy = true;
  button.disabled = true;
  $('carOcrReview').innerHTML = '';
  try {
    if (!navigator.onLine && !window.Tesseract) throw Error('При первом запуске нужен интернет для загрузки OCR и языковых моделей.');
    status.textContent = 'Загружаем модуль распознавания…';
    await loadCarOcrLibrary();
    status.textContent = 'Загружаем русскую и английскую модели…';
    const worker = await window.Tesseract.createWorker('rus+eng', 1, {
      logger: m => {
        if (m.status === 'recognizing text') status.textContent = 'Распознаём: ' + Math.round((m.progress || 0) * 100) + '%';
      }
    });
    try {
      var _texts$find, _texts$find2;
      const texts = [];
      for (const [label, file] of inputs) {
        var _result$data;
        status.textContent = 'Распознаём: ' + label + '…';
        const prepared = await preprocessCarOcrImage(file, mode);
        const result = await worker.recognize(prepared);
        texts.push([label, (result === null || result === void 0 || (_result$data = result.data) === null || _result$data === void 0 ? void 0 : _result$data.text) || '']);
      }
      const full = texts.map(([label, content]) => '--- ' + label + ' ---\n' + content).join('\n\n');
      if (!texts.some(([, t]) => t.trim())) throw Error('Текст не найден. Попробуйте более чёткие изображения.');
      const front = ((_texts$find = texts.find(([l]) => l === 'Лицевая сторона')) === null || _texts$find === void 0 ? void 0 : _texts$find[1]) || '';
      const back = ((_texts$find2 = texts.find(([l]) => l === 'Оборотная сторона')) === null || _texts$find2 === void 0 ? void 0 : _texts$find2[1]) || '';
      ocrProposals = kind === 'sts' ? stsSuggestions(front, back) : ocrExtractSuggestions(full, kind);
      // Never suggest invalid year, license plate, or visually implausible snippets.
      if (ocrProposals.plate && !/^[АВЕКМНОРСТУХ]\d{3}[АВЕКМНОРСТУХ]{2}\d{2,3}(?:RUS)?$/.test(ocrProposals.plate)) delete ocrProposals.plate;
      if (ocrProposals.year && (!/^(19|20)\d{2}$/.test(ocrProposals.year) || Number(ocrProposals.year) > new Date().getFullYear())) delete ocrProposals.year;
      if (ocrProposals.model && /[^А-ЯЁA-Z0-9 .-]/i.test(ocrProposals.model)) delete ocrProposals.model;
      showCarOcrReview(full);
      status.textContent = 'Распознавание завершено (' + ({
        'contrast': 'контраст',
        'gray': 'серый',
        'original': 'оригинал'
      }[mode] || mode) + '). Проверьте каждое значение по скану.';
    } finally {
      await worker.terminate();
    }
  } catch (error) {
    status.textContent = 'Ошибка OCR: ' + ((error === null || error === void 0 ? void 0 : error.message) || String(error));
  } finally {
    ocrBusy = false;
    if (button) button.disabled = false;
  }
}
function saveCarCard() {
  if (!carCardDraft || !carCardId) return;
  collectCarTab();
  const c = db.cars.find(c => c.id === carCardId);
  if (!c) return;
  if (carCardTab === 'docs' && carDocGroup) {
    alert('Завершите редактирование документа кнопкой «ОК» или «Отмена».');
    return;
  }
  const plate = String(carCardDraft.plate || '').trim().toUpperCase();
  const model = String(carCardDraft.model || '').trim();
  if (!plate) return alert('Укажите регистрационный знак.');
  if (db.cars.some(other => other.id !== c.id && other.plate.toUpperCase() === plate)) return alert('Автомобиль с таким номером уже есть.');
  if (!db.departments.some(d => d.id === carCardDraft.dept)) return alert('Выберите подразделение.');
  if (!db.entries.some(e => e.carId === c.id)) {
    var _carCardDraft$initial, _carCardDraft$initial2;
    const odo = String((_carCardDraft$initial = carCardDraft.initialOdo) !== null && _carCardDraft$initial !== void 0 ? _carCardDraft$initial : '').trim(),
      fuel = String((_carCardDraft$initial2 = carCardDraft.initialFuel) !== null && _carCardDraft$initial2 !== void 0 ? _carCardDraft$initial2 : '').trim();
    if (odo !== '' && (!Number.isSafeInteger(Number(odo)) || Number(odo) < 0)) return alert('Проверьте начальный одометр.');
    if (fuel !== '' && (!Number.isFinite(Number(fuel)) || Number(fuel) < 0)) return alert('Проверьте начальный остаток топлива.');
    c.initialOdo = odo === '' ? null : Number(odo);
    c.initialFuel = fuel === '' ? null : Number(fuel);
  }
  if (carCardDraft.year !== '' && carCardDraft.year != null && (!/^\d{4}$/.test(String(carCardDraft.year)) || Number(carCardDraft.year) < 1886)) return alert('Проверьте год выпуска.');
  for (const f of ['maxMass', 'emptyMass', 'powerKw', 'powerHp']) if (carCardDraft[f] !== '' && carCardDraft[f] != null && (!Number.isFinite(Number(carCardDraft[f])) || Number(carCardDraft[f]) < 0)) return alert('Проверьте числовые характеристики.');
  c.plate = plate;
  c.model = model;
  c.dept = carCardDraft.dept;
  // Keep existing car IDs, original odometer, original fuel, and historical fuel norms unchanged.
  const extras = {};
  for (const [key, type] of Object.entries(carFieldSets)) for (const [field,, kind] of type) {
    var _carCardDraft$field3;
    if (['plate', 'model', 'dept', 'initialOdo', 'initialFuel'].includes(field)) continue;
    extras[field] = String((_carCardDraft$field3 = carCardDraft[field]) !== null && _carCardDraft$field3 !== void 0 ? _carCardDraft$field3 : '').trim();
  }
  c.card = extras;
  persist();
  carCardDraft = {
    ...c,
    ...c.card
  };
  $('carCardTitle').textContent = c.plate + ' · ' + c.model;
  $('carCardStatus').textContent = 'Карточка сохранена на этом устройстве.';
  openCarTab(carCardTab);
}
function closeMainMenus() {
  document.querySelectorAll('.main-nav .nav-dropdown[open]').forEach(d => d.open = false);
}
// Native <details> opening remains controlled by Safari; only close sibling menus.
// In particular, do not preventDefault on <summary>, which breaks older iPads.
document.querySelectorAll('.main-nav .nav-dropdown > summary').forEach(summary => {
  summary.addEventListener('click', function () {
    const current = this.parentElement;
    document.querySelectorAll('.main-nav .nav-dropdown[open]').forEach(other => {
      if (other !== current) other.open = false;
    });
  });
});
document.addEventListener('click', event => {
  if (!event.target.closest('.main-nav')) closeMainMenus();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') closeMainMenus();
});
function parseObdReportDate(raw) {
  const match = raw.match(/(?:^|\n)\s*Date\s*:\s*(\d{1,2})\.(\d{1,2})\.(\d{4})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?/i);
  if (!match) return '';
  const [, day, month, year, hour, minute, second] = match;
  const value = year + '-' + month.padStart(2, '0') + '-' + day.padStart(2, '0') + 'T' + hour.padStart(2, '0') + ':' + minute + ':' + (second || '00');
  const date = new Date(value);
  return !Number.isNaN(date.getTime()) && date.getFullYear() === Number(year) && date.getMonth() + 1 === Number(month) && date.getDate() === Number(day) ? value : '';
}
function detectObdReportDate() {
  const found = parseObdReportDate($('obdRaw').value);
  const hint = $('obdDateHint');
  if (found) {
    $('obdDate').value = found;
    if (hint) hint.textContent = 'Дата и время автоматически определены из отчёта Car Scanner.';
  } else if (hint) hint.textContent = 'Дата в отчёте не найдена. Выберите её вручную.';
}
function toggleObdForm(show) {
  const panel = $('obdAddForm');
  if (!panel) return;
  const shouldShow = typeof show === 'boolean' ? show : panel.classList.contains('hidden');
  panel.classList.toggle('hidden', !shouldShow);
  if (shouldShow) {
    clearObdForm();
    panel.scrollIntoView({
      behavior: 'smooth',
      block: 'nearest'
    });
  }
}
function clearObdForm() {
  ['obdRaw', 'obdNote', 'obdTitle', 'obdDate'].forEach(id => $(id).value = '');
  const hint = $('obdDateHint');
  if (hint) hint.textContent = 'Вставьте отчёт — дата и время определятся автоматически. При необходимости их можно изменить вручную.';
}
async function importObdFile(input) {
  const file = input.files && input.files[0];
  if (!file) return;
  const carId = $('obdCar').value;
  if (!db.cars.some(c => c.id === carId)) {
    alert('Сначала выберите автомобиль.');
    input.value = '';
    return;
  }
  try {
    const raw = (await file.text()).replace(/^\uFEFF/, '').trim();
    if (!raw) {
      alert('Файл пустой.');
      return;
    }
    if (!/\b(?:Car Scanner|DTC|OBD|P[0-9A-F]{4})\b/i.test(raw)) {
      alert('Файл не похож на отчёт Car Scanner. Запись не создана.');
      return;
    }
    $('obdRaw').value = raw;
    detectObdReportDate();
    const date = parseObdReportDate(raw);
    if (!date) {
      alert('Дата в отчёте не найдена. Укажите её вручную и нажмите «Сохранить отчёт».');
      return;
    }
    $('obdDate').value = date;
    if (!$('obdTitle').value.trim()) $('obdTitle').value = 'Car Scanner · ' + file.name;
    saveObdReport();
  } catch (e) {
    alert('Не удалось прочитать файл: ' + e.message);
  } finally {
    input.value = '';
  }
}
function saveObdReport() {
  var _db11, _db11$obdReports;
  const carId = $('obdCar').value,
    raw = $('obdRaw').value.trim();
  const date = $('obdDate').value || parseObdReportDate(raw);
  if (!db.cars.some(c => c.id === carId)) return alert('Выберите автомобиль.');
  if (!date || !raw) return alert('Укажите дату и вставьте текст отчёта.');
  const codes = Array.from(new Set(Array.from(raw.matchAll(/\bP[0-9A-F]{4}\b/gi), m => m[0].toUpperCase())));
  (_db11$obdReports = (_db11 = db).obdReports) !== null && _db11$obdReports !== void 0 ? _db11$obdReports : _db11.obdReports = [];
  if (db.obdReports.some(r => r.carId === carId && r.date === date && r.raw === raw)) {
    alert('Этот отчёт уже есть в журнале выбранного автомобиля.');
    return;
  }
  db.obdReports.push({
    id: 'obd_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
    carId,
    date,
    title: $('obdTitle').value.trim(),
    raw,
    note: $('obdNote').value.trim(),
    codes,
    errors: extractObdErrors(raw),
    createdAt: new Date().toISOString()
  });
  persist();
  clearObdForm();
  $('obdAddForm').classList.add('hidden');
  renderObdReports();
  const notice = $('obdSaveNotice');
  if (notice) notice.textContent = 'Отчёт добавлен в журнал диагностики.';
}
function extractObdErrors(raw) {
  const lines = String(raw || '').split(/\r?\n/).map(x => x.trim());
  const found = new Map();
  const ignore = /^(?:Selected brand|Connection profile|Version|Date|ECU ID|DTCs?|OBD-II|Car Scanner|Статус|Status|----------------|={3,}|P[0-9A-F]{4}(?:\s|$)|\[0x)/i;
  const statusPattern = /^(?:Статус|Status)\s*:\s*(.+)$/i;
  for (let i = 0; i < lines.length; i++) {
    const match = lines[i].match(/^(P[0-9A-F]{4})\b/i);
    if (!match) continue;
    const code = match[1].toUpperCase();
    const descriptions = [];
    let status = 'Не указан';
    for (let j = i + 1; j < lines.length; j++) {
      const line = lines[j];
      if (/^(?:P[0-9A-F]{4})\b/i.test(line) || /^(?:-{5,}|={5,}|ECU ID|OBD-II|DTCs?\s*:)/i.test(line)) break;
      const st = line.match(statusPattern);
      if (st) {
        status = st[1].trim();
        break;
      }
      if (line && !ignore.test(line)) descriptions.push(line);
    }
    const description = descriptions.find(x => /[А-Яа-яЁё]/.test(x)) || descriptions.find(x => /^[A-Za-z]/.test(x)) || '';
    const old = found.get(code);
    if (!old || !old.description && description || old.status === 'Не указан' && status !== 'Не указан') found.set(code, {
      code,
      description: description || (old === null || old === void 0 ? void 0 : old.description) || '',
      status: status !== 'Не указан' ? status : (old === null || old === void 0 ? void 0 : old.status) || status
    });
  }
  const allCodes = Array.from(String(raw || '').matchAll(/\bP[0-9A-F]{4}\b/gi), m => m[0].toUpperCase());
  for (const code of allCodes) if (!found.has(code)) found.set(code, {
    code,
    description: '',
    status: 'Не указан'
  });
  return Array.from(found.values());
}
function renderObdErrorJournal() {
  const list = $('obdErrorJournal');
  if (!list) return;
  const carId = $('obdCar').value;
  const reports = (db.obdReports || []).filter(r => r.carId === carId).sort((a, b) => b.date.localeCompare(a.date));
  const rows = reports.flatMap(r => extractObdErrors(r.raw || '').map(e => ({
    report: r,
    error: e
  })));
  if (!rows.length) {
    list.innerHTML = '<p>Ошибок для выбранного автомобиля пока нет.</p>';
    return;
  }
  const reportSeen = new Set();
  list.innerHTML = '<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse"><thead><tr><th>Дата</th><th>Код</th><th>Неисправность</th><th>Статус ЭБУ</th><th>Ремонт</th></tr></thead><tbody>' + rows.map(({
    report: r,
    error: e
  }) => {
    const first = !reportSeen.has(r.id);
    reportSeen.add(r.id);
    const date = esc(r.date.slice(0, 10).split('-').reverse().join('.'));
    const detail = first ? '<details><summary title="Открыть исходный отчёт">' + date + '</summary><pre style="white-space:pre-wrap;overflow-wrap:anywhere;max-width:380px">' + esc(r.raw) + '</pre><p>' + esc(r.note || '') + '</p><button type="button" class="secondary" data-id="' + esc(r.id) + '" onclick="editObdNote(this.dataset.id)">Примечание</button> <button type="button" class="secondary" data-id="' + esc(r.id) + '" onclick="deleteObdReport(this.dataset.id)">Удалить отчёт</button></details>' : date;
    return '<tr><td style="vertical-align:top;white-space:nowrap">' + detail + '</td><td><button type="button" class="secondary" data-code="' + esc(e.code) + '" onclick="openObdCase(this.dataset.code)"><strong>' + esc(e.code) + '</strong></button></td><td>' + esc(e.description || '—') + '</td><td>' + esc(e.status || '—') + '</td><td><select aria-label="Статус ремонта ' + esc(e.code) + '" onchange="setObdRepairStatus(this.dataset.report,this.dataset.code,this.value)" data-report="' + esc(r.id) + '" data-code="' + esc(e.code) + '">' + ['Не проверена', 'В работе', 'Ожидает проверки', 'Устранена'].map(x => {
      var _ref;
      return '<option value="' + x + '"' + (((_ref = (db.obdCases || {})[r.carId + '|' + e.code]) === null || _ref === void 0 ? void 0 : _ref.status) === x || !(db.obdCases || {})[r.carId + '|' + e.code] && (r.repairStatuses || {})[e.code] === x ? ' selected' : '') + '>' + x + '</option>';
    }).join('') + '</select></td></tr>';
  }).join('') + '</tbody></table></div>';
}
function getObdCase(carId, code) {
  var _db12, _db12$obdCases;
  (_db12$obdCases = (_db12 = db).obdCases) !== null && _db12$obdCases !== void 0 ? _db12$obdCases : _db12.obdCases = {};
  const key = carId + '|' + code;
  if (!db.obdCases[key]) db.obdCases[key] = {
    carId,
    code,
    status: 'Не проверена',
    events: []
  };
  return db.obdCases[key];
}
function setObdRepairStatus(id, code, status) {
  var _r$repairStatuses;
  const r = (db.obdReports || []).find(x => x.id === id);
  if (!r) return;
  const record = getObdCase(r.carId, code);
  if (status === 'Устранена' && !confirm('Есть подтверждающая контрольная диагностика? Без неё рекомендуется статус «Ожидает проверки». Продолжить?')) {
    renderObdErrorJournal();
    return;
  }
  record.status = status;
  record.events.push({
    date: new Date().toISOString(),
    type: 'Статус',
    text: status
  });
  (_r$repairStatuses = r.repairStatuses) !== null && _r$repairStatuses !== void 0 ? _r$repairStatuses : r.repairStatuses = {};
  r.repairStatuses[code] = status;
  persist();
  renderObdErrorJournal();
  if (!$('obdCasePanel').classList.contains('hidden')) openObdCase(code);
}
const OBD_GUIDE = {
  P0030: {
    meaning: 'Неисправность электрической цепи нагревателя первого датчика кислорода (до катализатора).',
    causes: ['Отсутствует питание нагревателя или неисправен предохранитель соответствующей цепи', 'Повреждены разъём или проводка у выпускного тракта', 'Обрыв или неисправность нагревателя датчика', 'Нарушено управление нагревателем со стороны ЭБУ'],
    steps: ['Проверить предохранитель и схему питания для конкретного автомобиля', 'Проверить питание на разъёме при активном управлении подогревом', 'При отключённом датчике проверить сопротивление нагревателя и целостность проводки', 'Проверить управляющую цепь без подачи 12 В на выводы ЭБУ']
  },
  P0036: {
    meaning: 'Неисправность электрической цепи нагревателя второго датчика кислорода (после катализатора).',
    causes: ['Нет питания нагревателя', 'Повреждён разъём или проводка', 'Неисправен нагревательный элемент', 'Нарушена цепь управления ЭБУ'],
    steps: ['При одновременном P0030 сначала проверить общую часть питания обоих нагревателей', 'Осмотреть разъём и проводку второго датчика', 'Измерить сопротивление нагревателя на отключённом датчике', 'Проверить управление нагревателем по схеме автомобиля']
  },
  P0704: {
    meaning: 'Неисправность цепи выключателя (датчика) педали сцепления.',
    causes: ['Неправильная регулировка выключателя', 'Неисправный контакт выключателя', 'Обрыв или плохой контакт в проводке'],
    steps: ['Посмотреть изменение сигнала сцепления в текущих параметрах ЭБУ, если доступно', 'Проверить положение и ход выключателя', 'Проверить контакты, разъём и проводку', 'После исправления выполнить повторную диагностику']
  },
  P0015: {
    meaning: 'Положение распределительного вала B: запаздывание фаз или несоответствие заданному положению, банк 1 (универсальная OBD-II трактовка). Для конкретного двигателя УАЗ значение следует сверить с документацией ЭБУ.',
    causes: ['Проблемы с фазами газораспределения', 'Некорректные сигналы датчиков положения валов', 'Возможная неисправность механизма регулирования фаз, если он предусмотрен конструкцией'],
    steps: ['Уточнить двигатель и заводскую трактовку кода для Bosch ME17.9.7', 'Проверить сопутствующие коды и параметры синхронизации валов', 'Проверить механические фазы ГРМ по руководству именно этого двигателя', 'Не менять клапан фазорегулятора, пока не подтверждено, что он установлен']
  },
  P0123: {
    meaning: 'Высокий уровень сигнала цепи датчика положения дроссельной заслонки / педали акселератора A.',
    causes: ['Повреждение проводки или разъёма', 'Проблемы с сигнальной цепью или опорным напряжением', 'Неисправность датчика или узла дросселя'],
    steps: ['Считать текущие параметры положения заслонки и педали', 'Осмотреть разъёмы и жгут', 'Проверить питание, массу и сигнал по схеме автомобиля', 'Сопоставить показания с заводскими допусками']
  },
  P0301: {
    meaning: 'Обнаружены пропуски воспламенения в цилиндре № 1.',
    causes: ['Свеча или катушка зажигания', 'Форсунка или подача топлива', 'Подсос воздуха', 'Низкая компрессия или механическая неисправность'],
    steps: ['При сильной тряске и мигающем Check Engine прекратить движение во избежание повреждения катализатора', 'Проверить свечу и катушку первого цилиндра', 'Проверить форсунку и топливоподачу', 'При необходимости измерить компрессию и проверить герметичность']
  },
  P1693: {
    meaning: 'Код, зависящий от производителя и калибровки ЭБУ. Надёжная расшифровка для конкретного УАЗ без заводской документации не подтверждена.',
    causes: ['Причина определяется по заводской таблице кодов Bosch ME17.9.7'],
    steps: ['Зафиксировать полный отчёт, тип ЭБУ и версию ПО', 'Сверить P1693 с диагностической документацией конкретной прошивки', 'Проверить сопутствующие ошибки и текущие параметры', 'Не менять детали только на основании универсальной интернет-расшифровки']
  }
};
function obdGuideHtml(code, reportedDescription) {
  const guide = OBD_GUIDE[code];
  if (!guide) return '<h4>Расшифровка</h4><p>' + esc(reportedDescription || 'Точная расшифровка в отчёте отсутствует.') + '</p><h4>Рекомендации</h4><p>Сверьте код с заводской документацией для двигателя и ЭБУ этого автомобиля. Проверьте сопутствующие ошибки, разъёмы и проводку. Не заменяйте детали без диагностики.</p>';
  const list = items => '<ol>' + items.map(x => '<li>' + esc(x) + '</li>').join('') + '</ol>';
  return '<h4>Расшифровка</h4><p>' + esc(guide.meaning) + '</p><h4>Возможные причины</h4>' + list(guide.causes) + '<h4>Рекомендации по диагностике</h4>' + list(guide.steps);
}
function searchObdErrorOnline(code) {
  const car = db.cars.find(c => c.id === $('obdCar').value);
  if (!car) return alert('Выберите автомобиль.');
  const reports = (db.obdReports || []).filter(r => r.carId === car.id).sort((a, b) => b.date.localeCompare(a.date));
  const profiles = reports.map(r => {
    const m = (r.raw || '').match(/Connection profile\s*:\s*([^\r\n]+)/i);
    return m ? m[1].trim() : '';
  }).filter(Boolean);
  const carName = [car.make || '', car.model || '', car.variant || ''].filter(Boolean).join(' ').trim() || car.plate || 'Автомобиль';
  const query = [carName, profiles[0] || '', code, 'расшифровка причины диагностика ремонт'].filter(Boolean).join(' ');
  window.open('https://www.google.com/search?q=' + encodeURIComponent(query), '_blank', 'noopener,noreferrer');
}
function openObdCase(code) {
  var _related$flatMap$find;
  const carId = $('obdCar').value,
    record = getObdCase(carId, code),
    panel = $('obdCasePanel');
  const related = (db.obdReports || []).filter(r => r.carId === carId && extractObdErrors(r.raw || '').some(e => e.code === code)).sort((a, b) => b.date.localeCompare(a.date));
  const description = ((_related$flatMap$find = related.flatMap(r => extractObdErrors(r.raw || '')).find(e => e.code === code && e.description)) === null || _related$flatMap$find === void 0 ? void 0 : _related$flatMap$find.description) || '';
  panel.dataset.code = code;
  panel.classList.remove('hidden');
  const guidance = obdGuideHtml(code, description);
  panel.innerHTML = '<div style="display:flex;justify-content:space-between;gap:8px"><h3>Ошибка ' + esc(code) + '</h3><button type="button" class="secondary" onclick="closeObdCase()">×</button></div><p><button type="button" class="secondary" data-code="' + esc(code) + '" onclick="searchObdErrorOnline(this.dataset.code)">🔎 Поиск в интернете</button></p><p>' + esc(description) + '</p>' + guidance + '<p>Обнаружена: ' + esc(related.length ? related[related.length - 1].date.replace('T', ' ') : '—') + ' · Отчётов с кодом: ' + related.length + '</p><label>Состояние ремонта <select id="obdCaseStatus">' + ['Не проверена', 'В работе', 'Ожидает проверки', 'Устранена'].map(x => '<option value="' + x + '"' + (record.status === x ? ' selected' : '') + '>' + x + '</option>').join('') + '</select></label><label style="display:block;margin-top:12px">Дата работы / проверки <input id="obdCaseDate" type="date" value="' + new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10) + '"></label><label style="display:block;margin-top:12px">Что проверено или отремонтировано <textarea id="obdCaseWork" rows="3" style="display:block;width:100%;box-sizing:border-box"></textarea></label><label style="display:block;margin-top:12px">Контрольная диагностика <select id="obdCaseCheck"><option value="Не проводилась">Не проводилась</option><option value="Код отсутствует">Код отсутствует</option><option value="Код повторился">Код повторился</option></select></label><button type="button" onclick="saveObdCaseEvent()">Сохранить запись</button><h4>История работ</h4>' + (record.events.length ? record.events.slice().reverse().map(e => '<p style="border-top:1px solid #ddd;padding-top:8px"><strong>' + esc(e.date.slice(0, 16).replace('T', ' ')) + '</strong> · ' + esc(e.type) + ': ' + esc(e.text) + '</p>').join('') : '<p>Записей о ремонте пока нет.</p>');
  panel.scrollIntoView({
    behavior: 'smooth',
    block: 'nearest'
  });
}
function closeObdCase() {
  $('obdCasePanel').classList.add('hidden');
}
function saveObdCaseEvent() {
  const panel = $('obdCasePanel'),
    code = panel.dataset.code,
    carId = $('obdCar').value,
    record = getObdCase(carId, code);
  const status = $('obdCaseStatus').value,
    work = $('obdCaseWork').value.trim(),
    check = $('obdCaseCheck').value,
    date = $('obdCaseDate').value;
  if (!date) return alert('Укажите дату.');
  if (!work && check === 'Не проводилась' && status === record.status) return alert('Укажите выполненную работу, проверку или измените статус.');
  if (status === 'Устранена' && check !== 'Код отсутствует' && !record.events.some(e => e.type === 'Контроль' && e.text === 'Код отсутствует')) return alert('Для статуса «Устранена» нужна запись контрольной диагностики с отсутствием кода.');
  record.status = check === 'Код повторился' ? 'В работе' : status;
  if (work) record.events.push({
    date: date + 'T12:00:00',
    type: 'Работа',
    text: work
  });
  if (check !== 'Не проводилась') record.events.push({
    date: date + 'T12:00:00',
    type: 'Контроль',
    text: check
  });
  record.events.push({
    date: date + 'T12:00:00',
    type: 'Статус',
    text: record.status
  });
  persist();
  renderObdErrorJournal();
  openObdCase(code);
}
function renderObdReports() {
  const select = $('obdCar');
  if (!select) return;
  if (!select.value && db.cars.length) select.value = db.cars[0].id;
  closeObdCase();
  renderObdErrorJournal();
}
function editObdNote(id) {
  const r = (db.obdReports || []).find(x => x.id === id);
  if (!r) return;
  const value = prompt('Примечание к диагностике', r.note || '');
  if (value === null) return;
  r.note = value;
  persist();
  renderObdReports();
}
function deleteObdReport(id) {
  const r = (db.obdReports || []).find(x => x.id === id);
  if (!r || !confirm('Удалить отчёт от ' + r.date + '?')) return;
  db.obdReports = db.obdReports.filter(x => x.id !== id);
  persist();
  renderObdReports();
}
function chooseMainMenu(action) {
  closeMainMenus();
  if (!$('journalOverlay').classList.contains('hidden')) closeJournalEntry();
  if (action === 'driver') {
    showDriverJournal();
    return;
  }
  if (action === 'manager') {
    tab('manager');
    return;
  }
  if (action === 'obd') {
    tab('obdPanel');
    renderObdReports();
    return;
  }
  if (action === 'vacations') {
    tab('vacations');
    renderVacations();
    return;
  }
  if (['cars', 'drivers', 'departments', 'assignments', 'norms', 'makes', 'models', 'variants', 'engines', 'calendar'].includes(action)) {
    tab('settings');
    openDirectory(action);
    return;
  }
  if (action === 'setup') {
    tab('appSettings');
    return;
  }
  if (action === 'backup') {
    exportLocalBackup();
    return;
  }
  if (action === 'restore') {
    const panel = $('restoreBackupPanel');
    panel.classList.remove('hidden');
    return;
  }
  if (action === 'update') {
    updateAlloGarage();
    return;
  }
}
function openDirectories() {
  tab('settings');
  openDirectory('menu');
}
const registryNames = {
  cars: 'Автомобили',
  makes: 'Производители автомобилей',
  models: 'Модели автомобилей',
  variants: 'Модификации автомобилей',
  engines: 'Двигатели',
  drivers: 'Водители',
  departments: 'Подразделения',
  assignments: 'Закрепления',
  norms: 'Нормы ГСМ'
};
let registryCurrent = 'cars';
function prepareRegistryLayout() {
  for (const name of Object.keys(registryNames)) {
    const panel = $('dir-' + name);
    if (!panel || panel.querySelector('.registry-toolbar')) continue;
    const header = panel.querySelector('.directory-table-head');
    if (!header) continue;
    const bar = document.createElement('div');
    bar.className = 'registry-toolbar';
    bar.setAttribute('role', 'toolbar');
    bar.setAttribute('aria-label', 'Действия справочника');
    const input = document.createElement('input');
    input.type = 'search';
    input.id = 'registrySearch-' + name;
    input.placeholder = 'Поиск в таблице…';
    input.setAttribute('aria-label', 'Поиск: ' + registryNames[name]);
    input.addEventListener('input', () => filterRegistryRows(name));
    bar.appendChild(input);
    const add = (caption, handler, klass) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = caption;
      if (klass) button.className = klass;
      button.addEventListener('click', handler);
      bar.appendChild(button);
    };
    if (name !== 'cars' && !['assignments', 'norms'].includes(name)) add('＋ Добавить', () => registryAdd(name));
    if (name === 'models') add('Модификации', () => openVariantsForModel(), 'secondary');
    if (name === 'makes') {
      add('Модели', () => openRelatedCatalog('models'), 'secondary');
      add('Двигатели', () => openRelatedCatalog('engines'), 'secondary');
    }
    if (name === 'assignments' || name === 'norms') add('＋ Добавить', () => registryAdd(name));
    if (name !== 'cars') add('Закрыть', () => openDirectory('menu'), 'secondary registry-close');
    header.after(bar);
    if (name === 'cars') bar.remove();
  }
}
function registryAdd(name) {
  var _$20, _$21, _$22, _$23, _$24;
  const panel = $('dir-' + name);
  if (!panel) return;
  if (name === 'makes') {
    editingMakeId = null;
    selectedMakeId = null;
    renderCatalogs();
    const input = $('makeRowName');
    if (input) {
      input.scrollIntoView({
        block: 'nearest'
      });
      input.focus();
    }
    return;
  }
  if (name === 'models' || name === 'engines') {
    clearCatalog(name);
    if (relatedMakeFilter) {
      const select = $(name === 'models' ? 'catalogModelMake' : 'catalogEngineMake');
      if (select) select.value = relatedMakeFilter;
    }
  }
  if (name === 'variants') clearVariant();
  if (name === 'cars') {
    closeCarCard();
    const editor = $('carsJournalEditor');
    if (editor) editor.open = true;
  }
  const editor = panel.querySelector('details.directory-edit');
  if (editor) {
    editor.open = true;
    editor.scrollIntoView({
      block: 'nearest'
    });
  } else {
    const target = panel.querySelector('.catalog-editor');
    if (target) target.scrollIntoView({
      block: 'nearest'
    });
  }
  if (name === 'drivers') (_$20 = $('newDriver')) === null || _$20 === void 0 || _$20.focus();else if (name === 'departments') (_$21 = $('newDept')) === null || _$21 === void 0 || _$21.focus();else if (name === 'cars') (_$22 = $('newPlate')) === null || _$22 === void 0 || _$22.focus();else if (name === 'models') (_$23 = $('catalogModelName')) === null || _$23 === void 0 || _$23.focus();else if (name === 'engines') (_$24 = $('catalogEngineName')) === null || _$24 === void 0 || _$24.focus();
}
function filterRegistryRows(name) {
  var _table$tBodies$;
  const panel = $('dir-' + name);
  if (!panel) return;
  const search = $('registrySearch-' + name),
    table = panel.querySelector(':scope > .scroll table');
  if (!search || !table) return;
  const term = search.value.trim().toLocaleLowerCase('ru');
  const rows = Array.from(((_table$tBodies$ = table.tBodies[0]) === null || _table$tBodies$ === void 0 ? void 0 : _table$tBodies$.rows) || []);
  let found = 0;
  for (const row of rows) {
    const fields = Array.from(row.cells).map(c => {
      var _c$querySelector;
      return ((_c$querySelector = c.querySelector('input')) === null || _c$querySelector === void 0 ? void 0 : _c$querySelector.value) || c.textContent || '';
    }).join(' ').toLocaleLowerCase('ru');
    const match = !term || fields.includes(term);
    row.hidden = !match;
    if (match && !(name === 'makes' && row.querySelector('#makeRowName') && !editingMakeId)) found++;
  }
  const msg = panel.querySelector(':scope > .registry-no-results');
  if (msg) msg.hidden = found !== 0 || !term;
}
function openDirectory(name, keepMakeFilter = false) {
  prepareRegistryLayout();
  registryCurrent = name;
  if (name !== 'cars') selectedCarJournalId = null;
  if (!keepMakeFilter) {
    relatedMakeFilter = null;
    relatedModelFilter = null;
  }
  if (name !== 'cars') closeCarCard();
  if (name !== 'drivers') closeDriverCard();
  if (name === 'calendar') setupGarageCalendarDirectory();
  var menu = document.getElementById('directoryMenu');
  menu.style.display = name === 'menu' ? 'grid' : 'none';
  document.querySelectorAll('.directory-screen').forEach(function (el) {
    el.classList.toggle('active', el.id === 'dir-' + name);
  });
  renderDirectoryTables();
  renderCatalogs();
  if (registryNames[name]) filterRegistryRows(name);
  document.getElementById('settings').scrollIntoView({
    block: 'start'
  });
}
const VACATION_2026_SOURCE = "Киселев|2026-02-09|2026-02-22|14\nШпаков|2026-02-24|2026-03-12|17\nКиселев|2026-05-12|2026-05-15|4\nКиселев|2026-06-15|2026-06-19|5\nШпаков|2026-07-13|2026-07-31|19\nКиселев|2026-08-21|2026-09-02|13\nБахметьев|2026-03-16|2026-03-26|11\nБахметьев|2026-05-04|2026-05-08|5\nВинник|2026-05-11|2026-05-25|15\nКарнацкий|2026-07-01|2026-07-17|17\nВинник|2026-08-24|2026-09-13|21\nКарнацкий|2026-09-07|2026-09-25|19\nБахметьев|2026-09-28|2026-10-09|12\nКаминик|2026-06-15|2026-07-13|29\nКулеш|2026-07-20|2026-08-24|36\nКаминик|2026-10-01|2026-10-08|8\nМальцев|2026-07-27|2026-09-02|38\nДунаев|2026-08-17|2026-09-21|36\nДанилюк|2026-09-07|2026-10-13|37\nИлюхин|2026-05-21|2026-06-09|20\nИлюхин|2026-09-19|2026-09-30|12\nЛомов|2026-09-28|2026-10-11|14\nБогурцев|2026-02-09|2026-02-13|5\nБогурцев|2026-06-01|2026-06-11|11\nБогурцев|2026-08-24|2026-09-04|12";
function importVacation2026Plan() {
  const rows = VACATION_2026_SOURCE.split('\n').map(line => {
    const [surname, start, end, days] = line.split('|');
    return {
      surname,
      start,
      end,
      days: Number(days)
    };
  });
  const key = name => String(name || '').toLocaleLowerCase('ru-RU').replace(/ё/g, 'е').replace(/[^а-я]/g, '');
  const found = new Map(),
    missing = new Set();
  let duplicates = 0;
  for (const row of rows) {
    const matches = db.drivers.filter(d => key(String(d.surname || d.name || '').split(/\s+/)[0]) === key(row.surname));
    if (matches.length > 1) return alert('Несколько водителей с фамилией «' + row.surname + '». Уточните справочник перед импортом.');
    if (matches.length === 1) found.set(row.surname, matches[0]);else missing.add(row.surname);
    if ((db.vacationRequests || []).some(x => x.start === row.start && x.end === row.end && x.days === row.days && (matches.length === 1 && x.driverId === matches[0].id || x.source === 'vacation-2026-excel' && x.sourceSurname === row.surname))) duplicates++;
  }
  const total = rows.reduce((sum, x) => sum + x.days, 0);
  if (rows.length !== 25 || total !== 430) return alert('Контрольная сумма графика не совпала. Импорт отменён.');
  const add = rows.length - duplicates;
  if (!add) return alert('Все 25 периодов уже есть в графике. Повторная загрузка не нужна.');
  if (!confirm('Импорт графика отпусков 2026 из Excel:\nВодителей: 13; периодов: 25; дней: 430.\nНовых водителей: ' + missing.size + '; новых периодов: ' + add + '; уже есть: ' + duplicates + '.\n\nНовые периоды будут отмечены как «Утверждена» (план). Фактические даты останутся пустыми.\n\nПродолжить?')) return;
  let addedDrivers = 0,
    added = 0;
  for (const surname of missing) {
    const d = {
      id: uid(),
      name: surname,
      surname,
      vacationDays: 36
    };
    db.drivers.push(d);
    found.set(surname, d);
    addedDrivers++;
  }
  for (const row of rows) {
    const driver = found.get(row.surname);
    if (db.vacationRequests.some(x => x.driverId === driver.id && x.start === row.start && x.end === row.end && x.days === row.days)) continue;
    db.vacationRequests.push({
      id: uid(),
      driverId: driver.id,
      start: row.start,
      end: row.end,
      days: row.days,
      status: 'approved',
      source: 'vacation-2026-excel',
      sourceSurname: row.surname,
      createdAt: new Date().toISOString(),
      history: [{
        status: 'approved',
        at: new Date().toISOString(),
        note: 'Импорт планового графика из файла Отпуск 2026.xlsx'
      }]
    });
    added++;
  }
  $('vacationYear').value = '2026';
  $('vacationDriverFilter').value = '';
  persist();
  renderVacations();
  alert('Импорт выполнен. Новых водителей: ' + addedDrivers + '. Добавлено периодов: ' + added + '. Ранее существовавшие данные не удалялись.');
}
const VACATION_STATUS = {
  draft: 'Черновик',
  submitted: 'Подана',
  review: 'На согласовании',
  agreed: 'Согласована',
  proposed: 'Предложены другие даты',
  rejected: 'Отклонена',
  approved: 'Утверждена',
  leave: 'В отпуске',
  completed: 'Завершена',
  cancelled: 'Отменена'
};
function vacationEnd(start, days) {
  const d = new Date(start + 'T12:00:00');
  if (!start || !Number.isInteger(days) || days < 1 || Number.isNaN(d.getTime())) return '';
  d.setDate(d.getDate() + days - 1);
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
}
function vacationDate(s) {
  if (!s) return '—';
  const p = s.split('-');
  return p[2] + '.' + p[1] + '.' + p[0];
}
function vacationOverlap(a, b) {
  return a.start <= b.end && b.start <= a.end;
}
function vacationOptions(id, all) {
  const sel = $(id);
  if (!sel) return;
  const old = sel.value;
  sel.innerHTML = (all ? '<option value="">Все водители</option>' : '<option value="">Выберите водителя</option>') + db.drivers.map(d => '<option value="' + esc(d.id) + '">' + esc(d.name) + '</option>').join('');
  if (db.drivers.some(d => d.id === old)) sel.value = old;
}
function updateVacationPreview() {
  var _d$vacationDays3;
  const d = db.drivers.find(x => x.id === $('vacationApplicant').value),
    start = $('vacationFrom').value,
    days = Number($('vacationDays').value),
    end = vacationEnd(start, days),
    box = $('vacationPreview');
  if (!d || !end) {
    box.textContent = 'Укажите водителя, начало и число дней.';
    return;
  }
  const other = (db.vacationRequests || []).filter(x => {
    var _db$drivers$find;
    return x.driverId !== d.id && d.dept && ((_db$drivers$find = db.drivers.find(y => y.id === x.driverId)) === null || _db$drivers$find === void 0 ? void 0 : _db$drivers$find.dept) === d.dept && !['rejected', 'cancelled', 'draft'].includes(x.status) && vacationOverlap({
      start,
      end
    }, {
      start: x.start,
      end: x.end
    });
  });
  const already = (db.vacationRequests || []).filter(x => x.driverId === d.id && !['rejected', 'cancelled', 'draft'].includes(x.status) && x.start.slice(0, 4) === start.slice(0, 4)).reduce((sum, x) => sum + x.days, 0);
  box.textContent = 'Планируемое окончание: ' + vacationDate(end) + '. Норма: ' + ((_d$vacationDays3 = d.vacationDays) !== null && _d$vacationDays3 !== void 0 ? _d$vacationDays3 : 36) + ' дн.; заявлено: ' + already + ' дн.; после подачи: ' + (already + days) + ' дн. Совпадения: ' + (other.length ? other.map(x => {
    var _db$drivers$find2;
    return ((_db$drivers$find2 = db.drivers.find(y => y.id === x.driverId)) === null || _db$drivers$find2 === void 0 ? void 0 : _db$drivers$find2.name) || 'Водитель';
  }).join(', ') : 'нет') + '. ' + (!d.dept ? 'Подразделение не указано — проверка пересечений неполная. ' : '') + 'Даты пока рассчитаны без исключения праздничных дней.';
}
function saveVacationRequest(status) {
  const driverId = $('vacationApplicant').value,
    start = $('vacationFrom').value,
    days = Number($('vacationDays').value),
    end = vacationEnd(start, days);
  if (!driverId || !end || days > 366) return alert('Выберите водителя и корректные даты отпуска.');
  const applicant = db.drivers.find(d => d.id === driverId);
  const overlaps = (db.vacationRequests || []).filter(x => {
    var _db$drivers$find3;
    return x.driverId !== driverId && (applicant === null || applicant === void 0 ? void 0 : applicant.dept) && ((_db$drivers$find3 = db.drivers.find(d => d.id === x.driverId)) === null || _db$drivers$find3 === void 0 ? void 0 : _db$drivers$find3.dept) === applicant.dept && !['draft', 'rejected', 'cancelled'].includes(x.status) && vacationOverlap({
      start,
      end
    }, x);
  });
  if (!(applicant !== null && applicant !== void 0 && applicant.dept) && !confirm('У водителя не указано подразделение. Проверка пересечений неполная. Продолжить?')) return;
  if (overlaps.length && !confirm('В этом подразделении на эти даты есть другие заявки. Продолжить?')) return;
  db.vacationRequests.push({
    id: uid(),
    driverId,
    start,
    end,
    days,
    status,
    source: $('vacationSource').value,
    note: $('vacationNote').value.trim(),
    createdAt: new Date().toISOString(),
    history: [{
      status,
      at: new Date().toISOString()
    }]
  });
  $('vacationNote').value = '';
  persist();
  renderVacations();
}
function changeVacationStatus(id) {
  var _x$history;
  const x = db.vacationRequests.find(q => q.id === id);
  if (!x) return;
  const opts = ['draft', 'submitted', 'review', 'agreed', 'proposed', 'rejected', 'approved', 'leave', 'completed', 'cancelled'];
  const selection = prompt('Новый статус заявки:\\n' + opts.map((key, i) => i + 1 + ' — ' + VACATION_STATUS[key]).join('\\n'), String(opts.indexOf(x.status) + 1));
  if (selection === null) return;
  const i = Number(selection) - 1;
  if (!Number.isInteger(i) || i < 0 || i >= opts.length) return alert('Неверный статус.');
  if (!confirm('Изменить статус на «' + VACATION_STATUS[opts[i]] + '»?')) return;
  x.status = opts[i];
  ((_x$history = x.history) !== null && _x$history !== void 0 ? _x$history : x.history = []).push({
    status: x.status,
    at: new Date().toISOString()
  });
  persist();
}
function updateVacationActual(id) {
  var _x$history2;
  const x = db.vacationRequests.find(q => q.id === id);
  if (!x) return;
  const from = prompt('Фактическое начало (ГГГГ-ММ-ДД)', x.actualStart || x.start);
  if (from === null) return;
  const until = prompt('Фактическое окончание (ГГГГ-ММ-ДД), можно оставить пустым', x.actualEnd || '');
  if (until === null) return;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || until && !/^\d{4}-\d{2}-\d{2}$/.test(until) || until && until < from) return alert('Неверные фактические даты.');
  x.actualStart = from;
  x.actualEnd = until;
  ((_x$history2 = x.history) !== null && _x$history2 !== void 0 ? _x$history2 : x.history = []).push({
    actualStart: from,
    actualEnd: until,
    at: new Date().toISOString()
  });
  persist();
}
function isVacationHoliday(date) {
  const md = String(date).slice(5);
  return ['01-01', '01-02', '01-03', '01-04', '01-05', '01-06', '01-07', '01-08', '02-23', '03-08', '05-01', '05-09', '06-12', '11-04'].includes(md);
}
const vacationExpandedMonths = new Set();
function toggleVacationMonth(index) {
  if (vacationExpandedMonths.has(index)) vacationExpandedMonths.delete(index);else vacationExpandedMonths.add(index);
  renderVacations();
}
function renderVacationCalendar(year, filter) {
  const el = $('vacationCalendar');
  if (!el) return;
  const months = ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек'];
  const all = (db.vacationRequests || []).filter(x => !['rejected', 'cancelled', 'draft'].includes(x.status) && x.start && x.end && x.start <= year + '-12-31' && x.end >= year + '-01-01');
  const drivers = db.drivers.filter(d => (!filter || d.id === filter) && all.some(x => x.driverId === d.id)).sort((a, b) => {
    var _db$departments$find6, _db$departments$find7;
    return (((_db$departments$find6 = db.departments.find(z => z.id === a.dept)) === null || _db$departments$find6 === void 0 ? void 0 : _db$departments$find6.name) || 'Я Без подразделения').localeCompare(((_db$departments$find7 = db.departments.find(z => z.id === b.dept)) === null || _db$departments$find7 === void 0 ? void 0 : _db$departments$find7.name) || 'Я Без подразделения', 'ru') || a.name.localeCompare(b.name, 'ru');
  });
  const cols = months.reduce((n, m, i) => n + (vacationExpandedMonths.has(i) ? new Date(Number(year), i + 1, 0).getDate() : 1), 0);
  const headings = months.map((m, i) => '<th colspan="' + (vacationExpandedMonths.has(i) ? new Date(Number(year), i + 1, 0).getDate() : 1) + '" style="cursor:pointer;background:' + (vacationExpandedMonths.has(i) ? '#d6e8f7' : '#e9eff5') + '" onclick="toggleVacationMonth(' + i + ')" title="Нажмите, чтобы ' + (vacationExpandedMonths.has(i) ? 'свернуть' : 'раскрыть дни') + '">' + m + (vacationExpandedMonths.has(i) ? ' ▲' : ' ▼') + '</th>').join('');
  const dayHeader = months.map((m, i) => vacationExpandedMonths.has(i) ? Array.from({
    length: new Date(Number(year), i + 1, 0).getDate()
  }, (_, j) => {
    const date = year + '-' + String(i + 1).padStart(2, '0') + '-' + String(j + 1).padStart(2, '0');
    return '<th title="' + (isVacationHoliday(date) ? 'Нерабочий праздничный день' : '') + '" style="min-width:28px;text-align:center;' + (isVacationHoliday(date) ? 'background:#f9d5d5;color:#9e2222;' : '') + '">' + (j + 1) + '</th>';
  }).join('') : '<th></th>').join('');
  const rows = [];
  let currentDept = null;
  for (const d of drivers) {
    var _db$departments$find8;
    const dept = ((_db$departments$find8 = db.departments.find(z => z.id === d.dept)) === null || _db$departments$find8 === void 0 ? void 0 : _db$departments$find8.name) || 'Без подразделения';
    if (dept !== currentDept) {
      rows.push('<tr><td colspan="' + (cols + 2) + '" style="background:#e9eff5;font-weight:700;text-align:left;padding:8px">' + esc(dept) + '</td></tr>');
      currentDept = dept;
    }
    const mine = all.filter(x => x.driverId === d.id);
    const overlaps = x => Boolean(d.dept && all.some(y => {
      var _db$drivers$find4;
      return y.driverId !== d.id && ((_db$drivers$find4 = db.drivers.find(z => z.id === y.driverId)) === null || _db$drivers$find4 === void 0 ? void 0 : _db$drivers$find4.dept) === d.dept && vacationOverlap(x, y);
    }));
    const cells = months.map((m, i) => {
      const first = year + '-' + String(i + 1).padStart(2, '0') + '-01',
        last = year + '-' + String(i + 1).padStart(2, '0') + '-' + String(new Date(Number(year), i + 1, 0).getDate()).padStart(2, '0');
      const periods = mine.filter(x => x.start <= last && x.end >= first);
      if (vacationExpandedMonths.has(i)) {
        return Array.from({
          length: new Date(Number(year), i + 1, 0).getDate()
        }, (_, j) => {
          const date = year + '-' + String(i + 1).padStart(2, '0') + '-' + String(j + 1).padStart(2, '0');
          const active = periods.filter(x => x.start <= date && x.end >= date);
          const conflict = active.some(overlaps);
          const holiday = isVacationHoliday(date);
          return '<td title="' + esc((holiday ? 'Нерабочий праздничный день. ' : '') + active.map(x => vacationDate(x.start) + ' — ' + vacationDate(x.end)).join('; ')) + '" style="text-align:center;min-width:28px;border:1px solid #d7dfe7;background:' + (conflict ? '#ffe0b2' : active.length ? '#d6f0e1' : holiday ? '#f9d5d5' : 'transparent') + ';' + (holiday ? 'box-shadow:inset 0 -3px #c53030;' : '') + '">' + (conflict ? '⚠' : active.length ? '●' : holiday ? '★' : '') + '</td>';
        }).join('');
      }
      if (!periods.length) return '<td style="text-align:center;border:1px solid #d7dfe7">—</td>';
      const days = periods.reduce((n, x) => {
        const a = new Date(Math.max(Date.parse(x.start + 'T12:00:00Z'), Date.parse(first + 'T12:00:00Z'))),
          b = new Date(Math.min(Date.parse(x.end + 'T12:00:00Z'), Date.parse(last + 'T12:00:00Z')));
        return n + Math.round((b - a) / 86400000) + 1;
      }, 0);
      const conflict = periods.some(overlaps);
      return '<td title="' + esc(periods.map(x => vacationDate(x.start) + ' — ' + vacationDate(x.end)).join('; ')) + '" style="text-align:center;border:1px solid #d7dfe7;background:' + (conflict ? '#ffe0b2' : '#d6f0e1') + ';font-weight:600">' + days + (conflict ? ' ⚠' : '') + '</td>';
    });
    rows.push('<tr><td style="position:sticky;left:0;background:#fff;min-width:155px;border:1px solid #d7dfe7">' + esc(d.name) + '</td>' + cells.join('') + '<td style="text-align:center;font-weight:700;border:1px solid #d7dfe7">' + mine.reduce((n, x) => n + x.days, 0) + '</td></tr>');
  }
  const countAt = date => drivers.filter(d => all.some(x => x.driverId === d.id && x.start <= date && x.end >= date)).length;
  const totals = months.map((m, i) => {
    const first = year + '-' + String(i + 1).padStart(2, '0') + '-01';
    if (vacationExpandedMonths.has(i)) return Array.from({
      length: new Date(Number(year), i + 1, 0).getDate()
    }, (_, j) => {
      const date = year + '-' + String(i + 1).padStart(2, '0') + '-' + String(j + 1).padStart(2, '0');
      return '<td style="text-align:center;font-weight:700;border:1px solid #b8c9d8">' + countAt(date) + '</td>';
    }).join('');
    const unique = new Set(all.filter(x => x.start <= year + '-' + String(i + 1).padStart(2, '0') + '-' + String(new Date(Number(year), i + 1, 0).getDate()).padStart(2, '0') && x.end >= first && drivers.some(d => d.id === x.driverId)).map(x => x.driverId));
    return '<td title="Уникальных водителей с отпуском в этом месяце" style="text-align:center;font-weight:700;border:1px solid #b8c9d8">' + unique.size + '</td>';
  }).join('');
  const footer = '<tfoot><tr><td style="position:sticky;left:0;background:#dceaf4;z-index:7;font-weight:700;white-space:nowrap;border:1px solid #b8c9d8">Всего в отпуске</td>' + totals + '<td style="border:1px solid #b8c9d8;background:#dceaf4">—</td></tr></tfoot>';
  el.innerHTML = '<thead><tr><th rowspan="2" style="position:sticky;left:0;background:#e9eff5">Водитель</th>' + headings + '<th rowspan="2">Всего</th></tr><tr>' + dayHeader + '</tr></thead><tbody>' + (rows.join('') || '<tr><td colspan="' + (cols + 2) + '">Нет отпусков за выбранный год</td></tr>') + '</tbody>' + footer;
  $('vacationCalendarTotals').textContent = 'Водителей: ' + drivers.length + '. Периодов: ' + all.filter(x => !filter || x.driverId === filter).length + '. Зелёный — отпуск; оранжевый — пересечение; красный — праздничный день (красная черта сохраняется и в отпуске). Нажмите на месяц для просмотра дней.';
}
function renderVacations() {
  if (!$('vacationRows')) return;
  vacationOptions('vacationApplicant', false);
  vacationOptions('vacationDriverFilter', true);
  const year = $('vacationYear').value || String(new Date().getFullYear()),
    filter = $('vacationDriverFilter').value;
  const list = (db.vacationRequests || []).filter(x => x.start.slice(0, 4) === year && (!filter || filter === x.driverId)).sort((a, b) => a.start.localeCompare(b.start));
  $('vacationRows').innerHTML = list.map(x => {
    var _db$drivers$find5;
    const name = ((_db$drivers$find5 = db.drivers.find(d => d.id === x.driverId)) === null || _db$drivers$find5 === void 0 ? void 0 : _db$drivers$find5.name) || 'Водитель удалён';
    const currentDriver = db.drivers.find(d => d.id === x.driverId);
    const overlap = (db.vacationRequests || []).filter(y => {
      var _db$drivers$find6;
      return y.id !== x.id && y.driverId !== x.driverId && (currentDriver === null || currentDriver === void 0 ? void 0 : currentDriver.dept) && ((_db$drivers$find6 = db.drivers.find(d => d.id === y.driverId)) === null || _db$drivers$find6 === void 0 ? void 0 : _db$drivers$find6.dept) === currentDriver.dept && !['draft', 'rejected', 'cancelled'].includes(y.status) && vacationOverlap(x, y);
    });
    return '<tr><td>' + esc(name) + '</td><td>' + vacationDate(x.start) + '–' + vacationDate(x.end) + (x.actualStart ? '<div class="muted">Факт: ' + vacationDate(x.actualStart) + '–' + vacationDate(x.actualEnd) + '</div>' : '') + (overlap.length ? '<div class="warn">Совпадение: ' + esc(overlap.map(y => {
      var _db$drivers$find7;
      return ((_db$drivers$find7 = db.drivers.find(d => d.id === y.driverId)) === null || _db$drivers$find7 === void 0 ? void 0 : _db$drivers$find7.name) || 'Водитель';
    }).join(', ')) + '</div>' : '') + '</td><td>' + x.days + '</td><td>' + esc(VACATION_STATUS[x.status] || x.status) + '</td><td><button type="button" class="secondary" onclick="changeVacationStatus(\'' + esc(x.id) + '\')">Статус</button><button type="button" class="secondary" onclick="updateVacationActual(\'' + esc(x.id) + '\')">Факт</button></td></tr>';
  }).join('') || '<tr><td colspan="5">Заявок пока нет</td></tr>';
  $('vacationTotals').textContent = 'Заявок за ' + year + ': ' + list.length + '. Дней по заявкам: ' + list.reduce((a, x) => a + x.days, 0) + '.';
  renderVacationCalendar(year, filter);
  updateVacationPreview();
}
function tab(name) {
  if (name === 'driver') {
    showDriverJournal();
    return;
  }
  ['driver', 'driverJournal', 'manager', 'settings', 'managerDetail', 'entryEdit', 'appSettings', 'documents', 'obdPanel', 'vacations'].forEach(x => $(x).classList.toggle('hidden', x !== name));
  if (location.hash === '#driver') history.replaceState(null, '', location.pathname + location.search);
  refresh();
  window.scrollTo(0, 0);
}
function assignCarToDriver() {
  var _d$carIds;
  const d = db.drivers.find(x => x.id === $('assignDriver').value),
    carId = $('assignCar').value;
  if (!d || !db.cars.some(c => c.id === carId)) return alert('Выберите водителя и автомобиль');
  (_d$carIds = d.carIds) !== null && _d$carIds !== void 0 ? _d$carIds : d.carIds = [];
  if (!d.carIds.includes(carId)) d.carIds.push(carId);
  if (!d.defaultCarId) d.defaultCarId = carId;
  persist();
}
function removeAssignment(driverId, carId) {
  const d = db.drivers.find(x => x.id === driverId);
  if (!d) return;
  d.carIds = (d.carIds || []).filter(id => id !== carId);
  if (d.defaultCarId === carId) d.defaultCarId = d.carIds[0] || null;
  persist();
}
function makeDefault(driverId, carId) {
  const d = db.drivers.find(x => x.id === driverId);
  if (!d || !(d.carIds || []).includes(carId)) return;
  d.defaultCarId = carId;
  persist();
}
function renderAssignments() {
  const selected = $('assignDriver').value,
    d = db.drivers.find(x => x.id === selected);
  $('assignments').innerHTML = !d ? '<p class="muted">Выберите водителя для просмотра закреплений.</p>' : (d.carIds || []).map(id => {
    const c = db.cars.find(x => x.id === id);
    if (!c) return '';
    return `<div style="padding:8px;border-bottom:1px solid #ddd">${esc(c.plate)} · ${esc(c.model)} ${d.defaultCarId === id ? '<strong>— по умолчанию</strong>' : `<button class="secondary" onclick="makeDefault('${d.id}','${id}')">По умолчанию</button>`} <button class="danger" onclick="removeAssignment('${d.id}','${id}')">Убрать</button></div>`;
  }).join('') || '<p class="muted">Закреплений пока нет.</p>';
}
function applyDefaultCar() {
  const d = db.drivers.find(x => x.id === $('driverId').value);
  if (d !== null && d !== void 0 && d.defaultCarId && db.cars.some(c => c.id === d.defaultCarId)) $('vehicle').value = d.defaultCarId;
  preview();
  updateSheetPickerLabels();
}
function newSheet() {
  $('sheet').value = '';
  $('odoEnd').value = '';
  $('km').value = '';
  $('fuel').value = '';
  $('sheetPhoto').value = '';
  $('photoChecked').checked = false;
  $('photoPreview').classList.add('hidden');
  applyDefaultCar();
  $('entryMessage').textContent = 'Новая путёвка: выберите автомобиль и укажите новый номер.';
  $('sheet').focus();
}
function addDept() {
  let name = $('newDept').value.trim();
  if (!name) return alert('Укажите подразделение');
  db.departments.push({
    id: uid(),
    name
  });
  $('newDept').value = '';
  persist();
}
function importVacation2026Drivers() {
  const names = ['Киселев', 'Шпаков', 'Бахметьев', 'Винник', 'Данилюк', 'Дунаев', 'Илюхин', 'Карнацкий', 'Ломов', 'Мальцев', 'Богурцев', 'Каминик', 'Кулеш'];
  const norm = v => String(v || '').trim().toLocaleLowerCase('ru-RU').replace(/ё/g, 'е').replace(/[^а-я]/g, '');
  const existing = new Set(db.drivers.map(d => norm(String(d.name || '').split(/\s+/)[0])));
  const missing = names.filter(name => !existing.has(norm(name)));
  if (!missing.length) return alert('Все 13 водителей из графика 2026 уже есть в справочнике.');
  if (!confirm('Добавить ' + missing.length + ' водителей из графика 2026?\\n\\n' + missing.join(', ') + '\\n\\nДля новых водителей норма отпуска — 36 календарных дней.')) return;
  for (const name of missing) db.drivers.push({
    id: uid(),
    name,
    vacationDays: 36
  });
  persist();
  alert('Добавлено водителей: ' + missing.length + '. Пропущено уже имеющихся: ' + (names.length - missing.length) + '.');
}
let driverCardCurrentId = null;
function closeDriverCard() {
  driverCardCurrentId = null;
  $('driverCard').classList.add('hidden');
}
function openDriverCard(id) {
  var _ref2, _d$surname, _ref3, _d$firstName, _d$patronymic, _docs$license, _docs$license2, _docs$license3, _docs$license4, _d$vacationDays4;
  const d = db.drivers.find(x => x.id === id);
  if (!d) return;
  driverCardCurrentId = id;
  $('driverCardTitle').textContent = 'Карточка: ' + d.name;
  const legacyParts = String(d.name || '').trim().split(/\s+/);
  $('driverCardSurname').value = (_ref2 = (_d$surname = d.surname) !== null && _d$surname !== void 0 ? _d$surname : legacyParts[0]) !== null && _ref2 !== void 0 ? _ref2 : '';
  $('driverCardFirstName').value = (_ref3 = (_d$firstName = d.firstName) !== null && _d$firstName !== void 0 ? _d$firstName : legacyParts[1]) !== null && _ref3 !== void 0 ? _ref3 : '';
  $('driverCardPatronymic').value = (_d$patronymic = d.patronymic) !== null && _d$patronymic !== void 0 ? _d$patronymic : legacyParts.slice(2).join(' ');
  $('driverCardBirthday').value = d.birthday || '';
  $('driverCardPhone').value = d.phone || '';
  $('driverCardHomeAddress').value = d.homeAddress || '';
  const docs = d.documents || {};
  $('driverLicenseNumber').value = ((_docs$license = docs.license) === null || _docs$license === void 0 ? void 0 : _docs$license.number) || '';
  $('driverLicenseIssued').value = ((_docs$license2 = docs.license) === null || _docs$license2 === void 0 ? void 0 : _docs$license2.issued) || '';
  $('driverLicenseExpires').value = ((_docs$license3 = docs.license) === null || _docs$license3 === void 0 ? void 0 : _docs$license3.expires) || '';
  $('driverLicenseCategories').value = ((_docs$license4 = docs.license) === null || _docs$license4 === void 0 ? void 0 : _docs$license4.categories) || '';
  $('driverSnils').value = docs.snils || '';
  $('driverCardDocuments').open = false;
  $('driverCardVacationDays').value = (_d$vacationDays4 = d.vacationDays) !== null && _d$vacationDays4 !== void 0 ? _d$vacationDays4 : 36;
  $('driverCardStatus').value = d.status === 'dismissed' ? 'dismissed' : 'active';
  $('driverCardDept').innerHTML = '<option value="">Не указано</option>' + db.departments.map(x => '<option value="' + esc(x.id) + '">' + esc(x.name) + '</option>').join('');
  $('driverCardDept').value = d.dept || '';
  const linkedIds = new Set(d.carIds || []);
  if (d.defaultCarId) linkedIds.add(d.defaultCarId);
  $('driverCardDefaultCar').innerHTML = '<option value="">Не назначен</option>' + db.cars.filter(c => linkedIds.has(c.id)).map(c => '<option value="' + esc(c.id) + '">' + esc(c.plate) + '</option>').join('');
  $('driverCardDefaultCar').value = d.defaultCarId && linkedIds.has(d.defaultCarId) ? d.defaultCarId : '';
  $('driverCard').classList.remove('hidden');
  $('driverCard').scrollIntoView({
    block: 'nearest'
  });
}
function saveDriverCard() {
  var _d$documents, _db13, _db13$editLog;
  const d = db.drivers.find(x => x.id === driverCardCurrentId);
  if (!d) return;
  const surname = $('driverCardSurname').value.trim();
  const firstName = $('driverCardFirstName').value.trim();
  const patronymic = $('driverCardPatronymic').value.trim();
  const birthday = $('driverCardBirthday').value;
  const phone = $('driverCardPhone').value.trim();
  const homeAddress = $('driverCardHomeAddress').value.trim();
  const name = [surname, firstName, patronymic].filter(Boolean).join(' ');
  const raw = $('driverCardVacationDays').value.trim(),
    days = Number(raw);
  if (!surname) return alert('Укажите фамилию.');
  if (birthday && !/^\d{4}-\d{2}-\d{2}$/.test(birthday)) return alert('Проверьте дату рождения.');
  if (!raw || !Number.isInteger(days) || days < 0 || days > 366) return alert('Неверное количество дней отпуска.');
  if (db.drivers.some(x => x.id !== d.id && x.name.trim().toLowerCase() === name.toLowerCase())) return alert('Водитель с таким ФИО уже существует.');
  const primary = $('driverCardDefaultCar').value || null;
  const documents = {
    ...((_d$documents = d.documents) !== null && _d$documents !== void 0 && _d$documents.passport ? {
      passport: d.documents.passport
    } : {}),
    license: {
      number: $('driverLicenseNumber').value.trim(),
      issued: $('driverLicenseIssued').value,
      expires: $('driverLicenseExpires').value,
      categories: $('driverLicenseCategories').value.trim()
    },
    snils: $('driverSnils').value.trim()
  };
  if (documents.license.issued && documents.license.expires && documents.license.expires < documents.license.issued) return alert('Дата окончания водительского удостоверения раньше даты выдачи.');
  const previous = {
    ...d,
    carIds: [...(d.carIds || [])]
  };
  delete previous.documents;
  Object.assign(d, {
    name,
    surname,
    firstName,
    patronymic,
    birthday,
    phone,
    homeAddress,
    dept: $('driverCardDept').value || null,
    vacationDays: days,
    status: $('driverCardStatus').value,
    defaultCarId: primary,
    documents
  });
  ((_db13$editLog = (_db13 = db).editLog) !== null && _db13$editLog !== void 0 ? _db13$editLog : _db13.editLog = []).push({
    time: new Date().toISOString(),
    action: 'edit_driver',
    driverId: d.id,
    previous
  });
  persist();
  closeDriverCard();
}
function deleteDuplicateDriver(id) {
  var _db14, _db14$editLog;
  const driver = db.drivers.find(d => d.id === id);
  if (!driver) return;
  const entries = db.entries.filter(e => e.driverId === id);
  const vacationRefs = [...(db.vacations || []), ...(db.vacationSchedules || [])].filter(v => v.driverId === id);
  const candidates = db.drivers.filter(d => d.id !== id);
  if (!candidates.length && (entries.length || vacationRefs.length)) return alert('Нельзя удалить единственного водителя со связанными документами.');
  let target = null;
  if (entries.length || vacationRefs.length) {
    const list = candidates.map((d, i) => i + 1 + '. ' + d.name).join('\n');
    const answer = prompt('У водителя «' + driver.name + '» есть документы (' + entries.length + ' путёвок).\nДля безопасного удаления выберите номер водителя, которому перенести документы:\n\n' + list);
    if (answer === null) return;
    const number = Number(answer.trim());
    if (!Number.isInteger(number) || number < 1 || number > candidates.length) return alert('Неверный номер водителя. Ничего не изменено.');
    target = candidates[number - 1];
  }
  const question = target ? 'Объединить «' + driver.name + '» с «' + target.name + '»?\nПутёвок для переноса: ' + entries.length + '.\nЗакрепления автомобилей будут объединены. Запись «' + driver.name + '» удалится.' : 'Удалить водителя «' + driver.name + '»?\nСвязанных путёвок нет.';
  if (!confirm(question)) return;
  if (target) {
    for (const e of entries) e.driverId = target.id;
    for (const v of [...(db.vacations || []), ...(db.vacationSchedules || [])]) if (v.driverId === id) v.driverId = target.id;
    target.carIds = [...new Set([...(target.carIds || []), ...(driver.carIds || [])])];
    if (!target.defaultCarId) target.defaultCarId = driver.defaultCarId || target.carIds[0] || null;
  }
  ((_db14$editLog = (_db14 = db).editLog) !== null && _db14$editLog !== void 0 ? _db14$editLog : _db14.editLog = []).push({
    time: new Date().toISOString(),
    action: target ? 'merge_driver' : 'delete_driver',
    deletedDriver: {
      ...driver
    },
    targetDriverId: (target === null || target === void 0 ? void 0 : target.id) || null,
    affectedWaybills: entries.length
  });
  db.drivers = db.drivers.filter(d => d.id !== id);
  persist();
  alert(target ? 'Водители объединены. Путёвки сохранены.' : 'Водитель удалён.');
}
function setDriverVacationDays(id, value) {
  const driver = db.drivers.find(d => d.id === id),
    days = Number(value);
  if (!driver) return;
  if (value.trim() === '' || !Number.isInteger(days) || days < 0 || days > 366) {
    alert('Укажите целое число дней от 0 до 366.');
    renderDirectoryTables();
    return;
  }
  driver.vacationDays = days;
  persist();
}
function addDriver() {
  let name = $('newDriver').value.trim();
  if (!name) return alert('Укажите ФИО');
  const days = Number($('newDriverVacationDays').value);
  if ($('newDriverVacationDays').value.trim() === '' || !Number.isInteger(days) || days < 0 || days > 366) return alert('Укажите целое число дней отпуска от 0 до 366.');
  const id = uid();
  db.drivers.push({
    id,
    name,
    vacationDays: days
  });
  $('newDriver').value = '';
  $('newDriverVacationDays').value = '36';
  persist();
  $('driverId').value = id;
  $('assignDriver').value = id;
  renderAssignments();
  $('directoryMessage').textContent = 'Водитель «' + name + '» добавлен и доступен в путёвке.';
}
function validNorm(s, w) {
  return Number.isFinite(+s) && Number.isFinite(+w) && +s > 0 && +w > 0;
}
function addCar() {
  var _db$departments$, _document$querySelect;
  const plate = $('newPlate').value.trim().toUpperCase();
  const model = $('newModel').value.trim();
  if (!plate) return alert('Укажите госномер автомобиля. Остальное можно заполнить позднее.');
  if (db.cars.some(c => c.plate.toUpperCase() === plate)) return alert('Такой госномер уже есть.');
  const dept = $('newCarDept').value || ((_db$departments$ = db.departments[0]) === null || _db$departments$ === void 0 ? void 0 : _db$departments$.id) || null;
  if (!dept) return alert('Сначала добавьте подразделение.');
  const odoText = $('newOdo').value.trim(),
    fuelText = $('newBalance').value.trim();
  if (odoText !== '' && (!Number.isSafeInteger(Number(odoText)) || Number(odoText) < 0)) return alert('Проверьте исходный одометр.');
  if (fuelText !== '' && (!Number.isFinite(Number(fuelText)) || Number(fuelText) < 0)) return alert('Проверьте исходный остаток топлива.');
  const summer = $('newSummer').value.trim(),
    winter = $('newWinter').value.trim();
  if ((summer || winter) && !validNorm(summer, winter)) return alert('Если задаёте нормы, укажите положительные летнюю и зимнюю нормы.');
  if ((summer || winter) && !$('newFrom').value) return alert('Укажите дату начала действия норм.');
  const norms = summer && winter ? [{
    from: $('newFrom').value,
    summer: Number(summer),
    winter: Number(winter),
    order: $('newOrder').value.trim()
  }] : [];
  const id = uid();
  db.cars.push({
    id,
    plate,
    model,
    dept,
    initialOdo: odoText === '' ? null : Number(odoText),
    initialFuel: fuelText === '' ? null : Number(fuelText),
    norms
  });
  persist();
  $('vehicle').value = id;
  $('assignCar').value = id;
  preview();
  (_document$querySelect = document.querySelector('#dir-cars .directory-edit')) === null || _document$querySelect === void 0 || _document$querySelect.removeAttribute('open');
  selectedCarJournalId = id;
  openCarCard(id);
  openCarTab('docs');
  $('directoryMessage').textContent = 'Автомобиль ' + plate + ' создан. Можно заполнить документы. Для путевых листов позже укажите одометр, остаток топлива и нормы ГСМ.';
}
function addNorm() {
  var _c$norms;
  const c = db.cars.find(x => x.id === $('normCar').value),
    from = $('normFrom').value;
  if (!c || !from || !validNorm($('normSummer').value, $('normWinter').value) || !$('normOrder').value.trim()) return alert('Укажите автомобиль, дату, обе нормы и приказ');
  if ((c.norms || []).some(n => n.from === from)) return alert('На эту дату версия уже существует');
  if (db.entries.some(e => e.carId === c.id && e.date >= from && e.status === 'approved')) return alert('Есть утверждённые записи с этой даты. Изменение требует отдельной процедуры пересчёта');
  ((_c$norms = c.norms) !== null && _c$norms !== void 0 ? _c$norms : c.norms = []).push({
    from,
    summer: num($('normSummer').value),
    winter: num($('normWinter').value),
    order: $('normOrder').value.trim()
  });
  c.norms.sort((a, b) => a.from.localeCompare(b.from));
  persist();
}
const ORDER_CARS_2021 = [['Х493АА', 'УАЗ', '315195 (Хантер)'], ['Х471АА', 'УАЗ', '315195 (Хантер)'], ['О971НУ', 'Лада', '212140 (Нива)'], ['А985ВС', 'Hyundai', 'Grand Starex'], ['Х410АА', 'УАЗ', '315195 (Хантер)'], ['О560НУ', 'Лада', '212140 (Нива)'], ['С549ЕС', 'УАЗ', 'Патриот'], ['А009МР', 'Лада', 'Гранта'], ['А127АА', 'Fiat', 'Ducato'], ['А119АА', 'Fiat', 'Ducato'], ['О907НУ', 'Лада', '212140 (Нива)'], ['О903НУ', 'Лада', '212140 (Нива)']];
function importOrderCars2021() {
  var _db15, _db15$makes, _db16, _db16$models;
  const norm = v => String(v || '').toUpperCase().replace(/[^А-ЯA-Z0-9]/g, '').replace(/[A-Z]/g, ch => ({
    A: 'А',
    B: 'В',
    C: 'С',
    E: 'Е',
    H: 'Н',
    K: 'К',
    M: 'М',
    O: 'О',
    P: 'Р',
    T: 'Т',
    X: 'Х',
    Y: 'У'
  })[ch] || ch).replace(/125(?:RUS)?$/, '');
  const missing = ORDER_CARS_2021.filter(([plate]) => !db.cars.some(c => norm(c.plate) === norm(plate)));
  if (!missing.length) return alert('Все 12 автомобилей уже есть в справочнике. Дубликаты не созданы.');
  if (!confirm('Добавить ' + missing.length + ' отсутствующих автомобилей, а также их производителей и модели? Существующие машины, путёвки и нормы не изменятся. Подразделение и начальные показания останутся пустыми.')) return;
  (_db15$makes = (_db15 = db).makes) !== null && _db15$makes !== void 0 ? _db15$makes : _db15.makes = [];
  (_db16$models = (_db16 = db).models) !== null && _db16$models !== void 0 ? _db16$models : _db16.models = [];
  let makeCount = 0,
    modelCount = 0;
  for (const [plate, makeName, modelName] of missing) {
    let make = db.makes.find(x => x.name.toLocaleLowerCase('ru') === makeName.toLocaleLowerCase('ru'));
    if (!make) {
      make = {
        id: uid(),
        name: makeName,
        country: ''
      };
      db.makes.push(make);
      makeCount++;
    }
    let model = db.models.find(x => x.makeId === make.id && x.name.toLocaleLowerCase('ru') === modelName.toLocaleLowerCase('ru'));
    if (!model) {
      model = {
        id: uid(),
        makeId: make.id,
        name: modelName,
        factoryIndex: '',
        kind: '',
        status: 'Требует сверки с приказом',
        source: 'Список автомобилей из обсуждения приказа'
      };
      db.models.push(model);
      modelCount++;
    }
    db.cars.push({
      id: uid(),
      plate: plate + ' 125 RUS',
      model: modelName,
      makeId: make.id,
      modelId: model.id,
      dept: null,
      initialOdo: null,
      initialFuel: null,
      norms: []
    });
  }
  persist();
  openDirectory('cars');
  alert('Добавлено автомобилей: ' + missing.length + '. Производителей: ' + makeCount + ', моделей: ' + modelCount + '. Сверьте марки и модели с оригиналом приказа перед эксплуатацией.');
}
const SUMMER_NORMS_2021 = [["Х493АА", 17.2], ["Х471АА", 17.2], ["О971НУ", 13.6], ["А985ВС", 18.2], ["Х410АА", 17.9], ["О560НУ", 13.6], ["С549ЕС", 20.8], ["А009МР", 10.5], ["А127АА", 17.2], ["А119АА", 17.2], ["О907НУ", 13.6], ["О903НУ", 13.6]];
function importSummerNorms2021() {
  const normPlate = v => String(v || '').toUpperCase().replace(/[^А-ЯA-Z0-9]/g, '').replace(/[A-Z]/g, ch => ({
    A: 'А',
    B: 'В',
    C: 'С',
    E: 'Е',
    H: 'Н',
    K: 'К',
    M: 'М',
    O: 'О',
    P: 'Р',
    T: 'Т',
    X: 'Х',
    Y: 'У'
  })[ch] || ch).replace(/125(?:RUS)?$/, '');
  const matches = [],
    missing = [],
    existing = [];
  for (const [plate, summer] of SUMMER_NORMS_2021) {
    const car = db.cars.find(c => normPlate(c.plate) === normPlate(plate));
    if (!car) {
      missing.push(plate);
      continue;
    }
    if ((car.norms || []).some(n => n.from === '2021-05-01')) {
      existing.push(plate);
      continue;
    }
    matches.push({
      car,
      plate,
      summer
    });
  }
  if (!matches.length) return alert('Новых совпадений нет. Не найдены: ' + (missing.join(', ') || 'нет') + '. Уже есть нормы на эту дату: ' + (existing.join(', ') || 'нет'));
  if (!confirm('Занести ' + matches.length + ' летних норм с 01.05.2021? Зимние значения останутся незаполненными. Уже существующие нормы не изменятся.')) return;
  for (const {
    car,
    summer
  } of matches) {
    var _car$norms;
    ((_car$norms = car.norms) !== null && _car$norms !== void 0 ? _car$norms : car.norms = []).push({
      from: '2021-05-01',
      summer,
      winter: null,
      order: 'Приказ КГБУЗ ВП №9 о летних нормах с 01.05.2021 (номер не указан)',
      source: 'Скан приказа, предоставленный пользователем'
    });
    car.norms.sort((a, b) => a.from.localeCompare(b.from));
  }
  persist();
  alert('Добавлено: ' + matches.length + '. Нет автомобиля в справочнике: ' + (missing.join(', ') || 'нет') + '. Уже было: ' + (existing.join(', ') || 'нет') + '.');
}
function renderNorms() {
  const c = db.cars.find(x => x.id === $('normCar').value);
  $('normHistory').innerHTML = c ? '<h3>История норм: ' + esc(c.plate) + '</h3><table><tr><th>С даты</th><th>Лето</th><th>Зима</th><th>Приказ</th></tr>' + (c.norms || []).map(n => {
    var _n$winter;
    return `<tr><td>${esc(n.from)}</td><td>${n.summer}</td><td>${(_n$winter = n.winter) !== null && _n$winter !== void 0 ? _n$winter : '—'}</td><td>${esc(n.order)}</td></tr>`;
  }).join('') + '</table>' : '';
}
function season(date) {
  const md = date.slice(5),
    a = db.winterStart,
    b = db.winterEnd;
  return a <= b ? md >= a && md <= b : md >= a || md <= b;
}
function norm(car, date) {
  const n = (car.norms || []).filter(n => n.from <= date).sort((a, b) => b.from.localeCompare(a.from))[0];
  return n ? season(date) ? Number.isFinite(n.winter) ? n.winter : null : n.summer : null;
}
function isClosedEntry(e) {
  return !!e && (e.status === 'closed' || e.status === 'approved' || e.status === 'historical' || e.historical === true);
}
function waybillStatus(e) {
  return isClosedEntry(e) ? 'Закрыта' : 'Добавлена';
}
function lastVehicleEntry(carId) {
  return db.entries.filter(e => e.carId === carId && isClosedEntry(e)).sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || '').localeCompare(a.createdAt || ''))[0] || null;
}
function startingValues(car) {
  if (!car) return {
    odo: null,
    fuel: null
  };
  const prev = lastVehicleEntry(car.id),
    cloudOpening = GarageCloud.opening(car.id, prev);
  if (cloudOpening) return cloudOpening;
  return {
    odo: prev ? Number.isFinite(prev.odoEnd) ? prev.odoEnd : null : Number.isFinite(car.initialOdo) ? car.initialOdo : null,
    fuel: prev ? Number.isFinite(prev.fuelEnd) ? prev.fuelEnd : null : Number.isFinite(car.initialFuel) ? car.initialFuel : null
  };
}
let activeCarId = null;
function preview() {
  var _initial$odo;
  updateSheetPickerLabels();
  const car = db.cars.find(c => c.id === $('vehicle').value),
    date = $('date').value;
  if (activeCarId !== $('vehicle').value) {
    activeCarId = $('vehicle').value;
    $('odoEnd').value = '';
    $('km').value = '';
  }
  const initial = startingValues(car);
  $('odoStart').value = (_initial$odo = initial.odo) !== null && _initial$odo !== void 0 ? _initial$odo : '';
  $('fuelStart').value = initial.fuel === null ? '' : initial.fuel.toFixed(4);
  const kmText = $('km').value,
    fuelText = $('fuel').value,
    n = car && date ? norm(car, date) : null;
  const validKm = kmText !== '' && Number.isInteger(+kmText) && +kmText >= 0;
  const validFuel = Number.isFinite(+(fuelText === '' ? 0 : fuelText)) && +(fuelText === '' ? 0 : fuelText) >= 0;
  const used = validKm && n !== null ? round(+kmText * n / 100) : null;
  const ending = used !== null && initial.fuel !== null && validFuel ? round(initial.fuel + +fuelText - used) : null;
  $('fuelUsed').value = used === null ? '' : used.toFixed(4);
  $('fuelEnd').value = ending === null ? '' : ending.toFixed(4);
  $('preview').textContent = !car ? 'Выберите автомобиль' : initial.odo === null || initial.fuel === null ? 'Для автомобиля нет исходных данных. Укажите одометр и остаток в справочнике при добавлении машины; для старых записей требуется перенос данных.' : n === null ? 'Для даты нет действующей нормы' : ending !== null && ending < 0 ? 'Внимание: расчётный остаток топлива отрицательный. Проверьте данные.' : `Норма ${n} л/100 км (${season(date) ? 'зима' : 'лето'}). Остаток расчётный, не измеренный.`;
}
function changeOdo() {
  const start = Number($('odoStart').value),
    value = $('odoEnd').value;
  if ($('odoStart').value !== '' && value !== '' && Number.isInteger(+value) && +value >= start) {
    $('km').value = String(+value - start);
  } else $('km').value = '';
  preview();
}
function changeKm() {
  const start = $('odoStart').value,
    value = $('km').value;
  if (start !== '' && value !== '' && Number.isInteger(+value) && +value >= 0) {
    $('odoEnd').value = String(+start + +value);
  } else $('odoEnd').value = '';
  preview();
}
['vehicle', 'date'].forEach(id => document.addEventListener('change', e => {
  if (e.target.id === id) {
    if (id === 'date') $('year').value = e.target.value.slice(0, 4);
    preview();
  }
}));
async function confirmCloseNewWaybill() {
  if (confirm('Сохранить изменения и закрыть путевой лист?')) saveEntry(true);
}
async function saveEntry(close = false) {
  const date = $('date').value,
    carId = $('vehicle').value,
    driverId = $('driverId').value,
    year = Number(date.slice(0, 4)),
    sheet = $('sheet').value.trim();
  const car = db.cars.find(c => c.id === carId),
    odoText = $('odoEnd').value.trim(),
    kmText = $('km').value.trim(),
    fuelText = $('fuel').value.trim();
  const errors = [];
  if (!date) errors.push('Не указана дата путевого листа.');else if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isInteger(year)) errors.push('Неверная дата путевого листа.');
  if (!car) errors.push('Не выбран автомобиль.');
  if (!db.drivers.some(d => d.id === driverId)) errors.push('Не выбран водитель.');
  if (!sheet) errors.push('Не указан номер путевого листа.');else if (!/^\d+$/.test(sheet)) errors.push('Номер путевого листа должен состоять из цифр.');
  if (errors.length) return alert('Проверьте поля:\n' + errors.map(x => '• ' + x).join('\n'));
  if (db.entries.some(e => e.year === year && e.sheet === sheet)) return alert('Номер путёвки уже используется в этом году.');
  const read = (t, integer) => t === '' ? null : (integer ? Number.isSafeInteger(+t) && +t >= 0 : Number.isFinite(+t) && +t >= 0) ? +t : NaN;
  const odo = read(odoText, true),
    km = read(kmText, true),
    fuel = read(fuelText, false);
  if ([odo, km, fuel].some(Number.isNaN)) return alert('Укажите корректные неотрицательные показания.');
  const start = startingValues(car);
  let used = null,
    balance = null,
    n = null;
  if (close) {
    if (start.odo === null || start.fuel === null || odo === null || km === null) return alert('Для закрытия нужны начальные показания, конечный одометр и пробег.');
    if (odo !== start.odo + km) return alert('Конечный одометр должен быть равен начальному плюс пробег.');
    if (db.entries.some(e => e.carId === carId && isClosedEntry(e) && e.date > date)) return alert('Есть более поздняя закрытая путёвка.');
    if (db.entries.some(e => e.carId === carId && !isClosedEntry(e) && e.date < date)) return alert('Сначала закройте более раннюю добавленную путёвку.');
    n = norm(car, date);
    if (n === null) return alert('На выбранную дату отсутствует норма ГСМ.');
    used = round(km * n / 100);
    balance = round(start.fuel + (fuel !== null && fuel !== void 0 ? fuel : 0) - used);
    if (balance < 0) return alert('Отрицательный расчётный остаток топлива.');
  }
  let photoId = null;
  if (entryMode === 'photo') {
    var _$$files;
    const file = (_$$files = $('sheetPhoto').files) === null || _$$files === void 0 ? void 0 : _$$files[0];
    if (close && !file) return alert('Выберите фото путевого листа.');
    if (close && !$('photoChecked').checked) return alert('Подтвердите проверку фотографии.');
    if (file) try {
      photoId = uid();
      await storePhoto(photoId, file);
    } catch (err) {
      return alert('Не удалось сохранить фотографию: ' + err.message);
    }
  }
  const now = new Date().toISOString(),
    newEntryId = uid();
  db.entries.push({
    id: newEntryId,
    date,
    carId,
    driverId,
    year,
    sheet,
    odoStart: start.odo,
    odoEnd: odo,
    km,
    fuelStart: start.fuel,
    fuel,
    fuelEnd: balance,
    rate: n,
    consumption: used,
    photoId,
    status: close ? 'closed' : 'added',
    createdAt: now,
    closedAt: close ? now : null
  });
  persist();
  $('odoEnd').value = '';
  $('km').value = '';
  $('fuel').value = '0';
  $('sheet').value = '';
  $('sheetPhoto').value = '';
  $('photoChecked').checked = false;
  $('photoPreview').classList.add('hidden');
  preview();
  $('entryMessage').textContent = close ? 'Путёвка закрыта.' : 'Путёвка добавлена без расчёта пробега и топлива.';
  showSavedWaybillPreview(newEntryId);
}
function closeStoredEntry(id) {
  var _db17, _db17$editLog;
  const e = db.entries.find(x => x.id === id);
  if (!e || isClosedEntry(e)) return;
  const car = db.cars.find(c => c.id === e.carId);
  if (!car) return alert('Автомобиль не найден.');
  if (!e.driverId || !db.drivers.some(d => d.id === e.driverId) || !/^[0-9]+$/.test(e.sheet || '')) return alert('Укажите водителя и номер путёвки.');
  if (db.entries.some(x => x.id !== id && x.year === e.year && x.sheet === e.sheet)) return alert('Повторяется номер путёвки.');
  if (db.entries.some(x => x.id !== id && x.carId === e.carId && !isClosedEntry(x) && x.date < e.date)) return alert('Сначала закройте более раннюю добавленную путёвку.');
  if (db.entries.some(x => x.id !== id && x.carId === e.carId && isClosedEntry(x) && x.date > e.date)) return alert('Есть более поздняя закрытая путёвка.');
  const last = db.entries.filter(x => x.id !== id && x.carId === e.carId && isClosedEntry(x) && x.date <= e.date).sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || '').localeCompare(a.createdAt || ''))[0];
  const startOdo = last ? last.odoEnd : car.initialOdo,
    startFuel = last ? last.fuelEnd : car.initialFuel;
  const odo = e.odoEnd,
    km = e.km;
  if (!Number.isSafeInteger(startOdo) || startOdo < 0 || !Number.isFinite(startFuel) || startFuel < 0) return alert('Нет исходных показаний автомобиля.');
  if (!Number.isSafeInteger(odo) || !Number.isSafeInteger(km) || km < 0 || odo !== startOdo + km) return alert('Не сходятся одометр и пробег. Отредактируйте путёвку перед закрытием.');
  const fuel = e.fuel == null ? 0 : e.fuel;
  if (!Number.isFinite(fuel) || fuel < 0) return alert('Проверьте заправку.');
  const n = norm(car, e.date);
  if (n === null) return alert('Нет нормы ГСМ на дату путёвки.');
  const used = round(km * n / 100),
    balance = round(startFuel + fuel - used);
  if (balance < 0) return alert('Отрицательный остаток ГСМ.');
  if (!confirm('Закрыть путёвку № ' + e.sheet + '? После закрытия она войдёт в расчёты и будет защищена от обычного редактирования.')) return;
  Object.assign(e, {
    odoStart: startOdo,
    fuelStart: startFuel,
    fuel,
    rate: n,
    consumption: used,
    fuelEnd: balance,
    status: 'closed',
    closedAt: new Date().toISOString()
  });
  ((_db17$editLog = (_db17 = db).editLog) !== null && _db17$editLog !== void 0 ? _db17$editLog : _db17.editLog = []).push({
    time: new Date().toISOString(),
    action: 'close_waybill',
    id: e.id
  });
  persist();
  if (!$('managerDetail').classList.contains('hidden')) showManagerSheet(id);else if (!$('journalOverlay').classList.contains('hidden')) showJournalEntry(id);
}
function getRows() {
  const month = $('monthFilter').value,
    dept = $('deptFilter').value;
  return db.entries.filter(e => !month || e.date.startsWith(month)).filter(e => {
    var _db$cars$find4;
    return !dept || ((_db$cars$find4 = db.cars.find(c => c.id === e.carId)) === null || _db$cars$find4 === void 0 ? void 0 : _db$cars$find4.dept) === dept;
  }).sort((a, b) => a.date.localeCompare(b.date) || (a.createdAt || '').localeCompare(b.createdAt || ''));
}
function render() {
  const rows = getRows(),
    closedRows = rows.filter(isClosedEntry),
    sum = k => round(closedRows.reduce((s, e) => s + num(e[k]), 0));
  $('stats').innerHTML = [['Закрытых', closedRows.length], ['Пробег, км', sum('km')], ['Заправлено, л', sum('fuel')], ['Нормативный расход, л', sum('consumption')]].map(([k, v]) => `<div class="stat"><small>${k}</small><b>${v}</b></div>`).join('');
  $('rows').innerHTML = rows.map(e => {
    var _rows, _db$departments$find9, _e$km, _e$fuel, _e$rate;
    const c = db.cars.find(x => x.id === e.carId),
      d = db.drivers.find(x => x.id === e.driverId);
    return `<tr class="${e.date === ((_rows = rows[rows.length - 1]) === null || _rows === void 0 ? void 0 : _rows.date) ? 'latest-date-row' : ''}" onclick="showManagerSheet('${esc(e.id)}')" style="cursor:pointer"><td>${esc(e.date)}</td><td>${esc(((_db$departments$find9 = db.departments.find(x => x.id === (c === null || c === void 0 ? void 0 : c.dept))) === null || _db$departments$find9 === void 0 ? void 0 : _db$departments$find9.name) || '')}</td><td>${esc((c === null || c === void 0 ? void 0 : c.plate) || '')}</td><td>${esc((d === null || d === void 0 ? void 0 : d.name) || '')}</td><td>${esc(e.year + ' / ' + e.sheet)}</td><td>${isClosedEntry(e) ? esc((_e$km = e.km) !== null && _e$km !== void 0 ? _e$km : '—') : '—'}</td><td>${isClosedEntry(e) ? esc((_e$fuel = e.fuel) !== null && _e$fuel !== void 0 ? _e$fuel : '—') : '—'}</td><td>${isClosedEntry(e) ? esc((_e$rate = e.rate) !== null && _e$rate !== void 0 ? _e$rate : '—') : '—'}</td><td>${isClosedEntry(e) ? num(e.consumption).toFixed(4) : '—'}</td><td>${waybillStatus(e)}</td><td>${e.photoId ? `<button class="secondary" onclick="event.stopPropagation();viewPhoto('${e.photoId}')">Открыть</button>` : '—'}</td><td>${!isClosedEntry(e) && !e.historical ? `<button onclick="event.stopPropagation();closeStoredEntry('${esc(e.id)}')">Закрыть</button>` : ''}</td></tr>`;
  }).join('') || '<tr><td colspan="12">Нет записей за выбранный период</td></tr>';
}
function showManagerSheet(id) {
  const e = db.entries.find(x => x.id === id);
  if (!e) return;
  const c = db.cars.find(x => x.id === e.carId),
    d = db.drivers.find(x => x.id === e.driverId);
  $('managerSheetDetails').innerHTML = `<p><strong>${e.historical ? e.weekend ? 'Выходной день' : 'Архивная дневная запись' : 'Путевой лист № ' + esc(e.sheet)} от ${esc(e.date)}</strong></p><p>Автомобиль: ${esc((c === null || c === void 0 ? void 0 : c.plate) || '—')}</p><p>Водитель: ${esc((d === null || d === void 0 ? void 0 : d.name) || '—')}</p><p>Одометр: ${esc(fmtOdo(e.odoStart))} → ${esc(fmtOdo(e.odoEnd))}; пробег: ${esc(e.km)} км</p><p>Остаток начальный: ${num(e.fuelStart).toFixed(4)} л</p><p>Заправил: ${num(e.fuel).toFixed(4)} л</p><p>По норме: ${num(e.consumption).toFixed(4)} л</p><p>Остаток конечный: ${num(e.fuelEnd).toFixed(4)} л</p><p>Статус: ${waybillStatus(e)}</p>${e.photoId ? `<button type="button" onclick="viewPhoto('${esc(e.photoId)}')">Открыть фото</button>` : ''}${!isClosedEntry(e) ? `<button type="button" onclick="closeStoredEntry('${esc(e.id)}')">Закрыть путёвку</button>` : ''}`;
  $('managerSheetDetails').innerHTML += recordDriverControls(e);
  $('managerSheetDetails').innerHTML += `${!isClosedEntry(e) ? `<div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap"><button type="button" onclick="startEntryEdit('${esc(e.id)}','manager')">Редактировать</button><button type="button" class="danger" onclick="deleteEntryRecord('${esc(e.id)}','manager')">Удалить</button></div>` : ''}`;
  ['driver', 'driverJournal', 'manager', 'settings', 'entryEdit', 'documents'].forEach(x => $(x).classList.add('hidden'));
  $('managerDetail').classList.remove('hidden');
  window.scrollTo(0, 0);
}
function approve(id) {
  closeStoredEntry(id);
}
function saveSeasons() {
  const a = $('winterStart').value,
    b = $('winterEnd').value;
  const valid = s => /^\d\d-\d\d$/.test(s) && !isNaN(Date.parse('2024-' + s));
  if (!valid(a) || !valid(b)) return alert('Введите даты в формате ММ-ДД');
  if (db.entries.some(isClosedEntry)) return alert('Есть утверждённые записи. Для изменения сезонов нужна история календаря; изменение заблокировано.');
  db.winterStart = a;
  db.winterEnd = b;
  persist();
  alert('Период сохранён локально');
}
function exportCsv() {
  const head = ['Дата', 'Подразделение', 'Автомобиль', 'Водитель', 'Год', 'Путевой лист', 'Пробег км', 'Заправлено л', 'Норма л/100км', 'Нормативный расход л', 'Статус'];
  const data = getRows().filter(isClosedEntry).map(e => {
    var _db$departments$find0, _db$drivers$find8;
    const c = db.cars.find(x => x.id === e.carId);
    return [e.date, ((_db$departments$find0 = db.departments.find(x => x.id === (c === null || c === void 0 ? void 0 : c.dept))) === null || _db$departments$find0 === void 0 ? void 0 : _db$departments$find0.name) || '', (c === null || c === void 0 ? void 0 : c.plate) || '', ((_db$drivers$find8 = db.drivers.find(x => x.id === e.driverId)) === null || _db$drivers$find8 === void 0 ? void 0 : _db$drivers$find8.name) || '', e.year, e.sheet, e.km, e.fuel, e.rate, e.consumption, waybillStatus(e)];
  });
  const csv = '\ufeff' + [head, ...data].map(row => row.map(v => '"' + String(v !== null && v !== void 0 ? v : '').replace(/"/g, '""') + '"').join(';')).join('\r\n');
  download('garage-gsm.csv', csv, 'text/csv;charset=utf-8');
}
function download(name, content, type) {
  const blob = new Blob([content], {
      type
    }),
    url = URL.createObjectURL(blob),
    a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function exportJson() {
  download('garage-gsm-backup.json', JSON.stringify(db, null, 2), 'application/json');
}
function importJson(event) {
  var _event$target$files4;
  const f = (_event$target$files4 = event.target.files) === null || _event$target$files4 === void 0 ? void 0 : _event$target$files4[0];
  if (!f) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      const x = JSON.parse(r.result);
      if (!Array.isArray(x.cars) || !Array.isArray(x.entries) || !Array.isArray(x.drivers) || !Array.isArray(x.departments)) throw Error();
      if (confirm('Заменить все локальные данные резервной копией?')) {
        db = x;
        persist();
      }
    } catch {
      alert('Некорректный файл резервной копии');
    }
  };
  r.readAsText(f);
}

// Import from the user-supplied October 2026 GСM table.
// The original waybill numbers and drivers are unknown and are NOT invented.
function removeEmptyImportedWeekends() {
  var _db18, _db18$editLog;
  const weekends = ['2026-10-03', '2026-10-04', '2026-10-10', '2026-10-11'];
  const isEmpty = e => e.historical === true && e.weekend === true && weekends.includes(e.date) && e.status === 'historical' && !e.sheet && !e.driverId && Number(e.km) === 0 && Number(e.fuel) === 0 && Number(e.consumption) === 0 && Number(e.odoStart) === Number(e.odoEnd) && Math.abs(Number(e.fuelStart) - Number(e.fuelEnd)) < 0.00001;
  const removed = db.entries.filter(isEmpty);
  if (!removed.length) return;
  db.entries = db.entries.filter(e => !isEmpty(e));
  ((_db18$editLog = (_db18 = db).editLog) !== null && _db18$editLog !== void 0 ? _db18$editLog : _db18.editLog = []).push({
    time: new Date().toISOString(),
    action: 'remove_empty_imported_weekends',
    entries: removed
  });
  try {
    localStorage.setItem(KEY, JSON.stringify(db));
  } catch (err) {
    console.error('Could not save weekend cleanup', err);
  }
}
const octoberHistory = [["2026-10-01", 57, 160224, 10.203, 0, 23.028], ["2026-10-02", 43, 160267, 7.697, 0, 15.331], ["2026-10-03", 0, 160267, 0, 0, 15.331], ["2026-10-04", 0, 160267, 0, 0, 15.331], ["2026-10-05", 39, 160306, 6.981, 0, 8.35], ["2026-10-06", 33, 160339, 5.907, 30, 32.443], ["2026-10-07", 57, 160396, 10.203, 0, 22.24], ["2026-10-08", 44, 160440, 7.876, 20, 34.364], ["2026-10-09", 38, 160478, 6.802, 0, 27.562], ["2026-10-10", 0, 160478, 0, 0, 27.562], ["2026-10-11", 0, 160478, 0, 0, 27.562], ["2026-10-12", 63, 160541, 11.277, 0, 16.285]];
function importOctoberHistory() {
  const carId = $('journalCar').value,
    car = db.cars.find(c => c.id === carId);
  if (!car) return alert('Сначала выберите автомобиль в журнале.');
  const overlaps = db.entries.filter(e => e.carId === carId && e.date >= '2026-10-01' && e.date <= '2026-10-12');
  if (overlaps.length) return alert('За 1–12 октября уже имеются записи этого автомобиля (' + overlaps.length + '). Импорт остановлен во избежание дублей.');
  const earlier = db.entries.filter(e => e.carId === carId && e.date < '2026-10-01');
  if (earlier.length) return alert('Обнаружены более ранние записи автомобиля. Импорт отменён, чтобы не изменять исходные показания.');
  const next = db.entries.filter(e => e.carId === carId && e.date === '2026-10-13');
  if (next.some(e => Number(e.odoStart) !== 160541 || Math.abs(Number(e.fuelStart) - 16.285) > .001)) return alert('Показания существующей путёвки за 13 октября отличаются от таблицы. Импорт остановлен.');
  if (!confirm('Импортировать данные 1–12 октября 2026 для автомобиля ' + car.plate + '? Начальные: 160167 км, 33,231 л. Выходные дни 3, 4, 10, 11 октября не являются путевыми листами.')) return;
  const oldOdo = car.initialOdo,
    oldFuel = car.initialFuel,
    oldEntries = db.entries.slice();
  try {
    let prevOdo = 160167,
      prevFuel = 33.231,
      imported = [];
    for (const [date, km, odoEnd, consumption, fuel, fuelEnd] of octoberHistory) {
      if (odoEnd !== prevOdo + km || Math.abs(prevFuel + fuel - consumption - fuelEnd) > .00011) throw Error('Не сходится баланс на ' + date);
      const weekend = ['2026-10-03', '2026-10-04', '2026-10-10', '2026-10-11'].includes(date);
      if (!weekend) imported.push({
        id: uid(),
        date,
        carId,
        driverId: null,
        year: 2026,
        sheet: '',
        odoStart: prevOdo,
        odoEnd,
        km,
        fuelStart: prevFuel,
        fuel,
        fuelEnd,
        rate: 17.9,
        consumption,
        photoId: null,
        status: 'historical',
        historical: true,
        weekend,
        createdAt: date + 'T12:00:00'
      });
      prevOdo = odoEnd;
      prevFuel = fuelEnd;
    }
    car.initialOdo = 160167;
    car.initialFuel = 33.231;
    db.entries.push(...imported);
    persist();
    journalMonth = '2026-10';
    $('journalCar').value = carId;
    renderDriverJournal();
    alert('Загружено 8 дней с поездками. Выходные дни без поездок пропущены. Существующие путевые листы сохранены.');
  } catch (err) {
    db.entries = oldEntries;
    car.initialOdo = oldOdo;
    car.initialFuel = oldFuel;
    alert('Импорт отменён: ' + err.message);
  }
}
let garageExcelBook = null,
  garageExcelCandidate = null,
  garageExcelFilename = '';
let garageExcelDriverChoices = {};
const garageMonthNames = ['январ', 'феврал', 'март', 'апрел', 'ма', 'июн', 'июл', 'август', 'сентябр', 'октябр', 'ноябр', 'декабр'];
function excelDateToIso(value) {
  if (value instanceof Date && !isNaN(value)) return value.toISOString().slice(0, 10);
  if (typeof value === 'number' && Number.isFinite(value) && typeof XLSX !== 'undefined') {
    const dt = XLSX.SSF.parse_date_code(value);
    return dt ? String(dt.y).padStart(4, '0') + '-' + String(dt.m).padStart(2, '0') + '-' + String(dt.d).padStart(2, '0') : null;
  }
  if (typeof value === 'string') {
    const m = value.trim().match(/^(\d{1,2})[./-](\d{1,2})[./-](20\d\d)$/);
    if (m) return m[3] + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0');
  }
  return null;
}
function garageExcelNumber(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(typeof v === 'string' ? v.replace(',', '.') : v);
  return Number.isFinite(n) ? n : null;
}
async function readGarageExcel(event) {
  var _event$target$files5;
  garageExcelCandidate = null;
  garageExcelDriverChoices = {};
  $('excelCommit').disabled = true;
  $('excelRows').innerHTML = '';
  const f = (_event$target$files5 = event.target.files) === null || _event$target$files5 === void 0 ? void 0 : _event$target$files5[0];
  if (!f) return;
  if (typeof XLSX === 'undefined') {
    $('excelImportMessage').textContent = 'Не удалось загрузить библиотеку чтения Excel. Проверьте соединение с интернетом и обновите страницу.';
    return;
  }
  try {
    const buffer = await f.arrayBuffer();
    garageExcelBook = XLSX.read(buffer, {
      type: 'array',
      cellDates: false
    });
    garageExcelFilename = f.name;
    const sheetNames = garageExcelBook.SheetNames.filter(name => garageMonthNames.some(m => name.toLocaleLowerCase('ru').includes(m)));
    if (!sheetNames.length) throw Error('Месячные листы не найдены. Ожидаются листы «Январь», «Февраль» и т. д.');
    $('excelSheet').innerHTML = sheetNames.map(name => '<option value="' + esc(name) + '">' + esc(name.trim()) + '</option>').join('');
    const oct = sheetNames.find(name => /октябр/i.test(name));
    if (oct) $('excelSheet').value = oct;
    const preferred = db.cars.find(c => /410/.test(c.plate));
    if (preferred) $('excelCar').value = preferred.id;
    previewGarageExcel();
  } catch (err) {
    $('excelImportMessage').textContent = 'Ошибка чтения файла: ' + err.message;
  }
}
function garageDriverOptions(selected) {
  return '<option value="">— Водитель —</option>' + db.drivers.map(d => '<option value="' + esc(d.id) + '"' + (d.id === selected ? ' selected' : '') + '>' + esc(d.name) + '</option>').join('');
}
function setGarageExcelRowDriver(index, value) {
  if (!garageExcelCandidate) return;
  const row = garageExcelCandidate.source[index];
  if (!row || row.duplicate) return;
  if (value && !db.drivers.some(d => d.id === value)) return;
  garageExcelDriverChoices[row.date + '|' + row.sourceRow] = value;
  refreshGarageExcelDriverValidity();
}
function applyGarageExcelDriverToAll() {
  if (!garageExcelCandidate) return;
  const value = $('excelDriverAll').value;
  garageExcelCandidate.source.forEach((row, i) => {
    if (row.duplicate) return;
    garageExcelDriverChoices[row.date + '|' + row.sourceRow] = value;
    const select = $('excelRowDriver' + i);
    if (select) select.value = value;
  });
  refreshGarageExcelDriverValidity();
}
function refreshGarageExcelDriverValidity() {
  const p = garageExcelCandidate;
  if (!p) return;
  const missing = p.novel.filter(row => !garageExcelDriverChoices[row.date + '|' + row.sourceRow] || !db.drivers.some(d => d.id === garageExcelDriverChoices[row.date + '|' + row.sourceRow]));
  $('excelCommit').disabled = p.issues.length > 0 || !p.novel.length || missing.length > 0;
  $('excelDriverMessage').textContent = missing.length ? 'Выберите водителя для ' + missing.length + ' новых записей.' : 'Для всех новых записей водитель указан.';
}
function previewGarageExcel() {
  var _normRow$findIndex;
  garageExcelCandidate = null;
  $('excelCommit').disabled = true;
  if (!garageExcelBook) return;
  const car = db.cars.find(c => c.id === $('excelCar').value),
    name = $('excelSheet').value,
    ws = garageExcelBook.Sheets[name];
  if (!car || !ws) {
    $('excelImportMessage').textContent = 'Выберите месяц и автомобиль.';
    return;
  }
  const a = XLSX.utils.sheet_to_json(ws, {
    header: 1,
    raw: true,
    defval: null,
    blankrows: true
  });
  const clean = x => String(x !== null && x !== void 0 ? x : '').toLocaleLowerCase('ru').replace(/\s+/g, ' ').trim();
  const hi = a.findIndex(row => Array.isArray(row) && row.some(x => /^дата$/.test(clean(x))) && row.some(x => /пробег/.test(clean(x))) && row.some(x => /спидометр|одометр/.test(clean(x))));
  if (hi < 0) {
    $('excelImportMessage').textContent = 'Не найдены заголовки «Дата», «Пробег», «Спидометр» на листе «' + name + '».';
    $('excelRows').innerHTML = '';
    return;
  }
  const headline = a[hi].map(clean),
    cols = {
      date: headline.findIndex(x => /^дата$/.test(x)),
      km: headline.findIndex(x => /пробег/.test(x)),
      odo: headline.findIndex(x => /спидометр|одометр/.test(x)),
      used: headline.findIndex(x => /расход/.test(x)),
      fill: headline.findIndex(x => /залил|заправ/.test(x)),
      balance: headline.findIndex(x => /остаток/.test(x))
    };
  if (Object.values(cols).some(x => x < 0)) {
    $('excelImportMessage').textContent = 'Не найдены необходимые столбцы на листе «' + name + '».';
    $('excelRows').innerHTML = '';
    return;
  }
  const startRow = a.slice(hi + 1, hi + 6).find(row => Array.isArray(row) && row.some(x => /начальн/.test(clean(x))));
  if (!startRow) {
    $('excelImportMessage').textContent = 'Не найдена строка «Начальные» на листе «' + name + '».';
    return;
  }
  const initialOdo = garageExcelNumber(startRow[cols.odo]),
    initialFuel = garageExcelNumber(startRow[cols.balance]);
  const normRow = a.slice(0, hi).find(row => Array.isArray(row) && row.some(x => /^норма$/.test(clean(x))));
  const normPos = (_normRow$findIndex = normRow === null || normRow === void 0 ? void 0 : normRow.findIndex(x => /^норма$/.test(clean(x)))) !== null && _normRow$findIndex !== void 0 ? _normRow$findIndex : -1;
  const coefficient = normPos >= 0 ? garageExcelNumber(normRow[normPos + 1]) : null;
  const rate = coefficient === null ? null : coefficient <= 1 ? round(coefficient * 100) : coefficient;
  const dataStart = a.indexOf(startRow) + 1;
  if (!Number.isSafeInteger(initialOdo) || initialOdo < 0 || initialFuel === null || initialFuel < 0 || rate === null || rate <= 0) {
    $('excelImportMessage').textContent = 'Не найдены начальный одометр, начальный остаток или норма расхода.';
    return;
  }
  let prevOdo = initialOdo,
    prevFuel = initialFuel,
    source = [],
    issues = [];
  for (let i = dataStart; i < a.length; i++) {
    const row = a[i] || [],
      date = excelDateToIso(row[cols.date]);
    if (!date) continue;
    const km = garageExcelNumber(row[cols.km]),
      odo = garageExcelNumber(row[cols.odo]),
      filled = garageExcelNumber(row[cols.fill]) || 0;
    const sourceUsed = garageExcelNumber(row[cols.used]),
      sourceBalance = garageExcelNumber(row[cols.balance]);
    const isTrip = km !== null && km > 0;
    const hasFill = filled > 0;
    if (!isTrip && !hasFill) {
      // A non-trip day is not a waybill; carry its balances forward.
      if (odo !== null) prevOdo = odo;
      if (sourceBalance !== null) prevFuel = sourceBalance;
      continue;
    }
    const actualKm = km === null ? 0 : km,
      used = round(actualKm * rate / 100),
      balance = round(prevFuel + filled - used);
    const problems = [];
    if (!Number.isSafeInteger(odo) || odo !== prevOdo + actualKm) problems.push('одометр');
    if (sourceUsed !== null && Math.abs(used - sourceUsed) > 0.0011) problems.push('расход');
    if (sourceBalance !== null && Math.abs(balance - sourceBalance) > 0.0011) problems.push('остаток');
    const duplicate = db.entries.find(e => e.carId === car.id && e.date === date);
    const item = {
      date,
      carId: car.id,
      odoStart: prevOdo,
      odoEnd: odo,
      km: actualKm,
      fuelStart: prevFuel,
      fuel: filled,
      consumption: used,
      fuelEnd: balance,
      rate,
      sourceRow: i + 1,
      duplicate: !!duplicate,
      problems
    };
    source.push(item);
    if (problems.length) issues.push(date + ': ' + problems.join(', '));
    prevOdo = odo;
    prevFuel = sourceBalance === null ? balance : sourceBalance;
  }
  if (!source.length) {
    $('excelImportMessage').textContent = 'В выбранном месяце нет поездок или заправок.';
    $('excelRows').innerHTML = '';
    return;
  }
  // Check continuity across existing and new records, without modifying anything.
  const novel = source.filter(x => !x.duplicate);
  const combined = db.entries.filter(e => e.carId === car.id).map(e => ({
    date: e.date,
    createdAt: e.createdAt,
    odoStart: +e.odoStart,
    odoEnd: +e.odoEnd,
    fuelStart: +e.fuelStart,
    fuelEnd: +e.fuelEnd,
    existing: true
  })).concat(novel.map(x => ({
    ...x,
    createdAt: x.date + 'T12:00:00'
  }))).sort((x, y) => x.date.localeCompare(y.date) || (x.createdAt || '').localeCompare(y.createdAt || ''));
  for (let i = 1; i < combined.length; i++) {
    const prev = combined[i - 1],
      cur = combined[i];
    if ((!prev.existing || !cur.existing) && (Date.parse(cur.date) - Date.parse(prev.date)) / 86400000 <= 7 && (prev.odoEnd !== cur.odoStart || Math.abs(prev.fuelEnd - cur.fuelStart) > 0.002)) {
      issues.push('Нарушена последовательность между ' + prev.date + ' и ' + cur.date);
    }
  }
  const earliest = combined[0];
  if (earliest && !earliest.existing && db.entries.some(e => e.carId === car.id && e.date < earliest.date)) issues.push('Несовместимые более ранние записи');
  const rowsHtml = source.map(x => {
    const status = x.problems.length ? 'Ошибка: ' + x.problems.join(', ') : x.duplicate ? 'Уже есть — пропуск' : 'К загрузке';
    const i = source.indexOf(x),
      key = x.date + '|' + x.sourceRow,
      selected = garageExcelDriverChoices[key] || $('excelDriverAll').value || '';
    if (!x.duplicate) garageExcelDriverChoices[key] = selected;
    const driver = x.duplicate ? '—' : '<select id="excelRowDriver' + i + '" aria-label="Водитель ' + esc(x.date) + '" onchange="setGarageExcelRowDriver(' + i + ',this.value)">' + garageDriverOptions(selected) + '</select>';
    return '<tr><td>' + esc(x.date.slice(8, 10) + '.' + x.date.slice(5, 7)) + '</td><td>' + x.km + '</td><td>' + esc(x.odoEnd) + '</td><td>' + x.consumption.toFixed(4) + '</td><td>' + x.fuel.toFixed(4) + '</td><td>' + x.fuelEnd.toFixed(4) + '</td><td>' + driver + '</td><td>' + esc(status) + '</td></tr>';
  }).join('');
  $('excelRows').innerHTML = rowsHtml;
  garageExcelCandidate = {
    carId: car.id,
    source,
    novel,
    initialOdo,
    initialFuel,
    issues,
    name
  };
  $('excelImportMessage').textContent = garageExcelFilename + ' · ' + name + ' · ' + car.plate + ' · ' + source.length + ' поездок/заправок, ' + novel.length + ' новых, ' + (source.length - novel.length) + ' уже существуют.' + (issues.length ? ' Ошибки: ' + issues.slice(0, 3).join('; ') : ' Проверки пройдены.');
  refreshGarageExcelDriverValidity();
}
function commitGarageExcel() {
  const p = garageExcelCandidate;
  if (!p || p.issues.length || !p.novel.length) return alert('Нет проверенных новых записей.');
  const missing = p.novel.filter(x => !garageExcelDriverChoices[x.date + '|' + x.sourceRow] || !db.drivers.some(d => d.id === garageExcelDriverChoices[x.date + '|' + x.sourceRow]));
  if (missing.length) return alert('Назначьте водителя для каждой новой записи (' + missing.length + ' без водителя).');
  const car = db.cars.find(c => c.id === p.carId);
  if (!car) return alert('Автомобиль отсутствует в справочнике.');
  if (!confirm('Загрузить ' + p.novel.length + ' записей из ' + p.name + ' для автомобиля ' + car.plate + '? Существующие записи не будут изменены.')) return;
  const other = db.entries.filter(e => e.carId === car.id);
  const firstNew = p.novel[0],
    oldOdo = car.initialOdo,
    oldFuel = car.initialFuel;
  if (!other.length || !other.some(e => e.date < firstNew.date)) {
    // Only reset initial readings when these will be the earliest known records.
    const firstAll = p.source[0];
    if (firstNew.date === firstAll.date) {
      car.initialOdo = p.initialOdo;
      car.initialFuel = p.initialFuel;
    }
  }
  const added = p.novel.map(x => ({
    id: uid(),
    date: x.date,
    carId: car.id,
    driverId: garageExcelDriverChoices[x.date + '|' + x.sourceRow],
    year: +x.date.slice(0, 4),
    sheet: '',
    odoStart: x.odoStart,
    odoEnd: x.odoEnd,
    km: x.km,
    fuelStart: x.fuelStart,
    fuel: x.fuel,
    fuelEnd: x.fuelEnd,
    rate: x.rate,
    consumption: x.consumption,
    photoId: null,
    status: 'historical',
    historical: true,
    importSource: 'xlsx:' + garageExcelFilename,
    createdAt: x.date + 'T12:00:00'
  }));
  try {
    db.entries.push(...added);
    persist();
    $('monthFilter').value = firstNew.date.slice(0, 7);
    render();
    previewGarageExcel();
    alert('Загружено ' + added.length + ' записей для автомобиля ' + car.plate + '.');
  } catch (err) {
    db.entries = db.entries.filter(e => !added.some(x => x.id === e.id));
    car.initialOdo = oldOdo;
    car.initialFuel = oldFuel;
    alert('Не удалось завершить импорт: ' + err.message);
  }
}
let journalMonth = '';
function showDriverJournal() {
  closeJournalEntry();
  ['driver', 'manager', 'settings', 'managerDetail', 'entryEdit', 'appSettings', 'documents', 'obdPanel', 'vacations'].forEach(id => $(id).classList.add('hidden'));
  $('driverJournal').classList.remove('hidden');
  if (location.hash === '#driver') history.replaceState(null, '', location.pathname + location.search);
  renderDriverJournal();
  window.scrollTo(0, 0);
}
function showSavedWaybillPreview(id) {
  const entry = db.entries.find(e => e.id === id);
  if (!entry) return showDriverJournal();
  showDriverJournal();
  $('journalCar').value = entry.carId;
  journalMonth = entry.date.slice(0, 7);
  renderDriverJournal();
  startEntryEdit(id, 'driver', true);
}
function openNewSheet(event) {
  return openUnifiedNew();
}
let selectedJournalEntryId = null;
function selectedDriverJournalEntry() {
  const entry = db.entries.find(e => e.id === selectedJournalEntryId && e.carId === $('journalCar').value && e.date.startsWith(journalMonth));
  if (!entry) return alert('Выберите запись в журнале водителя.');
  const row = [...document.querySelectorAll('#driverRows tr[data-entry-id]')].find(tr => tr.dataset.entryId === entry.id);
  if (row !== null && row !== void 0 && row.hidden) {
    alert('Выбранная запись скрыта поиском. Очистите поиск или выберите видимую строку.');
    return null;
  }
  return entry;
}
function driverJournalPrintData(e) {
  const car = db.cars.find(c => c.id === e.carId),
    driver = db.drivers.find(d => d.id === e.driverId);
  const date = e.date ? e.date.slice(8, 10) + '.' + e.date.slice(5, 7) + '.' + e.date.slice(0, 4) : '—';
  const title = e.weekend ? 'Выходной день · ' + date : e.historical ? 'Архивная запись · ' + date : 'Путевой лист' + (e.sheet ? ' № ' + e.sheet : '') + ' · ' + date;
  const closed = isClosedEntry(e);
  const shown = (value, decimal) => closed && value !== null && value !== undefined ? decimal === undefined ? fmtOdo(value) : Number(value).toFixed(decimal) : '—';
  const fields = [['Автомобиль', (car === null || car === void 0 ? void 0 : car.plate) || '—'], ['Модель', (car === null || car === void 0 ? void 0 : car.model) || '—'], ['Водитель', (driver === null || driver === void 0 ? void 0 : driver.name) || '—'], ['Одометр: выезд, км', shown(e.odoStart)], ['Одометр: возврат, км', shown(e.odoEnd)], ['Пробег, км', closed && e.km != null ? e.km : '—'], ['Заправлено, л', e.fuel == null ? '—' : Number(e.fuel).toFixed(1)], ['Топливо: начало, л', shown(e.fuelStart, 4)], ['Расход по норме, л', shown(e.consumption, 4)], ['Топливо: конец, л', shown(e.fuelEnd, 4)]];
  if (!closed) fields.unshift(['Статус', 'Добавлена']);
  return {
    title,
    fields
  };
}
// Production calendar for Russia: load once for a year and reuse from localStorage.
const garageCalendarKey = year => 'allo_garage_calendar_ru_' + year;
function garageCalendarValid(year, days) {
  const count = (Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / 86400000;
  return typeof days === 'string' && days.length === count && /^[0124]+$/.test(days) && [...days].filter(x => x === '1').length >= 45;
}
function garageCachedCalendar(year) {
  var _db$productionCalenda;
  const inDb = (_db$productionCalenda = db.productionCalendars) === null || _db$productionCalenda === void 0 ? void 0 : _db$productionCalenda[year];
  if (inDb && garageCalendarValid(year, inDb.days)) return inDb;
  try {
    const local = JSON.parse(localStorage.getItem(garageCalendarKey(year)) || 'null');
    if (local && garageCalendarValid(year, local.days)) {
      var _db19, _db19$productionCalen;
      (_db19$productionCalen = (_db19 = db).productionCalendars) !== null && _db19$productionCalen !== void 0 ? _db19$productionCalen : _db19.productionCalendars = {};
      db.productionCalendars[year] = local;
      persist();
      return local;
    }
  } catch (e) {}
  return null;
}
async function garageProductionCalendar(year, refresh = false) {
  if (!refresh) {
    const saved = garageCachedCalendar(year);
    if (saved) return {
      days: saved.days,
      source: 'saved'
    };
  }
  try {
    var _db20, _db20$productionCalen;
    const response = await fetch('https://isdayoff.ru/api/getdata?year=' + year + '&cc=ru&pre=1', {
      cache: 'no-store'
    });
    if (!response.ok) throw Error('HTTP ' + response.status);
    const days = (await response.text()).trim();
    if (!garageCalendarValid(year, days)) throw Error('Некорректный календарь');
    const record = {
      days,
      loadedAt: new Date().toISOString()
    };
    (_db20$productionCalen = (_db20 = db).productionCalendars) !== null && _db20$productionCalen !== void 0 ? _db20$productionCalen : _db20.productionCalendars = {};
    db.productionCalendars[year] = record;
    persist();
    try {
      localStorage.setItem(garageCalendarKey(year), JSON.stringify(record));
    } catch (e) {}
    return {
      days,
      source: 'online'
    };
  } catch (err) {
    const saved = garageCachedCalendar(year);
    return {
      days: (saved === null || saved === void 0 ? void 0 : saved.days) || null,
      source: saved ? 'saved' : 'fallback'
    };
  }
}
function setupGarageCalendarDirectory() {
  const select = $('garageCalendarYear');
  if (!select) return;
  const chosen = select.value || String(new Date().getFullYear());
  const years = new Set([2025, 2026, 2027, 2028, Number(chosen), ...Object.keys(db.productionCalendars || {}).map(Number)]);
  select.innerHTML = [...years].filter(Number.isInteger).sort((a, b) => b - a).map(y => '<option value="' + y + '">' + y + '</option>').join('');
  select.value = chosen;
  renderGarageCalendarDirectory();
}
function renderGarageCalendarDirectory() {
  const select = $('garageCalendarYear');
  if (!select) return;
  const year = Number(select.value),
    record = garageCachedCalendar(year);
  const status = $('garageCalendarStatus'),
    root = $('garageCalendarMonths');
  status.textContent = record ? 'Календарь ' + year + ' года загружен: ' + new Date(record.loadedAt || Date.now()).toLocaleDateString('ru-RU') + '. Сохранён в базе.' : 'Календарь ' + year + ' года ещё не загружен.';
  if (!record) {
    root.innerHTML = '';
    return;
  }
  const months = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
  let offset = 0;
  root.innerHTML = months.map((name, m) => {
    const total = new Date(Date.UTC(year, m + 1, 0)).getUTCDate();
    let cells = '';
    const first = (new Date(Date.UTC(year, m, 1)).getUTCDay() + 6) % 7;
    cells += '<span class="garage-calendar-blank"></span>'.repeat(first);
    for (let d = 1; d <= total; d++) {
      const code = record.days[offset++];
      const dayOfWeek = new Date(Date.UTC(year, m, d)).getUTCDay();
      const cls = code === '1' ? dayOfWeek === 0 || dayOfWeek === 6 ? ' off' : ' holiday' : '';
      cells += '<span class="garage-calendar-day' + cls + '" title="' + (code === '1' ? 'Нерабочий день' : 'Рабочий день') + '">' + d + '</span>';
    }
    return '<div class="garage-calendar-month"><strong>' + name + '</strong><div class="garage-calendar-grid"><span>Пн</span><span>Вт</span><span>Ср</span><span>Чт</span><span>Пт</span><span>Сб</span><span>Вс</span>' + cells + '</div></div>';
  }).join('');
}
async function loadGarageCalendarDirectory() {
  const year = Number($('garageCalendarYear').value),
    button = document.querySelector('#dir-calendar button');
  if (!Number.isInteger(year)) return;
  button.disabled = true;
  $('garageCalendarStatus').textContent = 'Загрузка календаря за ' + year + ' год…';
  try {
    const result = await garageProductionCalendar(year, true);
    if (!result.days) $('garageCalendarStatus').textContent = 'Не удалось загрузить календарь. Проверьте интернет; сохранённые данные не удалены.';else renderGarageCalendarDirectory();
  } finally {
    button.disabled = false;
  }
}
async function printDriverJournalMonth() {
  const carId = $('journalCar').value,
    month = journalMonth;
  const car = db.cars.find(c => c.id === carId);
  if (!car || !/^\d{4}-\d{2}$/.test(month || '')) return alert('Выберите автомобиль и месяц для печати.');
  const rows = db.entries.filter(e => {
    var _e$date;
    return e.carId === carId && ((_e$date = e.date) === null || _e$date === void 0 ? void 0 : _e$date.startsWith(month));
  }).sort((a, b) => a.date.localeCompare(b.date) || (a.createdAt || '').localeCompare(b.createdAt || ''));
  const closed = rows.filter(isClosedEntry);
  const sum = k => closed.reduce((n, e) => n + (Number(e[k]) || 0), 0);
  const latest = closed[closed.length - 1];
  const displayDate = d => d ? d.slice(8, 10) + '.' + d.slice(5, 7) + '.' + d.slice(2, 4) : '';
  const num4 = v => v == null ? '' : Number(v).toFixed(4);
  const num1 = v => v == null ? '' : Number(v).toFixed(1);
  const w = window.open('', '_blank');
  if (!w) return alert('Разрешите всплывающие окна для печати журнала.');
  const [year, monthNumber] = month.split('-').map(Number);
  const production = await garageProductionCalendar(year);
  const daysInMonth = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const entriesByDate = new Map();
  rows.forEach(e => {
    const items = entriesByDate.get(e.date) || [];
    items.push(e);
    entriesByDate.set(e.date, items);
  });
  const printRows = [];
  for (let day = 1; day <= daysInMonth; day++) {
    var _production$days;
    const date = month + '-' + String(day).padStart(2, '0');
    const nativeWeekend = [0, 6].includes(new Date(Date.UTC(year, monthNumber - 1, day)).getUTCDay());
    const index = Math.floor((Date.UTC(year, monthNumber - 1, day) - Date.UTC(year, 0, 1)) / 86400000);
    const calendarCode = (_production$days = production.days) === null || _production$days === void 0 ? void 0 : _production$days[index];
    const weekend = calendarCode === undefined ? nativeWeekend : calendarCode === '1';
    const holiday = weekend && !nativeWeekend;
    const dayEntries = entriesByDate.get(date) || [null];
    dayEntries.forEach(e => printRows.push({
      date,
      weekend,
      holiday,
      e
    }));
  }
  const bodyRows = printRows.map(({
    date,
    weekend,
    holiday,
    e
  }, i) => {
    var _db$drivers$find9, _e$km2;
    const done = e && isClosedEntry(e);
    return '<tr' + (weekend ? ' class="calendar-weekend' + (holiday ? ' calendar-holiday' : '') + '"' : '') + '><td>' + (i + 1) + '</td><td>' + esc(displayDate(date)) + '</td><td>' + (e ? esc(e.sheet || '') + (done ? ' ✓' : '') : '') + '</td><td>' + (e ? esc(((_db$drivers$find9 = db.drivers.find(d => d.id === e.driverId)) === null || _db$drivers$find9 === void 0 ? void 0 : _db$drivers$find9.name) || '') : '') + '</td><td>' + (done ? esc((_e$km2 = e.km) !== null && _e$km2 !== void 0 ? _e$km2 : '') : '') + '</td><td>' + (done ? esc(fmtOdo(e.odoEnd)) : '') + '</td><td>' + (done ? num4(e.consumption) : '') + '</td><td>' + (e && e.fuel != null && Number(e.fuel) !== 0 ? num1(e.fuel) : '') + '</td><td>' + (done ? num4(e.fuelEnd) : '') + '</td></tr>';
  }).join('');
  const html = '<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="format-detection" content="telephone=no"><title>Журнал путевых листов · ' + esc(car.plate) + ' · ' + esc(month) + '</title><style>@page{size:A4 portrait;margin:10mm}body{font:10px Arial,sans-serif;color:#17283b;margin:10px}h1{font-size:19px;margin:0 0 4px}h2{font-size:14px;margin:0 0 14px}.meta{display:flex;justify-content:space-between;margin-bottom:12px;font-size:11px}table{width:100%;table-layout:fixed;border-collapse:collapse;font-size:8.5px}th,td{border:1px solid #8295a6;padding:5px 2px;text-align:center;white-space:nowrap;overflow:hidden}td:nth-child(4){text-align:left;padding-left:4px;font-size:8px}th{background:#e9f1f8;white-space:normal}tbody tr.calendar-weekend td{background:#edf1f5!important}tbody tr.calendar-holiday td{background:#f6e8e9!important}tbody tr.calendar-weekend td:nth-child(2){font-weight:bold;color:#a44a43}tfoot td{background:#dbece0;font-weight:bold;color:#17283b!important;text-decoration:none!important}tfoot td a, a[x-apple-data-detectors]{color:inherit!important;text-decoration:none!important;pointer-events:none!important}.signatures{display:flex;justify-content:flex-end;margin-top:32px;font-size:13px}.signatures div{width:48%}.actions{margin:0 0 18px}.actions button{padding:9px 15px;margin-right:8px}th:nth-child(1){width:4%}th:nth-child(2){width:10%}th:nth-child(3){width:9%}th:nth-child(4){width:19%}th:nth-child(5){width:9%}th:nth-child(6){width:13%}th:nth-child(7){width:12%}th:nth-child(8){width:12%}th:nth-child(9){width:12%}thead{display:table-header-group}tr{break-inside:avoid}@media print{body{margin:0}.actions{display:none}th,tfoot td,tbody tr.calendar-weekend td,tbody tr.calendar-holiday td{print-color-adjust:exact;-webkit-print-color-adjust:exact}}</style></head><body><div class="actions"><button id="journalPrintButton" type="button">Печать</button><button id="journalShareButton" type="button">Отправить PDF</button><button onclick="window.close()">Закрыть</button><p style="font-size:13px;color:#41576b">iPhone: для печати используйте меню Safari «Поделиться» → «Напечатать».</p></div><h2>Журнал учёта пробегов и топлива</h2><p class="calendar-status" style="font-size:9px;color:#617186;margin:0 0 6px">' + (production.days ? 'Производственный календарь РФ, ' + year + ' г.' : 'Производственный календарь не загружен: отмечены только субботы и воскресенья') + '</p><div class="meta"><span><b>Автомобиль:</b> ' + esc(car.plate) + ' · ' + esc(car.model || '') + '</span><span><b>Месяц:</b> ' + esc(month.slice(5) + '.' + month.slice(0, 4)) + '</span></div><table><thead><tr><th>№</th><th>Дата</th><th>№ путёвки</th><th>Водитель</th><th>Пробег, км</th><th>Одометр, км</th><th>Расход, л</th><th>Заправка, л</th><th>Остаток, л</th></tr></thead><tbody>' + bodyRows + '</tbody><tfoot><tr><td colspan="4">Итого: ' + closed.length + ' закрытых</td><td>' + sum('km') + '</td><td>' + (latest ? esc(fmtOdo(latest.odoEnd)) : '') + '</td><td>' + num4(sum('consumption')) + '</td><td>' + num1(sum('fuel')) + '</td><td>' + (latest ? num4(latest.fuelEnd) : '') + '</td></tr></tfoot></table><div class="signatures"><div>Зав. гаражом: _____________________________<small> (подпись, расшифровка)</small></div></div></body></html>';
  w.document.open();
  w.document.write(html);
  w.document.close();
  w.addEventListener('load', () => {
    var _w$document$getElemen, _w$document$getElemen2;
    (_w$document$getElemen = w.document.getElementById('journalPrintButton')) === null || _w$document$getElemen === void 0 || _w$document$getElemen.addEventListener('click', () => w.print());
    (_w$document$getElemen2 = w.document.getElementById('journalShareButton')) === null || _w$document$getElemen2 === void 0 || _w$document$getElemen2.addEventListener('click', async function () {
      const btn = this;
      btn.disabled = true;
      btn.textContent = 'Подготовка PDF…';
      try {
        if (!w.html2pdf) await new Promise((resolve, reject) => {
          const sc = w.document.createElement('script');
          sc.src = 'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js';
          sc.onload = resolve;
          sc.onerror = () => reject(new Error('Не удалось загрузить модуль PDF'));
          w.document.head.appendChild(sc);
        });
        const printable = w.document.createElement('div');
        printable.style.cssText = 'width:190mm;background:white;padding:0;margin:0;font:10px Arial,sans-serif;color:#17283b';
        ['h1', 'h2', '.meta', 'table', '.signatures'].forEach(selector => {
          const node = w.document.querySelector(selector);
          if (node) printable.appendChild(node.cloneNode(true));
        });
        const blob = await w.html2pdf().set({
          margin: 10,
          image: {
            type: 'jpeg',
            quality: 0.98
          },
          html2canvas: {
            scale: 2,
            backgroundColor: '#ffffff'
          },
          jsPDF: {
            unit: 'mm',
            format: 'a4',
            orientation: 'portrait'
          },
          pagebreak: {
            mode: ['css', 'legacy']
          }
        }).from(printable).outputPdf('blob');
        const name = 'ALLO_GARAGE_' + car.plate + '_' + month + '.pdf',
          file = new File([blob], name, {
            type: 'application/pdf'
          });
        if (navigator.canShare && navigator.canShare({
          files: [file]
        })) {
          try {
            await navigator.share({
              files: [file],
              title: 'Журнал путевых листов'
            });
            return;
          } catch (error) {
            if (error.name === 'AbortError') return;
          }
        }
        const url = URL.createObjectURL(blob),
          link = w.document.createElement('a');
        link.href = url;
        link.download = name;
        w.document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      } catch (error) {
        w.alert('Не удалось отправить PDF: ' + error.message);
      } finally {
        btn.disabled = false;
        btn.textContent = 'Отправить PDF';
      }
    });
    w.focus();
  }, {
    once: true
  });
}
function printDriverJournalEntry() {
  const e = selectedDriverJournalEntry();
  if (!e) return;
  const data = driverJournalPrintData(e),
    w = window.open('', '_blank');
  if (!w) return alert('Браузер блокирует окно печати. Разрешите всплывающие окна и повторите.');
  const content = '<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' + esc(data.title) + '</title><style>body{font:15px/1.5 Arial,sans-serif;color:#142438;max-width:760px;margin:28px auto;padding:0 18px}h1{font-size:22px;padding-right:55px}.close-print{position:fixed;right:18px;top:16px;width:42px;height:42px;border:1px solid #b3c5d4;border-radius:9px;background:#f4f7fa;color:#142438;font-size:30px;line-height:1;cursor:pointer}table{border-collapse:collapse;width:100%}th,td{padding:9px 12px;border:1px solid #bbc8d5;text-align:left;vertical-align:top}th{width:48%;background:#f2f5f8}.note{margin-top:20px;font-size:12px;color:#555}@media print{body{margin:0;max-width:none;padding:0}.close-print{display:none!important}th{background:#eee!important;print-color-adjust:exact}}</style></head><body><button type="button" class="close-print" aria-label="Закрыть окно" title="Закрыть" onclick="window.close()">&times;</button><h1>' + esc(data.title) + '</h1><table>' + data.fields.map(([k, v]) => '<tr><th>' + esc(k) + '</th><td>' + esc(v) + '</td></tr>').join('') + '</table><p class="note">Сводка из журнала «АЛЛО ГАРАЖ». Не заменяет утверждённый путевой лист.</p></body></html>';
  w.document.open();
  w.document.write(content);
  w.document.close();
  w.addEventListener('load', () => {
    w.focus();
    w.print();
  }, {
    once: true
  });
}
async function shareDriverJournalEntry() {
  const e = selectedDriverJournalEntry();
  if (!e) return;
  const data = driverJournalPrintData(e);
  const message = data.title + '\n' + data.fields.map(([k, v]) => k + ': ' + v).join('\n') + '\nСводка из «АЛЛО ГАРАЖ» (не утверждённый путевой лист).';
  if (navigator.share) {
    try {
      await navigator.share({
        title: data.title,
        text: message
      });
      return;
    } catch (err) {
      if ((err === null || err === void 0 ? void 0 : err.name) === 'AbortError') return;
    }
  }
  try {
    var _navigator$clipboard;
    if ((_navigator$clipboard = navigator.clipboard) !== null && _navigator$clipboard !== void 0 && _navigator$clipboard.writeText) {
      await navigator.clipboard.writeText(message);
      alert('Сводка скопирована. Её можно вставить в сообщение.');
      return;
    }
  } catch (err) {}
  const area = document.createElement('textarea');
  area.value = message;
  area.style.position = 'fixed';
  area.style.left = '-10000px';
  document.body.appendChild(area);
  area.select();
  const copied = document.execCommand('copy');
  area.remove();
  if (copied) alert('Сводка скопирована. Её можно вставить в сообщение.');else alert('Поделиться автоматически не удалось. Попробуйте в Safari.');
}
function driverJournalAction(action) {
  const id = selectedJournalEntryId;
  if (!id || !db.entries.some(e => e.id === id)) return alert('Сначала выберите путевой лист в таблице.');
  if (action === 'view') {
    showJournalEntry(id);
    return;
  }
  const error = lastEditableEntry(id);
  if (error) return alert(error);
  if (action === 'edit') {
    closeJournalEntry();
    startEntryEdit(id, 'driver');
    return;
  }
  if (action === 'delete') {
    closeJournalEntry();
    deleteEntryRecord(id, 'driver');
  }
}
function focusDriverJournalSearch() {
  const field = $('driverJournalSearch'),
    close = document.querySelector('#driverJournal .driver-search-clear'),
    search = document.querySelector('#driverJournal .driver-search-icon');
  if (!field || !close || !search) return;
  const box = field.closest('.driver-search-box');
  if (!box) return;
  box.hidden = false;
  search.setAttribute('aria-expanded', 'true');
  field.scrollIntoView({
    block: 'nearest',
    inline: 'nearest'
  });
  field.focus();
}
function clearDriverJournalSearch() {
  const field = $('driverJournalSearch'),
    close = document.querySelector('#driverJournal .driver-search-clear'),
    search = document.querySelector('#driverJournal .driver-search-icon');
  if (!field || !close || !search) return;
  field.value = '';
  filterDriverJournalRows();
  field.blur();
  field.closest('.driver-search-box').hidden = true;
  search.setAttribute('aria-expanded', 'false');
  search.focus();
}
function filterDriverJournalRows() {
  var _$25;
  const term = (((_$25 = $('driverJournalSearch')) === null || _$25 === void 0 ? void 0 : _$25.value) || '').trim().toLocaleLowerCase('ru');
  let visible = 0;
  document.querySelectorAll('#driverRows tr[data-entry-id]').forEach(tr => {
    const e = db.entries.find(v => v.id === tr.dataset.entryId);
    const fullDate = e !== null && e !== void 0 && e.date ? e.date.slice(8, 10) + '.' + e.date.slice(5, 7) + '.' + e.date.slice(0, 4) : '';
    const haystack = [e === null || e === void 0 ? void 0 : e.date, fullDate, e === null || e === void 0 ? void 0 : e.sheet, tr.textContent].join(' ').toLocaleLowerCase('ru');
    const show = haystack.includes(term);
    tr.hidden = !show;
    if (show) visible++;
  });
  const count = $('driverJournalCount');
  if (count) count.textContent = 'Показано записей: ' + visible + (term ? ' · поиск' : '') + '. Одометр и остаток — на конец путёвки.';
}
function driverJournalMonths(carId) {
  return [...new Set(db.entries.filter(e => e.carId === carId && /^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(e.date || '')).map(e => e.date.slice(0, 7)))].sort((a, b) => b.localeCompare(a));
}
let driverJournalCarId = '';
function changeDriverJournalCar() {
  closeJournalEntry();
  selectedJournalEntryId = null;
  const carId = $('journalCar').value;
  if (driverJournalCarId !== carId) {
    driverJournalCarId = carId;
    journalMonth = '';
  }
  renderDriverJournal();
}
function changeDriverJournalMonth() {
  closeJournalEntry();
  selectedJournalEntryId = null;
  journalMonth = $('journalMonthSelect').value || today().slice(0, 7);
  renderDriverJournal();
}
function moveJournalMonth(delta) {
  const months = driverJournalMonths($('journalCar').value),
    index = months.indexOf(journalMonth);
  if (index < 0) return;
  const next = months[index - (delta > 0 ? 1 : -1)];
  if (!next) return;
  closeJournalEntry();
  selectedJournalEntryId = null;
  journalMonth = next;
  renderDriverJournal();
}
function renderDriverJournal() {
  var _rows2, _rows3;
  const sel = $('journalCar');
  if (!sel) return;
  if (!sel.value && db.cars.length) {
    const preferred = $('vehicle').value;
    sel.value = preferred || db.cars[0].id;
  }
  const carId = sel.value;
  if (driverJournalCarId !== carId) {
    driverJournalCarId = carId;
    journalMonth = '';
  }
  const months = driverJournalMonths(carId);
  if (!months.includes(journalMonth)) journalMonth = months[0] || today().slice(0, 7);
  const monthSelect = $('journalMonthSelect');
  monthSelect.innerHTML = months.length ? months.map(m => '<option value="' + m + '">' + m.slice(5, 7) + '.' + m.slice(0, 4) + '</option>').join('') : '<option value="">Нет записей</option>';
  monthSelect.disabled = !months.length;
  if (months.length) monthSelect.value = journalMonth;
  const monthIndex = months.indexOf(journalMonth);
  $('journalPrevMonth').disabled = monthIndex < 0 || monthIndex === months.length - 1;
  $('journalNextMonth').disabled = monthIndex <= 0;
  const shownNumber = v => v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v));
  const journalFuel = e => {
    const car = db.cars.find(c => c.id === e.carId);
    const km = shownNumber(e.km) ? Number(e.km) : shownNumber(e.odoStart) && shownNumber(e.odoEnd) && Number(e.odoEnd) >= Number(e.odoStart) ? Number(e.odoEnd) - Number(e.odoStart) : null;
    const rate = car ? norm(car, e.date) : null;
    const used = shownNumber(e.consumption) ? Number(e.consumption) : km !== null && Number.isFinite(rate) ? round(km * rate / 100) : null;
    const end = shownNumber(e.fuelEnd) ? Number(e.fuelEnd) : used !== null && shownNumber(e.fuelStart) ? round(Number(e.fuelStart) + (shownNumber(e.fuel) ? Number(e.fuel) : 0) - used) : null;
    return {
      used,
      end
    };
  };
  const rows = db.entries.filter(e => e.carId === sel.value && e.date.startsWith(journalMonth)).sort((a, b) => a.date.localeCompare(b.date) || (a.createdAt || '').localeCompare(b.createdAt || ''));
  if (!rows.some(e => e.id === selectedJournalEntryId)) selectedJournalEntryId = ((_rows2 = rows[rows.length - 1]) === null || _rows2 === void 0 ? void 0 : _rows2.id) || null;
  $('driverRows').innerHTML = rows.map(e => `<tr class="${e.id === selectedJournalEntryId ? 'latest-date-row' : ''}" data-entry-id="${esc(e.id)}" onclick="selectDriverJournalRow('${esc(e.id)}')" ondblclick="editDriverJournalRow('${esc(e.id)}')" style="${e.weekend ? 'color:#b53d2c;' : ''}"><td>${esc(e.date.slice(8, 10) + '.' + e.date.slice(5, 7) + '.' + e.date.slice(2, 4))}${e.weekend ? ' •' : ''}${isClosedEntry(e) ? ' <span class="closed-waybill-mark" title="Путёвка закрыта" aria-label="Путёвка закрыта">✓</span>' : ' <span class="open-waybill-mark" title="Путёвка не закрыта" aria-label="Путёвка не закрыта">✓</span>'}</td><td>${shownNumber(e.km) ? esc(e.km) : '—'}</td><td>${shownNumber(e.odoEnd) ? esc(fmtOdo(e.odoEnd)) : '—'}</td><td>${journalFuel(e).used !== null ? journalFuel(e).used.toFixed(4) : '—'}</td><td>${shownNumber(e.fuel) ? num(e.fuel) === 0 ? '' : num(e.fuel).toFixed(1) : '—'}</td><td>${journalFuel(e).end !== null ? journalFuel(e).end.toFixed(4) : '—'}</td></tr>`).join('') || '<tr><td colspan="6">Нет путевых листов за выбранный месяц</td></tr>';
  if (!rows.some(e => e.id === selectedJournalEntryId)) selectedJournalEntryId = ((_rows3 = rows[rows.length - 1]) === null || _rows3 === void 0 ? void 0 : _rows3.id) || null;
  const sumSaved = key => round(rows.reduce((total, e) => total + (shownNumber(e[key]) ? Number(e[key]) : 0), 0));
  const sumCalculated = () => round(rows.reduce((total, e) => {
    var _journalFuel$used;
    return total + ((_journalFuel$used = journalFuel(e).used) !== null && _journalFuel$used !== void 0 ? _journalFuel$used : 0);
  }, 0));
  const lastWith = fn => rows.slice().reverse().find(fn);
  const lastOdo = lastWith(e => shownNumber(e.odoEnd));
  const lastFuel = lastWith(e => journalFuel(e).end !== null);
  const cells = [String(rows.length), String(sumSaved('km')), lastOdo ? fmtOdo(lastOdo.odoEnd) : '—', sumCalculated().toFixed(4), sumSaved('fuel').toFixed(1), lastFuel ? journalFuel(lastFuel).end.toFixed(4) : '—'];
  const totals = $('driverJournalTotals');
  if (totals) Array.from(totals.cells).forEach((cell, i) => {
    cell.textContent = cells[i];
    cell.title = ['Количество всех путёвок, включая незакрытые', 'Сумма пробега, км, включая незакрытые', 'Последний введённый конечный одометр, км', 'Сумма нормативного расхода, включая предварительный', 'Сумма заправок, включая незакрытые', 'Последний расчётный остаток, включая предварительный'][i];
  });
  const overlay = $('journalOverlay');
  if (selectedJournalEntryId && !overlay.classList.contains('hidden')) showJournalEntry(selectedJournalEntryId, false);else if (!selectedJournalEntryId) closeJournalEntry();
  filterDriverJournalRows();
}
let driverJournalLastTap = {
  id: null,
  time: 0
};
function selectDriverJournalRow(id) {
  selectedJournalEntryId = id;
  document.querySelectorAll('#driverRows tr[data-entry-id]').forEach(tr => tr.classList.toggle('latest-date-row', tr.dataset.entryId === id));
  const now = Date.now();
  if (driverJournalLastTap.id === id && now - driverJournalLastTap.time < 420) {
    driverJournalLastTap = {
      id: null,
      time: 0
    };
    editDriverJournalRow(id);
  } else driverJournalLastTap = {
    id,
    time: now
  };
}
function editDriverJournalRow(id) {
  selectedJournalEntryId = id;
  driverJournalLastTap = {
    id: null,
    time: 0
  };
  startEntryEdit(id, 'driver', true);
}
function navigateJournalPreview(direction) {
  const current = db.entries.find(e => e.id === selectedJournalEntryId);
  if (!current) return;
  const rows = db.entries.filter(e => e.carId === current.carId && e.date).sort((a, b) => a.date.localeCompare(b.date) || (a.createdAt || '').localeCompare(b.createdAt || ''));
  const index = rows.findIndex(e => e.id === current.id),
    next = rows[index + direction];
  if (next) {
    if (journalMonth !== next.date.slice(0, 7)) {
      journalMonth = next.date.slice(0, 7);
      selectedJournalEntryId = next.id;
      renderDriverJournal();
    }
    showJournalEntry(next.id, false);
  }
}
function showJournalEntry(id, scroll = true) {
  selectedJournalEntryId = id;
  document.querySelectorAll('#driverRows tr[data-entry-id]').forEach(tr => tr.classList.toggle('latest-date-row', tr.dataset.entryId === id));
  const e = db.entries.find(x => x.id === id);
  if (!e) return;
  const d = db.drivers.find(x => x.id === e.driverId);
  const box = $('journalDetail');
  box.classList.remove('hidden');
  const car = db.cars.find(c => c.id === e.carId);
  const line = (label, value) => {
    const icon = label === 'Дата' ? '▦' : label === 'Автомобиль' ? '🚙' : label === 'Водитель' ? '♙' : label.startsWith('Одометр, выезд, км') ? '↗' : label === 'Заправил, л' ? '⛽' : label === 'Остаток выезд, л' ? '◉' : label.startsWith('Остаток') ? '◉' : label.startsWith('Расход') ? '▤' : label.startsWith('Одометр') ? '↩' : '▰';
    const highlight = label.startsWith('Одометр') || label.startsWith('Остаток') || label === 'Заправил, л' ? ' waybill-value-accent' : '';
    return '<div class="waybill-info-row"><div class="waybill-label"><span>' + esc(label) + '</span></div><div class="waybill-value' + highlight + '">' + esc(value) + '</div></div>';
  };
  const dateRu = e.date ? e.date.slice(8, 10) + '.' + e.date.slice(5, 7) + '.' + e.date.slice(0, 4) : '—';
  const present = v => v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v));
  const fuelFmt = v => present(v) ? Number(v).toFixed(4) : '—';
  const kmValue = present(e.km) ? Number(e.km) : present(e.odoEnd) && present(e.odoStart) && Number(e.odoEnd) >= Number(e.odoStart) ? Number(e.odoEnd) - Number(e.odoStart) : null;
  const fuelRate = car ? norm(car, e.date) : null;
  const fuelUsed = present(e.consumption) ? Number(e.consumption) : kmValue !== null && Number.isFinite(fuelRate) ? round(kmValue * fuelRate / 100) : null;
  const fuelEnding = present(e.fuelEnd) ? Number(e.fuelEnd) : fuelUsed !== null && present(e.fuelStart) ? round(Number(e.fuelStart) + (present(e.fuel) ? Number(e.fuel) : 0) - fuelUsed) : null;
  const estimated = !isClosedEntry(e);
  const navigationRows = db.entries.filter(x => x.carId === e.carId && x.date).sort((a, b) => a.date.localeCompare(b.date) || (a.createdAt || '').localeCompare(b.createdAt || ''));
  const navigationIndex = navigationRows.findIndex(x => x.id === id);
  box.innerHTML = `<div class="journal-detail-top waybill-title-row"><strong>Путевой лист ${e.historical ? e.weekend ? '· Выходной' : '· Архив' : '№ ' + esc(e.sheet || '—')}</strong><button class="journal-detail-close" type="button" onclick="closeJournalEntry()" aria-label="Закрыть просмотр" title="Закрыть просмотр">×</button></div><div class="waybill-fields">` + line('Дата', dateRu) + line('Автомобиль', (car === null || car === void 0 ? void 0 : car.plate) || '—') + line('Водитель', (d === null || d === void 0 ? void 0 : d.name) || '—') + line('Одометр, выезд, км', fmtOdo(e.odoStart)) + line('Заправил, л', num(e.fuel).toFixed(1)) + line('Остаток выезд, л', num(e.fuelStart).toFixed(4)) + line(estimated ? 'Остаток расчётный, л' : 'Остаток возвр., л', fuelFmt(fuelEnding)) + line(estimated ? 'Расход по норме, л' : 'Расход по норме, л', fuelFmt(fuelUsed)) + line('Одометр, возвр., км', e.odoEnd !== null && e.odoEnd !== undefined && e.odoEnd !== '' ? fmtOdo(e.odoEnd) : '—') + line('Пробег, км', e.km !== null && e.km !== undefined && e.km !== '' ? String(e.km) : e.odoEnd != null && e.odoStart != null && Number(e.odoEnd) >= Number(e.odoStart) ? String(Number(e.odoEnd) - Number(e.odoStart)) : '—') + `</div>${e.photoId ? `<button type="button" onclick="viewPhoto('${esc(e.photoId)}')">Фото</button>` : ''}`;
  let actionHtml = `<div class="waybill-unified-actions ${isClosedEntry(e) ? 'waybill-nav-only' : ''}"><button class="waybill-edge-arrow" type="button" onclick="navigateJournalPreview(-1)" ${navigationIndex <= 0 ? 'disabled' : ''} aria-label="Предыдущая путёвка" title="Предыдущая путёвка">‹</button>`;
  if (!isClosedEntry(e)) {
    actionHtml += '<button type="button" onclick="closeStoredEntry(\'' + esc(e.id) + '\')" aria-label="Закрыть путевой лист" title="Закрыть путевой лист"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l4 4L19 6"/></svg></button><button type="button" onclick="startEntryEdit(\'' + esc(e.id) + '\',\'driver\')" aria-label="Изменить путевой лист" title="Изменить"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16 4l4 4L9 19l-5 1 1-5L16 4z"/></svg></button><button type="button" class="danger" onclick="deleteEntryRecord(\'' + esc(e.id) + '\',\'driver\')" aria-label="Удалить путевой лист" title="Удалить"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M6 6l1 15h10l1-15M10 10v7M14 10v7"/></svg></button>';
  }
  actionHtml += `<button class="waybill-edge-arrow" type="button" onclick="navigateJournalPreview(1)" ${navigationIndex >= navigationRows.length - 1 ? 'disabled' : ''} aria-label="Следующая путёвка" title="Следующая путёвка">›</button></div>`;
  box.innerHTML += actionHtml;
  const overlay = $('journalOverlay');
  overlay.classList.remove('hidden');
  overlay.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
  if (scroll) box.scrollTop = 0;
}
function closeJournalEntry() {
  const overlay = $('journalOverlay');
  overlay.classList.add('hidden');
  overlay.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
}
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !$('journalOverlay').classList.contains('hidden')) closeJournalEntry();
});
function recordDriverControls(e) {
  if (e.weekend) return '<p class="muted">Выходной день: водитель и путевой лист не назначаются.</p>';
  if (isClosedEntry(e)) return '<p class="muted">Закрытая путёвка защищена от изменения водителя.</p>';
  const opts = '<option value="">— Выберите водителя —</option>' + db.drivers.map(d => '<option value="' + esc(d.id) + '"' + (d.id === e.driverId ? ' selected' : '') + '>' + esc(d.name) + '</option>').join('');
  return '<div style="margin-top:14px;padding:12px;background:#edf3fa;border-radius:10px"><label for="assignedDriver_' + esc(e.id) + '">Водитель</label><select id="assignedDriver_' + esc(e.id) + '" style="max-width:100%;width:100%;margin:8px 0">' + opts + '</select><button type="button" onclick="saveRecordDriver(\'' + esc(e.id) + '\')">Сохранить водителя</button></div>';
}
function saveRecordDriver(id) {
  var _$26, _db21, _db21$editLog;
  const e = db.entries.find(x => x.id === id);
  if (!e || e.weekend || isClosedEntry(e)) return alert('Водителя для этой записи изменять нельзя.');
  const selected = (_$26 = $('assignedDriver_' + id)) === null || _$26 === void 0 ? void 0 : _$26.value;
  if (!selected || !db.drivers.some(d => d.id === selected)) return alert('Выберите водителя из справочника. Если его нет, сначала добавьте в справочник.');
  if (selected === e.driverId) return alert('Этот водитель уже назначен.');
  if (!confirm('Назначить водителя на ' + e.date + '? Пробег и остатки топлива не изменятся.')) return;
  ((_db21$editLog = (_db21 = db).editLog) !== null && _db21$editLog !== void 0 ? _db21$editLog : _db21.editLog = []).push({
    time: new Date().toISOString(),
    action: 'assign_driver',
    id: e.id,
    previousDriverId: e.driverId || null,
    newDriverId: selected
  });
  e.driverId = selected;
  persist();
  if (!$('managerDetail').classList.contains('hidden')) showManagerSheet(id);else showJournalEntry(id);
}
let editingEntryId = null,
  editingReturn = 'driver',
  unifiedMode = 'view';
function unifiedDraft() {
  const car = db.cars.find(c => c.id === $('unifiedCar').value),
    start = startingValues(car);
  return {
    id: null,
    carId: car === null || car === void 0 ? void 0 : car.id,
    date: $('editDate').value || today(),
    odoStart: start.odo,
    fuelStart: start.fuel,
    status: 'added'
  };
}
function currentUnifiedEntry() {
  return unifiedMode === 'new' ? unifiedDraft() : db.entries.find(x => x.id === editingEntryId);
}
function refreshUnifiedNew() {
  var _e$odoStart, _e$fuelStart, _e$odoStart2;
  if (unifiedMode !== 'new') return;
  const e = unifiedDraft(),
    car = db.cars.find(c => c.id === e.carId);
  $('editCarSummary').textContent = (car === null || car === void 0 ? void 0 : car.plate) || '—';
  $('editOdoStart').value = (_e$odoStart = e.odoStart) !== null && _e$odoStart !== void 0 ? _e$odoStart : '';
  $('editFuelStart').value = (_e$fuelStart = e.fuelStart) !== null && _e$fuelStart !== void 0 ? _e$fuelStart : '';
  $('editOdoSummary').textContent = (_e$odoStart2 = e.odoStart) !== null && _e$odoStart2 !== void 0 ? _e$odoStart2 : '—';
  $('editFuelSummary').textContent = e.fuelStart != null ? Number(e.fuelStart).toFixed(4) : '—';
  $('editOdometer').value = '';
  $('editKm').value = '';
  previewEntryEdit();
}
function updateUnifiedSheetNumber(value) {
  $('editSheetNumber').value = value;
  $('uwViewNumber').textContent = value || '—';
  $('unifiedWaybillTitle').textContent = 'Путевой лист №';
}
function unifiedWaybillRows() {
  const e = currentUnifiedEntry();
  return e ? db.entries.filter(x => x.carId === e.carId && x.date).sort((a, b) => a.date.localeCompare(b.date) || (a.createdAt || '').localeCompare(b.createdAt || '')) : [];
}
function unifiedUpdateButtons() {
  const e = currentUnifiedEntry(),
    viewing = unifiedMode === 'view',
    rows = viewing ? unifiedWaybillRows() : [],
    i = rows.findIndex(x => x.id === editingEntryId);
  $('uwPrevious').disabled = i <= 0;
  $('uwNext').disabled = i < 0 || i >= rows.length - 1;
  $('uwClose').disabled = !e || isClosedEntry(e) || !!e.weekend || !!e.historical;
  $('uwDelete').disabled = !e || !!lastEditableEntry(editingEntryId);
  $('unifiedEditButton').disabled = !e || !!lastEditableEntry(editingEntryId);
}
function waybillShortName(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  return parts.length > 1 ? parts[0] + ' ' + parts.slice(1, 3).map(x => x.charAt(0).toUpperCase() + '.').join(' ') : parts.join(' ');
}
function unifiedUpdateValues() {
  var _db$cars$find5, _db$drivers$find0;
  const e = currentUnifiedEntry();
  if (!e) return;
  const present = x => x !== null && x !== undefined && x !== '' && Number.isFinite(Number(x));
  const fmt4 = x => present(x) ? Number(x).toFixed(4) : '—';
  const km = present($('editKm').value) ? Number($('editKm').value) : present(e.km) ? Number(e.km) : null;
  const end = present($('editOdometer').value) ? Number($('editOdometer').value) : present(e.odoEnd) ? Number(e.odoEnd) : null;
  $('unifiedWaybillTitle').textContent = 'Путевой лист №';
  $('uwViewNumber').textContent = $('editSheetNumber').value.trim() || '—';
  $('uwViewDate').textContent = $('editDateDisplay').value || '—';
  $('uwViewCar').textContent = ((_db$cars$find5 = db.cars.find(c => c.id === e.carId)) === null || _db$cars$find5 === void 0 ? void 0 : _db$cars$find5.plate) || '—';
  $('uwViewDriver').textContent = waybillShortName((_db$drivers$find0 = db.drivers.find(d => d.id === e.driverId)) === null || _db$drivers$find0 === void 0 ? void 0 : _db$drivers$find0.name) || '—';
  $('uwViewOdoStart').textContent = present(e.odoStart) ? Number(e.odoStart).toLocaleString('ru-RU') : '—';
  $('uwViewRefuel').textContent = present(e.fuel) ? Number(e.fuel).toFixed(1) : '0.0';
  $('uwViewFuelStart').textContent = fmt4(e.fuelStart);
  $('uwViewOdoEnd').textContent = end !== null ? end.toLocaleString('ru-RU') : '—';
  $('uwViewKm').textContent = km !== null ? String(km) : '—';
}
function setUnifiedMode(mode) {
  unifiedMode = mode;
  $('entryEdit').dataset.waybillMode = mode;
  const viewing = mode === 'view',
    fresh = mode === 'new';
  $('uwNumberInput').classList.toggle('hidden', viewing);
  $('uwViewNumber').classList.toggle('hidden', !viewing);
  $('uwNumberInput').value = $('editSheetNumber').value;
  $('unifiedWaybillTitle').classList.remove('hidden');
  $('uwToolbar').classList.toggle('hidden', !viewing);
  $('uwSaveActions').classList.toggle('hidden', viewing);
  $('unifiedCar').classList.toggle('hidden', !fresh);
  $('unifiedDriver').classList.toggle('hidden', !fresh);
  ['Date', 'Refuel', 'OdoEnd', 'Km'].forEach(key => {
    $('uwView' + key).classList.toggle('hidden', !viewing);
    const input = {
      Date: 'editDateDisplay',
      Refuel: 'editRefuel',
      OdoEnd: 'editOdometer',
      Km: 'editKm'
    }[key];
    $(input).classList.toggle('hidden', viewing);
  });
  ['Car', 'Driver'].forEach(key => $('uwView' + key).classList.toggle('hidden', fresh));
  ['editOdometer', 'editKm', 'editRefuel', 'editDateDisplay'].forEach(id => $(id).readOnly = viewing);
  $('editSheetNumber').disabled = viewing;
  const e = currentUnifiedEntry();
  $('editCloseWaybill').disabled = !!e && (isClosedEntry(e) || !!e.weekend || !!e.historical);
  unifiedUpdateValues();
  if (viewing) unifiedUpdateButtons();
  previewEntryEdit();
}
function enableUnifiedEdit() {
  var _currentUnifiedEntry;
  const reason = lastEditableEntry(editingEntryId);
  if (reason) return alert(reason);
  setUnifiedMode('edit');
  $('editSheetNumber').disabled = !!((_currentUnifiedEntry = currentUnifiedEntry()) !== null && _currentUnifiedEntry !== void 0 && _currentUnifiedEntry.historical);
}
function openUnifiedNew() {
  var _db$cars$, _db$drivers$;
  editingEntryId = null;
  editingReturn = 'driver';
  const carId = $('journalCar').value || $('vehicle').value || ((_db$cars$ = db.cars[0]) === null || _db$cars$ === void 0 ? void 0 : _db$cars$.id);
  $('unifiedCar').innerHTML = db.cars.map(c => '<option value="' + esc(c.id) + '">' + esc(c.plate) + '</option>').join('');
  $('unifiedDriver').innerHTML = db.drivers.map(d => '<option value="' + esc(d.id) + '">' + esc(d.name) + '</option>').join('');
  $('unifiedCar').value = carId;
  $('unifiedDriver').value = $('driverId').value || ((_db$drivers$ = db.drivers[0]) === null || _db$drivers$ === void 0 ? void 0 : _db$drivers$.id) || '';
  $('editDate').value = today();
  $('editDateDisplay').value = editDateToDisplay(today());
  $('editSheetNumber').value = '';
  $('editRefuel').value = '0';
  unifiedMode = 'new';
  refreshUnifiedNew();
  ['driver', 'driverJournal', 'manager', 'managerDetail', 'settings', 'documents'].forEach(id => $(id).classList.add('hidden'));
  $('entryEdit').classList.remove('hidden');
  setUnifiedMode('new');
  $('entryEdit').scrollTop = 0;
  window.scrollTo(0, 0);
  return true;
}
function saveUnifiedWaybill(closeAfter = false) {
  if (unifiedMode === 'view') return;
  if (unifiedMode !== 'new') return saveEntryEdit(closeAfter);
  if (!syncEditDate()) return alert('Проверьте дату путёвки.');
  const vals = {
    date: $('editDate').value,
    vehicle: $('unifiedCar').value,
    driverId: $('unifiedDriver').value,
    sheet: $('editSheetNumber').value,
    odoEnd: $('editOdometer').value,
    km: $('editKm').value,
    fuel: $('editRefuel').value
  };
  Object.keys(vals).forEach(id => $(id).value = vals[id]);
  setEntryMode('manual');
  return saveEntry(closeAfter);
}
function navigateUnifiedWaybill(direction) {
  const rows = unifiedWaybillRows();
  const i = rows.findIndex(x => x.id === editingEntryId),
    next = rows[i + direction];
  if (next) startEntryEdit(next.id, editingReturn, true);
}
function closeUnifiedCurrent() {
  if (unifiedMode !== 'view') return;
  const e = currentUnifiedEntry();
  if (!e) return;
  closeStoredEntry(e.id);
  if (isClosedEntry(e)) startEntryEdit(e.id, editingReturn, true);
}
function deleteUnifiedCurrent() {
  if (unifiedMode !== 'view') return;
  const e = currentUnifiedEntry();
  if (e) deleteEntryRecord(e.id, editingReturn);
}
function lastEditableEntry(id) {
  const e = db.entries.find(x => x.id === id);
  if (!e) return 'Запись не найдена';
  if (isClosedEntry(e)) {
    if (GarageCloud.role() && GarageCloud.role() !== 'admin') return 'Исправление закрытого листа доступно администратору';
    const latest = db.entries.filter(x => x.carId === e.carId && isClosedEntry(x)).sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || '').localeCompare(a.createdAt || ''))[0];
    if ((latest === null || latest === void 0 ? void 0 : latest.id) !== e.id) return 'В режиме отладки можно исправить только последнюю закрытую путёвку автомобиля';
    if (db.entries.some(x => x.carId === e.carId && x.id !== e.id && x.date > e.date)) return 'Существуют более поздние путёвки автомобиля';
    return '';
  }
  const later = db.entries.some(x => x.carId === e.carId && x.id !== e.id && (x.date > e.date || x.date === e.date && (x.createdAt || '') > (e.createdAt || '')));
  if (later && db.entries.some(x => x.carId === e.carId && x.id !== e.id && isClosedEntry(x))) return 'Есть другие закрытые путёвки по автомобилю. Для изменения последовательности требуется корректировка.';
  return '';
}
function entryEditNumbers(e) {
  const endText = $('editOdometer').value,
    fuelText = $('editRefuel').value;
  const end = Number(endText),
    fuel = fuelText === '' ? 0 : Number(fuelText),
    km = end - e.odoStart;
  const rate = norm(db.cars.find(c => c.id === e.carId), $('editDate').value || e.date),
    used = rate === null ? NaN : round(km * rate / 100);
  const ending = round(e.fuelStart + fuel - used);
  const valid = endText !== '' && Number.isSafeInteger(end) && end >= e.odoStart && Number.isFinite(fuel) && fuel >= 0 && Number.isFinite(rate) && rate >= 0 && ending >= 0 && (!e.weekend || km === 0 && fuel === 0);
  return {
    end,
    km,
    fuel,
    used,
    ending,
    valid
  };
}
function editDateToDisplay(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '')) return '';
  const [y, m, d] = iso.split('-');
  return d + '.' + m + '.' + y.slice(2);
}
function openWaybillDatePicker() {
  const picker = $('uwNativeDatePicker'),
    iso = $('editDate').value;
  if (!picker || unifiedMode === 'view') return;
  picker.value = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso : today();
  try {
    picker.showPicker();
  } catch (e) {
    picker.focus();
    picker.click();
  }
}
function applyWaybillDatePicker(value) {
  if (!value) return;
  $('editDate').value = value;
  $('editDateDisplay').value = editDateToDisplay(value);
  previewEntryEdit();
}
function syncEditDate() {
  const value = $('editDateDisplay').value.trim(),
    m = value.match(/^(\d{1,2})\.(\d{1,2})\.(\d{2}|\d{4})$/);
  if (!m) {
    $('editDate').value = '';
    previewEntryEdit();
    return false;
  }
  const year = m[3].length === 2 ? '20' + m[3] : m[3],
    iso = year + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0');
  const d = new Date(iso + 'T00:00:00Z');
  if (!Number.isFinite(d.getTime()) || d.toISOString().slice(0, 10) !== iso) {
    $('editDate').value = '';
    previewEntryEdit();
    return false;
  }
  $('editDate').value = iso;
  $('editDateDisplay').value = editDateToDisplay(iso);
  previewEntryEdit();
  return true;
}
function editOdoChanged() {
  const e = currentUnifiedEntry();
  if (!e) return;
  const value = $('editOdometer').value,
    start = Number(e.odoStart);
  $('editKm').value = value !== '' && Number.isSafeInteger(+value) && +value >= start ? String(+value - start) : '';
  previewEntryEdit();
}
function editKmChanged() {
  const e = currentUnifiedEntry();
  if (!e) return;
  const value = $('editKm').value,
    start = Number(e.odoStart);
  $('editOdometer').value = value !== '' && Number.isSafeInteger(+value) && +value >= 0 && Number.isFinite(start) ? String(start + +value) : '';
  previewEntryEdit();
}
function previewEntryEdit() {
  var _ref4, _ref5;
  const e = currentUnifiedEntry();
  if (!e) return;
  const n = entryEditNumbers(e);
  $('editFuelUsed').value = Number.isFinite(n.used) && n.km >= 0 ? n.used : '';
  $('editFuelEnd').value = Number.isFinite(n.ending) && n.km >= 0 ? n.ending : '';
  const saved = unifiedMode === 'view' && isClosedEntry(e);
  $('editUsedSummary').textContent = ((_ref4 = saved && Number.isFinite(e.consumption) ? e.consumption : Number.isFinite(n.used) && n.km >= 0 ? n.used : null) === null || _ref4 === void 0 ? void 0 : _ref4.toFixed(4)) || '—';
  $('editEndSummary').textContent = ((_ref5 = saved && Number.isFinite(e.fuelEnd) ? e.fuelEnd : Number.isFinite(n.ending) && n.km >= 0 ? n.ending : null) === null || _ref5 === void 0 ? void 0 : _ref5.toFixed(4)) || '—';
  $('editCalc').textContent = isClosedEntry(e) ? n.valid ? 'Статус «Закрыта» сохранится.' : 'Проверьте показания и остаток топлива.' : 'Контроль расчётов выполняется при закрытии путёвки.';
}
function startEntryEdit(id, mode, viewOnly = false) {
  var _e$odoStart3, _e$fuelStart2, _e$odoStart4, _e$odoEnd, _e$km3, _e$fuel2;
  const reason = lastEditableEntry(id);
  if (reason && !viewOnly) return alert(reason);
  closeJournalEntry();
  const e = db.entries.find(x => x.id === id);
  editingEntryId = id;
  editingReturn = mode;
  unifiedMode = viewOnly ? 'view' : 'edit';
  // Compact editor displays vehicle and driver in the identity row.
  $('editDate').value = e.date;
  $('editDateDisplay').value = editDateToDisplay(e.date);
  $('editSheetNumber').value = e.sheet || '';
  $('editSheetNumber').disabled = !!e.historical;
  $('editCar').value = (db.cars.find(c => c.id === e.carId) || {}).plate || '';
  $('editDriver').value = (db.drivers.find(d => d.id === e.driverId) || {}).name || '';
  $('editOdoStart').value = (_e$odoStart3 = e.odoStart) !== null && _e$odoStart3 !== void 0 ? _e$odoStart3 : '';
  $('editFuelStart').value = (_e$fuelStart2 = e.fuelStart) !== null && _e$fuelStart2 !== void 0 ? _e$fuelStart2 : '';
  $('editCarSummary').textContent = $('editCar').value;
  $('editDriverSummary').textContent = $('editDriver').value;
  $('editOdoSummary').textContent = (_e$odoStart4 = e.odoStart) !== null && _e$odoStart4 !== void 0 ? _e$odoStart4 : '—';
  $('editFuelSummary').textContent = Number.isFinite(Number(e.fuelStart)) ? Number(e.fuelStart).toFixed(4) : '—';
  $('editOdometer').value = (_e$odoEnd = e.odoEnd) !== null && _e$odoEnd !== void 0 ? _e$odoEnd : '';
  $('editKm').value = (_e$km3 = e.km) !== null && _e$km3 !== void 0 ? _e$km3 : '';
  $('editRefuel').value = (_e$fuel2 = e.fuel) !== null && _e$fuel2 !== void 0 ? _e$fuel2 : '';
  previewEntryEdit();
  ['driver', 'driverJournal', 'manager', 'managerDetail', 'settings', 'documents'].forEach(x => $(x).classList.add('hidden'));
  $('entryEdit').classList.remove('hidden');
  setUnifiedMode(viewOnly ? 'view' : 'edit');
  $('editCloseWaybill').hidden = isClosedEntry(e) || !!e.weekend || !!e.historical;
  window.scrollTo(0, 0);
}
function cancelEntryEdit() {
  editingEntryId = null;
  unifiedMode = 'view';
  $('entryEdit').classList.add('hidden');
  if (editingReturn === 'manager') tab('manager');else showDriverJournal();
}
function saveEntryEdit(closeAfter = false) {
  var _db22, _db22$editLog;
  const reason = lastEditableEntry(editingEntryId);
  if (reason) return alert(reason);
  syncEditDate();
  const e = db.entries.find(x => x.id === editingEntryId),
    n = entryEditNumbers(e),
    sheet = $('editSheetNumber').value.trim(),
    newDate = $('editDate').value,
    newYear = Number(newDate.slice(0, 4));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(newDate) || !Number.isInteger(newYear) || new Date(newDate + 'T00:00:00Z').toISOString().slice(0, 10) !== newDate) return alert('Проверьте дату путёвки.');
  if (db.entries.some(x => x.id !== e.id && x.carId === e.carId && x.date > newDate)) return alert('Дата не может быть раньше более поздней путёвки этого автомобиля.');
  if (db.entries.some(x => x.id !== e.id && x.carId === e.carId && isClosedEntry(x) && x.date === newDate && (x.createdAt || '') > (e.createdAt || ''))) return alert('Проверьте последовательность путёвок за выбранную дату.');
  const endText = $('editOdometer').value.trim(),
    fuelText = $('editRefuel').value.trim();
  if (endText !== '' && (!Number.isSafeInteger(+endText) || +endText < 0)) return alert('Проверьте одометр.');
  if (fuelText !== '' && (!Number.isFinite(+fuelText) || +fuelText < 0)) return alert('Проверьте заправку.');
  if (!e.historical && (!/^\d+$/.test(sheet) || db.entries.some(x => x.id !== e.id && x.year === newYear && x.sheet === sheet))) return alert('Проверьте номер путевого листа: он должен быть числовым и уникальным в году.');
  if (isClosedEntry(e) && (!n.valid || !Number.isFinite(e.odoStart) || !Number.isFinite(e.fuelStart))) return alert('Проверьте одометр, заправку и остаток топлива. Закрытая путёвка должна сохранить корректные расчёты.');
  if (!confirm(closeAfter ? 'Сохранить данные и закрыть путёвку за ' + newDate + '?' : 'Сохранить исправленную путёвку за ' + newDate + '?')) return;
  const wasClosed = isClosedEntry(e),
    oldStatus = e.status;
  const before = {
    date: e.date,
    year: e.year,
    sheet: e.sheet,
    odoEnd: e.odoEnd,
    km: e.km,
    fuel: e.fuel,
    consumption: e.consumption,
    fuelEnd: e.fuelEnd
  };
  e.date = newDate;
  e.year = newYear;
  e.sheet = e.historical ? '' : sheet;
  e.odoEnd = endText === '' ? null : +endText;
  e.km = endText === '' || !Number.isFinite(e.odoStart) ? null : +endText >= e.odoStart ? +endText - e.odoStart : null;
  e.fuel = fuelText === '' ? null : +fuelText;
  e.consumption = wasClosed ? n.used : null;
  e.fuelEnd = wasClosed ? n.ending : null;
  e.rate = wasClosed ? norm(db.cars.find(c => c.id === e.carId), e.date) : null;
  e.status = wasClosed ? oldStatus : 'added';
  ((_db22$editLog = (_db22 = db).editLog) !== null && _db22$editLog !== void 0 ? _db22$editLog : _db22.editLog = []).push({
    time: new Date().toISOString(),
    action: 'edit',
    id: e.id,
    before,
    after: {
      date: e.date,
      year: e.year,
      sheet: e.sheet,
      odoEnd: e.odoEnd,
      km: e.km,
      fuel: e.fuel,
      consumption: e.consumption,
      fuelEnd: e.fuelEnd
    }
  });
  persist();
  if (closeAfter && !wasClosed) {
    closeStoredEntry(e.id);
    if (isClosedEntry(e)) {
      cancelEntryEdit();
      return;
    }
    alert('Данные сохранены, но путёвка пока не закрыта. Проверьте сообщение о причине.');
    return;
  }
  cancelEntryEdit();
  showSavedWaybillPreview(e.id);
}
function deleteEntryRecord(id, mode) {
  var _db23, _db23$editLog;
  const reason = lastEditableEntry(id);
  if (reason) return alert(reason);
  const e = db.entries.find(x => x.id === id);
  if (!confirm('Удалить запись за ' + e.date + '? Это действие удалит её из журнала.')) return;
  ((_db23$editLog = (_db23 = db).editLog) !== null && _db23$editLog !== void 0 ? _db23$editLog : _db23.editLog = []).push({
    time: new Date().toISOString(),
    action: 'delete',
    entry: {
      ...e
    }
  });
  db.entries = db.entries.filter(x => x.id !== id);
  persist();
  if (mode === 'manager') tab('manager');else showDriverJournal();
}
let entryMode = 'manual';
function setEntryMode(mode) {
  entryMode = mode;
  $('photoPanel').classList.toggle('hidden', mode !== 'photo');
  $('manualBtn').className = mode === 'manual' ? '' : 'secondary';
  $('photoBtn').className = mode === 'photo' ? '' : 'secondary';
}
let previewObjectUrl = null;
function showSheetPhoto(event) {
  var _event$target$files6;
  const f = (_event$target$files6 = event.target.files) === null || _event$target$files6 === void 0 ? void 0 : _event$target$files6[0];
  $('photoChecked').checked = false;
  if (previewObjectUrl) URL.revokeObjectURL(previewObjectUrl);
  $('photoPreview').classList.add('hidden');
  if (!f) return;
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.type) || f.size > 8 * 1024 * 1024) {
    event.target.value = '';
    return alert('Допустимы JPG, PNG или WebP до 8 МБ');
  }
  previewObjectUrl = URL.createObjectURL(f);
  $('photoPreview').src = previewObjectUrl;
  $('photoPreview').classList.remove('hidden');
}
function photoDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('garage-gsm-photos', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('photos');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function storePhoto(id, file) {
  const db = await photoDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('photos', 'readwrite');
    tx.objectStore('photos').put(file, id);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || Error('Ошибка записи'));
    };
  });
}
async function viewPhoto(id) {
  try {
    const db = await photoDb();
    const blob = await new Promise((resolve, reject) => {
      const tx = db.transaction('photos', 'readonly');
      const req = tx.objectStore('photos').get(id);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (!blob) return alert('Фотография не найдена на этом устройстве');
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch (err) {
    alert('Не удалось открыть фото: ' + err.message);
  }
}
document.addEventListener('change', e => {
  if (e.target.id === 'normCar') renderNorms();
});
init();
const waybillInputModeKey = 'garage_waybill_input_mode_legacy';
function setWaybillInputMode(mode) {
  if (mode !== 'km' && mode !== 'odo') return;
  try {
    localStorage.setItem(waybillInputModeKey, mode);
  } catch (e) {}
  applyWaybillInputMode();
}
function applyWaybillInputMode() {
  let mode = 'km';
  try {
    mode = localStorage.getItem(waybillInputModeKey) === 'odo' ? 'odo' : 'km';
  } catch (e) {}
  [['km', 'odoEnd', 'newModeKm', 'newModeOdo'], ['editKm', 'editOdometer', 'editModeKm', 'editModeOdo']].forEach(ids => {
    const a = $(ids[0]),
      b = $(ids[1]),
      x = $(ids[2]),
      y = $(ids[3]);
    if (!a || !b) return;
    const ra = a.closest('.sheet-row'),
      rb = b.closest('.sheet-row');
    if (ra) ra.style.display = mode === 'km' ? '' : 'none';
    if (rb) rb.style.display = mode === 'odo' ? '' : 'none';
    if (x) {
      x.classList.toggle('selected-input-mode', mode === 'km');
      x.setAttribute('aria-pressed', String(mode === 'km'));
    }
    if (y) {
      y.classList.toggle('selected-input-mode', mode === 'odo');
      y.setAttribute('aria-pressed', String(mode === 'odo'));
    }
  });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', applyWaybillInputMode);else applyWaybillInputMode();
// Put the waybill overlay directly under body: fixed positioning inside main is clipped/stacked below the app header on iOS.
function mountUnifiedWaybillOverlay() {
  const card = document.getElementById('entryEdit');
  if (card && card.parentElement !== document.body) document.body.appendChild(card);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountUnifiedWaybillOverlay);else mountUnifiedWaybillOverlay();