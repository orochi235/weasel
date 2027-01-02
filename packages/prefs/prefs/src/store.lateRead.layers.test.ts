import type { SyncStorageAdapter } from '@weasel-js/storage';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PREF_ELSE, type PrefGroup, type PrefLineage, VERSION_RECORD } from '@weasel-js/prefs-schema';
import type { PrefsMigration } from './migrated';
import { openPrefsSync } from './open';
import { testStorage } from './openLayers.fixture';
import type { PrefsStore } from './store';
import { at, scoped, where } from './store.layerWrites.fixture';
import { group, number, WHERE } from './store.notices.fixture';

beforeEach(() => { vi.spyOn(console, 'warn').mockImplementation(() => {}); });
afterEach(() => { vi.restoreAllMocks(); });

const lineage: PrefLineage = WHERE;
const double: PrefsMigration = (records) => {
  const { $in, ...rest } = records.get('old') as { $by: string; $in: Record<string, number> };
  records.delete('old');
  records.set('n', { ...rest, $in: Object.fromEntries(Object.entries($in).map(([id, value]) => [id, value * 2])) });
};

/** Storage of `records` whose first read fails, until `mend`. */
function unread(records: Record<string, unknown>) {
  const held = testStorage(records);
  let fails = true;
  const listSync = (prefix: string): [string, unknown][] => {
    if (fails) throw new Error('locked');
    return held.storage.listSync(prefix);
  };
  const storage: SyncStorageAdapter = { ...held.storage, listSync, list: async (prefix) => listSync(prefix) };
  return { ...held, storage, mend: () => { fails = false; } };
}

/** A store over `project`, then `user`, the one writes go to, neither of them read until `land`. */
function open(project: Record<string, unknown>, user: Record<string, unknown> = {}) {
  const [first, second] = [unread(project), unread(user)];
  const store = openPrefsSync(group({ n: scoped() }), {
    layers: [{ name: 'project', storage: first.storage }, { name: 'user', storage: second.storage }],
    writes: 'user', lineage,
  }) as PrefsStore<PrefGroup>;
  const land = async (): Promise<unknown[]> => {
    first.mend();
    second.mend();
    expect([await store.read(), await store.flush()]).toEqual([true, true]);
    return [first.held('n'), second.held('n')];
  };
  return { store, land, first, second };
}

describe('one option written before a late first read, in a store of several layers', () => {
  it('keeps what storage held for the others in the layer written, and leaves the other layers alone', async () => {
    const { store, land } = open({ n: where({ core: 1 }, 2) }, { n: where({ core: 3, onto: 4 }, 5) });
    store.set('n', 20, at('ui'));
    store.set('n', 30, { ...at('onto'), layer: 'project' });
    expect(await land()).toEqual([where({ core: 1, onto: 30 }, 2), where({ core: 3, onto: 4, ui: 20 }, 5)]);
    expect([store.get('n', at('onto')), store.get('n', at('core'))]).toEqual([30, 1]);
  });

  it('puts back what the read finds below it where it cascades', async () => {
    const { store, land } = open({}, { n: where({ ui: 1, 'ui/a': 2, core: 3 }, 4) });
    store.set('n', 20, { ...at('ui'), cascade: true });
    expect(await land()).toEqual([undefined, where({ ui: 20, core: 3 }, 4)]);
    expect(store.get('n', at('ui/a'))).toBe(20);
  });

  it('is put back by a reset of it, of what the read finds too, and leaves the others', async () => {
    const { store, land } = open({ n: where({ ui: 7, core: 8 }) }, { n: where({ ui: 1, core: 3 }, 4) });
    store.set('n', 20, at('ui'));
    store.reset('n', at('ui'));
    store.reset('n', { ...at('ui'), layer: 'project' });
    expect(await land()).toEqual([where({ core: 8 }), where({ core: 3 }, 4)]);
    expect([store.get('n', at('ui')), store.get('n', at('core'))]).toEqual([4, 8]);
  });

  it('is made on a hand-edited file as at the current version, though it has no version record', async () => {
    const file = unread({ n: where({ core: 1 }, 2) });
    const storage = { ...file.storage, handEdited: true, amending: () => file.storage };
    const store = openPrefsSync(group({ n: scoped() }), {
      layers: [{ name: 'project', storage }, { name: 'user', storage: testStorage().storage }],
      writes: 'project', migrations: [double], lineage,
    }) as PrefsStore<PrefGroup>;
    store.set('n', 20, at('ui'));
    file.mend();
    expect([await store.read(), await store.flush(), file.held('n')]).toEqual([true, true, where({ core: 1, ui: 20 }, 2)]);
  });

  it('is made on each layer\'s records as its own migrations leave them', async () => {
    const [first, second] = [unread({ old: where({ core: 1 }, 2), [VERSION_RECORD]: 0 }), unread({ old: where({ ui: 5 }), [VERSION_RECORD]: 0 })];
    const store = openPrefsSync(group({ n: scoped() }), {
      layers: [{ name: 'project', storage: first.storage }, { name: 'user', storage: second.storage }], writes: 'user', migrations: [double], lineage,
    }) as PrefsStore<PrefGroup>;
    store.set('n', 20, at('core'));
    first.mend();
    second.mend();
    expect([await store.read(), await store.flush()]).toEqual([true, true]);
    expect([first.held('n'), second.held('n')]).toEqual([where({ core: 2 }, 2), where({ ui: 10, core: 20 })]);
  });
});

describe('one option reset before a late first read, in a store of one layer', () => {
  it('is put back in what the read finds, and leaves the others', async () => {
    const file = unread({ n: { ...where({ ui: 1, core: 3 }), [PREF_ELSE]: 4 } });
    const store = openPrefsSync(group({ n: scoped() }), { storage: file.storage, prefix: '', lineage }) as PrefsStore<PrefGroup>;
    const heard = vi.fn();
    store.subscribe(heard);
    store.reset('n', at('ui'));
    expect(heard).not.toHaveBeenCalled();
    file.mend();
    expect([await store.read(), await store.flush()]).toEqual([true, true]);
    expect([file.held('n'), store.get('n', at('ui'))]).toEqual([where({ core: 3 }, 4), 4]);
  });
});

it('pins Auto in the write layer while a layer behind it is unread', async () => {
  const project = testStorage({});
  const user = unread({ n: 20 });
  const schema = group({ n: number({ auto: { on: true, value: 40 } }) });
  const store = openPrefsSync(schema, {
    layers: [{ name: 'project', storage: project.storage }, { name: 'user', storage: user.storage }],
    writes: 'project',
  });
  try {
    expect(store.isAuto('n')).toBe(true);
    store.setAuto('n', true);
    user.mend();
    expect(await store.read()).toBe(true);
    expect(store.isAuto('n')).toBe(true);
    expect(store.get('n')).toBe(40);
  } finally {
    await store.close();
  }
});
