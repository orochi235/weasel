import { createMemoryAdapter } from '@weasel-js/storage';
import { describe, expect, it, vi } from 'vitest';
import { labDocumentKey } from './document';
import { openLabStore } from './openLabStore';

const VIEW = { zoom: 1, pan: { x: 0, y: 0 } };

describe('openLabStore — structured-clone values in a version-3 document', () => {
  it('folds a trial with cyclic state and keeps writing', async () => {
    const state: Record<string, unknown> = { n: 1 };
    state.self = state;
    const backing = new Map<string, unknown>();
    backing.set(labDocumentKey('test'), {
      version: 3,
      trials: [{ id: 'w1', instrumentName: 'T', config: {}, state, view: VIEW }],
      saves: [],
      layout: {},
      mode: 'auto',
    });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const opened = await openLabStore({
      storageKey: 'test',
      storage: createMemoryAdapter(backing),
    });
    expect(warn).not.toHaveBeenCalled();
    expect(opened.records.writable).toBe(true);
    expect(backing.has(labDocumentKey('test'))).toBe(false);
    await opened.close();
    warn.mockRestore();
  });
});
