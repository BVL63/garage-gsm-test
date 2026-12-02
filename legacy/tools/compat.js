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
  window.legacyBackupWindow = function () { return window.open('about:blank', '_blank'); };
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
