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

  it('keeps a disabled field\'s chips out of the tab order, with a tooltip or a problem too', () => {
    for (const extra of [{}, { tooltip: () => 'A tip' }, { problem: () => 'Too short' }]) {
      const { unmount } = renderWithIcons(<TokenField aria-label="Tag" disabled value={['a']} onChange={() => {}} {...extra} />);
      expect(screen.getByText('a').closest('[tabindex="0"]')).toBeNull();
      unmount();
    }
  });
});

describe('TokenField drag', () => {
  it('drops nothing when the field is disabled during a drag', () => {
    const onChange = vi.fn();
    const at = (disabled: boolean) => <TokenField aria-label="Tag" reorder disabled={disabled} value={['A', 'B', 'C']} onChange={onChange} />;
    const { rerender } = renderWithIcons(at(false));
    const group = screen.getByRole('group', { name: 'Tag' });
    group.setPointerCapture = vi.fn();
    group.releasePointerCapture = vi.fn();
    group.querySelectorAll<HTMLElement>('[data-token]').forEach((slot, i) => {
      slot.getBoundingClientRect = () => ({ x: i * 50, y: 0, left: i * 50, top: 0, right: i * 50 + 50, bottom: 20, width: 50, height: 20 } as DOMRect);
    });
    fireEvent.pointerDown(screen.getByRole('button', { name: 'A' }), { pointerId: 1, button: 0, clientX: 25, clientY: 10 });
    fireEvent.pointerMove(document, { pointerId: 1, clientX: 90, clientY: 10 });
    rerender(at(true));
    fireEvent.pointerMove(document, { pointerId: 1, clientX: 145, clientY: 10 });
    fireEvent.pointerUp(document, { pointerId: 1, clientX: 145, clientY: 10 });
    expect(onChange).not.toHaveBeenCalled();
  });

  it('drops nothing when the field is held and let go again during one press, and marks no drop while held', () => {
    const onChange = vi.fn();
    const at = (readOnly: boolean) => <TokenField aria-label="Tag" reorder readOnly={readOnly} value={['A', 'B', 'C']} onChange={onChange} />;
    const { rerender } = renderWithIcons(at(false));
    const group = screen.getByRole('group', { name: 'Tag' });
    group.setPointerCapture = vi.fn();
    group.releasePointerCapture = vi.fn();
    group.querySelectorAll<HTMLElement>('[data-token]').forEach((slot, i) => {
      slot.getBoundingClientRect = () => ({ x: i * 50, y: 0, left: i * 50, top: 0, right: i * 50 + 50, bottom: 20, width: 50, height: 20 } as DOMRect);
    });
    fireEvent.pointerDown(screen.getByRole('button', { name: 'A' }), { pointerId: 1, button: 0, clientX: 25, clientY: 10 });
    fireEvent.pointerMove(document, { pointerId: 1, clientX: 90, clientY: 10 });
    rerender(at(true));
    fireEvent.pointerMove(document, { pointerId: 1, clientX: 145, clientY: 10 });
    expect(group.querySelector('[data-drop-before], [data-drop-after]')).toBeNull();
    rerender(at(false));
    fireEvent.pointerMove(document, { pointerId: 1, clientX: 146, clientY: 10 });
    fireEvent.pointerUp(document, { pointerId: 1, clientX: 146, clientY: 10 });
    expect(onChange).not.toHaveBeenCalled();
  });
});
