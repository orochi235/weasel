/**
 * Numeric text takes its face from one place: `.numeric` in
 * `@weasel-js/theme/numeric.module.css`. A rule restating the pair drifts from
 * it, and `tabular-nums` on its own aligns nothing in Oswald, which has no
 * tabular figures. So this fails on:
 *
 *   - `tabular-nums` or a read of `--wzl-font-numeric` anywhere but that module —
 *     a stylesheet composes it (`composes: numeric from …`), Less mixes it in
 *     (`.numeric();`), and TSX puts its class on the element;
 *   - a rule that takes the helper and also sets `font`, `font-family` or
 *     `font-variant-numeric`. A composed class is declared before the rule that
 *     composes it, so any of those in the same rule quietly replaces it.
 *
 * A file that parses CSS (`READS_CSS`) may name the word `tabular-nums`, which it
 * reads from a document and sets on nothing; the rest still holds there.
 */

import { readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { blocks, lineAt, stripComments, walk } from './lib/cssBlocks.ts';
import { cli } from './lib/help.mjs';

export interface Offender {
  readonly file: string;
  readonly line: number;
  readonly text: string;
  readonly why: string;
}

const HOME = 'packages/theme/src/numeric.module.css';
const TAKES_HELPER = /^composes:\s*numeric\s+from\s|^\.numeric\(\)$/;
const FONT_PROP = /^(font|font-family|font-variant-numeric)\s*:/;
/** A read, not a definition: a theme or a font switcher may still declare the token. */
const TOKEN_READ = /var\(\s*--wzl-font-numeric\b/;
const STRAY = new RegExp(`tabular-nums|${TOKEN_READ.source}`);
/** Parsers of CSS, whose keyword tables list every value a property takes. */
const READS_CSS: ReadonlySet<string> = new Set(['packages/svg/src/properties/propertyText.ts']);

export function styleOffenders(path: string, source: string): Offender[] {
  if (path === HOME) return [];
  const clean = stripComments(source);
  const out: Offender[] = [];
  for (const { decls } of blocks(clean)) {
    const helper = decls.some((d) => TAKES_HELPER.test(d.text));
    for (const d of decls) {
      const at = { file: path, line: lineAt(clean, d.index), text: d.text };
      if (STRAY.test(d.text)) out.push({ ...at, why: 'compose .numeric from @weasel-js/theme/numeric.module.css instead' });
      else if (helper && FONT_PROP.test(d.text)) out.push({ ...at, why: 'replaces the numeric face this rule composes' });
    }
  }
  return out;
}

export function scriptOffenders(path: string, source: string): Offender[] {
  const clean = stripComments(source);
  const stray = READS_CSS.has(path) ? TOKEN_READ : STRAY;
  const out: Offender[] = [];
  clean.split('\n').forEach((line, i) => {
    if (/fontVariantNumeric/.test(line) || stray.test(line))
      out.push({ file: path, line: i + 1, text: line.trim(), why: "put the numeric module's class on the element instead" });
  });
  return out;
}

if (process.argv[1]?.endsWith('check-numeric.ts')) {
  cli(import.meta.url, {
    summary: 'Fails on numeric type (`tabular-nums`, `--wzl-font-numeric`) set anywhere but `@weasel-js/theme/numeric.module.css`, and on a rule that composes it and then overrides its face.',
  });
  const root = join(import.meta.dirname, '..');
  const files = [...walk(join(root, 'packages')), ...walk(join(root, 'apps'))].map((p) => relative(root, p));
  const bad = files.flatMap((p) => {
    const source = readFileSync(join(root, p), 'utf8');
    return /\.(css|less)$/.test(p) ? styleOffenders(p, source) : scriptOffenders(p, source);
  });
  for (const o of bad) console.error(`${o.file}:${o.line}  ${o.why}  ${o.text}`);
  console.log(`${files.length} files, ${bad.length} numeric-type offender(s)`);
  process.exit(bad.length === 0 ? 0 : 1);
}
