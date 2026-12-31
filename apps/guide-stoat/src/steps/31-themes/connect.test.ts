import { expect, it } from 'vitest';
import { createBareSnapSession, createScene, type SnapBegin, type SnapSession } from '@weasel-js/core';
import type { InvocationCtx, NodeId } from '@weasel-js/routing';
import { connectAction, grabHandleAction } from './connect';
import { ID, STOAT_SCENE } from '../27-clipboard/document';
import type { StoatData, StoatLayer } from '../27-clipboard/model';

const createFirstScene = () => createScene<StoatData, StoatLayer>(STOAT_SCENE);
type StoatScene = ReturnType<typeof createFirstScene>;
type At = { x: number; y: number };

/** A snap session that puts every point at `to`, as a guide or a center would. */
const snapsTo = (to: At) => () => ({ at: () => ({ point: to, held: true, marks: [] }), end: () => {} }) as unknown as SnapSession;

/** What an event of the drag carries beyond its point. */
interface Extra { shift?: boolean; screen?: At; unseenRelease?: true }

/** Starts a drag from Start's handle, with `under(p)` the nodes drawn at `p`, topmost first. `surface` is the canvas
 *  the press began on. */
function press(scene: StoatScene, { under, snap = createBareSnapSession, surface }: {
  under: (at: At) => readonly NodeId[]; snap?: (req: SnapBegin) => SnapSession; surface?: HTMLElement;
}) {
  const deps = {
    scene,
    nodeAtPoint: (p: At, exclude: readonly NodeId[] = []) => under(p).find((id) => !exclude.includes(id)) ?? null,
    snap: { begin: snap },
    ...(surface ? { inputSurface: surface } : {}),
  };
  const ctxAt = (p: At, { shift = false, screen, unseenRelease }: Extra = {}) => ({
    deps, world: p, modifiers: { shift, alt: false, ctrl: false, meta: false },
    ...(screen ? { screen } : {}), ...(unseenRelease ? { unseenRelease } : {}),
    drag: { start: { x: 160, y: 80 }, current: p, affordance: { payload: { from: ID.start } } },
  }) as unknown as InvocationCtx;
  const { invoker } = connectAction;
  if (invoker?.timing !== 'ongoing') throw new Error('Connect is a drag');
  const before = new Set(scene.nodes.keys());
  const handle = invoker.start(ctxAt({ x: 160, y: 80 }, { screen: { x: 160, y: 80 } }));
  return {
    handle,
    move(at: At, extra?: Extra) {
      handle.onMove?.(ctxAt(at, extra));
    },
    /** Lets go at `at` and answers what the new links join. */
    release(at: At, extra?: Extra) {
      handle.onEnd?.(ctxAt(at, extra), 'commit');
      return [...scene.nodes.values()].filter((node) => !before.has(node.id)).map((node) => node.dependsOn);
    },
  };
}

/** Drags Start's handle to a point where `under` is drawn, topmost first, and answers what the new link joins. */
const connectOver = (scene: StoatScene, under: readonly NodeId[]) => press(scene, { under: () => under }).release({ x: 280, y: 80 });

/** Work's rect in the world: its group's corner at (210, 30) on the first page, plus its own at (10, 10). */
const overWork = (at: At) => (at.x >= 220 && at.x <= 340 && at.y >= 40 && at.y <= 120 ? [ID.work, ID.group] : []);

it('links the topmost box under the drop', () => {
  expect(connectOver(createFirstScene(), [ID.work, ID.group])).toEqual([[ID.start, ID.work]]);
  expect(connectOver(createFirstScene(), [ID.group])).toEqual([]);
});

it('links nothing when let go on the source, even over a box it covers', () => {
  expect(connectOver(createFirstScene(), [ID.start, ID.work])).toEqual([]);
});

it('links nothing to a box that touches or overlaps the source, which would leave the link no line', () => {
  const scene = createFirstScene();
  // Start, moved onto Work's left edge.
  scene.setPose(ID.start, { x: 180, y: 40, width: 120, height: 80 });
  expect(press(scene, { under: overWork }).release({ x: 330, y: 80 })).toEqual([]);
});

it('links the box under the pointer when a guide pulls the end just off it, but not under Shift', () => {
  expect(press(createFirstScene(), { under: overWork, snap: snapsTo({ x: 218, y: 60 }) }).release({ x: 225, y: 60 }))
    .toEqual([[ID.start, ID.work]]);
  expect(press(createFirstScene(), { under: overWork, snap: snapsTo({ x: 218, y: 60 }) }).release({ x: 225, y: 60 }, { shift: true }))
    .toEqual([]);
});

it('links nothing when the end snaps onto the source, whatever is under the pointer', () => {
  const under = (at: At) => (at.x < 200 ? [ID.start] : overWork(at));
  expect(press(createFirstScene(), { under, snap: snapsTo({ x: 100, y: 80 }) }).release({ x: 225, y: 60 })).toEqual([]);
});

it('asks the snap to hold the line to angle steps under Shift', () => {
  let asked: SnapBegin | undefined;
  press(createFirstScene(), { under: () => [], snap: (req) => ((asked = req), createBareSnapSession(req)) });
  expect(asked?.constrain).toEqual({ step: expect.any(Number) });
});

it('links nothing once the source has left the scene, even for a new box with its id', () => {
  const scene = createFirstScene();
  const gone = press(scene, { under: overWork });
  scene.remove(ID.start);
  expect(gone.release({ x: 260, y: 60 })).toEqual([]);
  const reloaded = createFirstScene();
  const drag = press(reloaded, { under: overWork });
  const { kind, layer, parent, pose, data } = reloaded.get(ID.start)!;
  reloaded.remove(ID.start);
  reloaded.add({ id: ID.start, kind, layer, parent, pose, data } as never);
  expect(drag.release({ x: 260, y: 60 })).toEqual([]);
});

it('keeps the last end it saw for a release the page never saw, not where the pointer came back', () => {
  const scene = createFirstScene();
  const drag = press(scene, { under: overWork });
  drag.move({ x: 500, y: 250 });
  // The pointer comes back over Work with no button held.
  drag.move({ x: 280, y: 80 }, { unseenRelease: true });
  expect(drag.release({ x: 280, y: 80 }, { unseenRelease: true })).toEqual([]);
});

it('links nothing let go outside the canvas, even over the projection of a box its world reaches', () => {
  const surface = document.createElement('div');
  surface.getBoundingClientRect = () => new DOMRect(0, 0, 250, 300);
  expect(press(createFirstScene(), { under: overWork, surface }).release({ x: 280, y: 80 }, { screen: { x: 280, y: 80 } }))
    .toEqual([]);
  expect(press(createFirstScene(), { under: overWork, surface }).release({ x: 230, y: 80 }, { screen: { x: 230, y: 80 } }))
    .toEqual([[ID.start, ID.work]]);
});

it('offers the handle click absorber only where a click lands, not as a command to run', () => {
  expect(grabHandleAction.enabled?.({})).not.toBe(true);
  expect(grabHandleAction.enabled?.({}, { x: 180, y: 80 })).toBe(true);
});
