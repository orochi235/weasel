import * as registry from '@weasel-js/registry';
import { expect, it, vi } from 'vitest';
import { createFormReader } from './formReader';
import { openPrefsSync } from './open';
import { testStorage } from './openLayers.fixture';
import { at, scoped, where } from './store.layerWrites.fixture';
import { autoRecord } from './stamp';
import { group, number } from './store.notices.fixture';

const schema = group({ n: scoped() });

it('reports member edits blocked in an unscoped read-only form', () => {
  const store = openPrefsSync(schema, { layers: [{ name: 'view', values: { n: where({ ui: 7 }) } }] });
  const reader = createFormReader(store, { layer: 'view', namesOnly: true });
  expect(reader.canEditAt('n', { where: 'ui' })).toBe(false);
});

it('preserves the other options when a scoped form receives an entire scope', () => {
  const kept = testStorage({ n: where({ ui: 7, core: 8 }) });
  const store = openPrefsSync(schema, { storage: kept.storage, prefix: '' });
  const reader = createFormReader(store, { selector: 'where', option: 'ui' });
  using warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  expect(reader.canEditAt('n', { where: 'ui' })).toBe(true);
  reader.onChange('n', where({ ui: 1 }));
  expect(store.get('n', at('core'))).toBe(8);
  reader.onChangeAt('n', where({ ui: 2 }), { where: 'ui' });
  expect(store.get('n', at('ui'))).toBe(7);
  expect(warn).toHaveBeenCalledTimes(2);
});

it('shows stored values, options, and auto marks as owned by a lone read-only layer', () => {
  const store = openPrefsSync(group({ n: scoped(), m: number(), a: number({ auto: {} }) }), {
    layers: [{ name: 'view', values: { n: where({ ui: 7 }), m: 2, a: autoRecord(0) } }],
  });
  const scope = createFormReader(store, { layer: 'view', namesOnly: true, selector: 'where', option: 'ui' });
  expect(scope.shown().layer?.rows.get('m')?.own).toBe(true);
  expect(scope.shown().rows?.get('n')?.own).toBe(true);
  expect(scope.shown().layer?.rows.get('a')?.own).toBe(true);
});

it('refreshes editability when an unlisted outer option changes parents', () => {
  const leaf = number({ scopes: [{ selector: 'layout', overrides: ['desktop', 'mobile'] }, { selector: 'where' }] });
  const prefs = { ...group({ n: leaf }), admits: ['layout', 'where'] };
  const kept = testStorage({ n: { $by: 'layout', $in: { desktop: 1, mobile: where({ ui: 2 }) } } });
  let parent = 'desktop';
  let notify: (() => void) | undefined;
  const store = openPrefsSync(prefs, {
    layers: [{ name: 'user', storage: kept.storage }, { name: 'defaults', values: {} }],
    lineage: { layout: {
      parentOf: (option) => option === 'editor' ? parent : undefined,
      subscribe: (changed) => { notify = changed; return () => { notify = undefined; }; },
    } },
  });
  const reader = createFormReader(store, { selector: 'where', option: 'ui' });
  const stop = reader.subscribe(() => {});
  try {
    const before = reader.shown();
    expect(reader.canEditAt('n', { layout: 'editor' })).toBe(false);
    parent = 'mobile';
    notify?.();
    expect(reader.shown()).not.toBe(before);
    expect(reader.canEditAt('n', { layout: 'editor' })).toBe(true);
  } finally {
    stop();
  }
});

it('stops building selections once a split edit crosses the form boundary', () => {
  const options = Array.from({ length: 8 }, (_, i) => String(i));
  const extra = ['locale', 'theme', 'role', 'tool'];
  const n = number({ scopes: [
    { selector: 'layout', overrides: ['desktop', 'mobile'] },
    { selector: 'where' },
    ...extra.map((selector) => ({ selector, overrides: options })),
  ] });
  const prefs = { ...group({ n }), admits: ['layout', 'where', ...extra] };
  const kept = testStorage({ n: { $by: 'layout', $in: { desktop: 1, mobile: where({ ui: 2, core: 3 }) } } });
  const store = openPrefsSync(prefs, {
    layers: [{ name: 'user', storage: kept.storage }, { name: 'defaults', values: {} }],
  });
  const reader = createFormReader(store, { selector: 'where', option: 'ui' });
  reader.shown();
  using assignments = vi.spyOn(registry, 'setOwn');
  expect(reader.canEditAt('n', { layout: 'desktop' })).toBe(false);
  expect(assignments.mock.calls.length).toBeLessThan(1500);
});
