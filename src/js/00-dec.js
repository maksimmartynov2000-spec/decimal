'use strict';
// ===================== Десятичные дроби: точный счёт и запись =====================
// Значение — несократимая обыкновенная дробь {n, d} (целые, d > 0): Q(375, 1000) → {n: 3, d: 8}. Плавающей запятой нет:
// 0.1 + 0.2 считается как 1/10 + 2/10 = 3/10 и записывается «0.3».
// Десятичная запись — строка как в британских учебниках: точка, ноль перед точкой («0.5»), лишних нулей в конце нет
// (кроме округления: «2.40» до двух знаков после точки).
// Условие — дерево выражения: из него получаются и вид на экране (render), и значение (ev).

const MINUS = '−';
const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a; };
const P10 = (k) => 10 ** k;

// ---------- значения ----------
function Q(n, d) {
  if (d === undefined) d = 1;
  if (!Number.isInteger(n) || !Number.isInteger(d) || d === 0) throw new Error('дробь ' + n + '/' + d);
  if (d < 0) { n = -n; d = -d; }
  const g = gcd(n, d) || 1;
  return { n: n / g, d: d / g };
}
const qAdd = (a, b) => Q(a.n * b.d + b.n * a.d, a.d * b.d);
const qSub = (a, b) => Q(a.n * b.d - b.n * a.d, a.d * b.d);
const qMul = (a, b) => Q(a.n * b.n, a.d * b.d);
const qDiv = (a, b) => Q(a.n * b.d, a.d * b.n);
const qEq = (a, b) => a.n === b.n && a.d === b.d;
const qLess = (a, b) => a.n * b.d < b.n * a.d;
const D = (u, k) => Q(u, P10(k || 0)); // десятичная дробь: D(347, 2) = 3.47

// конечная ли десятичная дробь (в знаменателе только 2 и 5) и сколько у неё знаков после точки
function dpOf(q) {
  let d = q.d, two = 0, five = 0;
  while (d % 2 === 0) { d /= 2; two++; }
  while (d % 5 === 0) { d /= 5; five++; }
  return d === 1 ? Math.max(two, five) : -1;
}
// q = u / 10^k, k — число знаков после точки
function units(q) { const k = dpOf(q); if (k < 0) throw new Error('бесконечная дробь'); return { u: (q.n * P10(k)) / q.d, k }; }
// запись числа: «3.47», «0.06», «12»; fix — сколько знаков после точки писать (с нулями в конце: 2.40)
function dStr(q, fix) {
  const { u, k: k0 } = units(q);
  const k = Math.max(k0, fix || 0);
  const a = Math.abs(u * P10(k - k0));
  const s = String(a).padStart(k + 1, '0');
  return (u < 0 ? MINUS : '') + (k ? s.slice(0, -k) + '.' + s.slice(-k) : s);
}
// прочитать запись «3.47» (для проверок и вариантов, записанных строкой)
function dParse(s) {
  const m = String(s).match(/^(\d+)(?:\.(\d+))?$/);
  if (!m) throw new Error('не число «' + s + '»');
  const f = m[2] || '';
  return D(+(m[1] + f), f.length);
}

// ---------- округление ----------
// до знака 10^-p (p — число знаков после точки; p < 0 — до десятков, сотен), половина — вверх (как в школе)
function roundAt(q, p) {
  const { u, k } = units(q);
  if (p >= k) return q;
  const s = P10(k - p);
  const r = Math.floor((u + s / 2) / s);
  return p >= 0 ? D(r, p) : Q(r * P10(-p));
}
const truncAt = (q, p) => { const { u, k } = units(q); return p >= k ? q : p >= 0 ? D(Math.floor(u / P10(k - p)), p) : Q(Math.floor(u / P10(k - p)) * P10(-p)); };
// порядок первой значащей цифры: 3.47 → 0, 0.034 → −2, 846 → 2
function lead(q) { const { u, k } = units(q); return String(Math.abs(u)).length - 1 - k; }
// округлить до n значащих цифр; запись — с нулями в конце, если они значащие (0.0397 → «0.040», 1.96 → «2.0»)
function roundSf(q, n) {
  let p = n - 1 - lead(q);
  let r = roundAt(q, p);
  if (lead(r) > lead(q)) p--; // 9.97 → 10.0: после округления порядок вырос — знаков после точки на один меньше
  return { q: r, s: dStr(r, Math.max(0, p)) };
}

// ---------- вид на экране ----------
// дробь «столбиком» (в теме «десятичная ↔ обыкновенная»); окошко BOX — «Find the missing number»
const BOX = '<span class="bx">?</span>';
const frH = (n, d) => '<span class="fr"><span class="nu">' + n + '</span><span class="de">' + d + '</span></span>';
// обыкновенная дробь или смешанное число в несократимом виде
function qFracH(q) {
  if (q.d === 1) return String(q.n);
  const w = Math.floor(q.n / q.d), r = q.n % q.d;
  return w ? '<span class="mn">' + w + frH(r, q.d) + '</span>' : frH(r, q.d);
}
// текст записи для проверок и списка ошибок: дробь → «3/8», смешанное → «2 3/4», окошко → «?»
function plain(html) {
  return String(html).replace(/<span class="bx">[^<]*<\/span>/g, '?')
    .replace(/<span class="nu">([^<]*)<\/span><span class="de">([^<]*)<\/span>/g, '$1/$2')
    .replace(/(\d)<span class="fr">/g, '$1 ')
    .replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
}

// ---------- выражения ----------
const Nm = (q, s) => ({ k: 'q', q, s: s || dStr(q) }); // число: значение и запись
const Dn = (u, k) => Nm(D(u, k)); // число из «единиц»: Dn(347, 2) — 3.47
const B = (op, a, b) => ({ k: 'b', op, a, b }); // op: '+', '-', '*', '/'
const Par = (a) => ({ k: 'par', a });
const OPH = { '+': '+', '-': MINUS, '*': '×', '/': '÷' };

function render(n) {
  switch (n.k) {
    case 'q': return n.s;
    case 'b': return render(n.a) + ' ' + OPH[n.op] + ' ' + render(n.b);
    case 'par': return '(' + render(n.a) + ')';
  }
  throw new Error('неизвестный узел');
}
// значение; mode 'lr' — ошибка ученика «слева направо, без порядка действий» (скобки считаются отдельно)
function ev(n, mode) {
  switch (n.k) {
    case 'q': return n.q;
    case 'par': return ev(n.a, mode);
    case 'b': {
      if (mode === 'lr') {
        const flat = [];
        const walk = (x) => { if (x.k === 'b') { walk(x.a); flat.push(x.op); walk(x.b); } else flat.push(x); };
        walk(n);
        let acc = ev(flat[0], mode);
        for (let i = 1; i < flat.length; i += 2) acc = op2(flat[i], acc, ev(flat[i + 1], mode));
        return acc;
      }
      return op2(n.op, ev(n.a, mode), ev(n.b, mode));
    }
  }
  throw new Error('неизвестный узел');
}
function op2(op, a, b) {
  if (op === '+') return qAdd(a, b);
  if (op === '-') return qSub(a, b);
  if (op === '*') return qMul(a, b);
  return qDiv(a, b);
}
const noPar = (n) => (n.k === 'par' ? noPar(n.a) : n.k === 'b' ? B(n.op, noPar(n.a), noPar(n.b)) : n);

// ---------- «по столбикам», как ошибается ученик ----------
// числа выравниваются по точке; colOp — сложение без переноса или вычитание «из большей цифры меньшую»
function cols(a, b) {
  const x = units(a), y = units(b), k = Math.max(x.k, y.k);
  const sa = String(x.u * P10(k - x.k)), sb = String(y.u * P10(k - y.k));
  const L = Math.max(sa.length, sb.length);
  return { a: sa.padStart(L, '0'), b: sb.padStart(L, '0'), k };
}
function colNoCarry(a, b) { // сложили по столбикам, перенос забыли
  const c = cols(a, b);
  let s = '';
  for (let i = 0; i < c.a.length; i++) s += (+c.a[i] + +c.b[i]) % 10;
  return D(+s, c.k);
}
function colAbs(a, b) { // вычли по столбикам из большей цифры меньшую (без займа)
  const c = cols(a, b);
  let s = '';
  for (let i = 0; i < c.a.length; i++) s += Math.abs(+c.a[i] - +c.b[i]);
  return D(+s, c.k);
}
function rightAlign(a, b, op) { // выровняли по правому краю, а не по точке: 4.3 + 0.75 → 43 + 75 = 1.18
  const x = units(a), y = units(b), k = Math.max(x.k, y.k);
  const r = op === '+' ? x.u + y.u : x.u - y.u;
  return r > 0 ? D(r, k) : null;
}
