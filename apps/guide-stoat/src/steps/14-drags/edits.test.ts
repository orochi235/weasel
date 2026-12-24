import { createScene, type RectPose } from '@weasel-js/core';
import { expect, it } from 'vitest';
import type { StoatData } from './drawBox';
import { addBox, canRecolor } from './edits';
import type { StoatLayer } from './Stoat';

it('offers Recolor only with two boxes to trade fills', () => {
  const scene = createScene<StoatData, StoatLayer, RectPose>({ systemLayers: [{ id: 'boxes' }] });
  expect(canRecolor(scene)).toBe('At least two boxes are needed');
  addBox(scene);
  expect(canRecolor(scene)).toBe('At least two boxes are needed');
  addBox(scene);
  expect(canRecolor(scene)).toBe(true);
});
