const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const babel = require('@babel/core');
const postcss = require('postcss');
const autoprefixer = require('autoprefixer');
const esbuild = require('esbuild');
const acorn = require('acorn');
const { JSDOM } = require('jsdom');

const output = path.resolve(__dirname, '..');
const version = '0.7.28-legacy.1';
const targets = { safari: '12', ios: '12' };
let html = fs.readFileSync(path.join(output, '..', 'index.html'), 'utf8').replace(/\r\n/g, '\n');
function replaceOnce(input, from, to) {
  assert.ok(input.includes(from), 'Source changed: ' + from);
  return input.replace(from, () => to);
}
const scriptPattern = /<script src="https:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/xlsx\/0\.18\.5\/xlsx\.full\.min\.js"><\/script><script>([\s\S]*?)<\/script>/;
const scripts = html.match(scriptPattern);
assert.ok(scripts);
assert.equal((html.match(/<script\b/g) || []).length, 2);
let app = scripts[1];
app = replaceOnce(app, "const KEY='garage_gsm_proto_v1';", "const SOURCE_KEY='garage_gsm_proto_v1';\nconst KEY='garage_gsm_proto_v1_legacy';");
app = replaceOnce(app, 'db=JSON.parse(localStorage.getItem(KEY))', 'db=JSON.parse(localStorage.getItem(KEY) ?? localStorage.getItem(SOURCE_KEY))');
app = replaceOnce(app, 'removeEmptyImportedWeekends();refresh();', 'refresh();');
app = replaceOnce(app, "const waybillInputModeKey='garage_waybill_input_mode';", "const waybillInputModeKey='garage_waybill_input_mode_legacy';");
app = replaceOnce(app, "['driver','manager','settings','managerDetail','entryEdit','appSettings','documents'].forEach", "['driver','manager','settings','managerDetail','entryEdit','appSettings','documents','obdPanel','vacations'].forEach");
app = replaceOnce(app, "new Date().toLocaleDateString('en-CA')", "((d)=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'))(new Date())");
const restore = [
  "  if(backup?.format!=='allo-garage-backup'||backup.version!==1)throw Error('Неизвестный формат копии.');",
  '  const next=backup.data;'
].join('\n');
app = replaceOnce(app, restore, `  if(backup?.format && (backup.format!=='allo-garage-backup'||backup.version!==1))throw Error('Неизвестный формат копии.');
  const next=backup?.format ? backup.data : backup;`);
app = replaceOnce(app, 'const raw=localStorage.getItem(KEY);', 'const raw=JSON.stringify(db);');
app = replaceOnce(app, "const existing=JSON.parse(localStorage.getItem(KEY)||'null');", 'const existing=db;');
app = replaceOnce(app, "  document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);", `  if(window.legacyBackupWindow){
    const preview=window.legacyBackupWindow();
    if(!preview){URL.revokeObjectURL(url);return alert('Разрешите открытие вкладок Safari и повторите попытку.');}
    preview.document.title=link.download;
    const instruction=preview.document.createElement('p');
    instruction.textContent='Для сохранения откройте JSON и выберите «Поделиться» → «Сохранить в Файлы».';
    link.textContent='Открыть JSON';
    preview.document.body.appendChild(instruction);
    preview.document.body.appendChild(link);
  }else{
    document.body.appendChild(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
  }`);
app = replaceOnce(app, " if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js',{scope:'./'}).catch(err=>console.warn('Offline setup failed',err));", '');
app = app.replace(/const APP_VERSION=.*?;\s*const TEST_BUILD_ID=.*?;/, `const LEGACY_VERSION='${version}';`);
app = replaceOnce(app, "content.match(/const TEST_BUILD_ID='([^']+)'/)", 'content.match(/name="allo-garage-version" content="([^"]+)"/)');
app = app.replace(/TEST_BUILD_ID/g, 'LEGACY_VERSION')
  .replace('обновления тестовой версии', 'обновления версии Safari 12')
  .replace('Тестовая версия актуальна', 'Версия Safari 12 актуальна')
  .replace('новая тестовая сборка', 'новая сборка Safari 12')
  .replace('номер тестовой сборки', 'номер сборки');
app = app.replace(/  if\('serviceWorker' in navigator\)\{[\s\S]*?\n  \}\n  const target/, '  const target');

const transformed = babel.transformSync(app, {
  babelrc: false,
  configFile: false,
  sourceType: 'script',
  presets: [[require('@babel/preset-env'), {
    targets, modules: false, bugfixes: true, useBuiltIns: 'usage',
    corejs: require('core-js/package.json').version
  }]]
}).code;
const imports = new Set([
  'core-js/modules/es.array.flat-map.js',
  'core-js/modules/es.object.from-entries.js',
  'core-js/modules/es.string.match-all.js'
]);
const appCode = transformed.replace(/^require\("(core-js\/[^"]+)"\);\r?\n/gm, (_, module) => {
  imports.add(module);
  return '';
});
const polyfills = esbuild.buildSync({
  stdin: { contents: [...imports].map(module => `require(${JSON.stringify(module)});`).join('\n'), resolveDir: __dirname },
  bundle: true, minify: true, write: false, target: 'es2017', format: 'iife', legalComments: 'inline'
}).outputFiles[0].text;
const vendor = fs.readFileSync(require.resolve('xlsx/dist/xlsx.full.min.js'), 'utf8');
for (const code of [appCode, polyfills, vendor]) acorn.parse(code, { ecmaVersion: 2019 });

html = html.replace(scriptPattern,
  `<script src="./polyfills.js?v=${version}"></script><script src="./xlsx.js?v=${version}"></script><script src="./app.js?v=${version}"></script>`);
html = html.replace(/<link rel="(?:manifest|apple-touch-icon|icon)"[^>]*>/g, '');
html = html.replace('<title>АЛЛО ГАРАЖ — ТЕСТ</title>', `<title>АЛЛО ГАРАЖ — Safari 12</title><meta name="allo-garage-version" content="${version}">`);
html = html.replace('aria-label="Тестовая версия">ТЕСТ', 'aria-label="Версия Safari 12">Safari 12');
html = html.replace('· ТЕСТ · v0.7.28 ·', `· Safari 12 · v${version} ·`);
html = html.replace(/onclick="(openDirectory|openRelatedCatalog)\(\\'([a-z]+)\\'\)"/g, `onclick="$1('$2')"`);
html = html.replace('position:fixed;inset:0;z-index:10000', 'position:fixed;top:0;right:0;bottom:0;left:0;z-index:10000');

function adaptCss(css) {
  const root = postcss.parse(css);
  root.walkRules(rule => {
    rule.selector = rule.selector.replace(/main:has\(> #driverJournal:not\(\.hidden\)\)/g, 'main.legacy-journal')
      .replace(/\.uw-date-picker-wrap:has\(#editDateDisplay\.hidden\)/g, '.uw-date-picker-wrap.legacy-date-hidden')
      .replace(/:focus-visible/g, ':focus');
  });
  root.walkDecls(decl => {
    const original = decl.value;
    if (decl.prop === 'inset') {
      const offsets = postcss.list.space(original);
      const [top, right = top, bottom = top, left = right] = offsets;
      for (const [prop, value] of Object.entries({ top, right, bottom, left })) {
        decl.cloneBefore({ prop, value });
      }
    }
    if (decl.prop === 'gap' && decl.parent.nodes.some(node => node.prop === 'display' && node.value.includes('grid'))) {
      decl.cloneBefore({ prop: 'grid-gap' });
    }
    if (decl.prop === 'overflow-wrap' && original === 'anywhere') decl.cloneBefore({ value: 'break-word' });
    decl.value = original.replace(/([\d.]+)dvh/g, 'calc(var(--legacy-vh, 1vh) * $1)')
      .replace(/min\(100%,(\d+)px\)(?=,1fr)/g, '$1px');
    const width = decl.value.match(/^min\((\d+(?:vw|%|px)),\s*(\d+px)\)$/);
    if (width && decl.prop === 'width') {
      decl.cloneBefore({ value: width[1] });
      decl.cloneBefore({ prop: 'max-width', value: width[2] });
    } else if (width && decl.prop === 'max-width') {
      decl.cloneBefore({ value: width[2] });
    } else if (decl.value.startsWith('clamp(')) {
      const [minimum, preferred, maximum] = decl.value.slice(6, -1).split(',').map(part => part.trim());
      const value = parseFloat(preferred) * 7.68;
      decl.cloneBefore({ value: Math.round(Math.max(parseFloat(minimum), Math.min(value, parseFloat(maximum)))) + 'px' });
    } else if (decl.value.startsWith('max(')) {
      decl.cloneBefore({ value: decl.value.slice(4).split(',')[0] });
    } else if (/^min\(\d+px,calc\(/.test(decl.value) && decl.prop === 'width') {
      decl.cloneBefore({ value: decl.value.slice(4).split(',')[0] });
      decl.cloneBefore({ prop: 'max-width', value: 'calc(100vw - 24px)' });
    } else if (decl.prop === 'height' && decl.value.startsWith('min(')) {
      decl.cloneBefore({ value: 'calc(var(--legacy-vh, 1vh) * 65)' });
      decl.cloneBefore({ prop: 'max-height', value: '460px' });
    }
  });
  return postcss([autoprefixer({ overrideBrowserslist: ['Safari 12', 'iOS 12'] })]).process(root, { from: undefined }).css;
}
html = html.replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style>)/g, (_, start, css, end) => start + adaptCss(css) + end);
html = html.replace('</head>', '<style>@media(max-width:420px){.grid{grid-template-columns:minmax(0,1fr)}}.main-nav summary span{margin-left:5px}.app-topline .interface-mode{margin:0 8px}.journal-head > :last-child{margin-left:8px}</style></head>');
html = html.replace(/[ \t]+$/gm, '');
const compat = fs.readFileSync(path.join(__dirname, 'compat.js'), 'utf8');
acorn.parse(compat, { ecmaVersion: 2019 });
const dom = new JSDOM(html);
for (const element of dom.window.document.querySelectorAll('*')) {
  for (const attr of element.attributes) {
    if (!attr.name.startsWith('on')) continue;
    try {
      acorn.parse('function handler(event){\n' + attr.value + '\n}', { ecmaVersion: 2019 });
    } catch (error) {
      throw new Error(element.outerHTML.slice(0, 260), { cause: error });
    }
  }
}
dom.window.close();
for (const [file, content] of Object.entries({ 'index.html': html, 'app.js': compat + '\n' + appCode, 'polyfills.js': polyfills, 'xlsx.js': vendor })) {
  fs.writeFileSync(path.join(output, file), content);
}
console.log('Legacy ' + version + ': ' + imports.size + ' core-js modules');
