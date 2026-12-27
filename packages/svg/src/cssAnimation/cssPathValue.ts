/** The path a CSS `d` holds. */
import { cssTokens, isDelim } from '../stylesheets/cssTokens';

const FILL_RULES: ReadonlySet<string> = new Set(['nonzero', 'evenodd']);

/** The path data a CSS `d` value holds: what the string in its `path()` spells, empty for `none`; null for any other shape. */
export function pathDataOfCss(css: string): string | null {
  const [head, ...inside] = [...cssTokens(css)].filter((t) => t.kind !== 'space');
  const name = head?.value.toLowerCase();
  if (head?.kind === 'ident') return name === 'none' && inside.length === 0 ? '' : null;
  if (head?.kind !== 'function' || name !== 'path') return null;
  const ruled = inside[0]?.kind === 'ident' && FILL_RULES.has(inside[0].value.toLowerCase()) && isDelim(inside[1], ',');
  const [data, ...after] = ruled ? inside.slice(2) : inside;
  // A value may end with its `)` left out, which CSS closes for it.
  return data?.kind === 'string' && after.length <= 1 && after.every((t) => isDelim(t, ')')) ? data.value : null;
}
