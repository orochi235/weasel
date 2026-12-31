/**
 * A throw caught inside `scene.batch` leaves the batch as it was before the edit that threw: its scene writes, the
 * writes it made outside the scene, its entry and its arrival notes alike.
 */
import { describe, expect, it, vi } from 'vitest';
import type { Op } from '@weasel-js/history';
import { createScene } from './scene';
import { asNodeId, type SceneArrivalHandler } from './types';
import type { NodeId } from '@weasel-js/routing';

type Pose = { x: number; y: number; width: number; height: number };
const POSE: Pose = { x: 0, y: 0, width: 10, height: 10 };

/** A scene with one node, and a value beside it whose ops re-read what they replace each time they apply. */
function setup() {
  const scene = createScene<object, 'main', Pose>({ systemLayers: [{ id: 'main' }] });
  const id = scene.add({ kind: 'mark', layer: 'main', pose: POSE, data: {} });
  scene.history.clear();
  const beside = { at: 80 };
  const move = (to: number): Op => {
    let held = beside.at;
    return {
      label: 'Move Guide',
      apply: () => { held = beside.at; beside.at = to; },
      invert: () => move(held),
    };
  };
  const boom: Op = { apply: () => { throw new Error('boom'); }, invert: () => boom };
  /** An op that applies `inner` through `scene.applyBatch`. */
  const nesting = (inner: Op[]): Op => ({ apply: () => { scene.applyBatch(inner, 'Inner', {}); }, invert: () => boom });
  return { scene, id, beside, move, boom, nesting, x: () => scene.get(id)!.pose.x };
}

describe('a throw caught inside scene.batch', () => {
  it('takes back what an applyBatch two levels inside a failing one wrote outside the scene', () => {
    const { scene, id, beside, move, boom, nesting, x } = setup();
    scene.batch('Edit', () => {
      expect(() => scene.applyBatch([nesting([nesting([move(140)])]), boom], 'Outer', {})).toThrow('boom');
      expect(beside.at).toBe(80);
      scene.setPose(id, { ...POSE, x: 5 });
    });
    expect([beside.at, x()]).toEqual([80, 5]);
    expect(scene.history.undoDepth()).toBe(1);
    scene.undo();
    expect([beside.at, x()]).toEqual([80, 0]);
    scene.redo();
    expect([beside.at, x()]).toEqual([80, 5]);
  });

  it('takes back what an applyBatch it caught wrote outside the scene, keeping what came before', () => {
    const { scene, beside, move, boom, nesting } = setup();
    scene.batch('Edit', () => {
      scene.applyBatch([move(100)], 'Before', {});
      expect(() => scene.applyBatch([nesting([move(140)]), boom], 'Outer', {})).toThrow('boom');
    });
    expect(beside.at).toBe(100);
    scene.undo();
    expect(beside.at).toBe(80);
  });

  it('takes back an entry recorded inside the failing join, and the write it records', () => {
    const { scene, id, beside, move, boom, x } = setup();
    const recording: Op = {
      apply: () => {
        const op = move(140);
        op.apply(undefined);
        scene.history.recordEntry([op], 'Move Guide');
      },
      invert: () => boom,
    };
    scene.batch('Edit', () => {
      expect(() => scene.applyBatch([recording, boom], 'Outer', {})).toThrow('boom');
      expect(beside.at).toBe(80);
      scene.setPose(id, { ...POSE, x: 5 });
    });
    scene.undo();
    expect([beside.at, x()]).toEqual([80, 0]);
    scene.redo();
    expect([beside.at, x()]).toEqual([80, 5]);
  });

  it('gives the arrival handler the container pose the batch started from, not one a rolled-back translation left', () => {
    const scene = createScene<null, 'main', Pose>({ systemLayers: [{ id: 'main' }] });
    const box = scene.add({ kind: 'group', id: asNodeId('box'), layer: 'main', pose: POSE, data: null });
    const child = scene.add({ kind: 'mark', id: asNodeId('c'), layer: 'main', pose: POSE, data: null, parent: box });
    const seen: (Pose | undefined)[] = [];
    const keep: SceneArrivalHandler<Pose> = (_landed, _touched, _left, before) => {
      seen.push(before.get(box));
      return new Map<NodeId, Pose>();
    };
    scene.setArrivalHandler(vi.fn(keep));
    const translate: Op = { apply: () => { scene.setPose(box, { ...POSE, x: 50 }); }, invert: () => translate };
    const nudge: Op = { apply: () => { scene.setPose(child, { ...POSE, x: 1 }); }, invert: () => nudge };
    const boom: Op = { apply: () => { throw new Error('boom'); }, invert: () => boom };
    scene.batch('Edit', () => {
      expect(() => scene.applyBatch([translate, nudge, boom], 'Inner', {})).toThrow('boom');
      scene.setPose(child, { ...POSE, x: 2 });
    });
    expect(scene.get(box)!.pose).toEqual(POSE);
    expect(seen).toEqual([POSE]);
  });
});

describe('a nested scene.batch whose function throws', () => {
  const fail = (): never => { throw new Error('boom'); };

  it('takes back its own writes, and the outer batch goes on', () => {
    const { scene, id, beside, move, x } = setup();
    scene.batch('Edit', () => {
      scene.setPose(id, { ...POSE, x: 5 });
      expect(() => scene.batch('Inner', () => {
        scene.setPose(id, { ...POSE, x: 9 });
        scene.applyBatch([move(140)], 'Guide', {});
        fail();
      })).toThrow('boom');
      expect([beside.at, x()]).toEqual([80, 5]);
      scene.setPose(id, { ...POSE, x: 6, y: 1 });
    });
    expect([beside.at, x()]).toEqual([80, 6]);
    expect(scene.history.undoDepth()).toBe(1);
    scene.undo();
    expect([beside.at, scene.get(id)!.pose]).toEqual([80, POSE]);
    scene.redo();
    expect([beside.at, scene.get(id)!.pose]).toEqual([80, { ...POSE, x: 6, y: 1 }]);
  });

  it('takes back what a batch two levels down wrote, keeping what the level between wrote before it', () => {
    const { scene, id, x } = setup();
    const other = scene.add({ kind: 'mark', layer: 'main', pose: POSE, data: {} });
    scene.history.clear();
    scene.batch('Edit', () => {
      scene.batch('Middle', () => {
        scene.setPose(other, { ...POSE, x: 3 });
        expect(() => scene.batch('Inner', () => {
          scene.setPose(id, { ...POSE, x: 9 });
          scene.setPose(other, { ...POSE, x: 4 });
          fail();
        })).toThrow('boom');
      });
    });
    expect([x(), scene.get(other)!.pose.x]).toEqual([0, 3]);
    scene.undo();
    expect([x(), scene.get(other)!.pose.x]).toEqual([0, 0]);
    scene.redo();
    expect([x(), scene.get(other)!.pose.x]).toEqual([0, 3]);
  });

  it('takes back everything when the throw goes on through the outer batch too', () => {
    const { scene, id, x } = setup();
    expect(() => scene.batch('Edit', () => {
      scene.setPose(id, { ...POSE, x: 5 });
      scene.batch('Inner', () => { scene.setPose(id, { ...POSE, x: 9 }); fail(); });
    })).toThrow('boom');
    expect(x()).toBe(0);
    expect(scene.history.undoDepth()).toBe(0);
  });
});

