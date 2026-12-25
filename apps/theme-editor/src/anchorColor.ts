import { toHexPreview, type Anchor } from '@weasel-js/theme/engine';

/**
 * What tells one pin from another: the color it contributes. Sources share names, and a named swatch and the hex it
 * shows are one color written in different coordinates. Two anchors at distance zero waste a slot and fail the
 * distance gate, so a color is pinned once.
 */
export const colorOf = (anchor: Anchor): string => toHexPreview(anchor);

/**
 * Whether `anchor` would contribute a color another anchor already does: added, when `at` is undefined, or put in
 * place of `anchors[at]`. An edit that leaves an anchor on the color it already had creates no new duplicate, so a
 * list that already holds one stays editable.
 */
export function pinnedElsewhere(anchors: readonly Anchor[], anchor: Anchor, at?: number): boolean {
  const color = colorOf(anchor);
  if (at !== undefined && colorOf(anchors[at]!) === color) return false;
  return anchors.some((a, j) => j !== at && colorOf(a) === color);
}

/** What a refused pin says, wherever it is refused. */
export const ALREADY_PINNED = 'This color is already pinned';
