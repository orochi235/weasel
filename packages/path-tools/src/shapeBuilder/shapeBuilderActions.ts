import type { Action, ActionDeps, InvocationCtx, OngoingHandle } from '@weasel-js/routing';
import { ActionDisabledReason, defineAction } from '@weasel-js/routing';
import { NodeOutlineError, withoutPageStructure, type NodeId, type PathOverlay, type TransientPath } from '@weasel-js/core';
import { facesAlong, planShapeBuilder, type ShapeBuilderMode, type ShapeBuilderPlan } from './shapeBuilder';
import type { Point } from '@weasel-js/geom';
import type {} from '../actionParamSchema';
import { type BooleanOpOptions } from '@weasel-js/editing';
import { handBackOperands } from '../shared/handBackOperands';

/** Screen pixels between the points a drag is sampled at for the faces it crosses. */
const SAMPLE_PX = 2;

/** What `resolveOperand` cuts operand `id` from: its world path, paint and stroke frame, or its outline's geometry
 *  (whole, or split by paint where strokes count) and stroke frame. Throws `NodeOutlineError` as the outline does. */
function operandKey(adapter: NonNullable<ActionDeps['booleansAdapter']>, id: NodeId, o: BooleanOpOptions): unknown {
  const frame = adapter.getStrokeFrame?.(id) ?? null;
  const path = adapter.getWorldPath(id);
  if (path) return [path, adapter.getPaint?.(id) ?? null, frame];
  const outline = adapter.getOutline?.(id);
  if (!outline) return null;
  return [(o.strokes ?? 'ignore') === 'ignore' ? outline.path() : outline.parts(), frame];
}

/** The plan's key: the options and each operand's source, back to front. Null when an outline cannot be built yet,
 *  which is no key at all: nothing is cached under it. */
function keyOf(adapter: NonNullable<ActionDeps['booleansAdapter']>, o: BooleanOpOptions, stacked: readonly NodeId[]): string | null {
  try {
    return JSON.stringify([o, stacked.map((id) => [id, operandKey(adapter, id, o)])]);
  } catch (err) {
    if (err instanceof NodeOutlineError) return null;
    throw err;
  }
}

/** The operands' faces, recomputed only when what they are cut from, or its stacking, changes. */
function createPlanCache(opts: () => BooleanOpOptions) {
  let key: string | null = null;
  let keyedOn: ActionDeps['booleansAdapter'] = undefined;
  let plan: ShapeBuilderPlan | null = null;
  return {
    get(deps: ActionDeps): ShapeBuilderPlan | null {
      const adapter = deps.booleansAdapter;
      if (!adapter) return null;
      const scale = deps.view?.get().scale;
      const o = { ...opts(), ...(scale ? { scale } : {}) };
      const sel = operandsOf(deps, adapter);
      const stacked = [...sel].sort((a, b) => adapter.compareZ(a, b));
      const next = keyOf(adapter, o, stacked);
      if (next === null || next !== key || adapter !== keyedOn) {
        const planned = planShapeBuilder(adapter, o, sel);
        plan = planned.kind === 'faces' ? planned : null;
        // A plan that failed for an outline still loading is not kept, so the next hover or click tries again.
        key = planned.kind === 'failed' && planned.reason === 'outlines' ? null : next;
        keyedOn = adapter;
      }
      return plan;
    },
    clear(): void {
      key = null;
      keyedOn = undefined;
      plan = null;
    },
  };
}

/** What the tool cuts: the host's operands, else the adapter's selection, less pages and the page run, which the
 *  stock adapter's `getSelection` and every other action reading operands leave out too. */
function operandsOf(deps: ActionDeps, adapter: NonNullable<ActionDeps['booleansAdapter']>): NodeId[] {
  const ids = (deps.operands?.get() ?? adapter.getSelection()) as readonly NodeId[];
  return [...withoutPageStructure({ get: (id) => adapter.getNode(id) as never }, ids)];
}

const enoughSelected = (deps: ActionDeps | undefined): true | ActionDisabledReason => {
  const adapter = deps?.booleansAdapter;
  if (!deps || !adapter) return ActionDisabledReason.NotApplicable;
  return deps.operands && operandsOf(deps, adapter).length >= 2 ? true : ActionDisabledReason.SelectionRequired;
};

/** What the tool reads on every gesture: how operands are taken, and what a
 *  gesture without Alt does. Alt does the other. */
export interface ShapeBuilderSettings {
  op: BooleanOpOptions;
  mode: ShapeBuilderMode;
}

const OTHER: Record<ShapeBuilderMode, ShapeBuilderMode> = { merge: 'delete', delete: 'merge' };

/** The tool's actions: showing the face under the pointer, and taking the
 *  faces a drag or a click passes through. */
export function createShapeBuilderActions(overlay: PathOverlay, settings: () => ShapeBuilderSettings): {
  actions: Action[];
  reset(): void;
} {
  const plans = createPlanCache(() => settings().op);
  const modeFor = (alt: boolean | undefined): ShapeBuilderMode => (alt ? OTHER[settings().mode] : settings().mode);
  const show = (plan: ShapeBuilderPlan, faces: readonly number[], role: string): void => {
    overlay.set(faces.map((i): TransientPath => ({ path: plan.faces[i]!.path, role })));
  };
  const eligible = { capability: 'path.edit' } as const;
  const requires = ['booleansAdapter', 'operands', 'view'] as const;

  const hover = defineAction({
    id: 'shapeBuilder.showFace',
    label: 'Shape Builder — show the face under the pointer',
    eligible,
    requires,
    invoker: {
      timing: 'immediate',
      run: (deps, p) => {
        const plan = enoughSelected(deps) === true ? plans.get(deps) : null;
        const at = plan && p?.world ? plan.faceAt(p.world.x, p.world.y) : -1;
        if (!plan || at < 0) overlay.clear();
        else show(plan, [at], modeFor(p?.mods?.alt) === 'delete' ? 'remove' : 'chrome');
      },
    },
  });

  const leave: Action = {
    id: 'shapeBuilder.leave',
    label: 'Shape Builder — clear the shown face',
    eligible,
    invoker: { timing: 'immediate', run: () => overlay.clear() },
  };

  const click = defineAction({
    id: 'shapeBuilder.takeFace',
    label: 'Shape Builder — take the face clicked',
    eligible,
    requires,
    enabled: enoughSelected,
    invoker: {
      timing: 'immediate',
      run: (deps, p) => {
        const plan = plans.get(deps);
        if (!plan || !p?.press) return;
        const at = plan.faceAt(p.press.x, p.press.y);
        if (at < 0) return;
        overlay.clear();
        plans.clear();
        handBackOperands(deps.operands, deps.booleansAdapter!, plan.commit([at], modeFor(p.mods?.alt)));
      },
    },
  });

  const drag: Action = {
    id: 'shapeBuilder',
    label: 'Shape Builder',
    eligible,
    requires,
    enabled: enoughSelected,
    invoker: {
      timing: 'ongoing',
      start: (ctx: InvocationCtx): OngoingHandle => {
        const plan = plans.get(ctx.deps);
        if (!plan) return {};
        const scale = ctx.deps.view?.get().scale ?? { x: 1, y: 1 };
        const step = SAMPLE_PX / Math.max(1e-9, (Math.abs(scale.x) + Math.abs(scale.y)) / 2);
        let last: Point = ctx.drag?.start ?? ctx.world;
        const trail: Point[] = [last];
        const picked = facesAlong(plan, [last], step);
        let alt = ctx.modifiers.alt;
        const paint = () => show(plan, picked, modeFor(alt) === 'delete' ? 'remove' : 'picked');
        const reach = (c: InvocationCtx): void => {
          const at = c.drag?.current ?? c.world;
          for (const i of facesAlong(plan, [last, at], step)) if (!picked.includes(i)) picked.push(i);
          last = at;
          trail.push(at);
          alt = c.modifiers.alt;
        };
        paint();
        return {
          kind: 'shapeBuilder',
          onMove: (c) => {
            reach(c);
            paint();
          },
          onEnd: (c, reason) => {
            overlay.clear();
            plans.clear();
            if (reason !== 'commit') return;
            reach(c);
            handBackOperands(ctx.deps.operands, ctx.deps.booleansAdapter!, plan.commit(picked, modeFor(alt)));
          },
          overlay: () => (trail.length >= 2 ? { kind: 'polyline', points: trail } : null),
        };
      },
    },
  };

  return {
    actions: [hover, leave, click, drag],
    reset: () => {
      overlay.clear();
      plans.clear();
    },
  };
}
