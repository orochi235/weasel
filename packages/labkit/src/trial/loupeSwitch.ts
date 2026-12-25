import { createClaims, createEmitter, createPart } from '@weasel-js/registry';
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import type { LoupeBindings } from './TrialChrome';

/** What an eyedropper reads at a client point, in CSS px, of `doc` (the document the point is in; omitted, the page's
 *  own): a color, or null where there is none to give. */
export type LoupeSampler = (client: { x: number; y: number }, doc?: Document) => string | null;

/**
 * A lab's loupe switch, which every trial's toolbar toggle drives. The lab's loupe reports itself through `mount`,
 * and turns its latched lens on and off as `on` does.
 */
export interface LabLoupeSwitch {
  /** Reports a loupe mounted, with how its eyedropper reads a color; the returned function reports it gone. Trials
   *  offer their toggles while one is mounted, and turn off when the last goes. */
  mount(sample?: LoupeSampler): () => void;
  mounted(): boolean;
  on(): boolean;
  setOn(on: boolean): void;
  /** The color the mounted loupe shows at a client point. */
  sample: LoupeSampler;
  subscribe(fn: () => void): () => void;
}

/** How many times a lab's last loupe has gone. */
const emptiedOf = createPart((_lab: LabLoupeSwitch) => ({ count: 0 }));

/** A lab's loupe switch, off, with no loupe mounted. */
export function createLabLoupeSwitch(): LabLoupeSwitch {
  const changes = createEmitter();
  const mounts = createClaims<LoupeSampler | undefined>();
  let on = false;
  mounts.subscribe(() => {
    if (mounts.all().length === 0) {
      on = false;
      emptiedOf(lab).count += 1;
    }
    changes.emit();
  });
  const set = (next: boolean) => {
    if (next === on) return;
    on = next;
    changes.emit();
  };
  const lab: LabLoupeSwitch = {
    mount: (sample) => mounts.claim(sample).release,
    mounted: () => mounts.all().length > 0,
    on: () => on,
    setOn: set,
    sample: (client, doc) => {
      const sample = mounts
        .all()
        .filter((s) => s !== undefined)
        .at(-1);
      return sample ? sample(client, doc) : null;
    },
    subscribe: (fn) => changes.subscribe(fn),
  };
  return lab;
}

/** The lab's loupe switch, provided by `<Lab>` around its trials and its loupe. */
export const LabLoupeSwitchContext = createContext<LabLoupeSwitch | null>(null);

/** A trial's loupe switch, as a lens mounted inside the trial finds it. `on` is the lab's switch. */
export interface LoupeSwitch {
  on: boolean;
  /** Whether the eyedropper is on: a click on the stage picks the color under it. */
  dropper: boolean;
  /** Whether the lab has a loupe mounted, which the toolbar's toggles and the eyedropper's pick wait for. */
  mounted: boolean;
  /** The color the lab's loupe shows at a client point. */
  sample: LoupeSampler;
  /** Report a picked color, from the eyedropper or a click inside a lens. The
   *  trial's readout shows it, and its Copy copies it. */
  pick: (hex: string) => void;
}

/** The loupe switch of the trial around the caller, or `null` outside one. */
export const LoupeSwitchContext = createContext<LoupeSwitch | null>(null);

/** A trial's loupe switch, and the toolbar's bindings for it while the lab has a loupe mounted. */
export function useLoupeSwitch(): { loupeSwitch: LoupeSwitch; loupeBindings?: LoupeBindings } {
  const [own] = useState(createLabLoupeSwitch);
  const lab = useContext(LabLoupeSwitchContext) ?? own;
  const on = useSyncExternalStore(lab.subscribe, lab.on, lab.on);
  const mounted = useSyncExternalStore(lab.subscribe, lab.mounted, lab.mounted);
  const emptiedCount = useCallback(() => emptiedOf(lab).count, [lab]);
  const emptied = useSyncExternalStore(lab.subscribe, emptiedCount, emptiedCount);
  const [armed, setArmed] = useState<{ lab: LabLoupeSwitch; emptied: number } | null>(null);
  const dropper = mounted && armed?.lab === lab && armed.emptied === emptied;
  if (armed && !dropper) setArmed(null);
  const [picked, setPicked] = useState<string | null>(null);
  const loupeSwitch = useMemo(
    () => ({ on, dropper, mounted, sample: lab.sample, pick: setPicked }),
    [on, dropper, mounted, lab],
  );
  const toggle = useCallback(() => lab.setOn(!lab.on()), [lab]);
  const toggleDropper = useCallback(
    () => setArmed((current) => (current ? null : { lab, emptied: emptiedCount() })),
    [lab, emptiedCount],
  );
  const loupeBindings = useMemo(
    () => ({ on, toggle, dropper, toggleDropper, picked }),
    [on, toggle, dropper, toggleDropper, picked],
  );
  return mounted ? { loupeSwitch, loupeBindings } : { loupeSwitch };
}
