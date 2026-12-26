import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ui = resolve(dirname(fileURLToPath(import.meta.url)), '../../../ui/src/components');

/** A `@weasel-js/ui` component stylesheet's text, by its path under `components/`. */
export const stylesheet = (path: string): string => readFileSync(resolve(ui, path), 'utf8');

/** Every distinct fallback `css` gives a read of `--wzl-<name>`, whitespace collapsed. Throws, naming the hook and
 *  the read, where one is never closed. */
export function fallbacksOf(css: string, name: string): string[] {
  const out = new Set<string>();
  for (const m of css.matchAll(new RegExp(`var\\(\\s*--wzl-${name}\\s*,`, 'g'))) {
    let depth = 1;
    let i = m.index + m[0].length;
    const from = i;
    for (; i < css.length && depth > 0; i++) depth += css[i] === '(' ? 1 : css[i] === ')' ? -1 : 0;
    if (depth > 0) throw new Error(`fallbacksOf: the read of --wzl-${name} at "${css.slice(m.index, m.index + 60)}" is never closed`);
    out.add(css.slice(from, i - 1).trim().replace(/\s+/g, ' '));
  }
  return [...out];
}
