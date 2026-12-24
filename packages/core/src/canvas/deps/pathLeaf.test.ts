import { describe, expect, it } from 'vitest';
import { pathInWorld, polygonFromPoints, type PathInWorldPose, type PolygonPath } from '@weasel-js/geom';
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
});
