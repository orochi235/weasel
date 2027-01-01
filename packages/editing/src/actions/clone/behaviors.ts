import type { MutableGestureContext } from '../mutableGestureContext';
import type { ActionDeps, BindingOptions, InvocationCtx, NodeId } from '@weasel-js/routing';
import type { Scene } from '@weasel-js/core';
import type { Op } from '@weasel-js/history';
import { childVerdict, gestureReaders, type GestureReaders, sceneGestureFrames, reduceBehaviorEnd, runBehaviorStart, pointerStateOf, boundsOffset, poseDescriptorOf } from '@weasel-js/core';
import type { CloneDelta } from './scratch';
import type { CloneBehavior, CloneBehaviorResult, CloneEnd, GestureContext } from '@weasel-js/core/engine';
import { defaultCommitAdapter, operandMethods } from '@weasel-js/core/engine';
import { dragPresentation, foldDragPresentation } from '../dragPresentation';
import { openDrop } from '../move/dropClaim';

/** A clone drag's behaviors and the context they are told. */
export interface CloneBehaviors {
  readonly list: readonly CloneBehavior<unknown>[];
  readonly gctx: MutableGestureContext<GestureContext<unknown>>;
  /** Where the drag `raw` takes the copies as the behaviors reshape it, each seeing the one before. */
  shape(moveCtx: InvocationCtx, raw: { dx: number; dy: number }): { delta: CloneDelta; presentation: ReturnType<typeof dragPresentation> };
  /** What the behaviors answer for the commit; see `reduceBehaviorEnd`. */
  end(delta: CloneDelta, copyOps: CloneEnd['copyOps']): Op[] | null | undefined;
}

/**
 * Start the binding's behaviors over the poses the copies are measured from:
 * `origins`, in the edited plane, keyed by the original's id. `landed` is where a drag
 * puts the copy of one of them, and `inPlane` a stored pose of one, both in that plane.
 */
export function startCloneBehaviors(
  ctx: InvocationCtx,
  opts: BindingOptions | undefined,
  scene: Scene<unknown, string, unknown>,
  roots: readonly NodeId[],
  origins: ReadonlyMap<NodeId, unknown>,
  landed: (id: NodeId, delta: CloneDelta) => unknown,
  inPlane: (id: NodeId, stored: unknown) => unknown,
): CloneBehaviors {
  const list = (opts?.behaviors ?? []) as CloneBehavior<unknown>[];
  const readers: GestureReaders = gestureReaders(ctx.deps as Pick<ActionDeps, 'view' | 'kitSettings'>);
  const origin = new Map<string, unknown>(origins as ReadonlyMap<string, unknown>);
  const gctx: MutableGestureContext<GestureContext<unknown>> = {
    draggedIds: roots,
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
    // The copies have no ids yet: a container is told of the nodes they are made from.
    admits: (parent) => childVerdict(scene, parent as NodeId, [], ctx.deps.canDropInto, undefined, roots.flatMap((id) => scene.get(id) ?? [])) === true,
    adapter: defaultCommitAdapter(scene, operandMethods(ctx.deps.operands)),
    scratch: {},
  };
  const place = (delta: CloneDelta): void => {
    const current = new Map<string, unknown>();
    for (const id of origins.keys()) current.set(id as string, landed(id, delta));
    gctx.current = current;
  };
  runBehaviorStart(list, gctx);
  return {
    list,
    gctx,
    shape(moveCtx, raw) {
      let delta: CloneDelta = { dx: raw.dx, dy: raw.dy, posed: new Map() };
      const presentation = dragPresentation();
      if (list.length === 0) return { delta, presentation };
      gctx.modifiers = { ...moveCtx.modifiers };
      gctx.pointer = pointerStateOf(moveCtx.world, moveCtx);
      gctx.view = readers.view();
      gctx.plane = readers.plane();
      place(delta);
      openDrop(gctx);
      for (const b of list) {
        const r: CloneBehaviorResult<unknown> | void = b.onMove?.(gctx, { kind: 'translate', dx: delta.dx, dy: delta.dy });
        if (!r) continue;
        foldDragPresentation(presentation, r);
        const { dx, dy } = r.transform ?? delta;
        const posed = new Map(delta.posed);
        for (const [id, pose] of (r.poses ?? []) as Iterable<[NodeId, unknown]>) {
          // Only a copy the drag places is posed: the rest of the scene stays as it is.
          if (origins.has(id)) posed.set(id, { pose: inPlane(id, pose), dx, dy });
        }
        if (r.transform || r.poses) {
          delta = { dx, dy, posed };
          // The next behavior reads the landing this answer makes.
          place(delta);
        }
        if (r.snap !== undefined) gctx.snap = r.snap;
      }
      return { delta, presentation };
    },
    end(delta, copyOps) {
      place(delta);
      return reduceBehaviorEnd<GestureContext<unknown>, CloneEnd>(list, gctx, {
        copyOps,
        withdrawSnap: (target) => { if (gctx.snap === target) gctx.snap = null; },
      });
    },
  };
}
