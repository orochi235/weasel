import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { PrefGroup, PrefScope } from '@weasel-js/prefs';
import { PrefsForm } from '../index';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const SCHEMA: PrefGroup = {
  name: 'Prefs',
  children: {
    mode: {
      kind: 'enum', name: 'Mode', description: '', default: 'a',
      options: [{ value: 'a', label: 'Same' }, { value: 'b', label: 'Same' }],
    },
    gap: { kind: 'number', name: 'Gap', description: '', default: 4, scopes: [{ selector: 'mode' }] },
  },
};

describe('a split row whose options share a label', () => {
  it('draws a row per option, keyed apart', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const held: PrefScope = { $by: 'mode', $in: { a: 1, b: 2 } };
    render(<PrefsForm schema={SCHEMA} layout="list" values={{ gap: 1 }} scopes={new Map([['gap', held]])} onChange={() => {}} onChangeAt={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Gap by Mode' }));
    const rows = within(screen.getByRole('group', { name: 'Gap by Mode' })).getAllByRole('spinbutton');
    expect(rows.map((r) => (r as HTMLInputElement).value)).toEqual(['1', '2']);
    expect(error.mock.calls.filter((c) => String(c[0]).includes('same key'))).toEqual([]);
  });
});
