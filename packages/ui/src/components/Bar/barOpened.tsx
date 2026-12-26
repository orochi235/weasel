import type { ReactNode } from 'react';
import { FormScope, type ControlForm } from '../ActionButton/controlForm';
import { FitScope } from '../FitLabel/FitLabel';
import { RunScope } from '../Run';
import { BarMarkContext } from './barOrder';

/**
 * What a bar opens, a popover or its More menu, cut off from the bar's own context, which crosses the portal: the run is
 * not the bar's, no unit is marked for a reorder, controls take the opened `form`, and labels are not the bar's to fit.
 */
export function OpenedFromBar({ form, children }: { form: ControlForm; children: ReactNode }) {
  return (
    <FitScope value={null}>
      <RunScope fresh>
        <BarMarkContext.Provider value={false}>
          <FormScope form={form}>{children}</FormScope>
        </BarMarkContext.Provider>
      </RunScope>
    </FitScope>
  );
}
