import { parseSync, type ParseResult } from 'oxc-parser';

export type Lang = 'js' | 'jsx' | 'ts' | 'tsx';

/** The grammar a module id's extension names; anything unrecognized parses as JS. */
export function langOf(id: string): Lang {
  const m = /\.[cm]?([jt])s(x?)$/.exec(id);
  if (!m) return 'js';
  return `${m[1]}s${m[2]}` as Lang;
}

type Parsed = ParseResult | { error: string };

/** Parse a module or chunk in the build's grammar when supplied, or infer it from the file name. */
export function parseModule(code: string, id: string, lang?: Lang | readonly Lang[]): Parsed {
  const inferred = langOf(id);
  const langs = lang ? [lang].flat() : inferred === 'js' ? (['js', 'jsx'] as const) : [inferred];
  let first: string | undefined;
  for (const sourceType of ['module', 'script', 'commonjs'] as const) {
    for (const grammar of langs) {
      const result = parseSync(id, code, { lang: grammar, sourceType });
      if (result.errors.length === 0) return result;
      first ??= result.errors[0]!.message;
    }
  }
  return { error: first! };
}
