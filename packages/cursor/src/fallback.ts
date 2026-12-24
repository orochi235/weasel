import { readCssValue } from './cssMath';
import { cssTokens, type CssTokens } from './cssTokens';

const url = (t: CssTokens): boolean => t.take('url') || (t.take('function', 'url') && t.take('string') && t.take(')'));

/** The rest of an `image-set(`: images or strings, each with a resolution, a `type(…)`, both in either order, or neither. */
function imageSet(t: CssTokens): boolean {
  do {
    if (!t.take('string') && !url(t)) return false;
    const resolution = readCssValue(t, 'resolution');
    if (resolution === 'invalid') return false;
    if (t.take('function', 'type')) {
      if (!t.take('string') || !t.take(')')) return false;
      if (resolution === 'absent' && readCssValue(t, 'resolution') === 'invalid') return false;
    }
  } while (t.take(','));
  return t.take(')');
}

/** The keyword a CSS `cursor` list ends in, lowercased: empty for a blank list, undefined for one CSS refuses. */
export function fallbackKeyword(css: string): string | undefined {
  const t = cssTokens(css);
  if (!t.peek()) return '';
  for (let next = t.peek(); next?.kind === 'url' || next?.kind === 'function'; next = t.peek()) {
    const set = t.take('function', 'image-set') || t.take('function', '-webkit-image-set');
    if (!(set ? imageSet(t) : url(t))) return undefined;
    const x = readCssValue(t, 'number');
    if (x === 'invalid' || (x === 'valid' && readCssValue(t, 'number') !== 'valid')) return undefined;
    if (!t.take(',')) return undefined;
  }
  const keyword = t.peek()?.value;
  return t.take('ident') && !t.peek() ? keyword : undefined;
}
