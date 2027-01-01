import { expect, it } from 'vitest';
import { storeHolds } from './hold';
import { createRecordCache, createMemoryAdapter } from '@weasel-js/storage';
import type { Snapshot, SnapshotSource } from './snapshot';

it('releases detached layers when an installing write throws', () => {
  let detached = false;
  const snapshot = {} as Snapshot;
  const source: SnapshotSource = {
    leaves: new Map([['density', { kind: 'number', name: 'Density', description: '', default: 5 }]]),
    selectors: new Map(),
    cache: createRecordCache({ storage: createMemoryAdapter(), prefix: '' }),
  };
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
