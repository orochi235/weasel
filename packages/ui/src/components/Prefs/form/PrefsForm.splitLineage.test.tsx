import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { openPrefsSync, type PrefGroup, type PrefOverrides } from '@weasel-js/prefs';
import { usePrefsState } from '@weasel-js/prefs/react';
import { createMemoryAdapter } from '@weasel-js/storage';
import { PrefsForm } from '../index';

afterEach(cleanup);

const schemaWith = (overrides?: PrefOverrides): PrefGroup => ({
  name: 'Prefs',
  children: {
    mode: {
      kind: 'enum', name: 'Mode', description: '', default: 'dark',
      options: [{ value: 'dim', label: 'Dim', parent: 'dark' }, { value: 'dark', label: 'Dark' }, { value: 'light', label: 'Light' }],
    },
    gap: { kind: 'number', name: 'Gap', description: '', default: 4, scopes: [{ selector: 'mode', ...(overrides ? { overrides } : {}) }] },
  },
});

/** What each row of the opened `gap` shows, for a store holding 9 for dark and 6 shared. */
function rowsOf(schema: PrefGroup): Record<string, string> {
  const storage = createMemoryAdapter(new Map([['p.gap', { $by: 'mode', $in: { dark: 9 }, $else: 6 }]]));
  const store = openPrefsSync(schema, { storage, prefix: 'p.' });
  const Form = () => <PrefsForm layout="list" {...usePrefsState(store).form} defaultSplitOpen={['gap']} />;
  render(<Form />);
  const rows = within(screen.getByRole('group', { name: 'Gap by Mode' }));
  return Object.fromEntries(['Dim', 'Dark', 'Light', 'Others'].flatMap((label) => {
    const field = rows.queryByRole('spinbutton', { name: `Gap, ${label}` });
    return field ? [[label, (field as HTMLInputElement).value]] : [];
  }));
}

describe('the rows a split value opens to, over options with parents', () => {
  it('show what the store reads at each option', () => {
    expect(rowsOf(schemaWith())).toEqual({ Dim: '9', Dark: '9', Light: '6' });
  });

  it('stand the one row for the rest for the options that read the shared value', () => {
    expect(rowsOf(schemaWith(['dark']))).toEqual({ Dark: '9', Others: '6' });
  });
});
