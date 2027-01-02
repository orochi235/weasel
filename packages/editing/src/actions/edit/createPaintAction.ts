import type { Action, ActionDeps, InvocationCtx } from '@weasel-js/routing';
import { ActionDisabledReason, defineAction, resolveParams } from '@weasel-js/routing';
import type { Scene, NodeId } from '@weasel-js/core';
import { commitOps } from '@weasel-js/core/engine';
import { asNodeId, operandContent, requiresContent, withoutPageStructure } from '@weasel-js/core';
import { anyLocked } from '../lockedWrites';
import { paintBaseOf } from './paintInheritance';
import { paintOps, paintPreview, paintTargets, paintWrites, type PaintEdit } from './paintRun';

/** The node data one paint action reads and writes: its own key, nothing else. */
type PaintData<K extends string, TValue> = { [P in K]?: TValue | null };

/** Read a param from the binding. */
export type PickParam<P> = <Key extends keyof P>(key: Key) => P[Key] | undefined;

/**
 * What distinguishes one paint action from another.
 *
 * `TState` is the action's gesture state. It is a reducer, not a paint:
 * `setFill` and `setStroke` supersede a paint with a later color, which no
 * per-field merge of the params can express.
 */
export interface PaintActionSpec<TState, TValue, K extends string, P> {
  id: string;
  label: string;
  /** The `data` key this action owns. */
  dataKey: K;
  /** Gesture state at start, from the binding's params. The invocation's params are then read over it as
   *  `readParams` reads a tick, so an invocation's color supersedes a binding's paint as a later tick's would. */
  initialState(pick: PickParam<P>): TState;
  /** The state one onMove tick moves to, or `null` when its params carry
   *  nothing this action reads — the preview then stands. */
  readParams(prev: TState, params: Readonly<Partial<P>> | undefined): TState | null;
  /** The value to write for one node, from that node's value as it stands —
   *  for an `'inherit'` fill or stroke, its source's, so a write takes
   *  that over rather than the string. `null` writes the absence of paint, which is a value like any other —
   *  a node with `fill: null` paints no fill. Handing back `prev`, or a value
   *  equal to it, leaves the node out of the preview and the commit. */
  merge(prev: TValue | null | undefined, state: TState): TValue | null;
  /** Whether some run could change a node holding `prev`. The action is
   *  `NotApplicable` while no operand passes. Omitted, every node can change. */
  writable?(prev: TValue | null | undefined): boolean;
}

/** The nodes a paint action edits: the params' `ids` when given, else the selection's content, less any the scene
 *  does not hold. */
function targetsOf(deps: ActionDeps | undefined, params: Readonly<Record<string, unknown>> | undefined): readonly NodeId[] {
  const ids = explicitIds(params);
  const scene = deps?.scene;
  if (!scene) return ids === undefined ? operandContent(deps) : ids.map(asNodeId);
  const named = ids === undefined ? operandContent(deps) : withoutPageStructure(scene, ids.map(asNodeId));
  return named.filter((id) => scene.get(id) !== undefined);
}

function explicitIds(params: Readonly<Record<string, unknown>> | undefined): readonly string[] | undefined {
  const ids = params?.ids;
  return Array.isArray(ids) ? (ids as readonly string[]) : undefined;
}

/**
 * The ongoing-action body the paint actions share: it previews without
 * touching the scene, and commits one batch (one undo entry) through
 * `commitOps`.
 *
 * The gesture holds only which nodes it started on and its reduced params.
 * The preview and the commit both read the scene as it then stands, so an edit
 * made during the gesture is kept, a node locked by one is not written, and a
 * node put in a target's place is left alone.
 */
export function createPaintAction<TState, TValue, K extends string, P>(
  spec: PaintActionSpec<TState, TValue, K, P>,
): Action {
  type Data = PaintData<K, TValue>;
  type PaintedScene = Scene<object, string, unknown>;

  const editFor = (state: TState): PaintEdit => ({
    key: spec.dataKey,
    merge: (prev) => spec.merge(prev as TValue | null | undefined, state),
  });

  return defineAction<string, P>({
    id: spec.id,
    label: spec.label,
    eligible: { capability: 'fill.apply' },
    requires: ['operands', 'scene', 'applyOps'],
    invoker: {
      timing: 'ongoing',
      start(ctx, opts) {
        const selection = ctx.deps.operands;
        const scene = ctx.deps.scene as PaintedScene | undefined;

        if (!selection || !scene) return {};

        const fallback = resolveParams(opts?.params);
        type Targeted = { ids?: unknown } | undefined;
        const ids = [...targetsOf(ctx.deps, { ids: (ctx.params as Targeted)?.ids ?? (fallback as Targeted)?.ids })];
        if (ids.length === 0 || anyLocked(scene as never, ids)) return {};

        const pick: PickParam<P> = (key) => fallback?.[key];
        const initial = spec.initialState(pick);

        const targets = paintTargets(scene, ids);
        let state = spec.readParams(initial, ctx.params) ?? initial;
        let edit = editFor(state);
        const preview = paintPreview(scene, targets, () => edit);
        let ended = false;

        return {
          onMove(moveCtx: InvocationCtx<P>): void {
            const next = spec.readParams(state, moveCtx.params);
            if (next === null) return;
            state = next;
            edit = editFor(state);
          },
          onEnd(_endCtx: InvocationCtx, reason: 'commit' | 'cancel'): void {
            ended = true;
            if (reason === 'commit') commitOps(ctx.deps, paintOps(scene, paintWrites(scene, targets, edit)), spec.label);
          },
          previewIds: () => (ended ? [] : preview.ids()),
          previewData: (id: string) => {
            const value = ended ? undefined : preview.data(id);
            return value === undefined ? undefined : { base: scene.get(id as NodeId)?.data, value };
          },
        };
      },
    },
    enabled: (deps, _at, _carried, params) => {
      if (explicitIds(params) === undefined) {
        const given = requiresContent(1)(deps);
        if (given !== true) return given;
      }
      const scene = deps?.scene as Scene<Data, string, unknown> | undefined;
      if (!scene) return true;
      const ids = targetsOf(deps, params);
      if (ids.length === 0) return ActionDisabledReason.NotApplicable;
      if (anyLocked(scene, ids)) return ActionDisabledReason.Locked;
      if (!spec.writable) return true;
      return ids.some((id) => spec.writable!(paintBaseOf(scene, id, spec.dataKey) as TValue | null | undefined)) ? true : ActionDisabledReason.NotApplicable;
    },
  });
}
