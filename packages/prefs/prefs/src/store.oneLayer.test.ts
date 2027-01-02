import { createMemoryAdapter, createRecordCache } from '@weasel-js/storage';
import { expect, it, vi } from 'vitest';
import type { PrefGroup } from '@weasel-js/prefs-schema';
import { createPrefsStore, type PrefsStore } from './store';
import { group, number } from './store.notices.fixture';

const listed = vi.hoisted(() => ({ count: 0 }));
vi.mock('./layeredSource', async (importOriginal) => {
  const real = await importOriginal<typeof import('./layeredSource')>();
  return {
    ...real,
    openLayers: (...given: Parameters<typeof real.openLayers>) => {
      const opened = real.openLayers(...given);
      return { ...opened, layersOf: (cache: Parameters<typeof opened.layersOf>[0]) => (listed.count++, opened.layersOf(cache)) };
    },
  };
});

it('a store over a bare cache writes to it without listing its layers', async () => {
  const cache = createRecordCache({ storage: createMemoryAdapter(), prefix: 'p.' });
  const store = createPrefsStore(group({ n: number({ scopes: [{ selector: 'where' }], auto: {} }) }), cache) as PrefsStore<PrefGroup>;
  listed.count = 0;
  store.set('n', 1);
  store.set('n', 2, { at: { where: 'ui' } });
  store.reset('n', { at: { where: 'ui' } });
  store.setAuto('n', true);
  store.reset();
  expect(listed.count).toBe(0);
  // The records it writes are still the closed store's own once it closes.
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  await store.close();
  store.set('n', 5);
  expect([store.get('n'), cache.has('n')]).toEqual([5, false]);
});
