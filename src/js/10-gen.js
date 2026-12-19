// ===================== Генераторы заданий =====================
// Тема — тип задания одного уровня. Генератор возвращает задание:
//   { q: формулировка (по-английски), x: условие (html), x2: строка под условием,
//     opts: [6 вариантов {h, ok}], chk: данные для независимой проверки в tests/gen.js }
// Решения владельца (19.12.2026): Cambridge / IGCSE, точка как десятичный знак, только положительные числа,
// в условии меньше 1000 и не больше 3 знаков после точки (в значащих цифрах — до 4: 0.0348).
// Верный ответ записан без лишних нулей в конце (кроме округления: «2.40» до 2 d.p., «0.040» до 2 s.f.).
// Неверные варианты — типичные ошибки, потом правдоподобные соседние. Ответ с тем же значением, но в другой записи,
// бывает только в округлении («2.4» вместо «2.40» — так теряют балл на экзамене) и в переводе в дробь (несокращённая дробь), не больше одного.

// ---------- случайные числа ----------
let RND = Math.random;
function seedRnd(seed) { // mulberry32 — для тестов и для примеров в списке тем
  let a = seed >>> 0;
  RND = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const ri = (a, b) => a + Math.floor(RND() * (b - a + 1));
const pick = (arr) => arr[Math.floor(RND() * arr.length)];
const chance = (p) => RND() < p;
function shuffle(arr) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(RND() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const fail = (why) => { throw new Error(why); };

const MAXV = 1000; // числа в условии и в ответе меньше 1000
const MAXK = 3; // знаков после точки в условии и в ответе — не больше 3
// случайное число от lo до hi ровно с k знаками после точки (последняя цифра не ноль)
function rdec(lo, hi, k) {
  const a = Math.ceil(lo * P10(k) - 1e-9), b = Math.floor(hi * P10(k) + 1e-9);
  for (let t = 0; t < 1000; t++) {
    const u = ri(a, b);
    if (u <= 0 || (k && u % 10 === 0)) continue;
    return D(u, k);
  }
  fail('не подобралось число');
}
const vKey = (q) => q.n + '/' + q.d;
const fits = (q, k) => q.n > 0 && q.n < MAXV * q.d && dpOf(q) >= 0 && dpOf(q) <= (k === undefined ? MAXK : k);

// ---------- шесть вариантов ----------
// вариант — {h: запись, v: значение-ключ}; записи не повторяются, значения — тоже (кроме одного «той же величины в другой записи», если allowSame)
function sixOpts(right, cands, fill, allowSame) {
  const opts = [right], hs = new Set([right.h]), vs = new Set([right.v]);
  let same = 0;
  const add = (c) => {
    if (!c || opts.length >= 6 || hs.has(c.h)) return;
    if (c.v === right.v) { if (!allowSame || same) return; same++; } else if (vs.has(c.v)) return;
    vs.add(c.v); hs.add(c.h); opts.push(c);
  };
  shuffle(cands).forEach(add);
  for (let i = 0; opts.length < 6 && fill && i < 500; i++) add(fill());
  if (opts.length < 6) fail('не набралось шести вариантов');
  return shuffle(opts).map((x) => ({ h: x.h, ok: x === right }));
}
// вариант-число: положительное, конечное, не больше 5 знаков после точки; fix — писать ровно столько знаков
function dIt(q, fix) {
  if (!q || !(q.n > 0) || dpOf(q) < 0 || dpOf(q) > 5 || q.n >= 100000 * q.d) return null;
  if (fix !== undefined && dpOf(q) > fix) return null;
  return { h: dStr(q, fix), v: vKey(q) };
}
const sIt = (s) => ({ h: s, v: s }); // вариант, у которого значение — сама запись (цифра, порядок чисел)
// соседние числа: ± несколько единиц последнего разряда или сдвиг на разряд
function near(q, k) {
  return () => {
    const r = RND();
    if (r < 0.15) return dIt(qMul(q, Q(10)));
    if (r < 0.3) return dIt(qDiv(q, Q(10)));
    return dIt(qAdd(q, D(ri(1, 9) * pick([-1, 1]), k)));
  };
}
const sixDec = (correct, cands) => {
  const k = Math.max(dpOf(correct), 0);
  return sixOpts(dIt(correct), cands.map((c) => (c && c.h ? c : dIt(c))), near(correct, k));
};
// «Work out»: ответ — число без лишних нулей
function workOut(node, cands) {
  const v = ev(node);
  if (!fits(v)) fail('ответ не подходит');
  return { q: 'Work out', x: render(node), opts: sixDec(v, cands), chk: { t: 'dec' } };
}

// =============== Уровень 1 · Запись и округление ===============

const PLACE = { 1: 'tenths', 2: 'hundredths', 3: 'thousandths' };
// ---------- 1. Разряды: значение цифры 7 в 25.073; какая цифра в разряде сотых ----------
function genDigit() {
  for (let t = 0; t < 400; t++) {
    const ilen = pick([1, 1, 2, 2, 3]), flen = pick([2, 3, 3]);
    const digs = [];
    for (let i = 0; i < ilen + flen; i++) digs.push(ri(0, 9));
    if (ilen > 1 && digs[0] === 0) continue;
    if (digs[digs.length - 1] === 0) continue;
    const num = D(+digs.join(''), flen);
    const ns = dStr(num);
    if (chance(0.7)) { // значение цифры
      const pos = ri(1, flen), d = digs[ilen + pos - 1];
      if (!d || digs.filter((x) => x === d).length !== 1) continue;
      const right = D(d, pos);
      const cands = [];
      for (let e = -pos - 2; e <= 2; e++) if (e !== -pos) cands.push(e >= 0 ? Q(d * P10(e)) : D(d, -e));
      return { q: 'Write down the value of the digit ' + d + ' in', x: ns, opts: sixOpts(dIt(right), cands.map((c) => dIt(c)), null), chk: { t: 'digit', d } };
    }
    // какая цифра стоит в разряде
    if (flen !== 3 || new Set(digs).size !== digs.length) continue;
    const pos = ri(1, 3), right = String(digs[ilen + pos - 1]);
    return { q: 'Which digit is in the ' + PLACE[pos] + ' place?', x: ns, opts: sixOpts(sIt(right), digs.map(String).map(sIt), () => sIt(String(ri(0, 9)))), chk: { t: 'place', pos } };
  }
  fail('не подобралось');
}

// ---------- 2. Умножение и деление на 10, 100, 1000: 3.47 × 100, 52.6 ÷ 1000, 0.56 × ? = 56 ----------
function genTens() {
  for (let t = 0; t < 400; t++) {
    const e = ri(1, 3), m = Q(P10(e)), mul = chance(0.5);
    const a = chance(mul ? 0.95 : 0.8) ? rdec(0.01, 99.9, ri(1, 3)) : Q(ri(2, 999));
    const v = mul ? qMul(a, m) : qDiv(a, m);
    if (!fits(v) || qEq(v, a)) continue;
    if (chance(0.3)) { // пропущенное число
      const x = dStr(a) + ' ' + (mul ? '×' : '÷') + ' ' + BOX + ' = ' + dStr(v);
      const right = sIt(String(P10(e)));
      return { q: 'Find the missing number', x, opts: sixOpts(right, ['10', '100', '1000', '10000', '0.1', '0.01'].map(sIt), null), chk: { t: 'miss10' } };
    }
    const f = mul ? qMul : qDiv, g = mul ? qDiv : qMul;
    const cands = [f(a, Q(P10(e - 1))), f(a, Q(P10(e + 1))), g(a, m), e > 1 ? f(a, Q(P10(e - 2))) : g(a, Q(10))];
    return workOut(B(mul ? '*' : '/', Nm(a), Nm(m)), cands);
  }
  fail('не подобралось');
}

// ---------- 3. Сравнение: какое число больше / меньше, расположить по порядку (0.5, 0.45, 0.405, 0.54) ----------
function orderPool() {
  const w = chance(0.6) ? 0 : ri(1, 9);
  const a = ri(1, 9);
  let b = ri(1, 9); while (b === a) b = ri(1, 9);
  const c = ri(1, 9);
  const fs = ['' + a, '' + a + b, '' + b + a, a + '0' + b, '0' + a + b, '0' + a, '' + a + b + c, '' + b, '0' + b + a, b + '0' + a, '' + b + '' + c];
  const seen = new Set(), out = [];
  for (const f of fs) {
    if (f.endsWith('0') || f.length > 3) continue;
    const q = D(w * P10(f.length) + +f, f.length), k = vKey(q);
    if (!seen.has(k)) { seen.add(k); out.push({ q, f }); }
  }
  return out;
}
const qCmp = (x, y) => (qLess(x.q, y.q) ? -1 : qLess(y.q, x.q) ? 1 : 0);
function genCompare() {
  for (let t = 0; t < 400; t++) {
    const pool = orderPool(), form = pick(['max', 'min', 'order', 'order']);
    if (form !== 'order') {
      if (pool.length < 6) continue;
      const six = shuffle(pool).slice(0, 6), sorted = six.slice().sort(qCmp);
      const ans = form === 'max' ? sorted[5] : sorted[0];
      // ловушка: самое длинное число — не самое большое, самое короткое — не самое маленькое
      const lens = six.map((x) => x.f.length), L = form === 'max' ? Math.max(...lens) : Math.min(...lens);
      if (ans.f.length === L) continue;
      const items = six.map((x) => dIt(x.q));
      return { q: form === 'max' ? 'Which number is the largest?' : 'Which number is the smallest?', x: '', opts: sixOpts(items[six.indexOf(ans)], items, null), chk: { t: form } };
    }
    if (pool.length < 4) continue;
    const four = shuffle(pool).slice(0, 4);
    const asc = four.slice().sort(qCmp);
    if (four.every((x, i) => x === asc[i])) continue;
    const str = (arr) => arr.map((x) => dStr(x.q)).join(', ');
    const byLen = four.slice().sort((x, y) => x.f.length - y.f.length || qCmp(x, y)); // «короче — значит меньше»
    const byDig = four.slice().sort((x, y) => +x.f - +y.f); // «0.45 больше 0.5, потому что 45 больше 5»
    const cands = [byLen, byDig, asc.slice().reverse()].map(str).map(sIt);
    const fill = () => sIt(str(shuffle(four)));
    const xs = four.map((x) => '<span class="nw">' + dStr(x.q) + '</span>').join(', ');
    return { q: 'Write in order of size, starting with the smallest', x: xs, cls: 'list', opts: sixOpts(sIt(str(asc)), cands, fill), chk: { t: 'order' } };
  }
  fail('не подобралось');
}

// ---------- 4. Округление до знаков после точки: 3.467 → 3.47, 2.396 → 2.40 ----------
function genRoundDp() {
  for (let t = 0; t < 400; t++) {
    const n = pick([0, 1, 1, 2, 2]);
    const k = Math.min(MAXK, n + pick([1, 1, 2]));
    let q = rdec(0.01, chance(0.7) ? 30 : 600, k);
    if (chance(0.3)) { // с переносом: цифра в последнем оставляемом разряде — 9, дальше — 5 и больше
      const { u } = units(q), s = P10(k - n);
      const base = Math.floor(u / s / 10) * 10 + 9, tail = ri(Math.ceil(s / 2), s - 1);
      if (tail % 10 === 0) continue;
      q = D(base * s + tail, k);
    }
    if (!fits(q) || units(q).k !== k) continue;
    const r = roundAt(q, n);
    if (r.n <= 0 || qEq(r, q)) continue;
    const right = dIt(r, n);
    const it = (x, f) => (x && x.n > 0 && !qEq(x, r) ? dIt(x, f) : null);
    const cands = [
      it(truncAt(q, n), n), // отбросили лишние цифры, не округлив
      k > n + 1 ? it(roundAt(q, n + 1), n + 1) : null, // не до того разряда
      n > 0 ? it(roundAt(q, n - 1), n - 1) : null,
      it(roundAt(roundAt(q, n + 1), n), n), // округляли по цепочке
      it(qAdd(r, D(1, n)), n), r.n > 0 && qLess(D(1, n), r) ? it(qSub(r, D(1, n)), n) : null,
    ];
    if (n > 0 && dStr(r) !== right.h) cands.push({ h: dStr(r), v: right.v }); // потеряли ноль в конце: «2.4» вместо «2.40»
    const fill = () => it(qAdd(r, D(ri(1, 9) * pick([-1, 1]), n)), n);
    const q2 = n === 0 ? 'Round to the nearest whole number' : 'Round to ' + n + ' decimal place' + (n > 1 ? 's' : '');
    return { q: q2, x: dStr(q), opts: sixOpts(right, cands, fill, true), chk: { t: 'dp', n } };
  }
  fail('не подобралось');
}

// ---------- 5. Округление до значащих цифр: 0.0348 → 0.035, 846 → 850, 1.96 → 2.0 ----------
function genRoundSf() {
  for (let t = 0; t < 400; t++) {
    const n = pick([1, 2, 2, 3]);
    const form = pick(['small', 'mid', 'big']);
    let q;
    if (form === 'small') q = D(ri(P10(n), P10(n + 1) - 1), pick([3, 4])); // 0.0348, 0.347, 1.234
    else if (form === 'mid') q = rdec(1, 99, ri(1, 3));
    else q = chance(0.6) ? Q(ri(101, 999)) : rdec(100, 999, 1);
    if (!(q.n > 0) || dpOf(q) > 4 || !qLess(q, Q(MAXV))) continue;
    const { u } = units(q);
    if (String(u).replace(/0+$/, '').length <= n) continue; // значащих цифр больше, чем оставить
    const R = roundSf(q, n);
    if (chance(0.3) && dStr(R.q) === R.s) continue; // чаще — с нулём в конце: 0.0397 → 0.040, 1.96 → 2.0
    if (qEq(R.q, q)) continue;
    const p = n - 1 - lead(q);
    const it = (x, f) => (x && x.n > 0 && !qEq(x, R.q) ? dIt(x, Math.max(0, f)) : null);
    const cands = [
      it(truncAt(q, p), p), // отбросили, не округлив
      lead(q) < 0 ? it(roundAt(q, n), n) : null, // до n знаков после точки вместо n значащих цифр
      p < 0 ? it(Q(roundAt(q, p).n / P10(-p)), 0) : null, // забыли нули на месте отброшенных цифр: 846 → 85
      n < 3 ? (() => { const s = roundSf(q, n + 1); return qEq(s.q, R.q) ? null : { h: s.s, v: vKey(s.q) }; })() : null,
      n > 1 ? (() => { const s = roundSf(q, n - 1); return qEq(s.q, R.q) ? null : { h: s.s, v: vKey(s.q) }; })() : null,
    ];
    if (dStr(R.q) !== R.s) cands.push({ h: dStr(R.q), v: vKey(R.q) }); // потеряли значащий ноль: «0.04» вместо «0.040»
    const fill = () => {
      const x = qAdd(R.q, p >= 0 ? D(ri(1, 9) * pick([-1, 1]), p) : Q(ri(1, 9) * pick([-1, 1]) * P10(-p)));
      if (!(x.n > 0)) return null;
      const s = roundSf(x, n);
      return qEq(s.q, x) && lead(x) === lead(R.q) ? { h: s.s, v: vKey(x) } : null;
    };
    return { q: 'Round to ' + n + ' significant figure' + (n > 1 ? 's' : ''), x: dStr(q), opts: sixOpts({ h: R.s, v: vKey(R.q) }, cands, fill, true), chk: { t: 'sf', n } };
  }
  fail('не подобралось');
}

// =============== Уровень 2 · Сложение и вычитание ===============
const flip = (op) => (op === '+' ? '-' : '+');
// неверные варианты для сложения и вычитания
function addCands(x, y, op) {
  const v = op === '+' ? qAdd(x, y) : qSub(x, y);
  return [
    op === '+' ? colNoCarry(x, y) : colAbs(x, y), // забыли перенос / вычли из большей цифры меньшую
    rightAlign(x, y, op), // выровняли по правому краю, а не по точке
    op === '-' ? colBorrowKeep(x, y) : null, // заняли, но не уменьшили соседний разряд
    ev(B(flip(op), Nm(x), Nm(y))),
    qMul(v, Q(10)), qDiv(v, Q(10)),
  ].filter((c) => c && c.n > 0 && !qEq(c, v));
}
// вычитание с займом, но без уменьшения соседнего разряда: 5.00 − 1.37 → 4.73
function colBorrowKeep(a, b) {
  const c = cols(a, b);
  let s = '';
  for (let i = 0; i < c.a.length; i++) { const d = +c.a[i] - +c.b[i]; s += d < 0 ? d + 10 : d; }
  return D(+s, c.k);
}

// ---------- 6. Одинаковое число знаков: 3.45 + 2.87, 7.86 − 2.43 ----------
function genAddSame() {
  for (let t = 0; t < 400; t++) {
    const k = pick([1, 2, 2]), op = pick(['+', '+', '-']);
    let x = rdec(0.1, chance(0.7) ? 20 : 300, k), y = rdec(0.1, chance(0.7) ? 20 : 300, k);
    if (op === '-' && !qLess(y, x)) [x, y] = [y, x];
    if (qEq(x, y)) continue;
    const node = B(op, Nm(x), Nm(y)), v = ev(node);
    if (!fits(v)) continue;
    const cands = addCands(x, y, op);
    if (!cands.length && chance(0.7)) continue; // чаще — с переносом или займом
    return workOut(node, cands);
  }
  fail('не подобралось');
}

// ---------- 7. Разное число знаков: 4.3 + 0.75, 12.5 − 3.27, 6 + 0.4 ----------
function genAddDiff() {
  for (let t = 0; t < 400; t++) {
    const [k1, k2] = shuffle(pick([[1, 2], [1, 2], [2, 3], [1, 3], [0, 1], [0, 2]]));
    const op = pick(['+', '+', '-']);
    let x = k1 ? rdec(0.1, 50, k1) : Q(ri(1, 30)), y = k2 ? rdec(0.1, 50, k2) : Q(ri(1, 30));
    if (op === '-' && !qLess(y, x)) [x, y] = [y, x];
    const node = B(op, Nm(x), Nm(y)), v = ev(node);
    if (!fits(v) || qEq(x, y)) continue;
    return workOut(node, addCands(x, y, op));
  }
  fail('не подобралось');
}

// ---------- 8. Вычитание с займом: 5 − 1.37, 4.2 − 1.85, 10 − 3.6 ----------
function genSubBorrow() {
  for (let t = 0; t < 400; t++) {
    const form = pick(['whole', 'whole', 'more', 'cross']);
    let x, y;
    if (form === 'whole') { x = Q(pick([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 20])); y = rdec(0.1, Math.min(x.n, 9.99), pick([1, 2, 2])); } // 5 − 1.37
    else if (form === 'more') { x = rdec(1, 20, 1); y = rdec(0.1, 19, 2); } // 6.4 − 2.75
    else { x = rdec(1, 30, 2); y = rdec(0.1, 29, 2); } // 4.21 − 1.85
    if (!qLess(y, x)) continue;
    if (qEq(colAbs(x, y), qSub(x, y))) continue; // нужен займ
    const node = B('-', Nm(x), Nm(y)), v = ev(node);
    if (!fits(v)) continue;
    return workOut(node, addCands(x, y, '-'));
  }
  fail('не подобралось');
}

// =============== Уровень 3 · Умножение и деление ===============
// «по частям»: целую часть и цифры после точки умножили отдельно: 3.4 × 6 → 18.24
function partMul(a, n) {
  const { u, k } = units(a);
  if (!k) return null;
  const w = Math.floor(u / P10(k)), f = u % P10(k);
  if (!f) return null;
  const s = String(f * n);
  try { return dParse(w * n + '.' + s); } catch (e) { return null; }
}

// ---------- 9. Десятичная × целое: 3.4 × 6, 7 × 0.25 ----------
function genMulInt() {
  for (let t = 0; t < 400; t++) {
    const k = pick([1, 1, 2, 2, 3]), a = rdec(0.01, k === 3 ? 2 : 40, k), n = pick([2, 3, 4, 5, 6, 7, 8, 9, 11, 12]);
    const node = chance(0.7) ? B('*', Nm(a), Nm(Q(n))) : B('*', Nm(Q(n)), Nm(a));
    const v = ev(node);
    if (!fits(v) || v.d === 1 && chance(0.6)) continue;
    const { u } = units(a);
    if (String(u).length + String(n).length > 5) continue; // без громоздких умножений
    const cands = [qMul(v, Q(10)), qDiv(v, Q(10)), partMul(a, n),
      qAdd(Q(Math.floor(a.n / a.d) * n), qSub(a, Q(Math.floor(a.n / a.d)))), // умножили только целую часть
      Q(u * n)]; // забыли точку
    return workOut(node, cands);
  }
  fail('не подобралось');
}

function partMul2(a, b) {
  const x = units(a), y = units(b);
  if (!x.k || !y.k) return null;
  const s = String((x.u % P10(x.k)) * (y.u % P10(y.k)));
  try { return dParse(Math.floor(x.u / P10(x.k)) * Math.floor(y.u / P10(y.k)) + '.' + s); } catch (e) { return null; }
}

// ---------- 10. Десятичная × десятичная: 0.3 × 0.2, 1.5 × 0.4, 2.3 × 1.2 ----------
function genMulDec() {
  for (let t = 0; t < 400; t++) {
    const k1 = pick([1, 1, 1, 2]), k2 = pick([1, 1, 2]);
    if (k1 + k2 > MAXK) continue;
    const a = rdec(0.1, chance(0.6) ? 1 : 20, k1), b = rdec(0.1, chance(0.6) ? 1 : 9, k2);
    const v = qMul(a, b);
    if (!fits(v)) continue;
    const x = units(a), y = units(b);
    if (String(x.u).length + String(y.u).length > 4) continue; // не больше «двузначное × двузначное»
    const cands = [
      D(x.u * y.u, Math.max(x.k, y.k)), // знаков после точки — как у одного множителя: 0.3 × 0.2 = 0.6
      qMul(v, Q(10)), qDiv(v, Q(10)), qMul(v, Q(100)),
      qAdd(a, b), // сложили
      partMul2(a, b), // целые части и цифры после точки перемножили отдельно: 2.3 × 1.2 → 2.6
    ];
    return workOut(B('*', Nm(a), Nm(b)), cands);
  }
  fail('не подобралось');
}

// ---------- 11. Деление на целое: 7.2 ÷ 4, 3 ÷ 8, 0.56 ÷ 7 ----------
function genDivInt() {
  for (let t = 0; t < 400; t++) {
    const n = pick([2, 3, 4, 5, 6, 7, 8, 9, 4, 5, 8]);
    const r = rdec(0.01, chance(0.6) ? 5 : 30, pick([1, 1, 2, 2, 3]));
    const a = qMul(r, Q(n));
    if (!fits(a, 2) || !fits(r)) continue;
    const node = B('/', Nm(a), Nm(Q(n)));
    const back = qDiv(Q(n), a);
    const cands = [qMul(r, Q(10)), qDiv(r, Q(10)), qMul(r, Q(100)), dpOf(back) >= 0 && dpOf(back) <= 3 ? back : null, qAdd(r, D(1, dpOf(r)))];
    return workOut(node, cands);
  }
  fail('не подобралось');
}

// ---------- 12. Деление на десятичную: 4.5 ÷ 0.03, 2.4 ÷ 0.6, 7 ÷ 0.25 ----------
function genDivDec() {
  for (let t = 0; t < 400; t++) {
    const b = pick([rdec(0.1, 0.9, 1), rdec(0.1, 0.9, 1), rdec(0.01, 0.09, 2), rdec(1.1, 9.9, 1), pick([D(25, 2), D(5, 1), D(2, 1), D(4, 1)])]);
    const r = chance(0.7) ? Q(ri(2, chance(0.7) ? 30 : 200)) : rdec(0.1, 20, 1);
    const a = qMul(r, b);
    if (!fits(a) || !fits(r)) continue;
    const kb = units(b).k;
    const node = B('/', Nm(a), Nm(b));
    const back = qDiv(b, a);
    const cands = [
      qDiv(r, Q(P10(kb))), // сдвинули точку только в делителе
      qMul(r, Q(10)), qDiv(r, Q(10)), qMul(r, Q(100)),
      qMul(a, b), // умножили
      dpOf(back) >= 0 && dpOf(back) <= 3 ? back : null,
    ];
    return workOut(node, cands);
  }
  fail('не подобралось');
}

// =============== Уровень 4 · Всё вместе ===============
const DENS = [2, 4, 5, 8, 10, 20, 25, 50, 100, 4, 5, 8, 20, 40, 125, 200, 250, 500, 1000];
function propFor(d) { for (;;) { const n = ri(1, d - 1); if (gcd(n, d) === 1) return n; } }

// ---------- 13. Десятичная ↔ обыкновенная: 0.375 = 3/8, 7/20 = 0.35, 2.75 = 2 3/4 ----------
function genDecFrac() {
  for (let t = 0; t < 400; t++) {
    const w = chance(0.8) ? 0 : ri(1, 5), d = w ? pick([2, 4, 5, 8, 10, 20, 25, 50, 100]) : pick(DENS), n = propFor(d);
    const f = Q(n, d), v = qAdd(Q(w), f);
    if (dpOf(v) > MAXK || dpOf(v) < 1) continue;
    const { u, k } = units(f);
    if (u <= 1) continue;
    if (chance(0.5)) { // в обыкновенную дробь
      const fIt = (q) => (q && q.n > 0 && q.d > 1 && q.d <= 1000 ? { h: qFracH(q), v: vKey(q), whole: Math.floor(q.n / q.d) } : null);
      const right = fIt(v);
      const cands = [
        { h: w ? '<span class="mn">' + w + frH(u, P10(k)) + '</span>' : frH(u, P10(k)), v: right.v, whole: w }, // не сократили
        fIt(qAdd(Q(w), Q(1, u))), // 0.25 → 1/25
        fIt(qAdd(Q(w), Q(u, P10(k + 1)))), k > 1 ? fIt(qAdd(Q(w), Q(u, P10(k - 1)))) : null,
      ].filter((c) => c && c.h !== right.h && c.whole === w);
      const fill = () => { const dd = pick([d, d, 2, 4, 5, 8, 10, 20, 25]), nn = ri(1, dd - 1), c = fIt(qAdd(Q(w), Q(nn, dd))); return c && c.whole === w ? c : null; };
      return { q: 'Write as a fraction in its simplest form', x: dStr(v), opts: sixOpts(right, cands, fill, true), chk: { t: 'tofrac' } };
    }
    // в десятичную
    const tryD = (s) => { try { return dParse(s); } catch (e) { return null; } };
    const back = Q(d, n);
    const cands = [
      tryD((w ? w : n) + '.' + (w ? '' + n + d : d)), // 3/8 → 3.8, 2 3/4 → 2.34
      tryD(w + '.' + n + d), // 3/8 → 0.38
      tryD(w + '.' + n), // 3/8 → 0.3
      w ? null : dpOf(back) >= 0 && dpOf(back) <= 3 ? back : null, // перевернули дробь
      qAdd(Q(w), qMul(f, Q(10))), qAdd(Q(w), qDiv(f, Q(10))),
    ].filter((c) => c && !qEq(c, v));
    return { q: 'Write as a decimal', x: qFracH(v), opts: sixDec(v, cands), chk: { t: 'todec' } };
  }
  fail('не подобралось');
}

// ---------- 14. Проценты ↔ десятичные: 35% = 0.35, 4% = 0.04, 0.125 = 12.5% ----------
function genPercent() {
  for (let t = 0; t < 400; t++) {
    const p = pick([Q(ri(1, 9)), Q(ri(11, 99)), Q(ri(11, 99)), Q(ri(101, 250)), rdec(1, 99, 1), Q(pick([10, 20, 30, 40, 50, 60, 70, 80, 90]))]);
    if (!fits(p, 1)) continue;
    const v = qDiv(p, Q(100));
    if (!fits(v)) continue;
    if (chance(0.5)) { // в десятичную
      const cands = [qDiv(p, Q(10)), qDiv(p, Q(1000)), p];
      return { q: 'Write as a decimal', x: dStr(p) + '%', opts: sixDec(v, cands), chk: { t: 'pct2dec' } };
    }
    const pIt = (q) => { const x = dIt(q); return x ? { h: x.h + '%', v: x.v } : null; };
    const cands = [pIt(qDiv(p, Q(10))), pIt(qMul(p, Q(10))), pIt(v), pIt(qDiv(p, Q(100)))];
    const fill = () => pIt(qAdd(p, D(ri(1, 9) * pick([-1, 1]), dpOf(p))));
    return { q: 'Write as a percentage', x: dStr(v), opts: sixOpts(pIt(p), cands, fill), chk: { t: 'dec2pct' } };
  }
  fail('не подобралось');
}

// ---------- 15. Порядок действий: 2.5 + 0.4 × 3, (1.2 + 0.8) × 0.5, 6 − 1.5 ÷ 0.5 ----------
function genOrder() {
  for (let t = 0; t < 400; t++) {
    const f = () => Nm(chance(0.7) ? rdec(0.1, 9.9, 1) : Q(ri(2, 9)));
    const divPair = () => { const b = pick([D(5, 1), D(2, 1), Q(2), Q(4), Q(5), D(4, 1), Q(3)]); const m = chance(0.6) ? Q(ri(2, 9)) : rdec(0.1, 4.9, 1); return [Nm(qMul(b, m)), Nm(b)]; };
    const form = pick(['a+bc', 'a-bc', 'ab+c', 'ab-c', 'a+b/c', 'a-b/c', '(a+b)c', '(a-b)c', '(a+b)/c']);
    let node;
    switch (form) {
      case 'a+bc': node = B('+', f(), B('*', f(), f())); break;
      case 'a-bc': node = B('-', f(), B('*', f(), f())); break;
      case 'ab+c': node = B('+', B('*', f(), f()), f()); break;
      case 'ab-c': node = B('-', B('*', f(), f()), f()); break;
      case 'a+b/c': { const [x, y] = divPair(); node = B('+', f(), B('/', x, y)); break; }
      case 'a-b/c': { const [x, y] = divPair(); node = B('-', f(), B('/', x, y)); break; }
      case '(a+b)c': node = B('*', Par(B('+', f(), f())), f()); break;
      case '(a-b)c': node = B('*', Par(B('-', f(), f())), f()); break;
      default: { const c = pick([Q(2), Q(4), Q(5), D(5, 1), D(2, 1)]); const s = qMul(c, chance(0.6) ? Q(ri(2, 9)) : rdec(0.1, 4.9, 1)); const a = rdec(0.1, Math.max(0.2, s.n / s.d - 0.1), 1); const b = qSub(s, a); if (!(b.n > 0)) continue; node = B('/', Par(B('+', Nm(a), Nm(b))), Nm(c)); }
    }
    const v = ev(node);
    if (!fits(v) || !render(node).includes('.')) continue; // хотя бы одна десятичная дробь
    const wrong = /\(/.test(form) ? ev(noPar(node)) : ev(node, 'lr');
    if (qEq(wrong, v) || !fits(wrong, 4)) continue;
    return workOut(node, [wrong]);
  }
  fail('не подобралось');
}

// ---------- темы ----------
// id — постоянный номер (по нему в коде прогресса узнаётся тема): только дописывать, не менять.
const LEVELS = [
  { lv: 1, name: 'Уровень 1 · Запись и округление', sub: 'Разряды, × и ÷ на 10, 100, 1000, сравнение, округление', en: 'Place value and rounding' },
  { lv: 2, name: 'Уровень 2 · Сложение и вычитание', sub: 'Выравниваем по точке, займ из целого', en: 'Add and subtract' },
  { lv: 3, name: 'Уровень 3 · Умножение и деление', sub: 'На целое и на десятичную', en: 'Multiply and divide' },
  { lv: 4, name: 'Уровень 4 · Всё вместе', sub: 'Обыкновенные дроби, проценты, порядок действий', en: 'Mixed problems' },
];
const LV_IDS = LEVELS.map((L) => L.lv);
const TOPICS = [
  { id: 1, lv: 1, t: 'Разряды', d: 'Значение цифры: десятые, сотые, тысячные', g: genDigit },
  { id: 2, lv: 1, t: '× и ÷ на 10, 100, 1000', d: 'Цифры сдвигаются на разряд', g: genTens },
  { id: 3, lv: 1, t: 'Сравнение', d: 'Больше, меньше, по порядку', g: genCompare },
  { id: 4, lv: 1, t: 'Округление до знаков', d: 'Decimal places: до десятых, сотых, до целого', g: genRoundDp },
  { id: 5, lv: 1, t: 'Значащие цифры', d: 'Significant figures', g: genRoundSf },
  { id: 6, lv: 2, t: 'Поровну знаков', d: 'Одинаковое число знаков после точки', g: genAddSame },
  { id: 7, lv: 2, t: 'Разное число знаков', d: 'Выравниваем по точке, а не по краю', g: genAddDiff },
  { id: 8, lv: 2, t: 'Вычитание с займом', d: 'Из целого числа и через точку', g: genSubBorrow },
  { id: 9, lv: 3, t: 'Десятичная × целое', d: 'Умножение на целое число', g: genMulInt },
  { id: 10, lv: 3, t: 'Десятичная × десятичная', d: 'Считаем знаки после точки', g: genMulDec },
  { id: 11, lv: 3, t: 'Деление на целое', d: 'Точка в ответе — над точкой', g: genDivInt },
  { id: 12, lv: 3, t: 'Деление на десятичную', d: 'Делитель делаем целым', g: genDivDec },
  { id: 13, lv: 4, t: 'Обыкновенные дроби', d: 'Десятичную — в обыкновенную и обратно', g: genDecFrac },
  { id: 14, lv: 4, t: 'Проценты', d: 'Проценты — в десятичную и обратно', g: genPercent },
  { id: 15, lv: 4, t: 'Порядок действий', d: 'Сначала скобки, потом × и ÷, потом + и −', g: genOrder },
];
const TOPIC = {}; TOPICS.forEach((t) => { TOPIC[t.id] = t; });

// одно задание по теме; recent — ключи последних заданий, чтобы не повторяться
function genTask(topicId, recent) {
  const topic = TOPIC[topicId];
  let task = null;
  for (let i = 0; i < 40; i++) {
    try { task = topic.g(); } catch (e) { if (i === 39) throw e; continue; }
    task.key = task.q + '|' + task.x;
    if (!recent || !recent.includes(task.key)) break;
  }
  task.topic = topicId;
  task.wide = task.opts.some((x) => plain(x.h).length > 12);
  return task;
}
