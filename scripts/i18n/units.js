// @ts-nocheck (Hilfsskript in JavaScript, nicht Teil der Seite)
// Übersetzung beim Build: findet die Texte (Text-Einheiten) in .ts- und .svelte-Dateien und
// ersetzt sie anhand eines Katalogs (src/i18n/<sprache>.json). Der Quellcode bleibt deutsch.
// Benutzt vom Vite-Plugin (vite.config.ts) und vom Prüfwerkzeug (scripts/i18n/check.js).
import ts from 'typescript';

const SKIP_ATTRS = new Set(['class', 'href', 'src', 'style', 'id', 'name', 'type', 'for', 'rel', 'method', 'action', 'enctype',
  'autocomplete', 'inputmode', 'pattern', 'accept', 'value', 'target', 'lang', 'role', 'width', 'height', 'viewBox', 'd', 'fill',
  'stroke', 'xmlns', 'icon', 'key', 'mode', 'variant', 'size', 'tone', 'kind', 'formaction', 'srcset', 'sizes', 'loading', 'decoding',
  'referrerpolicy', 'crossorigin', 'media', 'charset', 'http-equiv', 'transform', 'points', 'cx', 'cy', 'r', 'x', 'y', 'x1', 'x2', 'y1', 'y2',
  'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'fill-rule', 'clip-rule', 'preserveAspectRatio', 'step', 'min', 'max', 'list',
  'form', 'dir', 'align', 'scope', 'headers', 'colspan', 'rowspan', 'tabindex', 'spellcheck', 'wrap', 'download', 'ping', 'hreflang',
  'glyph', 'game', 'faction', 'color', 'slug', 'field', 'sort', 'data-sveltekit-preload-data', 'data-sveltekit-reload']);

const letters = /[A-Za-zÀ-ÿœŒ]/;
function interesting(s, relaxed) {
  const t = s.trim();
  if (!t || !letters.test(t)) return false;
  if (/^(https?:|\/|\.\/|\.\.\/|#(?!#* )|\$lib|\$app|mailto:|data:)/.test(t)) return false;
  if (!relaxed && /^[a-z0-9_.:\-\/\[\]=*]+$/.test(t)) return false; // keys, identifiers, css, selectors
  if (relaxed && !/[a-zà-ÿ]{2,}/i.test(t)) return false;
  if (/^[A-Z0-9_]+$/.test(t)) return false; // constants like ORIGIN
  if (/^[a-z-]+(\s+[a-z0-9-:\/\[\]._]+)+$/.test(t) && /-/.test(t) && !/[à-ÿ]/.test(t)) return false; // css class lists
  return true;
}

// --- JS/TS string collection via TS AST ---
function collectTs(code, baseOffset, units, fileKind) {
  const sf = ts.createSourceFile('x.ts', code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  function visit(node, parent) {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node) || ts.isImportTypeNode?.(node)) return;
    if (ts.isTaggedTemplateExpression(node)) return;
    if (ts.isLiteralTypeNode(node)) return;
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateExpression(node)) {
      const p = node.parent;
      if (p && (ts.isPropertyAssignment(p) || ts.isPropertySignature(p) || ts.isPropertyDeclaration(p) || ts.isMethodDeclaration(p)) && p.name === node) return;
      if (p && ts.isElementAccessExpression(p) && p.argumentExpression === node) return;
      if (p && ts.isCallExpression(p) && ts.isIdentifier(p.expression) && ['require', 'import'].includes(p.expression.text)) return;
      if (p && ts.isExternalModuleReference?.(p)) return;
      const start = node.getStart(sf), end = node.getEnd();
      const raw = code.slice(start + 1, end - 1);
      if (interesting(raw.replace(/\$\{[^}]*\}/g, ''))) {
        units.push({ start: baseOffset + start + 1, end: baseOffset + end - 1, text: raw, kind: ts.isStringLiteral(node) ? code[start] : '`' });
      }
      if (ts.isTemplateExpression(node)) return; // whole template is one unit
      return;
    }
    ts.forEachChild(node, (c) => visit(c, node));
  }
  visit(sf);
  return sf.parseDiagnostics?.length ?? 0;
}

// Find matching close brace starting at i (code[i] === '{'), JS-aware.
function matchBrace(code, i) {
  let depth = 0;
  for (let j = i; j < code.length; j++) {
    const c = code[j];
    if (c === '\'' || c === '"') { j = skipStr(code, j, c); continue; }
    if (c === '`') { j = skipTpl(code, j); continue; }
    if (c === '{') depth++;
    else if (c === '}') { depth--; if (depth === 0) return j; }
  }
  throw new Error('unbalanced brace at ' + i);
}
function skipStr(code, j, q) { for (let k = j + 1; k < code.length; k++) { if (code[k] === '\\') { k++; continue; } if (code[k] === q) return k; } return code.length; }
function skipTpl(code, j) {
  for (let k = j + 1; k < code.length; k++) {
    if (code[k] === '\\') { k++; continue; }
    if (code[k] === '`') return k;
    if (code[k] === '$' && code[k + 1] === '{') { k = matchBrace(code, k + 1); }
  }
  return code.length;
}

function exprStrings(code, s, e, units) {
  // code[s..e) is expression content inside {}
  let inner = code.slice(s, e);
  let off = s;
  const m = inner.match(/^\s*([#:\/@][a-z]+)\s*/);
  if (m) {
    const kw = m[1];
    if (kw === '#snippet' || kw.startsWith('/') || kw === ':else' && !/^\s*:else\s+if/.test(inner)) {
      if (kw !== ':else') return;
    }
    let rest = inner.slice(m[0].length);
    let restOff = off + m[0].length;
    if (/^:else/.test(kw) && /^if\s/.test(rest)) { restOff += 3; rest = rest.slice(3); }
    if (kw === '#each') { const a = rest.search(/\sas\s/); if (a > 0) rest = rest.slice(0, a); }
    if (kw === '#await') { const a = rest.search(/\s(then|catch)\b/); if (a > 0) rest = rest.slice(0, a); }
    if (kw === '@const') { collectTs('const ' + rest, restOff - 6, units); return; }
    collectTs('(' + rest + '\n)', restOff - 1, units);
    return;
  }
  collectTs('(' + inner + '\n)', off - 1, units);
}

function collectSvelte(code, units) {
  // script blocks
  const scriptRe = /<script\b[^>]*>([\s\S]*?)<\/script>/g;
  const skipRanges = [];
  let m;
  while ((m = scriptRe.exec(code))) {
    const cs = m.index + m[0].indexOf('>') + 1;
    collectTs(m[1], cs, units);
    skipRanges.push([m.index, m.index + m[0].length]);
  }
  const styleRe = /<style\b[^>]*>[\s\S]*?<\/style>/g;
  while ((m = styleRe.exec(code))) skipRanges.push([m.index, m.index + m[0].length]);
  skipRanges.sort((a, b) => a[0] - b[0]);
  let i = 0;
  const n = code.length;
  let textStart = 0;
  const inSkip = (k) => skipRanges.find((r) => k >= r[0] && k < r[1]);
  function flushText(a, b) {
    if (b <= a) return;
    const seg = code.slice(a, b);
    // strip {expr} to decide
    let stripped = '', exprs = [];
    for (let k = 0; k < seg.length; k++) {
      if (seg[k] === '{') { const e = matchBrace(seg, k); exprs.push([k, e]); k = e; stripped += ' '; }
      else stripped += seg[k];
    }
    const hasBlock = exprs.some(([s]) => /^\{\s*[#:\/@]/.test(seg.slice(s, s + 4)));
    if (interesting(stripped, true) && !hasBlock) {
      const lead = seg.match(/^\s*/)[0].length, trail = seg.match(/\s*$/)[0].length;
      units.push({ start: a + lead, end: b - trail, text: seg.slice(lead, seg.length - trail), kind: 'text' });
    } else if (interesting(stripped, true) && hasBlock) {
      // split on block tags: text pieces between blocks become own runs
      let last = 0;
      for (const [s, e] of exprs) {
        const isBlock = /^\{\s*[#:\/@]/.test(seg.slice(s, s + 4));
        if (isBlock) { flushText(a + last, a + s); exprStrings(code, a + s + 1, a + e, units); last = e + 1; }
      }
      flushText(a + last, b);
    } else {
      for (const [s, e] of exprs) exprStrings(code, a + s + 1, a + e, units);
    }
  }
  while (i < n) {
    const sk = inSkip(i);
    if (sk) { flushText(textStart, i); i = sk[1]; textStart = i; continue; }
    if (code.startsWith('<!--', i)) { flushText(textStart, i); i = code.indexOf('-->', i) + 3; textStart = i; continue; }
    if (code[i] === '{') { i = matchBrace(code, i) + 1; continue; }
    if (code[i] === '<' && /[A-Za-z\/!]/.test(code[i + 1] || '')) {
      flushText(textStart, i);
      // parse tag
      let j = i + 1;
      while (j < n && /[^\s>\/]/.test(code[j])) j++;
      while (j < n && code[j] !== '>') {
        if (/\s|\//.test(code[j])) { j++; continue; }
        if (code[j] === '{') { const e = matchBrace(code, j); exprStrings(code, j + 1, e, units); j = e + 1; continue; }
        // attribute name
        let an = j;
        while (j < n && /[^\s=>\/]/.test(code[j])) j++;
        const name = code.slice(an, j);
        if (code[j] === '=') {
          j++;
          const q = code[j];
          if (q === '"' || q === '\'') {
            let k = j + 1;
            const vs = k;
            while (k < n && code[k] !== q) { if (code[k] === '{') k = matchBrace(code, k); k++; }
            const val = code.slice(vs, k);
            const base = name.replace(/^(bind|on|use|transition|in|out|animate|class|style):.*/, '$1');
            if (!SKIP_ATTRS.has(name) && !SKIP_ATTRS.has(base) && !/^(on|bind:|use:|class:|style:|data-)/.test(name)) {
              const stripped = val.replace(/\{[^}]*\}/g, ' ');
              if (interesting(stripped, ['title','placeholder','alt','aria-label','label','hint','help','legend','summary','confirm','description','tooltip','text','heading','emptyText'].includes(name))) units.push({ start: vs, end: k, text: val, kind: 'attr', q });
              else for (let p = 0; p < val.length; p++) if (val[p] === '{') { const e = matchBrace(val, p); exprStrings(code, vs + p + 1, vs + e, units); p = e; }
            } else {
              for (let p = 0; p < val.length; p++) if (val[p] === '{') { const e = matchBrace(val, p); exprStrings(code, vs + p + 1, vs + e, units); p = e; }
            }
            j = k + 1;
          } else if (q === '{') {
            const e = matchBrace(code, j);
            if (!/^(class|style)$/.test(name)) exprStrings(code, j + 1, e, units);
            j = e + 1;
          } else {
            while (j < n && /[^\s>]/.test(code[j])) j++;
          }
        }
      }
      i = j + 1; textStart = i; continue;
    }
    i++;
  }
  flushText(textStart, n);
}


/** Alle Text-Einheiten einer Datei, in Reihenfolge. */
export function collectUnits(code, file) {
	const units = [];
	if (file.endsWith('.svelte')) collectSvelte(code, units);
	else collectTs(code, 0, units);
	return units.sort((a, b) => a.start - b.start);
}

/** Übersetzung einer Einheit: erst die Ausnahmen der Datei, dann der allgemeine Katalog. */
export function lookup(catalog, file, text) {
	const own = catalog.files?.[file];
	if (own && Object.hasOwn(own, text)) return own[text];
	return Object.hasOwn(catalog.strings ?? {}, text) ? catalog.strings[text] : undefined;
}

/** Ausdrücke auf oberster Ebene: ${…} in Template-Strings, {…} in Svelte-Text und -Attributen. */
function expressions(s, dollar) {
	const found = [];
	let rest = '';
	for (let i = 0; i < s.length; i++) {
		const open = dollar ? s[i] === '$' && s[i + 1] === '{' : s[i] === '{';
		if (!open) {
			rest += s[i];
			continue;
		}
		const at = dollar ? i + 1 : i;
		let end;
		try {
			end = matchBrace(s, at);
		} catch {
			return null;
		}
		found.push(s.slice(at + 1, end));
		rest += ' ';
		i = end;
	}
	return { found, rest };
}

/** Erster Bezeichner eines Ausdrucks („k.recipes.length > 1 ? …“ → „k.recipes.length“). */
const root = (e) => e.replace(/^[\s(!]+/, '').match(/^[A-Za-z_$][\w$]*(?:\??\.[A-Za-z_$][\w$]*)*/)?.[0] ?? e.trim();

/**
 * Passt die Übersetzung zur Einheit? Gleiche Variablen in den Ausdrücken (Satzbau und Plural dürfen
 * sich unterscheiden), keine neuen Anführungszeichen außerhalb der Ausdrücke, gleiche HTML-Tags.
 * Gibt den Grund zurück, wenn nicht.
 */
export function incompatible(u, tr) {
	const dollar = u.kind === '`';
	const a = expressions(u.text, dollar);
	const b = expressions(tr, dollar);
	if (!a || !b) return 'Klammern { } unvollständig';
	const roots = (x) => [...new Set(x.found.map(root))].sort().join('|');
	if (roots(a) !== roots(b)) return 'Ausdrücke weichen ab';
	const quote = u.kind === 'attr' ? u.q : u.kind === 'text' || u.kind === '`' ? null : u.kind;
	if (quote && b.rest.includes(quote) && !a.rest.includes(quote)) return `Anführungszeichen ${quote}`;
	if (dollar && b.rest.includes('`')) return 'Backtick';
	const tags = (x) => (x.rest.match(/<[^>]*>/g) || []).sort().join('|');
	if (u.kind === 'text' && tags(a) !== tags(b)) return 'HTML-Tags weichen ab';
	return null;
}

/**
 * Ersetzt die Einheiten einer Datei. Eine unpassende Übersetzung (siehe `incompatible`) wird
 * abgelehnt und in `problems` gemeldet; der deutsche Text bleibt dann stehen.
 */
export function translate(code, file, catalog, problems = []) {
	let units;
	try {
		units = collectUnits(code, file);
	} catch (e) {
		problems.push(`${file}: nicht lesbar (${e.message})`);
		return code;
	}
	let out = code;
	for (const u of units.sort((a, b) => b.start - a.start)) {
		const tr = lookup(catalog, file, u.text);
		if (tr === undefined || tr === null || tr === '' || tr === u.text) continue;
		const why = incompatible(u, tr);
		if (why) {
			problems.push(`${file}: ${why}: „${u.text}“ → „${tr}“`);
			continue;
		}
		out = out.slice(0, u.start) + tr + out.slice(u.end);
	}
	return out;
}
