import { describe, expect, it } from 'vitest';
import { pathInWorld, polygonFromPoints, type PathInWorldPose, type PolygonPath } from '@weasel-js/geom';
import { AUTO_POSE_DESCRIPTOR } from 'core/geometry/autoPoseDescriptor';
import { RECT_POSE_DESCRIPTOR } from 'core/geometry/poseDescriptor';
import { drawnPose, storePiece } from './pathLeaf';

describe('storePiece', () => {
  it('stores a piece cut from a leaf squashed flat so that it draws where it was cut', () => {
    const world = { x: 0, y: 0, width: 10, height: 10, rotation: 0.5, transform: [1, 0, 0, 0] as const };
    const drawn = drawnPose(RECT_POSE_DESCRIPTOR as never, world)!;
    const piece = polygonFromPoints([{ x: 0, y: 5 }, { x: 4, y: 5 }, { x: 8, y: 5 }]);
    const stored = storePiece(drawn, piece);
    const back = pathInWorld(stored.path, stored.pose as PathInWorldPose) as PolygonPath;
    Array.from(piece.coords).forEach((v, i) => { expect(back.coords[i]).toBeCloseTo(v, 6); });
  });

  it('stores a piece wider than the flat leaf it came from, as a line\'s outline is', () => {
    const world = { x: 0, y: 0, width: 0, height: 40, rotation: 0.5, transform: [1, 0, 0.5, 1] as const };
    const drawn = drawnPose(RECT_POSE_DESCRIPTOR as never, world)!;
    const piece = polygonFromPoints([{ x: -1, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 40 }, { x: -1, y: 40 }]);
    const stored = storePiece(drawn, piece);
    const back = pathInWorld(stored.path, stored.pose as PathInWorldPose) as PolygonPath;
    Array.from(piece.coords).forEach((v, i) => { expect(back.coords[i]! + ((i % 2 ? back.origin?.y : back.origin?.x) ?? 0)).toBeCloseTo(v, 4); });
    expect(stored.pose).toMatchObject({ rotation: 0.5, transform: [1, 0, 0.5, 1] });
  });

  /** `pathInWorld` of what `storePiece` stores for `piece`, cut from a leaf at `world`, as absolute points. */
  function storedPoints(g: unknown, world: object, piece: PolygonPath): number[] {
    const stored = storePiece(drawnPose(g as never, world)!, piece);
    const back = pathInWorld(stored.path, stored.pose as PathInWorldPose) as PolygonPath;
    return Array.from(back.coords, (v, i) => v + ((i % 2 ? back.origin?.y : back.origin?.x) ?? 0));
  }

  it('stores widened rect-kind outlines in their drawn position', () => {
    const piece = polygonFromPoints([{ x: 5, y: 3 }, { x: 7, y: 2 }, { x: 30, y: 30 }, { x: 28, y: 31 }]);
    for (const size of [{ width: 0, height: 40 }, { width: 40, height: 0 }]) {
      for (const frame of [{ rotation: 0.7 }, { transform: [1, 0, 0.5, 1] }, { rotation: 0.3, transform: [1, 0, 0.5, 1] }]) {
        const world = { kind: 'rect', x: 10, y: 5, ...size, ...frame };
        const got = storedPoints(AUTO_POSE_DESCRIPTOR, world, piece);
        Array.from(piece.coords).forEach((v, i) => { expect(got[i]).toBeCloseTo(v, 4); });
      }
    }
  });

  it('stores the outline of a vertical, a horizontal, a turned, and a transformed line where it was drawn', () => {
    const noTransform = { ...RECT_POSE_DESCRIPTOR, withTransform: undefined };
    const cases: Array<[unknown, object, PolygonPath]> = [
      [RECT_POSE_DESCRIPTOR, { x: 10, y: 0, width: 0, height: 40 },
        polygonFromPoints([{ x: 9, y: 0 }, { x: 11, y: 0 }, { x: 11, y: 40 }, { x: 9, y: 40 }])],
      [RECT_POSE_DESCRIPTOR, { x: 0, y: 10, width: 40, height: 0 },
        polygonFromPoints([{ x: 0, y: 9 }, { x: 40, y: 9 }, { x: 40, y: 11 }, { x: 0, y: 11 }])],
      [RECT_POSE_DESCRIPTOR, { x: 10, y: 0, width: 0, height: 40, rotation: 0.7 },
        polygonFromPoints([{ x: 5, y: 3 }, { x: 7, y: 2 }, { x: 30, y: 30 }, { x: 28, y: 31 }])],
      [noTransform, { x: 10, y: 0, width: 0, height: 40, rotation: 0.3, transform: [1, 0, 0.5, 1] as const },
        polygonFromPoints([{ x: 9, y: 0 }, { x: 11, y: 0 }, { x: 31, y: 40 }, { x: 29, y: 40 }])],
    ];
    for (const [g, world, piece] of cases) {
      const got = storedPoints(g, world, piece);
      Array.from(piece.coords).forEach((v, i) => { expect(got[i]).toBeCloseTo(v, 4); });
    }
  });
});
