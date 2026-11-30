// Composants vendus par les marchands (fournitures d'artisanat de Classic) : leur prix est celui du
// marchand, que Battle.net donne pour chaque objet (purchase_price). Battle.net donne aussi un prix
// d'achat pour des objets qu'aucun marchand ne vend (Feuillargent…) : d'où cette liste fermée.
export const VENDOR_REAGENTS: Record<number, string> = {
	// Alchimie, enchantement
	3371: 'Leere Phiole',
	3372: 'Verbleite Phiole',
	8925: 'Kristallphiole',
	18256: 'Magieerfüllte Phiole',
	6217: 'Kupferrute',
	// Couture
	2320: 'Grober Faden',
	2321: 'Feiner Faden',
	4291: 'Seidenfaden',
	8343: 'Schwerer Seidenfaden',
	14341: 'Runenfaden',
	2324: 'Bleiche',
	2325: 'Schwarzer Farbstoff',
	2604: 'Roter Farbstoff',
	2605: 'Grüner Farbstoff',
	4340: 'Grauer Farbstoff',
	4341: 'Gelber Farbstoff',
	4342: 'Lila Farbstoff',
	6260: 'Blauer Farbstoff',
	6261: 'Oranger Farbstoff',
	10290: 'Rosa Farbstoff',
	// Travail du cuir
	4289: 'Salz',
	// Forge, ingénierie
	2880: 'Schwacher Fluxus',
	3466: 'Starker Fluxus',
	3857: 'Kohle',
	4399: 'Holzgriff',
	4400: 'Schwerer Griff',
	10647: 'Ingenieurstinte',
	// Cuisine, feu de camp
	159: 'Erfrischendes Quellwasser',
	1179: 'Eiskalte Milch',
	2596: 'Schlauch mit zwergischem Starkbier',
	2678: 'Milde Gewürze',
	2692: 'Scharfe Gewürze',
	3713: 'Feine Gewürze',
	4470: 'Einfaches Holz'
};
