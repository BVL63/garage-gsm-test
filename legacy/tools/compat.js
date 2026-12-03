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
    var preview = window.open('about:blank', '_blank');
    if (!preview) return alert('Разрешите открытие вкладок Safari и повторите сохранение.');
    var page = preview.document;
    page.title = name;
    page.body.textContent = 'Подготовка файла…';
    Promise.resolve().then(function () {
      return navigator.serviceWorker.register('./backup-worker.js', {scope: './'});
    }).then(function () {
      return navigator.serviceWorker.ready;
    }).then(function () {
      var url = new URL('./backup-files/' + name, location.href);
      url.searchParams.set('id', Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-'));
      return caches.open('allo-legacy-json-v2').then(function (cache) {
        return cache.put(url.href, new Response(blob, {headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Content-Disposition': 'attachment; filename="' + name + '"',
          'Cache-Control': 'no-store'
        }})).then(function () {
          page.body.textContent = 'Откройте файл и выберите «Поделиться» → «Сохранить в Файлы». ';
          var link = page.createElement('a');
          link.href = url.href;
          link.textContent = name;
          page.body.appendChild(link);
        });
      });
    }).catch(function () {
      page.body.textContent = 'Safari не смог подготовить файл. Откройте приложение в обычной вкладке Safari и повторите сохранение.';
    });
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
