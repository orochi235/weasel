import { expect, it } from 'vitest';
import { storeHolds } from './hold';
import type { Snapshot, SnapshotSource } from './snapshot';

it('releases detached layers when an installing write throws', () => {
  let detached = false;
  const snapshot = {} as Snapshot;
  const source = {
    leaves: new Map([['density', { kind: 'number', default: 5 }]]),
    selectors: new Map(),
  } as SnapshotSource;
  const holds = storeHolds({
    source,
    opened: {
      layers: [],
      hold: () => { detached = true; },
      release: () => { detached = false; },
    },
    snapshots: { current: () => snapshot, replaced: () => [], reread: () => [] },
    write: () => { throw new Error('app'); },
    batch: (write) => write(),
    tell: () => {},
    isClosed: () => false,
  });
  expect(() => holds.hold({ density: 10 })).toThrow('app');
  expect(detached).toBe(false);
});
