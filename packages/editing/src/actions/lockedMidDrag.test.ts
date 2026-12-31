/** A node locked while a drag that writes it is under way: the release changes nothing, does not throw, and
 *  reports that nothing was committed, whether the drag writes that node, moves it with what it writes, or
 *  only changes it through a follower. */
import { describe, expect, it, vi } from 'vitest';
import type { Action, InvocationCtx, OngoingHandle, NodeId } from '@weasel-js/routing';
import { createEditingSession, createScene, unionOfChildren } from '@weasel-js/core/engine';
import type { InsertBehavior } from '@weasel-js/core/engine';
import { asNodeId, type RectPose, type Scene } from '@weasel-js/core';
import type { Op } from '@weasel-js/history';
import * as ops from '@weasel-js/core/ops';
import { moveAction } from './move/action';
import { rotateAction } from './rotate/action';
import { createResizeAction, resizeAction } from './resize/action';
import { insertAction } from './insert/action';

const BOX = asNodeId('box');
const KID = asNodeId('kid');
const ENV = asNodeId('env');
const INNER = asNodeId('inner');
const WIRE = asNodeId('wire');

/** A framed container holding `kid`, an envelope around `inner`, and `wire`, which a follower rewrites. */
function makeScene() {
  const scene = createScene<Record<string, unknown>, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const at = (x: number, y: number, size: number): RectPose => ({ x, y, width: size, height: size });
  scene.add({ id: BOX, kind: 'group', layer: 'main', data: {}, pose: at(0, 0, 100) });
  scene.add({ id: KID, kind: 'mark', layer: 'main', parent: BOX, data: {}, pose: at(50, 50, 10) });
  scene.add({
    id: ENV, kind: 'group', layer: 'main', data: {}, pose: at(0, 0, 0), dependsOn: 'children', derivePose: unionOfChildren,
  });
  scene.add({ id: INNER, kind: 'mark', layer: 'main', parent: ENV, data: {}, pose: at(200, 0, 100) });
  scene.add({ id: WIRE, kind: 'mark', layer: 'main', data: {}, pose: at(400, 0, 10) });
  return scene;
}

const follower = {
  preview: () => [],
  finish: (batch: readonly Op[], label: string) =>
    [...batch, ops.setData({ id: WIRE, from: {}, to: { followed: true }, label })],
};

interface Run {
  subject: NodeId;
  deps?: Record<string, unknown>;
  transient?: boolean;
  /** Changes the scene between the last move and the release. */
  during: (scene: ReturnType<typeof makeScene>) => void;
}

/** One drag of `subject` by its top-left corner, center, or right side, as the action reads it. */
function run(action: Action, { subject, deps = {}, transient, during }: Run) {
  const scene = makeScene();
  const onRunEnd = vi.fn();
  const x = subject === ENV ? 200 : 0;
  const start = { x, y: 0 };
  const end = { x: x - 40, y: -40 };
  const lifecycle = { onRunEnd, ...(transient ? { transient } : {}) };
  const ctx = (to: { x: number; y: number }) => ({
    world: to, screen: to,
    modifiers: { alt: false, ctrl: false, meta: false, shift: false },
    deps: {
      operands: { get: () => [subject] }, scene,
      resizePolicy: { constraints: [], expandIds: (ids: string[]) => ids, ...lifecycle },
      ...deps,
    },
    drag: {
      start, current: to, delta: { x: to.x - start.x, y: to.y - start.y },
      ...(action.id === 'resize' ? { affordance: { kind: 'handle:top-left', anchor: { x: 'max', y: 'max' } } } : {}),
    },
  }) as unknown as InvocationCtx;
  const invoker = action.invoker!;
  if (invoker.timing !== 'ongoing') throw new Error('expected ongoing');
  const handle = invoker.start(ctx(start), { params: lifecycle } as never) as OngoingHandle;
  // Off the diagonal through the center, so a rotate turns.
  const to = action.id === 'rotate' ? { x: x + 100, y: 0 } : end;
  handle.onMove!(ctx(to));
  during(scene);
  const before = JSON.stringify(scene.toJSON());
  const entries = scene.historyEntries().length;
  handle.onEnd!(ctx(to), 'commit');
  return { scene, onRunEnd, unchanged: () => JSON.stringify(scene.toJSON()) === before && scene.historyEntries().length === entries };
}

const ACTIONS: [string, Action][] = [['move', moveAction], ['rotate', rotateAction], ['resize', resizeAction]];

describe.each(ACTIONS)('%s: a node locked mid-drag', (name, action) => {
  const lock = (id: NodeId) => (scene: ReturnType<typeof makeScene>) => scene.setLocked(id, true);
  // A move or a turn of a frame leaves what it holds alone, so what they hold is an envelope's member.
  const held: [NodeId, NodeId] = name === 'resize' ? [BOX, KID] : [ENV, INNER];
  const cases: [string, Run][] = [
    ['the written node', { subject: BOX, during: lock(BOX) }],
    ['a held child', { subject: held[0], during: lock(held[1]) }],
    ["a follower's node", { subject: BOX, deps: { transformFollowers: [follower] }, during: lock(WIRE) }],
    ['the layer it is on', { subject: BOX, during: (scene) => scene.setLayerLocked('main', true) }],
  ];

  it.each(cases)('%s: nothing changes, and the run ends uncommitted', (_what, spec) => {
    const r = run(action, spec);
    expect(r.unchanged()).toBe(true);
    expect(r.onRunEnd.mock.calls).toEqual([[false]]);
  });

  it.each(cases)('%s: the same for a transient drag', (_what, spec) => {
    const r = run(action, { ...spec, transient: true });
    expect(r.unchanged()).toBe(true);
    expect(r.onRunEnd.mock.calls).toEqual([[false]]);
  });

  it.each(cases)('%s: a host that commits elsewhere is not handed the ops', (_what, spec) => {
    const applyOps = vi.fn();
    const r = run(action, { ...spec, deps: { ...spec.deps, applyOps } });
    expect(applyOps).not.toHaveBeenCalled();
    expect(r.onRunEnd.mock.calls).toEqual([[false]]);
  });

  it('commits when what was locked is a node it does not write', () => {
    const r = run(action, { subject: BOX, during: lock(INNER) });
    expect(r.unchanged()).toBe(false);
    expect(r.onRunEnd.mock.calls).toEqual([[true]]);
  });
});

describe('createResizeAction({ commit }): a node locked mid-drag', () => {
  it.each([['the resized node', BOX], ['a held child', KID]])('%s: the host is not handed the poses', (_what, id) => {
    const commit = vi.fn();
    const r = run(createResizeAction({ commit }), { subject: BOX, during: (scene) => scene.setLocked(id, true) });
    expect(commit).not.toHaveBeenCalled();
    expect(r.onRunEnd.mock.calls).toEqual([[false]]);
  });
});

describe("move: a behavior's own ops against a lock set mid-drag", () => {
  const release = (batch: (scene: Scene<unknown, string, unknown>) => Op[], locks: NodeId) => {
    const scene = makeScene();
    const onRunEnd = vi.fn();
    const ctx = (x: number) => ({
      world: { x, y: 0 }, screen: { x, y: 0 }, modifiers: { alt: false, ctrl: false, meta: false, shift: false },
      deps: { operands: { get: () => [WIRE] }, scene },
      drag: { start: { x: 0, y: 0 }, current: { x, y: 0 }, delta: { x, y: 0 } },
    }) as unknown as InvocationCtx;
    if (moveAction.invoker?.timing !== 'ongoing') throw new Error('expected ongoing');
    const behaviors = [{ onEnd: () => batch(scene as never) }];
    const handle = moveAction.invoker.start(ctx(0), { params: { onRunEnd }, behaviors } as never) as OngoingHandle;
    handle.onMove!(ctx(10));
    scene.setLocked(locks, true);
    const before = JSON.stringify(scene.toJSON());
    handle.onEnd!(ctx(10), 'commit');
    expect(JSON.stringify(scene.toJSON())).toBe(before);
    expect(onRunEnd.mock.calls).toEqual([[false]]);
  };

  it('a delete of a node locked since the press', () => {
    release((scene) => [ops.delete({ node: scene.get(WIRE) as never, index: 0 })], WIRE);
  });

  it('a move into a container locked since the press', () => {
    release(() => [ops.reparent({ id: WIRE, fromParentId: null, toParentId: BOX })], BOX);
  });
});

describe('insert: a behavior writing a node locked mid-drag', () => {
  it('settles uncommitted, puts the selection back, and changes nothing', () => {
    const scene = makeScene();
    let sel: string[] = [WIRE];
    const operands = { get: () => sel, clear: () => { sel = []; }, set: (next: readonly string[]) => { sel = [...next]; } };
    const settled: boolean[] = [];
    const grows: InsertBehavior<unknown> = {
      onEnd: () => [ops.insert({ node: { ...scene.get(KID)!, id: 'new', parent: BOX } as never })],
      onSettled: (_ctx, committed) => { settled.push(committed); },
    };
    const ctx = (x: number) => ({
      world: { x, y: x }, screen: { x, y: x }, modifiers: { alt: false, ctrl: false, meta: false, shift: false },
      deps: { insert: { commit: () => 'n' as NodeId }, scene, operands },
    }) as unknown as InvocationCtx;
    if (insertAction.invoker?.timing !== 'ongoing') throw new Error('expected ongoing');
    const handle = insertAction.invoker.start(ctx(0), { params: { kind: 'rect' }, behaviors: [grows] });
    handle.onMove!(ctx(20));
    scene.setLocked(BOX, true);
    const before = JSON.stringify(scene.toJSON());
    expect(() => handle.onEnd!(ctx(20), 'commit')).not.toThrow();
    expect(JSON.stringify(scene.toJSON())).toBe(before);
    expect(settled).toEqual([false]);
    expect(sel).toEqual([WIRE]);
  });
});

describe('a session turned read-only mid-drag', () => {
  it('a transient move ends uncommitted rather than throwing', () => {
    const doc = makeScene();
    const scene = createEditingSession(doc);
    const onRunEnd = vi.fn();
    const ctx = (x: number) => ({
      world: { x, y: 0 }, screen: { x, y: 0 }, modifiers: { alt: false, ctrl: false, meta: false, shift: false },
      deps: { operands: { get: () => [WIRE] }, scene },
      drag: { start: { x: 0, y: 0 }, current: { x, y: 0 }, delta: { x, y: 0 } },
    }) as unknown as InvocationCtx;
    if (moveAction.invoker?.timing !== 'ongoing') throw new Error('expected ongoing');
    const handle = moveAction.invoker.start(ctx(0), { params: { onRunEnd, transient: true } } as never) as OngoingHandle;
    handle.onMove!(ctx(10));
    scene.setReadOnly(true);
    handle.onEnd!(ctx(10), 'commit');
    expect(doc.get(WIRE)!.pose.x).toBe(400);
    expect(onRunEnd.mock.calls).toEqual([[false]]);
  });
});
