import { describe, expect, it } from 'vitest';
import {
  asNodeId, createBareSnapSession, createScene, type InvocationCtx, type NodeId, type RectPose,
} from '@weasel-js/core';
import { connectAction as connect19 } from './connect';
import { connectAction as connect22 } from '../22-editing/connect';
import type { StoatData, StoatLayer } from '../18-picking/model';

type At = { x: number; y: number };
const FROM = asNodeId('from');
const TO = asNodeId('to');
/** The centers of the two boxes. */
const START = { x: 50, y: 50 };
const TARGET = { x: 350, y: 50 };
const box = { role: 'box', fill: { paint: { color: '#000' } }, stroke: { paint: { color: '#000' }, width: 1 } } as const;

describe.each([['19', connect19], ['22', connect22]])("step %s's connect drag", (_step, connectAction) => {
  /** Two boxes 100 across, and a connect drag from the first, already begun. `under` is what is drawn at a point,
   *  topmost first. */
  function dragging(under?: (at: At) => NodeId[]) {
    const scene = createScene<StoatData, StoatLayer, RectPose>({ systemLayers: [{ id: 'backdrop' }, { id: 'boxes' }] });
    scene.add({ id: FROM, kind: 'mark', layer: 'boxes', pose: { x: 0, y: 0, width: 100, height: 100 }, data: box });
    scene.add({ id: TO, kind: 'mark', layer: 'boxes', pose: { x: 300, y: 0, width: 100, height: 100 }, data: box });
    const overTo = (at: At) => (at.x >= 300 && at.x <= 400 && at.y >= 0 && at.y <= 100 ? [TO] : []);
    const deps = {
      scene,
      nodeAtPoint: (at: At, exclude: readonly NodeId[] = []) => (under ?? overTo)(at).find((id) => !exclude.includes(id)) ?? null,
      snap: { begin: createBareSnapSession },
    };
    const ctxAt = (at: At) => ({
      deps, world: at, modifiers: { shift: false, alt: false, ctrl: false, meta: false },
      drag: { start: START, current: at, affordance: { payload: { from: FROM } } },
    }) as unknown as InvocationCtx;
    if (connectAction.invoker?.timing !== 'ongoing') throw new Error('Expected an ongoing connect');
    const handle = connectAction.invoker.start(ctxAt(START));
    const links = () => scene.renderOrderNodes().flatMap((n) => (n.data.role === 'link' ? [n] : []));
    return { scene, ctxAt, handle, links };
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
});
