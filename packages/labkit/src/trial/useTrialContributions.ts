import { useMemo } from 'react';
import { withMarks } from '../annotations/labMarks';
import { builtinContributions, TRANSIENT_BUILTINS } from '../chrome/builtins';
import { mergeContributions, suppressContributions } from '../chrome/merge';
import type { TrialChromeContext, TrialContribution, TrialSidebar } from '../chrome/types';
import type { LeafRenderer } from '../config/types';
import type { Instrument } from '../instrument/types';
import { FLOAT_TOGGLE_ID, floatToggle } from './FloatSidebar';

/** What a trial's chrome is assembled from. */
export interface TrialContributionSources {
  instrument: Instrument;
  ctx: TrialChromeContext;
  marks: boolean;
  renderers?: Record<string, LeafRenderer>;
  trialChrome?: readonly TrialContribution[];
  chrome?: readonly TrialContribution[];
  suppress?: readonly string[];
  hide?: readonly string[];
  sidebar: TrialSidebar;
}

/**
 * Throws on a declared contribution or tool taking an id a built-in holds only at times. Merging catches a clash
 * only while that built-in is there, so this one would throw later, once the trial reaches the state that adds it.
 */
function refuseTransientIds(declared: readonly (readonly { id: string }[])[]): void {
  for (const bundle of declared) {
    for (const { id } of bundle) {
      if (!TRANSIENT_BUILTINS.has(id)) continue;
      throw new Error(
        `[labkit] contribution id "${id}" belongs to a built-in the trial adds at times; rename yours. ` +
          'To replace a built-in, suppress the built-in and add yours under another id.',
      );
    }
  }
}

/**
 * The trial's contributions: the instrument's, the runtime's and the lab's, merged and suppressed. `offered` is
 * what the trial binds keys for; `shown` is what its regions draw, which leaves out the ones `hide` names.
 */
export function useTrialContributions({
  instrument,
  ctx,
  marks,
  renderers,
  trialChrome,
  chrome,
  suppress,
  hide,
  sidebar,
}: TrialContributionSources): { offered: TrialContribution[]; shown: TrialContribution[] } {
  const floating = sidebar === 'float';
  return useMemo(() => {
    refuseTransientIds([
      instrument.tools?.tools ?? [],
      instrument.chrome ?? [],
      trialChrome ?? [],
      chrome ?? [],
    ]);
    const kept = suppressContributions(
      mergeContributions(
        floating ? [floatToggle] : [],
        builtinContributions(withMarks(instrument, marks), ctx, renderers),
        [...(instrument.chrome ?? [])],
        [...(trialChrome ?? [])],
        [...(chrome ?? [])],
      ),
      suppress ?? [],
      TRANSIENT_BUILTINS,
    );
    const drawn = suppressContributions(kept, hide ?? [], TRANSIENT_BUILTINS, 'hide');
    // Nothing the float panel would hold, nothing to open: every section hidden or torn out.
    if (drawn.some((c) => isFloated(c, ctx))) return { offered: kept, shown: drawn };
    const toggleless = (list: TrialContribution[]) => list.filter((c) => c.id !== FLOAT_TOGGLE_ID);
    return { offered: toggleless(kept), shown: toggleless(drawn) };
  }, [floating, instrument, ctx, trialChrome, chrome, suppress, hide, renderers, marks]);
}

/** Whether the float panel holds `c`: a sidebar contribution not torn out into the workspace. */
function isFloated(c: TrialContribution, ctx: TrialChromeContext): boolean {
  return c.region === 'sidebar' && (c.render !== undefined || !ctx.undockedPanels.includes(c.id));
}
