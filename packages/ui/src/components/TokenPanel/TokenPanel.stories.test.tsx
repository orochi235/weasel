import { describe, expect, it, vi } from 'vitest';
import type { ComponentType } from 'react';
import { fireEvent, screen, within } from '@testing-library/react';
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

  it('reports a slider drag to onChange once, at its release, and a canceled one not at all', () => {
    const [onInput, onChange] = [vi.fn(), vi.fn()];
    renderWithIcons(<Story onInput={onInput} onChange={onChange} />);
    const thumb = () => within(screen.getByRole('group', { name: 'space' })).getByRole('slider', { name: '--space-2' });
    thumb().parentElement!.getBoundingClientRect = () => new DOMRect(0, 0, 1000, 24);
    const at = (amount: number) => ({ clientX: ((Math.log2(amount) - Math.log2(1.3)) / (Math.log2(24) - Math.log2(1.3))) * 1000, clientY: 12, pointerId: 1 });
    const drag = (to: number[], end: () => void) => {
      fireEvent.pointerDown(thumb(), { ...at(4), button: 0 });
      for (const n of to) fireEvent.pointerMove(document, at(n));
      end();
    };
    drag([5, 6], () => {
      fireEvent.keyDown(thumb(), { key: 'Escape' });
      fireEvent.pointerUp(document, at(6));
    });
    expect(onInput).toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
    drag([5, 6], () => fireEvent.pointerUp(document, at(6)));
    expect(onChange.mock.calls).toEqual([[[{ name: '--space-2', value: '6px' }]]]);
  });
});
