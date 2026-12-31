import { routesForSpec } from '../../../tools/routing/reflection/registry';
import type { DispatcherContext } from '../contract/dispatcherApi';
import type { DispatchRecord, DroppedCandidate, RankedCandidate, RankedPass, RecordCandidate, WalkSkipped } from './dispatchRecord';
import { modifierStateOf, worldPointOf } from '../surface/inputFacts';
import { specificity, type InputEvent, type MatchResult } from '../routes/matcher';
import { describeEligible, namesView, placedBy, type Ranking, type Walked } from '../routes/ranking';

/** One walk an input took: a keymap pass's, or the whole input's, by the `keymapPass` its context names. */
export interface RecordPass {
  r: Ranking;
  walked: Walked;
  ctx: Pick<DispatcherContext, 'keymapPass'>;
  /** Whether it walked what an exclusive claim, since passed on, had barred. */
  unclaimed?: boolean;
}

const rankedPassOf = ({ ctx: { keymapPass }, unclaimed }: RecordPass): RankedPass => {
  const reach = keymapPass === 'only' ? 'keymap' : keymapPass === 'none' ? 'outside' : 'all';
  return unclaimed ? `${reach}-unclaimed` : reach;
};

/** Project the walks one input took, pass by pass, into a plain {@link DispatchRecord}: a keymap's own pass first.
 *  `skipped` says why its passes were not walked, for a record of candidates no walk reached. */
export function buildDispatchRecord(
  passes: readonly RecordPass[],
  event: InputEvent,
  ctx: DispatcherContext,
  predicted: boolean,
  outcome: 'handled' | 'unhandled',
  skipped?: WalkSkipped,
): DispatchRecord {
  const view = ctx.viewId ?? null;
  const candidates = new Map<MatchResult, RecordCandidate>();
  const candidateOf = (r: Ranking, m: MatchResult): RecordCandidate => {
    let c = candidates.get(m);
    if (!c) {
      const eligible = r.actionMap.get(m.binding.actionId)?.eligible;
      c = {
        actionId: m.binding.actionId,
        routes: routesForSpec(m.binding.spec),
        scope: m.scope,
        ownerId: m.ownerId,
        namesView: namesView(m.binding, view),
        specificity: specificity(m.binding.spec, r.apple),
        ...(eligible !== undefined ? { eligible: describeEligible(eligible) } : {}),
      };
      candidates.set(m, c);
    }
    return c;
  };
  const first = passes[0]?.r;
  const keyInput = event.kind === 'key' || event.kind === 'keyHeld' ? event : undefined;
  const world = worldPointOf(event);
  return {
    kind: 'dispatch',
    ts: Date.now(),
    input: {
      eventKind: event.kind,
      ...(keyInput !== undefined ? { key: keyInput.key } : {}),
      ...(keyInput?.code !== undefined ? { code: keyInput.code } : {}),
      modifiers: modifierStateOf(event),
      viewId: view,
      ...(world !== undefined ? { world } : {}),
      ...(first?.ruleCtx !== undefined ? { mode: first.ruleCtx.mode } : {}),
    },
    matched: passes.flatMap(({ r }) => r.matched.map((m) => candidateOf(r, m))),
    dropped: passes.flatMap((p) => droppedOf(p.r, rankedPassOf(p), (m) => candidateOf(p.r, m))),
    passes: skipped === undefined ? passes.map(rankedPassOf) : [],
    ranked: passes.flatMap((p) =>
      rankedOf(p.r, p.walked, rankedPassOf(p), view, (m) => candidateOf(p.r, m))),
    ...(skipped !== undefined ? { skipped } : {}),
    predicted,
    fired: passes.find(({ walked }) => walked.winner)?.walked.winner?.action.id ?? null,
    outcome,
  };
}

/** What a pass's claim and eligibility filters removed. */
function droppedOf(r: Ranking, pass: RankedPass, candidateOf: (m: MatchResult) => RecordCandidate): DroppedCandidate[] {
  const dropped: DroppedCandidate[] = r.barred.map((m): DroppedCandidate => ({
    candidate: candidateOf(m),
    pass,
    filter: 'claim',
    ...(r.claimOwner !== undefined ? { owner: r.claimOwner } : {}),
  }));
  for (const m of r.ordered) {
    if (r.eligible(m)) continue;
    const c = candidateOf(m);
    dropped.push({ candidate: c, pass, filter: 'ineligible', rule: c.eligible ?? '' });
  }
  return dropped;
}

/** A pass's survivors, best first, each with why it sits below the one before and what the walk did. */
function rankedOf(
  r: Ranking, walked: Walked, pass: RankedPass, view: string | null, candidateOf: (m: MatchResult) => RecordCandidate,
): RankedCandidate[] {
  const gated = (m: MatchResult): boolean => r.actionMap.get(m.binding.actionId)?.eligible !== undefined;
  return walked.steps.map(({ match, step }, i) => {
    const prev = walked.steps[i - 1]?.match;
    return {
      candidate: candidateOf(match),
      pass,
      placedBy: prev ? placedBy(prev, match, view, r.ruleCtx !== undefined && gated(prev) && !gated(match), r.apple) : { step: 'first' },
      walk: step,
    };
  });
}
