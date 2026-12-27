import type { Op } from './op';
import { stepOf } from './entryOps';
import type { HistoryStep } from './historyTypes';
import type { Entry } from './serialized';
import { steppedOps, type TakenBack, type WriteScope } from './writeLog';

/** `taken`, newest first as a take-back moved it, as `'goto'` steps: one per stretch of writes made
 *  in the same scope, each listing the entries its writes were of, with what was applied for each. A write naming no
 *  entry counts toward the entry beside it, and a stretch of nothing else has what it applied on the step itself. */
export function cancelSteps(taken: TakenBack): { scope: WriteScope; step: HistoryStep }[] {
  const steps: { scope: WriteScope; groups: { entry: Entry | undefined; applied: Op[] }[] }[] = [];
  for (const { runs, back, scope, entry } of taken) {
    let stretch = steps[steps.length - 1];
    if (stretch?.scope !== scope) steps.push(stretch = { scope, groups: [] });
    const last = stretch.groups[stretch.groups.length - 1];
    const ops = steppedOps(runs, back);
    if (last && (entry === undefined || last.entry === undefined || last.entry === entry)) {
      last.entry ??= entry;
      last.applied.push(...ops);
    } else stretch.groups.push({ entry, applied: ops });
  }
  return steps.map(({ scope, groups }) => {
    const named = groups.filter((g): g is { entry: Entry; applied: Op[] } => g.entry !== undefined);
    const step = stepOf('goto', named.map((g) => g.entry), named.map((g) => g.applied));
    return { scope, step: named.length > 0 ? step : { ...step, applied: groups.flatMap((g) => g.applied) } };
  });
}
