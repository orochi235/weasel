import { asNodeId, createScene, type RectPose } from '@weasel-js/core';
import { expect, it } from 'vitest';
import type { StoatData, StoatLayer } from './model';
import { canMoveDown, reachOfPages, staysInReach } from './reach';

const BORDER = { paint: { color: '#8a94a6' }, width: 1 };
const LIMIT = { x: 0, y: 0, width: 100, height: 100 };

it('reads a nested node in world, through its parent', () => {
  const scene = createScene<StoatData, StoatLayer, RectPose>({ systemLayers: [{ id: 'boxes' }] });
  const outer = scene.add({ kind: 'group', layer: 'boxes', pose: { x: 0, y: 50, width: 100, height: 50 }, data: { role: 'group', border: BORDER } });
  const inner = scene.add({ parent: outer, kind: 'group', layer: 'boxes', pose: { x: 0, y: 0, width: 20, height: 20 }, data: { role: 'group', border: BORDER } });
  expect(staysInReach(scene, inner, { x: 0, y: 30, width: 20, height: 20 }, LIMIT)).toBe(true);
  // In its parent's frame y = 40 is world y = 90, so its bottom would be at 110.
  expect(staysInReach(scene, inner, { x: 0, y: 40, width: 20, height: 20 }, LIMIT)).toBe(false);
  expect(canMoveDown(scene, asNodeId('missing'), LIMIT)).toBe(false);
});

it('grows the pages box by the margin, or the empty box when there are no pages', () => {
  expect(reachOfPages([{ id: 'p', index: 0, x: 0, y: 0, width: 600, height: 300 }], LIMIT))
    .toEqual({ x: -200, y: -200, width: 1000, height: 700 });
  expect(reachOfPages([], LIMIT)).toEqual({ x: -200, y: -200, width: 500, height: 500 });
});
