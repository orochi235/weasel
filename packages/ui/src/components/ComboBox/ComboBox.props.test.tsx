import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ComboBox } from './ComboBox';

const OPTIONS = [
  { value: 'r' as const, label: 'Red' },
  { value: 'g' as const, label: 'Green' },
];

describe('ComboBox and React Aria\'s own props', () => {
  it('filters with React Aria\'s defaultFilter when no filter is given', async () => {
    const user = userEvent.setup();
    render(<ComboBox label="Color" options={OPTIONS} defaultFilter={(label, query) => label.toLowerCase().startsWith(query)} />);
    await user.tab();
    await user.keyboard('g');
    await screen.findByRole('listbox');
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Green']);
  });

  it('shows a failed load\'s error on an empty collection even with allowsEmptyCollection off', async () => {
    const user = userEvent.setup();
    render(<ComboBox label="Part" options={[]} allowsEmptyCollection={false} loadError={new Error('offline')} errorLabel="Couldn't load parts" />);
    await user.tab();
    await user.keyboard('300');
    expect(await screen.findByText("Couldn't load parts")).toBeTruthy();
  });

  it('throws on a number value beside the string of its digits, which React Aria keys as one row', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<ComboBox<number | string> label="Part" options={[{ value: 1, label: 'One' }, { value: '1', label: 'One, as text' }]} />))
      .toThrow(/ComboBox has two options whose values read "1"/);
    vi.restoreAllMocks();
  });
});
