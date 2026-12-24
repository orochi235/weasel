import { expect, it } from 'vitest';
import type { RectPose, SceneNode, Stroke } from '@weasel-js/core';
import { BOX_PAINTER, type StoatData } from './drawBox';
import type { StoatLayer } from './Stoat';

const FILL = { paint: { color: '#9ecae1' } };
const PAINT = { color: '#3182bd' };
const POSE: RectPose = { x: 0, y: 0, width: 120, height: 80 };

/** The color of the one rect a box is drawn as when it is a few pixels across. */
function blockColor(stroke: Stroke): unknown {
  const node = { data: { role: 'box', fill: FILL, stroke } } as unknown as SceneNode<StoatData, StoatLayer>;
  const block = BOX_PAINTER.ladder!.rungs.find((rung) => rung.id === 'block')!;
  const [command] = block.paint!(node, POSE);
  return command?.kind === 'path' ? command.fill : undefined;
}

it('draws a box far away in its outline\'s color, or its fill\'s while the outline is off', () => {
  const outline = blockColor({ paint: PAINT, width: 2 });
  const fill = blockColor({ width: 2 });
  expect(outline).toMatchObject({ paint: PAINT });
  expect(fill).toMatchObject(FILL);
  expect(blockColor({ paint: PAINT })).toEqual(outline);
  expect(blockColor({ paint: PAINT, width: { px: 1 } })).toEqual(outline);
  expect(blockColor({ paint: PAINT, width: 0 })).toEqual(fill);
  expect(blockColor({ paint: PAINT, width: { px: 0 } })).toEqual(fill);
});
