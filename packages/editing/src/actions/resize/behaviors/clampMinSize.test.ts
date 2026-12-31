import type { MutableGestureContext } from '../../mutableGestureContext';
import { describe, expect, it } from 'vitest';
import { clampMinSize, clampToMinSizeKeepingAspect } from './clampMinSize';
import type { ResizeGestureContext, ResizeProposed } from '@weasel-js/core';
import type { ResizeAnchor } from '@weasel-js/routing';
import type { FramedRect as Bounds } from '@weasel-js/geom';

type P = Bounds;

function ctx(): MutableGestureContext<ResizeGestureContext> {
  const box = { x: 0, y: 0, width: 10, height: 10 };
  return {
    draggedIds: ['a', 'b'],
    startBox: box,
    currentBox: box,
    snap: null,
    modifiers: { alt: false, shift: false, meta: false, ctrl: false },
    pointer: { worldX: 0, worldY: 0, clientX: 0, clientY: 0 },
    view: null,
    frames: {} as never,
    adapter: {} as never,
    scratch: {},
  };
}

function proposed(pose: P, anchor: ResizeAnchor): ResizeProposed {
  return { pose, anchor };
}

describe('clampMinSize', () => {
  const b = clampMinSize({ minWidth: 1, minHeight: 1 });

  it('east edge drag: width below min stops dragged edge; x stays at anchor', () => {
    // anchor x = 'min' means the west edge is the anchor; east edge moves.
    const r = b.onMove!(ctx(), proposed({ x: 0, y: 0, width: 0.5, height: 5 }, { x: 'min', y: 'free' }));
    expect(r).toEqual({ pose: { x: 0, y: 0, width: 1, height: 5 } });
  });

  it('west edge drag: width below min freezes anchor (max edge); shifts x to anchor - min', () => {
    // anchor x = 'max' means east edge is anchor (originally at x+width = 0+10 = 10).
    // Dragging west toward x=9.5 yields width 0.5; clamp stops dragged west edge at x=9, width=1.
    const r = b.onMove!(ctx(), proposed({ x: 9.5, y: 0, width: 0.5, height: 5 }, { x: 'max', y: 'free' }));
    expect(r).toEqual({ pose: { x: 9, y: 0, width: 1, height: 5 } });
  });

  it('south edge drag: height below min stops dragged edge', () => {
    const r = b.onMove!(ctx(), proposed({ x: 0, y: 0, width: 5, height: 0.4 }, { x: 'free', y: 'min' }));
    expect(r).toEqual({ pose: { x: 0, y: 0, width: 5, height: 1 } });
  });

  it('north edge drag: height below min freezes anchor (south); shifts y', () => {
    const r = b.onMove!(ctx(), proposed({ x: 0, y: 9.5, width: 5, height: 0.5 }, { x: 'free', y: 'max' }));
    expect(r).toEqual({ pose: { x: 0, y: 9, width: 5, height: 1 } });
  });

  it('corner drag (nw): both axes clamp independently', () => {
    const r = b.onMove!(ctx(), proposed({ x: 9.5, y: 9.5, width: 0.5, height: 0.5 }, { x: 'max', y: 'max' }));
    expect(r).toEqual({ pose: { x: 9, y: 9, width: 1, height: 1 } });
  });

  it('corner drag (se): both axes clamp at origin', () => {
    const r = b.onMove!(ctx(), proposed({ x: 0, y: 0, width: 0.4, height: 0.4 }, { x: 'min', y: 'min' }));
    expect(r).toEqual({ pose: { x: 0, y: 0, width: 1, height: 1 } });
  });

  it('above min: passes through unchanged', () => {
    const r = b.onMove!(ctx(), proposed({ x: 1, y: 1, width: 5, height: 5 }, { x: 'min', y: 'min' }));
    expect(r).toBeUndefined();
  });

  it('free axis: never clamps that axis even when dimension is small', () => {
    // anchor.x = 'free' means x-axis isn't being dragged; resize behavior shouldn't clamp it.
    const r = b.onMove!(ctx(), proposed({ x: 0, y: 0, width: 0.1, height: 5 }, { x: 'free', y: 'free' }));
    expect(r).toBeUndefined();
  });

  it('an axis with no minimum: flips through its anchor rather than collapsing', () => {
    const r = clampMinSize({ minWidth: 0, minHeight: 1 }).onMove!(ctx(), proposed({ x: 0, y: 0, width: -3, height: 5 }, { x: 'min', y: 'min' }));
    expect(r).toBeUndefined();
  });

  it('while the drag holds the aspect: grows both axes together', () => {
    const wide = ctx();
    wide.startBox = { x: 0, y: 0, width: 100, height: 50 };
    const r = clampMinSize({ minWidth: 40, minHeight: 0 }).onMove!(
      wide, { pose: { x: 0, y: 0, width: 20, height: 10 }, anchor: { x: 'min', y: 'min' }, aspect: true },
    );
    expect(r).toEqual({ pose: { x: 0, y: 0, width: 40, height: 20 } });
  });

  it('a box stored flipped: holds its size and keeps the flip', () => {
    const flipped = ctx();
    flipped.startBox = { x: 10, y: 0, width: -10, height: 10 };
    const r = b.onMove!(flipped, proposed({ x: 10, y: 0, width: -0.5, height: 5 }, { x: 'min', y: 'free' }));
    expect(r).toEqual({ pose: { x: 10, y: 0, width: -1, height: 5 } });
  });
});

describe('clampMinSize on a node that starts under the minimum', () => {
  const sixtyByForty = clampMinSize({ minWidth: 60, minHeight: 40 });
  const small = () => {
    const c = ctx();
    c.startBox = { x: 0, y: 0, width: 36, height: 24 };
    return c;
  };

  it.each([
    ['grown by its edge', { x: 0, y: 0, width: 37, height: 24 }, { x: 'min', y: 'free' }],
    ['shrunk by its edge to where it started', { x: 0, y: 0, width: 36, height: 24 }, { x: 'min', y: 'free' }],
    ['grown by its corner', { x: 0, y: 0, width: 37, height: 25 }, { x: 'min', y: 'min' }],
  ] as const)('is not jumped to the minimum when %s', (_, pose, anchor) => {
    expect(sixtyByForty.onMove!(small(), proposed(pose, anchor))).toBeUndefined();
  });

  it('is held to the size it started at, by its edge and by its corner', () => {
    expect(sixtyByForty.onMove!(small(), proposed({ x: 0, y: 0, width: 35, height: 24 }, { x: 'min', y: 'free' })))
      .toEqual({ pose: { x: 0, y: 0, width: 36, height: 24 } });
    expect(sixtyByForty.onMove!(small(), proposed({ x: 0, y: 0, width: 30, height: 20 }, { x: 'min', y: 'min' })))
      .toEqual({ pose: { x: 0, y: 0, width: 36, height: 24 } });
  });

  it('is held to the size it started at while the drag holds the aspect', () => {
    expect(sixtyByForty.onMove!(small(), { pose: { x: 0, y: 0, width: 18, height: 12 }, anchor: { x: 'min', y: 'min' }, aspect: true }))
      .toEqual({ pose: { x: 0, y: 0, width: 36, height: 24 } });
  });

  it('opens an axis that starts flat to the minimum', () => {
    const flat = ctx();
    flat.startBox = { x: 0, y: 0, width: 0, height: 24 };
    expect(sixtyByForty.onMove!(flat, proposed({ x: 0, y: 0, width: 5, height: 24 }, { x: 'min', y: 'free' })))
      .toEqual({ pose: { x: 0, y: 0, width: 60, height: 24 } });
  });
});

describe('clampToMinSizeKeepingAspect', () => {
  it('keeps a free axis stored flipped flipped when the drag collapses it to zero', () => {
    const origin = { x: 100, y: 0, width: -100, height: 100 };
    // A bottom-edge drag onto the top edge: the aspect leaves the free width at -0, centered on the start's.
    const out = clampToMinSizeKeepingAspect({ x: 50, y: 0, width: -0, height: 0 }, { x: 'free', y: 'min' }, { width: 50, height: 0 }, origin)!;
    expect(out.width).toBe(-50);
    expect(out.x + out.width / 2).toBe(50);
  });
});

it.each([
  [{ width: 0, height: 100 }, { width: 5, height: 50 }, { width: 20, height: 50 }],
  [{ width: 100, height: 0 }, { width: 50, height: 5 }, { width: 50, height: 20 }],
])('clamps a reopened flat box independently on each axis', (start, asked, expected) => {
  const origin = { x: 0, y: 0, ...start };
  const pose = { x: 0, y: 0, ...asked };
  expect(clampToMinSizeKeepingAspect(pose, { x: 'min', y: 'min' }, { width: 20, height: 20 }, origin))
    .toEqual({ x: 0, y: 0, ...expected });
});
