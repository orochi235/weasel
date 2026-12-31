/**
 * A layout drop in the move's behavior chain: where it stands behind the
 * binding's own behaviors, and what it answers when a drop it took has
 * nothing to write.
 */
import { describe, it, expect, vi } from 'vitest';
import type { BindingOptions, InvocationCtx } from '@weasel-js/routing';
import { createScene, asNodeId, type RectPose } from '@weasel-js/core/engine';
import type { Op } from '@weasel-js/history';
import type { LayoutStrategy, ReflowTransition, MoveBehavior } from '@weasel-js/core/engine';
import { moveAction } from './action';
import * as coreOps from '@weasel-js/core/ops';

const T = asNodeId('target');
const KID = asNodeId('kid');
const SIB = asNodeId('sib');
const MODS = { alt: false, ctrl: false, meta: false, shift: false };
const box = (x: number, y: number): RectPose => ({ x, y, width: 10, height: 10 });
const HOME = box(110, 110);
const SLOT = box(150, 150);

type Hooks = Pick<LayoutStrategy<RectPose>, 'commitDrop' | 'releaseDrop'>;

/** A container holding the dragged `kid` and a sibling its drop displaces. */
function fixture(hooks: Partial<Hooks>, more: { behaviors?: MoveBehavior<unknown>[]; reflow?: ReflowTransition<unknown>; deps?: object } = {}) {
  const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  scene.add({ id: T, kind: 'group', layer: 'main', data: {}, pose: { x: 100, y: 100, width: 200, height: 200 } });
  scene.add({ id: KID, kind: 'mark', layer: 'main', parent: T, data: {}, pose: HOME });
  scene.add({ id: SIB, kind: 'mark', layer: 'main', parent: T, data: {}, pose: box(150, 110) });
  const layout = {
    snap: { pickTarget: (targets: unknown[]) => targets[0] ?? null },
    childPoses: () => new Map(),
    getDropTargets: () => [{ pose: SLOT, origin: { x: SLOT.x, y: SLOT.y } }],
    reflowPoses: () => new Map([[SIB as string, box(110, 150)]]),
    commitDrop: () => [],
    ...hooks,
  } as unknown as LayoutStrategy<unknown>;
  const onRunEnd = vi.fn();
  const base = {
    world: { x: 115, y: 115 },
    modifiers: MODS,
    deps: {
      operands: { get: () => [KID] },
      scene,
      layout: { getLayout: (id: string) => (id === T ? layout : null), reflow: more.reflow },
      ...more.deps,
    },
  };
  const invoker = moveAction.invoker!;
  if (invoker.timing !== 'ongoing') throw new Error('expected ongoing');
  const handle = invoker.start(
    base as unknown as InvocationCtx,
    { behaviors: more.behaviors ?? [], params: { onRunEnd } } as BindingOptions,
  );
  const dragTo = (x: number, y: number): InvocationCtx => ({
    ...base,
    world: { x, y },
    drag: { start: { x: 115, y: 115 }, current: { x, y }, delta: { x: x - 115, y: y - 115 } },
  }) as unknown as InvocationCtx;
  const setReflow = (next: ReflowTransition<unknown> | undefined): void => { base.deps.layout.reflow = next; };
  return { scene, handle, dragTo, onRunEnd, setReflow };
}

/** Records what a move asks of the reflow transition. */
function recorder() {
  const calls: string[] = [];
  const reflow: ReflowTransition<unknown> = {
    glide: (id) => { calls.push(`glide:${id}`); },
    settle: (id, opts) => { calls.push(`settle:${id}${opts?.from === undefined ? '' : `:from${(opts.from as RectPose).x}`}`); },
    stop: (id) => { calls.push(`stop:${id}`); },
    poseOf: () => undefined,
  };
  return { calls, reflow };
}

describe('moveAction — a layout drop behind the binding\'s behaviors', () => {
  it('leaves the commit to a binding behavior that answers at end, and still settles its glides', () => {
    const commitDrop = vi.fn((): Op[] => [coreOps.setPose<RectPose>({ id: KID, from: HOME, to: SLOT, label: 'Drop' })]);
    const { calls, reflow } = recorder();
    const claims: MoveBehavior<unknown> = { onEnd: () => [] };
    const { scene, handle, dragTo, onRunEnd } = fixture({ commitDrop }, { behaviors: [claims], reflow });
    handle.onMove!(dragTo(155, 155));
    expect(calls).toEqual(['glide:sib']);
    handle.onEnd!(dragTo(155, 155), 'commit');
    expect(commitDrop).not.toHaveBeenCalled();
    expect(scene.get(KID)!.pose).toEqual(HOME);
    expect(onRunEnd).toHaveBeenCalledWith(true);
    expect(calls.slice(1)).toEqual(['glide:sib', 'settle:sib', 'settle:kid:from150']);
  });

  it('still glides the dragged node home from where it was let go when a binding behavior\'s onEnd throws', () => {
    const commitDrop = vi.fn((): Op[] => []);
    const { calls, reflow } = recorder();
    const throws: MoveBehavior<unknown> = { onEnd: () => { throw new Error('behavior failed'); } };
    const { scene, handle, dragTo, onRunEnd } = fixture({ commitDrop }, { behaviors: [throws], reflow });
    handle.onMove!(dragTo(155, 155));
    expect(() => handle.onEnd!(dragTo(155, 155), 'commit')).toThrow('behavior failed');
    expect(calls.slice(1)).toEqual(['glide:sib', 'settle:sib', 'settle:kid:from150']);
    expect(commitDrop).not.toHaveBeenCalled();
    expect(scene.get(KID)!.pose).toEqual(HOME);
    expect(onRunEnd).toHaveBeenCalledWith(false);
  });

  it('still lands every other node when a sibling\'s glide fails to settle, and stops showing that one', () => {
    const { calls, reflow } = recorder();
    const { handle, dragTo, onRunEnd } = fixture({}, {
      reflow: { ...reflow, settle: (id, opts) => { reflow.settle(id, opts); if (id === SIB) throw new Error('settle failed'); } },
    });
    handle.onMove!(dragTo(155, 155));
    expect(() => handle.onEnd!(dragTo(155, 155), 'cancel')).toThrow('settle failed');
    expect(calls.slice(1)).toEqual(['settle:sib', 'stop:sib', 'settle:kid:from150']);
    expect(onRunEnd).toHaveBeenCalledWith(false);
  });

  it('asks no source layout what to write when a binding behavior answers at end', () => {
    const releaseDrop = vi.fn((): Op[] | null => []);
    const claims: MoveBehavior<unknown> = { onEnd: () => [] };
    const { handle, dragTo } = fixture({ releaseDrop }, { behaviors: [claims] });
    handle.onMove!(dragTo(500, 500));
    releaseDrop.mockClear();
    handle.onEnd!(dragTo(500, 500), 'commit');
    // The release's own frame asks, to show whether the child leaves; the commit does not.
    expect(releaseDrop).toHaveBeenCalledTimes(1);
  });
});

describe('moveAction — a layout drop with nothing to write', () => {
  it('commits nothing and does not translate when the accepted drop yields no ops', () => {
    const applyOps = vi.fn();
    const { scene, handle, dragTo, onRunEnd } = fixture({ commitDrop: () => [] }, { deps: { applyOps } });
    handle.onMove!(dragTo(155, 155));
    handle.onEnd!(dragTo(155, 155), 'commit');
    expect(applyOps).not.toHaveBeenCalled();
    expect(scene.get(KID)!.pose).toEqual(HOME);
    expect(onRunEnd).toHaveBeenCalledWith(false);
  });

  it('commits nothing and does not translate when a release claims the drop with no ops', () => {
    const applyOps = vi.fn();
    const { scene, handle, dragTo, onRunEnd } = fixture({ releaseDrop: () => [] }, { deps: { applyOps } });
    handle.onMove!(dragTo(500, 500));
    handle.onEnd!(dragTo(500, 500), 'commit');
    expect(applyOps).not.toHaveBeenCalled();
    expect(scene.get(KID)!.pose).toEqual(HOME);
    expect(onRunEnd).toHaveBeenCalledWith(false);
  });
});

describe('moveAction — the reflow transition replaced mid-drag', () => {
  it.each([['at the next move', true], ['at the release', false]])('settles the glides the old one started, %s', (_, moves) => {
    const old = recorder();
    const next = recorder();
    const { handle, dragTo, setReflow } = fixture({}, { reflow: old.reflow });
    handle.onMove!(dragTo(150, 150));
    expect(old.calls).toEqual([`glide:${SIB}`]);
    setReflow(moves ? next.reflow : undefined);
    if (moves) handle.onMove!(dragTo(151, 150));
    handle.onEnd!(dragTo(151, 150), 'cancel');
    expect(old.calls).toEqual([`glide:${SIB}`, `settle:${SIB}`]);
    if (moves) expect(next.calls).toContain(`settle:${SIB}`);
  });

  it('settles a node caught mid-glide by the one that held it', () => {
    const calls: string[] = [];
    const old = { ...recorder().reflow, settle: (id: string) => { calls.push(id); }, poseOf: (id: string) => (id === KID ? box(112, 110) : undefined) };
    const { handle, dragTo, setReflow } = fixture({}, { reflow: old });
    handle.onMove!(dragTo(150, 150));
    setReflow(undefined);
    handle.onEnd!(dragTo(150, 150), 'cancel');
    expect(calls).toContain(KID);
  });
});
