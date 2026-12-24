import { describe, expect, it, vi } from 'vitest';
import type { InvocationCtx } from '@weasel-js/routing';
import { createResizeAction } from './action';
import { createScene, defaultCommitAdapter } from '@weasel-js/core/engine';
import { resizeSelectionOps } from './replay';
import { lastTransform, recordTransform, type NodeId } from '@weasel-js/core';

type Pose = { x: number; y: number; width: number; height: number };

function setup(constraints: unknown[] = []) {
  const scene = createScene<{ kind: string }, 'main', Pose>({ systemLayers: [{ id: 'main', visible: true, locked: false }] });
  const a = scene.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 100, height: 100 }, data: { kind: 'rect' } });
  const onRunEnd = vi.fn();
  const base = {
    world: { x: 100, y: 100 },
    screen: { x: 0, y: 0 },
    modifiers: { alt: false, ctrl: false, meta: false, shift: false },
    deps: {
      operands: { get: () => [a] as NodeId[] },
      scene,
      resizePolicy: { constraints, expandIds: (ids: string[]) => ids, onRunEnd },
    },
    drag: {
      start: { x: 100, y: 100 }, current: { x: 100, y: 100 }, delta: { x: 0, y: 0 },
      affordance: { kind: 'handle:bottom-right', anchor: { x: 'min', y: 'min' } },
    },
  } as unknown as InvocationCtx;
  const grown = { ...base, drag: { ...base.drag!, current: { x: 150, y: 130 }, delta: { x: 50, y: 30 } } } as InvocationCtx;
  return { scene, a, base, grown, onRunEnd };
}

function drag(action: ReturnType<typeof createResizeAction>, s: ReturnType<typeof setup>, reason: 'commit' | 'cancel') {
  const inv = action.invoker;
  if (!inv || inv.timing !== 'ongoing') throw new Error('expected ongoing');
  const handle = inv.start(s.base, undefined);
  handle.onMove?.(s.grown);
  handle.onEnd?.(s.grown, reason);
}

describe('createResizeAction({ commit })', () => {
  it('hands the release poses to commit and writes nothing to the scene', () => {
    const s = setup();
    const commit = vi.fn();
    const entries = s.scene.historyEntries().length;
    drag(createResizeAction({ commit }), s, 'commit');
    expect(commit).toHaveBeenCalledTimes(1);
    const [poses, deps] = commit.mock.calls[0]!;
    expect([...poses]).toEqual([[s.a, { x: 0, y: 0, width: 150, height: 130 }]]);
    expect(deps.scene).toBe(s.scene);
    expect(s.scene.get(s.a)!.pose).toEqual({ x: 0, y: 0, width: 100, height: 100 });
    expect(s.scene.historyEntries()).toHaveLength(entries);
    expect(s.onRunEnd).toHaveBeenCalledWith(true);
  });

  it('reports a commit that throws to the lifecycle as not committed', () => {
    const s = setup();
    const commit = vi.fn(() => { throw new Error('host refused'); });
    expect(() => drag(createResizeAction({ commit }), s, 'commit')).toThrow('host refused');
    expect(s.onRunEnd).toHaveBeenCalledWith(false);
  });

  it('forgets the last transform, so Transform Again does not repeat an earlier one', () => {
    const s = setup();
    recordTransform(s.scene, { kind: 'translate', dx: 20, dy: 10 }, [s.a]);
    drag(createResizeAction({ commit: vi.fn() }), s, 'commit');
    expect(lastTransform(s.scene)).toBeUndefined();
  });

  it('tells every constraint the resize ended, answered, and commits whatever one returns', () => {
    const onCancel = vi.fn();
    const ends = [vi.fn(() => null), vi.fn(() => [])];
    const s = setup(ends.map((onEnd) => ({ onEnd, onCancel })));
    const commit = vi.fn();
    drag(createResizeAction({ commit }), s, 'commit');
    for (const onEnd of ends) {
      expect(onEnd).toHaveBeenCalledTimes(1);
      expect(onEnd).toHaveBeenCalledWith(expect.anything(), { answered: true });
    }
    expect(onCancel).not.toHaveBeenCalled();
    expect(commit).toHaveBeenCalledTimes(1);
  });

  it('is not called when a constraint throws from onEnd, and the rest still end', () => {
    const last = vi.fn();
    const s = setup([{ onEnd: () => { throw new Error('no end'); } }, { onEnd: last }]);
    const commit = vi.fn();
    expect(() => drag(createResizeAction({ commit }), s, 'commit')).toThrow('no end');
    expect(last).toHaveBeenCalledTimes(1);
    expect(commit).not.toHaveBeenCalled();
    expect(s.onRunEnd).toHaveBeenCalledWith(false);
  });

  it('is not called on cancel', () => {
    const s = setup();
    const commit = vi.fn();
    drag(createResizeAction({ commit }), s, 'cancel');
    expect(commit).not.toHaveBeenCalled();
  });
});

describe('a resize constraint', () => {
  it('reads the scene through ctx.adapter', () => {
    const seen: unknown[] = [];
    const s = setup([{ onStart: (ctx: { adapter: { getNode(id: string): unknown }; draggedIds: string[] }) => seen.push(ctx.adapter.getNode(ctx.draggedIds[0]!)) }]);
    drag(createResizeAction(), s, 'commit');
    expect(seen).toEqual([s.scene.get(s.a)]);
  });
});

describe('a resize through a geometry projection', () => {
  it('hands the projection the pose it commits beside the data, flip normalized', () => {
    const scene = createScene<{ kind: string }, 'main', Pose>({ systemLayers: [{ id: 'main' }] });
    const a = scene.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 100, height: 100 }, data: { kind: 'rect' } });
    let to: unknown;
    const geometryProjection = { transform: (node: { data: unknown }, _m: unknown, change: { to: unknown }) => { to = change.to; return node.data; } };
    const ops = resizeSelectionOps(scene as never, [a], { x: 'min', y: 'min' }, { x: 0, y: 0, width: -0.2, height: 1 }, { geometryProjection }, 'Flip');
    scene.applyBatch(ops, 'Flip', defaultCommitAdapter(scene));
    expect(scene.get(a)!.pose).toEqual({ x: -20, y: 0, width: 20, height: 100 });
    expect(to).toEqual(scene.get(a)!.pose);
  });
});
