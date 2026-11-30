import { isDev } from '@weasel-js/react';
import { createPart } from '@weasel-js/registry';
import { createContext, useContext, useEffect, useSyncExternalStore } from 'react';
import { type LabLoupeSwitch, LabLoupeSwitchContext } from '../../trial/loupeSwitch';

/** True around `LOUPE_LITE`'s own lens, which is the lab's loupe rather than a second one beside it. */
export const LabOwnedLiteContext = createContext(false);

export const SECOND_LOUPE_WARNING =
  '<LiteLoupe> inside a lab whose loupe is mounted adds a second magnifier beside the lab’s. In a lab, pass ' +
  '`loupe={LOUPE_LITE}` for a lite lens, and declare what a lens shows with <LensRegion>.';

const warnedIn = createPart((_lab: LabLoupeSwitch) => ({ warned: false }));
const NO_SWITCH = { subscribe: () => () => {}, mounted: () => false };

/** Warns once per lab, in development, when a bare `<LiteLoupe>` sits in a lab that mounts a loupe of its own. */
export function useSecondLoupeWarning(): void {
  const lab = useContext(LabLoupeSwitchContext);
  const owned = useContext(LabOwnedLiteContext);
  const { subscribe, mounted } = lab ?? NO_SWITCH;
  const labHasLoupe = useSyncExternalStore(subscribe, mounted, mounted);
  useEffect(() => {
    if (!lab || owned || !labHasLoupe || !isDev()) return;
    const once = warnedIn(lab);
    if (once.warned) return;
    once.warned = true;
    console.warn(SECOND_LOUPE_WARNING);
  }, [lab, owned, labHasLoupe]);
}
