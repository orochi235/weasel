import { parseSync, type ParseResult } from 'oxc-parser';

export type Lang = 'js' | 'jsx' | 'ts' | 'tsx';

/** The grammar a module id's extension names; anything unrecognized parses as JS. */
export function langOf(id: string): Lang {
  const m = /\.[cm]?([jt])s(x?)$/.exec(id);
  if (!m) return 'js';
  return `${m[1]}s${m[2]}` as Lang;
}

type Parsed = ParseResult | { error: string };

/** `code` as the first of `sourceTypes` and `langs` to parse it cleanly, or the error the first of them gave. */
function parseAs(code: string, id: string, langs: readonly Lang[], sourceTypes: readonly ('module' | 'commonjs' | 'script')[]): Parsed {
  let first: string | undefined;
  for (const sourceType of sourceTypes) {
    for (const lang of langs) {
      const result = parseSync(id, code, { lang, sourceType });
      if (result.errors.length === 0) return result;
      first ??= result.errors[0]!.message;
    }
  }
  return { error: first! };
}

/** The grammars to try for an id whose build names none. JS may hold JSX its build leaves for a later step. */
const guesses = (id: string): readonly Lang[] => (langOf(id) === 'js' ? ['js', 'jsx'] : [langOf(id)]);

/** `code` parsed as an ES or CommonJS module, in `lang` where the build names one, or the first of several to fit, or the first error when it does not parse cleanly. */
export const parseModule = (code: string, id: string, lang?: Lang | readonly Lang[]): Parsed =>
  parseAs(code, id, lang ? [lang].flat() : guesses(id), ['module', 'commonjs']);

/** A bundled chunk parsed as whatever it holds: an ES module, else a script, as a CommonJS or UMD chunk can be. */
export const parseChunk = (code: string, id: string): Parsed => parseAs(code, id, guesses(id), ['module', 'script']);
