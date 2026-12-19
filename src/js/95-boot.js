// ===================== Запуск, тема, самообновление, офлайн =====================
function applyTheme(t) {
  if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t;
  else delete document.documentElement.dataset.theme;
}

// ---------- самообновление ----------
// В начале index.html лежит метка сборки <meta name="app-build">, её ставит tools/stamp.py.
// При открытии, при возврате в приложение и раз в 10 минут скачиваем начало свежего index.html и сравниваем метки.
// Новая сборка: ученик ничем не занят — перезагружаемся сразу; занят (см. isBusy) — плашка «Обновить».
const BUILD = (document.querySelector('meta[name="app-build"]') || {}).content || '';
const UPD_ON = !!BUILD && BUILD !== 'dev' && /^https?:$/.test(location.protocol);
const UPD_KEY = APP.key + 'upd';
let updNew = null, updAt = 0, updBusy = false, updGoing = false;

// «Занят»: курсор в поле ввода, открыто окно или ученик решает задание (ещё не ответил)
window.appBusy = () => !!UI.sheet || ((UI.view === 'topic' || UI.view === 'mixrun') && !!UI.task && !UI.answered && Date.now() - UI.shownAt < 15 * 60000);
function isBusy() {
  const a = document.activeElement;
  if (a && (a.matches('input, textarea, select') || a.isContentEditable)) return true;
  try { return !!window.appBusy(); } catch (e) { return false; }
}
const updGet = () => { try { return JSON.parse(sessionStorage.getItem(UPD_KEY) || 'null'); } catch (e) { return null; } };
const updPut = (v) => { try { if (v) sessionStorage.setItem(UPD_KEY, JSON.stringify(v)); else sessionStorage.removeItem(UPD_KEY); } catch (e) { /* нет хранилища */ } };

async function updCheck(force) {
  if (!UPD_ON || updBusy || updGoing || (!force && Date.now() - updAt < 60000) || navigator.onLine === false) return null;
  updBusy = true; updAt = Date.now();
  const ctl = typeof AbortController === 'function' ? new AbortController() : null;
  const tm = setTimeout(() => ctl && ctl.abort(), 9000);
  let found = null;
  try {
    const r = await fetch(location.pathname + '?upd=' + Date.now(), { cache: 'no-store', headers: { Range: 'bytes=0-4095' }, signal: ctl ? ctl.signal : undefined });
    let txt = '';
    if (r.body && r.body.getReader && typeof TextDecoder === 'function') {
      const rd = r.body.getReader(), dec = new TextDecoder();
      while (txt.length < 16384) {
        const x = await rd.read();
        if (x.done) break;
        txt += dec.decode(x.value, { stream: true });
        if (/name="app-build" content="[^"]*"/.test(txt)) break;
      }
      try { rd.cancel(); } catch (e) { /* уже закрыт */ }
    } else txt = (await r.text()).slice(0, 16384);
    const m = (r.ok || r.status === 206) && txt.match(/name="app-build" content="([^"]+)"/);
    if (m && m[1] !== BUILD && m[1] !== 'dev') { found = updNew = m[1]; updTick(); }
  } catch (e) { /* нет связи — проверим в следующий раз */ }
  clearTimeout(tm); updBusy = false;
  return found;
}
function updTick() {
  if (!updNew || updGoing) return;
  const tried = updGet();
  const looping = tried && tried.to === updNew && tried.n >= 2 && Date.now() - tried.at < 600000;
  if (isBusy() || looping) updBar(true); else updGo();
}
function updGo() {
  if (!updNew || updGoing) return;
  updGoing = true;
  const tried = updGet();
  updPut({ to: updNew, at: Date.now(), n: tried && tried.to === updNew ? (tried.n || 0) + 1 : 1 });
  toast('Обновляю приложение…', 2000);
  setTimeout(() => location.replace(location.pathname + '?v=' + encodeURIComponent(updNew) + location.hash), 600);
}
function updBar(on) {
  let el = document.getElementById('updbar');
  if (!on) { if (el) el.remove(); return; }
  if (el) return;
  el = document.createElement('div');
  el.id = 'updbar';
  el.setAttribute('role', 'status');
  el.innerHTML = '<span><b>Вышла новая версия</b><small>Прогресс сохранится</small></span>'
    + '<button type="button" class="btn primary" data-upd="go">Обновить</button>'
    + '<button type="button" class="x" data-upd="x" aria-label="Позже">✕</button>';
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-upd]');
    if (!b) return;
    e.stopPropagation();
    if (b.dataset.upd === 'go') updGo(); else { el.remove(); updNew = null; }
  });
  document.body.appendChild(el);
}

// ---------- заставка ----------
// Показывается при каждом запуске (она есть в разметке, ещё до скрипта). Держится не меньше 10 секунд от начала загрузки
// страницы и до тех пор, пока не загрузилось всё: шрифты, значки, первый экран. Потом плавно исчезает.
const SPLASH_MS = 10000;
// Сцены расписаны в секундах для 6-секундной заставки; при 10 секундах всё идёт медленнее в том же порядке (TS = 10/6).
const SPLASH_TS = SPLASH_MS / 6000;
const SPLASH_TAP_MS = 5000; // с какого момента заставку можно пропустить касанием

// Сцены заставки: при каждом запуске — одна из шести, случайная, но не та же, что в прошлый раз (номер — в dec:splash).
// Сцена — короткое решение, как в тетради (три-четыре строки, «=» в одну колонку), и стрелки, которые «рисует рука».
// Строка — знаки через пробел; «~» склеивает части одного числа без пробела («3.46@c2~7@c1» — 3.467, где 7 янтарная).
// Дробь — «числитель/знаменатель», внутри числителя и знаменателя «_» — пробел между частями («375_÷_125»).
// У части может быть цвет через «@»: c1 — янтарный, c2 — синий. Цвет показывает происхождение: стрелка и то, что из неё получилось, — одного цвета.
// Стрелка: [откуда, куда, высота изгиба, цвет, начало (с), длительность (с)]; точка — [строка, номер знака, 't' сверху | 'b' снизу].
// steps — когда появляются знаки: [строка, с какого знака, по какой, время (с)]. Название и подпись — всегда в 4,9 и 5,2 с.
// Сцена со столбиком (col) раскладывается отдельно: строка-пример сверху и сложение в столбик под ней, точки — в одну колонку.
const SCENES = [
  { name: 'column', // 4.3 + 0.75 в столбик: точка под точкой, 4.3 = 4.30
    top: '4.3@c1 + 0.75@c2', col: [['', '4.30', 'c1'], ['+', '0.75', 'c2']], res: '5.05', carry: '1' },
  { name: 'tens', // 3.47 × 100 = 34.7 × 10 = 347: каждое × 10 сдвигает цифры на разряд
    rows: ['3.47 × 100', '= 34.7@c1 × 10', '= 347@c2'],
    arrows: [[[0, 0, 'b'], [1, 1, 't'], 22, 'c1', 0.9, 1.0], [[1, 1, 'b'], [2, 1, 't'], 22, 'c2', 2.9, 0.9]],
    steps: [[0, 0, 2, 0], [1, 0, 0, 0.6], [1, 1, 1, 1.9], [1, 2, 3, 2.3], [2, 0, 0, 2.7], [2, 1, 1, 3.8]] },
  { name: 'multiply', // 0.3 × 0.2 = 3/10 × 2/10 = 6/100 = 0.06: десятые на десятые — сотые
    rows: ['0.3 × 0.2', '= 3@c1/10@c1 × 2@c2/10@c2', '= 6/100', '= 0.06'],
    arrows: [[[0, 0, 'b'], [1, 1, 't'], 22, 'c1', 0.9, 1.0], [[0, 2, 'b'], [1, 3, 't'], 22, 'c2', 2.0, 0.9]],
    steps: [[0, 0, 2, 0], [1, 0, 0, 0.6], [1, 1, 1, 1.9], [1, 2, 3, 2.9], [2, 0, 1, 3.6], [3, 0, 1, 4.3]] },
  { name: 'divide', // 4.5 ÷ 0.03 = 450 ÷ 3 = 150: оба числа × 100 — делитель стал целым
    rows: ['4.5 ÷ 0.03', '= 450@c1 ÷ 3@c2', '= 150'],
    arrows: [[[0, 0, 'b'], [1, 1, 't'], 22, 'c1', 0.9, 1.0], [[0, 2, 'b'], [1, 3, 't'], 22, 'c2', 2.0, 0.9]],
    steps: [[0, 0, 2, 0], [1, 0, 0, 0.6], [1, 1, 1, 1.9], [1, 2, 2, 2.6], [1, 3, 3, 2.9], [2, 0, 1, 4.0]] },
  { name: 'fraction', // 0.375 = 375/1000 = (375 ÷ 125)/(1000 ÷ 125) = 3/8: три знака — тысячные
    rows: ['0.375', '= 375@c1/1000@c1', '= 375_÷@c2_125@c2/1000_÷@c2_125@c2', '= 3@c2/8@c2'],
    arrows: [[[0, 0, 'b'], [1, 1, 't'], 22, 'c1', 0.9, 1.0], [[2, 1, 'b'], [3, 1, 't'], 22, 'c2', 3.3, 0.8]],
    steps: [[0, 0, 0, 0], [1, 0, 0, 0.6], [1, 1, 1, 1.9], [2, 0, 1, 2.6], [3, 0, 0, 3.4], [3, 1, 1, 4.1]] },
  { name: 'round', // 3.467 до сотых: 7 ≥ 5 — к 3.46 прибавляем одну сотую
    rows: ['3.46@c2~7@c1', '≈ 3.46@c2 +@c1 0.01@c1', '= 3.47'],
    arrows: [[[0, 0, 'b'], [1, 1, 't'], 22, 'c2', 0.9, 1.0], [[0, 1, 'b'], [1, 3, 't'], 22, 'c1', 2.0, 0.9]],
    steps: [[0, 0, 1, 0], [1, 0, 0, 0.6], [1, 1, 1, 1.9], [1, 2, 3, 2.9], [2, 0, 1, 4.0]] },
];
function splashPick() {
  const forced = +(new URLSearchParams(location.search).get('scene') || 0); // для проверок: ?scene=1…6
  if (forced >= 1 && forced <= SCENES.length) return forced - 1;
  const last = store.get('splash', -1);
  let i = Math.floor(Math.random() * (SCENES.length - 1));
  if (i >= last && last >= 0) i++;
  store.set('splash', i);
  return i;
}

// Раскладка по настоящим ширинам знаков и анимация по шагам (Web Animations). При «уменьшении движения» — сразу последний кадр.
// У строки есть «средняя линия» m: на ней черта дроби и середина знаков действий; числа стоят так, чтобы их середина была на ней же.
function splashRun() {
  const svg = document.getElementById('spEx');
  if (!svg || svg.childNodes.length) return;
  const sc = SCENES[splashPick()];
  svg.dataset.scene = sc.name;
  const NS = 'http://www.w3.org/2000/svg';
  const reduce = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const root = document.createElementNS(NS, 'g'); svg.appendChild(root);
  const mk = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); (parent || root).appendChild(e); return e; };
  const colorOf = (s) => { const [t, c] = s.split('@'); return { t, c: c || '' }; };
  // текст из частей с цветами: «375_÷@c2_125@c2» → 375 ÷ 125, где «÷ 125» синие
  const textEl = (src, cls, parent) => {
    const el = mk('text', { class: cls, 'text-anchor': 'middle' }, parent);
    src.split('_').forEach((seg, i) => { const { t, c } = colorOf(seg); const ts = mk('tspan', c ? { class: c } : {}, el); ts.textContent = (i ? ' ' : '') + t; });
    return el;
  };
  const isOp = (t) => /^[+−×÷=≈]$/.test(colorOf(t).t);
  // стрелка: плавная кривая от p к q через опорные точки c1, c2 и наконечник по касательной в конце
  const arrow = (p, c1, c2, q, cls, at, dur) => {
    const f = (x) => x.toFixed(1);
    const line = mk('path', { class: cls, d: `M${f(p.x)} ${f(p.y)} C${f(c1.x)} ${f(c1.y)} ${f(c2.x)} ${f(c2.y)} ${f(q.x)} ${f(q.y)}` });
    const ang = Math.atan2(q.y - c2.y, q.x - c2.x), L = 11, sp = 0.5;
    const e = (k) => `${f(q.x - L * Math.cos(ang + k))} ${f(q.y - L * Math.sin(ang + k))}`;
    const head = mk('path', { class: cls, d: `M${e(-sp)} L${f(q.x)} ${f(q.y)} L${e(sp)}` });
    return { line, head, at, dur };
  };
  const T = (sec) => sec * SPLASH_TS * 1000;
  const fade = (els, at, dy) => els.forEach((el, k) => el.animate([{ opacity: 0, transform: `translateY(${dy === undefined ? 8 : dy}px)` }, { opacity: 1, transform: 'none' }],
    { duration: 600, delay: T(at + k * 0.07), easing: 'ease-out', fill: 'both' }));
  let arrows = [];
  const anim = [];
  // строка-пример знаками через пробел (и «~» без пробела); m — средняя линия
  const rowAt = (src, m) => {
    const toks = [];
    src.split(' ').forEach((word) => word.split('~').forEach((s, j) => {
      const g = mk('g', {});
      const o = { g, m, j: j > 0 };
      if (isOp(s)) {
        const { t, c } = colorOf(s);
        o.k = 'op'; o.el = mk('text', { class: 'op ' + c, 'text-anchor': 'middle', y: m + (t === '×' ? 12 : 15) }, g); o.el.textContent = t;
        o.w = o.el.getComputedTextLength();
      } else if (s.includes('/')) {
        const [nu, de] = s.split('/');
        o.k = 'fr';
        o.nu = textEl(nu, 'f', g); o.de = textEl(de, 'f', g);
        o.nu.setAttribute('y', m - 9); o.de.setAttribute('y', m + 37);
        const cn = colorOf(nu).c, cd = colorOf(de).c, plainPart = (x) => !x.includes('_');
        o.bar = mk('line', { class: 'bar ' + (plainPart(nu) && plainPart(de) && cn === cd ? cn : ''), y1: m, y2: m }, g);
        o.w = Math.max(o.nu.getComputedTextLength(), o.de.getComputedTextLength()) + 12;
      } else {
        const { t, c } = colorOf(s);
        o.k = 'n'; o.el = mk('text', { class: 'd ' + c, 'text-anchor': 'middle', y: m + 18 }, g); o.el.textContent = t;
        o.w = o.el.getComputedTextLength();
      }
      toks.push(o);
    }));
    const gap = (a, b) => (b.j ? 0 : a.k === 'op' || b.k === 'op' ? 14 : 10);
    let w = 0; toks.forEach((o, i) => { w += (i ? gap(toks[i - 1], o) : 0) + o.w; });
    return { toks, w, m, gap };
  };
  const place = (r, x0) => {
    let x = x0;
    r.toks.forEach((o, i) => {
      if (i) x += r.gap(r.toks[i - 1], o);
      o.x = x; o.c2 = x + o.w / 2;
      for (const el of [o.el, o.nu, o.de]) if (el) el.setAttribute('x', o.c2.toFixed(1));
      if (o.bar) { o.bar.setAttribute('x1', (x + 2).toFixed(1)); o.bar.setAttribute('x2', (x + o.w - 2).toFixed(1)); }
      x += o.w;
    });
  };
  const edge = (o, side) => {
    const top = o.k === 'fr' ? 48 : o.k === 'op' ? 22 : 30, bot = o.k === 'fr' ? 50 : o.k === 'op' ? 20 : 30;
    return { x: o.c2, y: side === 't' ? o.m - top : o.m + bot };
  };

  if (sc.col) {
    // ---------- столбик: сверху пример, под ним числа точка под точкой, черта, ответ ----------
    const top = rowAt(sc.top, 100);
    place(top, 170 - top.w / 2);
    const probe = mk('text', { class: 'd' }); probe.textContent = '0';
    const cw = probe.getComputedTextLength() + 1; probe.textContent = '.';
    const pw = probe.getComputedTextLength() + 2; probe.remove();
    const X0 = 170 + cw / 2; // точка — чуть правее середины: справа два знака, слева один
    const xAt = (j) => (j < 0 ? X0 - pw / 2 - cw * (-j - 0.5) : X0 + pw / 2 + cw * (j - 0.5)); // j < 0 — целая часть (−1 — единицы), j > 0 — знаки после точки
    const num = (s, m, cls) => {
      const [ip, fp] = s.split('.');
      const out = [];
      const put = (ch, x) => { const g = mk('g', {}); const el = mk('text', { class: 'd ' + (cls || ''), 'text-anchor': 'middle', x: x.toFixed(1), y: m + 18 }, g); el.textContent = ch; out.push({ g, x, m }); };
      [...ip].forEach((ch, i) => put(ch, xAt(i - ip.length)));
      put('.', X0);
      [...fp].forEach((ch, i) => put(ch, xAt(i + 1)));
      return out;
    };
    const M1 = 250, M2 = 338, MR = 448;
    const lines = sc.col.map(([op, s, c], i) => {
      const m = i ? M2 : M1;
      const chars = num(s, m, c);
      let opEl = null;
      if (op) { const g = mk('g', {}); const el = mk('text', { class: 'op', 'text-anchor': 'middle', x: (xAt(-1) - cw * 1.6).toFixed(1), y: m + 15 }, g); el.textContent = op; opEl = g; }
      return { chars, opEl, m };
    });
    const bar = mk('line', { class: 'bar', x1: (xAt(-1) - cw * 2.2).toFixed(1), x2: (xAt(2) + cw * 0.7).toFixed(1), y1: M2 + 50, y2: M2 + 50 });
    const res = num(sc.res, MR, '');
    // перенос из сотых… из десятых в единицы: маленькая «1» над единицами
    const cg = mk('g', {});
    mk('text', { class: 'cr', 'text-anchor': 'middle', x: xAt(-1).toFixed(1), y: M1 - 38 }, cg).textContent = sc.carry;
    // стрелки: 4.3 — вокруг слева в верхнюю строку столбика, 0.75 — вокруг справа во вторую
    const a = edge(top.toks[0], 'b'), b = edge(top.toks[2], 'b');
    const l = { x: xAt(-1) - cw * 0.9, y: M1 + 2 }, r = { x: xAt(2) + cw * 0.85, y: M2 + 2 };
    arrows = [
      arrow(a, { x: a.x - 34, y: a.y + 40 }, { x: l.x - 46, y: l.y }, l, 'c1', 0.9, 1.0),
      arrow(b, { x: b.x + 34, y: b.y + 40 }, { x: r.x + 52, y: r.y - 10 }, r, 'c2', 2.1, 1.0),
    ];
    anim.push(() => {
      fade(top.toks.map((o) => o.g), 0, 6);
      fade(lines[0].chars.slice(0, 3).map((o) => o.g), 1.8); fade([lines[0].chars[3].g], 2.2); // 4.3, потом дописанный ноль
      fade([lines[1].opEl].concat(lines[1].chars.map((o) => o.g)), 2.9);
      fade([bar], 3.3, 0);
      const rr = res.slice().reverse(); // ответ — справа налево, как считают в столбик
      fade([rr[0].g], 3.5); fade([rr[1].g, cg], 3.9); fade([rr[2].g, rr[3].g], 4.3);
    });
  } else {
    // ---------- строки, «=» в одну колонку ----------
    const YS = [100];
    const linked = (ri) => sc.arrows.some(([a, b]) => a[0] === ri && b[0] === ri + 1);
    for (let ri = 1; ri < sc.rows.length; ri++) YS.push(YS[ri - 1] + (linked(ri - 1) ? 140 : 108));
    const rows = sc.rows.map((src, ri) => rowAt(src, YS[ri]));
    // первая строка — после колонки «=», как в тетради
    const eqw = rows[1].toks[0].w + 14;
    const wmax = Math.max(rows[0].w + eqw, ...rows.slice(1).map((r) => r.w));
    const x0 = 170 - wmax / 2;
    rows.forEach((r, i) => place(r, i ? x0 : x0 + eqw));
    arrows = sc.arrows.map(([pa, pb, h, cls, at, dur]) => {
      const p = edge(rows[pa[0]].toks[pa[1]], pa[2]), q = edge(rows[pb[0]].toks[pb[1]], pb[2]);
      const dy1 = pa[2] === 't' ? -h : h, dy2 = pb[2] === 't' ? -h : h;
      return arrow(p, { x: p.x + (q.x - p.x) * 0.12, y: p.y + dy1 }, { x: q.x - (q.x - p.x) * 0.12, y: q.y + dy2 }, q, cls, at, dur);
    });
    anim.push(() => { for (const [ri, i, j, at] of sc.steps) fade(rows[ri].toks.slice(i, j + 1).map((o) => o.g), at, ri ? 8 : 6); });
  }
  // поле — по нарисованному: без пустых полос сверху и снизу; ширина не меньше 290 — короткие сцены не раздуваются, длинные чуть мельче
  const bb = root.getBBox(), pad = 8;
  const vw = Math.max(290, bb.width + 2 * pad), vh = bb.height + 2 * pad;
  svg.setAttribute('viewBox', `${(bb.x + bb.width / 2 - vw / 2).toFixed(1)} ${(bb.y - pad).toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}`);
  const title = document.getElementById('spTitle'), sub = document.getElementById('spSub');
  if (reduce || typeof svg.animate !== 'function') return;
  for (const a of arrows) {
    const L = a.line.getTotalLength(), H = a.head.getTotalLength();
    // промежуток длиннее линии: иначе следующий штрих нулевой длины с круглым концом виден точкой в конце стрелки (Safari)
    a.line.style.strokeDasharray = L + ' ' + (L + 20); a.head.style.strokeDasharray = H + ' ' + (H + 20);
    // и до своего начала стрелка совсем скрыта
    a.line.style.opacity = a.head.style.opacity = '0';
    a.line.animate([{ strokeDashoffset: L, opacity: 1 }, { strokeDashoffset: 0, opacity: 1 }], { duration: T(a.dur), delay: T(a.at), easing: 'cubic-bezier(.45,.05,.35,1)', fill: 'forwards' });
    a.head.animate([{ strokeDashoffset: H, opacity: 1 }, { strokeDashoffset: 0, opacity: 1 }], { duration: 300, delay: T(a.at + a.dur), easing: 'ease-out', fill: 'forwards' });
  }
  anim.forEach((f) => f());
  fade([title], 4.9); fade([sub], 5.2);
}
function splashStart() {
  const go = () => { try { splashRun(); } catch (e) { /* без примера заставка всё равно работает */ } };
  // ширины знаков меряются после загрузки шрифта (он встроен — это доли секунды); не дольше 800 мс
  if (document.fonts && document.fonts.load) {
    Promise.race([document.fonts.load('600 50px "Lora B"'), new Promise((r) => setTimeout(r, 800))]).then(go, go);
  } else go();
}
let splashGone = false;
const splashWaiters = [];
const afterSplash = (fn) => { if (splashGone) fn(); else splashWaiters.push(fn); };
function splashHide() {
  const el = document.getElementById('splash');
  const loaded = new Promise((r) => (document.readyState === 'complete' ? r() : window.addEventListener('load', r, { once: true })));
  const fonts = document.fonts && document.fonts.ready ? document.fonts.ready.catch(() => {}) : Promise.resolve();
  const icon = new Promise((r) => { const im = new Image(); im.onload = im.onerror = r; im.src = 'icon-192.png'; }); // значок — в кэш браузера
  const minTime = new Promise((r) => setTimeout(r, Math.max(0, SPLASH_MS - performance.now())));
  const finish = () => {
    if (splashGone) return;
    splashGone = true;
    if (el) {
      el.classList.add('loaded');
      const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
      setTimeout(() => { el.classList.add('done'); setTimeout(() => el.remove(), reduce ? 0 : 500); }, reduce ? 0 : 200);
    }
    splashWaiters.splice(0).forEach((fn) => fn());
  };
  Promise.all([loaded, fonts, icon, minTime]).then(finish, finish);
  // пропуск: после загрузки и не раньше 5-й секунды внизу появляется «Коснитесь, чтобы начать», касание сразу открывает приложение
  const tapTime = new Promise((r) => setTimeout(r, Math.max(0, SPLASH_TAP_MS - performance.now())));
  Promise.all([loaded, fonts, icon, tapTime]).then(() => {
    if (splashGone || !el) return;
    el.classList.add('tap');
    el.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); finish(); });
  }, () => {});
  setTimeout(finish, 15000); // что бы ни случилось, заставка не останется навсегда
}

// ---------- запуск ----------
function boot() {
  splashStart();
  splashHide();
  applyTheme(store.get('theme', 'auto'));
  loadDb();
  dailyBackup();
  document.addEventListener('click', onClick);
  document.addEventListener('keydown', onKey);
  $('#veil').addEventListener('click', closeSheet);
  window.addEventListener('scroll', () => $('#appbar').classList.toggle('sc', window.scrollY > 4), { passive: true });
  // незаконченный микс: открываем раздел «Микс», там кнопка «Продолжить»
  const p = me();
  if (p && p.run) UI.tab = 'mix';
  show();
  if (UPD_ON) {
    const was = updGet();
    if (was && was.to === BUILD) { updPut(null); afterSplash(() => setTimeout(() => toast('Приложение обновлено'), 300)); }
    if (/[?&]v=/.test(location.search) && history.replaceState) { try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) { /* не страшно */ } }
    setTimeout(() => updCheck(true), 1500);
    setInterval(() => { if (document.visibilityState === 'visible') updCheck(); }, 600000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') updCheck(true); });
    window.addEventListener('pageshow', (e) => { if (e.persisted) updCheck(true); });
    window.addEventListener('online', () => updCheck(true));
  }
  if ('serviceWorker' in navigator && /^https:$/.test(location.protocol)) {
    window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => { /* без офлайна */ }); });
  }
  if (saveFail) afterSplash(() => toast('Не получается сохранять прогресс: возможно, включён частный режим браузера', 6000));
}
// для проверок (tools/check.js)
window.__app = { get build() { return BUILD; }, get on() { return UPD_ON; }, get found() { return updNew; }, check: () => updCheck(true), busy: isBusy, splashGone: () => splashGone, ui: UI, me, db: () => DB, seed: (n) => seedRnd(n) };
window.__upd = window.__app;
boot();
