import { asNodeId, createScene, type RectPose } from '@weasel-js/core';
import { expect, it } from 'vitest';
import { connectAction } from './connect';
import type { StoatData } from './model';

const [START, END, OTHER] = ['start', 'end', 'other'].map(asNodeId);
const BOX: StoatData = { role: 'box', fill: { paint: { color: '#111' } }, stroke: { paint: { color: '#222' }, width: 1 } };
const poseAt = (x: number, y: number): RectPose => ({ x, y, width: 20, height: 20 });

function sceneOf(...ids: (typeof START)[]) {
  const scene = createScene<StoatData, string, RectPose>({ systemLayers: [{ id: 'boxes' }] });
  ids.forEach((id, i) => scene.add({ id, kind: 'mark', layer: 'boxes', pose: poseAt(i * 100, 0), data: BOX }));
  return scene;
}

/** A connect drag from Start's handle, over End, still held. */
function setup() {
  const scene = sceneOf(START, END);
  const { invoker } = connectAction;
  if (invoker?.timing !== 'ongoing') throw new Error('Expected an ongoing connect');
  const world = { x: 110, y: 10 };
  const modifiers = { alt: false, shift: false, meta: false, ctrl: false };
  const drag = { start: { x: 40, y: 10 }, current: world, delta: { x: 70, y: 0 } };
  const handle = invoker.start({
    world, modifiers, deps: { scene, nodeAtPoint: () => END },
    drag: { ...drag, affordance: { kind: 'layer:stoat.connect-handle', payload: { from: START } } },
  });
  return {
    scene,
    overlay: () => handle.overlay?.(),
    release: () => handle.onEnd?.({ world, modifiers, deps: {}, drag }, 'commit'),
    links: () => scene.renderOrderNodes().filter((n) => n.data.role === 'link'),
  };
}

it.each([
  ['has no box with the source\'s id', [OTHER, END]],
  ['has another box with the source\'s id', [START, END]],
])('links nothing, and shows no line, once an opened document %s', (_what, ids) => {
  const { scene, overlay, release, links } = setup();
  expect(overlay()).toMatchObject({ kind: 'polyline' });
  scene.loadState(sceneOf(...ids).toJSON());
  expect(overlay()).toBeNull();
  release();
  expect(links()).toEqual([]);
});

it('links from where the source is at the release', () => {
  const { scene, overlay, release, links } = setup();
  scene.setPose(START, poseAt(0, 50));
  expect(overlay()).toMatchObject({ points: [{ x: 10, y: 60 }, { x: 110, y: 10 }] });
  release();
  expect(links()).toMatchObject([{ pose: { x: 10, y: 10, width: 100, height: 50 }, data: { from: START, to: END, rising: true } }]);
});

it('links nothing on a layer locked mid-drag', () => {
  const { scene, release, links } = setup();
  scene.setLayerLocked('boxes', true);
  release();
  expect(links()).toEqual([]);
});

it.each([
  ['hidden', (scene: ReturnType<typeof setup>['scene']) => scene.setHidden(START, true)],
  ['locked', (scene: ReturnType<typeof setup>['scene']) => scene.setLocked(START, true)],
])('links nothing, and shows no line, from a source %s mid-drag', (_how, change) => {
  const { scene, overlay, release, links } = setup();
  change(scene);
  expect(overlay()).toBeNull();
  release();
  expect(links()).toEqual([]);
});

it('links the box last held over when the release was never seen, wherever the pointer came back', () => {
  const scene = sceneOf(START, END, OTHER);
  const { invoker } = connectAction;
  if (invoker?.timing !== 'ongoing') throw new Error('Expected an ongoing connect');
  const modifiers = { alt: false, shift: false, meta: false, ctrl: false };
  // End is at x 100 to 120, Other at 200 to 220.
  const nodeAtPoint = (at: { x: number }) => (at.x >= 200 ? OTHER : at.x >= 100 ? END : null);
  const ctxAt = (x: number, unseenRelease?: true) => ({
    world: { x, y: 10 }, modifiers, deps: { scene, nodeAtPoint },
    drag: { start: { x: 10, y: 10 }, current: { x, y: 10 }, delta: { x: x - 10, y: 0 }, affordance: { kind: 'layer:stoat.connect-handle', payload: { from: START } } },
    ...(unseenRelease ? { unseenRelease } : {}),
  });
  const handle = invoker.start(ctxAt(10));
  handle.onMove?.(ctxAt(110));
  handle.onMove?.(ctxAt(210, true));
  handle.onEnd?.(ctxAt(210, true), 'commit');
  expect(scene.renderOrderNodes().filter((n) => n.data.role === 'link').map((n) => n.data)).toMatchObject([{ from: START, to: END }]);
});
