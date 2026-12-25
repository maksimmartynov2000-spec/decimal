// Проверка языков без браузера: словари полны, чужих букв нет, общий файл ничего не знает про темы приложения,
// все задания на каждом языке показаны верно (запись читается обратно в ту же самую). Запуск: node tests/lang.js
const fs = require('fs');
const path = require('path');
const { load } = require('./load');
const G = load(['taskQ', 'taskX', 'taskSample', 'topicName', 'topicSub', 'levelSub', 'LANG', 'U', 'T', 'RU', 'units'], true);
const L = G.L10N, IDS = L.ids;
let fails = 0;
const ok = (cond, what) => { if (!cond) fails++; console.log((cond ? '  ✓ ' : '  ✗ ') + what); };
const list = (a) => (a.length ? ' — ' + a.slice(0, 8).join('; ') : '');
const SRC = path.join(__dirname, '..', 'src', 'js');
const read = (f) => fs.readFileSync(path.join(SRC, f), 'utf8');
const forms = (v) => (typeof v === 'string' ? [v] : Object.values(v));
const holes = (v) => [...new Set(forms(v).join(' ').match(/\{\w+\}|\[(?:share|plus|dotsv?)\]/g) || [])].sort().join(' ');

// ---------- словари ----------
const ru = L.dict.ru, keys = Object.keys(ru), bad = { miss: [], holes: [], forms: [], alien: [], marks: [] };
for (const id of IDS) {
  const d = L.dict[id];
  for (const k of keys) {
    if (d[k] === undefined) { bad.miss.push(id + ' ' + k); continue; }
    if (holes(d[k]) !== holes(ru[k])) bad.holes.push(`${id} ${k}: ${holes(d[k])} вместо ${holes(ru[k])}`);
    if (typeof d[k] !== 'string' && d[k].same === undefined) for (const n of [0, 1, 2, 5, 11, 21, 22, 100]) if (d[k][L.rules[id].plural(n)] === undefined) bad.forms.push(`${id} ${k} (${n})`);
    if (typeof d[k] !== typeof ru[k]) bad.forms.push(id + ' ' + k);
    const text = forms(d[k]).join(' ');
    if ((id !== 'ru' && /[а-яё]/i.test(text)) || (id !== 'zh' && /[\u3400-\u9fff]/.test(text)) || (id === 'zh' && !/[\u3400-\u9fff]/.test(text) && !/^[{}\w%/：\s]*$/.test(text))) bad.alien.push(id + ' ' + k);
    if (/'|"/.test(text.replace(/<[^>]*>/g, '')) || (id === 'fr' && / [:;?!»]/.test(text)) || /\s\s|^\s|\s$/.test(text)) bad.marks.push(id + ' ' + k);
  }
  for (const k of Object.keys(d)) if (ru[k] === undefined) bad.miss.push('ru ' + k);
}
ok(keys.length > 200 && !bad.miss.length, `все фразы (${keys.length}) есть на всех ${IDS.length} языках` + list(bad.miss));
ok(!bad.holes.length, 'подстановки и значки те же, что в русском' + list(bad.holes));
ok(!bad.forms.length, 'формы слова по числу есть для любого числа' + list(bad.forms));
ok(!bad.alien.length, 'кириллица только в русском, иероглифы только в китайском' + list(bad.alien));
ok(!bad.marks.length, 'кавычки и апострофы типографские, во французском пробелы перед знаками неразрывные' + list(bad.marks));

// среди вариантов бывает «2,4» вместо «2,40», «0,04» вместо «0,040» и несокращённая дробь: условие обязано это исключать —
// назвать число знаков (значащих цифр) и потребовать полного сокращения
const FULL = { ru: /несократим/i, 'en-GB': /simplest form/i, 'en-US': /simplest form/i, de: /vollständig/i, fr: /irréductible/i, es: /irreducible/i, zh: /最简/ };
const NUM = { zh: { 1: /一位/, 2: /两位/ } }, half = [];
for (const id of IDS) {
  for (const k of ['qFrac', 'qFracMix']) if (!FULL[id].test(L.dict[id][k])) half.push(`${id} ${k}: ${L.dict[id][k]}`);
  for (const k of [1, 2]) if (!(NUM[id] ? NUM[id][k] : new RegExp('\\b' + k + '\\b')).test(L.dict[id]['qDp' + k])) half.push(`${id} qDp${k}`);
}
ok(!half.length, 'в условии сказано про число знаков и про полное сокращение — на всех языках' + list(half));

// каждый ключ из кода есть в словаре, каждая фраза где-то нужна
const code = fs.readdirSync(SRC).filter((f) => !/^0[2-5]/.test(f)).map(read).join('\n');
const used = [...code.matchAll(/\b(?:U|T|RU|accSay)\('(\w+)'/g)].map((m) => m[1]).filter((k) => !/^(ls|lv|t|d|acc)$/.test(k));
ok(!used.filter((k) => ru[k] === undefined).length, 'все ключи из кода есть в словаре' + list(used.filter((k) => ru[k] === undefined)));
// общий файл 04-words-shared.js не меняем: его фразы нужны и тренажёрам, где окна ещё прежние
const keysOf = (f) => { const x = { ids: IDS, dict: {}, add: (id, d) => { x.dict[id] = Object.assign(x.dict[id] || {}, d); } }; new Function('window', read(f))({ L10N: x }); return Object.keys(x.dict.ru); };
const K = { shared: keysOf('04-words-shared.js'), acc: keysOf('04-words-accounts.js'), own: keysOf('05-words.js') };
const dead = K.acc.concat(K.own).filter((k) => !/^(ls|lv|t|d|acc)\d+[wc]?$/.test(k) && !code.includes("'" + k + "'"));
ok(!dead.length, 'лишних фраз в словаре нет' + list(dead));
const twice = K.acc.filter((k) => K.shared.includes(k) || K.own.includes(k)).concat(K.own.filter((k) => K.shared.includes(k)));
ok(!twice.length && K.acc.every((k) => /^(acc|en|me|set|whyMove)/.test(k)), 'ни один ключ не записан в двух файлах, у фраз аккаунтов и окон свои приставки' + list(twice));

// общие файлы тренажёров
const shared = read('04-words-accounts.js').split('(function (L) {')[1] + read('04-words-shared.js').split('(function (L) {')[1] + read('02-l10n.js').split('window.L10N =')[1];
ok(!/fraction|decimal|дроб|bruch|br[uü]che|dezimal|décimal|fracci|分数|小数|FRC1|DEC1|averages/i.test(shared.replace(/десятичный знак/g, '')), 'в общих файлах нет ни слова про дроби и нет названия приложения');

// ---------- язык устройства ----------
const det = [[['ru-RU'], 'ru'], [['en-AU'], 'en-GB'], [['en-US'], 'en-US'], [['de-CH'], 'de'], [['fr-CA'], 'fr'], [['es-419'], 'es'], [['zh-TW'], 'zh'], [['id-ID', 'en-US'], 'en-US'], [['id-ID'], 'en-GB'], [[], 'en-GB']];
ok(det.every(([a, b]) => L.detect(a) === b), 'язык устройства определяется, незнакомый — English (UK)');

// ---------- задания: запись на языке заданий читается обратно в ту же самую ----------
const wrong = [], N = +(process.argv[2] || 200), seen = {}, KINDS = 19; // столько формулировок: в English (UK) на одну меньше — смешанное число там тоже «fraction»
// правила здесь записаны заново, а не взяты из приложения: [десятичный знак, перечисление, умножение, деление, группы, с какого числа цифр]
const W = { ru: [',', '; ', '·', ':', '\u00a0', 5], 'en-GB': ['.', ', ', '×', '÷', '', 99], 'en-US': ['.', ', ', '×', '÷', ',', 5], de: [',', '; ', '·', ':', '\u00a0', 5], fr: [',', '\u202f; ', '×', '÷', '\u202f', 5], es: [',', '; ', '·', ':', '\u00a0', 5], zh: ['.', '、', '×', '÷', '', 99] };
const PCT = { ru: '%', 'en-GB': '%', 'en-US': '%', de: '\u00a0%', fr: '\u202f%', es: '\u00a0%', zh: '%' };
function readBack(id, show) { // → запись, как внутри приложения, или null, если знаки не те
  const [dec, sep, mul, div, grp, min] = W[id];
  const num = (s) => {
    const [i, f, more] = s.split(dec), w = grp ? i.split(grp).join('') : i;
    if (more !== undefined || !/^\d+$/.test(w) || (f !== undefined && !/^\d+$/.test(f))) return null;
    if (i !== (w.length >= min ? w.replace(/\B(?=(\d{3})+$)/g, grp) : w)) return null;
    return w + (f === undefined ? '' : '.' + f);
  };
  let bad = false;
  const word = (s) => {
    const m = s.match(/^(\(?)(.*?)(\)?)$/);
    if (/^[?+−=]$/.test(s)) return s;
    if (s === mul) return '×';
    if (s === div) return '÷';
    const p = m[2].endsWith(PCT[id]) ? '%' : '', v = (p ? m[2].slice(0, -PCT[id].length) : m[2]).split('/').map(num);
    if (v.includes(null)) bad = true;
    return m[1] + v.join('/') + p + m[3];
  };
  const out = show.split(sep).map((part) => part.split(' ').map(word).join(' ')).join(', ');
  return bad ? null : out;
}
let n = 0, same = 0;
const val = (s) => { // значение варианта: «2.40» и «2.4», «6/8» и «3/4» — равны
  const m = s.replace(/%$/, '').match(/^(?:(\d+) )?(\d+)\/(\d+)$/);
  return m ? (+(m[1] || 0) * m[3] + +m[2]) / m[3] : /^[\d.]+%?$/.test(s) ? parseFloat(s) : s;
};
for (const id of IDS) {
  G.LANG.task = id; seen[id] = new Set();
  for (const t of G.TOPICS) for (let i = 0; i < N; i++) {
    G.seedRnd(1000 * t.id + i);
    const task = G.genTask(t.id, null), q = G.taskQ(task.q, task.x), right = task.opts.find((o) => o.ok).h;
    for (const h of [task.x, ...task.opts.map((o) => o.h)]) {
      if (!h) continue;
      const show = G.plain(G.taskX(h)), want = G.plain(h), back = readBack(id, show);
      if (back !== want) wrong.push(`${id} тема ${t.id}: ${show} ← ${want} (прочитано ${back})`);
      if (id === 'en-GB' && G.taskX(h) !== h) wrong.push(`en-GB: ${show} — не как в версии 3`);
      n++;
    }
    if (new Set(task.opts.map((o) => G.plain(G.taskX(o.h)))).size !== 6) wrong.push(`${id} тема ${t.id}: одинаковые варианты`);
    // есть неверный вариант, равный верному, — формулировка из тех, где он исключён (проверены выше: half)
    if (task.opts.some((o) => !o.ok && val(G.plain(o.h)) === val(G.plain(right)))) { same++; if (!['qDp1', 'qDp2', 'qFrac', 'qFracMix'].some((k) => L.dict[id][k] === q) && ![1, 2, 3].some((k) => L.say(id, id, 'qSf', { n: k }) === q)) wrong.push(`${id} тема ${t.id}: равный вариант при «${q}»`); }
    seen[id].add(q.replace(/(ци[а-я]+|digit|Ziffer|chiffre|cifra|数字) \d/, '$1 #'));
    if (id === 'en-GB' ? q !== task.q : !/^en/.test(id) && q === task.q) wrong.push(`${id}: «${q}»`);
    if (/[[\]{}]/.test(q)) wrong.push(`${id}: ${q}`);
  }
}
ok(!wrong.length, `задания на всех языках: ${n} записей читаются обратно в те же самые, равных верному вариантов ${same} — все исключены условием` + list(wrong));
ok(IDS.every((id) => seen[id].size === KINDS - (id === 'en-GB' ? 1 : 0)), 'все формулировки встретились и переведены: ' + IDS.map((id) => seen[id].size).join(', '));

// ---------- темы: 49 пар ----------
const tb = [];
for (const ui of IDS) for (const task of IDS) {
  G.LANG.ui = ui; G.LANG.task = task;
  const dot = L.rules[task].mul !== '×', comma = L.rules[task].dec === ',';
  const alienMark = comma ? /точк|\bpoints?\b|Punkt(?!-)|\bpuntos?\b|小数点/i : /запят|comma|Komma|virgule|\bcomas?\b|逗号/i; // фраза про десятичный знак — про тот, что в заданиях
  for (const lv of [1, 2, 3, 4]) { const s = G.levelSub(lv); if (/[[\]{}]/.test(s) || alienMark.test(s) || (dot && /[×÷]/.test(s))) tb.push(`${ui}/${task} уровень ${lv}: ${s}`); }
  for (const t of G.TOPICS) for (const s of [G.topicName(t.id), G.topicSub(t.id)]) if (!s || /[[\]{}]/.test(s) || alienMark.test(s) || (dot && /[×÷]/.test(s))) tb.push(`${ui}/${task} ${t.id}: ${s}`);
}
ok(!tb.length, 'названия тем во всех 49 парах: без дыр, знаки × ÷ и десятичный — как в заданиях' + list(tb));
ok(!L.missing.length, 'ни одна фраза не потерялась' + list([...L.missing]));

// ---------- таблица фраз ----------
const P = require('../tools/phrases');
ok(fs.existsSync(P.FILE) && fs.readFileSync(P.FILE, 'utf8') === P.table(), 'docs/phrases.md свежая (обновить: node tools/phrases.js)');

console.log(fails ? `\nНе прошло: ${fails}` : '\nВсё прошло');
process.exit(fails ? 1 : 0);
