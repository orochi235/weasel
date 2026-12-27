/** What the outermost `<svg>` states of itself, in its `style` attribute over its presentation attributes, which the media
 *  environment and the root viewport read before any stylesheet can: the cascade reads that environment, so a rule hung
 *  on a media query cannot size it. The root's font size, which an `em` side is of, is the one exception, and the cycle
 *  is cut once (`settledSheet` in `cascade.ts`): a stylesheet's font size is read under the rules the root's own size
 *  selects, and a size that itself hangs on a media query is taken from that first pass, not iterated. */
import { statedOf } from './cascade';

/** What `root` itself sets `prop` to, cascaded with no stylesheet; null where it sets none. */
export const rootStyleOf = (root: Element, prop: string): string | null => statedOf(root).get(prop) ?? null;
