/**
 * What every live session lays over each canvas. A canvas holds one override, so the hook keeps each session's
 * part and writes their merge: for each overlay flag the latest panel to open wins, and highlights add up.
 */
import type { DevtoolsRoot } from './root';
import type { Override } from './session';

/** A session as the overrides know it: `seq` orders sessions by when their panel opened. */
export interface OverrideOwner {
  readonly seq: number;
}

/** Lay `override` as `owner`'s part over `root`, or take `owner`'s part away with null. */
export type LayOverride = (root: DevtoolsRoot, owner: OverrideOwner, override: Override | null) => void;

function merged(parts: ReadonlyMap<OverrideOwner, Override>): Override {
  const ordered = [...parts].sort(([a], [b]) => a.seq - b.seq).map(([, part]) => part);
  return {
    overlays: Object.assign({}, ...ordered.map((part) => part.overlays)) as Override['overlays'],
    highlight: [...new Set(ordered.flatMap((part) => part.highlight))],
  };
}

/** The hook's record of every session's override, writing each root's merge as a part changes. */
export function createOverrides(): LayOverride {
  const laid = new Map<DevtoolsRoot, Map<OverrideOwner, Override>>();
  return (root, owner, override) => {
    let parts = laid.get(root);
    if (override) {
      if (!parts) {
        parts = new Map();
        laid.set(root, parts);
      }
      parts.set(owner, override);
    } else {
      if (!parts?.delete(owner)) return;
      if (parts.size === 0) laid.delete(root);
    }
    root.source.setOverride(parts.size > 0 ? merged(parts) : null);
  };
}
