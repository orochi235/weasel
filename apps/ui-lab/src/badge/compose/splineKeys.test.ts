import { describe, expect, it } from 'vitest';
import type { SplineAnchor } from './splineAnchors';
import { anchorKeyEdit } from './splineKeys';

const ANCHORS: SplineAnchor[] = [{ s: 0, r: 48, w: 1 }, { s: 0.5, r: 30, w: 1 }, { s: 0.52, r: 30, w: 1 }, { s: 1, r: 40, w: 1 }];
const input = { anchors: ANCHORS };

describe('anchorKeyEdit', () => {
  it('moves an interior anchor along the curve, held short of its neighbor', () => {
    expect(anchorKeyEdit(input, 1, 'ArrowLeft', false)).toEqual({ kind: 'commit', anchor: { s: 0.49, r: 30, w: 1 } });
    expect(anchorKeyEdit(input, 1, 'ArrowRight', false)).toEqual({ kind: 'commit', anchor: { s: 0.51, r: 30, w: 1 } });
    expect(anchorKeyEdit(input, 1, 'ArrowRight', true)).toEqual({ kind: 'commit', anchor: { s: 0.515, r: 30, w: 1 } });
    expect(anchorKeyEdit(input, 1, 'ArrowLeft', true)).toEqual({ kind: 'commit', anchor: { s: 0.45, r: 30, w: 1 } });
  });

  it('leaves an end on its axis, and Left and Right to the page there', () => {
    expect(anchorKeyEdit(input, 0, 'ArrowRight', false)).toBeUndefined();
    expect(anchorKeyEdit(input, 3, 'ArrowLeft', false)).toBeUndefined();
  });

  it('moves any anchor out and in, never past the center', () => {
    expect(anchorKeyEdit(input, 0, 'ArrowUp', false)).toEqual({ kind: 'commit', anchor: { s: 0, r: 48.5, w: 1 } });
    expect(anchorKeyEdit(input, 1, 'ArrowDown', true)).toEqual({ kind: 'commit', anchor: { s: 0.5, r: 25, w: 1 } });
    expect(anchorKeyEdit({ anchors: [{ s: 0, r: 0, w: 1 }, ...ANCHORS.slice(1)] }, 0, 'ArrowDown', false)).toEqual({ kind: 'none' });
  });

  it('changes a weight the curve bends by, and leaves an end alone where it bends by none', () => {
    expect(anchorKeyEdit(input, 1, '+', false)).toEqual({ kind: 'commit', anchor: { s: 0.5, r: 30, w: 1.1 } });
    expect(anchorKeyEdit(input, 1, 'PageDown', true)).toEqual({ kind: 'commit', anchor: { s: 0.5, r: 30, w: 0.5 } });
    expect(anchorKeyEdit(input, 0, '-', false)).toEqual({ kind: 'commit', anchor: { s: 0, r: 48, w: 0.9 } });
    expect(anchorKeyEdit({ ...input, weighsEnds: false }, 0, '-', false)).toBeUndefined();
    expect(anchorKeyEdit({ ...input, weighsEnds: false }, 1, '-', false)).toEqual({ kind: 'commit', anchor: { s: 0.5, r: 30, w: 0.9 } });
  });

  it('removes an interior anchor while the curve has more than its fewest, never an end', () => {
    expect(anchorKeyEdit(input, 2, 'Delete', false)).toEqual({ kind: 'remove' });
    expect(anchorKeyEdit(input, 1, 'Backspace', false)).toEqual({ kind: 'remove' });
    expect(anchorKeyEdit(input, 0, 'Delete', false)).toBeUndefined();
    const fewest = { anchors: [ANCHORS[0]!, ANCHORS[1]!, ANCHORS[3]!] };
    expect(anchorKeyEdit(fewest, 1, 'Delete', false)).toEqual({ kind: 'none' });
  });

  it('removes once per press, taking a held key\'s repeats as the editor\'s and doing nothing with them', () => {
    expect(anchorKeyEdit(input, 1, 'Delete', false, true)).toEqual({ kind: 'none' });
    expect(anchorKeyEdit(input, 1, 'Backspace', false, true)).toEqual({ kind: 'none' });
  });

  it('inserts midway to the next anchor, or to the one before from the last, once per press while there is room', () => {
    expect(anchorKeyEdit(input, 1, 'Insert', false)).toEqual({ kind: 'insert', s: 0.51 });
    expect(anchorKeyEdit(input, 0, 'i', false)).toEqual({ kind: 'insert', s: 0.25 });
    expect(anchorKeyEdit(input, 3, 'Insert', false)).toEqual({ kind: 'insert', s: 0.76 });
    expect(anchorKeyEdit(input, 1, 'Insert', false, true)).toEqual({ kind: 'none' });
    const full = { anchors: Array.from({ length: 12 }, (_, i) => ({ s: i / 11, r: 30, w: 1 })) };
    expect(anchorKeyEdit(full, 1, 'Insert', false)).toEqual({ kind: 'none' });
  });

  it('leaves every other key to the page', () => {
    expect(anchorKeyEdit(input, 1, 'Tab', false)).toBeUndefined();
    expect(anchorKeyEdit(input, 1, 'toString', false)).toBeUndefined();
  });
});
