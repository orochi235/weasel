import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { KitSettingsProvider, type KitSettingsOverrides } from '@weasel-js/react';
import { IDLE_SETTLE_MS } from '../../useIdleSettle';
import { UnitField, type UnitFieldProps } from './UnitField';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const CM = { mm: 0.1, cm: 1 };

function Host({ onChange, ...props }: Partial<UnitFieldProps> & { onChange: (n: number) => void }) {
  const [value, setValue] = useState(5);
  return (
    <UnitField
      value={value}
      accepts={CM}
      aria-label="Width"
      {...props}
      onChange={(n) => {
        onChange(n);
        setValue(n);
      }}
    />
  );
}

function setup(props: Partial<UnitFieldProps> = {}, settings: KitSettingsOverrides = { typing: { settleWhenIdle: true } }) {
  const onChange = vi.fn();
  render(
    <KitSettingsProvider value={settings}>
      <Host onChange={onChange} {...props} />
    </KitSettingsProvider>,
  );
  const field = screen.getByRole('spinbutton', { name: 'Width' });
  field.focus();
  return { onChange, field };
}

const type = (field: HTMLElement, ...texts: string[]) => {
  for (const text of texts) fireEvent.change(field, { target: { value: text } });
};
const wait = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });

describe('UnitField settling when idle', () => {
  it('commits typed text once typing has been idle for the delay, and keeps the text as typed', () => {
    const { onChange, field } = setup();
    type(field, '1', '15');
    wait(IDLE_SETTLE_MS - 1);
    expect(onChange).not.toHaveBeenCalled();
    wait(1);
    expect(onChange.mock.calls).toEqual([[15]]);
    expect(field).toHaveValue('15');
    expect(field).toHaveFocus();
  });

  it('commits again after more typing, and blur adds nothing once the text is committed', () => {
    const { onChange, field } = setup();
    type(field, '15');
    wait(IDLE_SETTLE_MS);
    type(field, '150', '1500');
    wait(IDLE_SETTLE_MS);
    fireEvent.blur(field);
    expect(onChange.mock.calls).toEqual([[15], [1500]]);
  });

  it('waits the idle delay the kit settings give', () => {
    const { onChange, field } = setup({}, { typing: { settleWhenIdle: true, idleMs: 200 } });
    type(field, '7');
    wait(200);
    expect(onChange.mock.calls).toEqual([[7]]);
  });

  it('commits when idle with no setting given', () => {
    const { onChange, field } = setup({}, {});
    type(field, '15');
    wait(IDLE_SETTLE_MS);
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('never commits while typing with the setting off', () => {
    const { onChange, field } = setup({}, { typing: { settleWhenIdle: false } });
    type(field, '15');
    wait(IDLE_SETTLE_MS * 4);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('takes its own settleWhenIdle over the kit setting', () => {
    const { onChange, field } = setup({ settleWhenIdle: false });
    type(field, '15');
    wait(IDLE_SETTLE_MS * 4);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('leaves text it cannot read, or a value outside its bounds, for blur to settle', () => {
    const { onChange, field } = setup({ minValue: 100 });
    type(field, '1');
    wait(IDLE_SETTLE_MS);
    type(field, '1c');
    wait(IDLE_SETTLE_MS);
    expect(onChange).not.toHaveBeenCalled();
    expect(field).toHaveValue('1c');
  });

  it('leaves an offset for blur, so a pause does not apply it twice', () => {
    const { onChange, field } = setup();
    type(field, '+=2');
    wait(IDLE_SETTLE_MS);
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.blur(field);
    expect(onChange.mock.calls).toEqual([[7]]);
  });

  it('commits once typing rests for a caller previewing into its own value', () => {
    const onChange = vi.fn();
    function Previewing() {
      const [value, setValue] = useState(5);
      return <UnitField value={value} onInput={setValue} onChange={onChange} aria-label="Width" />;
    }
    render(
      <KitSettingsProvider value={{ typing: { settleWhenIdle: true } }}>
        <Previewing />
      </KitSettingsProvider>,
    );
    const field = screen.getByRole('spinbutton', { name: 'Width' });
    field.focus();
    type(field, '15');
    wait(IDLE_SETTLE_MS);
    fireEvent.blur(field);
    expect(onChange.mock.calls).toEqual([[15]]);
  });

  it('puts back the value it last committed on Escape', () => {
    const onInput = vi.fn();
    const { onChange, field } = setup({ onInput });
    type(field, '15');
    wait(IDLE_SETTLE_MS);
    type(field, '150');
    fireEvent.keyDown(field, { key: 'Escape' });
    expect(onChange.mock.calls).toEqual([[15]]);
    expect(onInput.mock.calls.at(-1)).toEqual([15]);
    expect(field).toHaveValue('15');
  });

  it('commits nothing while an input method is composing, and waits again once it is done', () => {
    const { onChange, field } = setup();
    fireEvent.compositionStart(field);
    type(field, '1', '15');
    wait(IDLE_SETTLE_MS * 2);
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.compositionEnd(field);
    wait(IDLE_SETTLE_MS);
    expect(onChange.mock.calls).toEqual([[15]]);
  });

  it('settles again after a blur the end of a composition never came before', () => {
    const { onChange, field } = setup();
    fireEvent.compositionStart(field);
    fireEvent.blur(field);
    field.focus();
    type(field, '15');
    wait(IDLE_SETTLE_MS);
    expect(onChange.mock.calls).toEqual([[15]]);
  });
});

describe('UnitField, the value its caller keeps after a pause commits', () => {
  /** A field whose caller keeps `keep(n)` of a committed `n`, 10 to begin with. */
  function keeping(keep: (n: number, was: number) => number, preview = false) {
    const onChange = vi.fn();
    const onInput = vi.fn();
    function Keeper() {
      const [value, setValue] = useState(10);
      const [kept, setKept] = useState(10);
      const take = (n: number) => { onChange(n); setValue(keep(n, kept)); setKept(keep(n, kept)); };
      return <UnitField value={value} settleWhenIdle onChange={take} onInput={preview ? (n) => { onInput(n); setValue(n); } : undefined} aria-label="Width" />;
    }
    render(<Keeper />);
    const field = screen.getByRole('spinbutton', { name: 'Width' });
    field.focus();
    return { onChange, onInput, field };
  }
  const even = (n: number) => 2 * Math.round(n / 2);

  it.each([false, true])('shows the value of a caller that refuses the change, and steps from it (previewing: %o)', (preview) => {
    const { onChange, field } = keeping((_, was) => was, preview);
    type(field, '20');
    wait(IDLE_SETTLE_MS);
    expect(field).toHaveValue('10');
    fireEvent.keyDown(field, { key: 'ArrowUp' });
    expect(onChange.mock.calls).toEqual([[20], [11]]);
  });

  it.each([false, true])('offsets from the value a rounding caller kept (previewing: %o)', (preview) => {
    const { onChange, field } = keeping(even, preview);
    type(field, '13');
    wait(IDLE_SETTLE_MS);
    expect(field).toHaveValue('14');
    type(field, '+=2');
    fireEvent.blur(field);
    expect(onChange.mock.calls).toEqual([[13], [16]]);
  });

  it('keeps text typed before the caller answers, and begins it from what the caller kept', () => {
    const { onChange, onInput, field } = keeping(even, true);
    type(field, '13');
    act(() => {
      vi.advanceTimersByTime(IDLE_SETTLE_MS);
      fireEvent.change(field, { target: { value: '130' } });
    });
    expect(field).toHaveValue('130');
    fireEvent.keyDown(field, { key: 'Escape' });
    expect(onChange.mock.calls).toEqual([[13]]);
    expect(onInput).toHaveBeenLastCalledWith(14);
    expect(field).toHaveValue('14');
  });
});
