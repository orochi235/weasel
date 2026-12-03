import { describe, expect, it } from 'vitest';
import { asPolygonPath, PathBuilder, rectPath, type PolygonPath } from '@weasel-js/geom';
import { planeOver } from '@weasel-js/geom/warp';
import { heldPathWarpOf, resolvePathWarp } from './pathWarp';

const box = { x: 0, y: 0, width: 10, height: 10 };
const held = (warp: unknown) => ({ id: 'w', source: asPolygonPath(rectPath(0, 0, 10, 10)), warp, tolerance: 0.5, frame: [1, 0, 0, 1, 0, 0] });

describe('a held warp of a kind this build does not know', () => {
  // A document saved by a later build with a kind added. Kinds renamed since a save read under their new names.
  const old = held({ ...planeOver(box), kind: 'twirl' });

  it('is no held warp', () => {
    expect(heldPathWarpOf({ warp: old })).toBeNull();
    expect(heldPathWarpOf({ warp: held(planeOver(box)) })).not.toBeNull();
  });

  it('resolves to none rather than throwing', () => {
    const node = { kind: 'mark', pose: box, data: { path: asPolygonPath(rectPath(0, 0, 10, 10)), warp: old } };
    expect(resolvePathWarp(node as never)).toBeNull();
  });
});

describe('a held warp over a path whose commands changed', () => {
  const path = (second: 'line' | 'move') => {
    const b = new PathBuilder().moveTo(0, 0).lineTo(10, 0);
    (second === 'line' ? b.lineTo(10, 10) : b.moveTo(10, 10)).lineTo(0, 10);
    return b.build();
  };
  const nodeWith = (stored: PolygonPath) => ({
    kind: 'mark', pose: box, data: { path: stored, warp: { ...held(planeOver(box)), source: path('line') } },
  });

  it('resolves to none once a command changes kind, though every point is where it was', () => {
    expect(resolvePathWarp(nodeWith(path('line')) as never)).not.toBeNull();
    expect(resolvePathWarp(nodeWith(path('move')) as never)).toBeNull();
  });
});
