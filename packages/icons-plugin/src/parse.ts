import { parseSync, type ParseResult } from 'oxc-parser';

type Lang = 'js' | 'jsx' | 'ts' | 'tsx';

/** The grammar a module id's extension names; anything unrecognized parses as JS. */
export function langOf(id: string): Lang {
  const m = /\.[cm]?([jt])s(x?)$/.exec(id);
  if (!m) return 'js';
  return `${m[1]}s${m[2]}` as Lang;
}

/** `code` parsed as an ES module, or the first error when it does not parse cleanly. */
export function parseModule(code: string, id: string): ParseResult | { error: string } {
  const result = parseSync(id, code, { lang: langOf(id), sourceType: 'module' });
  return result.errors.length > 0 ? { error: result.errors[0]!.message } : result;
}

/**
 * A bundled chunk parsed as whatever grammar it holds: an ES module, else a script, as a CommonJS
 * or UMD chunk can be, with JSX allowed in a `.js` chunk a JSX-preserving build writes.
 */
export function parseChunk(code: string, id: string): ParseResult | { error: string } {
  const lang = langOf(id);
  const langs: Lang[] = lang === 'js' ? ['js', 'jsx'] : [lang];
  let first: string | undefined;
  for (const sourceType of ['module', 'script'] as const) {
    for (const l of langs) {
      const result = parseSync(id, code, { lang: l, sourceType });
      if (result.errors.length === 0) return result;
      first ??= result.errors[0]!.message;
    }
  }
  return { error: first! };
}
