'use strict';
// Oversætter almindelig tekst som "2 æg og et stykke rugbrød" til madvarer og gram.
// Det er faste regler og ikke kunstig intelligens, så det virker uden internet, og intet bliver sendt nogen steder.

const NUMBERS = { en: 1, et: 1, én: 1, ét: 1, to: 2, tre: 3, fire: 4, fem: 5, seks: 6, syv: 7, otte: 8, ni: 9, ti: 10, halv: .5, halvt: .5, halvanden: 1.5, halvandet: 1.5, par: 2, '½': .5, '¼': .25, '¾': .75 };
const UNITS = { g: 'g', gr: 'g', gram: 'g', kg: 'kg', kilo: 'kg', ml: 'ml', cl: 'cl', dl: 'dl', deciliter: 'dl', l: 'l', liter: 'l', stk: 'stk', styk: 'stk', stykke: 'stk', stykker: 'stk', skive: 'skive', skiver: 'skive', spsk: 'spsk', spiseske: 'spsk', spiseskeer: 'spsk', spiseskefulde: 'spsk',
  tsk: 'tsk', teske: 'tsk', teskeer: 'tsk', glas: 'glas', kop: 'kop', kopper: 'kop', dåse: 'dåse', dåser: 'dåse', pakke: 'pakke', pakker: 'pakke', portion: 'portion', portioner: 'portion', skål: 'portion', skåle: 'portion', tallerken: 'portion', håndfuld: 'håndfuld', håndfulde: 'håndfuld', scoop: 'scoop', scoops: 'scoop' };
const GRAMS = { g: 1, kg: 1000, ml: 1, cl: 10, dl: 100, l: 1000, spsk: 15, tsk: 5, glas: 250, kop: 200, håndfuld: 30, scoop: 30, skive: 30 };
// Gram for bestemte madvarer. Første match vinder.
const WEIGHTS = [
  [/^rugbrød/, { skive: 50, stk: 50 }], [/franskbrød|toastbrød|fuldkornstoast/, { skive: 30, stk: 30 }], [/^æg$/, { stk: 55 }], [/knækbrød/, { skive: 12, stk: 12 }],
  [/skiveost|(^| )ost$/, { skive: 20, stk: 20 }], [/pålæg|spegepølse|salami|bacon|røget laks/, { skive: 12, stk: 12 }], [/leverpostej/, { skive: 25 }],
  [/havregryn/, { dl: 38, spsk: 6 }], [/müsli/, { dl: 45, spsk: 8 }], [/cornflakes|havrefras/, { dl: 15 }], [/ris, kogte/, { dl: 75, spsk: 15 }], [/pasta, kogt/, { dl: 60 }], [/ris, tørre/, { dl: 85 }], [/^hvedemel/, { dl: 60, spsk: 9 }],
  [/peanutbutter|nutella|mandelsmør|pålægschokolade/, { spsk: 16, tsk: 6 }], [/olie/, { spsk: 12, tsk: 4 }], [/^smør|margarine/, { spsk: 14, tsk: 5 }], [/sukker/, { spsk: 12, tsk: 4 }], [/proteinpulver/, { spsk: 10, dl: 40, scoop: 30 }],
  [/^kartofler/, { stk: 80 }], [/^tomat$/, { stk: 80 }], [/^løg$/, { stk: 100 }], [/^avocado/, { stk: 150 }], [/^frikadelle/, { stk: 60 }],
];
// Det, folk plejer at mene med et kort ord, når maden er spist.
const MEANS = { ris: 'Ris, kogte', pasta: 'Pasta, kogt', spaghetti: 'Pasta, kogt', tomat: 'Tomat', tomater: 'Tomat', ost: 'Danbo, skiveost 45+', brød: 'Franskbrød', mælk: 'Sødmælk', kylling: 'Kyllingebryst', oksekød: 'Hakket oksekød, 8-12 %', hakkebøf: 'Hakket oksekød, 8-12 %', skinke: 'Skinke, pålæg', toast: 'Toastbrød',
  gulerødder: 'Gulerod', kartoffel: 'Kartofler', kaffe: 'Kaffe, sort', øl: 'Øl, pilsner', pizza: 'Pizza, frossen', yoghurt: 'Yoghurt naturel, 3,5 %', skyr: 'Skyr naturel', nødder: 'Blandede nødder', proteinshake: 'Proteindrik', proteinpulver: 'Proteinpulver', bolle: 'Grovbolle', boller: 'Grovbolle', vin: 'Rødvin', juice: 'Appelsinjuice', grøntsager: 'Frosne grøntsager', tun: 'Tun i vand, drænet', makrel: 'Makrel i tomat', æg: 'Æg', smør: 'Smør', saftevand: 'Saftevand', chokolade: 'Mælkechokolade', is: 'Flødeis', pommes: 'Pommes frites, friture', fritter: 'Pommes frites, friture' };
const FILLER = new Set(['af', 'med', 'på', 'jeg', 'har', 'spist', 'spiste', 'fik', 'drak', 'drukket', 'lidt', 'noget', 'stor', 'stort', 'store', 'lille', 'små', 'kogt', 'kogte', 'stegt', 'stegte', 'frisk', 'friske', 'til', 'også', 'i', 'dag', 'cirka', 'ca']);

const stem = w => w.length > 4 ? w.replace(/(erne|ene|en|et|er|e|r)$/, '') : w;
const wordsOf = s => s.toLowerCase().replace(/[^a-zæøåéäöü0-9 ]/g, ' ').split(/\s+/).filter(Boolean);

/** Bedste madvare eller opskrift til et navn. pool = [{ type, x, own }]. */
function bestFood(name, pool) {
  const low = name.toLowerCase().trim(), want = (MEANS[low] || low).toLowerCase(), exact = pool.find(o => o.x.name.toLowerCase() === want);
  if (exact) return exact;
  const q = wordsOf(low).filter(w => !FILLER.has(w)).map(stem);
  if (!q.some(w => w.length > 2)) return null;
  let best = null, top = 0;
  for (const o of pool) {
    const n = wordsOf(o.x.name).map(stem);
    let points = 0, first = false;
    for (const w of q) {
      const i = n.indexOf(w), s = i >= 0 ? 3 : n.some(t => t.startsWith(w)) ? 2 : w.length > 3 && n.some(t => t.includes(w)) ? 1 : 0;
      if (!s) { points = 0; break; }
      points += s; if (n[0] === w || n[0].startsWith(w)) first = true;
    }
    const score = points && points / q.length * 10 + (first ? 4 : 0) + (o.own ? 3 : 0) - n.length * .6;
    if (score > top) { top = score; best = o; }
  }
  return best;
}

/** Giver { found: [{ type, x, n }], missing: [tekst] }. n er gram for madvarer og portioner for opskrifter. */
function readMeal(text, pool) {
  let t = ' ' + text.toLowerCase().replace(/\s+/g, ' ').trim() + ' ';
  // Navne som "Rugbrød med smør og æg" må ikke deles.
  for (const { x } of [...pool].sort((a, b) => b.x.name.length - a.x.name.length)) if (/ (med|og|i|af) /.test(x.name)) { const n = x.name.toLowerCase(); t = t.split(n).join(n.replace(/ /g, '_').replace(/,/g, '~')); }
  const parts = t.replace(/(\d)\s*[.,]\s*(\d)/g, '$1.$2').split(/[,;+&\n]| og | med | samt | plus /).map(p => p.trim()).filter(Boolean), found = [], missing = [];
  for (let part of parts) {
    // "laks 200 g" betyder det samme som "200 g laks"
    const tail = part.match(/^([^\d]+) (\d+(?:\.\d+)?) ?([a-zæøå]+)?$/);
    if (tail && (!tail[3] || UNITS[tail[3]])) part = `${tail[2]} ${tail[3] || ''} ${tail[1]}`.replace(/ +/g, ' ');
    const w = part.replace(/(\d)([a-zæøå½¼¾])/g, '$1 $2').replace(/[.!?](?= |$)/g, '').split(' ').filter(Boolean);
    while (w.length && FILLER.has(w[0])) w.shift();
    let qty = null, unit = null;
    while (w.length) {
      const f = w[0].match(/^(\d+)\/(\d+)$/), v = f && +f[2] ? f[1] / f[2] : /^\d+(\.\d+)?$/.test(w[0]) ? +w[0] : NUMBERS[w[0]];
      if (v === undefined || w.length === 1) break;
      qty = qty === null ? v : v < 1 && qty >= 1 && /^[½¼¾]$/.test(w[0]) ? qty + v : v === .5 || w[0] === 'par' ? (qty === 1 ? v : qty * v) : v; w.shift();
    }
    if (w.length > 1 && UNITS[w[0]]) unit = UNITS[w.shift()];
    const name = w.join(' ').replace(/_/g, ' ').replace(/~/g, ',').replace(/^af /, ''), hit = name && bestFood(name, pool);
    const slice = !hit && name.match(/^(.{2,}?)e?mad(der)?$/), top = slice && (bestFood(slice[1], pool) || bestFood(slice[1] + 'e', pool)), bread = top && pool.find(o => o.x.name === 'Rugbrød');
    if (bread) { found.push({ ...bread, n: Math.round((qty ?? 1) * 50) }, { ...top, n: top.type === 'recipe' ? qty ?? 1 : Math.round((qty ?? 1) * 25) }); continue; }
    if (!hit) { missing.push(part.replace(/_/g, ' ').replace(/~/g, ',')); continue; }
    const { type, x } = hit, k = qty ?? 1;
    if (type === 'recipe') {
      const whole = x.items.reduce((a, i) => a + i.g, 0) / x.portions;
      found.push({ type, x, n: unit && GRAMS[unit] && unit !== 'glas' && unit !== 'skive' ? Math.round(k * GRAMS[unit] / whole * 20) / 20 || .05 : k });
      continue;
    }
    const own = WEIGHTS.find(([re]) => re.test(x.name.toLowerCase()))?.[1] || {}, each = own.stk || x.piece || x.portion;
    const g = !unit ? qty === null ? own.stk || x.portion : k * each : own[unit] ? k * own[unit] : unit === 'stk' ? k * each : unit === 'portion' ? k * x.portion : ['dåse', 'pakke'].includes(unit) ? k * (x.pack || x.portion) : k * GRAMS[unit];
    found.push({ type, x, n: Math.max(1, Math.min(5000, Math.round(g))) });
  }
  return { found, missing };
}
