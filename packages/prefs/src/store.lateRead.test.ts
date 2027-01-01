import { createMemoryAdapter, type SyncStorageAdapter } from '@weasel-js/storage';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type PrefGroup, PREF_ELSE, VERSION_RECORD } from '@weasel-js/prefs-schema';
import type { PrefsMigration } from './migrate';
import { openPrefsSync } from './open';
import { autoRecord, recordValue } from './stamp';

const SCHEMA = {
  name: 'Test',
  children: {
    mode: { kind: 'enum', name: 'Mode', description: '', default: 'dark', options: [{ value: 'dark', label: 'D' }, { value: 'light', label: 'L' }, { value: 'sepia', label: 'S' }] },
    gap: { kind: 'number', name: 'Gap', description: '', default: 4, scopes: [{ selector: 'mode' }] },
  },
} satisfies PrefGroup;

const byMode = (own: Record<string, unknown>) => ({ $by: 'mode', $in: own });
const at = (mode: string) => ({ at: { mode } });

/** A store whose first read of `backing` failed, and what reads it and reopens it. */
const openUnread = (records: [string, unknown][], migrations?: readonly PrefsMigration[], schema: PrefGroup = SCHEMA) => {
  const backing = new Map(records.map(([name, value]) => [`p.${name}`, value]));
  const memory = createMemoryAdapter(backing);
  let fail = true;
  const storage: SyncStorageAdapter = {
    ...memory,
    listSync: (prefix) => {
      if (fail) throw new Error('locked');
      return memory.listSync(prefix);
    },
  };
  const store = openPrefsSync(schema, { storage, prefix: 'p.', migrations });
  const land = async () => {
    fail = false;
    expect(await store.read()).toBe(true);
    await store.flush();
    return recordValue(backing.get('p.gap'));
  };
  return { store, land };
};

describe('one option of a scoped pref written before a late first read', () => {
  beforeEach(() => { vi.spyOn(console, 'warn').mockImplementation(() => {}); });
  afterEach(() => { vi.restoreAllMocks(); });

  it('keeps what storage held for the others, however many were written', async () => {
    const { store, land } = openUnread([['gap', { ...byMode({ dark: 10, light: 11, sepia: 12 }), [PREF_ELSE]: 9 }], ['mode', 'light']]);
    const heard = vi.fn();
    store.set('gap', 20);
    store.set('gap', 21);
    store.set('gap', 22, at('sepia'));
    store.subscribe(heard);
    expect(await land()).toEqual({ ...byMode({ dark: 21, light: 11, sepia: 22 }), [PREF_ELSE]: 9 });
    expect([store.get('gap'), store.get('gap', at('dark'))]).toEqual([11, 21]);
    expect(heard.mock.calls.flat(2).filter((c) => c.path === 'gap').at(-1).value).toBe(11);
  });

  it('is made on the record as the migrations leave it, a renamed one too', async () => {
    const double: PrefsMigration = (records) => {
      const old = records.get('space') as { $by: string; $in: Record<string, number> };
      records.delete('space');
      records.set('gap', byMode(Object.fromEntries(Object.entries(old.$in).map(([k, v]) => [k, v * 2]))));
    };
    const { store, land } = openUnread([['space', byMode({ dark: 5, light: 6 })], [VERSION_RECORD, 0]], [double]);
    store.set('gap', 20);
    expect(await land()).toEqual(byMode({ dark: 20, light: 12 }));
    expect(store.isSet('space' as never)).toBe(false);
  });

  it('keeps what an older split read when it was first written, though its selector changed before the last write', async () => {
    const density = { kind: 'enum', name: 'Density', description: '', default: 'compact', options: [{ value: 'compact', label: 'C' }, { value: 'roomy', label: 'R' }] };
    const schema = { ...SCHEMA, children: { ...SCHEMA.children, density } } as unknown as PrefGroup;
    const { store, land } = openUnread([['gap', { $by: 'density', $in: { compact: 4, roomy: 8 } }]], undefined, schema);
    const under = { at: { mode: 'light', density: 'compact' } };
    store.set('gap', 20, under);
    store.set('density', 'roomy');
    store.set('gap', 21, under);
    expect(await land()).toEqual({ ...byMode({ light: 21 }), [PREF_ELSE]: 4 });
  });

  it('is dropped by a later reset or whole write', async () => {
    const reset = openUnread([['gap', byMode({ dark: 10, light: 11 })]]);
    reset.store.set('gap', 20);
    reset.store.reset('gap');
    expect(await reset.land()).toBeUndefined();
    expect(reset.store.get('gap', at('light'))).toBe(4);
    const whole = openUnread([['gap', byMode({ dark: 10, light: 11 })]]);
    whole.store.set('gap', byMode({ dark: 1 }));
    whole.store.set('gap', 2, at('sepia'));
    expect(await whole.land()).toEqual(byMode({ dark: 1, sepia: 2 }));
  });

  it('leaves records from a newer build as they are', async () => {
    const newer = byMode({ dark: 10, light: 11 });
    const { store, land } = openUnread([['gap', { $at: 5, value: newer }], [VERSION_RECORD, 5]], [() => {}]);
    store.set('gap', 20);
    expect(await land()).toEqual(newer);
    expect(store.writable).toBe(false);
  });
});

describe('Auto requests before the first storage read', () => {
  beforeEach(() => { vi.spyOn(console, 'warn').mockImplementation(() => {}); });
  afterEach(() => { vi.restoreAllMocks(); });

  it.each([
    { startsAuto: true, stored: 20, requests: [true], auto: true, value: 40, saved: undefined },
    { startsAuto: false, stored: autoRecord(0), requests: [false], auto: false, value: 4, saved: 4 },
    { startsAuto: false, stored: 20, requests: [false], auto: false, value: 20, saved: 20 },
    { startsAuto: true, stored: autoRecord(0), requests: [true, false], auto: false, value: 40, saved: 40 },
  ])('replays $requests over storage when Auto starts $startsAuto', async ({ startsAuto, stored, requests, auto, value, saved }) => {
    const gap = { ...SCHEMA.children.gap, auto: { on: startsAuto, value: 40 } };
    const { store, land } = openUnread([['gap', stored]], undefined, { ...SCHEMA, children: { ...SCHEMA.children, gap } });
    try {
      for (const next of requests) store.setAuto('gap', next);
      expect(await land()).toEqual(saved);
      expect(store.isAuto('gap')).toBe(auto);
      expect(store.get('gap')).toBe(value);
    } finally {
      await store.close();
    }
  });
});
