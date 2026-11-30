// Composants vendus par les marchands (fournitures d'artisanat de Classic) : leur prix est celui du
// marchand, que Battle.net donne pour chaque objet (purchase_price). Battle.net donne aussi un prix
// d'achat pour des objets qu'aucun marchand ne vend (Feuillargent…) : d'où cette liste fermée.
export const VENDOR_REAGENTS: Record<number, string> = {
	// Alchimie, enchantement
	3371: 'Leeres Fläschchen',
	3372: 'Bleifläschchen',
	8925: 'Kristallfläschchen',
	18256: 'Magiedurchtränktes Fläschchen',
	6217: 'Kupferstab',
	// Couture
	2320: 'Grobes Garn',
	2321: 'Feines Garn',
	4291: 'Seidenfaden',
	8343: 'Schwerer Seidenfaden',
	14341: 'Runenfaden',
	2324: 'Bleichmittel',
	2325: 'Schwarzer Farbstoff',
	2604: 'Roter Farbstoff',
	2605: 'Grüner Farbstoff',
	4340: 'Grauer Farbstoff',
	4341: 'Gelber Farbstoff',
	4342: 'Purpurner Farbstoff',
	6260: 'Blauer Farbstoff',
	6261: 'Orangefarbener Farbstoff',
	10290: 'Rosa Farbstoff',
	// Travail du cuir
	4289: 'Salz',
	// Forge, ingénierie
	2880: 'Schwaches Flussmittel',
	3466: 'Starkes Flussmittel',
	3857: 'Kohle',
	4399: 'Holzschaft',
	4400: 'Schwerer Schaft',
	10647: 'Ingenieurstinte',
	// Cuisine, feu de camp
	159: 'Erfrischendes Quellwasser',
	1179: 'Eisgekühlte Milch',
	2596: 'Schlauch mit Zwergenbier',
	2678: 'Milde Gewürze',
	2692: 'Scharfe Gewürze',
	3713: 'Beruhigende Gewürze',
	4470: 'Einfaches Holz'
};
