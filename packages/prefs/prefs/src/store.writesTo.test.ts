import { createMemoryAdapter, createRecordCache } from '@weasel-js/storage';
import { describe, expect, it } from 'vitest';
import type { PrefGroup } from '@weasel-js/prefs-schema';
import { openPrefsSync } from './open';
import { createPrefsStore } from './store';
import { group, number } from './store.notices.fixture';

const SCHEMA: PrefGroup = group({ n: number() });
const kept = () => ({ storage: createMemoryAdapter(), prefix: 'p.' });
const fixed = { values: { n: 2 } };

describe('writes, the layer a plain write goes to', () => {
  it('is `user` for a store over one set of records', () => {
    expect(openPrefsSync(SCHEMA, kept()).writes).toBe('user');
    expect(createPrefsStore(SCHEMA, createRecordCache({ storage: createMemoryAdapter(), prefix: '', initial: [] })).writes).toBe('user');
  });

  it('is the one named, or the only one that can be written', () => {
    const [project, mine, shipped] = [{ name: 'project', ...kept() }, { name: 'mine', ...kept() }, { name: 'shipped', ...fixed }];
    expect(openPrefsSync(SCHEMA, { layers: [project, mine, shipped], writes: 'mine' }).writes).toBe('mine');
    expect(openPrefsSync(SCHEMA, { layers: [shipped, mine] }).writes).toBe('mine');
  });

  it('stays the one named while `setLayer` leaves it empty or fixed, and once the store is closed', async () => {
    const store = openPrefsSync(SCHEMA, { layers: [{ name: 'project', ...kept() }, { name: 'mine', ...kept() }], writes: 'project' });
    store.setLayer('project', undefined);
    expect(store.writes).toBe('project');
    store.setLayer('project', fixed);
    expect(store.writes).toBe('project');
    await store.close();
    expect(store.writes).toBe('project');
  });

  it('is `undefined` where none can be written, until one is given storage', () => {
    const store = openPrefsSync(SCHEMA, { layers: [{ name: 'project', ...fixed }, { name: 'shipped', ...fixed }] });
    expect(store.writes).toBeUndefined();
    store.setLayer('project', kept());
    expect(store.writes).toBe('project');
  });
});
