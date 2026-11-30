import type { Action } from '@weasel-js/core';
import { createLoupePickAction } from '@weasel-js/loupe';
import { useLatest } from '@weasel-js/react';
import { useContext, useMemo } from 'react';
import { LoupeSwitchContext } from './loupeSwitch';

/**
 * The trial's eyedropper as `loupe.pick`, while it is on and the lab has a loupe mounted: a click picks the color the
 * loupe shows at it, and the trial's readout shows it. Null while it is off.
 */
export function useDropperPick(): Action | null {
  const trial = useContext(LoupeSwitchContext);
  const on = (trial?.mounted ?? false) && (trial?.dropper ?? false);
  const latest = useLatest(trial);
  return useMemo(
    () =>
      on
        ? createLoupePickAction({
            dropping: () => true,
            pick: (client) => {
              const hex = client && latest.current?.sample(client);
              if (hex) latest.current?.pick(hex);
            },
          })
        : null,
    [on, latest],
  );
}
