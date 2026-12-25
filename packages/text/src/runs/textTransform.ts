/**
 * CSS `text-transform` over styled runs: `uppercase`, `lowercase` and
 * `capitalize`, with the source offsets each transformed character came from.
 *
 * Case mapping is not length-preserving — `'ß'.toUpperCase()` is `'SS'` — and
 * every caret, selection and hit-test in the kit addresses the *source* text.
 * So a transform that changes a code point's length reports a
 * {@link RunSourceMap} alongside the text, and layout reads each cell's source
 * span off it instead of counting the characters it drew.
 */

/** The CSS `text-transform` keywords the run model carries. `none` is an
 *  explicit override: a run can turn off a transform it would inherit. */
export type TextTransform = 'none' | 'uppercase' | 'lowercase' | 'capitalize';

/**
 * Where each UTF-16 unit of a transformed run's text came from in its source,
 * as run-relative offsets. `starts[i]` / `ends[i]` bound the source code point
 * that produced output unit `i`, so the two units `ß` uppercases to share one
 * span. A code point the mapping drops joins the span before it: under `tr`,
 * the `i` that `I` and a combining dot lowercase to spans both. One that opens
 * the run has no span before it there, so no unit spans it. `length` is the
 * source run's own length.
 */
export interface RunSourceMap {
  length: number;
  starts: readonly number[];
  ends: readonly number[];
}

/** A run's text after its transform. `srcMap` is present only when some code
 *  point changed length — otherwise output offsets are source offsets. */
export interface TransformedRunText {
  text: string;
  srcMap?: RunSourceMap;
}

/** Title-case mappings that differ from the uppercase one (UnicodeData and
 *  SpecialCasing). Everything absent titlecases as it uppercases, except
 *  Georgian Mkhedruli, whose titlecase is itself (see {@link titlecase}). */
const TITLE: ReadonlyMap<number, string> = new Map<number, string>([
  [0x00df, 'Ss'],
  [0x01c4, 'ǅ'], [0x01c5, 'ǅ'], [0x01c6, 'ǅ'],
  [0x01c7, 'ǈ'], [0x01c8, 'ǈ'], [0x01c9, 'ǈ'],
  [0x01ca, 'ǋ'], [0x01cb, 'ǋ'], [0x01cc, 'ǋ'],
  [0x01f1, 'ǲ'], [0x01f2, 'ǲ'], [0x01f3, 'ǲ'],
  [0x0587, 'Եւ'],
  [0xfb00, 'Ff'], [0xfb01, 'Fi'], [0xfb02, 'Fl'], [0xfb03, 'Ffi'], [0xfb04, 'Ffl'],
  [0xfb05, 'St'], [0xfb06, 'St'],
  [0xfb13, 'Մն'], [0xfb14, 'Մե'], [0xfb15, 'Մի'],
  [0xfb16, 'Վն'], [0xfb17, 'Մխ'],
  [0x1fb3, 'ᾼ'], [0x1fbc, 'ᾼ'],
  [0x1fc3, 'ῌ'], [0x1fcc, 'ῌ'],
  [0x1ff3, 'ῼ'], [0x1ffc, 'ῼ'],
  [0x1fb2, 'Ὰͅ'], [0x1fb4, 'Άͅ'], [0x1fb7, 'ᾼ͂'],
  [0x1fc2, 'Ὴͅ'], [0x1fc4, 'Ήͅ'], [0x1fc7, 'ῌ͂'],
  [0x1ff2, 'Ὼͅ'], [0x1ff4, 'Ώͅ'], [0x1ff7, 'ῼ͂'],
]);

/** `ch` titlecased; `ch` itself where it has no titlecase form to change to. */
function titlecase(ch: string, locale: string): string {
  const cp = ch.codePointAt(0)!;
  // Greek with ypogegrammeni: the titlecase form keeps the iota subscript,
  // where uppercase spells it out as a capital iota.
  if (cp >= 0x1f80 && cp <= 0x1faf) return String.fromCodePoint(cp | 0x8);
  // Georgian Mkhedruli uppercases to Mtavruli but titlecases to itself.
  if ((cp >= 0x10d0 && cp <= 0x10fa) || (cp >= 0x10fd && cp <= 0x10ff)) return ch;
  return TITLE.get(cp) ?? ch.toLocaleUpperCase(locale);
}

/** The root locale: case mapping under it is the locale-independent one. */
const ROOT_LOCALE = 'und';

/**
 * `lang` as a locale case mapping accepts. No tag, an empty one, and a tag
 * `Intl` rejects (which `toLocaleUpperCase` would throw on) all give the root
 * locale `'und'`, never `undefined`, which would select the host's default
 * locale and uppercase `i` to `İ` on a Turkish machine.
 */
export function caseLocale(lang: string | undefined): string {
  if (!lang) return ROOT_LOCALE;
  try {
    return Intl.getCanonicalLocales(lang)[0] ?? ROOT_LOCALE;
  } catch {
    return ROOT_LOCALE;
  }
}

const WORD_FALLBACK = /[\p{L}\p{N}][\p{L}\p{N}\p{M}\p{Pc}'’]*/gu;

/** Source offsets at which a word begins, by the same UAX #29 word boundaries
 *  browsers use for `capitalize`. */
function wordStarts(text: string): Set<number> {
  const out = new Set<number>();
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    const seg = new Intl.Segmenter(undefined, { granularity: 'word' });
    for (const s of seg.segment(text)) if (s.isWordLike) out.add(s.index);
    return out;
  }
  for (const m of text.matchAll(WORD_FALLBACK)) out.add(m.index!);
  return out;
}

/**
 * `whole`, the paragraph `texts` mapped by `map` as one string, cut into the
 * piece each code point produced, in order. A contextual mapping can change a
 * code point's length (final sigma keeps it, but `tr` drops the dot after an
 * `I` and `el` an uppercased accent), so where the code points mapped alone
 * miss `whole`'s length each one's share is read off the mapped prefixes.
 * A dropped code point that opens a run draws nothing in it.
 */
function piecesOf(texts: readonly string[], whole: string, map: (s: string) => string): string[] | null {
  // Code points as each run reads them: a surrogate pair split by a run
  // boundary is two.
  const cps: string[] = [];
  for (const t of texts) for (const ch of t) cps.push(ch);
  return mappedPieces(cps, whole, map);
}

const SPACE = /\s/u;

/**
 * `whole`, the code points `cps` mapped by `map` as one string, cut into the
 * piece each code point produced, or null where they cannot be told apart.
 *
 * The context a case mapping reads never crosses white space, so a paragraph
 * is read word by word and only a word whose length changed pays for prefix
 * mapping; a mapping that does read across is caught and read whole.
 */
export function mappedPieces(cps: readonly string[], whole: string, map: (s: string) => string): string[] | null {
  const words: string[][] = [];
  let word: string[] = [];
  for (const ch of cps) {
    word.push(ch);
    if (SPACE.test(ch)) {
      words.push(word);
      word = [];
    }
  }
  if (word.length > 0) words.push(word);
  const mapped = words.map((w) => map(w.join('')));
  if (mapped.join('') !== whole) return prefixPieces(cps, whole, map);
  const out: string[] = [];
  for (let i = 0; i < words.length; i++) {
    const pieces = prefixPieces(words[i], mapped[i], map);
    if (!pieces) return null;
    for (const p of pieces) out.push(p);
  }
  return out;
}

/** `whole`, the code points `cps` mapped by `map` as one string, cut into
 *  the piece each produced; null when a longer prefix maps shorter. */
function prefixPieces(cps: readonly string[], whole: string, map: (s: string) => string): string[] | null {
  const out: string[] = [];
  let n = 0;
  for (const ch of cps) n += map(ch).length;
  let at = 0;
  if (n === whole.length) {
    for (const ch of cps) {
      const len = map(ch).length;
      out.push(whole.slice(at, at + len));
      at += len;
    }
    return out;
  }
  const text = cps.join('');
  let prefix = 0;
  for (const ch of cps) {
    prefix += ch.length;
    const upto = map(text.slice(0, prefix)).length;
    if (upto < at) return null;
    out.push(whole.slice(at, upto));
    at = upto;
  }
  return at === whole.length ? out : null;
}

/**
 * Apply each run's transform to its text. `texts[i]` is transformed by
 * `transforms[i]`; the runs are read as one paragraph, so final sigma and
 * `capitalize`'s word starts see across run boundaries — a word split by
 * styling still gets one capital.
 *
 * Mappings are JavaScript's `toLocaleUpperCase` / `toLocaleLowerCase` under
 * `langs[i]`, a BCP 47 tag, so `i` uppercases to `İ` under `tr`; absent is
 * the locale-independent mapping, whatever the host's own locale. Both include
 * `ß` → `SS` and final sigma. The paragraph is mapped whole once per locale
 * its runs ask for, and each run takes its characters from its own locale's
 * mapping, so context (final sigma, a dropped dot) holds inside a run and
 * across runs beside it in another language. `capitalize` titlecases the
 * first code point of each word, where it has a titlecase form to change to,
 * and leaves every other character as it was.
 */
export function transformRunTexts(
  texts: readonly string[],
  transforms: readonly TextTransform[],
  langs: readonly (string | undefined)[] = [],
): TransformedRunText[] {
  if (transforms.every((t) => t === 'none')) return texts.map((text) => ({ text }));

  const locales = texts.map((_, i) => caseLocale(langs[i]));
  const full = texts.join('');
  /** The paragraph's per-code-point pieces under one case mapping and locale, null where they cannot be cut. */
  const mapped = new Map<string, string[] | null>();
  const piecesFor = (t: 'uppercase' | 'lowercase', locale: string): string[] | null => {
    const key = `${t} ${locale}`;
    if (!mapped.has(key)) {
      const map = t === 'uppercase'
        ? (s: string) => s.toLocaleUpperCase(locale) : (s: string) => s.toLocaleLowerCase(locale);
      mapped.set(key, piecesOf(texts, map(full), map));
    }
    return mapped.get(key)!;
  };
  const starts = transforms.includes('capitalize') ? wordStarts(full) : null;

  const out: TransformedRunText[] = [];
  let base = 0;
  /** Index of the code point under way in the whole paragraph. */
  let cp = 0;
  for (let i = 0; i < texts.length; i++) {
    const source = texts[i];
    const t = transforms[i] ?? 'none';
    const locale = locales[i];
    const pieces = t === 'uppercase' || t === 'lowercase' ? piecesFor(t, locale) : null;
    let text = '';
    const srcStarts: number[] = [];
    const srcEnds: number[] = [];
    let resized = false;
    let local = 0;
    /** Units the last code point that drew anything produced. */
    let last = 0;
    for (const ch of source) {
      let piece = ch;
      if (t === 'uppercase') {
        piece = pieces ? pieces[cp] : ch.toLocaleUpperCase(locale);
      } else if (t === 'lowercase') {
        piece = pieces ? pieces[cp] : ch.toLocaleLowerCase(locale);
      } else if (t === 'capitalize' && starts!.has(base + local)) {
        piece = titlecase(ch, locale);
      }
      cp++;
      if (piece.length !== ch.length) resized = true;
      text += piece;
      if (piece.length === 0) {
        for (let k = srcEnds.length - last; k < srcEnds.length; k++) srcEnds[k] = local + ch.length;
      } else {
        for (let k = 0; k < piece.length; k++) {
          srcStarts.push(local);
          srcEnds.push(local + ch.length);
        }
        last = piece.length;
      }
      local += ch.length;
    }
    out.push(resized
      ? { text, srcMap: { length: source.length, starts: srcStarts, ends: srcEnds } }
      : { text });
    base += source.length;
  }
  return out;
}
