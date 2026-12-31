import '@weasel-js/routing';
import type { RectPose } from '@weasel-js/core';
import type { DepName, OngoingOverlay } from '@weasel-js/routing';

/** Whether a new box can land with its middle at a world point: `true`, or the reason it cannot. Stoat's box insert
 *  publishes it from the same test its commit makes, so whatever shows a box landing asks the commit's own question. */
export type BoxLanding = (at: { x: number; y: number }) => true | string;

declare module '@weasel-js/routing' {
  interface DepSchema {
    /** Where a new box may land, published by Stoat's box insert beside its `insert` dep. */
    'stoat.boxLanding'?: BoxLanding;
  }
}

// An augmentation that stops merging still compiles; this line fails when the key is missing.
const _merged: DepName = 'stoat.boxLanding';
void _merged;

/** What a carry shows over `bounds`, the box it would land in, with the pointer at `at`: the outline a box being drawn
 *  shows, or, where `landing` refuses that spot, the outline refused and the reason at the pointer, as the kit's move
 *  draws a container it may not land in. Asked at every draw, so a lock or unlock mid-carry shows at once. */
export function stencilCarryOverlay(
  landing: BoxLanding | undefined,
  bounds: RectPose,
  at: { x: number; y: number },
): OngoingOverlay | OngoingOverlay[] {
  const verdict = landing?.({ x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 }) ?? true;
  if (verdict === true) return { kind: 'insertPreview', shape: 'box', bounds, extras: null };
  const { x, y, width, height } = bounds;
  const points = [{ x, y }, { x: x + width, y }, { x: x + width, y: y + height }, { x, y: y + height }, { x, y }];
  return [
    { kind: 'polyline', points, role: 'refused' },
    { kind: 'reason', at: { x: at.x, y: at.y }, text: verdict },
  ];
}
