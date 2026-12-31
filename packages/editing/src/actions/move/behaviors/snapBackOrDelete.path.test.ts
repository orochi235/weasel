import { describe, expect, it } from 'vitest';
import { snapBackOrDelete } from './snapBackOrDelete';
import { pathOriginProjection } from '@weasel-js/core';
import { polygonFromPoints, type Path } from '@weasel-js/geom';
import type { GestureContext } from '@weasel-js/core/engine';
import { moveEndForTests as moveEnd } from '@weasel-js/core/test-seams';

function ctx(originPose: Path, currentPose: Path): GestureContext<Path> {
  return {
    draggedIds: ['a'],
    origin: new Map([['a', originPose]]),
    current: new Map([['a', currentPose]]),
    snap: null,
    modifiers: { alt: false, shift: false, meta: false, ctrl: false },
    pointer: { worldX: 0, worldY: 0, clientX: 0, clientY: 0 },
    view: null,
    adapter: {
      getNode: (id: string) => ({ id }),
    } as any,
    scratch: {},
  };
}

const TRI = polygonFromPoints([
  { x: 0, y: 0 },
  { x: 10, y: 0 },
  { x: 5, y: 10 },
]);

describe('snapBackOrDelete + pathOriginProjection', () => {
  it('snaps back (returns null) when the Path bounds origin moved less than radius', () => {
    const b = snapBackOrDelete<Path>({
      radius: 5,
      onFreeRelease: 'snap-back',
      origin: pathOriginProjection,
    });
    const moved = pathOriginProjection.translate(TRI, 1, 2); // delta (1,2), |d|≈2.24
    expect(b.onEnd!(ctx(TRI, moved), moveEnd())).toBeNull();
  });

  it('emits a delete op when the Path bounds origin moved beyond radius and policy is delete', () => {
    const b = snapBackOrDelete<Path>({
      radius: 5,
      onFreeRelease: 'delete',
      origin: pathOriginProjection,
    });
    const moved = pathOriginProjection.translate(TRI, 50, 50);
    const ops = b.onEnd!(ctx(TRI, moved), moveEnd());
    expect(Array.isArray(ops)).toBe(true);
    expect((ops as any[])[0].label).toMatch(/delete/i);
  });

  it('measures a Path with no origin given', () => {
    const b = snapBackOrDelete<Path>({ radius: 5, onFreeRelease: 'delete' });
    expect(b.onEnd!(ctx(TRI, pathOriginProjection.translate(TRI, 1, 2)), moveEnd())).toBeNull();
    expect(b.onEnd!(ctx(TRI, pathOriginProjection.translate(TRI, 50, 50)), moveEnd())).toHaveLength(1);
  });

  it('requires an origin for a pose the default cannot read', () => {
    // @ts-expect-error a pose with no `x` and `y`, and no path, needs `origin`
    snapBackOrDelete<{ cx: number; cy: number }>({ radius: 5, onFreeRelease: 'delete' });
  });
});
