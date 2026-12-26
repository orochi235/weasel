import { describe, expect, it } from 'vitest';
import {
  SNAP_ANGLE_STEP, asNodeId, createBareSnapSession, createScene,
  type InvocationCtx, type NodeId, type RectPose, type SnapBegin, type SnapCollect, type SnapSession,
} from '@weasel-js/core';
import { boxCenters } from './centers';
import { connectAction as connect19 } from './connect';
import { connectAction as connect22 } from '../22-editing/connect';
import type { StoatData, StoatLayer } from '../18-picking/model';

type At = { x: number; y: number };
const FROM = asNodeId('from');
const TO = asNodeId('to');
/** The centers of the two boxes. */
const START = { x: 50, y: 50 };
const TARGET = { x: 350, y: 50 };
/** A snap session that puts every point at `at`, as a guide or a center would. */
const snapsTo = (at: At) => () => ({ at: () => ({ point: at, held: true, marks: [] }), end: () => {} }) as unknown as SnapSession;
const box = { role: 'box', fill: { paint: { color: '#000' } }, stroke: { paint: { color: '#000' }, width: 1 } } as const;

describe.each([['19', connect19], ['22', connect22]])("step %s's connect drag", (_step, connectAction) => {
  /** Two boxes 100 across, and a connect drag from the first, already begun. `under` is what is drawn at a point,
   *  topmost first. */
  function dragging(under?: (at: At) => NodeId[], begin: (req: SnapBegin) => SnapSession = createBareSnapSession) {
    const scene = createScene<StoatData, StoatLayer, RectPose>({ systemLayers: [{ id: 'backdrop' }, { id: 'boxes' }] });
    scene.add({ id: FROM, kind: 'mark', layer: 'boxes', pose: { x: 0, y: 0, width: 100, height: 100 }, data: box });
    scene.add({ id: TO, kind: 'mark', layer: 'boxes', pose: { x: 300, y: 0, width: 100, height: 100 }, data: box });
    const overTo = (at: At) => (at.x >= 300 && at.x <= 400 && at.y >= 0 && at.y <= 100 ? [TO] : []);
    const deps = {
      scene,
      nodeAtPoint: (at: At, exclude: readonly NodeId[] = []) => (under ?? overTo)(at).find((id) => !exclude.includes(id)) ?? null,
      snap: { begin },
    };
    const ctxAt = (at: At, shift = false) => ({
      deps, world: at, modifiers: { shift, alt: false, ctrl: false, meta: false },
      drag: { start: START, current: at, affordance: { payload: { from: FROM } } },
    }) as unknown as InvocationCtx;
    if (connectAction.invoker?.timing !== 'ongoing') throw new Error('Expected an ongoing connect');
    const handle = connectAction.invoker.start(ctxAt(START));
    const links = () => scene.renderOrderNodes().flatMap((n) => (n.data.role === 'link' ? [n] : []));
    const lineEnd = () => (handle.overlay!() as { points: At[] } | null)?.points[1];
    return { scene, ctxAt, handle, links, lineEnd };
  }

  it("links to the box under a link brought to the front, at the target's center", () => {
    const link = asNodeId('front-link');
    const { scene, ctxAt, handle, links } = dragging(() => [link, TO]);
    scene.add({ id: link, kind: 'mark', layer: 'boxes', pose: { x: 50, y: 50, width: 300, height: 0 }, data: { role: 'link', from: FROM, to: TO, rising: false } });
    handle.onEnd!(ctxAt(TARGET), 'commit');
    expect(links().map((n) => n.data)).toContainEqual({ role: 'link', from: FROM, to: TO, rising: false });
    expect(links()).toHaveLength(2);
  });

  it('links nothing, and records nothing, when the source is deleted during the drag', () => {
    const { scene, ctxAt, handle, links } = dragging();
    scene.batch('Delete', () => scene.remove(FROM));
    const before = scene.historyEntries().length;
    expect(handle.overlay!()).toBeNull();
    handle.onEnd!(ctxAt(TARGET), 'commit');
    expect(links()).toEqual([]);
    expect(scene.historyEntries()).toHaveLength(before);
  });

  it("starts the link at the source's center where the source is at the drop", () => {
    const { scene, ctxAt, handle, links } = dragging();
    const pose = scene.get(FROM)!.pose;
    scene.batch('Move', () => scene.setPose(FROM, { ...pose, x: pose.x + 100 }));
    handle.onEnd!(ctxAt(TARGET), 'commit');
    // The source's center is now (150, 50) and the target's (350, 50).
    expect(links().map((n) => n.pose)).toEqual([{ x: 150, y: 50, width: 200, height: 0 }]);
  });

  it.each(['hidden', 'locked'] as const)('stops offering and links nothing once the source is %s during the drag', (state) => {
    const { scene, ctxAt, handle, links } = dragging();
    handle.onMove!(ctxAt(TARGET));
    expect(handle.overlay!()).not.toBeNull();
    if (state === 'hidden') scene.setHidden(FROM, true);
    else scene.setLocked(FROM, true);
    expect(handle.overlay!()).toBeNull();
    handle.onEnd!(ctxAt(TARGET), 'commit');
    expect(links()).toEqual([]);
  });

  it('links nothing once the source sits in a group hidden during the drag', () => {
    const { scene, ctxAt, handle, links } = dragging();
    const group = scene.add({ kind: 'group', layer: 'boxes', pose: { x: 0, y: 0, width: 100, height: 100 }, data: { role: 'group' } as never });
    scene.move(FROM, group);
    scene.setHidden(group, true);
    expect(handle.overlay!()).toBeNull();
    handle.onEnd!(ctxAt(TARGET), 'commit');
    expect(links()).toEqual([]);
  });

  it('links nothing from another box given the source\'s id during the drag', () => {
    const { scene, ctxAt, handle, links } = dragging();
    scene.batch('Replace', () => {
      scene.remove(FROM);
      scene.add({ id: FROM, kind: 'mark', layer: 'boxes', pose: { x: 0, y: 200, width: 100, height: 100 }, data: box });
    });
    expect(handle.overlay!()).toBeNull();
    handle.onEnd!(ctxAt(TARGET), 'commit');
    expect(links()).toEqual([]);
  });

  it('holds the line to steps of 15 degrees under Shift, and links nothing where its end misses every box', () => {
    let asked: SnapBegin | undefined;
    const { ctxAt, handle, links, lineEnd } = dragging(undefined, (req) => {
      asked = req;
      return createBareSnapSession(req);
    });
    expect(asked?.constrain).toEqual({ step: SNAP_ANGLE_STEP });
    // 28.8 degrees from the source's center, held to 30.
    handle.onMove!(ctxAt({ x: 250, y: 160 }, true));
    const end = lineEnd()!;
    expect((end.y - START.y) / (end.x - START.x)).toBeCloseTo(Math.tan(Math.PI / 6), 6);
    handle.onEnd!(ctxAt({ x: 250, y: 160 }, true), 'commit');
    expect(links()).toEqual([]);
  });

  it('draws the line to the center of the box a release would link, and links it there, under Shift', () => {
    const { ctxAt, handle, links, lineEnd } = dragging();
    // Held to 0 degrees, the line's end lands inside the target, below whose center the pointer is.
    handle.onMove!(ctxAt({ x: 340, y: 70 }, true));
    expect(lineEnd()).toEqual(TARGET);
    handle.onEnd!(ctxAt({ x: 340, y: 70 }, true), 'commit');
    expect(links().map((n) => n.pose)).toEqual([{ x: 50, y: 50, width: 300, height: 0 }]);
  });

  it('links the box under the pointer when a guide pulls the end just outside it, and draws the line there', () => {
    const { ctxAt, handle, links, lineEnd } = dragging(undefined, snapsTo({ x: 298, y: 50 }));
    handle.onMove!(ctxAt({ x: 302, y: 50 }));
    expect(lineEnd()).toEqual(TARGET);
    handle.onEnd!(ctxAt({ x: 302, y: 50 }), 'commit');
    expect(links()).toMatchObject([{ data: { from: FROM, to: TO } }]);
  });

  it('draws the line to the snapped point, and links nothing, off every box', () => {
    const { ctxAt, handle, links, lineEnd } = dragging(undefined, snapsTo({ x: 250, y: 60 }));
    handle.onMove!(ctxAt({ x: 252, y: 60 }));
    expect(lineEnd()).toEqual({ x: 250, y: 60 });
    handle.onEnd!(ctxAt({ x: 252, y: 60 }), 'commit');
    expect(links()).toEqual([]);
  });
});

it("offers a box's center only where the drop's own pick answers that box", () => {
  const scene = createScene<StoatData, StoatLayer, RectPose>({ systemLayers: [{ id: 'backdrop' }, { id: 'boxes' }] });
  scene.add({ id: FROM, kind: 'mark', layer: 'boxes', pose: { x: 0, y: 0, width: 100, height: 100 }, data: box });
  scene.add({ id: TO, kind: 'mark', layer: 'boxes', pose: { x: 300, y: 0, width: 100, height: 100 }, data: box });
  const query = {
    gesture: 'point', probes: [{ id: 'pointer', at: { x: 340, y: 60 }, role: 'pointer' }], exclude: [FROM], scene,
    drawnBox: (id: NodeId) => scene.get(id)!.pose,
    inReach: (probe: { at: At }, to: At) => Math.hypot(probe.at.x - to.x, probe.at.y - to.y) <= 24,
  } as unknown as SnapCollect;
  const offered = (boxAt?: (at: At) => NodeId | null) => (
    [...boxCenters(boxAt).collect!(query)].map((candidate) => (candidate as { locus: { at: At } }).locus.at)
  );
  expect(offered()).toEqual([TARGET]);
  expect(offered(() => TO)).toEqual([TARGET]);
  // A box in front covering the center, and a box outside the entered group, which the pick does not answer.
  expect(offered(() => asNodeId('front'))).toEqual([]);
  expect(offered(() => null)).toEqual([]);
});
