import { createScene, type RectPose } from '@weasel-js/core';
import { expect, it } from 'vitest';
import type { StoatData } from './drawBox';
import { addBox, canAddBox } from './edits';
import type { StoatLayer } from './Stoat';

it('refuses to add a box to a document with no boxes layer', () => {
  const scene = createScene<StoatData, StoatLayer, RectPose>({ systemLayers: [{ id: 'backdrop' }, { id: 'boxes' }] });
  const backdropOnly = createScene<StoatData, StoatLayer, RectPose>({ systemLayers: [{ id: 'backdrop' }] });
  expect(canAddBox(scene)).toBe(true);
  scene.loadState(backdropOnly.toJSON());
  expect(canAddBox(scene)).toBe('There is no boxes layer');
  addBox(scene);
  expect(scene.renderOrderNodes()).toHaveLength(0);
});
