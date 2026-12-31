import { expect, it } from 'vitest';
import {
  asNodeId, createBareSnapSession, createScene, type RectPose, type SnapBegin, type SnapSession,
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

/** Two boxes 100 across, and a connect drag from the first, already begun. */
function dragging({ under, begin }: Drag = {}) {
  const scene = createScene<StoatData, StoatLayer, RectPose>({ systemLayers: [{ id: 'backdrop' }, { id: 'boxes' }] });
  const box = { role: 'box', fill: { paint: { color: '#000' } }, stroke: { paint: { color: '#000' }, width: 1 } } as const;
  scene.add({ id: FROM, kind: 'mark', layer: 'boxes', pose: { x: 0, y: 0, width: 100, height: 100 }, data: box });
  scene.add({ id: TO, kind: 'mark', layer: 'boxes', pose: { x: 300, y: 0, width: 100, height: 100 }, data: box });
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
  return { scene, ctxAt, handle, links };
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

it("holds the line's end to a 15 degree ray from the source's center while Shift is held", () => {
  const { ctxAt, handle } = dragging();
  handle.onMove!(ctxAt({ x: 150, y: 140 }, true));
  const shown = handle.overlay!() as unknown as { points: [At, At] };
  const [from, to] = shown.points;
  expect(from).toEqual(START);
  const steps = Math.atan2(to.y - from.y, to.x - from.x) / (Math.PI / 12);
  expect(steps).toBeCloseTo(3, 6);
  handle.onMove!(ctxAt({ x: 150, y: 140 }));
  expect((handle.overlay!() as unknown as typeof shown).points[1]).toEqual({ x: 150, y: 140 });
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

it('links the box last held over when the release was never seen, wherever the pointer came back', () => {
  const { ctxAt, handle, links } = dragging();
  handle.onMove!(ctxAt(TARGET));
  // The pointer comes back over empty page: the move fed before the end, and the end, both carry the flag.
  const back = { ...ctxAt({ x: 200, y: 300 }), unseenRelease: true } as InvocationCtx;
  handle.onMove!(back);
  handle.onEnd!(back, 'commit');
  expect(links().map((n) => n.data)).toMatchObject([{ from: FROM, to: TO }]);
});

/** What `dragging` puts under a point with both boxes in play, topmost first: `from`, then `to` where it is drawn. */
const overBoth = (scene: { get: (id: NodeId) => { pose: RectPose } | undefined }) => (at: At) => [FROM, TO].filter((id) => {
  const pose = scene.get(id)?.pose;
  return pose && at.x >= pose.x && at.x <= pose.x + pose.width && at.y >= pose.y && at.y <= pose.y + pose.height;
});

/** A connect drag whose pick sees the boxes where they are now. */
function draggingBoth(begin?: (req: SnapBegin) => SnapSession) {
  let scene: ReturnType<typeof dragging>['scene'] | undefined;
  const drag = dragging({ under: (at) => overBoth(scene!)(at), ...(begin ? { begin } : {}) });
  scene = drag.scene;
  return drag;
}

it('draws and links nothing once the source has left the scene, even for a new box with its id', () => {
  const removed = draggingBoth();
  removed.scene.remove(FROM);
  expect(removed.handle.overlay!()).toBeFalsy();
  removed.handle.onEnd!(removed.ctxAt(TARGET), 'commit');
  expect(removed.links()).toEqual([]);

  const replaced = draggingBoth();
  const { kind, layer, pose, data } = replaced.scene.get(FROM)!;
  replaced.scene.remove(FROM);
  replaced.scene.add({ id: FROM, kind, layer, pose, data } as never);
  replaced.handle.onEnd!(replaced.ctxAt(TARGET), 'commit');
  expect(replaced.links()).toEqual([]);
});

it.each([false, true])('links a source moved mid-drag from where it is now, Shift %s', (shift) => {
  const asked: At[] = [];
  const { scene, ctxAt, handle, links } = draggingBoth((req) => {
    asked.push(req.origin!);
    return createBareSnapSession(req);
  });
  // Start moves under Target, so Target's center is straight up from Start's.
  scene.setPose(FROM, { x: 300, y: 200, width: 100, height: 100 });
  // A move renews the session, so the rays Shift holds to start at the moved center.
  handle.onMove!(ctxAt({ x: 355, y: 60 }, shift));
  expect(asked.at(-1)).toEqual({ x: 350, y: 250 });
  expect((handle.overlay!() as unknown as { points: [At, At] }).points[0]).toEqual({ x: 350, y: 250 });
  handle.onEnd!(ctxAt({ x: 355, y: 60 }, shift), 'commit');
  expect(links()).toMatchObject([{ pose: { x: 350, y: 50, width: 0, height: 200 }, data: { from: FROM, to: TO } }]);
});

it('links the box under the pointer when a guide pulls the end into a neighbor', () => {
  const NEAR = asNodeId('near');
  const { scene, ctxAt, handle, links } = dragging({
    under: (at) => (at.x > 420 ? [NEAR] : at.x >= 300 && at.x <= 400 ? [TO] : []),
    begin: snapsTo({ x: 430, y: 60 }),
  });
  scene.add({ id: NEAR, kind: 'mark', layer: 'boxes', pose: { x: 420, y: 0, width: 100, height: 100 }, data: scene.get(TO)!.data });
  handle.onEnd!(ctxAt({ x: 395, y: 60 }), 'commit');
  expect(links()).toMatchObject([{ data: { to: TO } }]);
});

it('links the box whose center the end snapped onto, though the pointer is over another', () => {
  const NEAR = asNodeId('near');
  const { scene, ctxAt, handle, links } = dragging({
    under: (at) => (at.x > 420 ? [NEAR] : at.x >= 300 && at.x <= 400 ? [TO] : []),
    begin: snapsTo({ x: 470, y: 50 }),
  });
  scene.add({ id: NEAR, kind: 'mark', layer: 'boxes', pose: { x: 420, y: 0, width: 100, height: 100 }, data: scene.get(TO)!.data });
  handle.onEnd!(ctxAt({ x: 395, y: 60 }), 'commit');
  expect(links()).toMatchObject([{ data: { to: NEAR } }]);
});

it("links under Shift only a box whose center is on the held ray", () => {
  // The ray from Start's center through (330, 50) is level, and Target's center is on it.
  const on = dragging({ begin: snapsTo({ x: 330, y: 50 }) });
  on.handle.onEnd!(on.ctxAt({ x: 330, y: 90 }, true), 'commit');
  expect(on.links()).toMatchObject([{ data: { to: TO } }]);
  // Through (330, 60) it climbs, and Target's center is off it: a link would leave the held angle.
  const off = dragging({ begin: snapsTo({ x: 330, y: 60 }) });
  off.handle.onEnd!(off.ctxAt({ x: 330, y: 60 }, true), 'commit');
  expect(off.links()).toEqual([]);
});

it('links nothing between two boxes with one center, and nothing on the source', () => {
  const same = dragging({ under: () => [TO] });
  same.scene.setPose(TO, { x: 0, y: 0, width: 100, height: 100 });
  same.handle.onEnd!(same.ctxAt(START), 'commit');
  expect(same.links()).toEqual([]);
  // Start drawn over Target: a release on Start links nothing rather than reach the box under it.
  const covering = dragging({ under: () => [FROM, TO] });
  covering.handle.onEnd!(covering.ctxAt({ x: 320, y: 20 }), 'commit');
  expect(covering.links()).toEqual([]);
});
