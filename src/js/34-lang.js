// ===================== Языки на этом устройстве =====================
// Язык интерфейса и язык заданий выбираются отдельно, выбор общий для устройства (не для профиля):
//   dec:langUi, dec:langTask — выбранные языки; dec:setup — 'new' → 'done' (экраны первого запуска пройдены).
// Тренажёр без языков (APP.langs = false в 29-app.js): всё по-русски, задания — English (UK), ключей не заводим, выбора нет.
// U(ключ) — фраза на языке интерфейса, T(ключ) — на языке заданий, RU(ключ) — всегда по-русски (отчёт для репетитора).
//
// Задание внутри приложения всегда записано одинаково, как в версии 3: «Work out», «×», «÷», точка, «0.5, 0.45». В таком виде оно лежит
// в хранилище и в appScreen, его же проверяет tests/gen.js. На язык заданий переводится только показ: taskQ, taskX.
const LANG = (() => {
  if (!APP.langs) return { device: 'ru', first: false, ui: 'ru', task: 'en-GB', choose() {}, save() {}, done() {} };
  const L = window.L10N, nav = typeof navigator === 'undefined' ? {} : navigator;
  const dev = L.detect(nav.languages && nav.languages.length ? nav.languages : [nav.language || '']);
  let setup = store.get('setup', null);
  if (setup === null) {
    // До версии 4 этих ключей не было. Есть любой другой ключ приложения или страница открылась после обновления в фоне —
    // человек уже занимался: интерфейс русский, задания English (UK), экранов первого запуска нет.
    // Проверяется до заставки: она сама пишет ключи.
    let old = false;
    try { for (let i = 0; i < localStorage.length; i++) if (localStorage.key(i).startsWith(APP.key)) old = true; } catch (e) { /* нет хранилища */ }
    if (old || window.appUpdated) { setup = 'done'; store.set('langUi', 'ru'); store.set('langTask', 'en-GB'); } else setup = 'new';
    store.set('setup', setup);
  }
  const saved = (k) => { const id = store.get(k, null); return L.has(id) ? id : dev; };
  const S = {
    device: dev, first: setup !== 'done', ui: saved('langUi'), task: saved('langTask'),
    choose(which, id) { S[which] = id; if (!S.first) S.save(); },
    save() { store.set('langUi', S.ui); store.set('langTask', S.task); },
    done() { S.first = false; S.save(); store.set('setup', 'done'); },
  };
  return S;
})();

const sayIn = (ui, task, key, p) => window.L10N.say(ui, task, key, Object.assign({ app: APP.name, code: CODE_PREFIX, m: MASTER_N }, p));
const U = (key, p) => sayIn(LANG.ui, LANG.task, key, p);
const T = (key, p) => sayIn(LANG.task, LANG.task, key, p);
const RU = (key, p) => sayIn('ru', 'en-GB', key, p);
const taskLang = () => window.L10N.html(LANG.task);

// ---------- уровни и темы ----------
// «·» и «:» в тексте не прочесть — тогда названия словами (ключ с «w»); десятичный знак — запятая, и фраза про запятую (ключ с «c»)
function signKey(key) {
  const r = window.L10N.rules[LANG.task], has = (k) => window.L10N.dict.ru[k] !== undefined;
  return r.mul !== '×' && has(key + 'w') ? key + 'w' : r.dec === ',' && has(key + 'c') ? key + 'c' : key;
}
const terms = () => ({ dp: T('dpTerm'), sf: T('sfTerm') });
const topicName = (id) => U(signKey('t' + id));
const topicSub = (id) => U(signKey('d' + id), terms());
const levelSub = (lv) => U(signKey('ls' + lv));
const topicRu = (id) => RU('t' + id);
const levelTitle = (lv) => U('levelLine', { n: lv, t: U('lv' + lv) });

// ---------- задание на языке заданий ----------
// Формулировка из 10-gen.js → ключ словаря; в скобках — то, что подставить.
const TASK_Q = [
  [/^Work out$/, () => T('qWork')],
  [/^Find the missing number$/, () => T('qMissing')],
  [/^Write down the value of the digit (\d) in$/, (d) => T('qValue', { d })],
  [/^Which digit is in the tenths place\?$/, () => T('qPlace1')],
  [/^Which digit is in the hundredths place\?$/, () => T('qPlace2')],
  [/^Which digit is in the thousandths place\?$/, () => T('qPlace3')],
  [/^Which number is the largest\?$/, () => T('qMax')],
  [/^Which number is the smallest\?$/, () => T('qMin')],
  [/^Write in order of size, starting with the smallest$/, () => T('qOrder')],
  [/^Round to the nearest whole number$/, () => T('qInt')],
  [/^Round to 1 decimal place$/, () => T('qDp1')],
  [/^Round to 2 decimal places$/, () => T('qDp2')],
  [/^Round to (\d) significant figures?$/, (n) => T('qSf', { n: +n })],
  [/^Write as a fraction in its simplest form$/, (x) => (/^0\./.test(x) ? T('qFrac') : T('qFracMix'))], // 2.75 — смешанное число
  [/^Write as a decimal$/, () => T('qDec')],
  [/^Write as a percentage$/, () => T('qPct')],
];
function taskQ(q, x) {
  for (const [rx, f] of TASK_Q) { const m = String(q).match(rx); if (m) return f(m[1] || x || ''); }
  return q; // незнакомое (задание сохранила другая версия) — как есть
}
// Группы цифр в целой части — с пяти цифр: 1000, но 10 000 (US — 10,000). English (UK) — без них, как в версии 3; по-китайски групп нет.
// «1,000» не пишем: рядом с десятичной запятой это «одна целая». По-немецки — тоже пробел (Duden, DIN 5008), а не точка: рядом с запятой её легко спутать.
const GROUPS = { 'en-GB': null, 'en-US': [',', 5], zh: null, ru: ['\u00a0', 5], de: ['\u00a0', 5], fr: ['\u202f', 5], es: ['\u00a0', 5] };
const numText = (s) => String(s).replace(/(\d+)(?:\.(\d+))?/g, (m, w, f) => {
  const g = GROUPS[LANG.task];
  return (g && w.length >= g[1] ? w.replace(/\B(?=(\d{3})+$)/g, g[0]) : w) + (f ? window.L10N.rules[LANG.task].dec + f : '');
});
// запись условия или варианта: знаки действий, десятичный знак, перечисление, проценты
function taskX(x) {
  const r = window.L10N.rules[LANG.task];
  return String(x).split(', ').map(numText).join(r.sep).replace(/ × /g, ' ' + r.mul + ' ').replace(/ ÷ /g, ' ' + r.div + ' ')
    .replace(/([\d.,\u00a0\u202f]+)%/g, (m, n) => T('pct', { n }));
}
// пример в списке тем: «Вычислите: 4,3 + 0,75»; после вопроса двоеточие лишнее (в English (UK) — как в версии 3)
function taskSample(q, x) {
  const s = taskQ(q, x);
  return !x || (LANG.task !== 'en-GB' && /[?？]$/.test(s)) ? s : T('sample', { q: s });
}

// ---------- даты и проценты ----------
const dateText = (d, opt) => new Date(d).toLocaleString(LANG.ui === 'ru' ? 'ru-RU' : window.L10N.html(LANG.ui), opt);
const whenText = (ms) => dateText(ms, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
const pctText = (a, b) => U('pct', { n: pct(a, b) });
const sentences = (...a) => a.filter(Boolean).join(LANG.ui === 'zh' ? '' : ' ');
