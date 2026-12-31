/**
 * `AffordanceRegion.cursor` reaches the hover-cursor pump.
 *
 * It didn't used to. The field was declared on the region model and set by
 * `rotationHandle` (customizable via `RotationHandleOptions.cursor`),
 * but the only hit-tester that ran for kit chrome was the hand-written
 * classifier, which synthesized hits without going through region objects and
 * hardcoded a keyword on the rotate path. Consolidating onto one region walk is
 * what connects the declared value to the pump, which reads
 * `AffordanceHit.cursor`.
 */
import { describe, expect, it } from 'vitest';
import { buildAffordanceAtForTests as buildAffordanceAt } from '@weasel-js/core/test-seams';
import { createRotationAffordance } from '../../chrome/affordances/rotationHandle';
import { hitAffordanceRegions } from '@weasel-js/core';
import type { ChromeState } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { SELECTION_CHROME } from '../../chrome/selectionChrome';

const VIEW = { x: 0, y: 0, scale: { x: 1, y: 1 } };

function makeState(bounds = { x: 0, y: 0, width: 100, height: 100 }): ChromeState {
  const selection = ['n1'] as unknown as readonly NodeId[];
  return {
    selection,
    multiActive: false,
    boundsOf: (id: string) => (id === 'n1' ? bounds : null),
    unionBounds: null,
    modifiers: { alt: false, ctrl: false, meta: false, shift: false },
  };
}

describe('AffordanceHit.cursor comes from the region', () => {
  const affordanceAt = buildAffordanceAt({ selectionChrome: SELECTION_CHROME,
    getChromeState: () => makeState(),
    getView: () => VIEW,
  });

  it('resize corners report a diagonal cursor matching their axis parity', () => {
    // Top-left and bottom-right sit on the ↘ diagonal; the other two on ↗.
    // The keyword is the fallback now that the diagonal is a baked angle.
    expect(affordanceAt({ x: 0, y: 0 })?.cursor).toMatchObject({ fallback: 'nwse-resize' });
    expect(affordanceAt({ x: 100, y: 100 })?.cursor).toMatchObject({ fallback: 'nwse-resize' });
    expect(affordanceAt({ x: 100, y: 0 })?.cursor).toMatchObject({ fallback: 'nesw-resize' });
    expect(affordanceAt({ x: 0, y: 100 })?.cursor).toMatchObject({ fallback: 'nesw-resize' });
  });

  it('the rotate ring reports the rotate glyph', () => {
    // Just above the top edge: outside the AABB cutout, inside the ring.
    const hit = affordanceAt({ x: 50, y: -10 });
    expect(hit?.kind).toBe('rotate-handle');
    expect(hit?.cursor).toMatchObject({ glyph: 'rotate', fallback: 'grab' });
  });

  it("honors a custom cursor on the rotation affordance's region", () => {
    // The customization point that existed but did nothing: the value was
    // declared on the region and the live path hardcoded 'grab' instead.
    const custom = createRotationAffordance({ bandPx: 24, cursor: 'crosshair' });
    const hit = hitAffordanceRegions([custom], 50, -10, makeState(), VIEW);
    expect(hit?.cursor).toBe('crosshair');
  });
});

describe('AffordanceHit payload', () => {
  const affordanceAt = buildAffordanceAt({ selectionChrome: SELECTION_CHROME,
    getChromeState: () => makeState(),
    getView: () => VIEW,
  });

  it('lifts targetIds, anchor and fixedPoint out of the region scratch', () => {
    const hit = affordanceAt({ x: 0, y: 0 });
    expect(hit).toMatchObject({
      kind: 'handle:top-left',
      targetIds: ['n1'],
      // Dragging the top-left corner pins the bottom-right one.
      anchor: { x: 'max', y: 'max' },
      fixedPoint: { x: 100, y: 100 },
    });
  });

  it('gives the rotate ring the AABB center as its pivot', () => {
    expect(affordanceAt({ x: 50, y: -10 })).toMatchObject({
      kind: 'rotate-handle',
      targetIds: ['n1'],
      fixedPoint: { x: 50, y: 50 },
    });
  });
});

describe('AffordanceHit carries its owner and claim strength', () => {
  const affordanceAt = buildAffordanceAt({ selectionChrome: SELECTION_CHROME,
    getChromeState: () => makeState(),
    getView: () => VIEW,
  });

  it('names the affordance that produced the hit as its owner', () => {
    expect(affordanceAt({ x: 0, y: 0 })?.owner).toBe('selection.resize-handles');
  });

  it('claims shared, so kit chrome keeps competing on scope as it always has', () => {
    expect(affordanceAt({ x: 0, y: 0 })?.strength).toBe('shared');
  });
});

describe('a painted rotate badge is grabbable', () => {
  // A 10-box: the ring reaches 24px above the top edge, and the badge centered
  // there pokes 8px past it.
  const state = () => makeState({ x: 0, y: 0, width: 10, height: 10 });

  it('rotates from the badge where it pokes past the ring', () => {
    const at = buildAffordanceAt({ selectionChrome: SELECTION_CHROME,
      getChromeState: state,
      getView: () => VIEW,
      rotationBadge: { distancePx: 24, sizePx: 8 },
    });
    expect(at({ x: 5, y: -30 })?.kind).toBe('rotate-handle');
  });

  it('leaves that spot alone when no badge is painted', () => {
    const at = buildAffordanceAt({ selectionChrome: SELECTION_CHROME, getChromeState: state, getView: () => VIEW });
    expect(at({ x: 5, y: -30 })).toBeNull();
  });
});
