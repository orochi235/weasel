import { describe, expect, it } from 'vitest';
import { createScene, type AnyScene } from '@weasel-js/core';
import type { GroupDrawCommand, PathDrawCommand } from '@weasel-js/renderer';
import { createGridPreset } from './preset';
import { expectNear, moveBy } from '../sources/testing/session';

type Pose = { x: number; y: number; width: number; height: number };

function moved(preset: ReturnType<typeof createGridPreset>, x: number, y: number) {
  const scene = createScene<object, 'default', Pose>({ systemLayers: [{ id: 'default', visible: true, locked: false }] });
  const id = scene.add({ kind: 'mark', layer: 'default', pose: { x, y, width: 10, height: 10 }, data: {} });
  return moveBy({ sources: preset.snapSources!, ids: [id], scene: scene as unknown as AnyScene }).by(0, 0);
}

/** The x of a vertical line, or `null` for a horizontal one. */
const lineXs = (c: PathDrawCommand): number | null => {
  const { coords, origin } = c.path as unknown as { coords: Float32Array; origin: { x: number } };
  return coords[0] === coords[2] ? origin.x + coords[0]! : null;
};

describe('createGridPreset', () => {
  it('draws its grid in the grid slot and nowhere else', () => {
    const preset = createGridPreset({ spacing: 20 });
    expect(preset.id).toBe('grid');
    expect(Object.keys(preset.layers!)).toEqual(['grid']);
    expect(preset.layers!.grid!.layer.draw).toBeTypeOf('function');
  });

  it('snaps a move onto its spacing', () => {
    expectNear(moved(createGridPreset({ spacing: 20 }), 23, 38).point, { x: -3, y: 2 });
  });

  it('snaps from the origin it is given', () => {
    // Lines run through 5, 25, 45: the box's left edge, 23, is nearest on x and its center, 43, on y.
    expectNear(moved(createGridPreset({ spacing: 20, snap: { origin: { x: 5, y: 5 } } }), 23, 38).point, { x: 2, y: 2 });
  });

  it('draws its lines where it snaps, whatever corner its bounds start at', () => {
    const preset = createGridPreset({ spacing: 10, bounds: () => ({ x: 3, y: 3, width: 100, height: 100 }) });
    const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };
    const [clipped] = preset.layers!.grid!.layer.draw(undefined, view, { width: 200, height: 200, dpr: 1 });
    const paths = (clipped as GroupDrawCommand).children as PathDrawCommand[];
    const xs = paths.map(lineXs).filter((x): x is number => x !== null);
    expect(xs.length).toBeGreaterThan(0);
    expect(xs.every((x) => x % 10 === 0)).toBe(true);
    // From the bounds' corner, (3, 3), it would snap by (1, 0).
    expectNear(moved(preset, 22, 38).point, { x: -2, y: 2 });
  });

  it('draws without snapping when snap is off', () => {
    expect(createGridPreset({ spacing: 20, snap: false }).snapSources).toEqual([]);
  });

  it('takes its own id, so a canvas can carry two', () => {
    expect(createGridPreset({ id: 'fine', spacing: 5 }).id).toBe('fine');
  });
});
