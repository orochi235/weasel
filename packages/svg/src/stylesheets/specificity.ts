/** CSS Selectors 4 specificity. */

import { splitTopLevel } from './cssScan';
import { closeOf, cssTokens, isDelim, type CssToken } from './cssTokens';

/** A selector's specificity as (ids, classes, types). */
export type Specificity = readonly [number, number, number];

const LEGACY_PSEUDO_ELEMENTS = new Set(['before', 'after', 'first-line', 'first-letter']);
const MAX_ARG_PSEUDOS = new Set(['not', 'is', 'matches', '-webkit-any', 'has']);
/** The pseudo-classes whose selector list is forgiving: a branch the parser rejects is dropped, not the selector. */
const FORGIVING_PSEUDOS = new Set(['is', 'matches', '-webkit-any']);
/** Pseudo-classes whose `An+B of S` argument adds S's specificity to their own. */
const NTH_PSEUDOS = new Set(['nth-child', 'nth-last-child']);
/** Pseudo-classes whose whole argument adds its specificity to their own. */
const HOST_PSEUDOS = new Set(['host', 'host-context']);

/** Negative when `a` is less specific than `b`, positive when more, 0 when equal. */
export function compareSpecificity(a: Specificity, b: Specificity): number {
  return a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
}

/** Which selectors the parser accepts; every one where it is not known. */
type IsValid = (selector: string) => boolean;
const ANY_VALID: IsValid = () => true;

function maxSpecificity(list: string, isValid: IsValid, forgiving: boolean): Specificity {
  let best: Specificity = [0, 0, 0];
  for (const sel of splitTopLevel(list, ',')) {
    const { weight, pseudoElement } = weigh(sel, isValid);
    // A pseudo-element is valid on its own and never in a forgiving list.
    if (forgiving && (pseudoElement || !isValid(sel.trim()))) continue;
    if (compareSpecificity(weight, best) > 0) best = weight;
  }
  return best;
}

/** CSS Selectors 4 specificity of one complex selector (no comma list). */
export function specificity(selector: string): Specificity {
  return specificityFor(selector, ANY_VALID);
}

/** {@link specificity}, leaving out each branch of a forgiving list (`:is()`) that `isValid` rejects or that names a
 *  pseudo-element, as its parse drops it. */
export function specificityFor(selector: string, isValid: IsValid): Specificity {
  return weigh(selector, isValid).weight;
}

/** `selector`'s specificity, and whether it names a pseudo-element outside any argument. */
function weigh(selector: string, isValid: IsValid): { weight: Specificity; pseudoElement: boolean } {
  let a = 0, b = 0, c = 0;
  let pseudoElement = false;
  const after = (at: number): CssToken | null => cssTokens(selector, at).next().value ?? null;
  const add = (s: Specificity): void => {
    a += s[0]; b += s[1]; c += s[2];
  };
  let t = after(0);
  while (t) {
    let end = t.end;
    if (t.kind === 'hash') a++;
    else if (isDelim(t, '.')) {
      b++;
      end = after(end)?.end ?? end;
    } else if (isDelim(t, '[')) {
      b++;
      end = closeOf(selector, t.start) ?? selector.length;
    } else if (isDelim(t, ':')) {
      const second = after(end);
      const element = isDelim(second, ':');
      const name = element ? after(second!.end) : second;
      const pseudo = pseudoAt(selector, name);
      end = pseudo?.end ?? end;
      if (element || (pseudo && LEGACY_PSEUDO_ELEMENTS.has(pseudo.name))) {
        c++;
        pseudoElement = true;
        if (pseudo?.name === 'slotted' && pseudo.arg !== null) add(maxSpecificity(pseudo.arg, isValid, false));
      } else if (pseudo) add(pseudoClassSpecificity(pseudo, isValid));
    } else if (t.kind === 'ident') {
      // A namespace prefix (`svg|rect`) carries no specificity of its own; the left of a column combinator (`col||td`) does.
      const pipe = after(end);
      if (!isDelim(pipe, '|') || isDelim(after(pipe!.end), '|')) c++;
    }
    t = after(end);
  }
  return { weight: [a, b, c], pseudoElement };
}

/** A pseudo-class or pseudo-element: its lowercased name, and its argument where it is a function. */
interface Pseudo { readonly name: string; readonly arg: string | null; readonly end: number }

function pseudoAt(selector: string, name: CssToken | null): Pseudo | null {
  if (name?.kind === 'ident') return { name: name.value.toLowerCase(), arg: null, end: name.end };
  if (name?.kind !== 'function') return null;
  const close = closeOf(selector, name.start);
  const end = close ?? selector.length;
  return { name: name.value.toLowerCase(), arg: selector.slice(name.end, close === null ? end : end - 1), end };
}

function pseudoClassSpecificity({ name, arg }: Pseudo, isValid: IsValid): Specificity {
  if (name === 'where') return [0, 0, 0];
  if (arg !== null && MAX_ARG_PSEUDOS.has(name)) return maxSpecificity(arg, isValid, FORGIVING_PSEUDOS.has(name));
  const list = arg === null ? null : HOST_PSEUDOS.has(name) ? arg : NTH_PSEUDOS.has(name) ? selectorListOf(arg) : null;
  const [a, b, c] = list === null ? [0, 0, 0] : maxSpecificity(list, isValid, false);
  return [a, b + 1, c];
}

/** The selector list after the `of` in an `An+B of S` argument; null without one. */
function selectorListOf(arg: string): string | null {
  for (const t of cssTokens(arg)) if (t.kind === 'ident' && t.value.toLowerCase() === 'of') return arg.slice(t.end);
  return null;
}
