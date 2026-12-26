import { cleanup, screen } from '@testing-library/react';
import { pref } from '@weasel-js/prefs';
import { createMemoryAdapter } from '@weasel-js/storage';
import { renderWithIcons as render } from '@weasel-js/ui/testing/withIcons';
import { afterEach, expect, it } from 'vitest';
import { type EditorPrefsOptions, WithPrefsStore } from './editorPrefs';

afterEach(cleanup);

it('EditorPrefsOptions can still be extended, and what does is taken', () => {
  interface Own extends EditorPrefsOptions { extra: string }
  const own: Own = { storage: createMemoryAdapter(new Map([['p.width', 5]])), prefix: 'p.', extra: '' };
  render(<WithPrefsStore prefs={{ schema: pref.group('Preferences', { width: pref.number('Width', 1) }), ...own }}>{(store) => <output>{String(store!.get('width'))}</output>}</WithPrefsStore>);
  expect(screen.getByRole('status').textContent).toBe('5');
});

it('opens a store from layers, as it does from storage and a prefix, and takes an open one as it is', () => {
  const schema = pref.group('Preferences', { width: pref.number('Width', 1) });
  const storage = createMemoryAdapter(new Map([['p.width', 5]]));
  const layers = [{ name: 'flags', values: { width: 7 } }, { name: 'user', storage, prefix: 'p.' }];
  for (const [prefs, shown] of [[{ schema, layers }, '7'], [{ schema, storage, prefix: 'p.' }, '5']] as const) {
    render(<WithPrefsStore prefs={prefs}>{(store) => (
      <WithPrefsStore prefs={store!}>{(same) => <output>{same === store && String(store!.get('width'))}</output>}</WithPrefsStore>
    )}</WithPrefsStore>);
    expect(screen.getByRole('status').textContent).toBe(shown);
    cleanup();
  }
});
