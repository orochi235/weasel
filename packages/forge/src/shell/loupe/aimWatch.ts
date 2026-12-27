import { LOOSE_SHOTS, sideOf } from './captureShots';
import { type Aimed, aim, type PayloadFor, type Request } from './pixelsLens';
import { createSizeWatcher } from './trialAt';

/** The hosts that capture-only requests were read from, watched for a resize that changes what a request would capture. */
export interface AimWatch {
  /** Watches from what `request` aimed at, in place of what its lens side asked for before. */
  note(request: Request, aimed: Aimed): void;
  drop(side: string): void;
  clear(): void;
}

interface Asked {
  request: Request;
  aimed: string;
  watch: ReturnType<typeof createSizeWatcher>;
}

const keyOf = (aimed: Aimed) => ('reason' in aimed ? aimed.reason : `${aimed.key} ${aimed.hit.local.x} ${aimed.hit.local.y}`);

/** Calls `moved` once for each side whose request, its host resized, aims at another capture or another point of it.
 *  Of the sides not `attached`, it keeps those last asked for. */
export function createAimWatch(payloadFor: PayloadFor, attached: () => ReadonlySet<string>, moved: () => void): AimWatch {
  const sides = new Map<string, Asked>();
  const drop = (side: string) => {
    sides.get(side)?.watch(null);
    sides.delete(side);
  };
  const resized = (side: string) => {
    const asked = sides.get(side);
    if (!asked) return;
    const now = aim(payloadFor, asked.request);
    asked.watch(now.hit?.host ?? null);
    // An observer also calls back once on observing.
    if (keyOf(now) === asked.aimed) return;
    asked.aimed = keyOf(now);
    moved();
  };
  return {
    note(request, aimed) {
      const side = sideOf(request);
      const watch = sides.get(side)?.watch ?? createSizeWatcher(() => resized(side));
      sides.delete(side);
      sides.set(side, { request, aimed: keyOf(aimed), watch });
      watch(aimed.hit?.host ?? null);
      const shown = attached();
      const loose = [...sides.keys()].filter((s) => !shown.has(s));
      for (const s of loose.slice(0, -LOOSE_SHOTS)) drop(s);
    },
    drop,
    clear() {
      for (const side of [...sides.keys()]) drop(side);
    },
  };
}
