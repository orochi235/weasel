import { expect, it } from 'vitest';
import { createFormReader } from './formReader';
import { openPrefsSync } from './open';
import { scoped, where } from './store.layerWrites.fixture';
import { group } from './store.notices.fixture';

const schema = group({ n: scoped() });

it('reports member edits blocked in an unscoped read-only form', () => {
  const store = openPrefsSync(schema, { layers: [{ name: 'view', values: { n: where({ ui: 7 }) } }] });
  const reader = createFormReader(store, { layer: 'view', namesOnly: true });
  expect(reader.canEditAt('n', { where: 'ui' })).toBe(false);
});
