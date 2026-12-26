import { expect, it } from 'vitest';
import { createScene } from '@weasel-js/core';
import { takesBox } from './BoxInsert';

it('takes a box on a layer that is shown and unlocked, and on no other', () => {
  const scene = createScene({ systemLayers: [{ id: 'backdrop' }, { id: 'boxes' }] });
  expect(takesBox(scene, 'boxes')).toBe(true);
  scene.setLayerVisible('boxes', false);
  expect(takesBox(scene, 'boxes')).toBe(false);
  scene.setLayerVisible('boxes', true);
  scene.setLayerLocked('boxes', true);
  expect(takesBox(scene, 'boxes')).toBe(false);
});
