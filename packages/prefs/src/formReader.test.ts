import { expect, it, vi } from 'vitest';
import { createFormReader } from './formReader';
import { openPrefsSync } from './open';
import { testStorage } from './openLayers.fixture';
import { at, scoped, where } from './store.layerWrites.fixture';
import { group } from './store.notices.fixture';

const schema = group({ n: scoped() });

it('reports member edits blocked in an unscoped read-only form', () => {
  const store = openPrefsSync(schema, { layers: [{ name: 'view', values: { n: where({ ui: 7 }) } }] });
  const reader = createFormReader(store, { layer: 'view', namesOnly: true });
  expect(reader.canEditAt('n', { where: 'ui' })).toBe(false);
});

it('preserves the other options when a scoped form receives an entire scope', () => {
  const kept = testStorage({ n: where({ ui: 7, core: 8 }) });
  const store = openPrefsSync(schema, { storage: kept.storage });
  const reader = createFormReader(store, { selector: 'where', option: 'ui' });
  using warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  expect(reader.canEditAt('n', { where: 'ui' })).toBe(true);
  reader.onChange('n', where({ ui: 1 }));
  expect(store.get('n', at('core'))).toBe(8);
  reader.onChangeAt('n', where({ ui: 2 }), { where: 'ui' });
  expect(store.get('n', at('ui'))).toBe(7);
  expect(warn).toHaveBeenCalledTimes(2);
});
