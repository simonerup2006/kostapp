// Startdata. Næring er pr. 100 g (rå/tør vare, som den købes). Priser er cirka-priser, som brugeren selv retter.
// [id, navn, kcal, protein, portion i g, pakke i g, pris i kr., favorit, g pr. stk.]
// Fedt pr. 100 g. Kulhydrat regnes ud som resten af energien.
const FAT = { havre: 7, skyr: 0.2, maelk: 3.5, aeg: 9.5, banan: 0.2, rugbrod: 1.5, peanut: 50, hytteost: 4, ost: 25, kylling: 1.5, okse: 10, svin: 10, tun: 1, makrel: 12, linser: 1.5, kidney: 0.6, kikaert: 2.5, ris: 0.8, pasta: 1.8, kartofler: 0.1, gront: 0.4, tomat: 0.2, log: 0.1, kokos: 17, olie: 98, whey: 6, smor: 82, toast: 3.5, nutella: 31, nodder: 54, tomatsovs: 1, hjemme: 8 };
const carbs = (kcal, protein, fat, name = '') => /^(Øl|Rødvin|Spiritus)/.test(name) ? 0 : Math.max(0, Math.round((kcal - 4 * protein - 9 * fat) / .4) / 10);
const START_FOODS = [
  ['havre', 'Havregryn', 370, 13, 80, 1000, 12, 1],
  ['skyr', 'Skyr naturel', 62, 11, 250, 1000, 22, 1],
  ['maelk', 'Sødmælk', 63, 3.4, 250, 1000, 12, 1],
  ['aeg', 'Æg', 137, 12.5, 110, 550, 25, 1, 55],
  ['banan', 'Banan', 90, 1.1, 120, 120, 2.5, 1, 120],
  ['rugbrod', 'Rugbrød', 215, 6, 100, 950, 18, 1],
  ['peanut', 'Peanutbutter', 610, 25, 30, 350, 22, 1],
  ['hytteost', 'Hytteost', 90, 12.5, 150, 450, 18, 0],
  ['ost', 'Revet ost', 330, 26, 30, 200, 20, 0],
  ['kylling', 'Kyllingebryst', 106, 23, 150, 900, 70, 0],
  ['okse', 'Hakket oksekød, 8-12 %', 175, 20, 125, 400, 40, 0],
  ['svin', 'Hakket svinekød, 8-12 %', 165, 20, 125, 400, 30, 0],
  ['tun', 'Tun i vand, drænet', 110, 25, 120, 120, 11, 0],
  ['makrel', 'Makrel i tomat', 190, 11, 60, 125, 12, 0],
  ['linser', 'Røde linser, tørrede', 345, 24, 75, 500, 14, 0],
  ['kidney', 'Kidneybønner, drænet', 110, 7.5, 120, 240, 7, 0],
  ['kikaert', 'Kikærter, drænet', 120, 7, 120, 240, 7, 0],
  ['ris', 'Ris, tørre', 350, 7, 90, 1000, 15, 0],
  ['pasta', 'Pasta, tør', 355, 12, 100, 1000, 14, 0],
  ['kartofler', 'Kartofler', 80, 2, 250, 1000, 12, 0],
  ['gront', 'Frosne grøntsager', 40, 2.5, 150, 900, 18, 0],
  ['tomat', 'Hakkede tomater', 22, 1.2, 200, 400, 6, 0],
  ['log', 'Løg', 40, 1.1, 100, 1000, 10, 0],
  ['kokos', 'Kokosmælk', 170, 1.5, 100, 400, 10, 0],
  ['olie', 'Rapsolie', 885, 0, 10, 1000, 22, 0],
  ['whey', 'Proteinpulver', 385, 76, 30, 1000, 200, 0],
].map(([id, name, kcal, protein, portion, pack, price, fav, piece]) =>
  ({ id, name, kcal, protein, fat: FAT[id], carb: carbs(kcal, protein, FAT[id]), portion, pack, price, fav: !!fav, piece: piece || null }));

const START_RECIPES = [
  ['r-oats', 'Overnight oats', 1, 1, { havre: 80, skyr: 150, maelk: 200, banan: 120, peanut: 20 },
    'Rør havregryn, skyr og mælk sammen i en bøtte.\nStil den i køleskabet natten over.\nTop med banan og peanutbutter.'],
  ['r-shake', 'Havreshake', 1, 1, { maelk: 400, havre: 60, banan: 120, peanut: 30 },
    'Blend det hele, til det er glat.'],
  ['r-chili', 'Chili con carne', 4, 1, { okse: 400, kidney: 480, tomat: 800, log: 200, ris: 360, olie: 15 },
    'Svits hakket løg i olie, og brun kødet.\nTilsæt tomater, bønner, chili, spidskommen og salt.\nLad det simre i 25 minutter.\nServér med kogte ris.'],
  ['r-dahl', 'Linsedahl', 4, 1, { linser: 350, kokos: 400, tomat: 400, log: 200, ris: 360, olie: 15 },
    'Svits hakket løg og karry i olie.\nTilsæt skyllede linser, tomater, kokosmælk og 5 dl vand.\nLad det simre i 20 minutter, og smag til med salt.\nServér med kogte ris.'],
  ['r-kodsovs', 'Pasta med kødsovs', 4, 0, { svin: 400, linser: 100, tomat: 800, log: 200, pasta: 400, olie: 15 },
    'Svits løg, og brun kødet.\nTilsæt linser, tomater og 2 dl vand. Lad det simre i 25 minutter.\nKog pastaen, og vend det sammen.'],
  ['r-kylling', 'Kylling med ris og grønt', 4, 0, { kylling: 600, ris: 400, gront: 600, olie: 30 },
    'Skær kyllingen i tern, og steg den helt igennem i olie.\nTilsæt grøntsagerne, og steg dem varme.\nSmag til med soja, og servér med kogte ris.'],
  ['r-tunpasta', 'Tunpasta', 2, 0, { pasta: 220, tun: 240, tomat: 400, ost: 60, log: 100, olie: 10 },
    'Svits løg i olie, tilsæt tomater, og lad det simre i 10 minutter.\nVend tun og kogt pasta i.\nDrys med ost.'],
  ['r-aegmad', 'Rugbrød med æg og hytteost', 1, 0, { rugbrod: 100, aeg: 110, hytteost: 100 },
    'Kog æggene i 8 minutter.\nFordel hytteost på brødet, og læg æg i skiver på toppen.'],
].map(([id, name, portions, fav, items, steps]) =>
  ({ id, name, portions, fav: !!fav, steps, items: Object.entries(items).map(([food, g]) => ({ food, g })) }));

// Fast kostplan til vægtøgning, ca. 3.200 kcal om dagen. Lægges først ind, når brugeren trykker på knappen i appen.
// Billig udgave: fire faste måltider, ca. 3.250-3.350 kcal med 800 kcal egen aftensmad. Ca. 230 kr. om ugen i varer mod ca. 340 kr. i den oprindelige (uden aftensmad derhjemme).
const BILLIG = {
  recipes: [
    ['b-grod', 'Havregrød med banan og peanutbutter', 1, { havre: 120, maelk: 200, banan: 120, peanut: 30 }, 'Kog havregryn med mælk og ca. 2,5 dl vand i 3-4 minutter.\nRør peanutbutter i, og top med banan.'],
    ['b-pasta', 'Linse-pasta uden kød', 3, { linser: 300, pasta: 300, tomat: 800, log: 200, olie: 30 }, 'Svits hakket løg i olie.\nTilsæt linser, hakkede tomater og ca. 7 dl vand. Lad det simre i 20 minutter, og smag til med salt, peber og oregano.\nKog pastaen, og fordel det hele i 3 bøtter i køleskabet.'],
    ['b-ris', 'Billige ris med linser', 4, { linser: 200, kidney: 240, tomat: 800, ris: 400, log: 200, olie: 45 }, 'Svits hakket løg i olie.\nTilsæt linser, bønner, hakkede tomater og ca. 5 dl vand. Lad det simre i 20 minutter, og smag til med salt og karry.\nKog risene.\nSæt 2 portioner i køleskabet, og frys 2 ned med det samme.'],
    ['b-mad', 'Rugbrød med peanutbutter', 1, { rugbrod: 100, peanut: 30 }, '2 skiver rugbrød med peanutbutter.'],
  ].map(([id, name, portions, items, steps]) => ({ id, name, portions, fav: false, steps, items: Object.entries(items).map(([food, g]) => ({ food, g })) })),
  week: [0, 1, 2, 3, 4, 5, 6].flatMap(wd => [
    ['Morgenmad', 'recipe', 'b-grod'], ['Frokost', 'recipe', wd < 3 ? 'b-pasta' : 'b-ris'], ['Mellemmåltid 1', 'recipe', 'b-mad'],
    ['Mellemmåltid 2', 'recipe', 'k-maelk'],
  ].map(([slot, type, ref]) => ({ wd, slot, type, ref, amount: 1 }))),
  lists: [
    { name: 'Mandag', cost: 200, items: ['1 kg havregryn', '3 L sødmælk', '7 bananer', '1 rugbrød', '2 glas peanutbutter', '500 g røde linser', '1 kg pasta', '2 dåser hakkede tomater', '1 kg løg', 'Rapsolie', 'Proteinpulver (hvis du mangler)'] },
    { name: 'Torsdag', cost: 60, items: ['2 L sødmælk', '1 kg ris', '1 dåse kidneybønner', '2 dåser hakkede tomater'] },
  ],
};
// Løbeplan: minutter for tur 1, 2 og 3 i hver uge. Uge 1 starter på datoen.
const RUN_PLAN = { start: '2027-01-04', weeks: [[20, 20, 20], [20, 25, 25], [25, 25, 30], [30, 30, 30]] };
// Billigste troværdige pris i kr. for hele varen på de faste lister. Bruges kun til en lille note, aldrig i en udregning.
const LOW_PRICE = {
  '30 æg': 30, '1 toastbrød': 7, '1 rugbrød': 9, '2 rugbrød': 18, '2 l sødmælk': 16, '3 l sødmælk': 24, '500 g hakket grisekød (eller 200 g ekstra røde linser)': 8, '1 kg havregryn': 7, '1 kg pasta': 6, '1 kg ris': 8, '1 kg løg': 5, '7 bananer': 8, 'bananer': 5,
  '500 g røde linser': 7, '2 glas tomatsovs': 14, '2 glas peanutbutter': 24, '2 dåser hakkede tomater': 7, '1 dåse kidneybønner': 4, '1 dåse bønner': 4, 'smør': 9, 'ost': 12, 'nutella': 14, 'nødder': 10, 'peanutbutter': 12, 'proteinpulver': 60, 'proteinpulver (hvis du mangler)': 60, 'rapsolie': 12, 'havregryn': 5, 'røde linser': 6, 'ris': 6, 'løg': 4,
};
// Snacks til forslag på I dag: [navn, { madvare: gram }]
const SNACKS = [
  ['Skyr med banan', { skyr: 250, banan: 120 }], ['2 kogte æg', { aeg: 110 }], ['Rugbrød med 2 æg', { rugbrod: 100, aeg: 110 }], ['Rugbrød med tun', { rugbrod: 100, tun: 120 }],
  ['Rugbrød med makrel', { rugbrod: 100, makrel: 125 }], ['Rugbrød med peanutbutter', { rugbrod: 100, peanut: 30 }], ['Havregryn med mælk', { havre: 80, maelk: 250 }], ['Skyr med havregryn', { skyr: 250, havre: 50 }],
  ['Hytteost på rugbrød', { rugbrod: 100, hytteost: 150 }], ['Et glas mælk og en banan', { maelk: 250, banan: 120 }], ['Proteindrik', { maelk: 400, whey: 30 }], ['Proteinpulver i vand', { whey: 30 }], ['En portion skyr', { skyr: 250 }], ['En dåse tun', { tun: 120 }],
  ['Havregrød med peanutbutter', { havre: 100, maelk: 300, peanut: 30 }], ['Et glas mælk', { maelk: 250 }], ['En banan', { banan: 120 }], ['En håndfuld nødder', { nodder: 30 }], ['Stor skyr med havregryn og banan', { skyr: 350, havre: 80, banan: 120 }],
];

const KOSTPLAN = {
  start: '2026-12-28', kcal: 3200, protein: 120,
  foods: [
    ['smor', 'Smør', 740, .6, 10, 200, 20], ['toast', 'Toastbrød', 265, 8, 60, 500, 12], ['nutella', 'Nutella', 540, 6, 30, 350, 28],
    ['nodder', 'Blandede nødder', 610, 18, 30, 200, 25], ['tomatsovs', 'Tomatsovs, glas', 50, 1.5, 200, 400, 12],
    ['hjemme', 'Aftensmad derhjemme', 200, 8, 400, null, null],
  ].map(([id, name, kcal, protein, portion, pack, price]) => ({ id, name, kcal, protein, fat: FAT[id], carb: carbs(kcal, protein, FAT[id]), portion, pack, price, fav: id === 'hjemme', piece: null })),
  recipes: [
    ['k-morgen', 'Rugbrød med smør og æg', 1, { rugbrod: 200, smor: 20, aeg: 165 }, '4 skiver rugbrød med smør og 3 æg.'],
    ['k-pasta', 'Linse-pasta', 3, { svin: 500, linser: 100, tomatsovs: 800, pasta: 300, log: 200 },
      'Steg løg og grisekød. Uden kød: brug i alt 300 g linser og ca. 7 dl vand.\nTilføj linser, tomatsovs og ca. 3 dl vand. Lad det simre, til linserne er møre.\nKog pastaen, og fordel det hele i 3 bøtter i køleskabet.'],
    ['k-ris', 'Ris med linser', 4, { linser: 200, kidney: 240, tomat: 800, ris: 400, log: 200, smor: 56 },
      'Steg løg i 4 spsk smør.\nTilføj linser, bønner, hakkede tomater og ca. 5 dl vand. Lad det simre, til linserne er møre.\nKog risene.\nSæt 2 portioner i køleskabet, og frys 2 ned med det samme.'],
    ['k-toast', 'Toast med Nutella og nødder', 1, { toast: 60, nutella: 30, nodder: 30 }, '2 skiver toast med Nutella og en lille håndfuld nødder.\nBilligere: brug peanutbutter på brødet, og drop Nutella og nødder.'],
    ['k-maelk', 'Proteindrik', 1, { maelk: 500, whey: 30 }, 'Ryst 30 g proteinpulver med en halv liter sødmælk.\nTager du kreatin, kan du røre 3-5 g i.'],
    ['k-nod', 'Nødplan: havregryn, mælk og banan', 1, { havre: 100, maelk: 400, peanut: 32, banan: 120 }, 'Til de dage, hvor der mangler aftensmad.\n100 g havregryn med 4 dl sødmælk, 2 spsk peanutbutter og en banan.'],
  ].map(([id, name, portions, items, steps]) => ({ id, name, portions, fav: id === 'k-nod', steps, items: Object.entries(items).map(([food, g]) => ({ food, g })) })),
  // Ugedag 0 = mandag
  week: [0, 1, 2, 3, 4, 5, 6].flatMap(wd => [
    ['Morgenmad', 'recipe', 'k-morgen'], ['Frokost', 'recipe', wd < 3 ? 'k-pasta' : 'k-ris'], ['Mellemmåltid 1', 'recipe', 'k-toast'],
    ['Mellemmåltid 2', 'recipe', 'k-maelk'],
  ].map(([slot, type, ref]) => ({ wd, slot, type, ref, amount: 1 }))),
  tasks: [[0, 'Handl ind', 'shop'], [3, 'Handl ind', 'shop'], [4, 'Tag lørdagens frokost op af fryseren'],
    [5, 'Tag søndagens frokost op af fryseren'], [6, 'Vej dig, og tag et billede', 'me']],
  lists: [
    { name: 'Mandag', cost: 350, items: ['2 rugbrød', '1 toastbrød', '30 æg', '3 L sødmælk', '500 g hakket grisekød (eller 200 g ekstra røde linser)', '2 glas tomatsovs', '1 kg pasta', 'Ris', 'Røde linser', 'Løg', 'Smør', 'Ost', 'Havregryn', 'Peanutbutter', 'Nutella', 'Nødder', 'Proteinpulver'] },
    { name: 'Torsdag', cost: 100, items: ['2 L sødmælk', 'Bananer', '1 dåse bønner', '2 dåser hakkede tomater'] },
  ],
};
