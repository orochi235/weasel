import type { Action, ActionsRegistry } from '@weasel-js/core';
import { createLoupePickAction } from '@weasel-js/loupe';
import { useLatest } from '@weasel-js/react';
import { useContext, useEffect, useMemo, useSyncExternalStore } from 'react';
import { createLabLoupeSwitch, LabLoupeSwitchContext, LoupeSwitchContext } from './loupeSwitch';

const NONE = createLabLoupeSwitch();

/**
 * The trial's eyedropper as `loupe.pick`, while it is on and the lab has a loupe mounted: a click picks the color the
 * loupe shows at it, and the trial's readout shows it. Null while it is off. Each camera in the trial registers it
 * on its own dispatcher, and `<LoupeDropper>` on the trial body's.
 */
export function useDropperPick(): Action | null {
  const lab = useContext(LabLoupeSwitchContext) ?? NONE;
  const trial = useContext(LoupeSwitchContext);
  const mounted = useSyncExternalStore(lab.subscribe, lab.mounted, lab.mounted);
  const on = mounted && (trial?.dropper ?? false);
  const latest = useLatest({ sample: lab.sample, pick: trial?.pick });
  return useMemo(
    () =>
      on
        ? createLoupePickAction({
            dropping: () => true,
            pick: (client) => {
              const hex = client && latest.current.sample(client);
              if (hex) latest.current.pick?.(hex);
            },
          })
        : null,
    [on, latest],
  );
}

/** Registers {@link useDropperPick}'s action on `registry` while the eyedropper is on: a camera's, so a click in it
 *  picks rather than reaching the instrument's bindings. */
export function useDropperPickOn(registry: ActionsRegistry): void {
  const pick = useDropperPick();
  useEffect(() => (pick ? registry.register(pick) : undefined), [registry, pick]);
}
