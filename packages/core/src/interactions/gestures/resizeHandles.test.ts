import { describe, it, expect } from 'vitest';
import { cornerResizeHandles, edgeHandlesFit, RESIZE_HANDLE_ANCHORS } from './resizeHandles';
import { IDENTITY_TARGET, type TargetTransform } from 'core/geometry/targetFrame';

const ONE = { x: 1, y: 1 };

describe('edgeHandlesFit', () => {
  it('fits a body whose sides span six hit radii on screen', () => {
    expect(edgeHandlesFit({ width: 48, height: 48 }, IDENTITY_TARGET, ONE, 8)).toBe(true);
    expect(edgeHandlesFit({ width: 47, height: 48 }, IDENTITY_TARGET, ONE, 8)).toBe(false);
  });

  it('measures a sheared body by how long its sides are on screen, not how far apart', () => {
    // Sides of 60 and about 85 px; opposite sides only about 42 px apart.
    const sheared: TargetTransform = { identity: false, toWorld: [1, 0, 1, 1, 0, 0], toLocal: [1, 0, -1, 1, 0, 0] };
    expect(edgeHandlesFit({ width: 60, height: 60 }, sheared, ONE, 8)).toBe(true);
    expect(edgeHandlesFit({ width: 47, height: 60 }, sheared, ONE, 8)).toBe(false);
  });

  it('does not fit a body its frame collapses', () => {
    const flat: TargetTransform = { identity: false, toWorld: [1, 0, 0, 0, 0, 0], toLocal: null };
    expect(edgeHandlesFit({ width: 100, height: 100 }, flat, ONE, 8)).toBe(false);
  });
  it('rejects a singular frame even when screen scaling rounds its determinant', () => {
    const flat: TargetTransform = { identity: false, toWorld: [3, 1, 9, 3, 0, 0], toLocal: null };
    expect(edgeHandlesFit({ width: 300, height: 300 }, flat, { x: 0.1, y: 0.1 }, 8)).toBe(false);
  });
});

describe('RESIZE_HANDLE_ANCHORS', () => {
  it('refuses a write to an entry, in the type and at run time', () => {
    const entry = RESIZE_HANDLE_ANCHORS[0]!;
    expect(() => {
      // @ts-expect-error The table's entries are frozen, and typed so.
      entry.kind = 'other';
    }).toThrow(TypeError);
    expect(() => {
      // @ts-expect-error So is each entry's anchor.
      entry.anchor.x = 'free';
    }).toThrow(TypeError);
    expect(entry).toMatchObject({ kind: 'handle:top-left', anchor: { x: 'max', y: 'max' } });
  });
});

describe('cornerResizeHandles', () => {
  it('hands each caller anchors of its own, leaving the shared table as it was', () => {
    const box = { x: 0, y: 0, width: 10, height: 10 };
    const [first] = cornerResizeHandles(box);
    first!.anchor.x = 'free';
    expect(cornerResizeHandles(box)[0]!.anchor).toEqual({ x: 'max', y: 'max' });
    expect(RESIZE_HANDLE_ANCHORS[0]!.anchor).toEqual({ x: 'max', y: 'max' });
  });
});
