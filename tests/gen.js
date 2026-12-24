// Проверка заданий: каждая тема, тысячи случайных заданий. Ответ пересчитывается независимо от генератора:
// запись условия (как её видит ученик: «4.3 + 0.75», «3/8», «35%», «0.56 × ? = 56») разбирается заново своим разборщиком
// с порядком действий (скобки, × и ÷ раньше + и −) и считается точно (BigInt, без плавающей запятой). Проверяется:
//   ровно один верный вариант, он равен пересчитанному ответу и записан как надо: без лишних нулей, с нулём перед точкой;
//   в округлении — ровно столько знаков после точки (значащих цифр), сколько просят, с нулями в конце;
//   в переводе в дробь — несократимая дробь (смешанное число, если больше 1);
//   остальные варианты — другие числа; исключение — одна запись того же числа (2.4 вместо 2.40, 25/100 вместо 1/4);
//   записи не повторяются; формулировки как на экзамене; числа в условии меньше 1000, не больше 3 знаков после точки
//   (в значащих цифрах — до 4), ответ тоже.
// Запуск: node tests/gen.js [число заданий на тему, по умолчанию 3000]   --show — показать примеры
const { load } = require('./load');
const G = load();
const N = +(process.argv.filter((a) => /^\d+$/.test(a))[0] || 3000);
let fails = 0, total = 0;
const bad = (msg) => { fails++; if (fails <= 40) console.log('  ✗ ' + msg); };

// ---------- своя точная арифметика (BigInt) ----------
const big = (x) => BigInt(x);
const bgcd = (a, b) => { a = a < 0n ? -a : a; b = b < 0n ? -b : b; while (b) { const t = a % b; a = b; b = t; } return a; };
const fr = (n, d) => { n = big(n); d = big(d); if (d === 0n) throw new Error('деление на ноль'); if (d < 0n) { n = -n; d = -d; } const g = bgcd(n, d) || 1n; return [n / g, d / g]; };
const add = (a, b) => fr(a[0] * b[1] + b[0] * a[1], a[1] * b[1]);
const sub = (a, b) => fr(a[0] * b[1] - b[0] * a[1], a[1] * b[1]);
const mul = (a, b) => fr(a[0] * b[0], a[1] * b[1]);
const div = (a, b) => fr(a[0] * b[1], a[1] * b[0]);
const same = (a, b) => a[0] === b[0] && a[1] === b[1];
const less = (a, b) => a[0] * b[1] < b[0] * a[1];
const key = (a) => a[0] + '/' + a[1];
const pow10 = (k) => 10n ** big(k);
// десятичная запись «12.305» → значение и число знаков после точки
function dec(s) {
  const m = String(s).match(/^(\d+)(?:\.(\d+))?$/);
  if (!m) throw new Error('не десятичное число «' + s + '»');
  const f = m[2] || '';
  return { v: fr(big(m[1] + f), pow10(f.length)), k: f.length, s };
}
const decOk = (s) => /^(0|[1-9]\d*)(\.\d*[1-9])?$/.test(s); // без лишних нулей, с нулём перед точкой
// сколько знаков после точки у значения (−1 — бесконечная дробь)
function dps(v) { let d = v[1], k = 0; while (d % 10n === 0n) { d /= 10n; k++; } let t = 0; while (d % 2n === 0n) { d /= 2n; t++; } let f = 0; while (d % 5n === 0n) { d /= 5n; f++; } return d === 1n ? k + Math.max(t, f) : -1; }

// ---------- разбор записи ----------
// числа: «7», «3.47», «3/8», «2 3/4», «35%»; «?» — пропущенное число
function tokens(text) {
  const re = /\s*(?:(\d+) (\d+)\/(\d+)|(\d+)\/(\d+)|(\d+(?:\.\d+)?)(%?)|(\?)|([+−×÷()=,]))/y;
  const out = [];
  let m;
  re.lastIndex = 0;
  while (re.lastIndex < text.length && (m = re.exec(text))) {
    if (m[1]) out.push({ num: true, v: add(fr(m[1], 1), fr(m[2], m[3])), mixed: [+m[1], +m[2], +m[3]], txt: m[0].trim() });
    else if (m[4]) out.push({ num: true, v: fr(m[4], m[5]), frac: [+m[4], +m[5]], txt: m[0].trim() });
    else if (m[6]) { const d = dec(m[6]); out.push({ num: true, v: m[7] ? div(d.v, fr(100, 1)) : d.v, k: d.k, pct: !!m[7], raw: d, txt: m[0].trim() }); }
    else if (m[8]) out.push({ q: true });
    else out.push({ op: m[9] });
    if (!m[0].length) break;
  }
  if (re.lastIndex < text.trimEnd().length) throw new Error('непонятная запись «' + text + '» с ' + re.lastIndex);
  return out;
}
function calc(text) {
  const ts = tokens(text);
  let i = 0;
  const err = (m) => { throw new Error(m + ' в «' + text + '»'); };
  function expr() {
    let v = term();
    while (ts[i] && (ts[i].op === '+' || ts[i].op === '−')) { const op = ts[i++].op; const b = term(); v = op === '+' ? add(v, b) : sub(v, b); }
    return v;
  }
  function term() {
    let v = prim();
    while (ts[i] && (ts[i].op === '×' || ts[i].op === '÷')) { const op = ts[i++].op; const b = prim(); v = op === '×' ? mul(v, b) : div(v, b); }
    return v;
  }
  function prim() {
    const t = ts[i++];
    if (!t) err('оборвано');
    if (t.op === '(') { const v = expr(); if (!ts[i] || ts[i++].op !== ')') err('нет «)»'); return v; }
    if (t.num && !t.pct) return t.v;
    return err('непонятный знак');
  }
  const v = expr();
  if (i !== ts.length) err('лишнее');
  return v;
}
// округлить положительное v до знака 10^-p (половина — вверх)
function roundP(v, p) {
  const s = p >= 0 ? pow10(p) : 1n, t = p < 0 ? pow10(-p) : 1n;
  const x = fr(v[0] * s, v[1] * t); // v в единицах нужного разряда
  const r = (2n * x[0] + x[1]) / (2n * x[1]);
  return fr(r * t, s);
}
// значащие цифры записи: «0.040» → 2, «2.0» → 2, «850» → 2 (нули в конце целого не считаем)
function sigs(s) {
  const t = s.replace('.', '').replace(/^0+/, '');
  return s.includes('.') ? t.length : t.replace(/0+$/, '').length;
}
// вариант — запись числа
function optDec(text) { try { return dec(text); } catch (e) { return null; } }
function optFrac(text) {
  let m;
  if ((m = text.match(/^(\d+)\/(\d+)$/))) return { v: fr(m[1], m[2]), w: 0, n: +m[1], d: +m[2] };
  if ((m = text.match(/^(\d+) (\d+)\/(\d+)$/))) return { v: add(fr(m[1], 1), fr(m[2], m[3])), w: +m[1], n: +m[2], d: +m[3] };
  return null;
}
const gcdN = (a, b) => { while (b) [a, b] = [b, a % b]; return a; };

function checkText(t, where) {
  if (/undefined|NaN|null|object|Infinity|e[+-]\d/.test(t)) return where + ': мусор в записи «' + t + '»';
  if (/[+−×÷]\s*[+−×÷]/.test(t)) return where + ': два знака подряд «' + t + '»';
  if (/-/.test(t)) return where + ': дефис вместо минуса «' + t + '»';
  if (/−\s*\d/.test(t) && /^−/.test(t)) return where + ': отрицательное число «' + t + '»';
  if (/(^|[^\d])\.\d/.test(t)) return where + ': нет нуля перед точкой «' + t + '»';
  if (/,\d/.test(t)) return where + ': запятая вместо точки «' + t + '»';
  return null;
}
const PLACE = { tenths: 1, hundredths: 2, thousandths: 3 };

// разные значения у неверных вариантов; same — сколько разрешено записей того же числа, что и верный ответ
function distinct(vals, okIdx, sameMax, label, show) {
  const right = key(vals[okIdx]);
  let sm = 0;
  const seen = new Set();
  vals.forEach((v, k) => {
    const kk = key(v);
    if (k === okIdx) return;
    if (kk === right) { sm++; return; }
    if (seen.has(kk)) throw new Error('два неверных варианта равны');
    seen.add(kk);
  });
  if (sm > sameMax) throw new Error('то же число в другой записи — ' + sm + ' раз');
}

function verify(task, label, id) {
  const o = task.opts;
  if (!o || o.length !== 6) return bad(label + ': вариантов ' + (o && o.length));
  const okIdx = o.findIndex((x) => x.ok);
  if (o.filter((x) => x.ok).length !== 1) return bad(label + ': верных вариантов ' + o.filter((x) => x.ok).length);
  const texts = o.map((x) => G.plain(x.h));
  if (new Set(texts).size !== 6) return bad(label + ': одинаковая запись вариантов');
  const xt = G.plain(task.x || '');
  const show = () => task.q + ' ' + xt + ' → ' + o.map((x, k) => (x.ok ? '[' : '') + texts[k] + (x.ok ? ']' : '')).join(' ; ');
  for (const h of [xt].concat(texts)) { const e = checkText(h, label); if (e) return bad(e + ' | ' + show()); }
  try {
    // числа в условии: меньше 1000, не больше 3 знаков после точки (в значащих цифрах — 4)
    const nums = xt ? tokens(xt).filter((t) => t.num) : [];
    for (const t of nums) {
      if (!less(t.pct ? t.raw.v : t.v, fr(1000, 1)) && !(id === 2 && t.txt === '1000')) return bad(label + ': число ' + t.txt + ' не меньше 1000: ' + show());
      if (t.k > (id === 5 ? 4 : 3)) return bad(label + ': много знаков после точки ' + t.txt + ': ' + show());
      if (t.raw && !decOk(t.raw.s)) return bad(label + ': лишний ноль в записи ' + t.txt + ': ' + show());
      if (!(t.v[0] > 0n)) return bad(label + ': число не положительное: ' + show());
    }
    const decs = () => {
      const ds = texts.map(optDec);
      if (ds.some((d) => !d)) throw new Error('вариант не десятичное число');
      return ds;
    };
    const plainAns = (right) => { // ответ — число без лишних нулей
      if (!(right[0] > 0n) || !less(right, fr(1000, 1))) throw new Error('ответ вне пределов');
      const k = dps(right);
      if (k < 0 || k > 3) throw new Error('ответ — не больше 3 знаков после точки, а тут ' + k);
      const ds = decs();
      ds.forEach((d) => { if (!decOk(d.s)) throw new Error('лишние нули в варианте ' + d.s); });
      if (!same(ds[okIdx].v, right)) throw new Error('верный вариант не тот (ответ ' + key(right) + ')');
      distinct(ds.map((d) => d.v), okIdx, 0);
    };
    switch (id) {
      case 1: {
        let m;
        if ((m = task.q.match(/^Write down the value of the digit (\d) in$/))) {
          const d = m[1];
          if (xt.split(d).length !== 2) return bad(label + ': цифра ' + d + ' не одна в числе: ' + show());
          const pt = xt.includes('.') ? xt.indexOf('.') : xt.length, at = xt.indexOf(d);
          const e = at < pt ? pt - at - 1 : -(at - pt);
          if (e >= 0) return bad(label + ': спрашивают не про цифру после точки: ' + show());
          plainAns(fr(big(d), pow10(-e)));
        } else if ((m = task.q.match(/^Which digit is in the (tenths|hundredths|thousandths) place\?$/))) {
          const pos = PLACE[m[1]], right = xt.split('.')[1][pos - 1];
          if (!right) return bad(label + ': нет такого разряда: ' + show());
          if (!texts.every((t) => /^\d$/.test(t))) return bad(label + ': варианты не цифры: ' + show());
          if (texts[okIdx] !== right) return bad(label + ': верный вариант не тот: ' + show());
        } else return bad(label + ': формулировка «' + task.q + '»');
        break;
      }
      case 2: {
        if (task.q === 'Find the missing number') {
          const m = xt.match(/^(\S+) ([×÷]) \? = (\S+)$/);
          if (!m) return bad(label + ': запись ' + xt);
          const a = dec(m[1]).v, c = dec(m[3]).v, ans = m[2] === '×' ? div(c, a) : div(a, c);
          if (![10n, 100n, 1000n].some((p) => same(ans, fr(p, 1)))) return bad(label + ': пропущено не 10, 100 или 1000: ' + show());
          if (texts[okIdx] !== String(ans[0])) return bad(label + ': верный вариант не тот: ' + show());
        } else {
          if (task.q !== 'Work out' || !/^\S+ [×÷] (10|100|1000)$/.test(xt)) return bad(label + ': запись ' + xt + ': ' + show());
          plainAns(calc(xt));
        }
        break;
      }
      case 3: {
        if (task.q === 'Which number is the largest?' || task.q === 'Which number is the smallest?') {
          const ds = decs();
          ds.forEach((d) => { if (!decOk(d.s)) throw new Error('лишние нули ' + d.s); });
          const mx = task.q.includes('largest');
          const best = ds.reduce((b, d) => (mx ? less(b.v, d.v) : less(d.v, b.v)) ? d : b);
          if (best !== ds[okIdx]) return bad(label + ': верный вариант не тот: ' + show());
          distinct(ds.map((d) => d.v), okIdx, 0);
        } else if (task.q === 'Write in order of size, starting with the smallest') {
          const set = xt.split(', ').map(dec);
          if (set.length !== 4) return bad(label + ': чисел не 4: ' + show());
          const asc = set.slice().sort((a, b) => (less(a.v, b.v) ? -1 : 1)).map((d) => d.s).join(', ');
          if (texts[okIdx] !== asc) return bad(label + ': верный порядок не тот: ' + show());
          for (const t of texts) if (t.split(', ').slice().sort().join() !== set.map((d) => d.s).sort().join()) return bad(label + ': вариант — не те же числа: ' + show());
        } else return bad(label + ': формулировка «' + task.q + '»');
        break;
      }
      case 4: {
        const m = task.q.match(/^Round to (\d) decimal places?$/) || (task.q === 'Round to the nearest whole number' && [0, '0']);
        if (!m) return bad(label + ': формулировка «' + task.q + '»');
        const n = +m[1];
        if ((n === 1) !== /place$/.test(task.q) && n) return bad(label + ': place / places');
        const v = dec(xt);
        if (v.k <= n) return bad(label + ': округлять нечего: ' + show());
        const right = roundP(v.v, n), ds = decs();
        if (!same(ds[okIdx].v, right) || ds[okIdx].k !== n) return bad(label + ': верный вариант не тот или не с ' + n + ' знаками: ' + show());
        ds.forEach((d, k) => { if (k !== okIdx && same(d.v, right) && d.k === n) throw new Error('верный ответ дважды'); });
        distinct(ds.map((d) => d.v), okIdx, 1);
        break;
      }
      case 5: {
        const m = task.q.match(/^Round to (\d) significant figures?$/);
        if (!m) return bad(label + ': формулировка «' + task.q + '»');
        const n = +m[1], v = dec(xt);
        // порядок первой значащей цифры
        const digits = xt.replace('.', '').replace(/^0+/, '');
        const ip = xt.split('.')[0];
        const e = ip !== '0' ? ip.length - 1 : -((xt.split('.')[1].match(/^0*/)[0].length) + 1);
        if (digits.replace(/0+$/, '').length <= n) return bad(label + ': округлять нечего: ' + show());
        const right = roundP(v.v, n - 1 - e), ds = decs();
        const r = ds[okIdx];
        if (!same(r.v, right)) return bad(label + ': верный вариант не равен ответу: ' + show());
        if (r.s.includes('.') && sigs(r.s) !== n) return bad(label + ': в верном ответе не ' + n + ' значащих цифр: ' + show());
        if (!r.s.includes('.') && sigs(r.s) > n) return bad(label + ': в верном ответе больше ' + n + ' значащих цифр: ' + show());
        ds.forEach((d, k) => { if (k !== okIdx && same(d.v, right) && d.s.includes('.') && sigs(d.s) === n) throw new Error('верный ответ дважды'); });
        distinct(ds.map((d) => d.v), okIdx, 1);
        break;
      }
      case 13: {
        if (task.q === 'Write as a fraction in its simplest form') {
          const v = dec(xt).v;
          if (dps(v) < 1) return bad(label + ': не десятичная дробь: ' + show());
          const fs = texts.map(optFrac);
          if (fs.some((f) => !f)) return bad(label + ': вариант не дробь: ' + show());
          if (fs.some((f) => f.n >= f.d)) return bad(label + ': неправильная дробь в варианте: ' + show());
          const r = fs[okIdx];
          if (!same(r.v, v) || gcdN(r.n, r.d) !== 1) return bad(label + ': верный вариант не равен ответу или сократимый: ' + show());
          distinct(fs.map((f) => f.v), okIdx, 1);
          fs.forEach((f, k) => { if (k !== okIdx && same(f.v, v) && gcdN(f.n, f.d) === 1) throw new Error('верный ответ дважды'); });
        } else if (task.q === 'Write as a decimal') {
          const ts = tokens(xt);
          if (ts.length !== 1 || !(ts[0].frac || ts[0].mixed)) return bad(label + ': в условии не дробь: ' + show());
          const f = ts[0].frac || ts[0].mixed.slice(1);
          if (gcdN(f[0], f[1]) !== 1 || f[0] >= f[1]) return bad(label + ': дробь в условии не несократимая правильная: ' + show());
          plainAns(ts[0].v);
        } else return bad(label + ': формулировка «' + task.q + '»');
        break;
      }
      case 14: {
        if (task.q === 'Write as a decimal') {
          if (!/^\d+(\.\d)?%$/.test(xt)) return bad(label + ': в условии не процент: ' + show());
          plainAns(tokens(xt)[0].v);
        } else if (task.q === 'Write as a percentage') {
          const v = dec(xt).v, right = mul(v, fr(100, 1));
          if (!texts.every((t) => /%$/.test(t))) return bad(label + ': варианты без %: ' + show());
          const ds = texts.map((t) => optDec(t.slice(0, -1)));
          if (ds.some((d) => !d || !decOk(d.s))) return bad(label + ': вариант не число: ' + show());
          if (!same(ds[okIdx].v, right)) return bad(label + ': верный вариант не тот: ' + show());
          distinct(ds.map((d) => d.v), okIdx, 0);
        } else return bad(label + ': формулировка «' + task.q + '»');
        break;
      }
      default: {
        if (task.q !== 'Work out') return bad(label + ': формулировка «' + task.q + '»');
        const ts = tokens(xt), ns = ts.filter((t) => t.num), ops = ts.filter((t) => t.op).map((t) => t.op).join('');
        const isInt = (t) => t.v[1] === 1n;
        if (id >= 6 && id <= 8) {
          if (ns.length !== 2 || !/^[+−]$/.test(ops)) return bad(label + ': не сложение и не вычитание двух чисел: ' + show());
          if (id === 6 && (ns[0].k !== ns[1].k || !ns[0].k)) return bad(label + ': разное число знаков: ' + show());
          if (id === 7 && ns[0].k === ns[1].k) return bad(label + ': одинаковое число знаков: ' + show());
          if (id === 8) {
            if (ops !== '−') return bad(label + ': не вычитание: ' + show());
            // нужен займ: где-то цифра уменьшаемого меньше цифры вычитаемого (числа выровнены по точке)
            const k = Math.max(ns[0].k, ns[1].k);
            const al = (t) => (t.raw.s.split('.')[0]) + (t.raw.s.split('.')[1] || '').padEnd(k, '0');
            const a = al(ns[0]), b = al(ns[1]).padStart(a.length, '0');
            if (![...a].some((c, i) => +c < +b[i])) return bad(label + ': займа нет: ' + show());
          }
        }
        if (id === 9 && !(ns.length === 2 && ops === '×' && isInt(ns[0]) !== isInt(ns[1]) && !ns.some((t) => t.txt === '10'))) return bad(label + ': не «десятичная × целое»: ' + show());
        if (id === 10 && !(ns.length === 2 && ops === '×' && !isInt(ns[0]) && !isInt(ns[1]))) return bad(label + ': не «десятичная × десятичная»: ' + show());
        if (id === 11 && !(ns.length === 2 && ops === '÷' && isInt(ns[1]) && ns[1].v[0] > 1n)) return bad(label + ': не деление на целое: ' + show());
        if (id === 12 && !(ns.length === 2 && ops === '÷' && !isInt(ns[1]))) return bad(label + ': не деление на десятичную: ' + show());
        if (id === 15 && !(/[+−]/.test(ops) && /[×÷]/.test(ops))) return bad(label + ': в порядке действий нет двух видов действий: ' + show());
        if (id !== 11 && !ns.some((t) => t.k > 0)) return bad(label + ': в условии нет десятичной дроби: ' + show());
        const right = calc(xt);
        if (id === 11 && right[1] === 1n) return bad(label + ': ответ целый: ' + show());
        plainAns(right);
      }
    }
  } catch (e) { return bad(label + ': ' + e.message + ' | ' + show()); }
  total++;
}

let seed = 1;
const examples = [];
for (const t of G.TOPICS) {
  const n0 = total;
  for (let i = 0; i < N; i++) {
    G.seedRnd(seed++);
    let task;
    try { task = G.genTask(t.id, null); } catch (e) { bad(`тема ${t.id}: ${e.message}`); continue; }
    verify(task, `тема ${t.id}`, t.id);
    if (i < 4) examples.push(`${t.id}. ${task.q}: ${G.plain(task.x || '')} → ${task.opts.map((x) => (x.ok ? '[' : '') + G.plain(x.h) + (x.ok ? ']' : '')).join(' ; ')}`);
  }
  console.log(`  тема ${String(t.id).padStart(2)} ${G.L10N.dict.ru['t' + t.id]}: ${total - n0} заданий`);
}
// разнообразие: в каждой теме мало повторов
for (const t of G.TOPICS) {
  const keys = new Set();
  G.seedRnd(777 + t.id);
  for (let i = 0; i < 200; i++) keys.add(G.genTask(t.id, null).key);
  if (keys.size < 100) bad(`тема ${t.id}: мало разных заданий (${keys.size} из 200)`);
}
// сам разборщик и округление
const selfTest = [['2.5 + 0.4 × 3', '3.7'], ['(1.2 + 0.8) × 0.5', '1'], ['6 − 1.5 ÷ 0.5', '3'], ['4.5 ÷ 0.03', '150'], ['0.3 × 0.2', '0.06'], ['5 − 1.37', '3.63']];
for (const [e, v] of selfTest) if (!same(calc(e), dec(v).v)) bad(`разборщик: ${e} = ${key(calc(e))}, а не ${v}`);
if (!same(roundP(dec('2.396').v, 2), dec('2.4').v) || !same(roundP(dec('846').v, -1), dec('850').v) || !same(roundP(dec('0.0348').v, 3), dec('0.035').v)) bad('своё округление');
if (sigs('0.040') !== 2 || sigs('2.0') !== 2 || sigs('850') !== 2) bad('счёт значащих цифр');
// запись приложения: округление и значащие цифры
const rs = (s, n) => G.roundSf(G.dParse(s), n).s;
for (const [s, n, want] of [['0.0397', 2, '0.040'], ['1.96', 2, '2.0'], ['9.97', 2, '10'], ['846', 2, '850'], ['0.0348', 1, '0.03'], ['392.7', 3, '393']]) if (rs(s, n) !== want) bad(`значащие цифры: ${s} до ${n} → ${rs(s, n)}, а не ${want}`);
if (G.dStr(G.roundAt(G.dParse('2.396'), 2), 2) !== '2.40') bad('округление 2.396 до 2 знаков');
if (G.dStr(G.Q(3, 8)) !== '0.375' || G.dStr(G.qAdd(G.dParse('0.1'), G.dParse('0.2'))) !== '0.3') bad('запись десятичных');
// темы: номера не повторяются, у каждой — уровень
const ids = G.TOPICS.map((t) => t.id);
if (new Set(ids).size !== ids.length) bad('номера тем повторяются');
for (const t of G.TOPICS) if (!G.LV_IDS.includes(t.lv)) bad(`тема ${t.id}: уровень`);
if (process.argv.includes('--show')) console.log(examples.join('\n'));
console.log(fails ? `\nНе прошло: ${fails} (проверено ${total})` : `\nВсё прошло: проверено ${total} заданий`);
process.exit(fails ? 1 : 0);
