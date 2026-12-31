import { expect, it } from 'vitest';
import { createScene, type RectPose } from '@weasel-js/core';
import type { ActionDeps } from '@weasel-js/routing';
import type { Paint } from '@weasel-js/paint';
import { ID, STOAT_SCENE } from './document';
import type { StoatData, StoatLayer } from './model';
import { paintAction } from './paint';

it('paints a half-opaque box at the opacity it had, and one undo puts it back', () => {
  const scene = createScene<StoatData, StoatLayer, RectPose>(STOAT_SCENE);
  const data = scene.get(ID.start)!.data;
  if (data?.role !== 'box') throw new Error('Start is a box');
  const paint: Paint = { color: '#123456', opacity: 0.5 };
  scene.untracked(() => scene.update(ID.start, { data: { ...data, fill: { paint } } }));
  const { invoker } = paintAction;
  if (invoker?.timing !== 'immediate') throw new Error('Paint is one step');
  invoker.run({ scene, operands: { get: () => [ID.start] }, 'stoat.color': '#ffeda0' } as unknown as ActionDeps);
  const fill = () => { const now = scene.get(ID.start)?.data; return now?.role === 'box' ? now.fill.paint : undefined; };
  expect(fill()).toEqual({ color: '#ffeda0', opacity: 0.5 });
  scene.undo();
  expect(fill()).toEqual(paint);
});
