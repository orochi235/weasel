import { describe, expect, it } from 'vitest';
import {
  asNodeId, createBareSnapSession, createScene, type InvocationCtx, type NodeId, type RectPose, type SnapCollect,
  type SnapSession,
} from '@weasel-js/core';
import { boxCenters } from './centers';
import { connectAction } from './connect';
import type { StoatData, StoatLayer } from '../18-picking/model';

type At = { x: number; y: number };
const FROM = asNodeId('from');
const TO = asNodeId('to');
/** The centers of the two boxes. */
const START = { x: 50, y: 50 };
const TARGET = { x: 350, y: 50 };
const box = { role: 'box', fill: { paint: { color: '#000' } }, stroke: { paint: { color: '#000' }, width: 1 } } as const;

/** A snap session that puts every point at `to`, as a guide or a center would. */
const snapsTo = (to: At) => () => ({ at: () => ({ point: to, held: true, marks: [] }), end: () => {} }) as unknown as SnapSession;

// Chapter 22 draws with Chapter 19's connect action, so these cover both steps.
describe("step 19's connect drag", () => {
  /** Two boxes 100 across, and a connect drag from the first, already begun. `under` is what is drawn at a point,
   *  topmost first; `snap` the session the drag opens. */
  function dragging({ under, snap = createBareSnapSession }: {
    under?: (at: At) => NodeId[]; snap?: typeof createBareSnapSession;
  } = {}) {
    const scene = createScene<StoatData, StoatLayer, RectPose>({ systemLayers: [{ id: 'backdrop' }, { id: 'boxes' }] });
    scene.add({ id: FROM, kind: 'mark', layer: 'boxes', pose: { x: 0, y: 0, width: 100, height: 100 }, data: box });
    scene.add({ id: TO, kind: 'mark', layer: 'boxes', pose: { x: 300, y: 0, width: 100, height: 100 }, data: box });
    const overTo = (at: At) => (at.x >= 300 && at.x <= 400 && at.y >= 0 && at.y <= 100 ? [TO] : []);
    const deps = {
      scene,
      nodeAtPoint: (at: At, exclude: readonly NodeId[] = []) => (under ?? overTo)(at).find((id) => !exclude.includes(id)) ?? null,
      snap: { begin: snap },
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

  it("links to the box under a link brought to the front, at the target's center", () => {
    const link = asNodeId('front-link');
    const { scene, ctxAt, handle, links } = dragging({ under: () => [link, TO] });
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

  it('links nothing from a box that replaced the source with its id, as an opened file makes', () => {
    const { scene, ctxAt, handle, links } = dragging();
    const { kind, layer, pose, data } = scene.get(FROM)!;
    scene.remove(FROM);
    scene.add({ id: FROM, kind, layer, pose, data } as never);
    expect(handle.overlay!()).toBeNull();
    handle.onEnd!(ctxAt(TARGET), 'commit');
    expect(links()).toEqual([]);
  });

  it.each([
    ['hidden', (scene: ReturnType<typeof dragging>['scene']) => scene.setHidden(FROM, true)],
    ['locked', (scene: ReturnType<typeof dragging>['scene']) => scene.setLocked(FROM, true)],
    ['on a locked layer', (scene: ReturnType<typeof dragging>['scene']) => scene.setLayerLocked('boxes', true)],
  ])('links nothing, and shows no line, from a source %s mid-drag', (_how, change) => {
    const { scene, ctxAt, handle, links } = dragging();
    change(scene);
    expect(handle.overlay!()).toBeNull();
    handle.onEnd!(ctxAt(TARGET), 'commit');
    expect(links()).toEqual([]);
  });

  it('links the box under the pointer when a guide pulls the end just off it, but not under Shift', () => {
    // The end snaps to x 298, just outside the target's left edge; the pointer is just inside it.
    const pulled = dragging({ snap: snapsTo({ x: 298, y: 50 }) });
    pulled.handle.onEnd!(pulled.ctxAt({ x: 302, y: 50 }), 'commit');
    expect(pulled.links().map((n) => n.data)).toEqual([{ role: 'link', from: FROM, to: TO, rising: false }]);
    const held = dragging({ snap: snapsTo({ x: 298, y: 50 }) });
    held.handle.onEnd!(held.ctxAt({ x: 302, y: 50 }, true), 'commit');
    expect(held.links()).toEqual([]);
  });

  it('links nothing when let go on the source, even over a box it covers, or when the end snaps onto it', () => {
    const onSource = dragging({ under: () => [FROM, TO] });
    onSource.handle.onEnd!(onSource.ctxAt(TARGET), 'commit');
    expect(onSource.links()).toEqual([]);
    const under = (at: At) => (at.x < 200 ? [FROM] : at.x >= 300 ? [TO] : []);
    const snapped = dragging({ under, snap: snapsTo(START) });
    snapped.handle.onEnd!(snapped.ctxAt(TARGET), 'commit');
    expect(snapped.links()).toEqual([]);
  });

  it('links the box last held over when the release was never seen, wherever the pointer came back', () => {
    const { ctxAt, handle, links } = dragging();
    handle.onMove!(ctxAt(TARGET));
    // The pointer comes back over empty page: the move fed before the end, and the end, both carry the flag.
    const back = { ...ctxAt({ x: 200, y: 300 }), unseenRelease: true } as InvocationCtx;
    handle.onMove!(back);
    expect(handle.overlay!()).toMatchObject({ points: [START, TARGET] });
    handle.onEnd!(back, 'commit');
    expect(links().map((n) => n.data)).toEqual([{ role: 'link', from: FROM, to: TO, rising: false }]);
  });

  it('links the box at the snapped point, as the line showed, not the one under the pointer', () => {
    const OTHER = asNodeId('other');
    const under = (at: At) => (at.x < 200 ? [] : at.x < 300 ? [OTHER] : [TO]);
    const { scene, ctxAt, handle, links } = dragging({ under, snap: snapsTo(TARGET) });
    scene.add({ id: OTHER, kind: 'mark', layer: 'boxes', pose: { x: 200, y: 0, width: 100, height: 100 }, data: box });
    handle.onEnd!(ctxAt({ x: 250, y: 50 }), 'commit');
    expect(links().map((n) => n.data)).toEqual([{ role: 'link', from: FROM, to: TO, rising: false }]);
  });
});

describe("step 19's box centers", () => {
  it('offer a center only where the drop would pick its box, so a covered center neither snaps nor shows', () => {
    // The lower box's center lies inside the upper box, which the drop picks there.
    const LOWER = asNodeId('lower');
    const UPPER = asNodeId('upper');
    const scene = createScene<StoatData, StoatLayer, RectPose>({ systemLayers: [{ id: 'backdrop' }, { id: 'boxes' }] });
    scene.add({ id: LOWER, kind: 'mark', layer: 'boxes', pose: { x: 0, y: 0, width: 100, height: 100 }, data: box });
    scene.add({ id: UPPER, kind: 'mark', layer: 'boxes', pose: { x: 40, y: 40, width: 100, height: 100 }, data: box });
    const q = {
      gesture: 'point', probes: [{ id: 'pointer', at: { x: 50, y: 50 }, role: 'pointer' }], exclude: [], scene,
      drawnBox: (id: NodeId) => scene.get(id)!.pose,
      inReach: () => true,
    } as unknown as SnapCollect;
    const pick = (at: At) => (at.x >= 40 && at.y >= 40 ? UPPER : LOWER);
    const offered = [...boxCenters(pick).collect!(q)].map((c) => (c.locus as { at: At }).at);
    expect(offered).toEqual([{ x: 90, y: 90 }]);
  });
});
