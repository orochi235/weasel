import { act, fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderWithIcons } from '../../testing/withIcons';
import { TokenPanel } from './TokenPanel';
import type { TokenEntry } from './tokenTypes';

const lone = (value: string, type = 'dimension'): TokenEntry[] => [{ name: '--x', type, group: 'x', value }];

describe('TokenControl', () => {
  it('edits a number too large to hold as text, keeping what was written', () => {
    renderWithIcons(<TokenPanel tokens={lone('1e309', 'number')} onChange={() => {}} />);
    expect(screen.getByRole('textbox', { name: '--x value' })).toHaveValue('1e309');
  });

  it('takes an edit the field shows differently, though binary rounding reads it the same', () => {
    const onChange = vi.fn();
    renderWithIcons(<TokenPanel tokens={lone('0.00015em')} onChange={onChange} />);
    const field = screen.getByRole('textbox', { name: '--x value' });
    expect(field).toHaveValue('0.0002');
    act(() => {
      fireEvent.change(field, { target: { value: '0.0001' } });
      fireEvent.blur(field);
    });
    expect(onChange).toHaveBeenCalledWith('--x', '0.0001em');
  });
});
