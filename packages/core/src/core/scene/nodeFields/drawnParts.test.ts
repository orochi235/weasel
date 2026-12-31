import { describe, expect, it } from 'vitest';
import { IDENTITY_POSE_COMPOSITION } from '../posing/composeFrame';
import { DRAWS_CHILDREN, DRAWS_NOTHING, DRAWS_SELF, DRAWS_STAND_IN, drawnParts, partsAtRung } from './drawnParts';
import { nodeGates } from '../nodeState/nodeGates';
import { createScene } from '../scene';

const FULL = { rung: 'full', skip: false };
const BOX = { rung: 'box', skip: true };
const NONE = { rung: 'none', skip: true };

describe('drawnParts', () => {
  it.each([
    ['hidden', { hidden: true }, true, null, DRAWS_NOTHING],
    ['on a layer not drawn', {}, false, null, DRAWS_CHILDREN],
    ['on a layer not drawn, consuming its children', { consumesChildren: true }, false, null, DRAWS_NOTHING],
    ['drawn, consuming its children', { consumesChildren: true }, true, null, DRAWS_SELF],
    ['drawn', {}, true, null, DRAWS_SELF | DRAWS_CHILDREN],
    ['drawn at a full rung', {}, true, FULL, DRAWS_SELF | DRAWS_CHILDREN],
    ['drawn at none', {}, true, NONE, DRAWS_NOTHING],
    ['drawn at a rung that skips children', {}, true, BOX, DRAWS_SELF | DRAWS_STAND_IN],
    ['the same, consuming its children', { consumesChildren: true }, true, BOX, DRAWS_SELF],
  ])('a node %s', (_what, node, layerDraws, pick, want) => {
    expect(partsAtRung(drawnParts(node, layerDraws), pick)).toBe(want);
  });
});

describe('nodeGates.parts', () => {
  const scene = createScene<null, 'on' | 'off', { x: number }>({
    systemLayers: [{ id: 'off', visible: false }, { id: 'on' }], composition: IDENTITY_POSE_COMPOSITION as never,
  });
  const add = (id: string, more: object = {}) => scene.add({ id, kind: 'group', layer: 'on', pose: { x: 0 }, data: null, ...more } as never);
  add('unlit', { layer: 'off' }); add('inUnlit', { parent: 'unlit' });
  add('eater', { consumesChildren: true }); add('eaten', { parent: 'eater' }); add('inEaten', { parent: 'eaten' });
  add('gone', { hidden: true }); add('inGone', { parent: 'gone' });

  it('counts the ancestors that keep a node from being drawn', () => {
    const gates = nodeGates(scene);
    const parts = Object.fromEntries([...scene.nodes.keys()].map((id) => [id, gates.parts(id)]));
    expect(parts).toEqual({
      unlit: DRAWS_CHILDREN, inUnlit: DRAWS_SELF | DRAWS_CHILDREN, eater: DRAWS_SELF, eaten: DRAWS_NOTHING, inEaten: DRAWS_NOTHING,
      gone: DRAWS_NOTHING, inGone: DRAWS_NOTHING,
    });
    expect(gates.parts('absent')).toBe(DRAWS_NOTHING);
  });

  it('takes the layers a view draws in place of the scene’s, for parts alone', () => {
    const gates = nodeGates(scene, (layer) => layer === 'off');
    expect(gates.parts('unlit')).toBe(DRAWS_SELF | DRAWS_CHILDREN);
    expect(gates.parts('inUnlit')).toBe(DRAWS_CHILDREN);
    expect(gates.hidden('unlit')).toBe(true);
    expect(gates.hidden('inUnlit')).toBe(false);
  });
});
