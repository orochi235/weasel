import { expect, it } from 'vitest';
import { asNodeId, createScene, type Paint, type RectPose } from '@weasel-js/core';
import { boxColorOf } from './BoxColorSlider';
import type { StoatData } from './drawBox';
import type { StoatLayer } from './Stoat';

const START = asNodeId('start');

function sceneWith(fill: Extract<StoatData, { role: 'box' }>['fill']) {
  const scene = createScene<StoatData, StoatLayer, RectPose>({ systemLayers: [{ id: 'backdrop' }, { id: 'boxes' }] });
  scene.add({
    id: START, kind: 'mark', layer: 'boxes', pose: { x: 0, y: 0, width: 120, height: 80 },
    data: { role: 'box', fill, stroke: { paint: { color: '#000' }, width: 1 } },
  });
  return scene;
}

it('names a fill outside the palette as such, rather than as the first swatch', () => {
  const paint: Paint = { kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 1, y: 0 }, stops: [{ offset: 0, color: '#9ecae1' }, { offset: 1, color: '#fd8d3c' }] };
  expect(boxColorOf(sceneWith({ paint }), START)).toEqual({ value: 0, valueText: 'A fill outside the palette' });
});

it('holds the slider while the box or its layer is locked, and once it is gone', () => {
  const scene = sceneWith({ paint: { color: '#fcbba1' } });
  expect(boxColorOf(scene, START)).toEqual({ value: 2, valueText: '#fcbba1' });
  scene.setLayerLocked('boxes', true);
  expect(boxColorOf(scene, START).held).toBe('The box is locked');
  scene.setLayerLocked('boxes', false);
  scene.remove(START);
  expect(boxColorOf(scene, START).held).toBe('The box is gone');
});
