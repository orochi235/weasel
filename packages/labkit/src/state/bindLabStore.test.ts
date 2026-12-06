import { createMemoryAdapter, type StorageAdapter } from '@weasel-js/storage';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Instrument } from '../instrument/types';
import { CURRENT_DOCUMENT_VERSION } from './document';
import { labPrefix, META_RECORD } from './labRecords';
import { openLabStore } from './openLabStore';

const P = labPrefix('test');
const VIEW = { zoom: 1, pan: { x: 0, y: 0 } };
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

afterEach(() => {
  vi.restoreAllMocks();
});

describe('bindLabStore — a newer labkit', () => {
  it('stops writing when a newer meta overrules a queued mode change', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const backing = new Map<string, unknown>();
    const opened = await openLabStore({
      storageKey: 'test',
      storage: createMemoryAdapter(backing),
    });
    opened.store.getState().setMode('dark');
    const newer = { version: CURRENT_DOCUMENT_VERSION + 1, mode: 'light' };
    await createMemoryAdapter(backing).set(P + META_RECORD, newer);
    await wait(600);
    expect(backing.get(P + META_RECORD)).toEqual(newer);
    expect(opened.records.writable).toBe(false);
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/newer labkit/));
    await opened.close();
  });
});

describe('bindLabStore — a first write that throws', () => {
  it('leaves nothing bound when a late read binds a trial whose serializer throws', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const memory = createMemoryAdapter();
    const storage: StorageAdapter = {
      ...memory,
      list: vi.fn(memory.list).mockImplementationOnce(async () => {
        throw new Error('storage is away');
      }),
    };
    const serialize = vi.fn(() => {
      throw new Error('cannot serialize');
    });
    const broken: Instrument = {
      name: 'T',
      defaultConfig: () => ({}),
      initialState: () => ({}),
      render: () => null,
      serialize,
    };
    const opened = await openLabStore({ storageKey: 'test', storage, instruments: [broken] });
    opened.store
      .getState()
      .addTrial({ id: 'w1', instrumentName: 'T', config: {}, state: {}, view: VIEW });
    await opened.records.read();
    await wait(10);
    await opened.close();
    serialize.mockClear();
    opened.store.getState().updateTrialState('w1', { n: 2 });
    expect(serialize).not.toHaveBeenCalled();
  });
});
