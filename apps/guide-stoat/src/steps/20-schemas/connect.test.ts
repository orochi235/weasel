import { expect, it } from 'vitest';
import {
  asNodeId, createBareSnapSession, createScene, type InvocationCtx, type NodeId, type RectPose, type SnapBegin, type SnapSession,
} from '@weasel-js/core';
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
