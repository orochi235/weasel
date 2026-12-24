import { describe, it, expect, vi } from 'vitest';
import type { InvocationCtx } from '@weasel-js/routing';
import { resizeAction } from './action';
import { createScene } from '@weasel-js/core/engine';
import { lastTransform, recordTransform } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/core';
import type { ResizePolicy } from '@weasel-js/core/engine';
import * as coreOps from '@weasel-js/core/ops';

type Pose = { x: number; y: number; width: number; height: number };

function setup(policy: Partial<ResizePolicy<unknown>>) {
  const scene = createScene<{ kind: string }, 'main', Pose>({
    systemLayers: [{ id: 'main', visible: true, locked: false }],
  });
  const a = scene.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 100, height: 100 }, data: { kind: 'rect' } });
  const recorded = () => scene.historyEntries().length - 1;
  const base = {
    world: { x: 100, y: 100 },
    screen: { x: 0, y: 0 },
    modifiers: { alt: false, ctrl: false, meta: false, shift: false },
    deps: {
      operands: { get: () => [a] as NodeId[] },
      scene: scene,
      resizePolicy: { constraints: [], expandIds: (ids: string[]) => ids, ...policy },
    },
    drag: {
      start: { x: 100, y: 100 },
      current: { x: 100, y: 100 },
      delta: { x: 0, y: 0 },
      affordance: { kind: 'handle:bottom-right', anchor: { x: 'min', y: 'min' } },
    },
  } as unknown as InvocationCtx;
  const grown = {
    ...base,
    drag: { ...base.drag!, current: { x: 150, y: 150 }, delta: { x: 50, y: 50 } },
  } as InvocationCtx;
  return { scene, a, base, grown, recorded };
}

function invoker() {
  const inv = resizeAction.invoker;
  if (!inv || inv.timing !== 'ongoing') throw new Error('expected ongoing');
  return inv;
}

function resize(s: ReturnType<typeof setup>, reason: 'commit' | 'cancel' = 'commit') {
  const handle = invoker().start(s.base, undefined);
  handle.onMove?.(s.grown);
  handle.onEnd?.(s.grown, reason);
}

describe('resizeAction — cancel', () => {
  it('Esc mid-drag lets a constraint withdraw what it published', () => {
    // The shape of an alignment-guide overlay: publish on move, withdraw on end.
    let active: string[] = [];
    const constraint = {
      onMove: () => { active = ['R']; return undefined; },
      onEnd: () => { active = []; return undefined; },
      onCancel: () => { active = []; },
    };
    const s = setup({ constraints: [constraint] as never });
    const handle = invoker().start(s.base, undefined);
    handle.onMove?.(s.grown);
    expect(active).toEqual(['R']);
    handle.onEnd?.(s.grown, 'cancel');
    expect(active).toEqual([]);
  });
});

describe('resizeAction — a constraint whose start throws', () => {
  it('cancels and settles the constraints started before it, and rethrows', () => {
    const calls: string[] = [];
    const first = {
      onStart: () => { calls.push('start'); },
      onCancel: () => { calls.push('cancel'); },
      onSettled: (_: unknown, committed: boolean) => { calls.push(`settled ${committed}`); },
    };
    const broken = { onStart: () => { throw new Error('no start'); }, onCancel: () => { calls.push('broken cancel'); } };
    const s = setup({ constraints: [first, broken] as never });
    expect(() => invoker().start(s.base, undefined)).toThrow('no start');
    expect(calls).toEqual(['start', 'cancel', 'settled false']);
  });
});

describe('resizeAction — lifecycle via the resizePolicy dep', () => {
  it('label names the history entry', () => {
    const s = setup({ label: 'Stretch' });
    resize(s);
    expect(s.scene.historyEntries().at(-1)?.label).toBe('Stretch');
  });

  it('transient resizes without recording an undo entry', () => {
    const s = setup({ transient: true });
    resize(s);
    expect(s.scene.get(s.a)!.pose.width).toBe(150);
    expect(s.recorded()).toBe(0);
  });

  it('fires onRunStart with the resized ids and onRunEnd(true) on commit', () => {
    const onRunStart = vi.fn();
    const onRunEnd = vi.fn();
    const s = setup({ onRunStart, onRunEnd });
    resize(s);
    expect(onRunStart).toHaveBeenCalledWith([s.a]);
    expect(onRunEnd).toHaveBeenCalledTimes(1);
    expect(onRunEnd).toHaveBeenCalledWith(true);
  });

  it('fires onRunEnd(false) on cancel', () => {
    const onRunEnd = vi.fn();
    const s = setup({ onRunEnd });
    resize(s, 'cancel');
    expect(onRunEnd).toHaveBeenCalledWith(false);
  });

  it('a behavior onEnd returning ops commits those in place of the resize', () => {
    const marker: Pose = { x: 7, y: 7, width: 11, height: 11 };
    const onEnd = () => [coreOps.setPose<Pose>({ id: s.a, from: s.scene.get(s.a)!.pose, to: marker, label: 'Marker' })];
    const s = setup({ constraints: [{ onEnd }] as never });
    resize(s);
    expect(s.scene.get(s.a)!.pose).toEqual(marker);
  });

  it('records nothing for Transform Again when a behavior onEnd committed ops of its own', () => {
    const marker: Pose = { x: 7, y: 7, width: 11, height: 11 };
    const onEnd = () => [coreOps.setPose<Pose>({ id: s.a, from: s.scene.get(s.a)!.pose, to: marker, label: 'Marker' })];
    const s = setup({ constraints: [{ onEnd }] as never });
    recordTransform(s.scene, { kind: 'translate', dx: 5, dy: 0 }, [s.a]);
    resize(s);
    expect(lastTransform(s.scene)).toBeUndefined();
  });

  it('records the box it resized to for Transform Again', () => {
    const s = setup({});
    resize(s);
    expect(lastTransform(s.scene)).toEqual({ kind: 'scale', to: { x: 0, y: 0, width: 1.5, height: 1.5 }, anchor: { x: 'min', y: 'min' } });
  });
});

describe('resizeAction — the box a constraint reads', () => {
  it('ctx.current holds the resized box at onEnd for a multi-selection', () => {
    const scene = createScene<{ kind: string }, 'main', Pose>({
      systemLayers: [{ id: 'main', visible: true, locked: false }],
    });
    const a = scene.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 40, height: 40 }, data: { kind: 'rect' } });
    const b = scene.add({ kind: 'mark', layer: 'main', pose: { x: 60, y: 60, width: 40, height: 40 }, data: { kind: 'rect' } });
    let seen: unknown;
    const constraint = { onEnd: (ctx: { current: Map<string, unknown> }) => { seen = ctx.current.get(a as string); } };
    const base = {
      world: { x: 100, y: 100 },
      screen: { x: 0, y: 0 },
      modifiers: { alt: false, ctrl: false, meta: false, shift: false },
      deps: {
        operands: { get: () => [a, b] as NodeId[] },
        scene,
        resizePolicy: { constraints: [constraint], expandIds: (ids: string[]) => ids },
      },
      drag: {
        start: { x: 100, y: 100 },
        current: { x: 100, y: 100 },
        delta: { x: 0, y: 0 },
        affordance: { kind: 'handle:bottom-right', anchor: { x: 'min', y: 'min' } },
      },
    } as unknown as InvocationCtx;
    const grown = { ...base, drag: { ...base.drag!, current: { x: 150, y: 150 }, delta: { x: 50, y: 50 } } } as InvocationCtx;
    const handle = invoker().start(base, undefined);
    handle.onMove?.(grown);
    handle.onEnd?.(grown, 'commit');
    expect(seen).toEqual({ x: 0, y: 0, width: 150, height: 150 });
  });
});

describe('resizeAction — a release with other modifiers held', () => {
  it('locks the aspect when Shift went down after the last move', () => {
    const s = setup({});
    const moved = { ...s.base, drag: { ...s.base.drag!, current: { x: 150, y: 120 }, delta: { x: 50, y: 20 } } } as InvocationCtx;
    const released = { ...moved, modifiers: { ...moved.modifiers, shift: true } } as InvocationCtx;
    const handle = invoker().start(s.base, undefined);
    handle.onMove?.(moved);
    handle.onEnd?.(released, 'commit');
    expect(s.scene.get(s.a)!.pose).toMatchObject({ width: 150, height: 150 });
  });
});

describe('resizeAction — a frame refused as nonfinite', () => {
  it('leaves ctx.current at the box the last accepted frame resized to', () => {
    let seen: unknown;
    let blowUp = false;
    const constraint = {
      onMove: (_: unknown, { pose }: { pose: Pose }) => (blowUp ? { pose: { ...pose, x: Infinity } } : undefined),
      onEnd: (ctx: { current: Map<string, unknown> }) => { seen = ctx.current.get(s.a as string); return undefined; },
    };
    const s = setup({ constraints: [constraint] as never });
    const further = { ...s.base, drag: { ...s.base.drag!, current: { x: 170, y: 170 }, delta: { x: 70, y: 70 } } } as InvocationCtx;
    const handle = invoker().start(s.base, undefined);
    handle.onMove?.(s.grown);
    blowUp = true;
    handle.onMove?.(further);
    handle.onEnd?.(further, 'commit');
    expect(seen).toEqual({ x: 0, y: 0, width: 150, height: 150 });
    expect(s.scene.get(s.a)!.pose).toMatchObject({ width: 150, height: 150 });
  });
});

describe('resizeAction — a shape collapsed flat', () => {
  function flat(at: { x: number; y: number }) {
    const s = setup({});
    s.scene.setPose(s.a, { x: 0, y: 0, width: 0, height: 100 });
    const start = { x: 0, y: 100 };
    const to = (p: { x: number; y: number }) =>
      ({ ...s.base, drag: { ...s.base.drag!, start, current: p, delta: { x: p.x - start.x, y: p.y - start.y } } }) as InvocationCtx;
    recordTransform(s.scene, { kind: 'translate', dx: 5, dy: 0 }, [s.a]);
    const handle = invoker().start(to(start), undefined);
    handle.onMove?.(to(at));
    handle.onEnd?.(to(at), 'commit');
    return s;
  }

  it('leaves Transform Again nothing to repeat when the resize reopens it', () => {
    const s = flat({ x: 30, y: 100 });
    expect(s.scene.get(s.a)!.pose.width).toBe(30);
    expect(lastTransform(s.scene)).toBeUndefined();
  });

  it('is recorded for Transform Again when it stays flat and scales the other way', () => {
    const s = flat({ x: 0, y: 150 });
    expect(lastTransform(s.scene)).toMatchObject({ kind: 'scale', to: { width: 1, height: 1.5 } });
  });
});
