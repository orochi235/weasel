import { expect, it } from 'vitest';
import type { Fill, NodeShapeEntry, RectPose, SceneNode, Stroke } from '@weasel-js/core';
import { BOX_PAINTER, LANE_PAINTER } from './drawBox';
import type { StoatData, StoatLayer } from './model';

const FILL = { paint: { color: '#9ecae1' } };
const PAINT = { color: '#3182bd' };
const POSE: RectPose = { x: 0, y: 0, width: 120, height: 80 };

/** The fill and stroke of the rect a box is drawn as when it is a few pixels across, or `null` when it draws none. */
function block(fill: Fill, stroke: Stroke): { fill?: unknown; stroke?: unknown } | null {
  const node = { data: { role: 'box', fill, stroke } } as unknown as SceneNode<StoatData, StoatLayer>;
  const rung = BOX_PAINTER.ladder!.rungs.find((r) => r.id === 'block')!;
  const [command] = rung.paint!(node, POSE);
  if (!command) return null;
  if (command.kind !== 'path') throw new Error('a block is a path');
  return { fill: command.fill, stroke: command.stroke };
}

it('draws a box far away in its fill, whatever its outline', () => {
  for (const stroke of [{ paint: PAINT, width: 2 }, { paint: PAINT }, { paint: PAINT, width: { px: 1 } }, { width: 2 }]) {
    expect(block(FILL, stroke)).toMatchObject({ fill: FILL, stroke: undefined });
  }
});

it('outlines a hollow box far away in its stroke, and does not fill it', () => {
  for (const fill of [{}, { paint: { color: 'transparent' } }, { paint: { color: '#9ecae1', opacity: 0 } }, { paint: { color: 'rgba(0, 0, 0, 0)' } }]) {
    const drawn = block(fill, { paint: PAINT, width: 2 });
    expect(drawn).toMatchObject({ stroke: { paint: PAINT } });
    expect(drawn!.fill).toBeUndefined();
  }
});

it('draws nothing far away for a box with neither a fill nor an outline that shows', () => {
  for (const stroke of [{ width: 2 }, { paint: PAINT, width: 0 }, { paint: PAINT, width: { px: 0 } }, { paint: { ...PAINT, opacity: 0 }, width: 2 }, { paint: { color: 'transparent' }, width: 2 }]) {
    expect(block({}, stroke)).toBeNull();
  }
});

it('bounds a lane by its body, its stroke, and its title, so culling can skip it', () => {
  const lane = { data: { role: 'lane', title: 'Lane', fill: FILL, stroke: { paint: PAINT, width: 2 } } } as unknown as SceneNode<StoatData, StoatLayer>;
  const bounds = (LANE_PAINTER as NodeShapeEntry<StoatData, RectPose>).bounds!;
  expect(bounds(lane, { x: 10, y: 10, width: 200, height: 100 }, undefined as never)).toEqual({ x: 8, y: 8, width: 204, height: 104 });
  expect(bounds(lane, { x: 10, y: 10, width: 200, height: 5 }, undefined as never)).toEqual({ x: 8, y: 8, width: 204, height: 24 });
});

it('picks a box by the rounded rect it is drawn as, so an empty corner misses', () => {
  const node = { data: { role: 'box', fill: FILL, stroke: { paint: PAINT, width: 2 } } } as unknown as SceneNode<StoatData, StoatLayer>;
  const painter = BOX_PAINTER as NodeShapeEntry<StoatData, RectPose>;
  const drawn = painter.paint(node, POSE)[0];
  expect(drawn?.kind === 'path' && drawn.path).toEqual(painter.silhouette!(node, POSE, undefined as never));
});

it('bounds the far-away block by its rect and its outline, so culling can skip it', () => {
  const rung = BOX_PAINTER.ladder!.rungs.find((r) => r.id === 'block')!;
  const at = { x: 10, y: 10, width: 120, height: 80 };
  const outlined = { data: { role: 'box', fill: {}, stroke: { paint: PAINT, width: 2 } } } as unknown as SceneNode<StoatData, StoatLayer>;
  expect(rung.bounds!(outlined, at)).toEqual({ x: 8, y: 8, width: 124, height: 84 });
  const filled = { data: { role: 'box', fill: FILL, stroke: { width: 0 } } } as unknown as SceneNode<StoatData, StoatLayer>;
  expect(rung.bounds!(filled, at)).toEqual(at);
});
