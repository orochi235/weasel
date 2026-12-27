import { isDev } from '@weasel-js/react';
import { createPart } from '@weasel-js/registry';
import { createContext, useContext, useEffect, useSyncExternalStore } from 'react';
import { type LabLoupeSwitch, LabLoupeSwitchContext } from '../../trial/loupeSwitch';

/** What the lens shows at a client point of `doc` (omitted, the page's own), or null where it is down or does not cover
 *  the point. */
export type ReadThroughLens = (
  client: { x: number; y: number },
  doc?: Document,
) => { hex: string | null } | null;

/** Set around `LOUPE_LITE`'s own lens, which is the lab's loupe rather than a second one beside it: the lens puts here
 *  how the lab's eyedropper reads through it. */
export const LabOwnedLiteContext = createContext<{ current: ReadThroughLens | null } | null>(null);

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
