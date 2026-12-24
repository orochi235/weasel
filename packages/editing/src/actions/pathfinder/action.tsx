import type { IconRef } from '@weasel-js/icons';
import { reachesLocked, warnOutlines } from '@weasel-js/core';
import type { NodeId, Scene } from '@weasel-js/core';
import type { Action, ActionDeps, ImmediateInvoker } from '@weasel-js/routing';
import { ActionDisabledReason } from '@weasel-js/routing';
import { icon } from '../../icons.gen';
import { applyBooleanOp, previewBooleanOp, type BooleanOp, type BooleanOpOptions, type BooleanStrokes, type BooleansAdapter } from '../../booleans';
import { resolveEntries } from '../../booleans/booleans';
import { PATHFINDER_GROUP } from '../../actionGroups';

const ID_FOR: Record<BooleanOp, string> = {
  union: 'pathfinder.union',
  intersect: 'pathfinder.intersect',
  subtract: 'pathfinder.subtract',
  exclude: 'pathfinder.exclude',
  divide: 'pathfinder.divide',
  crop: 'pathfinder.crop',
  trim: 'pathfinder.trim',
  merge: 'pathfinder.merge',
};

const LABEL_FOR: Record<BooleanOp, string> = {
  union: 'Unite',
  intersect: 'Intersect',
  subtract: 'Minus Front',
  exclude: 'Exclude',
  divide: 'Divide',
  crop: 'Crop',
  trim: 'Trim',
  merge: 'Merge',
};

const ICON_FOR: Record<BooleanOp, IconRef> = {
  union: icon('core:union'),
  intersect: icon('core:intersect'),
  subtract: icon('core:subtract'),
  exclude: icon('core:exclude'),
  divide: icon('divide'),
  crop: icon('crop'),
  trim: icon('trim'),
  merge: icon('merge'),
};

/** What a stroked operand gives the built-in Pathfinder actions, and a tool
 *  that should count strokes as they do. */
export const PATHFINDER_STROKES: BooleanStrokes = 'unfilled';

// ---------------------------------------------------------------------------
// Static descriptors
// ---------------------------------------------------------------------------

function opOptions(deps: ActionDeps): BooleanOpOptions {
  const scale = deps.view?.get().scale;
  return { strokes: PATHFINDER_STROKES, ...(scale ? { scale } : {}) };
}

/** Whether `op` would remove a locked node: every operand it resolves is deleted for its result, and with it
 *  whatever the scene removes alongside, as Delete counts it. */
function operandLocked(deps: ActionDeps, adapter: BooleansAdapter, op: BooleanOp): boolean {
  const scene = deps.scene as Scene<unknown, string, unknown> | undefined;
  if (!scene) return false;
  const entries = resolveEntries(adapter, [...adapter.getSelection()] as NodeId[], op, opOptions(deps));
  return Array.isArray(entries) && reachesLocked(scene, entries.map((e) => e.id));
}

/** What `enabled` answers, asking the question `run` answers (ruled 2026-11-09 and 2026-11-10): not applicable
 *  where the operation makes nothing, locked where it would delete a locked operand. An operand whose outline
 *  cannot be built leaves it enabled, so the run can say why it stopped. */
function pathfinderAnswer(deps: ActionDeps | undefined, op: BooleanOp): true | ActionDisabledReason {
  // The adapter's selection is what `run` acts on, so it answers both questions.
  const adapter = deps?.booleansAdapter;
  if (!deps || !adapter || adapter.getSelection().length < 2) return ActionDisabledReason.SelectionRequired;
  if (previewBooleanOp(adapter, op, opOptions(deps)).kind === 'noop') return ActionDisabledReason.NotApplicable;
  return operandLocked(deps, adapter, op) ? ActionDisabledReason.Locked : true;
}

function makePathfinderAction(op: BooleanOp): Action {
  return {
    id: ID_FOR[op],
    label: LABEL_FOR[op],
    icon: ICON_FOR[op],
    group: PATHFINDER_GROUP,
    eligible: { capability: 'shape.create' },
    requires: ['operands', 'scene', 'booleansAdapter', 'view', 'previewPaths', 'notices'],
    // No chord of its own: `PATHFINDER_KEYMAP` binds each operation to a held
    // key behind the leader Alt+P.
    invoker: {
      timing: 'immediate',
      run: (deps) => {
        const adapter = deps.booleansAdapter;
        if (!adapter || operandLocked(deps, adapter, op)) return;
        const result = applyBooleanOp(adapter, op, opOptions(deps));
        if (result.kind === 'failed') warnOutlines(deps.notices, 'pathfinder', result.error);
      },
    } satisfies ImmediateInvoker,
    preview: (deps) => {
      const adapter = deps.booleansAdapter;
      const paths = deps.previewPaths;
      if (!adapter || !paths) return;
      const result = previewBooleanOp(adapter, op, opOptions(deps));
      if (result.kind !== 'pieces') return;
      return paths.show(result.pieces.map((piece) => {
        const paint = piece.paint ?? adapter.getPaint?.(piece.sourceId);
        return paint ? { path: piece.path, paint } : { path: piece.path };
      }));
    },
    enabled: (deps) => pathfinderAnswer(deps, op),
  };
}

/** Static descriptor for pathfinder-union. */
export const pathfinderUnionAction     = makePathfinderAction('union');
/** Static descriptor for pathfinder-subtract. */
export const pathfinderSubtractAction  = makePathfinderAction('subtract');
/** Static descriptor for pathfinder-intersect. */
export const pathfinderIntersectAction = makePathfinderAction('intersect');
/** Static descriptor for pathfinder-exclude. */
export const pathfinderExcludeAction   = makePathfinderAction('exclude');
/** Static descriptor for pathfinder-divide. */
export const pathfinderDivideAction    = makePathfinderAction('divide');
/** Static descriptor for pathfinder-crop. */
export const pathfinderCropAction      = makePathfinderAction('crop');
/** Static descriptor for pathfinder-trim. */
export const pathfinderTrimAction      = makePathfinderAction('trim');
/** Static descriptor for pathfinder-merge. */
export const pathfinderMergeAction     = makePathfinderAction('merge');

