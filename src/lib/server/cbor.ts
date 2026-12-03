// CBOR-Decoder (RFC 8949), nur lesend. Auctionator speichert seine Preisdatenbank als CBOR in
// einer Lua-Zeichenkette (C_EncodingUtil.SerializeCBOR). Die Datei kommt von einem Spieler:
// Tiefe, Längen und Anzahl der Elemente sind begrenzt, ein Fehler wirft CborError.

export class CborError extends Error {}

export type CborValue = number | string | boolean | null | undefined | Uint8Array | CborValue[] | Map<CborValue, CborValue>;

const MAX_DEPTH = 32;
const utf8 = new TextDecoder('utf-8', { fatal: false });

export function decodeCbor(bytes: Uint8Array): CborValue {
	const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
	let pos = 0;

	const need = (n: number) => {
		if (n < 0 || pos + n > bytes.length) throw new CborError('CBOR: Daten abgeschnitten');
	};

	const length = (info: number): number => {
		if (info < 24) return info;
		if (info === 24) return need(1), view.getUint8(pos++);
		if (info === 25) return need(2), (pos += 2), view.getUint16(pos - 2);
		if (info === 26) return need(4), (pos += 4), view.getUint32(pos - 4);
		if (info === 27) {
			need(8);
			const n = view.getBigUint64(pos);
			pos += 8;
			if (n > BigInt(Number.MAX_SAFE_INTEGER)) throw new CborError('CBOR: Zahl zu groß');
			return Number(n);
		}
		throw new CborError('CBOR: ungültige Länge');
	};

	const chunks = (major: number, info: number): Uint8Array => {
		if (info !== 31) {
			const n = length(info);
			need(n);
			pos += n;
			return bytes.subarray(pos - n, pos);
		}
		// Unbestimmte Länge: Teilstücke bis 0xff.
		const parts: Uint8Array[] = [];
		for (;;) {
			need(1);
			if (bytes[pos] === 0xff) {
				pos++;
				break;
			}
			const head = bytes[pos++];
			if (head >> 5 !== major || (head & 31) === 31) throw new CborError('CBOR: ungültiges Teilstück');
			parts.push(chunks(major, head & 31));
		}
		const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
		let at = 0;
		for (const p of parts) out.set(p, (at += p.length) - p.length);
		return out;
	};

	const item = (depth: number): CborValue => {
		if (depth > MAX_DEPTH) throw new CborError('CBOR: Verschachtelung zu tief');
		need(1);
		const head = bytes[pos++];
		const major = head >> 5;
		const info = head & 31;
		switch (major) {
			case 0:
				return length(info);
			case 1:
				return -1 - length(info);
			case 2:
				return chunks(2, info).slice();
			case 3:
				return utf8.decode(chunks(3, info));
			case 4: {
				const out: CborValue[] = [];
				if (info === 31) {
					while ((need(1), bytes[pos]) !== 0xff) out.push(item(depth + 1));
					pos++;
				} else {
					const n = length(info);
					// Jedes Element braucht mindestens ein Byte: schützt vor riesigen Längenangaben.
					need(n);
					for (let i = 0; i < n; i++) out.push(item(depth + 1));
				}
				return out;
			}
			case 5: {
				const out = new Map<CborValue, CborValue>();
				if (info === 31) {
					while ((need(1), bytes[pos]) !== 0xff) out.set(item(depth + 1), item(depth + 1));
					pos++;
				} else {
					const n = length(info);
					need(n * 2);
					for (let i = 0; i < n; i++) out.set(item(depth + 1), item(depth + 1));
				}
				return out;
			}
			case 6:
				// Tag: ignoriert, nur der Inhalt zählt.
				length(info);
				return item(depth + 1);
			default:
				if (info === 20) return false;
				if (info === 21) return true;
				if (info === 22) return null;
				if (info === 23) return undefined;
				if (info === 25) {
					need(2);
					pos += 2;
					return half(view.getUint16(pos - 2));
				}
				if (info === 26) return need(4), (pos += 4), view.getFloat32(pos - 4);
				if (info === 27) return need(8), (pos += 8), view.getFloat64(pos - 8);
				if (info < 24) return undefined;
				throw new CborError('CBOR: unbekannter Wert');
		}
	};

	const value = item(0);
	if (pos !== bytes.length) throw new CborError('CBOR: Daten hinter dem Ende');
	return value;
}

function half(h: number) {
	const exp = (h >> 10) & 0x1f;
	const mant = h & 0x3ff;
	const sign = h & 0x8000 ? -1 : 1;
	if (exp === 0) return sign * 2 ** -14 * (mant / 1024);
	if (exp === 31) return mant ? NaN : sign * Infinity;
	return sign * 2 ** (exp - 15) * (1 + mant / 1024);
}
