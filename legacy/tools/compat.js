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
