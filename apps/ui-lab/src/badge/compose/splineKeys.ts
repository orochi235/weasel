import { getOwn } from '@weasel-js/registry';
import { OCTANT_SPLINE_MIN_ANCHORS } from '@weasel-js/ui/components/Badge/geometry';
import { type SplineEditorInput, weighable } from './splineActions';
import type { SplineAnchor } from './splineAnchors';
import { heldR, heldS, steppedWeight } from './splineGeometry';

/** A key's step along the curve, out from the center, and in weight: plain, then with Shift. */
const STEPS = { s: [0.01, 0.05], r: [0.5, 5], w: [0.1, 0.5] } as const;

const S_KEYS: Readonly<Record<string, number>> = { ArrowRight: 1, ArrowLeft: -1 };
const R_KEYS: Readonly<Record<string, number>> = { ArrowUp: 1, ArrowDown: -1 };
const W_KEYS: Readonly<Record<string, number>> = { '+': 1, '=': 1, PageUp: 1, '-': -1, _: -1, PageDown: -1 };
const REMOVE_KEYS = new Set(['Delete', 'Backspace']);

/** What a key does to a focused anchor: settle it somewhere, remove it, or nothing, though the key is the editor's. */
export type AnchorKeyEdit = { kind: 'commit'; anchor: SplineAnchor } | { kind: 'remove' } | { kind: 'none' };

/**
 * What `key` does to anchor `idx`: Left and Right move an interior anchor along the curve, Up and Down move any
 * anchor out or in, +/- and Page Up/Down change a weight the curve bends by, and Delete or Backspace removes an
 * interior anchor while the curve has more than its fewest, once per press however long the key is held. Shift takes
 * the larger step. `undefined` for a key that is not the editor's, which the page keeps.
 */
export function anchorKeyEdit(
  input: Pick<SplineEditorInput, 'anchors' | 'weighsEnds'>, idx: number, key: string, shift: boolean, repeat = false,
): AnchorKeyEdit | undefined {
  const { anchors } = input;
  const anchor = anchors[idx];
  if (!anchor) return undefined;
  const interior = idx > 0 && idx < anchors.length - 1;
  const step = shift ? 1 : 0;
  const settled = (next: SplineAnchor): AnchorKeyEdit =>
    (next.s === anchor.s && next.r === anchor.r && next.w === anchor.w ? { kind: 'none' } : { kind: 'commit', anchor: next });
  const along = getOwn(S_KEYS, key);
  if (along !== undefined) return interior ? settled({ ...anchor, s: heldS(anchors, idx, anchor.s + along * STEPS.s[step]) }) : undefined;
  const out = getOwn(R_KEYS, key);
  if (out !== undefined) return settled({ ...anchor, r: heldR(anchor.r + out * STEPS.r[step]) });
  const heavier = getOwn(W_KEYS, key);
  if (heavier !== undefined) {
    return weighable(input, idx) ? settled({ ...anchor, w: steppedWeight(anchor.w, heavier * STEPS.w[step]) }) : undefined;
  }
  if (REMOVE_KEYS.has(key) && interior) {
    return !repeat && anchors.length > OCTANT_SPLINE_MIN_ANCHORS ? { kind: 'remove' } : { kind: 'none' };
  }
  return undefined;
}
