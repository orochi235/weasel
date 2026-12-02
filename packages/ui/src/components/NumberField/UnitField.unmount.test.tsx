import { afterEach, expect, it, vi } from 'vitest';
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
