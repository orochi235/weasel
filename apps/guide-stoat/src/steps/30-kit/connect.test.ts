import { expect, it } from 'vitest';
import {
  asNodeId, createBareSnapSession, createScene, type InvocationCtx, type NodeId, type RectPose, type SnapBegin,
  type SnapSession,
} from '@weasel-js/core';
import { actionItems } from '@weasel-js/routing';
import { connectAction, grabHandleAction, linkable } from './connect';
import { ID, STOAT_SCENE } from '../27-clipboard/document';
import type { StoatData, StoatLayer } from '../27-clipboard/model';

const [FROM, TO, OVER] = ['from', 'to', 'over'].map(asNodeId);
const BOX: StoatData = { role: 'box', fill: { paint: { color: '#000' } }, stroke: { paint: { color: '#000' }, width: 1 } };

it.each<[string, StoatData]>([
  ['a link', { role: 'link', stroke: { paint: { color: '#000' }, width: 1 } }],
  ['a picture', { image: { src: 'data:,' } } as unknown as StoatData],
])('links to the box whose center is under %s', (_what, data) => {
  const scene = createScene<StoatData, StoatLayer, RectPose>({ systemLayers: [{ id: 'backdrop' }, { id: 'boxes' }] });
  const add = (id: NodeId, x: number, of: StoatData) => (
    scene.add({ id, kind: 'mark', layer: 'boxes', pose: { x, y: 0, width: 100, height: 100 }, data: of })
  );
  add(FROM, 0, BOX);
  add(TO, 300, BOX);
  add(OVER, 300, data);
  const at = { x: 350, y: 50 };
  const ctx = {
    deps: {
      scene, snap: { begin: createBareSnapSession },
      // What is drawn at the target's center, topmost first.
      nodeAtPoint: (_at: unknown, exclude: readonly NodeId[] = []) => [OVER, TO].find((id) => !exclude.includes(id)) ?? null,
    },
    world: at, modifiers: { shift: false, alt: false, ctrl: false, meta: false },
    drag: { start: { x: 50, y: 50 }, current: at, affordance: { payload: { from: FROM } } },
  } as unknown as InvocationCtx;
  if (connectAction.invoker?.timing !== 'ongoing') throw new Error('Expected an ongoing connect');
  connectAction.invoker.start(ctx).onEnd!(ctx, 'commit');
  expect(scene.renderOrderNodes().at(-1)).toMatchObject({ dependsOn: [FROM, TO], data: { role: 'link' } });
});

it('offers the connection handle\'s click action in no palette, menu, or bar', () => {
  expect(actionItems(grabHandleAction)).toEqual([]);
});

type StoatScene = ReturnType<typeof firstScene>;
type At = { x: number; y: number };

const firstScene = () => createScene<StoatData, StoatLayer, RectPose>(STOAT_SCENE);

/** A snap session that puts every point at `to`, as a guide or a center would. */
const snapsTo = (to: At) => () => ({ at: () => ({ point: to, held: true, marks: [] }), end: () => {} }) as unknown as SnapSession;

/** A canvas 650 pixels wide at the client origin. */
const SURFACE = { getBoundingClientRect: () => ({ left: 0, top: 0, right: 650, bottom: 400 }) } as unknown as HTMLElement;

/** Starts a drag from Start's handle, with `under(p)` the nodes drawn at `p`, topmost first. */
function press(scene: StoatScene, { under, snap = createBareSnapSession }: {
  under: (at: At) => readonly NodeId[]; snap?: (req: SnapBegin) => SnapSession;
}) {
  const deps = {
    scene,
    nodeAtPoint: (p: At, exclude: readonly NodeId[] = []) => under(p).find((id) => !exclude.includes(id)) ?? null,
    snap: { begin: snap },
    inputSurface: SURFACE,
  };
  const ctxAt = (p: At, { shift = false, screen = p }: { shift?: boolean; screen?: At } = {}) => ({
    deps, world: p, screen, modifiers: { shift, alt: false, ctrl: false, meta: false },
    drag: { start: { x: 160, y: 80 }, current: p, affordance: { payload: { from: ID.start } } },
  }) as unknown as InvocationCtx;
  const { invoker } = connectAction;
  if (invoker?.timing !== 'ongoing') throw new Error('Connect is a drag');
  const before = new Set(scene.nodes.keys());
  const handle = invoker.start(ctxAt({ x: 160, y: 80 }));
  return {
    handle,
    /** Lets go at `at` and answers what the new links join. */
    release(at: At, opts?: { shift?: boolean; screen?: At }) {
      handle.onEnd?.(ctxAt(at, opts), 'commit');
      return [...scene.nodes.values()].filter((node) => !before.has(node.id)).map((node) => node.dependsOn);
    },
  };
}

/** Work's rect in the world: its group's corner at (210, 30) on the first page, plus its own at (10, 10). */
const overWork = (at: At) => (at.x >= 220 && at.x <= 340 && at.y >= 40 && at.y <= 120 ? [ID.work, ID.group] : []);
const WORK = { x: 260, y: 60 };

it('links a box in view, and nothing when let go on the source, even over a box it covers', () => {
  expect(press(firstScene(), { under: overWork }).release(WORK)).toEqual([[ID.start, ID.work]]);
  expect(press(firstScene(), { under: () => [ID.start, ID.work] }).release(WORK)).toEqual([]);
});

it('links the box under the pointer when a guide pulls the end just off it, but not under Shift', () => {
  expect(press(firstScene(), { under: overWork, snap: snapsTo({ x: 218, y: 60 }) }).release({ x: 225, y: 60 }))
    .toEqual([[ID.start, ID.work]]);
  expect(press(firstScene(), { under: overWork, snap: snapsTo({ x: 218, y: 60 }) }).release({ x: 225, y: 60 }, { shift: true }))
    .toEqual([]);
});

it('asks the snap to hold the line to angle steps under Shift', () => {
  let asked: SnapBegin | undefined;
  press(firstScene(), { under: () => [], snap: (req) => ((asked = req), createBareSnapSession(req)) });
  expect(asked?.constrain).toEqual({ step: expect.any(Number) });
});

it('draws the preview from where the source is now, and nothing once it has left the scene', () => {
  const scene = firstScene();
  const { handle } = press(scene, { under: () => [] });
  expect(handle.overlay?.()).toMatchObject({ points: [{ x: 100, y: 80 }, expect.anything()] });
  scene.setPose(ID.start, { x: 80, y: 40, width: 120, height: 80 });
  expect(handle.overlay?.()).toMatchObject({ points: [{ x: 140, y: 80 }, expect.anything()] });
  scene.remove(ID.start);
  expect(handle.overlay?.()).toBeFalsy();
});

it('links nothing once the source has left the scene, even for a new box with its id', () => {
  const scene = firstScene();
  const gone = press(scene, { under: overWork });
  scene.remove(ID.start);
  expect(gone.release(WORK)).toEqual([]);
  const reloaded = firstScene();
  const drag = press(reloaded, { under: overWork });
  const { kind, layer, parent, pose, data } = reloaded.get(ID.start)!;
  reloaded.remove(ID.start);
  reloaded.add({ id: ID.start, kind, layer, parent, pose, data } as never);
  expect(drag.release(WORK)).toEqual([]);
});

it.each<[string, (scene: StoatScene) => void]>([
  ['the source is locked', (scene) => scene.setLocked(ID.start, true)],
  ['the source is hidden', (scene) => scene.setHidden(ID.start, true)],
  ['the boxes layer is locked', (scene) => scene.setLayerLocked('boxes', true)],
  ['the page is locked', (scene) => scene.setLocked(ID.page1, true)],
])('links nothing, and does not throw, once %s', (_what, change) => {
  const scene = firstScene();
  const drag = press(scene, { under: overWork });
  change(scene);
  expect(drag.release(WORK)).toEqual([]);
});

it('links nothing when let go outside the canvas the drag began on', () => {
  expect(press(firstScene(), { under: overWork }).release(WORK, { screen: { x: 740, y: 80 } })).toEqual([]);
});

it('links nothing to a box the source touches or overlaps, which would leave the link no line', () => {
  const scene = firstScene();
  scene.setPose(ID.start, { x: 180, y: 40, width: 120, height: 80 });
  expect(press(scene, { under: overWork }).release(WORK)).toEqual([]);
});

it('takes the source into account when it decides a release', () => {
  const scene = firstScene();
  const pressed = scene.incarnation(ID.start)!;
  expect(linkable(scene, ID.start, pressed, ID.work)).toBe(true);
  expect(linkable(scene, ID.start, pressed, ID.start)).toBe(false);
  expect(linkable(scene, ID.start, pressed, null)).toBe(false);
});
