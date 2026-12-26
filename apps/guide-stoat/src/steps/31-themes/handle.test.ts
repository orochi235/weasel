import { describe, expect, it } from 'vitest';
import { asNodeId, type ChromeState, type Scene } from '@weasel-js/core';
import { createConnectLayer as layer18 } from '../18-picking/handle';
import { createConnectLayer as layer19 } from '../19-snapping/handle';
import { createConnectLayer as layer31 } from './handle';
import { createConnectLayer as layer32 } from '../32-editor/handle';
import { createConnectLayer as layer36 } from '../36-large/handle';

const BOX = asNodeId('box');
/** A selected 120 by 80 box, which is all the handle's declaration reads. */
const scene = { get: () => ({ data: { role: 'box' } }) } as unknown as Scene<unknown, string, unknown>;
const state: ChromeState = {
  selection: [BOX],
  multiActive: false,
  boundsOf: (id) => (id === BOX ? { x: 0, y: 0, width: 120, height: 80 } : null),
  unionBounds: null,
  modifiers: { alt: false, shift: false, meta: false, ctrl: false },
};
const DIMS = { width: 400, height: 300, dpr: 1 };

/** Whether a press anywhere on the screen, at `scale`, reaches the handle. */
function hitAnywhere(make: typeof layer31, scale: number): boolean {
  const handles = make(() => scene);
  const view = { x: 0, y: 0, scale: { x: scale, y: scale } };
  for (let sx = 0; sx < DIMS.width; sx += 2) {
    for (let sy = 0; sy < DIMS.height; sy += 2) {
      if (handles.hitTest(sx / scale, sy / scale, state, view, DIMS)) return true;
    }
  }
  return false;
}

describe.each([
  ['18', layer18], ['19', layer19], ['31', layer31], ['32', layer32], ['36', layer36],
])("Chapter %s's connection handle", (_chapter, make) => {
  it('is drawn and grabbed on a box with room for it', () => {
    expect(make(() => scene).draw(state, { x: 0, y: 0, scale: { x: 1, y: 1 } }, DIMS)).not.toHaveLength(0);
    expect(hitAnywhere(make, 1)).toBe(true);
  });

  // In the overview, two 600-unit pages fit 240 pixels, so a box is a few pixels across, and a handle 20 pixels off
  // it would cover the next box over.
  it('is neither drawn nor grabbed on a box too small on screen to hold it', () => {
    expect(make(() => scene).draw(state, { x: 0, y: 0, scale: { x: 0.2, y: 0.2 } }, DIMS)).toHaveLength(0);
    expect(hitAnywhere(make, 0.2)).toBe(false);
  });
});
