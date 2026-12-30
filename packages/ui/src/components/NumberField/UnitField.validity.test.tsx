import { Activity, createRef, useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { UnitField } from './UnitField';

afterEach(cleanup);

// The caller holding the input through `ref` and the required-value check share the input's one custom-validity slot.
function setup() {
  const ref = createRef<HTMLInputElement>();
  let setReadOnly: (on: boolean) => void = () => {};
  function Form() {
    const [value, setValue] = useState(Number.NaN);
    const [readOnly, set] = useState(false);
    setReadOnly = set;
    return <UnitField ref={ref} label="Width" required readOnly={readOnly} settleWhenIdle={false} value={value} onChange={setValue} />;
  }
  render(<Form />);
  const input = screen.getByRole<HTMLInputElement>('spinbutton');
  return {
    input,
    caller: (message: string) => act(() => ref.current!.setCustomValidity(message)),
    type: (text: string) => fireEvent.change(input, { target: { value: text } }),
    commit: () => fireEvent.blur(input),
    readOnly: (on: boolean) => act(() => setReadOnly(on)),
  };
}

const ours = (input: HTMLInputElement) => input.validity.customError && input.validationMessage !== 'Server says no';

describe('UnitField, a caller validity message beside the required value', () => {
  it('preserves a caller error set by a ref while the input is read-only', () => {
    const ref = (el: HTMLInputElement | null) => { el?.setCustomValidity('Server says no'); };
    const field = (readOnly: boolean) => <UnitField ref={ref} readOnly={readOnly} value={5} onChange={() => {}} />;
    const { rerender } = render(field(true));
    const input = screen.getByRole<HTMLInputElement>('spinbutton');
    expect(input.validity.customError).toBe(true);
    rerender(field(false));
    expect(input.validationMessage).toBe('Server says no');
  });

  it('retains the caller error when an Activity hides and reveals a read-only field', () => {
    const ref = createRef<HTMLInputElement>();
    const view = (hidden: boolean, readOnly: boolean) => (
      <Activity mode={hidden ? 'hidden' : 'visible'}>
        <UnitField ref={ref} readOnly={readOnly} value={5} onChange={() => {}} />
      </Activity>
    );
    const { rerender } = render(view(false, true));
    act(() => ref.current!.setCustomValidity('Server says no'));
    rerender(view(true, true));
    rerender(view(false, true));
    expect(ref.current!.validity.customError).toBe(true);
    rerender(view(false, false));
    expect(ref.current!.validationMessage).toBe('Server says no');
  });

  it('keeps a message the caller set before the value went missing, through the missing state and after', () => {
    const f = setup();
    f.caller('Server says no');
    f.type('12');
    expect(f.input.validationMessage).toBe('Server says no');
    f.commit();
    expect(f.input.validationMessage).toBe('Server says no');
  });

  it('shows the caller message set during the missing state, and its own again when the caller clears', () => {
    const f = setup();
    f.type('x');
    expect(ours(f.input)).toBe(true);
    f.caller('Server says no');
    expect(f.input.validationMessage).toBe('Server says no');
    f.caller('');
    expect(ours(f.input)).toBe(true);
    f.type('12');
    f.commit();
    expect(f.input.validity.customError).toBe(false);
  });

  it('keeps a message the caller sets once the value has committed', () => {
    const f = setup();
    f.type('12');
    f.commit();
    f.caller('Server says no');
    expect(f.input.validationMessage).toBe('Server says no');
  });

  it('clears its own message when the field turns read-only during the missing state, and leaves the caller one', () => {
    const f = setup();
    f.type('x');
    expect(f.input.validity.customError).toBe(true);
    f.readOnly(true);
    expect(f.input.validity.customError).toBe(false);
    f.caller('Server says no');
    f.readOnly(false);
    expect(f.input.validationMessage).toBe('Server says no');
  });

  it("leaves the caller's message on the input once it unmounts", () => {
    const ref = createRef<HTMLInputElement>();
    const { unmount } = render(<UnitField ref={ref} label="Width" required value={2} onChange={() => {}} />);
    const input = ref.current!;
    act(() => input.setCustomValidity('Server says no'));
    unmount();
    expect(Object.hasOwn(input, 'setCustomValidity')).toBe(false);
    expect(input.validity.customError).toBe(true);
  });
});
