import { createLoupePickAction } from '@weasel-js/loupe';
import { useLatest } from '@weasel-js/react';
import type { Action } from '@weasel-js/routing';
import { useContext, useMemo } from 'react';
import { LoupeSwitchContext } from './loupeSwitch';

/**
 * The trial's eyedropper as `loupe.pick`, while it is on and the lab has a loupe mounted: a click picks the color the
 * loupe shows at it, and the trial's readout shows it. Null while it is off. `doc` reads the document the trial is drawn
 * in, which a click's client point belongs to.
 */
export function useDropperPick(doc?: () => Document | null | undefined): Action | null {
  const trial = useContext(LoupeSwitchContext);
  const on = (trial?.mounted ?? false) && (trial?.dropper ?? false);
  const latest = useLatest(trial);
  const docOf = useLatest(doc);
  return useMemo(
    () =>
      on
        ? createLoupePickAction({
            dropping: () => true,
            pick: (client) => {
              const hex = client && latest.current?.sample(client, docOf.current?.() ?? undefined);
              if (hex) latest.current?.pick(hex);
            },
          })
        : null,
    [on, latest, docOf],
  );
}
