import { expect, it } from 'vitest';
import { createScene, type InsertDep } from '@weasel-js/core';
import type { InvocationCtx } from '@weasel-js/routing';
import type { BoxLanding } from './boxLanding';
import { STOAT_SCENE } from './document';
import type { StoatData, StoatLayer } from './model';
import { dropStencilAction } from './stencilDrop';
import { STENCILS } from './stencils';

/** A carry of the first stencil over a canvas whose box insert refuses a locked boxes layer. */
function carry(lockedFirst = false) {
  const scene = createScene<StoatData, StoatLayer>(STOAT_SCENE);
  if (lockedFirst) scene.setLayerLocked('boxes', true);
  const insert: InsertDep = { layer: () => 'boxes', commit: () => null };
  const landing: BoxLanding = () => (scene.layers.find((l) => l.id === 'boxes')?.locked ? 'The boxes layer is locked' : true);
  const at = { x: 80, y: 160 };
  const ctx = {
    deps: { insert, operands: undefined, 'stoat.boxLanding': landing }, world: at, carry: { value: STENCILS[0]!.id },
  } as unknown as InvocationCtx;
  const { invoker } = dropStencilAction;
  if (invoker?.timing !== 'ongoing') throw new Error('A stencil drop is a carry');
  const handle = invoker.start(ctx);
  return { scene, handle, at };
}

const refused = (at: { x: number; y: number }) => [
  expect.objectContaining({ kind: 'polyline', role: 'refused' }),
  { kind: 'reason', at, text: 'The boxes layer is locked' },
];

it('shows where the box would land while its layer is open', () => {
  const { handle } = carry();
  expect(handle.overlay?.()).toMatchObject({ kind: 'insertPreview', shape: 'box' });
});

it('shows the refusal, and why, on a layer locked before the carry', () => {
  const { handle, at } = carry(true);
  expect(handle.overlay?.()).toEqual(refused(at));
});

it('shows the refusal when the layer is locked during the carry, and the landing again once unlocked', () => {
  const { scene, handle, at } = carry();
  scene.setLayerLocked('boxes', true);
  expect(handle.overlay?.()).toEqual(refused(at));
  scene.setLayerLocked('boxes', false);
  expect(handle.overlay?.()).toMatchObject({ kind: 'insertPreview' });
});
