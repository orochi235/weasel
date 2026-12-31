import { describe, expect, it } from 'vitest';
import type { NodePaintCtx, NodeShapeEntry, RectPose, SceneNode } from '@weasel-js/core';
import type { Fill, Stroke } from '@weasel-js/paint';
import { BOX_PAINTER, LANE_PAINTER } from './drawBox';
import { textLineBounds } from '@weasel-js/text';
import { STOAT_FONT } from '../26-text/fonts';
import type { StoatData, StoatLayer } from './model';

const FILL = { paint: { color: '#9ecae1' } };
const PAINT = { color: '#3182bd' };
const POSE: RectPose = { x: 0, y: 0, width: 120, height: 80 };
/** A 120-unit box six device pixels across: well inside the block rung. */
const FAR: NodePaintCtx = { pixelScale: 0.05, scale: 0.05 };

// Chapters 36 to 47 draw boxes and lanes with these painters, Chapter 36's.
describe('the box and lane painters', () => {
  const rung = () => BOX_PAINTER.ladder!.rungs.find((r) => r.id === 'block')!;
  const boxNode = (fill: Fill, stroke: Stroke) => ({ data: { role: 'box', fill, stroke } }) as unknown as SceneNode<StoatData, StoatLayer>;

  /** What a box is drawn as when it is a few pixels across: its commands' fill and stroke. */
  function block(fill: Fill, stroke: Stroke, pose = POSE, ctx = FAR) {
    const commands = rung().paint!(boxNode(fill, stroke), pose, ctx);
    return commands.map((command) => {
      if (command.kind !== 'path') throw new Error('a block is a path');
      return { fill: command.fill, stroke: command.stroke };
    });
  }

  it('draws a box far away in its fill alone, while its outline is under a device pixel', () => {
    for (const stroke of [{ paint: PAINT, width: 2 }, { paint: PAINT }, { paint: PAINT, width: { px: 0.5 } }, { width: 2 }]) {
      const drawn = block(FILL, stroke);
      expect(drawn).toMatchObject([{ fill: FILL }]);
      expect(drawn[0]!.stroke).toBeUndefined();
    }
  });

  it('keeps the outline of a small box with a thick stroke, and of a screen-sized one, while it is a pixel or more', () => {
    // A 10-unit box, under a device pixel across per unit at 0.5: five pixels, its 8-unit stroke four.
    const small = { x: 0, y: 0, width: 10, height: 10 };
    const near = { pixelScale: 0.5, scale: 0.5 };
    expect(block(FILL, { paint: PAINT, width: 8 }, small, near)).toMatchObject([{ fill: FILL, stroke: { paint: PAINT } }]);
    expect(block(FILL, { paint: PAINT, width: { px: 1 } })).toMatchObject([{ fill: FILL, stroke: { paint: PAINT } }]);
  });

  it('outlines a hollow box far away in its stroke, and does not fill it', () => {
    for (const fill of [{}, { paint: { color: 'transparent' } }, { paint: { color: '#9ecae1', opacity: 0 } }, { paint: { color: 'rgba(0, 0, 0, 0)' } }]) {
      const [drawn] = block(fill, { paint: PAINT, width: 2 });
      expect(drawn).toMatchObject({ stroke: { paint: PAINT } });
      expect(drawn!.fill).toBeUndefined();
    }
  });

  it('draws nothing far away for a box with neither a fill nor an outline that shows', () => {
    for (const stroke of [{ width: 2 }, { paint: PAINT, width: 0 }, { paint: PAINT, width: { px: 0 } }, { paint: { ...PAINT, opacity: 0 }, width: 2 }, { paint: { color: 'transparent' }, width: 2 }]) {
      expect(block({}, stroke)).toEqual([]);
    }
  });

  it('bounds the block as the full drawing, by the stroke\'s reach', () => {
    const node = boxNode(FILL, { paint: PAINT, width: 8 });
    expect(rung().bounds!(node, POSE, undefined)).toEqual(BOX_PAINTER.bounds!(node, POSE, undefined as never));
    expect(rung().bounds!(node, POSE, undefined)).toEqual({ x: -8, y: -8, width: 136, height: 96 });
  });

  const lane = (title: string) => ({ data: { role: 'lane', title, fill: FILL, stroke: { paint: PAINT, width: 2 } } }) as unknown as SceneNode<StoatData, StoatLayer>;
  const laneBounds = (title: string, pose: RectPose) => LANE_PAINTER.bounds!(lane(title), pose, undefined as never)!;
  const holds = (outer: { x: number; y: number; width: number; height: number }, inner: typeof outer) => (
    outer.x <= inner.x && outer.y <= inner.y
    && outer.x + outer.width >= inner.x + inner.width && outer.y + outer.height >= inner.y + inner.height
  );

  it('bounds a lane by its body and its stroke, its title inside them', () => {
    expect(laneBounds('Lane', { x: 10, y: 10, width: 200, height: 100 })).toEqual({ x: 8, y: 8, width: 204, height: 104 });
  });

  it('bounds a lane shorter than its title row by the title too', () => {
    const bounds = laneBounds('Lane', { x: 10, y: 10, width: 200, height: 5 });
    expect(bounds).toMatchObject({ x: 8, y: 8, width: 204 });
    // The title's line, 11 units of type centered in the 20-unit row, reaches past the lane's bottom.
    expect(bounds.y + bounds.height).toBeGreaterThan(10 + 5 + 2);
  });

  // jsdom measures every glyph 6 pixels wide at any size, so only a browser shows a short word overflowing a narrow lane
  // (drawBox.browser.test.ts). Here the bounds hold the box the text package gives the title, set as the painter sets it.
  it.each([
    ['a 20-unit lane titled Lane', 'Lane', 20],
    ['a narrow lane with a title of several words', 'Orders waiting for review', 40],
    ['a lane narrower than twice the inset', 'Lane', 10],
  ])('bounds the lane and its title as set in %s', (_, title, width) => {
    const pose = { x: 0, y: 0, width, height: 60 };
    const bounds = laneBounds(title, pose);
    expect(holds(bounds, { x: -2, y: -2, width: width + 4, height: 64 })).toBe(true);
    const set = textLineBounds({
      x: 8, y: 0, width: Math.max(0, width - 16), height: 20, verticalAlign: 'center', text: title,
      style: { fontFamily: STOAT_FONT, fontSize: 11, wrap: true },
    })!;
    expect(holds(bounds, set)).toBe(true);
  });

  it('bounds a title past the right edge of a lane narrower than twice the inset', () => {
    const bounds = laneBounds('Lane', { x: 0, y: 0, width: 10, height: 60 });
    expect(bounds.x + bounds.width).toBeGreaterThan(12);
  });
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
