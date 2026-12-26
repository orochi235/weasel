import { describe, expect, it } from 'vitest';
import type { NodeShapeEntry, RectPose, SceneNode } from '@weasel-js/core';
import * as large from './drawBox';
import * as exported from '../40-export/drawBox';
import * as diagram from '../47-diagram/drawBox';
import type { StoatData, StoatLayer } from './model';

type Lane = NodeShapeEntry<StoatData, RectPose>;
const lane = (title: string) => ({
  data: { role: 'lane', title, fill: { paint: { color: '#f4f6f8' } }, stroke: { paint: { color: '#8a94a6' }, width: 2 } },
}) as unknown as SceneNode<StoatData, StoatLayer>;

// With real glyph widths, a lane's title can run past the lane: it starts 8 units in, and a word wider than the room
// left overflows it rather than breaking. Chapters 36, 40, and 47 each have their own copy of the painter.
describe.each<[string, Lane]>([
  ['36-large', (large as unknown as { LANE_PAINTER: Lane }).LANE_PAINTER],
  ['40-export', (exported as unknown as { LANE_PAINTER: Lane }).LANE_PAINTER],
  ['47-diagram', (diagram as unknown as { LANE_PAINTER: Lane }).LANE_PAINTER],
])('%s', (_, painter) => {
  it.each([
    ['a 20-unit lane titled Lane', 'Lane', 20],
    ['a narrow lane with a title of several words', 'Orders waiting for review', 40],
  ])('bounds the title past the lane\'s right edge in %s', (_, title, width) => {
    const bounds = painter.bounds!(lane(title), { x: 0, y: 0, width, height: 60 }, undefined as never)!;
    // The body and its stroke end at width + 2.
    expect(bounds.x + bounds.width).toBeGreaterThan(width + 2);
  });

  it('bounds a wrapped title past the top and bottom of its 20-unit row', () => {
    const bounds = painter.bounds!(lane('Orders waiting for review'), { x: 0, y: 0, width: 40, height: 10 }, undefined as never)!;
    expect(bounds.y).toBeLessThan(-2);
    expect(bounds.y + bounds.height).toBeGreaterThan(20);
  });
});
