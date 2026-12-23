import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TOOLTIP_DELAY_MS } from '../Tooltip/Tooltip';
import { useState, type ReactNode } from 'react';
import { Input } from '../Input';
import { useHoldReason } from './HoldReason';

function Held({ as, reason = 'Locked' }: { as: 'input' | 'button'; reason?: string | undefined }) {
  const why = useHoldReason(reason);
  return why.wrap(as === 'input' ? <input aria-label="Field" /> : <button type="button">Field</button>);
}

/** A held list whose rows go away by the list's own render, or by one of theirs alone. */
let drop = () => {};
function Row() {
  const [there, setThere] = useState(true);
  drop = () => setThere(false);
  return there ? <button type="button">Row</button> : null;
}
function HeldList({ children, reason = 'Locked' }: { children?: ReactNode; reason?: string }) {
  return useHoldReason(reason).wrap(<div role="group" aria-label="List">{children}</div>);
}

const tip = () => screen.queryByRole('tooltip');
const escape = (el: Element) => { act(() => { fireEvent.keyDown(el, { key: 'Escape' }); }); };

describe('useHoldReason', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('shows its tooltip on a control that replaced the one it first followed', () => {
    const { rerender } = render(<Held as="input" />);
    rerender(<Held as="button" />);
    act(() => { screen.getByRole('button', { name: 'Field' }).focus(); });
    expect(screen.getByRole('tooltip')).toHaveTextContent('Locked');
  });

  it('keeps its tooltip open while focus or the pointer still holds it', () => {
    render(<Held as="button" />);
    const field = screen.getByRole('button', { name: 'Field' });
    act(() => { field.focus(); });
    act(() => { fireEvent.pointerOver(field); });
    act(() => { fireEvent.pointerOut(field); });
    expect(screen.getByRole('tooltip')).toBeInTheDocument();
    act(() => { fireEvent.pointerOver(field); });
    act(() => { vi.advanceTimersByTime(TOOLTIP_DELAY_MS); });
    act(() => { field.blur(); });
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

  it('shows a reason holding markdown punctuation as written, as its description does', () => {
    const reason = 'Expected * in the `file` name*';
    render(<Input aria-label="Field" disabled disabledReason={reason} />);
    act(() => { screen.getByRole('textbox').focus(); });
    expect(tip()!.textContent).toBe(reason);
    expect(screen.getByRole('textbox')).toHaveAccessibleDescription(reason);
  });

  it('closes once the focused element is removed, by the control\'s own render or a child\'s alone', async () => {
    const { rerender } = render(<HeldList><button type="button">Row</button></HeldList>);
    act(() => { screen.getByRole('button').focus(); });
    expect(tip()).toBeInTheDocument();
    rerender(<HeldList />);
    expect(tip()).toBeNull();

    rerender(<HeldList><Row /></HeldList>);
    act(() => { screen.getByRole('button').focus(); });
    expect(tip()).toBeInTheDocument();
    await act(async () => { drop(); });
    expect(tip()).toBeNull();
  });

  it('stays open under the pointer when the focused element is removed', () => {
    const { rerender } = render(<HeldList><button type="button">Row</button></HeldList>);
    act(() => { screen.getByRole('button').focus(); });
    act(() => { fireEvent.pointerOver(screen.getByRole('group')); });
    act(() => { vi.advanceTimersByTime(TOOLTIP_DELAY_MS); });
    rerender(<HeldList />);
    expect(tip()).toBeInTheDocument();
  });

  it('shows its reason at once on a control focused inside a shadow root as it becomes held', () => {
    const host = document.body.appendChild(document.createElement('div'));
    const container = host.attachShadow({ mode: 'open' }).appendChild(document.createElement('div'));
    const { rerender, unmount } = render(<Held as="input" reason="" />, { container });
    act(() => { container.querySelector('input')!.focus(); });
    rerender(<Held as="input" reason="Locked" />);
    expect(tip()).toHaveTextContent('Locked');
    unmount();
    host.remove();
  });

  it('does not take a touch, or the hover a touch leaves behind, for a pointer resting on it', () => {
    const { rerender } = render(<Held as="button" />);
    const field = screen.getByRole('button', { name: 'Field' });
    act(() => { fireEvent.pointerOver(field, { pointerType: 'touch' }); });
    act(() => { vi.advanceTimersByTime(TOOLTIP_DELAY_MS); });
    expect(tip()).toBeNull();

    vi.spyOn(field, 'matches').mockImplementation((selector) => selector === ':hover');
    rerender(<Held as="button" reason="" />);
    rerender(<Held as="button" />);
    expect(tip()).toBeNull();
    fireEvent.pointerOver(document.body, { pointerType: 'mouse' });
    rerender(<Held as="button" reason="" />);
    rerender(<Held as="button" />);
    expect(tip()).toBeInTheDocument();
  });

  it('closes on an Escape in the control, which goes no further, until focus comes back', () => {
    const heard = vi.fn();
    const ui = (reason: string) => <div onKeyDown={heard}><Held as="input" reason={reason} /><button type="button">Next</button></div>;
    const { rerender } = render(ui('Saving'));
    const field = screen.getByRole('textbox');
    act(() => { field.focus(); });
    escape(field);
    expect(tip()).toBeNull();
    expect(heard).not.toHaveBeenCalled();
    rerender(ui('Offline'));
    expect(tip()).toBeNull();
    escape(field);
    expect(heard).toHaveBeenCalledTimes(1);
    act(() => { screen.getByRole('button', { name: 'Next' }).focus(); });
    act(() => { field.focus(); });
    expect(tip()).toHaveTextContent('Offline');
  });

  it('closes on an Escape pressed elsewhere, which still arrives there, until the pointer comes back', () => {
    const heard = vi.fn();
    render(<div onKeyDown={heard}><Held as="button" /><input aria-label="Other" /></div>);
    const field = screen.getByRole('button', { name: 'Field' });
    const point = () => {
      act(() => { fireEvent.pointerOver(field); });
      act(() => { vi.advanceTimersByTime(TOOLTIP_DELAY_MS); });
    };
    act(() => { screen.getByRole('textbox').focus(); });
    point();
    expect(tip()).toBeInTheDocument();
    escape(screen.getByRole('textbox'));
    expect(tip()).toBeNull();
    expect(heard).toHaveBeenCalledTimes(1);
    act(() => { fireEvent.pointerOut(field); });
    point();
    expect(tip()).toBeInTheDocument();
  });
});
