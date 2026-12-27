import type { ActionDeps, BindingOptions, InvocationCtx } from '@weasel-js/routing';
import type { Op, NodeId, Scene } from '@weasel-js/core';
import { childVerdict, gestureReaders, type GestureReaders, sceneGestureFrames, reduceBehaviorEnd, runBehaviorStart, pointerStateOf, boundsOffset, poseDescriptorOf } from '@weasel-js/core';
import type { CloneBehavior, CloneBehaviorResult, CloneEnd, GestureContext, GroupTransform } from '@weasel-js/core/engine';
import { defaultCommitAdapter, operandMethods } from '@weasel-js/core/engine';
import { openDrop } from '../move/dropClaim';

type Delta = { dx: number; dy: number };

/** A clone drag's behaviors and the context they are told. */
export interface CloneBehaviors {
  readonly list: readonly CloneBehavior<unknown>[];
  readonly gctx: GestureContext<unknown>;
  /** The drag's delta as the behaviors reshape it, each seeing the one before. */
  shape(moveCtx: InvocationCtx, raw: Delta): Delta;
  /** What the behaviors answer for the commit; see `reduceBehaviorEnd`. */
  end(delta: Delta, copyOps: CloneEnd['copyOps']): Op[] | null | undefined;
}

/**
 * Start the binding's behaviors over the poses the copies are measured from:
 * `origins`, in world, keyed by the original's id. `landed` is where a drag
 * puts the copy of one of them.
 */
export function startCloneBehaviors(
  ctx: InvocationCtx,
  opts: BindingOptions | undefined,
  scene: Scene<unknown, string, unknown>,
  roots: readonly NodeId[],
  origins: ReadonlyMap<NodeId, unknown>,
  landed: (id: NodeId, dx: number, dy: number) => unknown,
): CloneBehaviors {
  const list = (opts?.behaviors ?? []) as CloneBehavior<unknown>[];
  const readers: GestureReaders = gestureReaders(ctx.deps as Pick<ActionDeps, 'view' | 'kitSettings'>);
  const origin = new Map<string, unknown>(origins as ReadonlyMap<string, unknown>);
  const gctx: GestureContext<unknown> = {
    draggedIds: roots as unknown as string[],
    origin,
    current: new Map(origin),
    snap: null,
    modifiers: { ...ctx.modifiers },
    pointer: pointerStateOf(ctx.world, ctx),
    view: readers.view(),
    plane: readers.plane(),
    kitSettings: readers.kitSettings,
    frames: sceneGestureFrames(scene, ctx.deps),
    offset: boundsOffset(poseDescriptorOf(ctx.deps.poseDescriptor)),
    // The copies have no ids yet, as an insert's nodes have none.
    admits: (parent) => childVerdict(scene, parent as NodeId, [], ctx.deps.canDropInto) === true,
    adapter: defaultCommitAdapter(scene, operandMethods(ctx.deps.operands)),
    scratch: {},
  };
  const place = ({ dx, dy }: Delta): void => {
    const current = new Map<string, unknown>();
    for (const id of origins.keys()) current.set(id as string, landed(id, dx, dy));
    gctx.current = current;
  };
  runBehaviorStart(list, gctx);
  return {
    list,
    gctx,
    shape(moveCtx, raw) {
      if (list.length === 0) return raw;
      gctx.modifiers = { ...moveCtx.modifiers };
      gctx.pointer = pointerStateOf(moveCtx.world, moveCtx);
      gctx.view = readers.view();
      gctx.plane = readers.plane();
      place(raw);
      let transform: GroupTransform = { kind: 'translate', ...raw };
      openDrop(gctx);
      for (const b of list) {
        const r: CloneBehaviorResult<unknown> | void = b.onMove?.(gctx, transform);
        if (!r) continue;
        if (r.transform) {
          transform = r.transform;
          // The next behavior reads the landing this transform makes.
          place(transform);
        }
        if (r.snap !== undefined) gctx.snap = r.snap;
      }
      return { dx: transform.dx, dy: transform.dy };
    },
    end(delta, copyOps) {
      place(delta);
      return reduceBehaviorEnd<GestureContext<unknown>, CloneEnd>(list, gctx, { copyOps });
    },
  };
}
