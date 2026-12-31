import { expect, it } from 'vitest';
import {
  SNAP_ANGLE_STEP, asNodeId, createBareSnapSession, createScene, type RectPose, type SnapBegin, type SnapSession,
} from '@weasel-js/core';
import type { InvocationCtx, NodeId } from '@weasel-js/routing';
import { connectAction } from './connect';
import type { StoatData, StoatLayer } from '../18-picking/model';

type At = { x: number; y: number };
const FROM = asNodeId('from');
const TO = asNodeId('to');
/** The centers of the two boxes, and a point inside the target near its left edge. */
const START = { x: 50, y: 50 };
const TARGET = { x: 350, y: 50 };
const INSIDE_EDGE = { x: 303, y: 60 };

interface Drag {
  /** What is drawn under a point, topmost first. */
  under?: (at: At) => NodeId[];
  begin?: (req: SnapBegin) => SnapSession;
}

/** Boxes 100 across, the source at the origin and the target 300 to its right, each where `ids` names one. */
function boxes(ids: readonly NodeId[] = [FROM, TO]) {
  const scene = createScene<StoatData, StoatLayer, RectPose>({ systemLayers: [{ id: 'backdrop' }, { id: 'boxes' }] });
  const box = { role: 'box', fill: { paint: { color: '#000' } }, stroke: { paint: { color: '#000' }, width: 1 } } as const;
  ids.forEach((id, i) => scene.add({ id, kind: 'mark', layer: 'boxes', pose: { x: i * 300, y: 0, width: 100, height: 100 }, data: box }));
  return scene;
}

/** Two boxes 100 across, and a connect drag from the first, already begun. */
function dragging({ under, begin }: Drag = {}) {
  const scene = boxes();
  const overTo = (at: At) => (at.x >= 300 && at.x <= 400 && at.y >= 0 && at.y <= 100 ? [TO] : []);
  const deps = {
    scene,
    nodeAtPoint: (at: At, exclude: readonly NodeId[] = []) => (under ?? overTo)(at).find((id) => !exclude.includes(id)) ?? null,
    snap: { begin: begin ?? createBareSnapSession },
  };
  const ctxAt = (at: At, shift = false) => ({
    deps, world: at, modifiers: { shift, alt: false, ctrl: false, meta: false },
    drag: { start: START, current: at, affordance: { payload: { from: FROM } } },
  }) as unknown as InvocationCtx;
  if (connectAction.invoker?.timing !== 'ongoing') throw new Error('Expected an ongoing connect');
  const handle = connectAction.invoker.start(ctxAt(START));
  const links = () => scene.renderOrderNodes().flatMap((n) => (n.data.role === 'link' ? [n] : []));
  return { scene, ctxAt, handle, links, overlay: () => handle.overlay?.() };
}

/** A snap session that puts every point at `at`, as a guide or a center would. */
const snapsTo = (at: At) => () => ({ at: () => ({ point: at, held: true, marks: [] }), end: () => {} }) as unknown as SnapSession;

it.each([INSIDE_EDGE, TARGET])('links to the box under links drawn over it, at $x, $y', (at) => {
  const link = asNodeId('front-link');
  const { scene, ctxAt, handle, links } = dragging({ under: () => [link, TO] });
  scene.add({ id: link, kind: 'mark', layer: 'boxes', pose: { x: 50, y: 50, width: 300, height: 0 }, data: { role: 'link', from: FROM, to: TO, rising: false } });
  handle.onEnd!(ctxAt(at), 'commit');
  expect(links()).toHaveLength(2);
});

it('links to the box under the pointer when a guide pulls the end off it', () => {
  const { ctxAt, handle, links } = dragging({ begin: snapsTo({ x: 298, y: 60 }) });
  handle.onEnd!(ctxAt(INSIDE_EDGE), 'commit');
  expect(links()).toMatchObject([{ data: { from: FROM, to: TO } }]);
});

it('links to nothing off every box, or where Shift holds the end off the box under the pointer', () => {
  const pulled = dragging({ begin: snapsTo({ x: 298, y: 60 }) });
  pulled.handle.onEnd!(pulled.ctxAt({ x: 290, y: 60 }), 'commit');
  expect(pulled.links()).toEqual([]);
  const held = dragging({ begin: snapsTo({ x: 298, y: 60 }) });
  held.handle.onEnd!(held.ctxAt(INSIDE_EDGE, true), 'commit');
  expect(held.links()).toEqual([]);
});

it.each([
  ['has no box with the source\'s id', [asNodeId('other'), TO]],
  ['has another box with the source\'s id', [FROM, TO]],
])('links nothing, and shows no line, once an opened document %s', (_what, ids) => {
  const { scene, ctxAt, handle, links, overlay } = dragging();
  expect(overlay()).toMatchObject({ kind: 'polyline' });
  scene.loadState(boxes(ids).toJSON());
  expect(overlay()).toBeNull();
  handle.onEnd!(ctxAt(TARGET), 'commit');
  expect(links()).toEqual([]);
});

it('draws and links from where the source is at the release, after it moved mid-drag', () => {
  const { scene, ctxAt, handle, links, overlay } = dragging();
  scene.setPose(FROM, { x: 0, y: 200, width: 100, height: 100 });
  handle.onMove!(ctxAt(TARGET));
  expect(overlay()).toMatchObject({ points: [{ x: 50, y: 250 }, TARGET] });
  handle.onEnd!(ctxAt(TARGET), 'commit');
  expect(links()).toMatchObject([{ pose: { x: 50, y: 50, width: 300, height: 200 }, data: { from: FROM, to: TO, rising: true } }]);
});

it.each([
  ['hidden', (scene: ReturnType<typeof boxes>) => scene.setHidden(FROM, true)],
  ['locked', (scene: ReturnType<typeof boxes>) => scene.setLocked(FROM, true)],
  ['on a layer locked', (scene: ReturnType<typeof boxes>) => scene.setLayerLocked('boxes', true)],
])('links nothing from a source %s mid-drag', (_what, change) => {
  const { scene, ctxAt, handle, links } = dragging();
  change(scene);
  handle.onEnd!(ctxAt(TARGET), 'commit');
  expect(links()).toEqual([]);
});

it('links nothing on a release over the source, even where it covers another box', () => {
  // The source drawn over the target's center: the pick finds it first.
  const { ctxAt, handle, links } = dragging({ under: (at) => (at.x >= 300 && at.x <= 400 ? [FROM, TO] : []) });
  handle.onEnd!(ctxAt(TARGET), 'commit');
  expect(links()).toEqual([]);
});

it('offers no center under the source, and holds the line to angle steps under Shift', () => {
  let asked: SnapBegin | undefined;
  const { scene } = dragging({
    under: (at) => (at.x >= 300 && at.x <= 400 ? [FROM, TO] : []),
    begin: (req) => {
      asked = req;
      return createBareSnapSession(req);
    },
  });
  expect(asked?.constrain).toEqual({ step: SNAP_ANGLE_STEP });
  const offered = [...asked!.sources![0]!.collect({
    scene, drawnBox: (id: NodeId) => scene.get(id)?.pose, exclude: [FROM], probes: [{ id: 'p', at: TARGET }],
    inReach: () => true,
  } as never)];
  expect(offered).toEqual([]);
});

it('skips a release the page never saw', () => {
  const { ctxAt, handle, links } = dragging();
  handle.onMove!(ctxAt({ x: 200, y: 50 }));
  handle.onEnd!({ ...ctxAt(TARGET), unseenRelease: true } as InvocationCtx, 'commit');
  expect(links()).toEqual([]);
});
