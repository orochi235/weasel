import { describe, it, expect, vi } from 'vitest';
import type { ReactNode } from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { Disabled, ReadOnly } from '../Disabled';
import { InlineRange, type InlineRangeProps } from './InlineRange';

const fillOf = (el: HTMLElement): string | null =>
  el.style.getPropertyValue('--slider-fill') || null;

describe('InlineRange', () => {
  it('reports the value as a percentage of its range', () => {
    render(<InlineRange aria-label="Width" min={0} max={20} value={5} onChange={() => {}} />);
    expect(fillOf(screen.getByLabelText('Width'))).toBe('25%');
  });

  it('measures from `min`, not from zero', () => {
    render(<InlineRange aria-label="Width" min={10} max={20} value={15} onChange={() => {}} />);
    expect(fillOf(screen.getByLabelText('Width'))).toBe('50%');
  });

  it('clamps a value outside the range instead of overflowing the track', () => {
    render(<InlineRange aria-label="Over" min={0} max={20} value={50} onChange={() => {}} />);
    expect(fillOf(screen.getByLabelText('Over'))).toBe('100%');
  });

  it('fills to the step the thumb snaps to, not the raw value', () => {
    render(<InlineRange aria-label="Stepped" min={0} max={100} step={10} value={37} onChange={() => {}} />);
    expect(fillOf(screen.getByLabelText('Stepped'))).toBe('40%');
  });

  it('fills to the last step under max when the nearest one is past it', () => {
    render(<InlineRange aria-label="Short" min={0} max={95} step={10} value={94} onChange={() => {}} />);
    expect(fillOf(screen.getByLabelText('Short'))).toBe(`${(90 / 95) * 100}%`);
  });

  it('fills to the raw value with no step grid', () => {
    render(<InlineRange aria-label="Any" min={0} max={100} step="any" value={37.5} onChange={() => {}} />);
    expect(fillOf(screen.getByLabelText('Any'))).toBe('37.5%');
  });

  it('reads `any` in any case, as the native step does', () => {
    render(<InlineRange aria-label="Any" min={0} max={1} step="ANY" value={0.4} onChange={() => {}} />);
    expect(fillOf(screen.getByLabelText('Any'))).toBe('40%');
  });

  // A degenerate range divides by zero, which would render `NaN%` and drop the
  // background entirely rather than failing loudly.
  it('survives a zero-width range', () => {
    render(<InlineRange aria-label="Flat" min={5} max={5} value={5} onChange={() => {}} />);
    expect(fillOf(screen.getByLabelText('Flat'))).toBe('0%');
  });

  it('takes no `defaultValue`, since its `value` is always controlled', () => {
    // @ts-expect-error a controlled range has no initial value of its own
    const props: InlineRangeProps = { 'aria-label': 'Width', value: 20, defaultValue: 10 };
    expect(props.value).toBe(20);
  });

  it('forwards input events to the caller', () => {
    const seen: string[] = [];
    render(
      <InlineRange
        aria-label="Opacity"
        min={0}
        max={100}
        value={40}
        onChange={(e) => seen.push((e.target as HTMLInputElement).value)}
      />,
    );
    fireEvent.change(screen.getByLabelText('Opacity'), { target: { value: '70' } });
    expect(seen).toEqual(['70']);
  });
});

// A held range hands back none of its handlers, so these test the handlers, never jsdom's own input on a disabled element.
describe('InlineRange held', () => {
  const renderHeld = (wrap: (n: ReactNode) => ReactNode) => {
    const handlers = {
      onChange: vi.fn(), onInput: vi.fn(), onKeyDown: vi.fn(), onKeyUp: vi.fn(), onPointerDown: vi.fn(), onPointerUp: vi.fn(),
      onPointerCancel: vi.fn(), onMouseUp: vi.fn(), onClick: vi.fn(),
      onKeyDownCapture: vi.fn(), onPointerDownCapture: vi.fn(), onInputCapture: vi.fn(), onChangeCapture: vi.fn(),
      onTouchStart: vi.fn(), onContextMenu: vi.fn(),
    };
    render(<>{wrap(<InlineRange aria-label="Width" min={0} max={20} value={5} {...handlers} />)}</>);
    const input = screen.getByLabelText('Width');
    fireEvent.pointerDown(input);
    fireEvent.pointerUp(input);
    fireEvent.pointerCancel(input);
    fireEvent.mouseUp(input);
    fireEvent.click(input);
    fireEvent.keyDown(input, { key: 'ArrowRight' });
    fireEvent.keyUp(input, { key: 'ArrowRight' });
    fireEvent.change(input, { target: { value: '9' } });
    fireEvent.touchStart(input);
    fireEvent.contextMenu(input);
    for (const fn of Object.values(handlers)) expect(fn).not.toHaveBeenCalled();
    return input;
  };

  it('disabled with no reason is natively disabled', () => {
    expect(renderHeld((n) => <Disabled>{n}</Disabled>)).toBeDisabled();
  });

  it('disabled for a reason stays focusable, keeps its thumb still, and says why', () => {
    const input = renderHeld((n) => <Disabled reason="Locked">{n}</Disabled>);
    expect(input).not.toBeDisabled();
    expect(input.getAttribute('aria-disabled')).toBe('true');
    expect(input).toHaveAccessibleDescription('Locked');
    const key = new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true });
    input.dispatchEvent(key);
    expect(key.defaultPrevented).toBe(true);
  });

  it('read-only holds it, focusable', () => {
    const input = renderHeld((n) => <ReadOnly>{n}</ReadOnly>);
    expect(input).not.toBeDisabled();
    expect(input.getAttribute('aria-readonly')).toBe('true');
  });

  it('keeps the focus and hover handlers', () => {
    const kept = { onFocus: vi.fn(), onBlur: vi.fn(), onPointerEnter: vi.fn(), onMouseLeave: vi.fn() };
    render(<ReadOnly><InlineRange aria-label="Width" min={0} max={20} value={5} {...kept} /></ReadOnly>);
    const input = screen.getByLabelText('Width');
    fireEvent.focus(input);
    fireEvent.blur(input);
    fireEvent.pointerEnter(input);
    fireEvent.mouseLeave(input);
    for (const fn of Object.values(kept)) expect(fn).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['read-only', (n: ReactNode) => <ReadOnly>{n}</ReadOnly>],
    ['disabled for a reason', (n: ReactNode) => <Disabled reason="Locked">{n}</Disabled>],
  ])('%s takes focus from a press, and keeps its value', (_, wrap) => {
    const onFocus = vi.fn();
    const onChange = vi.fn();
    render(<><button type="button">Before</button>{wrap(<InlineRange aria-label="Width" min={0} max={20} value={5} onFocus={onFocus} onChange={onChange} />)}</>);
    screen.getByRole('button').focus();
    const input = screen.getByLabelText<HTMLInputElement>('Width');
    expect(fireEvent.mouseDown(input, { button: 0 })).toBe(false);
    expect(document.activeElement).toBe(input);
    expect(onFocus).toHaveBeenCalledTimes(1);
    expect(fireEvent.mouseDown(input, { button: 2 })).toBe(false);
    expect(onFocus).toHaveBeenCalledTimes(1);
    expect(input.value).toBe('5');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('nested scopes hold it, the nearest reason told', () => {
    expect(renderHeld((n) => <Disabled reason="Outer"><Disabled reason="Inner">{n}</Disabled></Disabled>)).toHaveAccessibleDescription('Inner');
  });

  it.each([
    ['read-only', { readOnly: true }],
    ['disabled for a reason', { disabled: true, disabledReason: 'Locked' }],
  ])('draws %s with no controlled-value warning', (_, held) => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<InlineRange aria-label="Width" value={40} {...held} />);
    const warned = error.mock.calls.some((c) => String(c[0]).includes('onChange'));
    error.mockRestore();
    expect(warned).toBe(false);
  });

  it('ends the fill under the thumb center, measured over the content box', () => {
    render(<InlineRange aria-label="Width" min={0} max={100} value={10} onChange={() => {}} />);
    expect(screen.getByLabelText('Width').style.getPropertyValue('--slider-fill-at')).toBe('calc(10% + 0.4 * var(--wzl-slider-thumb-size))');
  });
});
