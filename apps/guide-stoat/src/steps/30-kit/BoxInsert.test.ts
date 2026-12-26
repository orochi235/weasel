import { expect, it } from 'vitest';
import { createScene } from '@weasel-js/core';
import { boxPaint, takesBox } from './BoxInsert';

it('takes a box on a layer that is shown and unlocked, and on no other', () => {
  const scene = createScene({ systemLayers: [{ id: 'backdrop' }, { id: 'boxes' }] });
  expect(takesBox(scene, 'boxes')).toBe(true);
  scene.setLayerVisible('boxes', false);
  expect(takesBox(scene, 'boxes')).toBe(false);
  scene.setLayerVisible('boxes', true);
  scene.setLayerLocked('boxes', true);
  expect(takesBox(scene, 'boxes')).toBe(false);
});

it('paints a box in the style given, none where it names null, and the colors given where it names nothing', () => {
  const colors = { fill: '#fff', stroke: '#000' };
  expect(boxPaint({ fill: null, stroke: null }, colors)).toEqual({ fill: {}, stroke: { width: 2 } });
  expect(boxPaint(undefined, colors)).toEqual({
    fill: { paint: { color: '#fff' } }, stroke: { paint: { color: '#000' }, width: 2 },
  });
  expect(boxPaint({ fill: { color: '#f00' }, strokeWidth: 4 }, colors)).toEqual({
    fill: { paint: { color: '#f00' } }, stroke: { paint: { color: '#000' }, width: 4 },
  });
});
