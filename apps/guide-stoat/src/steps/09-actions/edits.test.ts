import { expect, it } from 'vitest';
import { createScene, type RectPose } from '@weasel-js/core';
import { addBox, recolor } from './edits';
import type { StoatData } from './drawBox';
import type { StoatLayer } from './Stoat';

function makeScene() {
  return createScene<StoatData, StoatLayer, RectPose>({ systemLayers: [{ id: 'backdrop' }, { id: 'boxes' }] });
}

it('leaves a locked destination layer untouched', () => {
  const scene = makeScene();
  scene.setLayerLocked('boxes', true);
  addBox(scene);
  expect(scene.nodes.size).toBe(0);
});

it('leaves all fills untouched when any box in the rotation is locked', () => {
  const scene = makeScene();
  addBox(scene);
  addBox(scene);
  const box = scene.renderOrderNodes().find((node) => node.data.role === 'box')!;
  scene.setLocked(box.id, true);
  const before = scene.renderOrderNodes();
  recolor(scene);
  expect(scene.renderOrderNodes()).toEqual(before);
});
