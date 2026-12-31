/** Property test for a mixed drag's release: no node is written two poses, and every node following others ends on the page they do. */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import type { BindingOptions, InvocationCtx, NodeId } from '@weasel-js/routing';
import { asNodeId, defaultCommitAdapter, followerHome, type RectPose } from '@weasel-js/core';
import type { Op } from '@weasel-js/history';
import { pageIdOf, scenePoseFrame, type LayoutStrategy } from '@weasel-js/core/engine';
import {
  PAGE_AForTests as PAGE_A, PAGE_BForTests as PAGE_B, pagedSceneForTests as pagedScene,
  pbtRunsForTests as runs, pbtTimeoutForTests as timeoutFor,
} from '@weasel-js/core/test-seams';
import { moveAction } from './action';

const N = 150;
const stack = {
  snap: { pickTarget: () => null }, childPoses: () => new Map(), getDropTargets: () => [], reflowPoses: () => new Map(),
} as unknown as LayoutStrategy<unknown>;
const id = (s: string): NodeId => asNodeId(s);
const PARENTS = ['a', 'b', 'ga', 'gb', 'la', 'top'] as const;
const mark = fc.record({ parent: fc.constantFrom(...PARENTS), x: fc.integer({ min: 0, max: 60 }), picked: fc.boolean() });
const follower = fc.record({
  ends: fc.tuple(fc.nat(), fc.nat()), wire: fc.boolean(), picked: fc.boolean(),
});
const drag = fc.record({
  marks: fc.array(mark, { minLength: 1, maxLength: 6 }), followers: fc.array(follower, { maxLength: 3 }),
  pasteboard: fc.boolean(), mode: fc.constantFrom('off', 'top', 'above'),
  from: fc.integer({ min: 0, max: 210 }), dx: fc.integer({ min: -220, max: 220 }).filter((d) => d !== 0),
});

type Drag = typeof drag extends fc.Arbitrary<infer T> ? T : never;

function release({ marks, followers, pasteboard, mode, from, dx }: Drag) {
  const { scene } = pagedScene({ pasteboard });
  const group = (at: string, parent: NodeId, x: number) =>
    scene.add({ id: id(at), kind: 'group', layer: 'ink', parent, pose: { x, y: 0, width: 45, height: 50 }, data: {} });
  group('ga', PAGE_A, 0);
  group('gb', PAGE_B, 0);
  group('la', PAGE_A, 50);
  const ids = marks.map((m, i) => {
    const parent = m.parent !== 'top' ? id(m.parent) : pasteboard ? null : PAGE_A;
    return scene.add({ id: id(`m${i}`), kind: 'mark', layer: 'ink', ...(parent ? { parent } : {}), pose: { x: m.x, y: 5 * i, width: 20, height: 10 }, data: {} });
  });
  const tied = followers.map((f, i) => {
    const dependsOn = [...new Set(f.ends.map((n) => ids[n % ids.length]!))];
    return scene.add({
      id: id(`f${i}`), kind: 'mark', layer: 'ink', parent: followerHome(scene, { dependsOn })!, dependsOn, data: {},
      pose: { x: 0, y: 40, width: 5, height: 5 }, ...(f.wire ? { derivePath: () => null } : {}),
    });
  });
  const picked = [...ids.filter((_, i) => marks[i]!.picked), ...tied.filter((_, i) => followers[i]!.picked)];
  const world = (at: NodeId) => scenePoseFrame(scene as never).world(at) as RectPose;
  const before = new Map(ids.map((at) => [at, world(at).x]));
  const written: Op[] = [];
  const nodeAtPoint = (p: { x: number; y: number }, exclude?: Iterable<NodeId>): NodeId | null => {
    const out = new Set(exclude ?? []);
    const over = (at: NodeId) => { const b = world(at); return p.x >= b.x && p.x < b.x + b.width && p.y >= b.y && p.y < b.y + b.height; };
    return [...ids].reverse().concat(id('gb'), id('ga')).find((at) => !out.has(at) && over(at)) ?? null;
  };
  const base = {
    world: { x: from, y: 12 }, modifiers: { alt: false, ctrl: false, meta: false, shift: false },
    deps: {
      operands: { get: () => picked }, scene, nodeAtPoint, layout: { getLayout: (at: string) => (at === 'la' ? stack : null) },
      applyOps: (ops: Op[]) => { written.push(...ops); scene.applyBatch(ops, 'Move', defaultCommitAdapter(scene as never)); },
    },
  };
  const invoker = moveAction.invoker!;
  if (invoker.timing !== 'ongoing') throw new Error('expected ongoing');
  const handle = picked.length === 0 ? null : invoker.start(base as unknown as InvocationCtx, { params: { reparentOnDrop: mode } } as BindingOptions);
  const to = { x: from + dx, y: 12 };
  const at = { ...base, world: to, drag: { start: base.world, current: to, delta: { x: dx, y: 0 } } } as unknown as InvocationCtx;
  handle?.onMove!(at);
  handle?.onEnd!(at, 'commit');
  return { scene, ids, tied, picked, written, before, world };
}

describe('a release of a mixed drag', () => {
  it('writes each node one pose, moves each mark by the drag, and keeps every follower with what it follows', async () => {
    let committed = 0;
    await fc.assert(fc.property(drag, (input) => {
      const { scene, ids, tied, picked, written, before, world } = release(input);
      if (written.length === 0) return;
      committed += 1;
      const posed = written.filter((op) => op.name === 'transform').map((op) => (op.args as { id: string }).id);
      expect(posed).toHaveLength(new Set(posed).size);
      for (const f of tied) expect(pageIdOf(scene, f)).toBe(pageIdOf(scene, followerHome(scene, scene.get(f))!));
      // With the pasteboard off a root let go off its page is pulled back onto it.
      if (input.pasteboard) for (const m of ids) expect(world(m).x).toBeCloseTo(before.get(m)! + (picked.includes(m) ? input.dx : 0), 6);
    }), runs(N));
    expect(committed).toBeGreaterThan(0);
  }, timeoutFor(N, 2));
});
