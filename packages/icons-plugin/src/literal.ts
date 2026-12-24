const ESCAPE = /\\(?:u\{([0-9a-fA-F]+)\}|u([0-9a-fA-F]{4})|x([0-9a-fA-F]{2})|(\r\n|[^]))/g;
const SINGLE: Record<string, string> = { n: '\n', t: '\t', r: '\r', b: '\b', f: '\f', v: '\v', 0: '\0', '\n': '', '\r': '', '\r\n': '', '\u2028': '', '\u2029': '' };

/** `source` with every escape sequence in it read as the text it spells. */
export const unescape = (source: string) =>
  source.replace(ESCAPE, (all, cp?: string, u?: string, x?: string, c?: string) => {
    if (c !== undefined) return Object.hasOwn(SINGLE, c) ? SINGLE[c]! : c;
    const code = Number.parseInt((cp ?? u ?? x)!, 16);
    return code <= 0x10ffff ? String.fromCodePoint(code) : all;
  });

/** The string a literal in `quote`s with `source` between them spells, or `undefined` for a template with a substitution. */
export const literalValue = (quote: string, source: string): string | undefined =>
  quote === '`' && source.replace(/\\[^]/g, ' ').includes('${') ? undefined : unescape(source);

/** `value` as a JavaScript string literal in `quote`s. A lone surrogate is escaped, since written bare it reaches a bundle's UTF-8 as U+FFFD. */
export const jsString = (value: string, quote: "'" | '"' = "'"): string =>
  quote +
  value.replace(/['"\\\p{Cc}\p{Cs}\u2028\u2029]/gu, (c) => {
    if (c === '\\' || c === quote) return `\\${c}`;
    return c === "'" || c === '"' ? c : `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`;
  }) +
  quote;

const XML_ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

/** A JSX attribute's quoted text as the string it spells: backslashes are plain, and a character is spelled with an entity. HTML's other names, `&eacute;` among them, stay as written. */
export const jsxText = (source: string): string =>
  source.replace(/&(?:#x([0-9a-fA-F]+)|#(\d+)|(\w+));/g, (all, hex?: string, dec?: string, name?: string) => {
    if (name !== undefined) return Object.hasOwn(XML_ENTITIES, name) ? XML_ENTITIES[name]! : all;
    const code = hex === undefined ? Number.parseInt(dec!, 10) : Number.parseInt(hex, 16);
    return code <= 0x10ffff ? String.fromCodePoint(code) : all;
  });
