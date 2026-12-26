/** What the outermost `<svg>` states of itself in its `style` attribute, which the media environment and the root viewport read
 *  before any stylesheet can: the cascade reads that environment, so a rule hung on a media query cannot size it. The
 *  root's font size, which an `em` side is of, is the one exception, and the cycle is cut once (`settledSheet` in
 *  `cascade.ts`): a stylesheet's font size is read under the rules the root's own size selects, and a size that itself
 *  hangs on a media query is taken from that first pass, not iterated. */
import { parseDeclarations } from '../stylesheets/cssScan';
import { isDeclarationInvalid } from '../properties/properties';

/** `root`'s own `prop` from its `style` attribute, an `!important` declaration over a normal one; null where it
 *  declares none, or only an invalid one or a `revert`. */
export function rootStyleOf(root: Element, prop: string): string | null {
  let normal: string | null = null;
  let important: string | null = null;
  for (const d of parseDeclarations(root.getAttribute('style') ?? '')) {
    if (d.prop !== prop || isDeclarationInvalid(d.prop, d.value) || /^revert/i.test(d.value.trim())) continue;
    if (d.important) important = d.value;
    else normal = d.value;
  }
  return important ?? normal;
}
