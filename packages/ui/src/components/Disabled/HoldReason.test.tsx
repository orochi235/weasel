import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TOOLTIP_DELAY_MS } from '../Tooltip/Tooltip';
import { useHoldReason } from './HoldReason';

function Held({ as, reason = 'Locked' }: { as: 'input' | 'button'; reason?: string | undefined }) {
  const why = useHoldReason(reason);
  return why.wrap(as === 'input' ? <input aria-label="Field" /> : <button type="button">Field</button>);
}

describe('useHoldReason', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('shows its tooltip on a control that replaced the one it first followed', () => {
    const { rerender } = render(<Held as="input" />);
    rerender(<Held as="button" />);
    act(() => { fireEvent.focusIn(screen.getByRole('button', { name: 'Field' })); });
    expect(screen.getByRole('tooltip')).toHaveTextContent('Locked');
  });

  it('keeps its tooltip open while focus or the pointer still holds it', () => {
    render(<Held as="button" />);
    const field = screen.getByRole('button', { name: 'Field' });
    act(() => { fireEvent.focusIn(field); });
    act(() => { fireEvent.pointerOver(field); });
    act(() => { fireEvent.pointerOut(field); });
    expect(screen.getByRole('tooltip')).toBeInTheDocument();
    act(() => { fireEvent.pointerOver(field); });
    act(() => { vi.advanceTimersByTime(TOOLTIP_DELAY_MS); });
    act(() => { fireEvent.focusOut(field); });
    expect(screen.getByRole('tooltip')).toBeInTheDocument();
    act(() => { fireEvent.pointerOut(field); });
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('shows its reason at once on a control that has focus as it becomes held', () => {
    const { rerender } = render(<Held as="input" reason={undefined} />);
    act(() => { screen.getByRole('textbox', { name: 'Field' }).focus(); });
    rerender(<Held as="input" reason="Locked" />);
    expect(screen.getByRole('tooltip')).toHaveTextContent('Locked');
  });

  it('shows a changed reason in place of the old while the control keeps focus', () => {
    const { rerender } = render(<Held as="input" reason="Saving" />);
    act(() => { screen.getByRole('textbox', { name: 'Field' }).focus(); });
    expect(screen.getByRole('tooltip')).toHaveTextContent('Saving');
    rerender(<Held as="input" reason="Offline" />);
    expect(screen.getByRole('tooltip')).toHaveTextContent('Offline');
  });
});
