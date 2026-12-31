import { expect, it } from 'vitest';
import { asNodeId, createBareSnapSession, createScene, type RectPose } from '@weasel-js/core';
import type { Action, InvocationCtx, NodeId } from '@weasel-js/routing';
import { connectAction as schemas } from '../20-schemas/connect';
import { connectAction as containers } from '../23-containers/connect';
import { connectAction as followers } from '../25-followers/connect';
import { connectAction as text } from '../26-text/connect';
import { connectAction as clipboard } from '../27-clipboard/connect';
import { connectAction as themes } from '../31-themes/connect';
import { connectAction as forge } from './connect';

type At = { x: number; y: number };
const [FROM, TO] = ['from', 'to'].map(asNodeId);
const START = { x: 50, y: 50 };
const TARGET = { x: 350, y: 50 };

/** Two boxes 100 across, and a connect drag from the first, already begun. */
function dragging(action: Action) {
  const scene = createScene<unknown, 'backdrop' | 'boxes', RectPose>({ systemLayers: [{ id: 'backdrop' }, { id: 'boxes' }] });
  const data = { role: 'box', fill: { paint: { color: '#000' } }, stroke: { paint: { color: '#000' }, width: 1 } };
  scene.add({ id: FROM, kind: 'mark', layer: 'boxes', pose: { x: 0, y: 0, width: 100, height: 100 }, data });
  scene.add({ id: TO, kind: 'mark', layer: 'boxes', pose: { x: 300, y: 0, width: 100, height: 100 }, data });
  const deps = {
    scene,
    nodeAtPoint: (at: At, exclude: readonly NodeId[] = []) => (
      [{ id: FROM, x: 0 }, { id: TO, x: 300 }].find(({ id, x }) => at.x >= x && at.x <= x + 100 && !exclude.includes(id))?.id ?? null
    ),
    snap: { begin: createBareSnapSession },
  };
  const ctxAt = (at: At) => ({
    deps, world: at, modifiers: { shift: false, alt: false, ctrl: false, meta: false },
    drag: { start: START, current: at, affordance: { payload: { from: FROM } } },
  }) as unknown as InvocationCtx;
  if (action.invoker?.timing !== 'ongoing') throw new Error('Expected an ongoing connect');
  return { scene, ctxAt, handle: action.invoker.start(ctxAt(START)) };
}

const STEPS = [
  ['20-schemas', schemas], ['23-containers', containers], ['25-followers', followers], ['26-text', text],
  ['27-clipboard', clipboard], ['31-themes', themes], ['35-forge', forge],
] as unknown as [string, Action][];

it.each(STEPS)('links a box to another in %s', (_step, action) => {
  const { scene, ctxAt, handle } = dragging(action);
  expect(handle.overlay?.()).toBeTruthy();
  handle.onEnd!(ctxAt(TARGET), 'commit');
  expect(scene.nodes.size).toBe(3);
});

it.each(STEPS)('links nothing, shows no line, and does not throw once the source is locked or hidden mid-drag in %s', (_step, action) => {
  const changes: ((scene: ReturnType<typeof dragging>['scene']) => void)[] = [
    (scene) => scene.setLayerLocked('boxes', true),
    (scene) => scene.setLocked(FROM, true),
    (scene) => scene.setHidden(FROM, true),
  ];
  for (const change of changes) {
    const { scene, ctxAt, handle } = dragging(action);
    change(scene);
    expect(handle.overlay?.()).toBeFalsy();
    expect(() => handle.onEnd!(ctxAt(TARGET), 'commit')).not.toThrow();
    expect(scene.nodes.size).toBe(2);
  }
});
