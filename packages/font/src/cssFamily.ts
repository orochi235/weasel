import { cssString, cssUnescape } from '@weasel-js/registry';

export { cssString, cssUnescape };

/**
 * `family` as it must appear in a CSS `font` shorthand or `font-family`.
 *
 * A generic keyword has to stay bare: quoted, `"sans-serif"` names a font
 * called sans-serif, which no machine has, and the browser falls back to its
 * default serif. A single named family is quoted so a name like `Font 3D`
 * still parses. Anything holding a comma, or opening with a quote, is a CSS
 * family list the caller wrote, and is written again from the names it denotes
 * ({@link familyNamesOf}); a quote inside a name (`Hoefler's Text`) is part of
 * the name and is escaped with it.
 */
export function cssFamilyName(family: string): string {
  if (isFamilyList(family)) return serializeFontFamilies(family);
  return isGenericFamily(family) ? family.trim() : cssString(family);
}

/**
 * A family name as CSS compares it, by Unicode default caseless matching: "Straße" and "STRASSE" are one name. For
 * comparing only. Uppercasing merges the dotless ı with i, which that matching keeps apart.
 */
export function caselessFamily(name: string): string {
  return name.split('ı').map((part) => part.toLowerCase().toUpperCase()).join('ı');
}

/** Whether `family` is a CSS generic keyword (`sans-serif`, `system-ui`, …), which names no font of its own. */
export function isGenericFamily(family: string): boolean {
  return GENERIC_FAMILIES.has(family.trim().toLowerCase());
}

/**
 * The families of the CSS `font-family` list `list`, each as the name it denotes, read as CSS tokenizes it: quotes
 * dropped, escapes resolved, comments dropped, and the CSS whitespace (space, tab, line breaks) between an unquoted
 * name's identifiers read as one space. An escaped space, or any other space character, is part of the name. A comma
 * inside quotes or brackets splits nothing, and an entry that is a function such as `var()`, which only a browser
 * resolves, comes back as written. Empty entries are dropped.
 */
export function fontFamilies(list: string): string[] {
  return familyEntries(list).map(({ name }) => name);
}

/** Writes a CSS family list with names quoted and generic keywords and functions bare. */
export function serializeFontFamilies(list: string): string {
  return familyEntries(list).map(({ name, kind }) =>
    kind === 'function' || (kind === 'identifier' && isGenericFamily(name)) ? name : cssString(name),
  ).join(', ');
}

/**
 * The family names a family string denotes, by the rule {@link cssFamilyName} writes it by: a string holding a comma,
 * or opening with a quote, is a CSS list read by {@link fontFamilies}; any other is one name, as written (a generic
 * keyword trimmed). What a registered family and a font load are compared by.
 */
export function familyNamesOf(family: string): string[] {
  if (isFamilyList(family)) return fontFamilies(family);
  return [isGenericFamily(family) ? family.trim() : family];
}

/** Only named entries, as CSS strings ready to place before a generic fallback. */
export function namedFamilyCss(family: string): string {
  if (!isFamilyList(family)) return isGenericFamily(family) ? '' : cssString(family);
  return familyEntries(family)
    .filter(({ name, kind }) => kind === 'string' || (kind === 'identifier' && !isGenericFamily(name)))
    .map(({ name }) => cssString(name))
    .join(', ');
}

const isFamilyList = (family: string): boolean => family.includes(',') || /^\s*["']/.test(family);

interface FamilyEntry {
  name: string;
  kind: 'string' | 'identifier' | 'function';
}

/** CSS whitespace: what separates tokens. Any other space character is part of a name. */
const isCssSpace = (c: string | undefined): boolean =>
  c === ' ' || c === '\t' || c === '\n' || c === '\r' || c === '\f';
const isHex = (c: string | undefined): boolean => c !== undefined && /^[0-9a-fA-F]$/.test(c);

/** A reader over a family list, one CSS token at a time. */
class FamilyTokens {
  i = 0;
  readonly src: string;
  constructor(src: string) { this.src = src; }

  /** The escape at `i` (a backslash) as the text it denotes, leaving `i` past it. A hex escape takes one trailing
   *  CSS whitespace character with it; an escaped line break denotes nothing. */
  escape(): string {
    const { src } = this;
    this.i++;
    const c = src[this.i];
    if (c === undefined) return '\ufffd';
    if (isHex(c)) {
      let j = this.i;
      while (j < src.length && j < this.i + 6 && isHex(src[j])) j++;
      const cp = parseInt(src.slice(this.i, j), 16);
      if (src[j] === '\r' && src[j + 1] === '\n') j += 2;
      else if (isCssSpace(src[j])) j++;
      this.i = j;
      return cp === 0 || cp > 0x10ffff || (cp >= 0xd800 && cp <= 0xdfff) ? '\ufffd' : String.fromCodePoint(cp);
    }
    if (c === '\r' && src[this.i + 1] === '\n') { this.i += 2; return ''; }
    if (c === '\n' || c === '\r' || c === '\f') { this.i++; return ''; }
    const cp = src.codePointAt(this.i)!;
    this.i += cp > 0xffff ? 2 : 1;
    return String.fromCodePoint(cp);
  }

  /** The quoted string at `i`, unquoted and unescaped, leaving `i` past its closing quote. */
  string(): string {
    const { src } = this;
    const quote = src[this.i++];
    let out = '';
    while (this.i < src.length) {
      const c = src[this.i]!;
      if (c === quote) { this.i++; break; }
      if (c === '\\') out += this.escape();
      else { out += c; this.i++; }
    }
    return out;
  }

  /** Skip a comment at `i`, if one opens there. */
  comment(): boolean {
    if (this.src[this.i] !== '/' || this.src[this.i + 1] !== '*') return false;
    const end = this.src.indexOf('*/', this.i + 2);
    this.i = end < 0 ? this.src.length : end + 2;
    return true;
  }

  /** Skip a bracketed run at `i` (an open paren), strings and nested brackets included. */
  brackets(): void {
    let depth = 0;
    while (this.i < this.src.length) {
      const c = this.src[this.i]!;
      if (c === '"' || c === "'") { this.string(); continue; }
      if (c === '\\') { this.escape(); continue; }
      this.i++;
      if (c === '(') depth++;
      else if (c === ')' && --depth === 0) return;
    }
  }
}

function familyEntries(list: string): FamilyEntry[] {
  const families: FamilyEntry[] = [];
  const t = new FamilyTokens(list);
  while (t.i <= list.length) {
    const entryStart = t.i;
    const parts: string[] = [];
    let kind: FamilyEntry['kind'] = 'identifier';
    let ident: string | null = null;
    const endIdent = (): void => { if (ident !== null) parts.push(ident); ident = null; };
    for (;;) {
      const c = list[t.i];
      if (c === undefined || c === ',') { endIdent(); break; }
      if (t.comment() || isCssSpace(c)) {
        if (isCssSpace(c)) t.i++;
        endIdent();
      } else if (c === '"' || c === "'") {
        endIdent();
        parts.push(t.string());
        if (parts.length === 1) kind = 'string';
      } else if (c === '(') {
        // A function: the entry comes back as written.
        t.brackets();
        kind = 'function';
      } else if (c === '\\') {
        ident = (ident ?? '') + t.escape();
      } else {
        ident = (ident ?? '') + c;
        t.i++;
      }
    }
    if (kind === 'function') {
      const name = list.slice(entryStart, t.i).trim();
      if (name) families.push({ name, kind });
    } else {
      const name = parts.join(' ');
      if (name) families.push({ name, kind: parts.length === 1 ? kind : 'identifier' });
    }
    t.i++;
  }
  return families;
}

const GENERIC_FAMILIES: ReadonlySet<string> = new Set([
  'serif', 'sans-serif', 'monospace', 'cursive', 'fantasy', 'system-ui',
  'ui-serif', 'ui-sans-serif', 'ui-monospace', 'ui-rounded', 'math', 'emoji', 'fangsong',
]);
