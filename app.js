'use strict';
const KEY = 'kostapp.v1';
const SLOTS = ['Morgenmad', 'Frokost', 'Mellemmåltid 1', 'Aftensmad', 'Mellemmåltid 2'];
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
const fresh = () => ({ v: 1, foods: structuredClone(START_FOODS), recipes: structuredClone(START_RECIPES), log: {}, plan: {}, shop: [], profile: null, targets: null, weights: {}, lastBackup: null, snooze: null, fixed: null, lists: [], taskDone: {}, planSeen: false, cook: null, steps: {}, stepGoal: 8000, money: { budget: null, per: 'week', items: [] }, spread: true, cheap: null, daily: {}, prices: {}, ownDinner: true, runs: [], runGoal: null, runDone: {} });
const valid = s => s && s.v === 1 && Array.isArray(s.foods) && Array.isArray(s.recipes) && Array.isArray(s.shop)
  && s.log && typeof s.log === 'object' && s.plan && typeof s.plan === 'object';
/** Tilføjer felter, som ældre data og kopier mangler. */
function upgrade(s) {
  const w = s.weights && typeof s.weights === 'object' ? s.weights : {};
  s.weights = Object.fromEntries(Object.entries(w).filter(([d, kg]) => /^\d{4}-\d\d-\d\d$/.test(d) && kg > 0));
  s.lastBackup ??= null; s.snooze ??= null; s.fixed ??= null; s.taskDone ??= {}; s.planSeen ??= false; s.cook ??= null;
  s.steps = Object.fromEntries(Object.entries(s.steps && typeof s.steps === 'object' ? s.steps : {}).filter(([d, n]) => /^\d{4}-\d\d-\d\d$/.test(d) && n >= 0 && n <= 200000));
  if (!(s.stepGoal > 0)) s.stepGoal = 8000;
  for (const t of s.fixed?.tasks || []) if (/^Handl ind, og lav frokost til \d dage$/.test(t.text)) t.text = 'Handl ind';
  s.runs = (Array.isArray(s.runs) ? s.runs : []).filter(o => o && o.id && /^\d{4}-\d\d-\d\d$/.test(o.d) && o.km > 0 && o.sec > 0); s.runGoal = s.runGoal > 0 ? s.runGoal : null;
  s.runDone = s.runDone && typeof s.runDone === 'object' ? s.runDone : {};
  s.spread ??= true; s.cheap ??= null; s.daily ??= {}; s.prices ??= {};
  // Aftensmaden vælger man selv. Den faste "Aftensmad derhjemme" fjernes én gang fra i dag og frem, men ikke hvis den er spist.
  if (!s.ownDinner) {
    if (s.fixed) { s.fixed.start ||= s.fixed.items[0]?.from; s.fixed.items = s.fixed.items.filter(t => t.ref !== 'hjemme'); }
    for (const d in s.plan) if (d >= today()) s.plan[d] = s.plan[d].filter(p => !(p.fixed && p.ref === 'hjemme') || (s.log[d] || []).some(e => e.plan === p.id));
    s.ownDinner = true;
  }
  const m = s.money || {};
  s.money = { budget: m.budget > 0 ? m.budget : null, per: m.per === 'month' ? 'month' : 'week', items: (Array.isArray(m.items) ? m.items : []).filter(i => i && /^\d{4}-\d\d-\d\d$/.test(i.d) && Number.isFinite(i.kr)) };
  if (!Array.isArray(s.lists)) s.lists = [];
  // Kostplanens mælk med kreatin blev til en proteindrik. Rører ikke en opskrift, brugeren selv har rettet.
  const shake = s.recipes.find(x => x.id === 'k-maelk' && x.name === 'Sødmælk med kreatin');
  if (shake) {
    const now = KOSTPLAN.recipes.find(x => x.id === 'k-maelk');
    Object.assign(shake, structuredClone({ name: now.name, items: now.items, steps: now.steps }));
    for (const i of now.items) if (!s.foods.some(f => f.id === i.food)) s.foods.push(structuredClone(START_FOODS.find(f => f.id === i.food)));
    const list = s.lists.find(l => l.name === 'Mandag');
    if (list && !list.items.includes('Proteinpulver')) list.items.push('Proteinpulver');
  }
  // Fedt og kulhydrat kom til senere. Tal, brugeren selv har rettet, bliver ikke gættet.
  const known = new Map([...LIBRARY, ...KOSTPLAN.foods, ...START_FOODS].map(f => [f.id, f]));
  for (const f of s.foods) { const k = known.get(f.id); if (f.fat === undefined && k && k.kcal === f.kcal && k.protein === f.protein) { f.fat = k.fat; f.carb = k.carb; } }
  for (const d in s.plan) for (const p of s.plan[d]) if (!SLOTS.includes(p.slot)) p.slot = 'Mellemmåltid 1';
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
/** Giver ældre registreringer deres ret tilbage, så de også kan foldes ud. */
function linkLog() {
  for (const d in S.log) for (const e of S.log[d]) {
    if (e.ref !== undefined) continue;
    const m = all().find(({ type, x }) => x.name === e.name && Math.abs(unit(type, x).kcal - e.kcal) < 1);
    e.ref = m ? m.x.id : null; e.type = m?.type || null;
    if (m && e.fat === undefined) { const u = unit(m.type, m.x); e.fat = u.fat; e.carb = u.carb; }
  }
}
const commit = () => { save(); render(); };

const food = id => S.foods.find(f => f.id === id);
const recipe = id => S.recipes.find(r => r.id === id);
const find = (type, id) => type === 'food' ? food(id) : recipe(id);
const NUTS = ['kcal', 'protein', 'fat', 'carb', 'cost']; // fedt, kulhydrat og pris kan mangle (null)
const each = fn => Object.fromEntries(NUTS.map(k => [k, fn(k)]));
const foodAt = (f, g) => ({ ...each(k => f[k] == null ? null : f[k] * g / 100), cost: f.price && f.pack ? f.price * g / f.pack : null });
const sum = parts => each(k => parts.reduce((a, p) => a === null || p[k] == null ? null : a + p[k], 0));
const times = (u, n) => each(k => u[k] == null ? null : u[k] * n);
/** Næring og pris for én portion. */
const unit = (type, x) => type === 'food' ? foodAt(x, x.portion) : times(sum(x.items.map(i => foodAt(food(i.food), i.g))), 1 / x.portions);
const perTen = u => u.cost ? u.protein / u.cost * 10 : null;
const grams = (f, g) => f.piece ? `${nf(g / f.piece, 1)} stk.` : `${nf(g)} g`;
const all = () => [...S.recipes.map(x => ({ type: 'recipe', x })), ...S.foods.map(x => ({ type: 'food', x }))];
const facts = u => `${nf(u.kcal)} kcal · ${nf(u.protein)} g protein`;

/* ---------- Fast ugeplan ----------
   S.fixed = { items: [{ wd, slot, type, ref, amount, from }], filled: [mandage, der er fyldt], tasks: [{ id, wd, text, go, from }] }
   Hver uge fyldes én gang fra items, så rettelser på enkelte dage bliver stående. */
const eaten = (d, p) => (S.log[d] || []).some(e => e.plan === p.id);
const same = (a, b) => a.slot === b.slot && a.type === b.type && a.ref === b.ref;
function place(mon, t) {
  const d = addDays(mon, t.wd), list = S.plan[d] || [];
  if (d < t.from || list.some(p => p.slot === t.slot && (!p.fixed || same(p, t)))) return;
  (S.plan[d] ||= []).push({ id: uid(), slot: t.slot, type: t.type, ref: t.ref, amount: t.amount, fixed: true });
}
function fill(mon) {
  if (!S.fixed || mon < monday(today()) || S.fixed.filled.includes(mon)) return;
  S.fixed.filled.push(mon);
  for (const t of S.fixed.items) place(mon, t);
}
function fillWeeks() { if (!S.fixed || blocked) return; const m = monday(today()); fill(m); fill(addDays(m, 7)); save(); }
const wdOf = d => (toDate(d).getDay() + 6) % 7;
const tasksOn = d => (S.fixed?.tasks || []).filter(t => t.wd === wdOf(d) && d >= t.from);
function addFixed(t) {
  S.fixed ||= { items: [], filled: [], tasks: [] };
  S.fixed.items.push(t);
  for (const m of S.fixed.filled) if (m >= monday(today())) place(m, t);
  fill(monday(t.from)); fillWeeks();
}
/* ---------- Maddage ---------- */
const cooking = () => S.cook || (S.fixed ? { days: [0, 3], hour: 16 } : null);
const isCookDay = d => !!cooking()?.days.includes(wdOf(d)) && !(S.fixed?.items.length && d < (S.fixed.start || S.fixed.items[0].from));
const nextCook = d => { for (let i = 1; i <= 7; i++) if (isCookDay(addDays(d, i))) return addDays(d, i); return null; };
/** Retter til flere dage, der skal laves på dag d, så de rækker til næste maddag. */
function toCook(d) {
  const n = between(d, nextCook(d) || addDays(d, 7)), out = new Map();
  for (let i = 0; i < n; i++) for (const p of S.plan[addDays(d, i)] || []) {
    const x = p.type === 'recipe' && recipe(p.ref);
    if (!x || x.portions <= 1) continue;
    const o = out.get(x.id) || { x, portions: 0, freeze: 0 };
    o.portions += p.amount; if (n > 3 && i > 1) o.freeze += p.amount;
    out.set(x.id, o);
  }
  return [...out.values()];
}
const portions = n => `${nf(n, 1)} ${n === 1 ? 'portion' : 'portioner'}`;
function cookCard(d) {
  const c = cooking(); if (!c) return '';
  const day = s => nice(s, { weekday: 'long' }).toLowerCase(), next = nextCook(d);
  if (!isCookDay(d)) return next && between(d, next) === 1 ? `<section class="card"><h3>I morgen skal du lave mad</h3><p class="muted" style="margin:4px 0 0">${nice(next)} kl. ${c.hour}. ${toCook(next).map(o => `${esc(o.x.name)}, ${portions(o.portions)}`).join('. ')}</p></section>` : '';
  const list = toCook(d), on = (S.taskDone[d] || []).includes('cook');
  return `<section class="card"><h3>${on ? 'Maden er lavet' : `Madlavning kl. ${c.hour}`}</h3><p class="muted" style="margin:4px 0 8px">${next ? `Maden skal række til ${day(next)}.` : ''}</p>
    ${on ? '' : list.length ? list.map(o => `<div class="cook">${icon(o.x.name)}<span><b>${esc(o.x.name)}</b><small>${portions(o.portions)}${o.freeze ? `, frys ${nf(o.freeze, 1)} af dem` : ''}</small></span><button class="quiet" data-act="show-recipe" data-id="${esc(o.x.id)}">Opskrift</button></div>`).join('') : '<p>Der er ingen retter til flere dage på planen.</p>'}
    <button class="btn ${on ? 'alt' : ''}" data-act="task" data-id="cook">${on ? 'Fortryd' : 'Jeg har lavet maden'}</button></section>`;
}

/* ---------- Notifikationer ----------
   Nøglerne laves på telefonen. Koden med dem gemmes af brugeren som hemmelighed på GitHub, som sender beskeden. */
const PUSH_KEY = 'kostapp.push'; // ligger for sig selv, så den ikke kommer med i sikkerhedskopien
const b64url = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function pushCode() {
  const reg = await navigator.serviceWorker.ready, old = await reg.pushManager.getSubscription();
  let keys = null;
  try { keys = JSON.parse(localStorage.getItem(PUSH_KEY)); } catch {}
  let sub = keys && old;
  if (!sub) {
    if (old) await old.unsubscribe();
    const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const raw = await crypto.subtle.exportKey('raw', pair.publicKey);
    keys = { pub: b64url(raw), priv: (await crypto.subtle.exportKey('jwk', pair.privateKey)).d };
    sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: new Uint8Array(raw) });
    localStorage.setItem(PUSH_KEY, JSON.stringify(keys));
  }
  return btoa(JSON.stringify({ sub: sub.toJSON(), ...keys }));
}
let code = null;

/* ---------- Skridt ----------
   En webapp kan ikke læse Sundhed. En genvej på telefonen kopierer dagens skridt, og appen læser udklipsholderen. */
function readSteps(t) {
  const m = String(t).trim().length <= 40 && String(t).match(/\d{1,3}(?:[.,\s]\d{3})+(?!\d)|\d+/), n = m ? Number(m[0].replace(/\D/g, '')) : NaN;
  return n >= 0 && n <= 200000 ? n : null;
}
/** Gennemsnit for dage i [from, to]. */
function stepAvg(from, to) {
  const v = Object.keys(S.steps).filter(d => d >= from && d <= to).map(d => S.steps[d]);
  return { n: v.length, steps: v.length ? v.reduce((a, b) => a + b, 0) / v.length : null };
}
function stepMonths() {
  const t = toDate(today()), last = addDays(today(), -1);
  return Array.from({ length: 12 }, (_, i) => {
    const a = new Date(t.getFullYear(), t.getMonth() - 11 + i, 1), z = iso(new Date(a.getFullYear(), a.getMonth() + 1, 0));
    const m = stepAvg(iso(a), z < last ? z : last);
    return { n: m.n, stepsM: m.steps, label: a.toLocaleDateString('da-DK', { month: 'short' })[0].toUpperCase(), name: a.toLocaleDateString('da-DK', { month: 'long', year: 'numeric' }) };
  });
}
let stepRows = 14;
const STEP_TICKS = [500, 1000, 2000, 5000, 10000, 20000, 50000];
function viewSteps() {
  const t = today(), n = S.steps[t], ds = Object.keys(S.steps).sort().reverse(), y = addDays(t, -1);
  const best = ds.reduce((a, d) => a && S.steps[a] >= S.steps[d] ? a : d, null), w = stepAvg(addDays(t, -7), y), m = stepAvg(addDays(t, -30), y), sw = stepWeeks(), sm = stepMonths();
  charts = {};
  const box = (v, l) => `<div><strong>${v}</strong><small>${l}</small></div>`;
  return `<section class="card"><p class="big"><strong>${n === undefined ? '–' : nf(n)}</strong> af ${nf(S.stepGoal)} skridt i dag</p><div class="bar"><i style="width:${Math.min(100, (n || 0) / S.stepGoal * 100)}%"></i></div>
      <button class="btn" data-act="steps-edit" data-day="${t}">Skriv dine skridt</button></section>
    ${ds.length ? `<section class="card facts">${box(w.n ? nf(w.steps) : '–', 'snit, 7 dage')}${box(m.n ? nf(m.steps) : '–', 'snit, 30 dage')}${box(nf(S.steps[best]), `rekord, ${nice(best, { day: 'numeric', month: 'short', year: 'numeric' })}`)}</section>` : ''}
    ${sw.some(o => o.n) ? `<section class="card"><h3>Uge for uge</h3><p class="muted">Skridt pr. dag i gennemsnit</p>${weekChart('steps', sw, 'skridt', 'Gennemsnitlige skridt pr. dag, uge for uge', STEP_TICKS, S.stepGoal)}</section>` : ''}
    ${sm.filter(o => o.n).length > 1 ? `<section class="card"><h3>Måned for måned</h3><p class="muted">Skridt pr. dag i gennemsnit</p>${weekChart('stepsM', sm, 'skridt', 'Gennemsnitlige skridt pr. dag, måned for måned', STEP_TICKS, S.stepGoal)}</section>` : ''}
    <section class="card"><details><summary>Hent skridt fra iPhone</summary><p class="muted" style="margin-top:8px">Hele historikken kan hentes som en fil fra appen Sundhed.</p>
      <button class="btn" data-act="steps-file">Vælg fil</button><button class="btn alt" data-act="steps-export">Sådan får du filen</button><button class="btn alt" data-act="steps-paste">Indsæt dagens skridt</button><button class="quiet" data-act="steps-help">Genvej til dagens skridt</button><input type="file" id="health" hidden></details></section>
    ${ds.length ? `<h2>Dag for dag</h2><div class="list">${ds.slice(0, stepRows).map(d => `<div class="line"><button class="row" data-act="steps-edit" data-day="${d}"><span>${nice(d, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</span><span class="num">${nf(S.steps[d])}${S.steps[d] >= S.stepGoal ? ' ✓' : ''}</span></button></div>`).join('')}</div>${ds.length > stepRows ? '<button class="btn alt" data-act="steps-more">Vis flere dage</button>' : ''}` : ''}`;
}
async function importHealth(file) {
  open('Henter dine skridt', '<p>Det kan tage et par minutter, hvis filen er stor. Lad appen være åben.</p><div class="bar"><i id="health-bar" style="width:0"></i></div>');
  try {
    const got = await stepsFromHealth(file, p => { const i = $('#health-bar'); if (i) i.style.width = p + '%'; }), ds = Object.keys(got).filter(d => d <= today()).sort();
    if (!ds.length) throw new Error('empty');
    const old = S.steps;
    S.steps = { ...old, ...Object.fromEntries(ds.map(d => [d, d === today() ? Math.max(got[d], old[d] || 0) : got[d]])) };
    close(); commit();
    toast(`${nf(ds.length)} dage er hentet, fra ${nice(ds[0], { day: 'numeric', month: 'short', year: 'numeric' })}`, () => { S.steps = old; commit(); });
  } catch (e) {
    open('Filen kunne ikke læses', `<p>${{ old: 'Din iPhone skal have iOS 16.4 eller nyere.', empty: 'Der er ingen skridt i filen.' }[e.message] || 'Vælg zip-filen, som Sundhed har lavet, uden at ændre den.'}</p><p class="muted">Til fejlsøgning: ${esc(`${file.name}, ${nf(file.size / 1e6, 1)} MB, ${e.name}: ${e.message}`)}</p>`);
  }
}

function useKostplan() {
  const from = today() > KOSTPLAN.start ? today() : KOSTPLAN.start, k = structuredClone(KOSTPLAN);
  for (const f of [...k.foods, ...structuredClone(START_FOODS)]) if (!food(f.id) && (k.foods.includes(f) || k.recipes.some(r => r.items.some(i => i.food === f.id)))) S.foods.push(f);
  for (const x of k.recipes) if (!recipe(x.id)) S.recipes.push(x);
  S.fixed = { items: k.week.map(t => ({ ...t, from })), filled: [], tasks: k.tasks.map(([wd, text, go]) => ({ id: uid(), wd, text, go: go || null, from })) };
  S.lists = k.lists; S.targets = { kcal: k.kcal, protein: S.targets?.protein || k.protein }; S.planSeen = true;
  fillWeeks(); fill(monday(from));
}

/** Skifter til den billige plan fra næste maddag, så mad, der allerede er lavet, bliver spist først. */
const cheapFrom = () => S.fixed?.items.length ? nextCook(today()) || addDays(today(), 1) : today();
function useCheap() {
  const from = cheapFrom(), k = structuredClone(BILLIG), old = structuredClone({ fixed: S.fixed, plan: S.plan, lists: S.lists, targets: S.targets, planSeen: S.planSeen });
  for (const x of [...k.recipes, ...structuredClone(KOSTPLAN.recipes.filter(x => x.id === 'k-maelk'))]) if (!recipe(x.id)) S.recipes.push(x);
  for (const f of structuredClone([...START_FOODS, ...KOSTPLAN.foods])) if (!food(f.id) && (f.id === 'hjemme' || S.recipes.some(x => x.items.some(i => i.food === f.id)))) S.foods.push(f);
  const start = S.fixed?.start || S.fixed?.items[0]?.from || from;
  for (const d in S.plan) if (d >= from) S.plan[d] = S.plan[d].filter(p => !p.fixed || eaten(d, p));
  const tasks = S.fixed?.tasks || KOSTPLAN.tasks.map(([wd, text, go]) => ({ id: uid(), wd, text, go: go || null, from }));
  S.fixed = { items: k.week.map(t => ({ ...t, from })), filled: S.fixed?.filled || [], tasks, start };
  for (const m of S.fixed.filled) if (m >= monday(today())) for (const t of S.fixed.items) if (!(S.plan[addDays(m, t.wd)] || []).some(p => p.slot === t.slot)) place(m, t);
  S.lists = k.lists; S.targets ||= { kcal: KOSTPLAN.kcal, protein: KOSTPLAN.protein }; S.planSeen = true; S.cheap = 'on';
  fillWeeks(); fill(monday(from)); commit();
  toast(`Den billige plan starter ${nice(from).toLowerCase()} Første gang: Tryk på Hent varer under Indkøb.`, () => { Object.assign(S, old); S.cheap = 'no'; commit(); });
}

/* ---------- Billeder (ligger i telefonens database, ikke i localStorage) ---------- */
const photos = new Map(); // dato -> jpeg som data-URL
const isPhoto = (d, u) => /^\d{4}-\d\d-\d\d$/.test(d) && typeof u === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(u);
const photoDb = new Promise((ok, no) => {
  const q = indexedDB.open('kostapp', 1);
  q.onupgradeneeded = () => q.result.createObjectStore('photos'); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error);
});
const photoTx = fn => photoDb.then(db => new Promise((ok, no) => { const t = db.transaction('photos', 'readwrite'); fn(t.objectStore('photos')); t.oncomplete = ok; t.onerror = t.onabort = () => no(t.error); }));
const photosReady = photoTx(st => { st.openCursor().onsuccess = e => { const c = e.target.result; if (c) { photos.set(c.key, c.value); c.continue(); } }; }).catch(() => {});
async function shrink(file) {
  const url = URL.createObjectURL(file), img = new Image();
  try {
    img.src = url; await img.decode();
    const k = Math.min(1, 1200 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', .8);
  } finally { URL.revokeObjectURL(url); }
}

/* ---------- Madikoner ---------- */
const SHAPES = {
  cup: 'M7 8h10l-1 12H8zM5.5 8h13M13 8l1.5-5H17', milk: 'M9 3h6v4l2 3v11H7V10l2-3zM7 14h10', bowl: 'M3 11h18a9 9 0 0 1-18 0zM9 7.5c0-2 2-1.5 2-3.5M14 7.5c0-2 2-1.5 2-3.5',
  pot: 'M4 10h16v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4zM2 10h20M9 6.5V4M15 6.5V4', bread: 'M5 11.5A4 4 0 0 1 7 4h10a4 4 0 0 1 2 7.5V20H5z',
  meat: 'M4 13c0-5 5-9 10-8s7 5 5 8-4 2-6 4-4 3-6 2-3-3-3-6zM13.5 8.5a2 2 0 1 0 .01 0', fish: 'M3 12c3-5 9-6 13-1l5-3v8l-5-3c-4 5-10 4-13-1zM8 11h.01',
  egg: 'M12 3c3 0 6 6 6 10.5a6 6 0 0 1-12 0C6 9 9 3 12 3z', fruit: 'M12 8c-2-2-7-1-7 5 0 4 3 8 5 8 1 0 1-.5 2-.5s1 .5 2 .5c2 0 5-4 5-8 0-6-5-7-7-5zM12 8c0-2 1-4 3-5',
  leaf: 'M5 19C4 10 9 4 20 4c0 11-6 16-15 15zM5 19l8-8', cheese: 'M3 11l13-6a5 5 0 0 1 5 6v8H3zM3 11h18M8 15h.01M15 15h.01',
  grain: 'M12 21V9M12 13.5c-4 0-5-2-5-5 4 0 5 2 5 5zM12 13.5c4 0 5-2 5-5-4 0-5 2-5 5zM12 9c-2-2-2-4 0-6 2 2 2 4 0 6zM12 19c-4 0-5-2-5-5M12 19c4 0 5-2 5-5',
  pill: 'M10.5 20.5a4.95 4.95 0 0 1-7-7l10-10a4.95 4.95 0 0 1 7 7zM8.5 8.5l7 7',
  drop: 'M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z', plate: 'M12 6a6 6 0 1 0 .01 0M3 4v5a1.5 1.5 0 0 0 1.5 1.5M4.5 4v16M21 20V4c-1.5 1-2 4-2 8h2',
};
// Første match vinder.
const ICONS = [
  [/shake|smoothie|proteindrik|kaffe|juice|cola|saft/, 'cup'], [/brød|bolle|toast|burger|pizza/, 'bread'], [/havregryn, mælk|oats|grød|skyr|yoghurt|hytteost/, 'bowl'], [/chili|dahl|karry|curry|pasta|lasagne|spag|nudl|suppe/, 'pot'],
  [/kylling|kalkun|okse|bøf|kød(?!e)|svin|flæsk|bacon|skinke/, 'meat'], [/(^|[ ,])tun|laks|makrel|fisk|torsk/, 'fish'], [/(^|[ ,])æg/, 'egg'],
  [/banan|æble|bær/, 'fruit'], [/(^|[ ,])ost/, 'cheese'], [/mælk/, 'milk'], [/(^|[ ,])ris/, 'pot'], [/tomat|løg|guler|grønt|salat|broccoli|spinat|ært|avocado|kartof/, 'leaf'],
  [/olie|smør/, 'drop'], [/nød|mandl|linse|bønne|kikær|havre|mysli|müsli/, 'grain'],
];
/** Tynd linjetegning, der passer til navnet. */
const icon = name => { const n = String(name).toLowerCase(), k = ICONS.find(([re]) => re.test(n))?.[1] || 'plate'; return `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${SHAPES[k]}"/></svg>`; };

/* ---------- Visning ---------- */
let tab = 'today', day = today(), lastToday = today(), seg = 'recipe', sort = 'value', meSeg = 'trend', allFavs = false, opened = null, swapId = null;

function render() {
  document.body.classList.toggle('focusing', focus && tab === 'today');
  $('#view').innerHTML = { today: viewToday, plan: viewMeals, shop: viewShop, food: viewFood, run: viewRun, me: viewMe }[tab]();
  for (const b of document.querySelectorAll('#tabs button')) b.dataset.tab === tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current');
}

const bySlot = (a, b) => SLOTS.indexOf(a.slot) - SLOTS.indexOf(b.slot);
/* ---------- Måltidskort ---------- */
const portions2 = n => `${nf(n, 2)} ${n === 1 ? 'portion' : 'portioner'}`;
const macros = u => u.fat == null || u.carb == null ? '' : `${nf(u.fat)} g fedt · ${nf(u.carb)} g kulhydrat`;
/** o er et punkt fra planen (p) eller noget spist (e). Oversigten viser kun navn, kcal og protein. */
function mealCard(o, ate, slot) {
  const x = o.ref ? find(o.type, o.ref) : null, name = ate ? o.name : x.name, u = times(ate ? o : unit(o.type, x), o.amount), id = esc(o.id), on = opened === o.id;
  return `<article class="meal ${ate ? 'done' : ''}"><div class="line"><button class="box" data-act="${ate ? 'uneat' : 'eat'}" data-id="${id}" role="checkbox" aria-checked="${!!ate}" aria-label="Spist: ${esc(name)}"><span class="tick">${ate ? '✓' : ''}</span></button>
      <button class="row" data-act="unfold" data-id="${id}" aria-expanded="${on}"><span>${slot ? `<small class="when">${slot}</small>` : ''}${esc(name)}<small class="live">${facts(u)}</small></span></button>
      ${ate ? '' : `<button class="side" data-act="swap" data-id="${id}" aria-expanded="${swapId === o.id}" aria-label="Byt ${esc(name)}">Byt</button>`}</div>
    ${swapId === o.id && !ate ? `<div class="panel">${alternatives(o).map(a => `<button class="alt-row" data-act="swap-now" data-id="${id}" data-ref="${esc(a.x.id)}" data-n="${a.amount}"><b>${esc(a.x.name)}</b><small>${facts(a.u)}${a.amount === 1 ? '' : ` · ${portions2(a.amount)}`}</small></button>`).join('')}<button class="quiet" data-act="swap-more" data-id="${id}">Find noget andet</button></div>` : ''}
    ${on ? `<div class="panel"><p class="live amount"><b>${x && o.type === 'food' ? grams(x, (ate && o.g || x.portion) * o.amount) : o.g ? `${nf(o.g * o.amount)} g` : portions2(o.amount)}</b> ${macros(u)}</p>
      <div class="stepper"><button data-act="step" data-id="${id}" data-n="-1" aria-label="Mindre">−</button><input type="range" class="slider" data-id="${id}" min="0.1" max="${Math.max(3, o.amount)}" step="0.05" value="${o.amount}" aria-label="Portion"><button data-act="step" data-id="${id}" data-n="1" aria-label="Mere">+</button></div>
      <div class="sizes">${[.5, 1, 1.5, 2].map(n => `<button data-act="size" data-id="${id}" data-n="${n}" aria-pressed="${o.amount === n}">${nf(n, 1)}x</button>`).join('')}</div>
      ${x && o.type === 'recipe' ? `<ul class="live">${x.items.map(i => `<li>${grams(food(i.food), i.g / x.portions * o.amount)} ${esc(food(i.food).name.toLowerCase())}</li>`).join('')}</ul>${x.steps ? `<p class="steps">${esc(x.steps)}</p>` : ''}${x.portions > 1 ? `<button class="quiet" data-act="show-recipe" data-id="${esc(x.id)}">Mængder til alle ${nf(x.portions, 1)} portioner</button>` : ''}` : ''}
      <button class="quiet" data-act="${ate ? 'entry' : 'plan-item'}" data-day="${day}" data-id="${id}">Flyt eller fjern</button></div>` : ''}</article>`;
}
/** Op til tre retter med ca. samme kalorier og protein. Portionen tilpasses i kvarte. */
function alternatives(p) {
  const now = times(unit(p.type, find(p.type, p.ref)), p.amount), main = ['Frokost', 'Aftensmad'].includes(p.slot), here = (S.plan[day] || []).map(o => o.ref);
  const list = S.recipes.filter(x => x.id !== p.ref && unit('recipe', x).kcal > 0).map(x => {
    const one = unit('recipe', x), amount = Math.min(2, Math.max(.5, Math.round(now.kcal / one.kcal * 4) / 4)), u = times(one, amount), dp = (u.protein - now.protein) / Math.max(now.protein, 10);
    const off = Math.abs(u.kcal - now.kcal) / Math.max(now.kcal, 1);
    // For lidt protein tæller mere end for meget. Retter til én portion passer bedst til morgenmad og mellemmåltider.
    return { x, amount, u, off, score: off * 2 + (dp < 0 ? -dp * 1.5 : dp * .3) + (here.includes(x.id) ? .3 : 0) + (main === (x.portions === 1) ? main ? .4 : 2 : 0) };
  }).sort((a, b) => a.score - b.score);
  const close = list.filter(a => a.off <= .2);
  return (close.length > 1 ? close : list).slice(0, 3);
}
const eatenOn = (d, k) => (S.log[d] || []).reduce((a, e) => a + e[k] * e.amount, 0);
/** Dagens kaloriemål. Har en tidligere dag i ugen været over, fordeles det over resten af ugen, højst 10 % om dagen. Protein ændres ikke. */
function goalOn(day) {
  const base = S.targets?.kcal;
  if (!base) return null;
  let pool = 0;
  for (let i = 0, d = monday(day); ; i++, d = addDays(d, 1)) {
    const less = S.spread ? Math.min(base * .1, pool / (7 - i)) : 0, goal = Math.round(base - less);
    if (d >= day) return goal;
    pool = Math.max(0, pool - less + Math.max(0, S.log[d]?.length ? eatenOn(d, 'kcal') - goal : 0));
  }
}
/** Kompakt bjælke: det, der er tilbage i dag. Et tryk viser fedt og kulhydrat. */
function topBar() {
  const log = S.log[day] || [], goal = S.targets && { ...S.targets, kcal: goalOn(day) };
  if (!goal) return '<button class="btn" data-act="goal">Beregn dit dagsmål</button>';
  const t = sum(log.map(e => times({ ...e, fat: 0, carb: 0 }, e.amount))), left = (k, u) => { const n = Math.round(goal[k] - t[k]); const meter = `<i class="meter"><i style="width:${Math.min(100, t[k] / goal[k] * 100)}%"></i></i>`; return `<span>${n > 0 ? `<b>${nf(n)}</b> ${u} tilbage` : `<b>✓</b> ${u} nået`}${meter}</span>`; };
  const known = log.filter(e => e.fat != null && e.carb != null), m = sum(known.map(e => times(e, e.amount))), gaps = log.length - known.length;
  return `<button class="topbar" data-act="macros" aria-expanded="${!!S.macros}">${left('kcal', 'kcal')}${left('protein', 'g protein')}${S.macros ? `<small>Spist: ${nf(m.fat)} g fedt · ${nf(m.carb)} g kulhydrat${gaps ? ` (mangler for ${gaps})` : ''}${goal.kcal < S.targets.kcal ? `<br>Dagens mål er ${nf(goal.kcal)} kcal, fordi du var over tidligere på ugen` : ''}</small>` : ''}</button>`;
}
const DAILY = [['water', 'drop', 'Vand', n => `${nf(n / 2, 1)} af 3 liter`, i => `${nf(i / 2, 1)} liter vand`], ['pills', 'pill', 'Vitaminpiller', n => `${n} af 6 piller`, i => `${i} ${i === 1 ? 'pille' : 'piller'}`]];
/** 3 liter vand (seks halve liter) og 6 vitaminpiller. Et tryk fylder op til og med feltet. */
function dailyCard() {
  const d = S.daily[day] || {};
  return `<h2>Hver dag</h2><section class="card daily">${DAILY.map(([key, shape, name, text, label]) => { const n = d[key] || 0; return `<div class="slot top"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${SHAPES[shape]}"/></svg><b>${name}</b><small>${n >= 6 ? '✓ ' : ''}${text(n)}</small></div>
    <div class="six" role="group" aria-label="${name}">${[1, 2, 3, 4, 5, 6].map(i => `<button data-act="daily" data-key="${key}" data-n="${i}" aria-pressed="${i <= n}" aria-label="${label(i)}">${key === 'water' ? '½ L' : i}</button>`).join('')}</div>`; }).join('')}</section>`;
}
function viewMeals() {
  const log = S.log[day] || [], plan = S.plan[day] || [], left = plan.filter(p => !eaten(day, p)), week = monday(day), t = today();
  const rows = [...log.map(o => [o, true]), ...left.map(o => [o, false])];
  const meals = [...SLOTS, null].map(n => {
    const mine = rows.filter(([o]) => n ? o.slot === n : !SLOTS.includes(o.slot));
    if (!mine.length) return n ? `<button class="line add" data-act="fill-slot" data-slot="${n}"><i aria-hidden="true">+</i><span><small class="when">${n}</small>${n === 'Aftensmad' ? 'Tilføj din aftensmad' : 'Tilføj måltid'}</span></button>` : '';
    return mine.map(([o, ate], i) => mealCard(o, ate, i ? '' : n || 'Andet')).join('');
  }).join('');
  return `<header class="hero"><div class="head"><h1>Måltider</h1><div>
      <button class="arrow" data-act="day" data-n="-7" aria-label="Forrige uge">‹</button>
      <button class="arrow" data-act="day" data-n="7" aria-label="Næste uge">›</button></div></div>
    <div class="week">${DAYS.map((n, i) => { const d = addDays(week, i), l = S.plan[d] || [], c = l.length, ok = c && l.every(p => eaten(d, p)); return `<button data-act="jump" data-day="${d}" class="${d === day ? 'now' : ''}${d === t ? ' real' : ''}" aria-pressed="${d === day}" aria-label="${nice(d)}, ${c} på planen${ok ? ', alt er spist' : ''}"><small>${n}</small><b>${toDate(d).getDate()}</b><i>${ok ? '✓' : c ? '•' : ''}</i></button>`; }).join('')}</div>${topBar()}</header>
    <div class="slot top" style="margin-top:0"><h2>${day === t ? 'I dag' : nice(day)}</h2>${rows.length ? `<small>${left.length ? `${log.length} af ${rows.length} spist` : 'Alt er spist'}</small>` : ''}</div>
    <div class="list">${meals}</div>
    ${day <= t ? dailyCard() : ''}
    ${day <= t ? (l => l.length ? `<div class="strip" aria-label="Gentag fra dagen før">${l.map(n => `<button data-act="again" data-slot="${n}">↻ ${n}<small>${day === t ? 'som i går' : 'som dagen før'}</small></button>`).join('')}</div>` : '')(SLOTS.filter(n => canRepeat(n))) : ''}
    <div class="tools">${day <= t ? '<button data-act="quick">Hurtig-log</button><button data-act="pick-log">Find mad</button>' : ''}${day >= t ? `<button data-act="pick-plan" data-day="${day}">Planlæg</button>` : ''}</div>`;
}
/* ---------- Log på et øjeblik ---------- */
let logSlot = null, focus = false, anyway = false;
const slotNow = () => logSlot || guessSlot();
const canRepeat = slot => (S.log[addDays(day, -1)] || []).some(e => e.slot === slot) && !(S.log[day] || []).some(e => e.slot === slot);
/** De fem madvarer, der er spist oftest de sidste 60 dage, med mængden fra sidst. */
function topFive() {
  const seen = new Map(), from = addDays(today(), -60);
  for (const d of Object.keys(S.log).filter(d => d >= from).sort()) for (const e of S.log[d]) { const k = e.name.toLowerCase(); seen.set(k, { n: (seen.get(k)?.n || 0) + 1, e }); }
  return [...seen.values()].sort((a, b) => b.n - a.n).slice(0, 5).map(o => o.e);
}
/** Kopierer spiste ting til den viste dag. Er måltidet på planen, bliver det krydset af. */
function copyLog(list, slot, text) {
  const d = day, p = (S.plan[d] || []).find(p => p.slot === slot && !eaten(d, p)), ids = [];
  list.forEach((e, i) => { const c = { ...e, id: uid(), slot, plan: i === 0 && p && text ? p.id : null }; ids.push(c.id); (S.log[d] ||= []).push(c); });
  commit(); toast(text || `Tilføjet til ${slot.toLowerCase()}: ${list[0].name}`, () => { S.log[d] = S.log[d].filter(e => !ids.includes(e.id)); commit(); });
}
function logCard() {
  const slot = slotNow(), top = topFive();
  return `<section class="card log"><form class="adder" id="say"><input name="say" aria-label="Skriv, hvad du har spist" placeholder="2 æg og et stykke rugbrød" autocomplete="off" enterkeyhint="done"><button class="btn">Log</button></form><p class="err" role="alert"></p>
    <div class="strip"><select id="slot-now" aria-label="Måltid">${SLOTS.map(n => opt(n, n, slot)).join('')}</select>${canRepeat(slot) ? `<button data-act="again" data-slot="${slot}">↻ Som i går</button>` : ''}${top.map((e, i) => `<button data-act="top" data-i="${i}" title="${esc(e.name)}">${esc(e.name)}</button>`).join('')}</div>
    <div class="tools"><button data-act="quick">Hurtig-log</button><button data-act="pick-log">Find mad</button></div></section>`;
}
/** Madvarer og opskrifter, som teksten kan passe til. Brugerens egne kommer først. */
function foodPool() {
  const seen = new Set(), out = S.recipes.map(x => ({ type: 'recipe', x, own: true }));
  for (const [list, own] of [[S.foods, true], [KOSTPLAN.foods, false], [START_FOODS, false], [LIBRARY, false]]) for (const x of list) if (!seen.has(x.id)) { seen.add(x.id); out.push({ type: 'food', x, own }); }
  return out;
}
function saySheet(text) {
  const { found, missing } = readMeal(text, foodPool());
  if (!found.length) throw new Bad('Det forstod jeg ikke. Prøv f.eks. "200 g skyr og en banan", eller brug Find mad.');
  const nut = (o, n) => o.type === 'food' ? foodAt(o.x, n) : times(unit('recipe', o.x), n);
  const amounts = () => found.map((_, i) => num($(`#sheet [name=n${i}]`).value));
  const total = () => { const u = sum(found.map((o, i) => { const n = amounts()[i]; return nut(o, n > 0 ? n : 0); })); $('#say-sum').textContent = [facts(u), macros(u)].filter(Boolean).join(' · '); };
  open('Passer det?', `${found.map((o, i) => `<div class="said"><span>${esc(o.x.name)}</span><input name="n${i}" inputmode="decimal" value="${String(o.n).replace('.', ',')}" aria-label="Mængde ${esc(o.x.name)}"><small>${o.type === 'food' ? 'g' : 'port.'}</small></div>`).join('')}
    ${missing.length ? `<p class="err">Kunne ikke finde: ${esc(missing.join(', '))}. Tilføj det med Find mad.</p>` : ''}<p id="say-sum" class="total"></p>
    <label>Måltid<select name="slot">${SLOTS.map(n => opt(n, n, slotNow())).join('')}</select></label><button class="btn">Gem</button><p class="muted" style="margin-top:10px">Skriv 0 for at springe noget over. Tallene er cirka.</p>`, fd => {
    const d = day, list = [];
    found.forEach((o, i) => {
      const n = need(fd, 'n' + i, o.x.name, 0, 5000); if (!n) return;
      list.push({ id: uid(), name: o.x.name, g: o.type === 'food' ? n : null, plan: null, slot: fd.get('slot'), type: o.type, ref: find(o.type, o.x.id) ? o.x.id : null, ...(o.type === 'food' ? { amount: 1, ...foodAt(o.x, n) } : { amount: n, ...unit('recipe', o.x) }) });
    });
    if (!list.length) throw new Bad('Der er ikke noget at gemme.');
    (S.log[d] ||= []).push(...list);
    toast(`${list.length === 1 ? list[0].name : `${list.length} ting`} er gemt under ${fd.get('slot').toLowerCase()}`, () => { S.log[d] = S.log[d].filter(e => !list.includes(e)); commit(); });
  });
  $('#sheet-body').oninput = total; total();
}
/** To til tre snacks, der passer til det, der mangler, når resten af planen er spist. */
function ideas(gap) {
  const foods = new Map(foodPool().filter(o => o.type === 'food').map(o => [o.x.id, o.x])), kcal = Math.max(120, Math.min(700, gap.kcal)), protein = Math.max(0, Math.min(45, gap.protein));
  return SNACKS.map(([name, items]) => ({ name, u: sum(Object.entries(items).map(([id, g]) => foodAt(foods.get(id), g))) }))
    .map(o => ({ ...o, score: Math.abs(o.u.kcal - kcal) / kcal * (o.u.kcal > kcal ? 1.3 : 1) + (protein ? Math.max(0, protein - o.u.protein) / protein : 0) })).sort((a, b) => a.score - b.score).slice(0, 3);
}
function ideaCard() {
  if (!S.targets) return '';
  const eatenNow = { kcal: eatenOn(day, 'kcal'), protein: eatenOn(day, 'protein') }, plan = sum((S.plan[day] || []).filter(p => !eaten(day, p)).map(p => times(unit(p.type, find(p.type, p.ref)), p.amount)));
  // Aftensmaden vælger man selv, så der holdes plads til en almindelig portion, indtil den er skrevet ind.
  const dinner = (S.plan[day] || []).length > 0 && ![...S.plan[day], ...(S.log[day] || [])].some(o => o.slot === 'Aftensmad');
  if (dinner) { plan.kcal += 800; plan.protein += 32; }
  const all = { kcal: goalOn(day) - eatenNow.kcal, protein: S.targets.protein - eatenNow.protein }, gap = { kcal: all.kcal - plan.kcal, protein: all.protein - plan.protein };
  if (all.kcal < 100 && all.protein < 8) return '';
  const covered = gap.kcal < 100 && gap.protein < 8;
  if (covered && !anyway) return `<p class="muted note">Spiser du resten af planen${dinner ? ' og aftensmad på ca. 800 kcal' : ''}, når du dagens mål. <button class="quiet" data-act="anyway">Vis snacks</button></p>`;
  const g = covered ? all : gap;
  return `<section class="card"><h3>Forslag til dig</h3><p class="muted" style="margin:2px 0 8px">Du mangler ${nf(Math.max(0, g.kcal))} kcal og ${nf(Math.max(0, g.protein))} g protein${!covered && plan.kcal ? ` ud over planen${dinner ? ' og aftensmad på ca. 800 kcal' : ''}` : ''}.</p>${ideas(g).map(o => `<button class="alt-row idea" data-act="idea" data-name="${esc(o.name)}"><span><b>${esc(o.name)}</b><small>${facts(o.u)}${o.u.cost ? ` · ${kr(o.u.cost)}` : ''}</small></span><i aria-hidden="true">+</i></button>`).join('')}</section>`;
}
function cheapCard() {
  if (S.cheap || !S.fixed) return '';
  return `<section class="card"><h3>Din plan kan blive billigere</h3><p class="muted" style="margin:4px 0 10px">Spar ca. 110 kr. om ugen med havregrød, linser og peanutbutter. Med din egen aftensmad får du stadig ca. 3.200 kcal og 140 g protein. Starter ${nice(cheapFrom()).toLowerCase()}</p><div class="two"><button class="btn" data-act="cheap">Brug den</button><button class="btn alt" style="margin:0" data-act="cheap-no">Ikke nu</button></div></section>`;
}
function viewFocus() {
  const p = eatenOn(day, 'protein'), goal = S.targets.protein, part = Math.min(1, p / goal), left = Math.round(goalOn(day) - eatenOn(day, 'kcal')), hit = p >= goal - .5;
  return `<section class="focus ${hit ? 'hit' : ''}"><button class="quiet" data-act="focus">Luk</button>
    <div class="ringbox"><svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="88"/><circle class="arc" cx="100" cy="100" r="88" pathLength="100" stroke-dasharray="${part * 100} 200" transform="rotate(-90 100 100)"/></svg>
      <p><b>${nf(p)} g</b><small>${hit ? 'Proteinmålet er nået!' : `af ${nf(goal)} g protein`}</small></p>${hit ? `<span class="sparks" aria-hidden="true">${Array.from({ length: 12 }, (_, i) => `<i style="--a:${i * 30}deg"></i>`).join('')}</span>` : ''}</div>
    <p class="big"><strong>${left > 0 ? nf(left) : '✓'}</strong> ${left > 0 ? 'kcal tilbage' : 'kcal nået'}</p></section>`;
}
function viewToday() {
  if (focus && S.targets) return viewFocus();
  const planned = (S.plan[day] || []).filter(p => !eaten(day, p)), next = [...planned].sort(bySlot)[0], total = (S.plan[day] || []).length;
  const tasks = tasksOn(day), ticked = S.taskDone[day] || [], favs = all().filter(i => i.x.fav);
  return `<header class="hero"><div class="head"><h1>I dag</h1>${S.targets ? '<button class="quiet" data-act="focus">Fokus</button>' : ''}</div>${topBar()}</header>
    ${logCard()}
    ${ideaCard()}
    ${backupDue() ? `<section class="card"><h3>Tid til en kopi</h3><p class="muted" style="margin-top:4px">${S.lastBackup ? `Det er ${between(S.lastBackup, today())} dage siden, du sidst gemte en.` : 'Du har ikke gemt en kopi endnu.'} Vælg Arkivér i Filer og derefter iCloud Drive.</p>
      <div class="two"><button class="btn" data-act="export">Gem en kopi</button><button class="btn alt" style="margin:0" data-act="snooze">I morgen</button></div></section>` : ''}
    ${!S.fixed && !S.planSeen ? `<section class="card"><h3>Din kostplan er klar</h3><p class="muted" style="margin-top:4px">Faste måltider hver dag, og du vælger selv aftensmaden. Med indkøbslister og gøremål. Dit dagsmål bliver sat til 3.200 kcal.</p><div class="two"><button class="btn" data-act="use-plan">Brug planen</button><button class="btn alt" style="margin:0" data-act="skip-plan">Ikke nu</button></div></section>` : ''}
    ${cheapCard()}
    ${cookCard(day)}
    ${tasks.length ? `<h2>Gøremål</h2><div class="list">${tasks.map(k => { const on = ticked.includes(k.id); return `<div class="line ${on ? 'done' : ''}"><button class="row check" role="checkbox" aria-checked="${on}" data-act="task" data-id="${esc(k.id)}"><span class="tick">${on ? '✓' : ''}</span><span class="label">${esc(k.text)}</span></button>${['shop', 'me'].includes(k.go) ? `<button class="side" data-act="open-task" data-go="${k.go}">Åbn</button>` : ''}</div>`; }).join('')}</div>` : ''}
    <div class="slot top"><h2>Næste måltid</h2><button class="quiet" data-act="meals">Se alle</button></div>
    ${next ? `<div class="list">${mealCard(next, false, next.slot)}</div>` : `<p class="muted">${total ? 'Alle dagens måltider er spist' : 'Der er ingen måltider på planen denne dag.'}</p>`}
    ${favs.length ? `<div class="slot top"><h2>Favoritter</h2>${favs.length > 4 ? `<button class="quiet" data-act="all-favs">${allFavs ? 'Vis færre' : 'Vis alle'}</button>` : ''}</div>
    <div class="favs">${favs.slice(0, allFavs ? 99 : 4).map(({ type, x }) => `<button data-act="choose" data-type="${type}" data-id="${esc(x.id)}">${icon(x.name)}<b>${esc(x.name)}</b></button>`).join('')}</div>` : ''}
    ${dayChart()}`;
}
/** Måltid ud fra klokken, når man trykker på en favorit. */
const guessSlot = () => { const h = new Date().getHours() + new Date().getMinutes() / 60; return SLOTS[h < 10.5 ? 0 : h < 14 ? 1 : h < 17 ? 2 : h < 20.5 ? 3 : 4]; };

function shopInfo(i) {
  const f = i.food && food(i.food);
  if (!f) return { text: '', cost: 0 };
  if (!f.pack) return { text: grams(f, i.g), cost: 0 };
  const n = Math.max(1, Math.ceil(i.g / f.pack - .001)), cost = (f.price || 0) * n;
  const size = f.piece === f.pack ? `${n} stk.` : `${n} pk. a ${grams(f, f.pack)} (skal bruge ${grams(f, i.g)})`;
  return { text: size, cost };
}
/* ---------- Madbudget ---------- */
const money = n => `${n < 0 ? '-' : ''}${Math.abs(n).toLocaleString('da-DK', { minimumFractionDigits: Math.round(n * 100) % 100 ? 2 : 0, maximumFractionDigits: 2 })} kr.`;
/** Første dag i den uge eller måned, som dagen hører til. */
const periodOf = d => S.money.per === 'month' ? d.slice(0, 7) + '-01' : monday(d);
const spent = start => Math.round(S.money.items.filter(i => periodOf(i.d) === start).reduce((a, i) => a + i.kr, 0) * 100) / 100;
/** Regner et stykke med +, - og gange ud. Null, hvis det ikke giver mening. */
function calc(text) {
  const t = String(text).replace(/\s/g, '').replace(/,/g, '.').replace(/−/g, '-').replace(/[×x]/gi, '*').replace(/[-+*]+$/, '');
  if (!/^-?\d+\.?\d*([-+*]\d+\.?\d*)*$/.test(t)) return null;
  const sum = t.match(/[-+]?[^-+]+/g).reduce((a, part) => a + part.split('*').reduce((x, n) => x * Number(n), 1), 0);
  return Math.round(sum * 100) / 100;
}
const showSum = () => { const v = $('#sheet [name=sum]').value, n = calc(v); $('#sum-out').textContent = n === null ? (v ? '–' : '0 kr.') : money(n); };
const buyOf = i => S.money.items.find(m => m.shop === i.id);
const lastPrice = i => S.prices[i.name.toLowerCase()];
/** Prisen på en vare i listen. Den trækkes fra budgettet med det samme og huskes til næste gang. Null fjerner den igen. */
function setPrice(i, kr) {
  const old = buyOf(i);
  if (kr === null) { if (old) S.money.items = S.money.items.filter(m => m !== old); return; }
  if (old) old.kr = kr; else S.money.items.push({ id: uid(), d: today(), kr, note: i.name, shop: i.id });
  S.prices[i.name.toLowerCase()] = kr; i.done = true;
}
function budgetCard() {
  const { budget, per, items } = S.money, now = periodOf(today()), name = per === 'month' ? 'denne måned' : 'denne uge';
  const used = spent(now), left = Math.round(((budget || 0) - used) * 100) / 100, over = budget && left < 0, mine = items.filter(i => periodOf(i.d) === now);
  // Varer fra listen samles pr. dag, så en tur i butikken er én linje.
  const trips = [...new Set(mine.filter(i => i.shop).map(i => i.d))].map(d => { const l = mine.filter(i => i.shop && i.d === d); return { d, trip: true, note: `${l.length} ${l.length === 1 ? 'vare' : 'varer'} fra listen`, kr: Math.round(l.reduce((a, i) => a + i.kr, 0) * 100) / 100 }; });
  const rows = [...mine.filter(i => !i.shop), ...trips].sort((a, b) => b.d.localeCompare(a.d)), old = [...new Set(items.map(i => periodOf(i.d)))].filter(p => p < now).sort().reverse().slice(0, 6);
  return `<section class="card budget"><div class="slot top" style="margin:0;min-height:0">${budget ? `<p class="left ${over ? 'over' : ''}"><b>${money(Math.abs(left))}</b> ${over ? 'over budgettet' : 'tilbage'}</p>` : used ? `<p class="left"><b>${money(used)}</b> brugt ${name}</p>` : '<h3 style="flex:1">Madbudget</h3>'}<button class="quiet" data-act="budget">${budget ? 'Ret' : 'Sæt budget'}</button></div>
    ${budget ? `<p class="muted" style="margin:0">Brugt ${money(used)} af ${money(budget)} ${name}</p><div class="bar ${over ? 'over' : ''}" style="margin:10px 0 12px"><i style="width:${Math.max(0, Math.min(100, used / budget * 100))}%"></i></div>` : ''}
    <p class="muted" style="margin:4px 0 0">Skriv prisen ud for hver vare på listen, så regner appen det sammen${budget ? ' og trækker det fra' : ''}.</p>
    <button class="quiet" style="padding:0" data-act="spend">Tast et andet køb</button>
    ${rows.length || old.length ? `<details><summary>Se dine køb</summary><div class="list">${rows.map(i => `<div class="line"><div class="row"><span>${esc(i.note || 'Indkøb')}<small>${nice(i.d)}</small></span><span class="num">${money(i.kr)}</span></div><button class="side off" data-act="spend-del" ${i.trip ? `data-day="${i.d}"` : `data-id="${esc(i.id)}"`} aria-label="Slet ${esc(i.note || 'køb')}">×</button></div>`).join('')}
      ${old.map(p => `<div class="line"><div class="row"><span>${per === 'month' ? nice(p, { month: 'long', year: 'numeric' }) : `Ugen fra ${nice(p, { day: 'numeric', month: 'short' })}`}<small>tidligere</small></span><span class="num">${money(spent(p))}</span></div></div>`).join('')}</div></details>` : ''}</section>`;
}
/** Hvor mange varer der mangler, og hvad de købte har kostet indtil nu. */
function basket() {
  const left = S.shop.filter(i => !i.done).length, n = S.shop.length, sum = Math.round(S.shop.reduce((a, i) => a + (buyOf(i)?.kr || 0), 0) * 100) / 100;
  return n ? `<div class="basket"><strong>${left ? `${left} ${left === 1 ? 'vare' : 'varer'} tilbage` : 'Alt er købt'}</strong><span>${sum ? `I alt ${money(sum)}` : ''}</span></div><div class="bar"><i style="width:${(n - left) / n * 100}%"></i></div>` : '';
}
/** Holder tal og enhed sammen, så "200 g" ikke deles over to linjer. Kun visning; navnet i dine data er uændret. */
const unbroken = name => esc(name).replace(/(\d) (?=(?:g|kg|l|ml|dl)\b)/gi, '$1&nbsp;');
/** Er prisen så lav, at den nok er tastet forkert eller kun gælder ét stk.? Varer hentet fra planen måles mod appens cirkapris. Ændrer ikke noget. */
const tooLow = (i, kr) => kr > 0 && kr < (LOW_PRICE[i.name.toLowerCase()] ?? shopInfo(i).cost * .35);
const shopNote = i => { const b = buyOf(i), kr = b ? b.kr : lastPrice(i); return [shopInfo(i).text, kr !== undefined && !b ? `sidst ${money(kr)}` : '', kr !== undefined && tooLow(i, kr) ? 'lav pris?' : ''].filter(Boolean).join(' · '); };
const listNote = l => { const p = l.items.map(name => S.prices[name.toLowerCase()]); return p.every(x => x !== undefined) ? `sidst ${money(Math.round(p.reduce((a, b) => a + b, 0) * 100) / 100)}` : `${l.items.length} varer`; };
function viewShop() {
  const items = [...S.shop].sort((a, b) => a.done - b.done);
  return `<header class="hero"><div class="head"><h1>Indkøb</h1>${items.some(i => i.done) ? '<button class="quiet" data-act="shop-clear">Fjern købte</button>' : ''}</div>
    <div id="basket">${basket()}</div>
    <button class="btn alt" data-act="shop-plan">Hent varer til de næste 7 dage</button></header>
    <div id="budget">${budgetCard()}</div>
    ${S.lists.length ? `<div class="two" style="margin-bottom:14px">${S.lists.map((l, i) => `<button class="btn alt" style="margin:0" data-act="shop-list" data-i="${i}">${esc(l.name)}s liste<br><small>${listNote(l)}</small></button>`).join('')}</div>` : ''}
    <form class="adder" id="shop-add"><input name="name" aria-label="Ny vare" placeholder="Tilføj en vare" autocomplete="off" enterkeyhint="done"><button class="btn alt">Tilføj</button></form>
    <div class="list">${items.length ? items.map(i => `<div class="line ${i.done ? 'done' : ''}"><button class="row check" role="checkbox" aria-checked="${!!i.done}" data-act="shop-tick" data-id="${esc(i.id)}"><span class="tick">${i.done ? '✓' : ''}</span><span><span class="label">${unbroken(i.name)}</span><small class="shop-note">${shopNote(i)}</small></span></button><label class="price"><input inputmode="decimal" enterkeyhint="done" autocomplete="off" data-price="${esc(i.id)}" value="${buyOf(i) ? String(buyOf(i).kr).replace('.', ',') : ''}" placeholder="Pris" aria-label="Pris på ${esc(i.name)} i kroner"></label><button class="side off" data-act="shop-del" data-id="${esc(i.id)}" aria-label="Slet ${esc(i.name)}">×</button></div>`).join('') : '<p class="empty">Listen er tom. Planlæg nogle måltider, og hent varerne herfra.</p>'}</div>`;
}

function viewFood() {
  const list = (seg === 'recipe' ? S.recipes : S.foods).map(x => ({ x, u: unit(seg, x) }));
  list.sort((a, b) => (sort === 'value' ? (perTen(b.u) ?? -1) - (perTen(a.u) ?? -1) : 0) || a.x.name.localeCompare(b.x.name, 'da'));
  return `<header class="hero"><div class="head"><h1>Mad</h1><button class="quiet" data-act="new-${seg}">${seg === 'recipe' ? 'Ny opskrift' : 'Ny madvare'}</button></div>
    <div class="seg"><button data-act="seg" data-v="recipe" aria-pressed="${seg === 'recipe'}">Opskrifter</button><button data-act="seg" data-v="food" aria-pressed="${seg === 'food'}">Madvarer</button></div></header>
    <label><select id="sort" aria-label="Sortér efter"><option value="value" ${sort === 'value' ? 'selected' : ''}>Mest protein for pengene</option><option value="name" ${sort === 'name' ? 'selected' : ''}>Navn</option></select></label>
    ${finder('show-food', list.length ? list.map(({ x, u }) => `<div class="line" data-name="${esc(x.name.toLowerCase())}"><button class="row" data-act="show-${seg}" data-id="${esc(x.id)}">${icon(x.name)}<span>${esc(x.name)}<small>${facts(u)}</small></span><span class="num">${perTen(u) === null ? '–' : `${nf(perTen(u))} g`}<small>pr. 10 kr.</small></span></button><button class="side ${x.fav ? '' : 'off'}" data-act="fav" data-id="${esc(x.id)}" aria-pressed="${!!x.fav}" aria-label="Favorit: ${esc(x.name)}">${x.fav ? '★' : '☆'}</button></div>`).join('') : '<p class="empty">Her er ikke noget endnu.</p>')}
    <p class="muted">Tallene er pr. portion og cirka. Tryk på noget for at se pris eller rette det.</p>`;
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
const grid = (ts, y, right) => ts.map(t => `<line class="grid" x1="${LEFT}" x2="${right}" y1="${y(t)}" y2="${y(t)}"/><text x="${LEFT - 8}" y="${y(t) + 4}" text-anchor="end">${ts.at(-1) >= 10000 && t ? `${nf(t / 1000, 1)}k` : nf(t, 1)}</text>`).join('');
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
function weekChart(key, ws, u, label, steps, goal = S.targets?.[key]) {
  const right = goal ? CW - 46 : CW - 6, slot = (right - LEFT) / ws.length;
  const ts = ticks(0, Math.max(goal || 0, ...ws.map(w => w[key] || 0)) * 1.02 || 1, steps), y = v => BOT - v / ts.at(-1) * (BOT - TOP);
  const xs = ws.map((_, i) => LEFT + slot * (i + .5));
  const bar = (i, c) => { const v = ws[i][key]; if (!v) return ''; const W = Math.min(18, slot - 3), t = y(v), h = BOT - t, r = Math.min(4, h), a = xs[i] - W / 2; return `<path class="${c}" d="M${a} ${BOT}V${t + r}q0 ${-r} ${r} ${-r}h${W - 2 * r}q${r} 0 ${r} ${r}V${BOT}z"/>`; };
  charts[key] = { xs, at: ws.at(-1).one ? ws.length - 1 : ws.findLastIndex(w => w.n), read: i => ws[i].n ? `<strong>${nf(ws[i][key], ws[i].dec)} ${u}</strong> ${ws[i].name || `uge ${ws[i].no}`}${ws[i].one ? '' : `, ${ws[i].n} ${ws[i].n === 1 ? 'dag' : 'dage'}`}` : `${ws[i].name || `Uge ${ws[i].no}`}: intet registreret`, mark: i => bar(i, 'bar') };
  return `<div>${chart(key, label, `${grid(ts, y, right)}${ws.map((w, i) => bar(i, 'bar dim') + `<text x="${xs[i]}" y="${CH - 6}" text-anchor="middle">${w.label || w.no}</text>`).join('')}
    ${goal ? `<line class="goal" x1="${LEFT}" x2="${right}" y1="${y(goal)}" y2="${y(goal)}"/><text x="${right + 6}" y="${y(goal) - 2}">Mål</text><text x="${right + 6}" y="${y(goal) + 12}">${goal >= 10000 ? `${nf(goal / 1000, 1)}k` : nf(goal)}</text>` : ''}`)}</div>`;
}
/** Ugens regnskab fra mandag. En dag over målet bliver fordelt over resten af ugen. */
function weekLine() {
  const t = today(), used = Array.from({ length: wdOf(t) + 1 }, (_, i) => eatenOn(addDays(t, -i), 'kcal')).reduce((a, b) => a + b, 0), less = S.targets.kcal - goalOn(t);
  return `<p class="muted week-line">Denne uge: <b>${nf(used)}</b> af ${nf(S.targets.kcal * 7)} kcal.${less ? ` Dagens mål er sænket med ${nf(less)} kcal.` : ''}</p><label class="yes"><input type="checkbox" id="spread" ${S.spread ? 'checked' : ''}>Fordel for mange kalorier ud over ugen</label>`;
}
/** De sidste 7 dage på I dag. Et tryk skifter mellem kalorier og protein. */
function dayChart() {
  const t = today(), key = S.dayKey === 'protein' ? 'protein' : 'kcal', other = key === 'kcal' ? 'protein' : 'kalorier';
  const ds = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(t, i - 6), l = S.log[d] || [], sums = Object.fromEntries(['kcal', 'protein'].map(k => [k, l.reduce((a, e) => a + e[k] * e.amount, 0)]));
    return { ...sums, n: l.length, one: true, label: DAYS[wdOf(d)], name: d === t ? 'I dag' : nice(d) };
  });
  charts = {};
  return `<section class="card" style="margin-top:20px"><div class="slot top" style="margin:0"><h3 style="flex:1">${key === 'kcal' ? 'Kalorier' : 'Protein'}, 7 dage</h3><button class="quiet" data-act="day-key">Vis ${other}</button></div>
    ${weekChart(key, ds, key === 'kcal' ? 'kcal' : 'g', `${key === 'kcal' ? 'Kalorier' : 'Protein'} pr. dag de sidste 7 dage`, key === 'kcal' ? [100, 200, 500, 1000, 2000, 5000] : [5, 10, 20, 50, 100, 200, 500])}
    ${S.targets && key === 'kcal' ? weekLine() : ''}</section>`;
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

/** Gennemsnitlige skridt pr. dag for de samme uger som i weeks(). Dagen i dag tæller ikke med. */
function stepWeeks() {
  const now = monday(today());
  return weeks().map((w, i) => {
    const v = Array.from({ length: 7 }, (_, k) => addDays(now, (i - 7) * 7 + k)).filter(d => d < today() && S.steps[d] !== undefined).map(d => S.steps[d]);
    return { no: w.no, n: v.length, steps: v.length ? v.reduce((a, b) => a + b, 0) / v.length : null };
  });
}
function viewTrend() {
  const list = weighIns(), ws = weeks(), any = ws.some(w => w.n), first = list[0], last = list.at(-1);
  charts = {};
  return `<section class="card"><h3>Vægt</h3>
      ${list.length > 1 ? weightChart(list) : last ? `<p class="readout"><strong>${nf(last.kg, 1)} kg</strong> ${nice(last.d, { day: 'numeric', month: 'short' })}</p>` : ''}
      ${list.length > 1 ? `<p>${signed(last.kg - first.kg)} kg siden ${nice(first.d, { day: 'numeric', month: 'long' }).toLowerCase()}.</p>` : ''}
      <p class="muted" style="margin-top:4px">${list.length ? advice(list) : 'Vej dig en gang om ugen, gerne om morgenen, så kan du følge din udvikling her.'}</p>
      <p class="muted">Ændringer fra dag til dag, f.eks. +0,2 kg, er ofte naturlige udsving fra mad og væske. Kig på udviklingen over flere uger.</p>
      <form class="adder" id="weigh" novalidate><input name="kg" inputmode="decimal" aria-label="Vægt i dag i kg" placeholder="Vægt i dag (kg)" autocomplete="off" style="background:var(--bg)"><button class="btn">Gem</button></form><p class="err" role="alert"></p>
      ${list.length ? `<details><summary>Alle vejninger</summary><div class="list">${[...list].reverse().map(w => `<div class="line"><button class="row" data-act="weight" data-day="${w.d}"><span>${nice(w.d, { day: 'numeric', month: 'short', year: 'numeric' })}</span><span class="num">${nf(w.kg, 1)} kg</span></button></div>`).join('')}</div></details>` : ''}</section>
    ${any ? `<section class="card"><h3>Kalorier pr. dag</h3><p class="muted">Gennemsnit uge for uge</p>${weekChart('kcal', ws, 'kcal', 'Gennemsnitlige kalorier pr. dag, uge for uge', [100, 200, 500, 1000, 2000, 5000])}</section>
    <section class="card"><h3>Protein pr. dag</h3><p class="muted">Gennemsnit uge for uge</p>${weekChart('protein', ws, 'g', 'Gennemsnitligt protein pr. dag, uge for uge', [5, 10, 20, 50, 100, 200, 500])}</section>
    <section class="card"><details><summary>Se ugerne som tal</summary><div class="list">${ws.filter(w => w.n).reverse().map(w => `<div class="line"><div class="row"><span>Uge ${w.no}<small>${w.n} ${w.n === 1 ? 'dag' : 'dage'} registreret</small></span><span class="num">${nf(w.kcal)} kcal<small>${nf(w.protein)} g protein</small></span></div></div>`).join('')}</div></details></section>
    <p class="muted">Kun dage, hvor du har registreret mad, tæller med. Dagen i dag kommer med i morgen.</p>` : '<section class="card"><h3>Kalorier og protein</h3><p class="muted" style="margin:4px 0 0">Dit gennemsnit uge for uge kommer her, når du har registreret mad i mindst en hel dag.</p></section>'}`;
}

/* ---------- Løb ---------- */
const clock = sec => { const n = Math.round(sec), h = Math.floor(n / 3600), m = Math.floor(n / 60) % 60, two = v => String(v).padStart(2, '0'); return `${h ? `${h}:${two(m)}` : m}:${two(n % 60)}`; };
const paceOf = o => o.sec / o.km; // sekunder pr. km
const runSum = l => l.length ? { n: l.length, km: l.reduce((a, o) => a + o.km, 0), sec: l.reduce((a, o) => a + o.sec, 0) } : { n: 0, km: 0, sec: 0 };
const runsIn = (from, to) => runSum(S.runs.filter(o => o.d >= from && o.d <= to));
function runWeeks() {
  const now = monday(today()), ws = weeks();
  return ws.map((w, i) => { const from = addDays(now, (i - 7) * 7), t = runsIn(from, addDays(from, 6)); return { no: w.no, n: t.n, runKm: t.n ? t.km : null, dec: 1, one: true, name: `uge ${w.no}, ${t.n} løb` }; });
}
/** Sammenligner de sidste 4 uger med de 4 uger før. */
function runProgress() {
  const t = today(), a = runsIn(addDays(t, -27), t), b = runsIn(addDays(t, -55), addDays(t, -28));
  if (!a.n || !b.n) return 'Når du har løbet i mere end fire uger, kan du se din fremgang her.';
  const km = a.km - b.km, sec = Math.round(paceOf(b) - paceOf(a));
  return `De sidste 4 uger har du løbet ${nf(a.km, 1)} km. Det er ${Math.abs(km) < .05 ? 'det samme som' : `${nf(Math.abs(km), 1)} km ${km > 0 ? 'mere' : 'mindre'} end`} de 4 uger før. Dit tempo er ${sec ? `${Math.abs(sec)} sek. ${sec > 0 ? 'hurtigere' : 'langsommere'} pr. km` : 'det samme'}.`;
}
let runRows = 10;
/** Løbeplanen: 4 uger med 3 ture. S.runDone['uge-tur'] = { d, run }, hvor run er det gemte løb, hvis der er skrevet kilometer. */
function runPlan() {
  const t = today(), { start, weeks } = RUN_PLAN, all = weeks.flatMap((w, i) => w.map((min, k) => ({ id: `${i + 1}-${k + 1}`, week: i + 1, no: k + 1, min }))), next = all.find(o => !S.runDone[o.id]), n = all.filter(o => S.runDone[o.id]).length;
  const short = d => nice(d, { day: 'numeric', month: 'short' });
  return `<section class="card"><div class="slot top" style="margin:0;min-height:0"><h3>Løbeplan</h3><small>${n} af ${all.length} ture</small></div>
    <p class="muted" style="margin:4px 0 0">${!next ? 'Du har gennemført hele planen. Flot!' : `${t < start ? `Starter ${nice(start).toLowerCase()} ` : ''}Næste: uge ${next.week}, tur ${next.no}, ${next.min} min.`}</p><div class="bar"><i style="width:${n / all.length * 100}%"></i></div>
    ${weeks.map((w, i) => { const from = addDays(start, i * 7), now = monday(t) === from; return `<div class="slot top plan-week"><b>Uge ${i + 1}</b><small>${now ? 'denne uge' : `${short(from)} til ${short(addDays(from, 6))}`}</small></div>
    <div class="six three" role="group" aria-label="Uge ${i + 1}">${w.map((min, k) => { const id = `${i + 1}-${k + 1}`, done = !!S.runDone[id]; return `<button data-act="plan-run" data-id="${id}" aria-pressed="${done}" aria-label="Uge ${i + 1}, tur ${k + 1}, ${min} minutter">${done ? '✓ ' : ''}${min} min</button>`; }).join('')}</div>`; }).join('')}
    <p class="muted" style="margin:12px 0 0">Tryk på en tur, når du har løbet den.</p></section>`;
}
function runDay(fd) { const d = String(fd.get('d')); if (!/^\d{4}-\d\d-\d\d$/.test(d) || d > today()) throw new Bad('Vælg en dag, der ikke ligger i fremtiden.'); return d; }
function checkPace(km, sec) { if (sec / km < 120 || sec / km > 1800) throw new Bad('Tjek distance og tid. Tempoet skal være mellem 2 og 30 minutter pr. km.'); }
function viewRun() {
  const t = today(), week = runsIn(monday(t), t), goal = S.runGoal, kg = weighIns().at(-1)?.kg, ws = runWeeks(), list = [...S.runs].reverse().sort((a, b) => b.d.localeCompare(a.d));
  const top = (l, f) => l.reduce((a, o) => a && f(a) >= f(o) ? a : o, null), far = top(list, o => o.km), fast = top(list.filter(o => o.km >= 1), o => -paceOf(o));
  const box = (v, l, o) => `<div><strong>${v}</strong><small>${l}${o ? `, ${nice(o.d, { day: 'numeric', month: 'short' })}` : ''}</small></div>`;
  charts = {};
  return `<header class="hero"><div class="head" style="margin:0"><h1>Løb</h1></div></header>${runPlan()}
    <section class="card"><p class="big"><strong>${nf(week.km, 1)}</strong> ${goal ? `af ${nf(goal, 1)} ` : ''}km denne uge</p>${goal ? `<div class="bar"><i style="width:${Math.min(100, week.km / goal * 100)}%"></i></div>` : ''}
      ${week.n && kg ? `<p class="muted" style="margin:8px 0 12px">Ugens løb har brugt ca. ${nf(Math.round(week.km * kg / 10) * 10)} kcal. Dit dagsmål er ikke ændret, så spis lidt ekstra, hvis du vil tage på.</p>` : ''}
      <button class="btn" style="margin-top:12px" data-act="run">Tilføj et andet løb</button><button class="quiet" style="padding:0" data-act="run-goal">${goal ? 'Ret ugemål' : 'Sæt et ugemål'}</button></section>
    ${list.length ? `<section class="card"><h3>Fremgang</h3><p class="muted" style="margin:4px 0 0">${runProgress()}</p></section>
    <section class="card facts">${box(`${nf(far.km, 1)} km`, 'længste løb', far)}${fast ? box(clock(paceOf(fast)), 'bedste tempo pr. km', fast) : ''}${box(nf(list.length), 'løb i alt')}</section>` : ''}
    ${ws.some(w => w.n) ? `<section class="card"><h3>Uge for uge</h3><p class="muted">Kilometer i alt</p>${weekChart('runKm', ws, 'km', 'Kilometer løbet, uge for uge', [1, 2, 5, 10, 20, 50, 100], goal)}</section>` : ''}
    ${list.length ? `<h2>Dine løb</h2><div class="list">${list.slice(0, runRows).map(o => `<div class="line"><button class="row" data-act="run" data-id="${esc(o.id)}"><span>${nf(o.km, 2)} km<small>${nice(o.d, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</small></span><span class="num">${clock(o.sec)}<small>${clock(paceOf(o))} pr. km</small></span></button></div>`).join('')}</div>${list.length > runRows ? '<button class="btn alt" data-act="runs-more">Vis flere løb</button>' : ''}` : ''}`;
}
function viewMe() {
  if (meSeg === 'set' || meSeg === 'goal') return `<header class="hero"><div class="head"><h1>${meSeg === 'set' ? 'Indstillinger' : 'Dagsmål'}</h1><button class="quiet" data-act="me-seg" data-v="${meSeg === 'set' ? 'trend' : 'set'}">Tilbage</button></div></header>${meSeg === 'set' ? viewSettings() : viewGoal()}`;
  return `<header class="hero"><div class="head"><h1>Udvikling</h1><button class="quiet" data-act="me-seg" data-v="set">Indstillinger</button></div>
    <div class="seg">${[['trend', 'Vægt'], ['steps', 'Skridt'], ['photo', 'Billeder']].map(([v, n]) => `<button data-act="me-seg" data-v="${v}" aria-pressed="${meSeg === v}">${n}</button>`).join('')}</div></header>
    ${{ trend: viewTrend, steps: viewSteps, photo: viewPhotos }[meSeg]()}`;
}
function viewSettings() {
  const c = cooking(), row = (act, name, sub = '', extra = '') => `<div class="line"><button class="row ${extra || 'nav'}" data-act="${act}" data-v="goal"><span>${name}${sub ? `<small>${sub}</small>` : ''}</span></button></div>`;
  return `<h2>Udseende</h2><div class="seg" role="group" aria-label="Udseende">${[['dark', 'Mørk'], ['light', 'Lys'], ['auto', 'Auto']].map(([v, n]) => `<button data-act="theme" data-v="${v}" aria-pressed="${themeNow() === v}">${n}</button>`).join('')}</div>${themeNow() === 'auto' ? '<p class="muted">Følger telefonens lyse og mørke udseende.</p>' : ''}
    <h2>Mad</h2><div class="list">${row('me-seg', 'Dagsmål', S.targets ? facts(S.targets) : 'Ikke sat endnu')}
      ${row('cook-days', 'Madlavning og alarm', c ? `${c.days.map(i => DAYS[i]).join(' og ')} kl. ${c.hour}` : 'Ingen valgt')}${row('notify', 'Notifikationer')}
      ${S.fixed && S.cheap !== 'on' ? row('cheap', 'Skift til den billige plan', 'Spar ca. 110 kr. om ugen') : ''}${S.fixed ? row('tasks', 'Faste gøremål') + row('stop-plan', 'Stop den faste madplan', '', 'danger') : row('use-plan', 'Brug kostplanen', 'Faste måltider, og du vælger selv aftensmaden')}</div>
    <h2>Sikkerhedskopi</h2><p class="muted">Alt ligger kun på denne telefon. ${S.lastBackup ? `Sidste kopi: ${nice(S.lastBackup, { day: 'numeric', month: 'long' }).toLowerCase()}.` : 'Du har ikke gemt en kopi endnu.'}</p>
    <div class="list">${row('export', 'Gem en kopi')}${row('import', 'Hent en kopi ind')}</div><input type="file" id="file" accept=".json,application/json" hidden>`;
}
let compare = [null, null];
function viewPhotos() {
  const ds = [...photos.keys()].sort(), long = { day: 'numeric', month: 'short', year: 'numeric' };
  const near = d => weighIns().filter(w => Math.abs(between(w.d, d)) <= 3).sort((a, b) => Math.abs(between(a.d, d)) - Math.abs(between(b.d, d)))[0];
  if (!photos.has(compare[0])) compare[0] = ds[0];
  if (!photos.has(compare[1])) compare[1] = ds.at(-1);
  const [a, b] = compare, wa = a && near(a), wb = b && near(b);
  return `<section class="card"><h3>${photos.has(today()) ? 'Dagens billede er gemt' : 'Ugens billede'}</h3><p class="muted" style="margin-top:4px">Tag det samme sted, i samme lys og på samme tid, gerne søndag morgen. Billederne bliver på telefonen.</p>
      <button class="btn" data-act="photo">${photos.has(today()) ? 'Tag et nyt i stedet' : 'Tag billede'}</button><input type="file" id="photo" accept="image/*" hidden></section>
    ${ds.length > 1 ? `<section class="card"><h3>Sammenlign</h3><div class="pair">${[a, b].map((d, i) => `<div><img src="${photos.get(d)}" alt="Billede fra ${nice(d, long)}"><select data-compare="${i}" aria-label="${i ? 'Efter' : 'Før'}">${ds.map(o => opt(o, nice(o, long), d)).join('')}</select></div>`).join('')}</div>
      <p style="margin:12px 0 0">${Math.abs(between(a, b))} dage imellem${wa && wb && wa !== wb ? `, ${signed((wb.kg - wa.kg) * (a < b ? 1 : -1))} kg` : ''}.</p></section>` : ds.length ? '<p class="muted">Når du har to billeder, kan du sammenligne dem her. Forskellen er tydeligst med mindst fire uger imellem.</p>' : ''}
    ${ds.length ? `<h2>Alle billeder</h2><div class="shots">${[...ds].reverse().map(d => `<button data-act="photo-show" data-day="${d}"><img src="${photos.get(d)}" alt=""><small>${nice(d, { day: 'numeric', month: 'short' })}</small></button>`).join('')}</div>` : ''}`;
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
      <p class="muted" style="margin:12px 0 0">Det er et skøn for voksne. Vej dig hver uge: Stiger vægten ikke efter 2-3 uger, så læg 200 kcal til.</p></form>`;
}

/* ---------- Ark og beskeder ---------- */
const sheet = $('#sheet');
let onSubmit = null, toastTimer, undo = null;
function open(title, html, submit) {
  $('#sheet-title').textContent = title; $('#sheet-body').innerHTML = html; $('#sheet-error').textContent = '';
  onSubmit = submit || null; $('#sheet-body').oninput = null;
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
function addLog(type, x, amount = 1, plan, slot = guessSlot()) {
  const d = day, e = { id: uid(), name: x.name, amount, g: type === 'food' ? x.portion : null, plan: plan || null, slot, type, ref: x.id, ...unit(type, x) };
  (S.log[d] ||= []).push(e); commit();
  toast(`Tilføjet til ${slot.toLowerCase()}: ${x.name}`, () => { S.log[d] = S.log[d].filter(o => o.id !== e.id); commit(); });
}
/* ---------- Søgning i madlisten ---------- */
const extra = new Map(LIBRARY.map(f => [f.id, f])); // madvarer, der kan vælges, men ikke er brugerens egne endnu
const libFree = () => LIBRARY.filter(f => !food(f.id));
const extraRow = (f, act) => `<div class="line"><button type="button" class="row" data-act="adopt" data-then="${act}" data-type="food" data-id="${esc(f.id)}">${icon(f.name)}<span>${esc(f.name)}<small>Pr. 100 g: ${facts(f)}</small></span></button></div>`;
/** Søgefelt og liste. Egne madvarer vises altid, resten kommer frem, når man søger. */
const finder = (act, rows, top = '') => `<div class="finder" data-act-name="${act}"><input class="search" type="search" aria-label="Søg" placeholder="Søg efter mad, mærke eller stregkode" autocomplete="off" enterkeyhint="search">${top}
    <p class="muted hint">Søg i ${libFree().length} andre madvarer og i rigtige varer på nettet.</p><div class="list own">${rows}</div><div class="more"></div></div>`;
function search(box) {
  const q = $('.search', box).value.trim().toLowerCase(), words = q.split(/\s+/), hit = n => words.every(w => n.toLowerCase().includes(w));
  let own = 0;
  for (const l of box.querySelectorAll('.own [data-name]')) { l.hidden = !hit(l.dataset.name); own += !l.hidden; }
  $('.own', box).hidden = !own; $('.hint', box).hidden = q.length > 1;
  const more = q.length > 1 ? libFree().filter(f => hit(f.name)).sort((a, b) => b.name.toLowerCase().startsWith(q) - a.name.toLowerCase().startsWith(q) || a.name.localeCompare(b.name, 'da')) : [];
  $('.more', box).innerHTML = (more.length ? `<h3>Flere madvarer</h3><div class="list">${more.map(f => extraRow(f, box.dataset.actName)).join('')}</div>` : '')
    + (q.length > 1 && !own && !more.length ? `<p class="empty">Ingen madvarer i appen passer til "${esc(q)}".</p>` : '')
    + (q.length > 1 ? '<div class="web"><button type="button" class="btn" data-act="online">Søg efter varer på nettet</button></div>' : '')
    + (q.length > 1 ? '<button type="button" class="btn alt" data-act="new-food">Opret den selv</button>' : '');
}
/* Rigtige varer fra Open Food Facts. Søger kun, når brugeren beder om det (højst 10 søgninger i minuttet). */
const OFF_FIELDS = 'code,product_name,product_name_da,brands,nutriments,serving_quantity,product_quantity';
async function getJson(url) {
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), 12000);
  try { const r = await fetch(url, { signal: stop.signal }); if (!r.ok && r.status !== 404) throw new Error(r.status); return await r.json(); } finally { clearTimeout(t); }
}
/** Laver et svar om til en madvare. Null, hvis tallene mangler eller ikke giver mening. */
function fromOff(p) {
  const n = p?.nutriments || {}, kcal = Number(n['energy-kcal_100g'] ?? NaN), protein = Number(n.proteins_100g ?? NaN), code = String(p?.code || '').replace(/\D/g, '');
  const title = String(p?.product_name_da || p?.product_name || '').trim();
  if (!code || !title || !(kcal >= 0 && kcal <= 900) || !(protein >= 0 && protein <= 100)) return null;
  const brand = [p.brands || []].flat().join(',').split(',')[0].replace(/^[a-z]{2}:/, '').replace(/-/g, ' ').trim().replace(/(^| )\S/g, c => c.toUpperCase());
  const part = v => v != null && v !== '' && v >= 0 && v <= 100 ? Math.round(v * 10) / 10 : null;
  const size = (v, min) => { const g = Math.round(Number(v)); return g >= min && g <= 5000 ? g : null; };
  const name = (title[0].toUpperCase() + title.slice(1)).slice(0, 80);
  return { id: 'off-' + code, name: brand && !name.toLowerCase().includes(brand.toLowerCase()) ? `${name}, ${brand}` : name,
    kcal: Math.round(kcal * 10) / 10, protein: Math.round(protein * 10) / 10, fat: part(n.fat_100g), carb: part(n.carbohydrates_100g), portion: size(p.serving_quantity, 5) || 100, pack: size(p.product_quantity, 10), price: null, fav: false, piece: null };
}
async function lookUp(q) {
  const code = q.replace(/\s/g, '');
  if (/^\d{8,14}$/.test(code)) { const d = await getJson(`https://world.openfoodfacts.org/api/v2/product/${code}?fields=${OFF_FIELDS}`); return [fromOff(d.product)].filter(Boolean); }
  const words = q.replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\b(AND|OR|NOT)\b/g, ' ').replace(/\s+/g, ' ').trim();
  if (!words) return [];
  const ask = async text => (await getJson('https://search.openfoodfacts.org/search?' + new URLSearchParams({ q: text, langs: 'da,en', page_size: 40, fields: OFF_FIELDS }))).hits || [];
  // Hvert ord må passe på enten varens navn eller mærket, så "rema leverpostej" virker.
  const each = words.replace(/\b(rema) 1000\b/i, '$1').split(' ').map(w => w.length < 3 ? w : `(${w} OR brands:xx\\:${w.toLowerCase()}* OR brands:xx\\:${w[0].toUpperCase() + w.slice(1).toLowerCase()}*)`).join(' ');
  let hits = await ask(`${each} countries:"en:denmark"`);
  if (hits.length < 8) hits = [...hits, ...await ask(words).catch(() => [])];
  const seen = new Set(), out = [];
  for (const f of hits.map(fromOff)) { const k = f && `${f.name}|${f.kcal}`.toLowerCase(); if (f && !seen.has(k) && !seen.has(f.id)) { seen.add(k).add(f.id); out.push(f); } }
  return out.slice(0, 40);
}
async function searchOnline(box) {
  const q = $('.search', box).value.trim(), web = $('.web', box);
  if (!web || q.length < 2) return;
  web.innerHTML = '<p class="empty">Søger...</p>';
  let html;
  try {
    const found = await lookUp(q);
    for (const f of found) extra.set(f.id, f);
    html = found.length ? `<h3>Varer på nettet</h3><div class="list">${found.map(f => extraRow(f, box.dataset.actName)).join('')}</div><p class="muted">Fra <a href="https://world.openfoodfacts.org" target="_blank" rel="noopener">Open Food Facts</a>, hvor alle kan skrive med. Tjek tallene mod pakken.</p>` : '<p class="empty">Ingen varer på nettet passer. Prøv et andet ord.</p>';
  } catch { html = `<p class="empty">${navigator.onLine ? 'Søgningen svarer ikke lige nu. Prøv igen om lidt.' : 'Du har ikke internet lige nu.'}</p><button type="button" class="btn alt" data-act="online">Prøv igen</button>`; }
  if (web.isConnected && $('.search', box).value.trim() === q) web.innerHTML = html;
}
function adopt(id) { if (!food(id) && extra.has(id)) S.foods.push(structuredClone(extra.get(id))); return food(id); }

let pickSlot = null, swapping = null, planSlot = null; // planSlot: måltidet, man trykkede + ved
$('#sheet').addEventListener('close', () => { planSlot = null; });
function picker(act) {
  const list = all().sort((a, b) => (b.x.fav - a.x.fav) || a.x.name.localeCompare(b.x.name, 'da'));
  const custom = act === 'log' || (act === 'swap-to' && swapping.d === day) ? '<button type="button" class="btn alt" style="margin-bottom:10px" data-act="custom">Skriv selv</button>' : '';
  return finder(act, list.map(({ type, x }) => `<div class="line" data-name="${esc(x.name.toLowerCase())}"><button type="button" class="row" data-act="${act}" data-type="${type}" data-id="${esc(x.id)}">${icon(x.name)}<span>${esc(x.name)}<small>${type === 'recipe' ? 'Opskrift' : `${nf(x.portion)} g`} · ${facts(unit(type, x))}</small></span></button></div>`).join(''), custom);
}
function foodForm(f) {
  const n = f || {};
  open(f ? f.name : 'Ny madvare', `${field('name', 'Navn', n.name, '')}
    <div class="two">${field('kcal', 'Kcal pr. 100 g', n.kcal)}${field('protein', 'Protein pr. 100 g', n.protein)}${field('fat', 'Fedt pr. 100 g', n.fat ?? '')}${field('carb', 'Kulhydrat pr. 100 g', n.carb ?? '')}${field('portion', 'Portion (g)', n.portion)}${field('pack', 'Pakke (g)', n.pack ?? '')}</div>
    ${field('price', 'Pris pr. pakke (kr.)', n.price ?? '')}
    <button class="btn">Gem</button>${f ? `<button type="button" class="quiet danger" data-act="del-food" data-id="${esc(f.id)}">Slet madvare</button>` : ''}`, fd => {
    const v = { name: text(fd, 'name', 'Navn'), kcal: need(fd, 'kcal', 'Kcal', 0, 900), protein: need(fd, 'protein', 'Protein', 0, 100), fat: need(fd, 'fat', 'Fedt', 0, 100, true), carb: need(fd, 'carb', 'Kulhydrat', 0, 100, true), portion: need(fd, 'portion', 'Portion', 1, 5000), pack: need(fd, 'pack', 'Pakke', 1, 50000, true), price: need(fd, 'price', 'Pris', 0, 10000, true) };
    if (f) Object.assign(f, v); else S.foods.push({ id: uid(), fav: true, piece: null, ...v });
  });
}
const ingRow = (i = {}) => `<div class="ing"><select name="food" aria-label="Madvare">${[...S.foods].sort((a, b) => a.name.localeCompare(b.name, 'da')).map(f => opt(esc(f.id), esc(f.name), i.food)).join('')}<optgroup label="Flere madvarer">${libFree().sort((a, b) => a.name.localeCompare(b.name, 'da')).map(f => opt(esc(f.id), esc(f.name), i.food)).join('')}</optgroup></select><input name="g" inputmode="decimal" aria-label="Gram" placeholder="gram" value="${i.g ? String(i.g).replace('.', ',') : ''}"><button type="button" data-act="ing-del" aria-label="Fjern ingrediens">×</button></div>`;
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
    for (const i of items) adopt(i.food);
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
  open(x.name, `<label>Måltid<select name="slot">${SLOTS.map(s => opt(s, s, planSlot || (type === 'recipe' && x.portions > 1 ? 'Aftensmad' : 'Morgenmad'))).join('')}</select></label>
    <div class="field">Dage<div class="chips">${DAYS.map((n, i) => { const d = addDays(w, i); return `<label><input type="checkbox" name="day" value="${d}" ${d === planDay ? 'checked' : ''}><span>${n}</span></label>`; }).join('')}</div></div>
    ${field('amount', 'Portioner pr. dag', 1)}<label class="yes"><input type="checkbox" name="repeat">Gentag hver uge</label><button class="btn">Sæt på planen</button>`, fd => {
    const days = fd.getAll('day'), amount = need(fd, 'amount', 'Portioner', .1, 20);
    if (!days.length) throw new Bad('Vælg mindst én dag.');
    for (const d of days) if (fd.get('repeat')) addFixed({ wd: wdOf(d), slot: fd.get('slot'), type, ref: x.id, amount, from: d }); else (S.plan[d] ||= []).push({ id: uid(), slot: fd.get('slot'), type, ref: x.id, amount });
    toast(`${x.name} er sat på planen`);
  });
}
function shopFromPlan() {
  const need = {};
  for (let i = 0; i < 7; i++) {
    const d = addDays(today(), i);
    for (const p of S.plan[d] || []) {
      if ((S.log[d] || []).some(e => e.plan === p.id)) continue;
      if (p.ref === 'hjemme') continue;
      const x = find(p.type, p.ref), parts = p.type === 'food' ? [{ food: x.id, g: x.portion }] : x.items.map(o => ({ food: o.food, g: o.g / x.portions }));
      for (const o of parts) need[o.food] = (need[o.food] || 0) + o.g * p.amount;
    }
  }
  const ids = Object.keys(need);
  if (!ids.length) return toast('Der er intet på planen de næste 7 dage.');
  const old = S.shop.filter(i => i.food);
  S.shop = [...ids.map(id => { const g = Math.round(need[id]), o = old.find(i => i.food === id), done = !!o?.done && o.g >= g; return { id: o && (done || !buyOf(o)) ? o.id : uid(), food: id, name: food(id).name, g, done }; }), ...S.shop.filter(i => !i.food)];
  commit(); toast('Listen er opdateret. Slet det, du har i forvejen.');
}
const dropPlan = (type, id) => { for (const d in S.plan) S.plan[d] = S.plan[d].filter(p => !(p.type === type && p.ref === id)); if (S.fixed) S.fixed.items = S.fixed.items.filter(p => !(p.type === type && p.ref === id)); };

function mealById(id) { const e = (S.log[day] || []).find(e => e.id === id), p = (S.plan[day] || []).find(p => p.id === (e ? e.plan : id)); return { e, p, o: e || p }; }
/** Ændrer mængden. Er måltidet både på planen og spist, følges de to ad. */
function resize(id, amount) {
  const { e, p, o } = mealById(id);
  o.amount = Math.min(10, Math.max(.1, amount));
  if (e && p && p.ref === e.ref) p.amount = e.amount;
}
const acts = {
  close, undo: () => { $('#toast').classList.remove('on'); undo?.(); undo = null; },
  jump: b => showDay(b.dataset.day),
  day: b => showDay(addDays(day, +b.dataset.n)),
  'all-favs': () => { allFavs = !allFavs; render(); },
  log: b => { const slot = sheet.open ? pickSlot : guessSlot(); if (sheet.open) close(); addLog(b.dataset.type, find(b.dataset.type, b.dataset.id), 1, null, slot); },
  eat: b => { const p = S.plan[day].find(p => p.id === b.dataset.id); addLog(p.type, find(p.type, p.ref), p.amount, p.id, p.slot); },
  uneat: b => { S.log[day] = S.log[day].filter(e => e.id !== b.dataset.id); commit(); },
  'pick-log': () => {
    pickSlot = tab === 'today' ? slotNow() : guessSlot(); swapping = null;
    open('Hvad har du spist?', `<label>Måltid<select id="log-slot">${SLOTS.map(n => opt(n, n, pickSlot)).join('')}</select></label>${picker('log')}`);
  },
  /** Favorit: vælg selv mængde og måltid. Et tryk på måltidet gemmer. */
  choose: b => {
    const { type, id } = b.dataset, x = find(type, id), now = guessSlot();
    open(x.name, `<p class="muted">${facts(unit(type, x))} pr. portion</p>
      <div class="field">Portioner<div class="chips">${[.5, 1, 1.5, 2].map(n => `<label><input type="radio" name="amount" value="${n}" ${n === 1 ? 'checked' : ''}><span>${nf(n, 1)}</span></label>`).join('')}</div></div>
      <div class="field">Hvornår har du spist det?</div>${SLOTS.map(n => `<button type="button" class="alt-row pick" data-act="log-to" data-type="${type}" data-id="${esc(id)}" data-slot="${n}">${n}${n === now ? '<small>nu</small>' : ''}</button>`).join('')}
      <button type="button" class="quiet" data-act="plan-this" data-type="${type}" data-id="${esc(id)}">Planlæg den i stedet</button>`);
  },
  'fill-slot': b => {
    const { slot } = b.dataset;
    if (day > today()) { acts['pick-plan']({ dataset: { day } }); planSlot = slot; return; }
    pickSlot = slot; swapping = null;
    open(slot, `<button type="button" class="btn alt" data-act="custom">Skriv selv navn og kalorier</button>${picker('log')}`);
  },
  daily: b => { const { key } = b.dataset, n = +b.dataset.n, d = S.daily[day] ||= {}; d[key] = d[key] === n ? n - 1 : n; commit(); $(`[data-act=daily][data-key=${key}][data-n="${n}"]`)?.focus({ preventScroll: true }); },
  'log-to': b => { const n = +$('#sheet [name=amount]:checked').value; close(); addLog(b.dataset.type, find(b.dataset.type, b.dataset.id), n, null, b.dataset.slot); },
  quick: () => { pickSlot = tab === 'today' ? slotNow() : guessSlot(); swapping = null; acts.custom(); },
  budget: () => open('Madbudget', `${field('budget', 'Hvor meget vil du bruge? (kr.)', S.money.budget ?? '')}<label>Pr.<select name="per">${opt('week', 'Uge (fra mandag)', S.money.per)}${opt('month', 'Måned', S.money.per)}</select></label><button class="btn">Gem</button>`, fd => {
    S.money.budget = need(fd, 'budget', 'Budgettet', 1, 100000); S.money.per = fd.get('per');
  }),
  spend: () => {
    open('Tast et andet køb', `<output id="sum-out" class="sum">0 kr.</output><input name="sum" inputmode="none" autocomplete="off" aria-label="Regnestykke" placeholder="Tast beløbet, f.eks. 25+12,50">
      <div class="keys">${['7', '8', '9', '⌫', '4', '5', '6', '×', '1', '2', '3', '−', '0', ',', '=', '+'].map(k => `<button type="button" data-act="key" data-k="${k}" ${{ '⌫': 'aria-label="Slet"', '×': 'aria-label="Gange"', '−': 'aria-label="Minus"' }[k] || ''} ${/\d|,/.test(k) ? '' : 'class="op"'}>${k}</button>`).join('')}</div>
      <div class="two"><label>Hvor?<input name="note" autocomplete="off" placeholder="F.eks. Netto" maxlength="60"></label><label>Dag<input type="date" name="d" value="${today()}" max="${today()}"></label></div><button class="btn">Træk fra budgettet</button>`, fd => {
      const kr = calc(fd.get('sum')), d = String(fd.get('d'));
      if (!kr || Math.abs(kr) > 100000) throw new Bad('Tast et beløb først.');
      if (!/^\d{4}-\d\d-\d\d$/.test(d) || d > today()) throw new Bad('Vælg en dag, der ikke ligger i fremtiden.');
      S.money.items.push({ id: uid(), d, kr, note: String(fd.get('note')).trim() });
      const left = S.money.budget - spent(periodOf(today()));
      toast(left < 0 ? `Gemt. Du er ${money(-left)} over budgettet.` : `Gemt. Du har ${money(left)} tilbage.`);
    });
  },
  key: b => {
    const i = $('#sheet [name=sum]'), k = b.dataset.k; let v = i.value;
    if (k === '⌫') v = v.slice(0, -1);
    else if (k === '=') { const n = calc(v); if (n !== null) v = String(n).replace('.', ',').replace('-', '−'); }
    else if ('×−+'.includes(k)) v = v ? v.replace(/[×−+*-]$/, '') + k : k === '−' ? k : v;
    else if (k === ',') { const last = v.split(/[×−+*-]/).pop(); if (!last.includes(',')) v += last ? ',' : '0,'; }
    else v += k;
    i.value = v; i.scrollLeft = 9999; $('#sheet-error').textContent = ''; showSum();
  },
  'spend-del': b => {
    const old = S.money.items, { id, day: d } = b.dataset;
    S.money.items = old.filter(i => d ? !(i.shop && i.d === d) : i.id !== id); commit();
    toast('Købet er slettet', () => { S.money.items = old; commit(); });
  },
  'day-key': () => { S.dayKey = S.dayKey === 'protein' ? 'kcal' : 'protein'; commit(); },
  macros: () => { S.macros = !S.macros; commit(); },
  unfold: b => { opened = opened === b.dataset.id ? null : b.dataset.id; swapId = null; render(); },
  size: b => { resize(b.dataset.id, +b.dataset.n); commit(); $(`[data-act=size][data-id="${CSS.escape(b.dataset.id)}"][data-n="${b.dataset.n}"]`)?.focus({ preventScroll: true }); },
  again: b => { const slot = b.dataset.slot; copyLog(S.log[addDays(day, -1)].filter(e => e.slot === slot), slot, `${slot} er gentaget`); },
  top: b => copyLog([topFive()[+b.dataset.i]], slotNow()),
  anyway: () => { anyway = true; render(); },
  idea: b => {
    const [name, items] = SNACKS.find(([n]) => n === b.dataset.name), foods = new Map(foodPool().filter(o => o.type === 'food').map(o => [o.x.id, o.x]));
    copyLog([{ name, amount: 1, g: null, type: null, ref: null, ...sum(Object.entries(items).map(([id, g]) => foodAt(foods.get(id), g))) }], slotNow());
  },
  theme: b => { localStorage['kostapp.theme'] = b.dataset.v; applyTheme(); render(); },
  focus: () => { focus = !focus; render(); scrollTo(0, 0); },
  cheap: () => { useCheap(); if (tab === 'me') { go('plan'); showDay(S.fixed.items[0].from); } },
  'cheap-no': () => { S.cheap = 'no'; commit(); toast('Du finder den under Udvikling → Indstillinger.'); },
  step: b => {
    const id = b.dataset.id, o = mealById(id).o;
    resize(id, Math.max(.25, (Math.round(o.amount * 4) + +b.dataset.n) / 4));
    commit(); $(`[data-act=step][data-id="${CSS.escape(id)}"][data-n="${b.dataset.n}"]`)?.focus({ preventScroll: true });
  },
  custom: () => {
    const p = swapping?.p, slot = p?.slot || pickSlot, d = day;
    open('Hurtig-log', `${field('name', 'Hvad spiste du?', '', '')}<div class="two">${field('kcal', 'Kalorier (kcal)')}${field('protein', 'Protein (g)')}</div><button class="btn">Gem som spist</button>`, fd => {
      (S.log[d] ||= []).push({ id: uid(), name: text(fd, 'name', 'Navn'), kcal: need(fd, 'kcal', 'Kalorier', 0, 6000), protein: need(fd, 'protein', 'Protein', 0, 400), cost: null, fat: null, carb: null, amount: 1, g: null, slot, plan: p?.id || null, type: null, ref: null });
    });
  },
  swap: b => { swapId = swapId === b.dataset.id ? null : b.dataset.id; opened = null; render(); },
  'swap-now': b => {
    const p = S.plan[day].find(p => p.id === b.dataset.id), old = { ...p }, d = day;
    Object.assign(p, { type: 'recipe', ref: b.dataset.ref, amount: +b.dataset.n }); swapId = null; commit();
    toast(`Byttet til ${recipe(p.ref).name}`, () => { const q = S.plan[d].find(q => q.id === old.id); if (q) Object.assign(q, old); commit(); });
  },
  'swap-more': b => { const d = day; swapId = null; swapping = { d, p: S.plan[d].find(p => p.id === b.dataset.id) }; open(`Byt ${find(swapping.p.type, swapping.p.ref).name}`, picker('swap-to')); },
  'swap-to': b => {
    const { d, p } = swapping, old = { ...p }, to = { type: b.dataset.type, ref: b.dataset.id }, was = find(p.type, p.ref).name, wd = wdOf(d);
    const apply = scope => {
      const hit = (t, w) => same(t, old) && (scope === 'all' || w === wd);
      Object.assign(p, to, { amount: 1 });
      if (scope === 'one') return;
      for (const t of S.fixed.items) if (hit(t, t.wd)) Object.assign(t, to, { amount: 1 });
      for (const o in S.plan) if (o > d) for (const q of S.plan[o]) if (q.fixed && hit(q, wdOf(o)) && !eaten(o, q)) Object.assign(q, to, { amount: 1 });
    };
    if (!p.fixed || !S.fixed) { apply('one'); close(); commit(); return; }
    open(find(to.type, to.ref).name, `<p>I stedet for ${esc(was)}.</p><label>Hvornår?<select name="scope">${opt('one', `Kun ${nice(d).toLowerCase()}`)}${opt('day', `Hver ${nice(d, { weekday: 'long' }).toLowerCase()} fra nu af`)}${opt('all', `Alle dage med ${esc(was)} fra nu af`)}</select></label><button class="btn">Byt</button>`, fd => apply(fd.get('scope')));
  },
  'use-plan': () => {
    useKostplan();
    const later = KOSTPLAN.start > today();
    if (tab === 'me' || later) go('plan');
    if (later) day = KOSTPLAN.start;
    commit(); toast(`Kostplanen er lagt ind fra ${nice(S.fixed.items[0].from).toLowerCase()}`);
  },
  'skip-plan': () => { S.planSeen = true; commit(); toast('Du finder kostplanen under Udvikling → Indstillinger.'); },
  'stop-plan': () => {
    if (!confirm('Stop den faste plan? Kommende måltider fra planen og faste gøremål bliver fjernet. Det, du har spist, bliver stående.')) return;
    for (const d in S.plan) if (d >= today()) S.plan[d] = S.plan[d].filter(p => !p.fixed || eaten(d, p));
    S.fixed = null; commit();
  },
  task: b => { const l = S.taskDone[day] || [], id = b.dataset.id; S.taskDone[day] = l.includes(id) ? l.filter(i => i !== id) : [...l, id]; commit(); },
  'open-task': b => { if (b.dataset.go === 'me') meSeg = 'trend'; go(b.dataset.go); },
  tasks: () => open('Faste gøremål', `<div class="list">${[...S.fixed.tasks].sort((a, b) => a.wd - b.wd).map(t => `<div class="line"><div class="row"><span>${esc(t.text)}<small>Hver ${nice(addDays(monday(today()), t.wd), { weekday: 'long' }).toLowerCase()}</small></span></div><button type="button" class="side off" data-act="task-del" data-id="${esc(t.id)}" aria-label="Slet ${esc(t.text)}">×</button></div>`).join('')}</div>
    <h3 style="margin:18px 0 12px">Nyt gøremål</h3>${field('text', 'Hvad skal du?', '', '')}<label>Ugedag<select name="wd">${DAYS.map((_, i) => opt(i, nice(addDays(monday(today()), i), { weekday: 'long' }))).join('')}</select></label><button class="btn">Tilføj</button>`,
    fd => { S.fixed.tasks.push({ id: uid(), wd: +fd.get('wd'), text: text(fd, 'text', 'Teksten'), go: null, from: today() }); }),
  'plan-run': b => {
    const { id } = b.dataset, [week, no] = id.split('-').map(Number), min = RUN_PLAN.weeks[week - 1][no - 1], done = S.runDone[id];
    if (done) {
      const o = S.runs.find(o => o.id === done.run);
      return open(`Uge ${week}, tur ${no}`, `<p>Gennemført ${nice(done.d).toLowerCase()}${o ? `<br>${nf(o.km, 2)} km på ${clock(o.sec)}, ${clock(paceOf(o))} pr. km` : ''}</p><button type="button" class="btn alt" data-act="plan-run-undo" data-id="${id}">Fortryd turen</button>`);
    }
    open(`Uge ${week}, tur ${no}`, `<div class="two">${field('min', 'Minutter', min, 'inputmode="numeric"')}${field('km', 'Kilometer (valgfrit)')}</div><label>Dag<input type="date" name="d" value="${today()}" max="${today()}"></label><button class="btn">Gem som gennemført</button>`, fd => {
      const mins = need(fd, 'min', 'Minutter', 1, 600), km = String(fd.get('km')).trim() ? need(fd, 'km', 'Kilometer', .1, 200) : null, d = runDay(fd);
      let run = null;
      if (km) { const sec = Math.round(mins * 60); checkPace(km, sec); run = uid(); S.runs.push({ id: run, d, km, sec }); }
      S.runDone[id] = { d, run };
      toast(`Uge ${week}, tur ${no} er gennemført`, () => { delete S.runDone[id]; S.runs = S.runs.filter(o => o.id !== run); commit(); });
    });
  },
  'plan-run-undo': b => {
    const { id } = b.dataset, done = S.runDone[id], runs = S.runs;
    delete S.runDone[id]; S.runs = runs.filter(o => o.id !== done.run); close(); commit();
    toast('Turen er fortrudt', () => { S.runDone[id] = done; S.runs = runs; commit(); });
  },
  run: b => {
    const old = S.runs.find(o => o.id === b.dataset.id);
    open(old ? 'Ret løb' : 'Tilføj løb', `${field('km', 'Hvor langt? (km)', old?.km ?? '')}<div class="two">${field('min', 'Minutter', old ? Math.floor(old.sec / 60) : '', 'inputmode="numeric"')}${field('sec', 'Sekunder', old ? old.sec % 60 : '', 'inputmode="numeric" placeholder="0"')}</div><label>Dag<input type="date" name="d" value="${old?.d || today()}" max="${today()}"></label><button class="btn">Gem</button>${old ? `<button type="button" class="quiet danger" data-act="run-del" data-id="${esc(old.id)}">Slet løb</button>` : ''}`, fd => {
      const km = need(fd, 'km', 'Kilometer', .1, 200), min = need(fd, 'min', 'Minutter', 0, 2000), s = String(fd.get('sec')).trim() ? need(fd, 'sec', 'Sekunder', 0, 59) : 0, sec = Math.round(min * 60 + s), d = runDay(fd);
      checkPace(km, sec);
      if (old) Object.assign(old, { km, sec, d }); else S.runs.push({ id: uid(), d, km, sec });
      toast(`${nf(km, 2)} km er gemt, ${clock(sec / km)} pr. km`);
    });
  },
  'run-del': b => { const o = S.runs.find(o => o.id === b.dataset.id); S.runs = S.runs.filter(x => x !== o); close(); commit(); toast('Løbet er slettet', () => { S.runs.push(o); commit(); }); },
  'run-goal': () => open('Ugemål', `${field('km', 'Kilometer pr. uge', S.runGoal ?? '')}<button class="btn">Gem</button><p class="muted" style="margin-top:10px">Lad feltet være tomt, hvis du ikke vil have et mål.</p>`, fd => { S.runGoal = String(fd.get('km')).trim() ? need(fd, 'km', 'Ugemålet', 1, 300) : null; }),
  'runs-more': () => { runRows += 20; render(); },
  'steps-edit': b => {
    const from = b.dataset.day;
    open('Skridt', `<label>Dag<input type="date" name="day" value="${from}" max="${today()}"></label>${field('steps', 'Antal skridt', S.steps[from] ?? '', 'inputmode="numeric"')}${field('goal', 'Dagligt mål', S.stepGoal, 'inputmode="numeric"')}<button class="btn">Gem</button>`, fd => {
      const d = String(fd.get('day'));
      if (!/^\d{4}-\d\d-\d\d$/.test(d) || d > today()) throw new Bad('Vælg en dag, der ikke ligger i fremtiden.');
      const val = name => String(fd.get(name)).trim(), n = readSteps(val('steps')), goal = readSteps(val('goal'));
      if (val('steps') && n === null) throw new Bad('Skriv skridt som et helt tal.');
      if (!(goal >= 500)) throw new Bad('Målet skal være mindst 500 skridt.');
      if (val('steps')) S.steps[d] = n; else if (d === from) delete S.steps[d];
      S.stepGoal = goal;
    });
  },
  'steps-paste': async () => {
    let t;
    try { t = await navigator.clipboard.readText(); } catch { return toast('Appen fik ikke lov at indsætte. Brug Skriv i stedet.'); }
    const n = readSteps(t);
    if (n === null) return toast('Der er ikke kopieret et antal skridt. Kør genvejen først.');
    const d = today(), old = S.steps[d];
    S.steps[d] = n; commit();
    toast(`${nf(n)} skridt er gemt`, () => { if (old === undefined) delete S.steps[d]; else S.steps[d] = old; commit(); });
  },
  'steps-more': () => { stepRows += 60; render(); },
  'steps-file': () => { $('#health').value = ''; $('#health').click(); }, // ellers sker der intet, når samme fil vælges igen
  'steps-export': () => open('Få filen fra Sundhed', `<ol><li>Åbn appen <b>Sundhed</b>.</li><li>Tryk på dit <b>billede eller dine initialer</b> øverst til højre.</li><li>Rul helt ned, og tryk på <b>Eksportér alle sundhedsdata</b>. Det kan tage flere minutter.</li><li>Vælg <b>Arkivér i Filer</b>.</li><li>Kom tilbage hertil, tryk på <b>Vælg fil</b>, og find zip-filen.</li></ol>
    <p class="muted">Filen rummer alle dine sundhedsdata. Kostapp gemmer kun skridt pr. dag. Slet filen i Filer bagefter, og del den ikke.</p>`),
  'steps-help': () => open('Hent dine skridt', `<p>Lav en genvej én gang. Navnene kan være lidt anderledes på din iPhone.</p>
    <ol><li>Åbn appen <b>Genveje</b>, og tryk på <b>+</b>.</li><li>Tilføj handlingen <b>Find sundhedsprøver</b> (Find Health Samples). Vælg typen <b>Skridt</b>, og sæt startdato til <b>i dag</b>.</li><li>Tilføj <b>Beregn statistik</b>, og vælg <b>Sum</b>.</li><li>Tilføj <b>Kopiér til udklipsholder</b>.</li><li>Kald genvejen <b>Mine skridt</b>, kør den, og giv lov til at læse skridt.</li></ol>
    <p>Bagefter kører du genvejen og trykker på <b>Indsæt dagens skridt</b> her i appen. Tjek første gang, at tallet passer med Sundhed.</p>`),
  'cook-days': () => {
    const c = cooking() || { days: [], hour: 16 };
    open('Dage til madlavning', `<div class="field">Dage<div class="chips">${DAYS.map((n, i) => `<label><input type="checkbox" name="wd" value="${i}" ${c.days.includes(i) ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div></div>
      <label>Tidspunkt<select name="hour">${Array.from({ length: 14 }, (_, i) => opt(i + 8, `Kl. ${i + 8}`, c.hour)).join('')}</select></label><button class="btn">Gem</button>`, fd => {
      const days = fd.getAll('wd').map(Number);
      if (!days.length) throw new Bad('Vælg mindst én dag.');
      S.cook = { days, hour: +fd.get('hour') };
      if (S.fixed) {
        const from = S.fixed.items[0]?.from || today(), old = S.fixed.tasks.filter(t => t.text === 'Handl ind');
        if (old.length) S.fixed.tasks = [...S.fixed.tasks.filter(t => t.text !== 'Handl ind'), ...days.map(wd => old.find(t => t.wd === wd) || { id: uid(), wd, text: 'Handl ind', go: 'shop', from })];
      }
      acts['cook-alarm'](); return true;
    });
  },
  notify: () => {
    const c = cooking(), usual = !c || (c.days.join() === '0,3' && c.hour === 16);
    if (!('PushManager' in window && 'Notification' in window && 'serviceWorker' in navigator)) return open('Notifikationer', '<p>Åbn Kostapp fra ikonet på hjemmeskærmen. Virker det stadig ikke, så opdatér din iPhone til iOS 16.4 eller nyere.</p>');
    open('Notifikationer', `<p>Du får en besked på låseskærmen mandag og torsdag kl. 15.45.</p>${usual ? '' : '<p>Dine dage til madlavning er anderledes i appen. Tidspunktet for beskeden skal ændres i koden på GitHub.</p>'}<button type="button" class="btn" data-act="notify-on">Slå notifikationer til</button>`);
  },
  'notify-on': async b => {
    try {
      if (await Notification.requestPermission() !== 'granted') { $('#sheet-error').textContent = 'Der er ikke givet lov. Slå det til i Indstillinger → Notifikationer → Kostapp.'; return; }
      b.textContent = 'Et øjeblik...';
      code = await pushCode();
      open('To trin mere', `<h3>1. Kopiér din kode</h3><p class="muted">Den er hemmelig. Send den ikke til nogen.</p><button type="button" class="btn" data-act="notify-copy">Kopiér kode</button>
        <h3 style="margin-top:20px">2. Gem den på GitHub</h3><p>Skriv <b>MADDAG_KODE</b> i Name, indsæt koden i Secret, og tryk på Add secret.</p><a class="btn" href="https://github.com/simonerup2006/kostapp/settings/secrets/actions/new" target="_blank" rel="noopener">Åbn GitHub</a>
        <h3 style="margin-top:20px">Prøv det</h3><p>Tryk på Run workflow på GitHub. Beskeden kommer efter cirka et minut.</p><a class="btn alt" href="https://github.com/simonerup2006/kostapp/actions/workflows/maddag.yml" target="_blank" rel="noopener">Send en prøvebesked</a>`);
    } catch { b.textContent = 'Prøv igen'; $('#sheet-error').textContent = 'Notifikationer kunne ikke slås til. Tjek internettet, og prøv igen.'; }
  },
  'notify-copy': async b => { try { await navigator.clipboard.writeText(code); b.textContent = 'Kopieret ✓'; } catch { $('#sheet-error').textContent = 'Koden kunne ikke kopieres. Prøv igen.'; } },
  'cook-alarm': () => open('Få en alarm', `<p>Tryk på hver dag, og vælg at tilføje begivenheden i Kalender. Så giver din iPhone besked hver uge.</p>
    ${cooking().days.map(i => `<a class="btn" href="kalender/${i}-${cooking().hour}.ics" target="_blank" rel="noopener">${nice(addDays(monday(today()), i), { weekday: 'long' })} kl. ${cooking().hour}</a>`).join('')}
    <p class="muted" style="margin-top:14px">Skifter du dage senere, skal du selv slette de gamle i Kalender.</p>`),
  'task-del': b => { S.fixed.tasks = S.fixed.tasks.filter(t => t.id !== b.dataset.id); commit(); acts.tasks(); },
  'shop-list': b => {
    const names = S.lists[+b.dataset.i].items;
    // Varer, der ikke er købt endnu eller er købt i dag, bliver stående. Købte varer fra sidste tur starter forfra.
    const keep = S.shop.filter(i => i.food || !names.includes(i.name) || !i.done || buyOf(i)?.d === today());
    S.shop = [...keep, ...names.filter(name => !keep.some(i => !i.food && i.name === name)).map(name => ({ id: uid(), name, done: false }))];
    commit(); toast('Listen er tilføjet. Slet det, du har i forvejen.');
  },
  photo: () => $('#photo').click(),
  'photo-show': b => { const d = b.dataset.day; open(nice(d), `<img class="full" src="${photos.get(d)}" alt="Billede fra ${nice(d)}"><button type="button" class="quiet danger" data-act="photo-del" data-day="${d}">Slet billede</button>`); },
  'photo-del': async b => {
    if (!confirm('Slet billedet? Det kan ikke fortrydes.')) return;
    const d = b.dataset.day;
    try { await photoTx(st => st.delete(d)); photos.delete(d); close(); render(); } catch { toast('Billedet kunne ikke slettes.'); }
  },
  'pick-plan': b => { planDay = b.dataset.day; open('Planlæg et måltid', picker('plan-this')); },
  'plan-this': b => { if (tab !== 'plan') planDay = today(); planForm(b.dataset.type, find(b.dataset.type, b.dataset.id)); },
  'plan-item': b => {
    const d = b.dataset.day, p = S.plan[d].find(p => p.id === b.dataset.id), x = find(p.type, p.ref);
    planDay = d;
    open(x.name, `<label>Måltid<select name="slot">${SLOTS.map(s => opt(s, s, p.slot)).join('')}</select></label>${field('amount', 'Portioner', p.amount)}<button class="btn">Gem</button>
      ${p.type === 'recipe' ? `<button type="button" class="btn alt" data-act="show-recipe" data-id="${esc(x.id)}">Se opskrift</button>` : ''}<button type="button" class="quiet danger" data-act="plan-del" data-day="${d}" data-id="${esc(p.id)}">Fjern fra planen${p.fixed ? ' denne dag' : ''}</button>${p.fixed && S.fixed ? `<button type="button" class="quiet danger" data-act="plan-del-all" data-day="${d}" data-id="${esc(p.id)}">Fjern hver ${nice(d, { weekday: 'long' }).toLowerCase()}</button>` : ''}`,
      fd => { p.amount = need(fd, 'amount', 'Portioner', .1, 20); p.slot = fd.get('slot'); });
  },
  'plan-del': b => { S.plan[b.dataset.day] = S.plan[b.dataset.day].filter(p => p.id !== b.dataset.id); close(); commit(); },
  'plan-del-all': b => {
    const d = b.dataset.day, p = S.plan[d].find(p => p.id === b.dataset.id), wd = wdOf(d);
    S.fixed.items = S.fixed.items.filter(t => !(t.wd === wd && same(t, p)));
    for (const o in S.plan) if (o >= d && wdOf(o) === wd) S.plan[o] = S.plan[o].filter(q => !(q.fixed && same(q, p) && !eaten(o, q)));
    close(); commit();
  },
  entry: b => {
    const e = S.log[day].find(e => e.id === b.dataset.id);
    open(e.name, `${e.g ? field('amount', 'Mængde (g)', Math.round(e.g * e.amount * 10) / 10) : field('amount', 'Portioner', e.amount)}<label>Måltid<select name="slot">${SLOTS.map(n => opt(n, n, e.slot || guessSlot())).join('')}</select></label><button class="btn">Gem</button><button type="button" class="quiet danger" data-act="entry-del" data-id="${esc(e.id)}">Slet</button>`,
      fd => { e.amount = e.g ? need(fd, 'amount', 'Mængden', 1, 10000) / e.g : need(fd, 'amount', 'Portioner', .1, 20); e.slot = fd.get('slot'); });
  },
  'entry-del': b => { S.log[day] = S.log[day].filter(e => e.id !== b.dataset.id); close(); commit(); },
  'shop-plan': shopFromPlan,
  'shop-tick': b => { const i = S.shop.find(i => i.id === b.dataset.id); i.done = !i.done; if (!i.done) setPrice(i, null); commit(); },
  'shop-del': b => {
    const old = S.shop, i = old.find(i => i.id === b.dataset.id), bought = buyOf(i);
    S.shop = old.filter(o => o !== i); setPrice(i, null); commit();
    toast(bought ? `${i.name} er slettet, og ${money(bought.kr)} er lagt tilbage` : `${i.name} er slettet`, () => { S.shop.push(i); if (bought) S.money.items.push(bought); commit(); });
  },
  'shop-clear': () => { S.shop = S.shop.filter(i => !i.done); commit(); },
  seg: b => { seg = b.dataset.v; render(); },
  fav: b => { const x = find(seg, b.dataset.id); x.fav = !x.fav; commit(); },
  online: b => searchOnline(b.closest('.finder')),
  adopt: b => {
    const then = b.dataset.then, id = b.dataset.id, f = extra.get(id);
    open(f.name, `<p>Pr. 100 g: ${facts(f)}</p>${field('portion', 'Hvor meget er en portion for dig? (g)', f.portion)}<button class="btn">${then === 'show-food' ? 'Gem i mine madvarer' : 'Vælg'}</button>`, fd => {
      const g = need(fd, 'portion', 'Portion', 1, 5000);
      adopt(id).portion = g;
      if (then === 'show-food') { toast(`${f.name} er gemt i dine madvarer`); return; }
      acts[then]({ dataset: { type: 'food', id } });
      return sheet.open;
    });
  },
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
    const file = new File([JSON.stringify({ ...S, lastBackup: today(), photos: Object.fromEntries(photos) })], `kostapp-${today()}.json`, { type: 'application/json' });
    if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return done(); } catch (e) { if (e.name === 'AbortError') return; } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    done();
  },
  snooze: () => { S.snooze = today(); commit(); },
  goal: () => { go('me'); meSeg = 'goal'; render(); },
  meals: () => { const d = day; go('plan'); day = d; render(); },
  'me-seg': b => { meSeg = b.dataset.v; stepRows = 14; render(); scrollTo(0, 0); },
  weight: b => {
    const d = b.dataset.day;
    open(nice(d), `${field('kg', 'Vægt (kg)', S.weights[d])}<button class="btn">Gem</button><button type="button" class="quiet danger" data-act="weight-del" data-day="${d}">Slet vejning</button>`, fd => { S.weights[d] = need(fd, 'kg', 'Vægt', 30, 300); });
  },
  'weight-del': b => { delete S.weights[b.dataset.day]; close(); commit(); },
  import: () => { $('#file').value = ''; $('#file').click(); },
};
function showDay(d) {
  const other = monday(d) !== monday(day);
  opened = swapId = null;
  day = d;
  if (other) { fill(monday(d)); commit(); } else render();
}
function go(t) { tab = t; focus = anyway = false; logSlot = null; opened = swapId = null; stepRows = 14; allFavs = false; if (t === 'today' || t === 'plan') day = today(); if (t === 'me' && ['set', 'goal'].includes(meSeg)) meSeg = 'trend'; render(); scrollTo(0, 0); }

document.addEventListener('click', ev => {
  const b = ev.target.closest('[data-act]');
  if (b) return acts[b.dataset.act]?.(b);
  const t = ev.target.closest('#tabs button');
  if (t) go(t.dataset.tab);
  else if (ev.target === sheet) close();
});
document.addEventListener('input', ev => {
  // Skyderen opdaterer tallene uden at tegne siden om, så man kan blive ved med at trække. Der gemmes, når man slipper.
  if (ev.target.matches('.slider')) {
    const id = ev.target.dataset.id, card = ev.target.closest('.meal'), box = document.createElement('div');
    resize(id, +ev.target.value);
    const { e, o } = mealById(id); box.innerHTML = mealCard(o, !!e);
    const fresh = box.querySelectorAll('.live'); card.querySelectorAll('.live').forEach((el, i) => { el.innerHTML = fresh[i].innerHTML; });
  }
  if (ev.target.name === 'sum') showSum();
  // Prisen gemmes, mens man skriver. Kun tallene tegnes om, så tastaturet bliver oppe.
  if (ev.target.dataset.price) {
    const i = S.shop.find(i => i.id === ev.target.dataset.price), v = ev.target.value.trim(), kr = v ? calc(v) : null, bad = !!v && (kr === null || kr < 0 || kr > 100000);
    ev.target.setAttribute('aria-invalid', bad);
    if (bad) return;
    setPrice(i, kr); save();
    const line = ev.target.closest('.line'), box = $('.check', line), open = $('#budget details')?.open;
    line.classList.toggle('done', i.done); box.setAttribute('aria-checked', i.done); $('.tick', box).textContent = i.done ? '✓' : '';
    $('#basket').innerHTML = basket(); $('#budget').innerHTML = budgetCard(); if (open && $('#budget details')) $('#budget details').open = true;
  }
  if (ev.target.matches('.search')) search(ev.target.closest('.finder'));
});
document.addEventListener('pointerdown', pointChart);
document.addEventListener('pointermove', pointChart);
document.addEventListener('keydown', ev => {
  if (ev.key === 'Enter' && ev.target.matches?.('.search')) { ev.preventDefault(); ev.target.blur(); searchOnline(ev.target.closest('.finder')); return; }
  const step = { ArrowLeft: -1, ArrowRight: 1 }[ev.key], svg = step && ev.target.closest?.('svg.chart');
  if (svg) { ev.preventDefault(); pointAt(svg, charts[svg.dataset.chart].at + step); }
});
document.addEventListener('change', async ev => {
  if (ev.target.dataset.price) { const i = S.shop.find(i => i.id === ev.target.dataset.price); if (i) $('.shop-note', ev.target.closest('.line')).textContent = shopNote(i); } // først når man er færdig med at taste
  if (ev.target.matches('.slider')) commit();
  if (ev.target.id === 'slot-now') { logSlot = ev.target.value; render(); }
  if (ev.target.id === 'spread') { S.spread = ev.target.checked; commit(); }
  if (ev.target.id === 'log-slot') pickSlot = ev.target.value;
  if (ev.target.id === 'sort') { sort = ev.target.value; render(); }
  if (ev.target.dataset.compare) { compare[+ev.target.dataset.compare] = ev.target.value; render(); }
  if (ev.target.id === 'photo' && ev.target.files[0]) {
    const d = today();
    try { const u = await shrink(ev.target.files[0]); await photoTx(st => st.put(u, d)); photos.set(d, u); compare[1] = d; render(); toast('Billedet er gemt på telefonen.'); }
    catch { toast('Billedet kunne ikke gemmes. Prøv igen.'); }
  }
  if (ev.target.id === 'health' && ev.target.files[0]) importHealth(ev.target.files[0]);
  if (ev.target.id === 'file' && ev.target.files[0]) {
    try {
      const d = JSON.parse(await ev.target.files[0].text());
      if (!valid(d)) throw 0;
      if (confirm('Erstat alt i appen med kopien?')) {
        const pics = d.photos && typeof d.photos === 'object' ? Object.entries(d.photos).filter(([k, u]) => isPhoto(k, u)) : null; delete d.photos;
        if (pics) { await photoTx(st => { st.clear(); for (const [k, u] of pics) st.put(u, k); }); photos.clear(); for (const [k, u] of pics) photos.set(k, u); }
        S = upgrade(d); blocked = false; linkLog(); fillWeeks(); commit(); toast('Kopien er hentet ind.'); }
    } catch { toast('Filen er ikke en kopi fra Kostapp.'); }
    ev.target.value = '';
  }
});
document.addEventListener('submit', ev => {
  ev.preventDefault();
  const f = ev.target, fd = new FormData(f), err = f.id === 'sheet-form' ? $('#sheet-error') : $('.err', f) || f.nextElementSibling;
  try {
    if (f.id === 'sheet-form') { if (!onSubmit) return; if (!onSubmit(fd)) close(); commit(); }
    if (f.id === 'shop-add') { const name = String(fd.get('name')).trim(); if (name) { S.shop.push({ id: uid(), name, done: false }); commit(); $('#shop-add input').focus(); } }
    if (f.id === 'say') { const t = String(fd.get('say')).trim(); if (t) { saySheet(t); err.textContent = ''; } }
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
  lastToday = today(); fillWeeks(); if (!sheet.open) render();
});

try { localStorage.removeItem('kostapp.test'); } catch {}
linkLog(); fillWeeks();
render();
photosReady.then(() => { if (tab === 'me' && meSeg === 'photo') render(); });
if (blocked) toast('Dine gemte data kan ikke læses. Hent en kopi ind under Udvikling.');
navigator.storage?.persist?.();
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js');
