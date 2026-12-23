import { describe, expect, it, vi } from 'vitest';
import type { ComponentType } from 'react';
import { fireEvent, screen } from '@testing-library/react';
import { renderWithIcons } from '../../testing/withIcons';
import type { TokenPanelProps } from './TokenPanel';
import { Default } from './TokenPanel.stories';

const Story = Default.render as unknown as ComponentType<Partial<TokenPanelProps>>;

describe('the Default story', () => {
  it('draws the tokens its args supply and reports edits to their onChange', () => {
    const onChange = vi.fn();
    renderWithIcons(<Story tokens={[{ name: '--brand', type: 'string', group: 'brand', value: 'bold' }]} onChange={onChange} />);
    expect(screen.queryByRole('group', { name: '--gray-50' })).toBeNull();
    fireEvent.change(screen.getByRole('textbox', { name: '--brand value' }), { target: { value: 'light' } });
    expect(onChange).toHaveBeenCalledWith([{ name: '--brand', value: 'light' }]);
  });
});
