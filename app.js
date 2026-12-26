'use strict';
const KEY = 'kostapp.v1';
const SLOTS = ['Morgenmad', 'Frokost', 'Aftensmad', 'Snack'];
const DAYS = ['Man', 'Tir', 'Ons', 'Tor', 'Fre', 'Lør', 'Søn'];
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const nf = (n, d = 0) => (Number(n) || 0).toLocaleString('da-DK', { maximumFractionDigits: d });
const kr = n => 'ca. ' + nf(n, n < 20 ? 1 : 0) + ' kr.';

/* ---------- Datoer (altid lokal tid) ---------- */
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const toDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = toDate(s); d.setDate(d.getDate() + n); return iso(d); };
const today = () => iso(new Date());
const monday = s => addDays(s, -((toDate(s).getDay() + 6) % 7));
const between = (a, b) => Math.round((toDate(b) - toDate(a)) / 864e5);
const nice = (s, o = { weekday: 'long', day: 'numeric', month: 'short' }) => {
  const t = toDate(s).toLocaleDateString('da-DK', o);
  return t[0].toUpperCase() + t.slice(1);
};

/* ---------- Data ---------- */
const fresh = () => ({ v: 1, foods: structuredClone(START_FOODS), recipes: structuredClone(START_RECIPES), log: {}, plan: {}, shop: [], profile: null, targets: null, weights: {}, lastBackup: null, snooze: null });
const valid = s => s && s.v === 1 && Array.isArray(s.foods) && Array.isArray(s.recipes) && Array.isArray(s.shop)
  && s.log && typeof s.log === 'object' && s.plan && typeof s.plan === 'object';
/** Tilføjer felter, som ældre data og kopier mangler. */
function upgrade(s) {
  const w = s.weights && typeof s.weights === 'object' ? s.weights : {};
  s.weights = Object.fromEntries(Object.entries(w).filter(([d, kg]) => /^\d{4}-\d\d-\d\d$/.test(d) && kg > 0));
  s.lastBackup ??= null; s.snooze ??= null;
  return s;
}
let S = fresh();
let blocked = false; // sat, hvis gemte data ikke kan læses, så de ikke bliver overskrevet
try {
  const raw = localStorage.getItem(KEY);
  if (raw) { const p = JSON.parse(raw); if (valid(p)) S = upgrade(p); else blocked = true; }
} catch { blocked = true; }

function save() {
  if (blocked) return toast('Dine gemte data kan ikke læses, så ændringen er ikke gemt.');
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { toast('Ændringen kunne ikke gemmes på telefonen.'); }
}
const commit = () => { save(); render(); };

const food = id => S.foods.find(f => f.id === id);
const recipe = id => S.recipes.find(r => r.id === id);
const find = (type, id) => type === 'food' ? food(id) : recipe(id);
const foodAt = (f, g) => ({ kcal: f.kcal * g / 100, protein: f.protein * g / 100, cost: f.price && f.pack ? f.price * g / f.pack : null });
function sum(parts) {
  return parts.reduce((a, p) => ({ kcal: a.kcal + p.kcal, protein: a.protein + p.protein, cost: a.cost === null || p.cost === null ? null : a.cost + p.cost }), { kcal: 0, protein: 0, cost: 0 });
}
/** Næring og pris for én portion. */
function unit(type, x) {
  if (type === 'food') return foodAt(x, x.portion);
  const t = sum(x.items.map(i => foodAt(food(i.food), i.g)));
  return { kcal: t.kcal / x.portions, protein: t.protein / x.portions, cost: t.cost === null ? null : t.cost / x.portions };
}
const times = (u, n) => ({ kcal: u.kcal * n, protein: u.protein * n, cost: u.cost === null ? null : u.cost * n });
const perTen = u => u.cost ? u.protein / u.cost * 10 : null;
const grams = (f, g) => f.piece ? `${nf(g / f.piece, 1)} stk.` : `${nf(g)} g`;
const all = () => [...S.recipes.map(x => ({ type: 'recipe', x })), ...S.foods.map(x => ({ type: 'food', x }))];
const facts = u => `${nf(u.kcal)} kcal · ${nf(u.protein)} g protein`;

/* ---------- Madikoner ---------- */
// Første match vinder. [ord i navnet, ikon, farvegruppe]
const ICONS = [
  [/shake|smoothie/, '🥤', 'misc'], [/oats|grød/, '🥣', 'grain'], [/chili/, '🌶️', 'meat'], [/dahl|karry|curry/, '🍛', 'grain'],
  [/pasta|lasagne|spag|nudl/, '🍝', 'meat'], [/burger/, '🍔', 'meat'], [/pizza/, '🍕', 'meat'], [/brød|bolle|toast/, '🍞', 'grain'],
  [/kylling|kalkun/, '🍗', 'meat'], [/okse|bøf|kød(?!e)/, '🥩', 'meat'], [/svin|flæsk|bacon|skinke/, '🥓', 'meat'],
  [/(^|[ ,])tun|laks|makrel|fisk|torsk/, '🐟', 'dairy'], [/(^|[ ,])æg/, '🥚', 'grain'], [/banan/, '🍌', 'grain'], [/æble/, '🍎', 'meat'], [/bær/, '🫐', 'misc'],
  [/peanut|nød|mandl/, '🥜', 'grain'], [/kokos/, '🥥', 'dairy'], [/skyr|yoghurt|hytteost/, '🥣', 'dairy'], [/(^|[ ,])ost/, '🧀', 'grain'], [/mælk/, '🥛', 'dairy'],
  [/linse|bønne|kikær/, '🫘', 'meat'], [/(^|[ ,])ris/, '🍚', 'dairy'], [/kartof/, '🥔', 'grain'], [/tomat/, '🍅', 'meat'], [/løg/, '🧅', 'misc'],
  [/guler/, '🥕', 'grain'], [/grønt|grøntsag|salat|broccoli|spinat|ært/, '🥦', 'veg'], [/avocado/, '🥑', 'veg'], [/havre|mysli|müsli/, '🌾', 'grain'],
  [/olie/, '🫒', 'veg'], [/smør/, '🧈', 'grain'], [/protein|whey/, '💪', 'misc'], [/kaffe/, '☕', 'grain'],
];
const look = name => { const n = String(name).toLowerCase(); return ICONS.find(([re]) => re.test(n)) || [0, '🍽️', 'misc']; };
const icon = name => { const [, e, t] = look(name); return `<i class="ic t-${t}" aria-hidden="true">${e}</i>`; };

/* ---------- Visning ---------- */
let tab = 'today', day = today(), lastToday = today(), week = monday(today()), seg = 'recipe', sort = 'value', meSeg = 'trend';

function render() {
  document.body.dataset.tab = tab;
  $('meta[name=theme-color]').content = getComputedStyle(document.body).getPropertyValue('--hero').trim();
  $('#view').innerHTML = { today: viewToday, plan: viewPlan, shop: viewShop, food: viewFood, me: viewMe }[tab]();
  for (const b of document.querySelectorAll('#tabs button')) b.dataset.tab === tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current');
}

let ringWas = {};
function ring(key, value, goal, radius) {
  const now = goal ? Math.min(100, value / goal * 100) : 0, was = ringWas[key] ?? 0;
  ringWas[key] = now;
  return `<circle class="track" cx="70" cy="70" r="${radius}"/>${now ? `<circle class="arc ${key}" cx="70" cy="70" r="${radius}" pathLength="100" stroke-dasharray="${now} 200" style="--from:${was}"/>` : ''}`;
}
function stat(key, value, goal, u, label) {
  const left = Math.round(goal - value);
  return `<div class="stat ${key}"><strong>${nf(value)}</strong><span>${goal ? `af ${nf(goal)} ` : ''}${label}</span>${goal ? `<small>${left > 0 ? `${nf(left)} ${u} tilbage` : 'Målet er nået 🎉'}</small>` : ''}</div>`;
}

function viewToday() {
  const log = S.log[day] || [], t = sum(log.map(e => times(e, e.amount)));
  const goal = S.targets || {}, isToday = day === today();
  const planned = (S.plan[day] || []).filter(p => !log.some(e => e.plan === p.id));
  const favs = all().filter(i => i.x.fav);
  return `<header class="hero"><div class="head"><h1>${isToday ? 'I dag' : nice(day)}</h1><div>
      <button class="arrow" data-act="day" data-n="-1" aria-label="Forrige dag">‹</button>
      <button class="arrow" data-act="day" data-n="1" aria-label="Næste dag">›</button></div></div>
    <div class="today"><svg viewBox="0 0 140 140" aria-hidden="true">${ring('kcal', t.kcal, goal.kcal, 60)}${ring('protein', t.protein, goal.protein, 42)}</svg>
      <div>${stat('kcal', t.kcal, goal.kcal, 'kcal', 'kcal')}${stat('protein', t.protein, goal.protein, 'g', 'g protein')}</div></div>
    ${log.length && t.cost ? `<p class="cost">Dagens mad koster ${kr(t.cost)}</p>` : ''}
    ${S.targets ? '' : '<button class="btn" data-act="goal">Beregn dit dagsmål</button>'}</header>
    ${isToday && backupDue() ? `<section class="card"><h3>Tid til en kopi</h3><p class="muted" style="margin-top:4px">${S.lastBackup ? `Det er ${between(S.lastBackup, today())} dage siden, du sidst gemte en.` : 'Du har ikke gemt en kopi endnu.'} Vælg Arkivér i Filer og derefter iCloud Drive.</p>
      <div class="two"><button class="btn" data-act="export">Gem en kopi</button><button class="btn alt" style="margin:0" data-act="snooze">I morgen</button></div></section>` : ''}
    ${planned.length ? `<h2>På planen</h2><div class="list">${planned.map(p => { const x = find(p.type, p.ref); return `<div class="line"><div class="row">${icon(x.name)}<span>${esc(x.name)}<small>${p.slot} · ${facts(times(unit(p.type, x), p.amount))}</small></span></div><button class="side" data-act="eat" data-id="${esc(p.id)}">Spist</button></div>`; }).join('')}</div>` : ''}
    <h2>Favoritter</h2>
    ${favs.length ? `<div class="favs">${favs.map(({ type, x }) => { const u = unit(type, x); return `<button class="t-${look(x.name)[2]}" data-act="log" data-type="${type}" data-id="${esc(x.id)}"><i aria-hidden="true">${look(x.name)[1]}</i><b>${esc(x.name)}</b><small>${facts(u)}</small></button>`; }).join('')}</div>` : '<p class="muted">Tryk på stjernen under Mad for at få en favorit her.</p>'}
    <button class="btn alt" style="margin-top:12px" data-act="pick-log">Find andet mad</button>
    <h2>Spist</h2><div class="list">${log.length ? log.map(e => `<div class="line"><button class="row" data-act="entry" data-id="${esc(e.id)}">${icon(e.name)}<span>${esc(e.name)}<small>${amountText(e)}</small></span><span class="num">${nf(e.kcal * e.amount)} kcal<small>${nf(e.protein * e.amount)} g protein</small></span></button></div>`).join('') : '<p class="empty">Intet endnu. Tryk på en favorit for at tilføje en portion.</p>'}</div>`;
}
const amountText = e => e.g ? `${nf(e.g * e.amount)} g` : `${nf(e.amount, 2)} ${e.amount === 1 ? 'portion' : 'portioner'}`;

function viewPlan() {
  const end = addDays(week, 6), o = { day: 'numeric', month: 'short' };
  return `<header class="hero"><div class="head"><h1>${week === monday(today()) ? 'Denne uge' : `${nice(week, o)} – ${nice(end, o)}`}</h1><div>
      <button class="arrow" data-act="week" data-n="-7" aria-label="Forrige uge">‹</button>
      <button class="arrow" data-act="week" data-n="7" aria-label="Næste uge">›</button></div></div>
    <div class="week">${DAYS.map((n, i) => { const d = addDays(week, i), c = (S.plan[d] || []).length; return `<button data-act="jump" data-day="${d}" ${d === today() ? 'class="now"' : ''} aria-label="${nice(d)}, ${c} på planen"><small>${n}</small><b>${toDate(d).getDate()}</b><i>${'•'.repeat(Math.min(3, c))}</i></button>`; }).join('')}</div>
    <button class="btn" data-act="pick-plan" data-day="${today() > week && today() <= end ? today() : week}">Planlæg et måltid</button></header>
    ${DAYS.map((_, i) => {
      const d = addDays(week, i), list = [...(S.plan[d] || [])].sort((a, b) => SLOTS.indexOf(a.slot) - SLOTS.indexOf(b.slot));
      const t = sum(list.map(p => times(unit(p.type, find(p.type, p.ref)), p.amount)));
      return `<h2 id="d-${d}">${nice(d)}${d === today() ? ' (i dag)' : ''}</h2><div class="list">${list.map(p => `<div class="line"><button class="row" data-act="plan-item" data-day="${d}" data-id="${esc(p.id)}">${icon(find(p.type, p.ref).name)}<span>${esc(find(p.type, p.ref).name)}<small>${p.slot}${p.amount === 1 ? '' : ` · ${nf(p.amount, 2)} portioner`}</small></span></button></div>`).join('')}
        <div class="line"><button class="row" data-act="pick-plan" data-day="${d}"><span class="add">Tilføj</span><small class="num">${list.length ? facts(t) : ''}</small></button></div></div>`;
    }).join('')}`;
}

function shopInfo(i) {
  const f = i.food && food(i.food);
  if (!f) return { text: '', cost: 0 };
  if (!f.pack) return { text: grams(f, i.g), cost: 0 };
  const n = Math.max(1, Math.ceil(i.g / f.pack - .001)), cost = (f.price || 0) * n;
  const size = f.piece === f.pack ? `${n} stk.` : `${n} pk. a ${grams(f, f.pack)} (skal bruge ${grams(f, i.g)})`;
  return { text: size + (cost ? ` · ${kr(cost)}` : ''), cost };
}
function viewShop() {
  const items = [...S.shop].sort((a, b) => a.done - b.done), left = items.filter(i => !i.done);
  const cost = left.reduce((a, i) => a + shopInfo(i).cost, 0);
  return `<header class="hero"><div class="head"><h1>Indkøb</h1>${items.some(i => i.done) ? '<button class="quiet" data-act="shop-clear">Fjern købte</button>' : ''}</div>
    ${items.length ? `<div class="basket"><strong>${left.length ? `${left.length} ${left.length === 1 ? 'vare' : 'varer'} tilbage` : 'Alt er købt 🎉'}</strong><span>${cost ? kr(cost) : ''}</span></div><div class="bar"><i style="width:${(items.length - left.length) / items.length * 100}%"></i></div>` : ''}
    <button class="btn" data-act="shop-plan">Hent varer til de næste 7 dage</button></header>
    <form class="adder" id="shop-add"><input name="name" aria-label="Ny vare" placeholder="Tilføj en vare" autocomplete="off" enterkeyhint="done"><button class="btn alt">Tilføj</button></form>
    <div class="list">${items.length ? items.map(i => `<div class="line ${i.done ? 'done' : ''}"><button class="row check" role="checkbox" aria-checked="${!!i.done}" data-act="shop-tick" data-id="${esc(i.id)}"><span class="tick">${i.done ? '✓' : ''}</span>${icon(i.name)}<span><span class="label">${esc(i.name)}</span><small>${shopInfo(i).text}</small></span></button><button class="side off" data-act="shop-del" data-id="${esc(i.id)}" aria-label="Slet ${esc(i.name)}">×</button></div>`).join('') : '<p class="empty">Listen er tom. Planlæg nogle måltider, og hent varerne herfra.</p>'}</div>`;
}

function viewFood() {
  const list = (seg === 'recipe' ? S.recipes : S.foods).map(x => ({ x, u: unit(seg, x) }));
  list.sort((a, b) => (sort === 'value' ? (perTen(b.u) ?? -1) - (perTen(a.u) ?? -1) : 0) || a.x.name.localeCompare(b.x.name, 'da'));
  return `<header class="hero"><div class="head"><h1>Mad</h1><button class="quiet" data-act="new-${seg}">${seg === 'recipe' ? 'Ny opskrift' : 'Ny madvare'}</button></div>
    <div class="seg"><button data-act="seg" data-v="recipe" aria-pressed="${seg === 'recipe'}">Opskrifter</button><button data-act="seg" data-v="food" aria-pressed="${seg === 'food'}">Madvarer</button></div></header>
    <label>Sortér efter<select id="sort"><option value="value" ${sort === 'value' ? 'selected' : ''}>Mest protein for pengene</option><option value="name" ${sort === 'name' ? 'selected' : ''}>Navn</option></select></label>
    <div class="list">${list.length ? list.map(({ x, u }) => `<div class="line"><button class="row" data-act="show-${seg}" data-id="${esc(x.id)}">${icon(x.name)}<span>${esc(x.name)}<small>${facts(u)}${u.cost ? ` · ${kr(u.cost)}` : ''}</small></span><span class="num">${perTen(u) === null ? '–' : `${nf(perTen(u))} g`}<small>pr. 10 kr.</small></span></button><button class="side ${x.fav ? '' : 'off'}" data-act="fav" data-id="${esc(x.id)}" aria-pressed="${!!x.fav}" aria-label="Favorit: ${esc(x.name)}">${x.fav ? '★' : '☆'}</button></div>`).join('') : '<p class="empty">Her er ikke noget endnu.</p>'}</div>
    <p class="muted">Tal er pr. portion. Næring og priser er cirka-tal. Tryk på en madvare for at rette den, så den passer til din butik.</p>`;
}

const opt = (v, t, cur) => `<option value="${v}" ${String(cur) === String(v) ? 'selected' : ''}>${t}</option>`;
const field = (name, label, value = '', extra = 'inputmode="decimal"') => `<label>${label}<input name="${name}" value="${esc(typeof value === 'number' ? String(value).replace('.', ',') : value)}" autocomplete="off" ${extra}></label>`;
/* ---------- Udvikling ---------- */
const weighIns = () => Object.entries(S.weights).sort(([a], [b]) => a < b ? -1 : 1).map(([d, kg]) => ({ d, kg }));
function backupDue() {
  if (S.snooze === today()) return false;
  const used = [...Object.keys(S.log).filter(d => S.log[d].length), ...Object.keys(S.weights)].sort()[0];
  const from = S.lastBackup || used;
  return !!from && between(from, today()) >= 7;
}
/** Kg pr. uge de seneste 4 uger (lineær regression). Null, hvis der er for lidt at gå ud fra. */
function pace(list) {
  const last = list.at(-1), pts = list.filter(w => between(w.d, last.d) <= 28).map(w => ({ x: between(list[0].d, w.d) / 7, y: w.kg }));
  if (pts.length < 3 || pts.at(-1).x - pts[0].x < 2) return null;
  const mx = pts.reduce((a, p) => a + p.x, 0) / pts.length, my = pts.reduce((a, p) => a + p.y, 0) / pts.length;
  return pts.reduce((a, p) => a + (p.x - mx) * (p.y - my), 0) / pts.reduce((a, p) => a + (p.x - mx) ** 2, 0);
}
const signed = (n, d = 1) => (Math.round(n * 10 ** d) > 0 ? '+' : '') + nf(n, d);
function advice(list) {
  const v = pace(list);
  if (v === null) return 'Vej dig en gang om ugen, gerne om morgenen. Efter tre vejninger over mindst to uger kan du se dit tempo her.';
  const pct = v / list.at(-1).kg * 100, t = `Dit tempo er ${signed(v, 2)} kg om ugen.`;
  if (pct < .1) return `${t} Det er for lidt til at tage på. Prøv at lægge 200 kcal til dit dagsmål.`;
  if (pct > .5) return `${t} Det går hurtigt, så en del kan være fedt. Prøv at trække 200 kcal fra dit dagsmål.`;
  return `${t} Det passer fint til at tage på i muskler.`;
}
/** Gennemsnit pr. registreret dag for de seneste 8 uger. Dagen i dag tæller ikke med, før den er slut. */
function weeks() {
  const now = monday(today());
  return Array.from({ length: 8 }, (_, i) => {
    const start = addDays(now, (i - 7) * 7), days = [];
    for (let k = 0; k < 7; k++) { const d = addDays(start, k); if (d < today() && S.log[d]?.length) days.push(sum(S.log[d].map(e => times(e, e.amount)))); }
    const t = sum(days), n = days.length, th = toDate(addDays(start, 3)), jan = new Date(th.getFullYear(), 0, 1);
    return { no: Math.floor(Math.round((th - jan) / 864e5) / 7) + 1, n, kcal: n ? t.kcal / n : null, protein: n ? t.protein / n : null };
  });
}
function ticks(lo, hi, steps) {
  const step = steps.find(s => Math.ceil(hi / s) - Math.floor(lo / s) <= 4) || steps.at(-1), out = [];
  for (let k = Math.floor(lo / step); k <= Math.ceil(hi / step); k++) out.push(k * step);
  return out;
}
const CW = 326, CH = 170, TOP = 10, BOT = 146, LEFT = 42;
let charts = {};
const grid = (ts, y, right) => ts.map(t => `<line class="grid" x1="${LEFT}" x2="${right}" y1="${y(t)}" y2="${y(t)}"/><text x="${LEFT - 8}" y="${y(t) + 4}" text-anchor="end">${nf(t, 1)}</text>`).join('');
const chart = (key, label, body) => `<p class="readout" id="read-${key}" aria-live="polite">${charts[key].read(charts[key].at)}</p>
  <svg class="chart" viewBox="0 0 ${CW} ${CH}" data-chart="${key}" role="img" tabindex="0" aria-label="${label}">${body}<g class="mark">${charts[key].mark(charts[key].at)}</g></svg>`;

function weightChart(list) {
  const right = CW - 10, span = between(list[0].d, list.at(-1).d) || 1, kgs = list.map(w => w.kg);
  const ts = ticks(Math.min(...kgs) - .3, Math.max(...kgs) + .3, [.5, 1, 2, 5, 10, 20, 50]);
  const y = v => BOT - (v - ts[0]) / (ts.at(-1) - ts[0]) * (BOT - TOP), x = w => LEFT + 8 + between(list[0].d, w.d) / span * (right - LEFT - 14);
  const pts = list.map(w => [x(w), y(w.kg)]), o = { day: 'numeric', month: 'short', ...(span > 300 ? { year: 'numeric' } : {}) };
  charts.w = { xs: pts.map(p => p[0]), at: list.length - 1, read: i => `<strong>${nf(list[i].kg, 1)} kg</strong> ${nice(list[i].d, o)}`,
    mark: i => `<line class="cross" x1="${pts[i][0]}" x2="${pts[i][0]}" y1="${TOP}" y2="${BOT}"/><circle class="dot" r="5" cx="${pts[i][0]}" cy="${pts[i][1]}"/>` };
  return chart('w', 'Din vægt over tid', `${grid(ts, y, right)}<polyline class="weight" points="${pts.map(p => p.join()).join(' ')}"/>
    ${list.length <= 16 ? pts.map(p => `<circle class="dot" r="4" cx="${p[0]}" cy="${p[1]}"/>`).join('') : ''}
    <text x="${LEFT}" y="${CH - 6}">${nice(list[0].d, o)}</text>${list.length > 1 ? `<text x="${right}" y="${CH - 6}" text-anchor="end">${nice(list.at(-1).d, o)}</text>` : ''}`);
}
function weekChart(key, ws, u, label, steps) {
  const goal = S.targets?.[key], right = goal ? CW - 46 : CW - 6, slot = (right - LEFT) / ws.length;
  const ts = ticks(0, Math.max(goal || 0, ...ws.map(w => w[key] || 0)) * 1.02 || 1, steps), y = v => BOT - v / ts.at(-1) * (BOT - TOP);
  const xs = ws.map((_, i) => LEFT + slot * (i + .5));
  const bar = (i, c) => { const v = ws[i][key]; if (!v) return ''; const t = y(v), h = BOT - t, r = Math.min(4, h), a = xs[i] - 9; return `<path class="${c}" d="M${a} ${BOT}V${t + r}q0 ${-r} ${r} ${-r}h${18 - 2 * r}q${r} 0 ${r} ${r}V${BOT}z"/>`; };
  charts[key] = { xs, at: ws.findLastIndex(w => w.n), read: i => ws[i].n ? `<strong>${nf(ws[i][key])} ${u}</strong> uge ${ws[i].no}, ${ws[i].n} ${ws[i].n === 1 ? 'dag' : 'dage'}` : `Uge ${ws[i].no}: intet registreret`, mark: i => bar(i, 'bar') };
  return `<div style="--c:var(--${key})">${chart(key, label, `${grid(ts, y, right)}${ws.map((w, i) => bar(i, 'bar dim') + `<text x="${xs[i]}" y="${CH - 6}" text-anchor="middle">${w.no}</text>`).join('')}
    ${goal ? `<line class="goal" x1="${LEFT}" x2="${right}" y1="${y(goal)}" y2="${y(goal)}"/><text x="${right + 6}" y="${y(goal) - 2}">Mål</text><text x="${right + 6}" y="${y(goal) + 12}">${nf(goal)}</text>` : ''}`)}</div>`;
}
function pointAt(svg, i) {
  const c = charts[svg.dataset.chart]; c.at = Math.max(0, Math.min(c.xs.length - 1, i));
  $('.mark', svg).innerHTML = c.mark(c.at); $(`#read-${svg.dataset.chart}`).innerHTML = c.read(c.at);
}
function pointChart(ev) {
  const svg = ev.target.closest?.('svg.chart'); if (!svg) return;
  const box = svg.getBoundingClientRect(), x = (ev.clientX - box.left) / box.width * CW, xs = charts[svg.dataset.chart].xs;
  pointAt(svg, xs.reduce((b, v, i) => Math.abs(v - x) < Math.abs(xs[b] - x) ? i : b, 0));
}

function viewTrend() {
  const list = weighIns(), ws = weeks(), any = ws.some(w => w.n), first = list[0], last = list.at(-1);
  charts = {};
  return `<section class="card"><h3>Vægt</h3>
      ${list.length > 1 ? weightChart(list) : last ? `<p class="readout"><strong>${nf(last.kg, 1)} kg</strong> ${nice(last.d, { day: 'numeric', month: 'short' })}</p>` : ''}
      ${list.length > 1 ? `<p>${signed(last.kg - first.kg)} kg siden ${nice(first.d, { day: 'numeric', month: 'long' }).toLowerCase()}.</p>` : ''}
      <p class="muted" style="margin-top:4px">${list.length ? advice(list) : 'Vej dig en gang om ugen, gerne om morgenen, så kan du følge din udvikling her.'}</p>
      <form class="adder" id="weigh" novalidate><input name="kg" inputmode="decimal" aria-label="Vægt i dag i kg" placeholder="Vægt i dag (kg)" autocomplete="off" style="background:var(--bg)"><button class="btn">Gem</button></form><p class="err" role="alert"></p>
      ${list.length ? `<details><summary>Alle vejninger</summary><div class="list">${[...list].reverse().map(w => `<div class="line"><button class="row" data-act="weight" data-day="${w.d}"><span>${nice(w.d, { day: 'numeric', month: 'short', year: 'numeric' })}</span><span class="num">${nf(w.kg, 1)} kg</span></button></div>`).join('')}</div></details>` : ''}</section>
    ${any ? `<section class="card"><h3>Kalorier pr. dag</h3><p class="muted">Gennemsnit uge for uge</p>${weekChart('kcal', ws, 'kcal', 'Gennemsnitlige kalorier pr. dag, uge for uge', [100, 200, 500, 1000, 2000, 5000])}</section>
    <section class="card"><h3>Protein pr. dag</h3><p class="muted">Gennemsnit uge for uge</p>${weekChart('protein', ws, 'g', 'Gennemsnitligt protein pr. dag, uge for uge', [5, 10, 20, 50, 100, 200, 500])}</section>
    <section class="card"><details><summary>Se ugerne som tal</summary><div class="list">${ws.filter(w => w.n).reverse().map(w => `<div class="line"><div class="row"><span>Uge ${w.no}<small>${w.n} ${w.n === 1 ? 'dag' : 'dage'} registreret</small></span><span class="num">${nf(w.kcal)} kcal<small>${nf(w.protein)} g protein</small></span></div></div>`).join('')}</div></details></section>
    <p class="muted">Kun dage, hvor du har registreret mad, tæller med. Dagen i dag kommer med i morgen.</p>` : '<section class="card"><h3>Kalorier og protein</h3><p class="muted" style="margin:4px 0 0">Dit gennemsnit uge for uge kommer her, når du har registreret mad i mindst en hel dag.</p></section>'}`;
}

function viewMe() {
  return `<header class="hero"><div class="head"><h1>Udvikling</h1></div>
    <div class="seg"><button data-act="me-seg" data-v="trend" aria-pressed="${meSeg === 'trend'}">Udvikling</button><button data-act="me-seg" data-v="goal" aria-pressed="${meSeg === 'goal'}">Mål og kopi</button></div></header>
    ${meSeg === 'trend' ? viewTrend() : viewGoal()}`;
}
function viewGoal() {
  const p = { ...S.profile, weight: weighIns().at(-1)?.kg ?? S.profile?.weight }, t = S.targets || {};
  return `
    <form class="card" id="profile" novalidate><div class="two">${field('weight', 'Vægt (kg)', p.weight)}${field('height', 'Højde (cm)', p.height)}${field('age', 'Alder', p.age, 'inputmode="numeric"')}
      <label>Køn (til formlen)<select name="sex">${opt('', 'Vælg', p.sex)}${opt('m', 'Mand', p.sex)}${opt('k', 'Kvinde', p.sex)}${opt('x', 'Gennemsnit', p.sex)}</select></label></div>
      <label>Aktivitet<select name="act">${opt(1.4, 'Lav: stillesiddende, lidt træning', p.act || 1.6)}${opt(1.6, 'Middel: træning 3-4 gange om ugen', p.act || 1.6)}${opt(1.8, 'Høj: fysisk job eller træning næsten dagligt', p.act || 1.6)}</select></label>
      <label>Tempo<select name="extra">${opt(250, 'Roligt: 250 kcal ekstra om dagen', p.extra || 400)}${opt(400, 'Normalt: 400 kcal ekstra om dagen', p.extra || 400)}</select></label>
      <button class="btn">Beregn mit mål</button><p class="err" role="alert"></p></form>
    <form class="card" id="targets" novalidate><h3 style="margin-bottom:12px">Dagsmål</h3><div class="two">${field('kcal', 'Kalorier (kcal)', t.kcal, 'inputmode="numeric"')}${field('protein', 'Protein (g)', t.protein, 'inputmode="numeric"')}</div>
      <button class="btn alt">Gem dagsmål</button><p class="err" role="alert"></p>
      <p class="muted" style="margin:12px 0 0">Det er et skøn for voksne. Vej dig hver uge: Stiger vægten ikke efter 2-3 uger, så læg 200 kcal til.</p></form>
    <h2>Sikkerhedskopi</h2><p class="muted">Dine data ligger kun på denne telefon. ${S.lastBackup ? `Sidste kopi: ${nice(S.lastBackup, { day: 'numeric', month: 'long' }).toLowerCase()}.` : 'Du har ikke gemt en kopi endnu.'} Appen minder dig om det hver uge.</p>
    <button class="btn alt" data-act="export">Gem en kopi</button><button class="btn alt" data-act="import">Hent en kopi ind</button><input type="file" id="file" accept=".json,application/json" hidden>`;
}

/* ---------- Ark og beskeder ---------- */
const sheet = $('#sheet');
let onSubmit = null, toastTimer, undo = null;
function open(title, html, submit) {
  $('#sheet-title').textContent = title; $('#sheet-body').innerHTML = html; $('#sheet-error').textContent = '';
  onSubmit = submit || null;
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop = 0;
}
const close = () => sheet.close();
function toast(text, undoFn) {
  undo = undoFn || null;
  $('#toast').innerHTML = `<span>${esc(text)}</span>${undoFn ? '<button data-act="undo">Fortryd</button>' : ''}`;
  $('#toast').classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => $('#toast').classList.remove('on'), 4500);
}
const num = v => { const s = String(v ?? '').trim().replace(',', '.'); return s === '' ? NaN : Number(s); };
class Bad extends Error {}
/** Læser et tal fra en formular og giver en fejl, brugeren kan forstå. */
function need(fd, name, label, min, max, optional) {
  const n = num(fd.get(name));
  if (optional && String(fd.get(name) ?? '').trim() === '') return null;
  if (!(n >= min && n <= max)) throw new Bad(`${label} skal være et tal mellem ${nf(min, 2)} og ${nf(max)}.`);
  return n;
}
function text(fd, name, label) { const s = String(fd.get(name) || '').trim(); if (!s) throw new Bad(`${label} mangler.`); return s; }

/* ---------- Handlinger ---------- */
function addLog(type, x, amount = 1, plan) {
  const d = day, e = { id: uid(), name: x.name, amount, g: type === 'food' ? x.portion : null, plan: plan || null, ...unit(type, x) };
  (S.log[d] ||= []).push(e); commit();
  toast(`${x.name} er tilføjet`, () => { S.log[d] = S.log[d].filter(o => o.id !== e.id); commit(); });
}
function picker(act) {
  const list = all().sort((a, b) => (b.x.fav - a.x.fav) || a.x.name.localeCompare(b.x.name, 'da'));
  return `<input id="search" type="search" aria-label="Søg" placeholder="Søg efter mad eller opskrift" autocomplete="off" style="margin:0 0 10px">
    <div class="list">${list.map(({ type, x }) => `<div class="line" data-name="${esc(x.name.toLowerCase())}"><button type="button" class="row" data-act="${act}" data-type="${type}" data-id="${esc(x.id)}">${icon(x.name)}<span>${esc(x.name)}<small>${type === 'recipe' ? 'Opskrift' : `${nf(x.portion)} g`} · ${facts(unit(type, x))}</small></span></button></div>`).join('')}</div>`;
}
function foodForm(f) {
  const n = f || {};
  open(f ? f.name : 'Ny madvare', `${field('name', 'Navn', n.name, '')}
    <div class="two">${field('kcal', 'Kcal pr. 100 g', n.kcal)}${field('protein', 'Protein pr. 100 g', n.protein)}${field('portion', 'Portion (g)', n.portion)}${field('pack', 'Pakke (g)', n.pack ?? '')}</div>
    ${field('price', 'Pris pr. pakke (kr.)', n.price ?? '')}
    <button class="btn">Gem</button>${f ? `<button type="button" class="quiet danger" data-act="del-food" data-id="${esc(f.id)}">Slet madvare</button>` : ''}`, fd => {
    const v = { name: text(fd, 'name', 'Navn'), kcal: need(fd, 'kcal', 'Kcal', 0, 900), protein: need(fd, 'protein', 'Protein', 0, 100), portion: need(fd, 'portion', 'Portion', 1, 5000), pack: need(fd, 'pack', 'Pakke', 1, 50000, true), price: need(fd, 'price', 'Pris', 0, 10000, true) };
    if (f) Object.assign(f, v); else S.foods.push({ id: uid(), fav: true, piece: null, ...v });
  });
}
const ingRow = (i = {}) => `<div class="ing"><select name="food" aria-label="Madvare">${[...S.foods].sort((a, b) => a.name.localeCompare(b.name, 'da')).map(f => opt(esc(f.id), esc(f.name), i.food)).join('')}</select><input name="g" inputmode="decimal" aria-label="Gram" placeholder="gram" value="${i.g ? String(i.g).replace('.', ',') : ''}"><button type="button" data-act="ing-del" aria-label="Fjern ingrediens">×</button></div>`;
function recipeForm(r) {
  const n = r || { portions: 4, items: [{}], steps: '' };
  open(r ? 'Ret opskrift' : 'Ny opskrift', `${field('name', 'Navn', n.name, '')}${field('portions', 'Antal portioner', n.portions)}
    <div class="field">Ingredienser i gram, i alt<div id="ings" style="margin-top:8px">${n.items.map(ingRow).join('')}</div><button type="button" class="quiet" data-act="ing-add">Tilføj ingrediens</button></div>
    <label>Fremgangsmåde<textarea name="steps">${esc(n.steps)}</textarea></label>
    <button class="btn">Gem</button>${r ? `<button type="button" class="quiet danger" data-act="del-recipe" data-id="${esc(r.id)}">Slet opskrift</button>` : ''}`, fd => {
    const gs = fd.getAll('g'), items = fd.getAll('food').map((id, i) => ({ food: id, g: num(gs[i]) }));
    const v = { name: text(fd, 'name', 'Navn'), portions: need(fd, 'portions', 'Antal portioner', .5, 50), steps: String(fd.get('steps')).trim(), items };
    if (!items.length) throw new Bad('Tilføj mindst én ingrediens.');
    if (items.some(i => !(i.g > 0 && i.g <= 50000))) throw new Bad('Skriv antal gram for alle ingredienser.');
    if (r) Object.assign(r, v); else S.recipes.push({ id: uid(), fav: true, ...v });
  });
}
function showRecipe(r) {
  const u = unit('recipe', r);
  open(r.name, `<p>${facts(u)} pr. portion${u.cost ? `<br><span class="muted">${kr(u.cost)} pr. portion</span>` : ''}</p>
    <h3>Ingredienser til ${nf(r.portions, 1)} ${r.portions === 1 ? 'portion' : 'portioner'}</h3><ul>${r.items.map(i => `<li>${grams(food(i.food), i.g)} ${esc(food(i.food).name.toLowerCase())}</li>`).join('')}</ul>
    ${r.steps ? `<h3>Sådan gør du</h3><p class="steps">${esc(r.steps)}</p>` : ''}
    <button type="button" class="btn" data-act="plan-this" data-type="recipe" data-id="${esc(r.id)}">Sæt på planen</button><button type="button" class="btn alt" data-act="edit-recipe" data-id="${esc(r.id)}">Ret opskrift</button>`);
}
let planDay = today();
function planForm(type, x) {
  const w = monday(planDay);
  open(x.name, `<label>Måltid<select name="slot">${SLOTS.map(s => opt(s, s, type === 'recipe' && x.portions > 1 ? 'Aftensmad' : 'Morgenmad')).join('')}</select></label>
    <div class="field">Dage<div class="chips">${DAYS.map((n, i) => { const d = addDays(w, i); return `<label><input type="checkbox" name="day" value="${d}" ${d === planDay ? 'checked' : ''}><span>${n}</span></label>`; }).join('')}</div></div>
    ${field('amount', 'Portioner pr. dag', 1)}<button class="btn">Sæt på planen</button>`, fd => {
    const days = fd.getAll('day'), amount = need(fd, 'amount', 'Portioner', .1, 20);
    if (!days.length) throw new Bad('Vælg mindst én dag.');
    for (const d of days) (S.plan[d] ||= []).push({ id: uid(), slot: fd.get('slot'), type, ref: x.id, amount });
    toast(`${x.name} er sat på planen`);
  });
}
function shopFromPlan() {
  const need = {};
  for (let i = 0; i < 7; i++) {
    const d = addDays(today(), i);
    for (const p of S.plan[d] || []) {
      if ((S.log[d] || []).some(e => e.plan === p.id)) continue;
      const x = find(p.type, p.ref), parts = p.type === 'food' ? [{ food: x.id, g: x.portion }] : x.items.map(o => ({ food: o.food, g: o.g / x.portions }));
      for (const o of parts) need[o.food] = (need[o.food] || 0) + o.g * p.amount;
    }
  }
  const ids = Object.keys(need);
  if (!ids.length) return toast('Der er intet på planen de næste 7 dage.');
  const old = S.shop.filter(i => i.food);
  S.shop = [...ids.map(id => { const g = Math.round(need[id]), o = old.find(i => i.food === id); return { id: o?.id || uid(), food: id, name: food(id).name, g, done: !!o?.done && o.g >= g }; }), ...S.shop.filter(i => !i.food)];
  commit(); toast('Listen er opdateret. Slet det, du har i forvejen.');
}
const dropPlan = (type, id) => { for (const d in S.plan) S.plan[d] = S.plan[d].filter(p => !(p.type === type && p.ref === id)); };

const acts = {
  close, undo: () => { $('#toast').classList.remove('on'); undo?.(); undo = null; },
  jump: b => document.getElementById('d-' + b.dataset.day).scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }),
  day: b => { day = addDays(day, +b.dataset.n); render(); },
  week: b => { week = addDays(week, +b.dataset.n); render(); },
  log: b => { if (sheet.open) close(); addLog(b.dataset.type, find(b.dataset.type, b.dataset.id)); },
  eat: b => { const p = S.plan[day].find(p => p.id === b.dataset.id); addLog(p.type, find(p.type, p.ref), p.amount, p.id); },
  'pick-log': () => open('Tilføj mad', picker('log')),
  'pick-plan': b => { planDay = b.dataset.day; open('Planlæg et måltid', picker('plan-this')); },
  'plan-this': b => { if (tab !== 'plan') planDay = today(); planForm(b.dataset.type, find(b.dataset.type, b.dataset.id)); },
  'plan-item': b => {
    const d = b.dataset.day, p = S.plan[d].find(p => p.id === b.dataset.id), x = find(p.type, p.ref);
    open(x.name, `<label>Måltid<select name="slot">${SLOTS.map(s => opt(s, s, p.slot)).join('')}</select></label>${field('amount', 'Portioner', p.amount)}<button class="btn">Gem</button>
      ${p.type === 'recipe' ? `<button type="button" class="btn alt" data-act="show-recipe" data-id="${esc(x.id)}">Se opskrift</button>` : ''}<button type="button" class="quiet danger" data-act="plan-del" data-day="${d}" data-id="${esc(p.id)}">Fjern fra planen</button>`,
      fd => { p.amount = need(fd, 'amount', 'Portioner', .1, 20); p.slot = fd.get('slot'); });
  },
  'plan-del': b => { S.plan[b.dataset.day] = S.plan[b.dataset.day].filter(p => p.id !== b.dataset.id); close(); commit(); },
  entry: b => {
    const e = S.log[day].find(e => e.id === b.dataset.id);
    open(e.name, `${e.g ? field('amount', 'Mængde (g)', Math.round(e.g * e.amount * 10) / 10) : field('amount', 'Portioner', e.amount)}<button class="btn">Gem</button><button type="button" class="quiet danger" data-act="entry-del" data-id="${esc(e.id)}">Slet</button>`,
      fd => { e.amount = e.g ? need(fd, 'amount', 'Mængden', 1, 10000) / e.g : need(fd, 'amount', 'Portioner', .1, 20); });
  },
  'entry-del': b => { S.log[day] = S.log[day].filter(e => e.id !== b.dataset.id); close(); commit(); },
  'shop-plan': shopFromPlan,
  'shop-tick': b => { const i = S.shop.find(i => i.id === b.dataset.id); i.done = !i.done; commit(); },
  'shop-del': b => { const old = S.shop, i = old.find(i => i.id === b.dataset.id); S.shop = old.filter(o => o !== i); commit(); toast(`${i.name} er slettet`, () => { S.shop.push(i); commit(); }); },
  'shop-clear': () => { S.shop = S.shop.filter(i => !i.done); commit(); },
  seg: b => { seg = b.dataset.v; render(); },
  fav: b => { const x = find(seg, b.dataset.id); x.fav = !x.fav; commit(); },
  'new-food': () => foodForm(), 'show-food': b => foodForm(food(b.dataset.id)),
  'new-recipe': () => recipeForm(), 'show-recipe': b => showRecipe(recipe(b.dataset.id)), 'edit-recipe': b => recipeForm(recipe(b.dataset.id)),
  'ing-add': () => $('#ings').insertAdjacentHTML('beforeend', ingRow()),
  'ing-del': b => b.closest('.ing').remove(),
  'del-food': b => {
    const id = b.dataset.id, used = S.recipes.filter(r => r.items.some(i => i.food === id)).map(r => r.name);
    if (used.length) { $('#sheet-error').textContent = `Kan ikke slettes, for den bruges i: ${used.join(', ')}.`; return; }
    if (!confirm('Slet madvaren? Den fjernes også fra planen.')) return;
    S.foods = S.foods.filter(f => f.id !== id); dropPlan('food', id); S.shop = S.shop.filter(i => i.food !== id); close(); commit();
  },
  'del-recipe': b => {
    if (!confirm('Slet opskriften? Den fjernes også fra planen.')) return;
    S.recipes = S.recipes.filter(r => r.id !== b.dataset.id); dropPlan('recipe', b.dataset.id); close(); commit();
  },
  export: async () => {
    const done = () => { S.lastBackup = today(); commit(); };
    const file = new File([JSON.stringify({ ...S, lastBackup: today() })], `kostapp-${today()}.json`, { type: 'application/json' });
    if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return done(); } catch (e) { if (e.name === 'AbortError') return; } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    done();
  },
  snooze: () => { S.snooze = today(); commit(); },
  goal: () => { meSeg = 'goal'; go('me'); },
  'me-seg': b => { meSeg = b.dataset.v; render(); },
  weight: b => {
    const d = b.dataset.day;
    open(nice(d), `${field('kg', 'Vægt (kg)', S.weights[d])}<button class="btn">Gem</button><button type="button" class="quiet danger" data-act="weight-del" data-day="${d}">Slet vejning</button>`, fd => { S.weights[d] = need(fd, 'kg', 'Vægt', 30, 300); });
  },
  'weight-del': b => { delete S.weights[b.dataset.day]; close(); commit(); },
  import: () => $('#file').click(),
};
function go(t) { tab = t; if (t === 'today') day = today(); render(); scrollTo(0, 0); }

document.addEventListener('click', ev => {
  const b = ev.target.closest('[data-act]');
  if (b) return acts[b.dataset.act]?.(b);
  const t = ev.target.closest('#tabs button');
  if (t) go(t.dataset.tab);
  else if (ev.target === sheet) close();
});
document.addEventListener('input', ev => {
  if (ev.target.id === 'search') { const q = ev.target.value.trim().toLowerCase(); for (const l of document.querySelectorAll('#sheet-body [data-name]')) l.hidden = !l.dataset.name.includes(q); }
});
document.addEventListener('pointerdown', pointChart);
document.addEventListener('pointermove', pointChart);
document.addEventListener('keydown', ev => {
  const step = { ArrowLeft: -1, ArrowRight: 1 }[ev.key], svg = step && ev.target.closest?.('svg.chart');
  if (svg) { ev.preventDefault(); pointAt(svg, charts[svg.dataset.chart].at + step); }
});
document.addEventListener('change', async ev => {
  if (ev.target.id === 'sort') { sort = ev.target.value; render(); }
  if (ev.target.id === 'file' && ev.target.files[0]) {
    try {
      const d = JSON.parse(await ev.target.files[0].text());
      if (!valid(d)) throw 0;
      if (confirm('Erstat alt i appen med kopien?')) { S = upgrade(d); blocked = false; commit(); toast('Kopien er hentet ind.'); }
    } catch { toast('Filen er ikke en kopi fra Kostapp.'); }
    ev.target.value = '';
  }
});
document.addEventListener('submit', ev => {
  ev.preventDefault();
  const f = ev.target, fd = new FormData(f), err = f.id === 'sheet-form' ? $('#sheet-error') : $('.err', f) || f.nextElementSibling;
  try {
    if (f.id === 'sheet-form') { if (!onSubmit) return; onSubmit(fd); close(); commit(); }
    if (f.id === 'shop-add') { const name = String(fd.get('name')).trim(); if (name) { S.shop.push({ id: uid(), name, done: false }); commit(); $('#shop-add input').focus(); } }
    if (f.id === 'weigh') { S.weights[today()] = need(fd, 'kg', 'Vægt', 30, 300); commit(); toast('Din vægt er gemt.'); }
    if (f.id === 'targets') { S.targets = { kcal: need(fd, 'kcal', 'Kalorier', 500, 10000), protein: need(fd, 'protein', 'Protein', 10, 500) }; commit(); toast('Dagsmålet er gemt.'); }
    if (f.id === 'profile') {
      const p = { weight: need(fd, 'weight', 'Vægt', 30, 300), height: need(fd, 'height', 'Højde', 120, 230), age: need(fd, 'age', 'Alder', 15, 100), sex: fd.get('sex'), act: +fd.get('act'), extra: +fd.get('extra') };
      if (!p.sex) throw new Bad('Vælg køn, eller vælg Gennemsnit.');
      // Mifflin-St Jeor x aktivitet + overskud. Protein: 1,8 g pr. kg.
      const rest = 10 * p.weight + 6.25 * p.height - 5 * p.age + { m: 5, k: -161, x: -78 }[p.sex];
      if (weighIns().at(-1)?.kg !== p.weight) S.weights[today()] = p.weight;
      S.profile = p; S.targets = { kcal: Math.round((rest * p.act + p.extra) / 50) * 50, protein: Math.round(p.weight * 1.8 / 5) * 5 };
      commit(); toast(`Dit mål er ${nf(S.targets.kcal)} kcal og ${S.targets.protein} g protein.`);
    }
  } catch (e) { if (!(e instanceof Bad)) throw e; err.textContent = e.message; err.scrollIntoView({ block: 'nearest' }); }
});
// Når appen åbnes igen næste dag, skal den vise den nye dag.
document.addEventListener('visibilitychange', () => {
  if (document.hidden || today() === lastToday) return;
  if (day === lastToday) day = today();
  if (week === monday(lastToday)) week = monday(today());
  lastToday = today(); if (!sheet.open) render();
});

try { localStorage.removeItem('kostapp.test'); } catch {}
render();
if (blocked) toast('Dine gemte data kan ikke læses. Hent en kopi ind under Udvikling.');
navigator.storage?.persist?.();
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js');
