import { expect, it } from 'vitest';
import type { ActionDeps } from '@weasel-js/routing';
import type { Paint } from '@weasel-js/paint';
import { ID, createFirstScene } from './document';
import { boxWithColor } from './edits';
import { paintAction } from './paint';

const COLOR = '#ffeda0';

/** A new document with Start filled with `paint`, and ways to run Paint on it and read its fill. */
function startWith(paint: Paint) {
  const scene = createFirstScene();
  const data = scene.get(ID.start)!.data;
  if (data?.role !== 'box') throw new Error('Start is a box');
  scene.untracked(() => scene.update(ID.start, { data: { ...data, fill: { paint } } }));
  const run = () => {
    const { invoker } = paintAction;
    if (invoker?.timing !== 'immediate') throw new Error('Paint is one step');
    invoker.run({ scene, operands: { get: () => [ID.start] }, 'stoat.color': COLOR } as unknown as ActionDeps);
  };
  const fill = () => {
    const now = scene.get(ID.start)?.data;
    return now?.role === 'box' ? now.fill.paint : undefined;
  };
  return { scene, run, fill };
}

it('paints a half-opaque box at the opacity it had, as the color slider does, and one undo puts it back', () => {
  const paint: Paint = { color: '#123456', opacity: 0.5 };
  const { scene, run, fill } = startWith(paint);
  expect(boxWithColor(scene, ID.start, COLOR)).toMatchObject({ fill: { paint: { color: COLOR, opacity: 0.5 } } });
  run();
  expect(fill()).toMatchObject({ color: COLOR, opacity: 0.5 });
  scene.undo();
  expect(fill()).toEqual(paint);
});

it('paints a gradient box one color', () => {
  const { run, fill } = startWith({
    kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 1, y: 0 },
    stops: [{ offset: 0, color: '#9ecae1' }, { offset: 1, color: '#fd8d3c' }],
  });
  run();
  expect(fill()).toMatchObject({ color: COLOR });
  expect(fill()).not.toHaveProperty('stops');
});
