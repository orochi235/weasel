/** Values that are a run of CSS functions, such as a `transform` or one easing. */
import { splitTopLevel } from './cssScan';
import { closeOf, tokenAt } from './cssTokens';

/** One function, its name lowercase and its arguments as written. */
export interface CssCall { readonly name: string; readonly args: readonly string[] }

/** The functions of `raw`, which nothing but white space parts; null where it holds anything else. */
export function cssCalls(raw: string): CssCall[] | null {
  const out: CssCall[] = [];
  for (let t = tokenAt(raw, 0); t;) {
    let next = t.end;
    if (t.kind === 'function') {
      const close = closeOf(raw, t.start);
      next = close ?? raw.length;
      out.push({ name: t.value.toLowerCase(), args: splitTopLevel(raw.slice(t.end, close === null ? next : close - 1), ',').map((a) => a.trim()) });
    } else if (t.kind !== 'space' && t.kind !== 'comment') return null;
    t = tokenAt(raw, next);
  }
  return out;
}
