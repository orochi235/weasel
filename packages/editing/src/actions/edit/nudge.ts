import { ActionDisabledReason, type Action } from '@weasel-js/routing';
import { requiresContent, operandContent, moveLead, moveNodesOps, nudgeSpec, NUDGE_LABEL, nudgeDelta, type NudgeDirection, captureTransformStart, recordTransform } from '@weasel-js/core';
import { NUDGE_GROUP } from '../../actionGroups';
import { commitTransform, transformAnswer } from '../lockedWrites';
import { keyAddressesAnchors, unlessAnchorsAddressed } from '../anchorKeys';

/**
 * The nudge descriptor for one direction: bare arrow (magnitude='small') and
 * Shift+arrow (magnitude='big').
 */
function makeNudgeAction(dir: NudgeDirection): Action & { requires: string[] } {
  return {
    id: `nudge.${dir}`,
    label: `Nudge ${NUDGE_LABEL[dir]}`,
    group: NUDGE_GROUP,
    defaultBinding: [
      { spec: nudgeSpec(dir, false), opts: { id: `nudge.${dir}.small`, params: { magnitude: 'small' } } },
      { spec: nudgeSpec(dir, true), opts: { id: `nudge.${dir}.big`, params: { magnitude: 'big' } } },
    ],
    eligible: { capability: 'selection.transform' },
    // `editAnchors` for the gate below: with anchors or a mark selected in an open path, the arrows are theirs.
    requires: ['operands', 'scene', 'applyOps', 'geometryProjection', 'poseDescriptor', 'transformFollowers', 'editAnchors', 'view'],
    invoker: {
      timing: 'immediate',
      run: (deps, params) => {
        if (keyAddressesAnchors(deps)) return;
        const { dx, dy } = nudgeDelta(dir, params?.magnitude);
        const selection = deps.operands;
        const scene = deps.scene;
        if (!selection || !scene) return;
        const ids = selection.get() as readonly string[];
        const ops = moveNodesOps(scene, ids, { dx, dy }, deps, 'Nudge');
        const lead = moveLead(scene, ids, { dx, dy }, deps);
        const subject = operandContent(deps);
        const before = captureTransformStart(scene, subject);
        if (commitTransform(deps, scene, ops, 'Nudge')) {
          recordTransform(scene, { kind: 'translate', dx, dy, ...(lead ? { lead } : {}) }, subject, deps, before);
        }
      },
    },
    // On while some selected node would move: a step rounding absorbs moves nothing (2026-11-10 ruling).
    // Off while the arrows address the anchors of an open path, even where their nudge is refused.
    enabled: (deps, _at, _carried, params) => unlessAnchorsAddressed(deps, () => {
      const given = requiresContent(1)(deps);
      if (given !== true) return given;
      if (!deps?.scene) return ActionDisabledReason.NotApplicable;
      const { dx, dy } = nudgeDelta(dir, params?.magnitude);
      return transformAnswer(deps, deps.scene, moveNodesOps(deps.scene, operandContent(deps), { dx, dy }, deps, 'Nudge'), 'Nudge');
    }),
  };
}

/** Nudge up: the Up arrow, a big step with Shift. */
export const nudgeUpAction    = makeNudgeAction('up');
/** Nudge down: the Down arrow, a big step with Shift. */
export const nudgeDownAction  = makeNudgeAction('down');
/** Nudge left: the Left arrow, a big step with Shift. */
export const nudgeLeftAction  = makeNudgeAction('left');
/** Nudge right: the Right arrow, a big step with Shift. */
export const nudgeRightAction = makeNudgeAction('right');
