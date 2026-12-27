/** The path a CSS `d` holds. */
import { pathFromD } from '@weasel-js/geom';
import { cssTokens, isDelim } from '../stylesheets/cssTokens';

const FILL_RULES: ReadonlySet<string> = new Set(['nonzero', 'evenodd']);

/** Whether `data` is path data to its end. The `d` attribute draws up to an error, where CSS drops the declaration. */
function isPathData(data: string): boolean {
  let whole = true;
  pathFromD(data, () => { whole = false; });
  return whole;
}

/** The path data a CSS `d` value holds: what the string in its `path()` spells, empty for `none`; null for any other shape, and for data with an error in it. */
export function pathDataOfCss(css: string): string | null {
  const [head, ...inside] = [...cssTokens(css)].filter((t) => t.kind !== 'space');
  const name = head?.value.toLowerCase();
  if (head?.kind === 'ident') return name === 'none' && inside.length === 0 ? '' : null;
  if (head?.kind !== 'function' || name !== 'path') return null;
  const ruled = inside[0]?.kind === 'ident' && FILL_RULES.has(inside[0].value.toLowerCase()) && isDelim(inside[1], ',');
  const [data, ...after] = ruled ? inside.slice(2) : inside;
  // A value may end with its `)` left out, which CSS closes for it.
  return data?.kind === 'string' && after.length <= 1 && after.every((t) => isDelim(t, ')')) && isPathData(data.value) ? data.value : null;
}
