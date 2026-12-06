import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithIcons } from '../../testing/withIcons';
import { TokenPanel } from './TokenPanel';
import type { TokenEntry } from './tokenTypes';

const lone = (value: string, type = 'dimension'): TokenEntry[] => [{ name: '--x', type, group: 'x', value }];

describe('TokenControl', () => {
  it('edits a number too large to hold as text, keeping what was written', () => {
    renderWithIcons(<TokenPanel tokens={lone('1e309', 'number')} onChange={() => {}} />);
    expect(screen.getByRole('textbox', { name: '--x value' })).toHaveValue('1e309');
  });
});
