/** `resolveAll`'s answer, read off what the predicting walks recorded. */
import type { Action } from '../../actions/action';
import type { ResolvedCandidate } from '../contract/dispatcherApi';
import { specificity } from '../routes/matcher';
import { describeEligible, type Ranking, type Walked, type WalkedStep } from '../routes/ranking';

type Verdict = ResolvedCandidate['verdict'];

function verdictOf({ step, of }: WalkedStep): Verdict {
  switch (step.kind) {
    case 'would-fire': return { kind: 'would-fire' };
    case 'barred': return { kind: 'barred', reason: step.reason };
    case 'declined': return { kind: 'disabled', reason: step.reason };
    case 'wrong-stage':
    case 'misbound': return { kind: 'cannot-run', reason: step.kind };
    case 'duplicate': {
      // A repeat binding is told why its variant does not fire, but never fires itself.
      const inherited = of && verdictOf(of);
      return inherited && inherited.kind !== 'would-fire' ? inherited : { kind: 'shadowed' };
    }
    default: return { kind: 'shadowed' };
  }
}

/** Every ranked candidate of the predicting walks one input took, pass by pass, with why it would or would not fire. */
export function verdictsOf(
  passes: ReadonlyArray<{ r: Ranking; walked: Walked }>, evaluateShadowed: boolean,
): ResolvedCandidate[] {
  const ineligible = new Set<Action>();
  return passes.flatMap(({ r, walked }) => {
    const stepOf = new Map(walked.steps.map((s) => [s.match, s]));
    let over = false;
    return r.ordered.flatMap((match): ResolvedCandidate[] => {
      const { binding, scope, ownerId } = match;
      const action = r.actionMap.get(binding.actionId);
      // A binding pointing at an unregistered action can never fire.
      if (!action) return [];
      const walkedStep = stepOf.get(match);
      let verdict: Verdict;
      if (walkedStep) verdict = verdictOf(walkedStep);
      else if (over && !evaluateShadowed && !ineligible.has(action)) verdict = { kind: 'shadowed' };
      else {
        ineligible.add(action);
        verdict = { kind: 'ineligible', reason: describeEligible(action.eligible!) };
      }
      if (verdict.kind === 'would-fire') over = walked.stop === 'fired';
      return [{
        actionId: binding.actionId, action, binding, scope, ownerId,
        specificity: specificity(binding.spec, r.apple), verdict,
      }];
    });
  });
}
