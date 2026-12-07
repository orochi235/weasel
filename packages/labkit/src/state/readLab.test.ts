import { createMemoryAdapter, type StorageAdapter } from '@weasel-js/storage';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { labDocumentKey } from './document';
import { labPrefix, META_RECORD, trialRecord } from './labRecords';
import { type OpenLabStoreOptions, openLabStore } from './openLabStore';

const VIEW = { zoom: 1, pan: { x: 0, y: 0 } };
const P = labPrefix('test');

function trial(id: string, extra: Record<string, unknown> = {}) {
  return { id, instrumentName: 'T', config: {}, state: {}, view: VIEW, ...extra };
}

function open(backing: Map<string, unknown>, overrides: Partial<OpenLabStoreOptions> = {}) {
  return openLabStore({ storageKey: 'test', storage: createMemoryAdapter(backing), ...overrides });
}

const ids = (opened: { store: { getState(): { trials: { id: string }[] } } }) =>
  opened.store.getState().trials.map((t) => t.id);

/** A version-3 document, as the single-document labkit stored one. */
function storeV3(backing: Map<string, unknown>, doc: Record<string, unknown>) {
  backing.set(labDocumentKey('test'), JSON.stringify({ version: 3, ...doc }));
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('folding old storage — a record that does not land', () => {
  it('writes no meta, so the next open folds again and finds the trial', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const backing = new Map<string, unknown>();
    storeV3(backing, { trials: [trial('w1'), trial('w2')], mode: 'auto' });
    const memory = createMemoryAdapter(backing);
    const dropsTrial: StorageAdapter = {
      ...memory,
      set: async (key, value) => {
        if (key === P + trialRecord('w2')) return;
        await memory.set(key, value);
      },
    };
    const first = await openLabStore({ storageKey: 'test', storage: dropsTrial });
    await first.close();
    expect(backing.has(P + META_RECORD)).toBe(false);
    expect(backing.has(labDocumentKey('test'))).toBe(true);

    const again = await open(backing);
    expect(ids(again)).toEqual(['w1', 'w2']);
    await again.close();
  });
});
