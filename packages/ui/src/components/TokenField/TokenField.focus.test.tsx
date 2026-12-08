import { act, fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { TokenField } from './TokenField';
import { renderWithIcons } from '../../testing/withIcons';

describe('TokenField chips that open no editor', () => {
  it('draws a locked chip as no button, still focusable, removable, and movable from the keyboard', () => {
    const onChange = vi.fn();
    renderWithIcons(<TokenField aria-label="Tag" reorder value={['a', 'b']} onChange={onChange} locked={() => true} />);
    expect(screen.queryByRole('button', { name: 'a' })).toBeNull();
    const a = screen.getByRole('group', { name: 'a' });
    expect(a.tabIndex).toBe(0);
    fireEvent.keyDown(a, { key: 'ArrowRight', altKey: true });
    expect(onChange).toHaveBeenLastCalledWith(['b', 'a']);
    fireEvent.keyDown(a, { key: 'Delete' });
    expect(onChange).toHaveBeenLastCalledWith(['b']);
  });

  it('keeps a read-only field\'s chips focusable, and moves focus between them', () => {
    const onChange = vi.fn();
    renderWithIcons(<TokenField aria-label="Tag" readOnly value={['a', 'b']} onChange={onChange} />);
    const a = screen.getByRole('img', { name: 'a' });
    const b = screen.getByRole('img', { name: 'b' });
    expect(a.tabIndex).toBe(0);
    act(() => a.focus());
    fireEvent.keyDown(a, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(b);
    fireEvent.keyDown(b, { key: 'Backspace' });
    expect(onChange).not.toHaveBeenCalled();
  });

  it('keeps a disabled field\'s chips out of the tab order', () => {
    renderWithIcons(<TokenField aria-label="Tag" disabled value={['a']} onChange={() => {}} />);
    expect(screen.getByText('a').closest('[tabindex="0"]')).toBeNull();
  });
});
