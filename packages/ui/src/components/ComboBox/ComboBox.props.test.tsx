import { describe, expect, it } from 'vitest';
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

});
