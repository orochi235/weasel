import { flushSync } from 'react-dom';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { IDLE_SETTLE_MS } from '../../useIdleSettle';
import { UnitField } from './UnitField';

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

// Another writer (an undo, another control) changes the value while the field is focused with typing in it.
function setup(previewing: boolean, settleWhenIdle = true, synchronous = false) {
  const onChange = vi.fn();
  let write: (n: number) => void = () => {};
  function Host() {
    const [value, setValue] = useState(10);
    write = setValue;
    return (
      <UnitField
        value={value}
        settleWhenIdle={settleWhenIdle}
        aria-label="Width"
        onChange={(n) => { onChange(n); setValue(n); }}
        onInput={previewing ? (n) => { if (synchronous) flushSync(() => setValue(n)); else setValue(n); } : undefined}
      />
    );
  }
  render(<Host />);
  const field = screen.getByRole<HTMLInputElement>('spinbutton', { name: 'Width' });
  field.focus();
  return {
    onChange,
    field,
    type: (text: string) => fireEvent.change(field, { target: { value: text } }),
    wait: (ms: number) => act(() => { vi.advanceTimersByTime(ms); }),
    outside: (n: number) => act(() => write(n)),
  };
}

describe.each([false, true])('UnitField, a value written from outside mid-typing (previewing: %o)', (previewing) => {
  it('can commit back to the original value after an outside write', () => {
    const f = setup(previewing, false);
    f.type('13');
    f.outside(20);
    f.type('-=10');
    fireEvent.blur(f.field);
    expect(f.onChange.mock.calls).toEqual([[10]]);
  });

  it('restores the outside value on Escape', () => {
    const f = setup(previewing, false);
    f.type('13');
    f.outside(20);
    f.type('15');
    fireEvent.keyDown(f.field, { key: 'Escape' });
    expect(f.field).toHaveValue('20');
    expect(f.onChange).not.toHaveBeenCalled();
  });

  it('shows a value written after a pause committed, while the text is untouched since', () => {
    const f = setup(previewing);
    f.type('15');
    f.wait(IDLE_SETTLE_MS);
    expect(f.onChange.mock.calls).toEqual([[15]]);
    f.outside(10);
    expect(f.field).toHaveValue('10');
    f.type('12');
    fireEvent.blur(f.field);
    expect(f.onChange.mock.calls).toEqual([[15], [12]]);
  });

  it('offsets from the value written since the offset was typed', () => {
    const f = setup(previewing, false);
    f.type('+=2');
    f.outside(20);
    expect(f.field).toHaveValue('+=2');
    fireEvent.blur(f.field);
    expect(f.onChange.mock.calls).toEqual([[22]]);
  });

  it('offsets text typed on after the outside write from that value', () => {
    const f = setup(previewing, false);
    f.type('+=2');
    f.outside(20);
    f.type('+=3');
    fireEvent.blur(f.field);
    expect(f.onChange.mock.calls).toEqual([[23]]);
  });

  it('commits typed text that previews over a value written meanwhile', () => {
    const f = setup(previewing, false);
    f.type('13');
    f.outside(20);
    fireEvent.blur(f.field);
    expect(f.onChange.mock.calls).toEqual([[13]]);
  });
});

it.each([[null, 12], [20, 22]])('attributes a synchronous preview echo before an outside write of %s', (outside, result) => {
  const f = setup(true, false, true);
  f.type('15');
  if (outside !== null) f.outside(outside);
  f.type('+=2');
  fireEvent.blur(f.field);
  expect(f.onChange.mock.calls).toEqual([[result]]);
});
