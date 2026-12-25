import type { LabChromeContext } from '@weasel-js/labkit';
import type { IndexEntry } from '../../story/types';
import { revealTrial } from '../revealTrial';
import { setRoute } from '../useRoute';

/** Runs `entry` in the lab's focused trial, or with `another` in a new one, and names it in the URL. */
export function openStory(ctx: LabChromeContext, entry: IndexEntry, another: boolean): void {
  const focused = ctx.trials.find((trial) => trial.id === ctx.focusedTrialId);
  if (another || !focused) {
    const made = ctx.addTrial(entry.id);
    setRoute(entry.id, made === null ? {} : { trial: made });
  } else if (focused.instrumentName === entry.id) {
    // The URL may name another story, or none; the trial's knobs stand, or the route would read as "no knobs set".
    revealTrial(focused.id);
    setRoute(entry.id, { fromTrial: true, trial: focused.id });
  } else {
    const made = ctx.swapTrial(focused.id, entry.id);
    setRoute(entry.id, { inPlace: true, ...(made === null ? {} : { trial: made }) });
  }
}
