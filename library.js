// Søgbar madliste. Næring er skøn pr. 100 g spiselig vare: navn|kcal|protein|fedt|portion i g.
// En madvare kopieres først til brugerens egne madvarer, når den bliver valgt.
const LIBRARY = `
Letmælk|47|3.5|1.5|250
Minimælk|38|3.6|0.5|250
Skummetmælk|35|3.7|0.1|250
Kakaomælk|62|3.5|1.6|250
Kærnemælk|38|3.7|0.5|250
Havredrik|46|1|1.5|250
Sojadrik|40|3.3|1.8|250
Yoghurt naturel, 3,5 %|65|3.8|3.5|200
Græsk yoghurt, 10 %|125|5|10|150
Græsk yoghurt, 2 %|73|8.5|2|150
Frugtyoghurt|85|3.5|2.5|150
Skyr med frugt|75|9|0.2|200
A38|60|3.7|3.5|200
Ymer|70|6|3.5|200
Koldskål|75|3.2|2|250
Piskefløde, 38 %|360|2|38|50
Madlavningsfløde, 15 %|160|3|15|50
Creme fraiche, 18 %|190|2.7|18|50
Creme fraiche, 38 %|365|2.1|38|50
Flødeost|250|5.5|24|30
Danbo, skiveost 45+|345|25|27|25
Mozzarella|255|18|20|60
Feta|265|15|22|40
Parmesan|400|36|28|15
Cheddar|405|25|33.5|30
Brie|335|19|28.5|30
Halloumi|320|22|25.5|80
Kvark, mager|65|12|0.2|150
Risengrød|115|3.5|3|300
Kylling, hele lår med skind|215|17|16|200
Kylling, hakket|140|19|7|125
Grillet kylling|215|25|12.5|150
Kyllingenuggets|250|14|14|120
Kalkunbryst|108|24|1.2|150
Kalkun, pålæg|105|20|2|40
Andebryst|230|18|17|150
Oksemørbrad|130|22|4.5|150
Oksefilet / entrecote|190|21|11.5|200
Oksetyksteg|125|22|4|150
Hakket oksekød, 14-18 %|220|18|16|125
Hakket oksekød, 4-7 %|135|21|5.5|125
Roastbeef, pålæg|120|22|3|40
Flæskesteg med svær|290|21|23|150
Svinemørbrad|110|22|2.5|150
Svinekotelet|180|21|10.5|150
Nakkekotelet|230|18|17|150
Medisterpølse|290|13|24|125
Frikadelle|215|14|14.5|100
Hamburgerryg|115|19|4|80
Skinke, pålæg|105|19|2.5|40
Bacon|330|14|30|40
Leverpostej|270|10|23|30
Spegepølse|450|15|43|20
Salami|430|18|39|20
Rullepølse|260|16|22|30
Pølse, wiener|260|12|23|100
Rød pølse|255|11|22.5|100
Kødboller|230|14|16|120
Lammekød|230|18|17|150
Laks|205|20|14|125
Røget laks|180|22|10|50
Torsk|80|18|0.7|150
Rødspætte|85|17|1.6|150
Panerede fiskefileter|215|13|11|125
Fiskefrikadelle|175|11|10|100
Fiskepinde|200|12|8.5|120
Tun i olie, drænet|195|26|10|100
Torskerogn, dåse|100|12|3|60
Rejer|80|18|0.8|75
Sild, marineret|210|11|12|60
Makrel, røget|300|19|25|80
Sardiner i olie|210|23|13|60
Æggehvide|50|11|0.2|100
Tofu|130|14|8|125
Falafel|290|10|16|120
Plantefars|180|17|8.5|125
Hummus|250|7|18|40
Grønne linser, tørrede|335|24|1.5|75
Sorte bønner, drænet|115|8|0.6|120
Hvide bønner i tomatsauce|85|4.5|0.4|200
Edamamebønner|125|11|5|100
Grønne ærter|80|5.5|0.5|100
Kikærtepasta, tør|345|20|6|100
Franskbrød|260|8.5|2.5|60
Grovbolle|255|9|3.5|70
Burgerbolle|275|9|4.5|60
Pitabrød|260|9|1.2|65
Tortilla / wrap|305|8|7|60
Fladbrød|280|8.5|3|60
Ciabatta|260|8.5|2|80
Bagel|265|10|1.5|85
Knækbrød|350|10|3|24
Croissant|400|7.5|21|60
Baguette|265|9|1.5|80
Fuldkornstoast|245|10|3.5|60
Fuldkornspasta, tør|345|13.5|2.5|100
Pasta, kogt|155|5.5|0.9|200
Ris, kogte|130|2.7|0.3|200
Fuldkornsris, tørre|355|7.5|2.8|90
Bulgur, tør|345|12|1.5|80
Couscous, tør|360|12.5|1.5|80
Quinoa, tør|365|14|6|80
Nudler, tørre|350|11|2|80
Instantnudler|455|9.5|18|80
Perlebyg, tør|345|10|1.5|80
Müsli|375|10|7|60
Müsli, ristet|440|9|16|60
Cornflakes|375|7.5|0.9|40
Havrefras|380|10|5|40
Hvedemel|345|10|1.2|100
Hørfrø|515|20|40|10
Chiafrø|460|19|31|15
Bagekartofler|85|2|0.1|250
Søde kartofler|85|1.6|0.1|200
Kartoffelmos|100|2|4|250
Pommes frites, ovn|180|2.7|6|150
Pommes frites, friture|300|3.5|15|150
Flødekartofler|140|3.5|8|250
Gulerod|36|0.8|0.2|100
Broccoli|34|3|0.4|150
Blomkål|25|2|0.3|150
Spinat|23|2.8|0.4|100
Agurk|12|0.7|0.1|100
Tomat|20|0.8|0.2|100
Peberfrugt|28|1|0.3|100
Salat, grøn|15|1.2|0.2|60
Hvidkål|27|1.3|0.1|100
Spidskål|25|1.6|0.2|100
Rødkål, syltet|65|1|0.2|100
Champignon|24|2.8|0.3|100
Squash|18|1.3|0.2|150
Aubergine|24|1|0.2|150
Majs, dåse|85|2.8|1.2|80
Asparges|20|2.2|0.1|100
Avocado|180|1.9|17|75
Oliven|150|1|15|30
Rødbede, syltet|60|1|0.1|60
Æble|52|0.3|0.2|130
Pære|56|0.4|0.1|140
Appelsin|47|0.9|0.1|150
Clementin|45|0.8|0.2|80
Vindruer|69|0.7|0.2|100
Jordbær|35|0.7|0.3|125
Blåbær|50|0.7|0.3|100
Hindbær|45|1.2|0.6|100
Mango|62|0.7|0.4|150
Ananas|52|0.5|0.1|120
Kiwi|58|1.1|0.5|75
Vandmelon|30|0.6|0.2|200
Fersken|42|0.9|0.2|130
Rosiner|300|3|0.5|30
Dadler, tørrede|285|2.3|0.4|30
Abrikoser, tørrede|240|3.4|0.5|30
Mandler|600|21|50|30
Hasselnødder|645|14|61|30
Valnødder|670|15|65|30
Cashewnødder|580|18|45|30
Peanuts, saltede|605|26|50|30
Pistacienødder|575|21|45|30
Solsikkekerner|600|21|51|15
Græskarkerner|570|30|49|15
Mandelsmør|620|21|55|30
Olivenolie|885|0|98|10
Margarine|640|0.2|71|10
Mayonnaise|720|1|79|15
Remoulade|400|0.8|36|20
Ketchup|105|1.2|0.2|20
Sennep|120|6|6|10
Pesto, grøn|480|5|48|25
Dressing, creme fraiche|180|2|16|30
Sojasauce|65|8|0|10
Honning|325|0.4|0|15
Marmelade|230|0.4|0.2|20
Sukker|400|0|0|10
Pålægschokolade|540|6|32|15
Mælkechokolade|540|7.5|31|25
Mørk chokolade, 70 %|580|8|43|25
Chips|530|6|33|50
Popcorn, saltede|500|9|26|40
Vingummi|335|5|0.1|50
Lakrids|340|4|0.5|50
Flødeis|205|3.5|11|100
Sodavandsis|85|0.1|0|80
Småkager|490|5.5|23|40
Wienerbrød|410|5.5|23|90
Kanelsnegl|380|6|17|90
Pandekage|200|6.5|8|80
Æbleskive|230|6|8|40
Chokoladekage|400|5|20|80
Muffin|390|5.5|19|80
Proteinbar|360|33|11|55
Müslibar|430|7|15|30
Proteinpudding|75|10|1.5|200
Færdig proteindrik|60|7.5|0.5|330
Vægtøgningspulver (gainer)|385|20|5|100
Pizza, frossen|250|11|10|350
Pizza, pizzeria|265|11|10|450
Burger|250|13|12|220
Cheeseburger|265|14|13|200
Durum med kebab|215|11|10|350
Shawarma i pita|220|12|9|300
Hotdog|260|9|14|150
Lasagne|140|8|7|350
Spaghetti bolognese|130|7|4|400
Pasta carbonara|200|9|9|350
Boller i karry med ris|130|6|5|400
Biksemad med spejlæg|150|7.5|8|350
Tarteletter med høns i asparges|180|8|10|250
Hakkebøf med bløde løg og kartofler|135|8.5|7|450
Stegt flæsk med persillesovs og kartofler|215|7.5|15|450
Gule ærter|95|6.5|3|400
Tomatsuppe|50|1.3|1.8|300
Kyllingesuppe|50|4|1.5|350
Sushi, blandet|150|6|3.5|300
Butter chicken med ris|155|8|6|400
Kylling i karry med ris|140|8|4.5|400
Wok med kylling og nudler|130|8|4|400
Omelet|155|11|11.5|200
Røræg|165|11|12.5|150
Tærte med skinke og ost|255|10|17|200
Kartoffelsalat|140|1.8|7.5|150
Pastasalat med kylling|160|8|6|300
Forårsrulle|215|6|10|100
Cola|42|0|0|330
Saftevand|35|0|0|250
Appelsinjuice|44|0.7|0.2|200
Æblejuice|46|0.1|0.1|200
Energidrik|45|0|0|250
Øl, pilsner|40|0.4|0|330
Rødvin|83|0.1|0|150
Kaffe, sort|2|0.2|0|200
Caffe latte|45|2.8|1.8|300
Varm kakao|85|3.5|3|250
Spiritus, 40 %|225|0|0|30
`.trim().split('\n').map(l => {
  const [name, kcal, protein, fat, portion] = l.split('|');
  return { id: 'lib-' + name.toLowerCase().replace(/[^a-zæøå0-9]+/g, '-'), name, kcal: +kcal, protein: +protein, fat: +fat, carb: carbs(+kcal, +protein, +fat, name), portion: +portion, pack: null, price: null, fav: false, piece: null };
});
