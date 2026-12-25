import { StrictMode, Suspense } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { UnitField } from './UnitField';

afterEach(cleanup);

// React sends no blur for an input it removes, so a panel closing mid-typing would leave the preview standing.
it('commits typing it holds when it unmounts, as blur would', () => {
  const onChange = vi.fn();
  const onInput = vi.fn();
  const field = (shown: boolean) => <div>{shown && <UnitField value={12} onChange={onChange} onInput={onInput} settleWhenIdle={false} aria-label="Width" />}</div>;
  const { rerender } = render(field(true));
  const input = screen.getByRole('spinbutton', { name: 'Width' });
  input.focus();
  fireEvent.change(input, { target: { value: '80' } });
  rerender(field(false));
  expect(onChange).toHaveBeenCalledExactlyOnceWith(80);
});

it('commits nothing on unmount when nothing was typed', () => {
  const onChange = vi.fn();
  const onCancel = vi.fn();
  const { unmount } = render(<UnitField value={12} onChange={onChange} onCancel={onCancel} aria-label="Width" />);
  unmount();
  expect(onChange).not.toHaveBeenCalled();
  expect(onCancel).not.toHaveBeenCalled();
});

const never = new Promise<never>(() => {});
function Hang({ hang }: { hang: boolean }): null {
  if (hang) throw never;
  return null;
}

// A Suspense boundary showing its fallback hides the field, still mounted: its typing waits to show again on reveal.
describe('UnitField hidden by a Suspense boundary mid-typing', () => {
  function setup(strict = false) {
    const onChange = vi.fn();
    // `shown` false removes the boundary, and the field with it.
    const tree = (hidden: boolean, shown = true) => {
      const body = shown && (
        <Suspense fallback={null}>
          <UnitField value={12} onChange={onChange} settleWhenIdle={false} aria-label="Width" />
          <Hang hang={hidden} />
        </Suspense>
      );
      return strict ? <StrictMode>{body}</StrictMode> : <>{body}</>;
    };
    const { rerender } = render(tree(false));
    const input = screen.getByRole<HTMLInputElement>('spinbutton', { name: 'Width', hidden: true });
    input.focus();
    fireEvent.change(input, { target: { value: '80' } });
    return { onChange, input, show: (hidden: boolean, shown = true) => rerender(tree(hidden, shown)) };
  }

  it.each([false, true])('keeps the typed text through hiding and reveal, and commits it on blur (strict: %o)', (strict) => {
    const { onChange, input, show } = setup(strict);
    show(true);
    expect(onChange).not.toHaveBeenCalled();
    show(false);
    expect(input).toHaveValue('80');
    fireEvent.blur(input);
    expect(onChange).toHaveBeenCalledExactlyOnceWith(80);
  });

  it('settles the typed text when it is removed while hidden', () => {
    const { onChange, show } = setup();
    show(true);
    show(true, false);
    expect(onChange).toHaveBeenCalledExactlyOnceWith(80);
  });
});

it('commits typing it holds when it unmounts under StrictMode', () => {
  const onChange = vi.fn();
  const field = (shown: boolean) => <StrictMode>{shown && <UnitField value={12} onChange={onChange} settleWhenIdle={false} aria-label="Width" />}</StrictMode>;
  const { rerender } = render(field(true));
  const input = screen.getByRole('spinbutton', { name: 'Width' });
  input.focus();
  fireEvent.change(input, { target: { value: '80' } });
  rerender(field(false));
  expect(onChange).toHaveBeenCalledExactlyOnceWith(80);
});
