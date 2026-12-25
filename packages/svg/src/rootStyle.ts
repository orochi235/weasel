/** What the outermost `<svg>` states of itself in its `style` attribute, which the media environment and the root viewport read
 *  before any stylesheet can: the cascade reads that environment, so a rule hung on a media query cannot size it. */
import { parseDeclarations } from './cssScan';
import { isDeclarationInvalid } from './properties';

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
