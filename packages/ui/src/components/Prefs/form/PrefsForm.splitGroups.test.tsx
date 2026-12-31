import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { openPrefsSync, type PrefGroup } from '@weasel-js/prefs';
import { usePrefsState } from '@weasel-js/prefs/react';
import { createMemoryAdapter } from '@weasel-js/storage';
import { renderWithIcons } from '../../../testing/withIcons';
import { PrefsForm } from '../index';

const schemaWith = (overrides: readonly string[], declared: boolean): PrefGroup => ({
  name: 'Prefs',
  children: {
    mode: {
      kind: 'enum', name: 'Mode', description: '', default: 'dark',
      groups: [{ value: 'night', label: 'Night' }, { value: 'bare', label: 'Bare' }],
      options: [
        { value: 'dim', label: 'Dim', ...(declared ? { parent: 'night' } : {}) },
        { value: 'dark', label: 'Dark', ...(declared ? { parent: 'night' } : {}) },
        { value: 'light', label: 'Light' },
      ],
    },
    gap: { kind: 'number', name: 'Gap', description: '', default: 4, scopes: [{ selector: 'mode', overrides }] },
  },
} as PrefGroup);

function draw(overrides: readonly string[], held: unknown, declared = true) {
  const store = openPrefsSync(schemaWith(overrides, declared), { storage: createMemoryAdapter(new Map([['p.gap', held]])), prefix: 'p.' });
  const Form = () => <PrefsForm layout="list" {...usePrefsState(store).form} defaultSplitOpen={['gap']} />;
  renderWithIcons(<Form />);
  const rows = within(screen.getByRole('group', { name: 'Gap by Mode' }));
  const read = () => rows.getAllByRole<HTMLInputElement>('spinbutton').map((el) => [el.getAttribute('aria-label'), el.value]);
  const type = (name: string, value: string): void => {
    const field = rows.getByRole('spinbutton', { name });
    fireEvent.focus(field);
    fireEvent.change(field, { target: { value } });
    fireEvent.blur(field);
  };
  return { store, read, type };
}

describe('the rows of a list that names a group of options', () => {
  it('are one for the group, and one for the rest', () => {
    const { store, read, type } = draw(['night'], { $by: 'mode', $in: { night: 9 }, $else: 6 });
    expect(read()).toEqual([['Gap, Night', '9'], ['Gap, Others', '6']]);
    type('Gap, Night', '8');
    expect(store.stored()).toEqual({ gap: { $by: 'mode', $in: { night: 8 }, $else: 6 } });
  });

  it('are the option’s own beside the group’s where both are named', () => {
    const { read } = draw(['night', 'dark'], { $by: 'mode', $in: { night: 9, dark: 7 }, $else: 6 });
    expect(read()).toEqual([['Gap, Night', '9'], ['Gap, Dark', '7'], ['Gap, Others', '6']]);
  });

  it('leave out a group no option follows', () => {
    const { read } = draw(['night', 'bare', 'light'], { $by: 'mode', $in: { night: 9, light: 5 }, $else: 6 });
    expect(read()).toEqual([['Gap, Night', '9'], ['Gap, Light', '5']]);
  });
});

describe('with no option saying what it follows', () => {
  it('draws no row for the group', () => {
    expect(draw(['night'], { $by: 'mode', $in: { night: 9 }, $else: 6 }, false).read()).toEqual([['Gap, Others', '6']]);
  });
});
