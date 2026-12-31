import type { Op } from '@weasel-js/history';
import { planRelease } from '../layout/release';
import type { MoveDelta, MoveSession } from '../session';
import { withDeparture } from './departure';
import { landingPlanOps } from './landingPlanOps';

/** The ops of a release no container took ({@link planRelease}), and of what the containers it takes children out of
 *  do about it. `undefined` when no source layout or exit claims any dragged id, `null` when the release refuses
 *  whole. */
export function layoutReleaseOps(
  session: MoveSession,
  delta: MoveDelta,
  dropCenter: { x: number; y: number } | null,
  pointer: { x: number; y: number },
): Op[] | null | undefined {
  const plan = planRelease(session, delta, dropCenter, pointer);
  if (plan === undefined) return undefined;
  if ('refused' in plan) return null;
  const ops = landingPlanOps(session, plan.landings, delta);
  return ops === null ? null : withDeparture(session, [...plan.ops, ...ops], delta, null);
}
