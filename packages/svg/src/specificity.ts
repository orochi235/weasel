/** CSS Selectors 4 specificity. */

import { escapeEnd, parenEnd, skipString, splitTopLevel, unescaped } from './cssScan';

/** A selector's specificity as (ids, classes, types). */
export type Specificity = readonly [number, number, number];

/** Read an identifier (with escapes) starting at `i`; returns its end index. */
function identEnd(s: string, i: number): number {
  while (i < s.length) {
    const ch = s[i];
    if (ch === '\\') i = escapeEnd(s, i);
    else if (/[\w-]/.test(ch) || ch.charCodeAt(0) > 0x7f) i++;
    else break;
  }
  return i;
}

const LEGACY_PSEUDO_ELEMENTS = new Set(['before', 'after', 'first-line', 'first-letter']);
const MAX_ARG_PSEUDOS = new Set(['not', 'is', 'matches', '-webkit-any', 'has']);
/** The pseudo-classes whose selector list is forgiving: a branch the parser rejects is dropped, not the selector. */
const FORGIVING_PSEUDOS = new Set(['is', 'matches', '-webkit-any']);
/** Pseudo-classes whose `An+B of S` argument adds S's specificity to their own. */
const NTH_PSEUDOS = new Set(['nth-child', 'nth-last-child']);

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
    if (forgiving && !isValid(sel.trim())) continue;
    const s = specificityFor(sel, isValid);
    if (compareSpecificity(s, best) > 0) best = s;
  }
  return best;
}

/** CSS Selectors 4 specificity of one complex selector (no comma list). */
export function specificity(selector: string): Specificity {
  return specificityFor(selector, ANY_VALID);
}

/** {@link specificity}, leaving out each branch of a forgiving list (`:is()`) that `isValid` rejects, as its parse drops it. */
export function specificityFor(selector: string, isValid: IsValid): Specificity {
  let a = 0, b = 0, c = 0;
  const s = selector;
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (ch === '#') {
      a++;
      i = identEnd(s, i + 1);
    } else if (ch === '.') {
      b++;
      i = identEnd(s, i + 1);
    } else if (ch === '[') {
      b++;
      while (i < s.length && s[i] !== ']') {
        if (s[i] === '\\') i = escapeEnd(s, i);
        else i = s[i] === '"' || s[i] === "'" ? skipString(s, i) : i + 1;
      }
      i++;
    } else if (ch === ':') {
      const element = s[i + 1] === ':';
      const nameStart = i + (element ? 2 : 1);
      const nameEnd = identEnd(s, nameStart);
      const name = unescaped(s.slice(nameStart, nameEnd)).toLowerCase();
      let arg: string | null = null;
      i = nameEnd;
      if (s[i] === '(') {
        const end = parenEnd(s, i);
        arg = s.slice(i + 1, end - 1);
        i = end;
      }
      if (element || LEGACY_PSEUDO_ELEMENTS.has(name)) c++;
      else if (name === 'where') { /* contributes nothing */ }
      else if (MAX_ARG_PSEUDOS.has(name) && arg != null) {
        const m = maxSpecificity(arg, isValid, FORGIVING_PSEUDOS.has(name));
        a += m[0]; b += m[1]; c += m[2];
      } else {
        b++;
        const of = arg != null && NTH_PSEUDOS.has(name) ? /\sof\s([\s\S]*)$/i.exec(arg) : null;
        if (of) {
          const m = maxSpecificity(of[1], isValid, false);
          a += m[0]; b += m[1]; c += m[2];
        }
      }
    } else if (/[a-zA-Z_\\-]/.test(ch) || ch.charCodeAt(0) > 0x7f) {
      i = identEnd(s, i);
      // A namespace prefix (`svg|rect`) carries no specificity of its own.
      if (s[i] !== '|' || s[i + 1] === '=') c++;
    } else {
      i++;
    }
  }
  return [a, b, c];
}
