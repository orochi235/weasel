import { useState } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { KitSettingsProvider } from '@weasel-js/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { IDLE_SETTLE_MS } from '../../useIdleSettle';
import { ListEditor } from './ListEditor';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

type Extra = { maxItems?: number; newEntry?: [] };

function Controlled({ initial, onChange, settleWhenIdle, extra }: { initial: string[]; onChange: (v: string[]) => void; settleWhenIdle?: boolean; extra?: Extra }) {
  const [value, setValue] = useState(initial);
  return (
    <ListEditor
      aria-label="Glob"
      value={value}
      reorder
      settleWhenIdle={settleWhenIdle}
      {...extra}
      onChange={(next) => {
        setValue(next);
        onChange(next);
      }}
    />
  );
}

function setup(initial: string[], { kit = false, settleWhenIdle, extra }: { kit?: boolean; settleWhenIdle?: boolean; extra?: Extra } = {}) {
  const onChange = vi.fn();
  render(
    <KitSettingsProvider value={{ typing: { settleWhenIdle: kit } }}>
      <Controlled initial={initial} onChange={onChange} settleWhenIdle={settleWhenIdle} extra={extra} />
    </KitSettingsProvider>,
  );
  const entry = (n: number) => screen.getByRole('textbox', { name: `Glob ${n}` }) as HTMLInputElement;
  return { onChange, entry };
}

const type = (field: HTMLElement, ...texts: string[]) => {
  field.focus();
  for (const text of texts) fireEvent.change(field, { target: { value: text } });
};
const wait = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });

describe('ListEditor text entries hold a draft', () => {
  it('writes nothing per keystroke, and the whole list once on blur', () => {
    const { onChange, entry } = setup(['a', 'b']);
    type(entry(2), 'bx', 'bxy', 'bxyz');
    expect(onChange).not.toHaveBeenCalled();
    expect(entry(2)).toHaveValue('bxyz');
    fireEvent.blur(entry(2));
    expect(onChange.mock.calls).toEqual([[['a', 'bxyz']]]);
  });

  it('Enter writes the typed entry and the inserted one as one change', () => {
    const { onChange, entry } = setup(['a', 'b']);
    type(entry(1), 'ab');
    fireEvent.keyDown(entry(1), { key: 'Enter' });
    expect(onChange.mock.calls).toEqual([[['ab', '', 'b']]]);
    expect(document.activeElement).toBe(entry(2));
    expect(entry(1)).toHaveValue('ab');
  });

  it('Enter commits the typed entry when the list is full', () => {
    const { onChange, entry } = setup(['a', 'b'], { extra: { maxItems: 2 } });
    type(entry(2), 'bx');
    fireEvent.keyDown(entry(2), { key: 'Enter' });
    expect(onChange.mock.calls).toEqual([[['a', 'bx']]]);
  });

  it('Enter commits the typed entry when there is no kind to add', () => {
    const { onChange, entry } = setup(['a'], { extra: { newEntry: [] } });
    type(entry(1), 'ax');
    fireEvent.keyDown(entry(1), { key: 'Enter' });
    expect(onChange.mock.calls).toEqual([[['ax']]]);
  });

  it('Backspace in an entry typed empty removes it, without first writing it empty', () => {
    const { onChange, entry } = setup(['a', 'b']);
    type(entry(2), '');
    fireEvent.keyDown(entry(2), { key: 'Backspace' });
    expect(onChange.mock.calls).toEqual([[['a']]]);
  });

  it('Backspace in an entry typed non-empty keeps it', () => {
    const { onChange, entry } = setup(['a', '']);
    type(entry(2), 'c');
    fireEvent.keyDown(entry(2), { key: 'Backspace' });
    expect(onChange).not.toHaveBeenCalled();
  });

  it('Escape drops the draft', () => {
    const { onChange, entry } = setup(['a']);
    type(entry(1), 'zz');
    fireEvent.keyDown(entry(1), { key: 'Escape' });
    fireEvent.blur(entry(1));
    expect(onChange).not.toHaveBeenCalled();
    expect(entry(1)).toHaveValue('a');
  });

  it('a move carries the typed text with its entry', () => {
    const { onChange, entry } = setup(['a', 'b']);
    type(entry(1), 'ax');
    fireEvent.keyDown(entry(1), { key: 'ArrowDown', altKey: true });
    expect(onChange.mock.calls).toEqual([[['b', 'ax']]]);
    expect(entry(1)).toHaveValue('b');
    expect(entry(2)).toHaveValue('ax');
  });

  it('keeps a draft with the entry it began on when typing moves to another without a blur', () => {
    const { onChange, entry } = setup(['a', 'b']);
    type(entry(1), 'ax');
    fireEvent.change(entry(2), { target: { value: 'a' } });
    expect(onChange.mock.calls).toEqual([[['ax', 'b']]]);
    expect(entry(1)).toHaveValue('ax');
    expect(entry(2)).toHaveValue('a');
    fireEvent.blur(entry(2));
    expect(onChange.mock.calls).toEqual([[['ax', 'b']], [['ax', 'a']]]);
  });

  it('commits once typing rests where typing.settleWhenIdle is on', () => {
    const { onChange, entry } = setup(['a'], { kit: true });
    type(entry(1), 'ab', 'abc');
    wait(IDLE_SETTLE_MS - 1);
    expect(onChange).not.toHaveBeenCalled();
    wait(1);
    expect(onChange.mock.calls).toEqual([[['abc']]]);
    expect(entry(1)).toHaveValue('abc');
    fireEvent.blur(entry(1));
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('waits for blur where typing.settleWhenIdle is off', () => {
    const { onChange, entry } = setup(['a']);
    type(entry(1), 'ab');
    wait(IDLE_SETTLE_MS * 4);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('takes its own settleWhenIdle over the kit setting', () => {
    const { onChange, entry } = setup(['a'], { kit: true, settleWhenIdle: false });
    type(entry(1), 'ab');
    wait(IDLE_SETTLE_MS * 4);
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('a ListEditor draft under a list its owner changes', () => {
  const owned = (value: string[], readOnly = false) => (
    <KitSettingsProvider value={{ typing: { settleWhenIdle: true } }}>
      <ListEditor aria-label="Glob" value={value} readOnly={readOnly} onChange={onChange} />
    </KitSettingsProvider>
  );
  const onChange = vi.fn();
  beforeEach(() => onChange.mockReset());
  const entry = (n: number) => screen.getByRole('textbox', { name: `Glob ${n}` });

  it('follows its entry when the owner inserts one above it', () => {
    const { rerender } = render(owned(['a', 'b']));
    type(entry(2), 'bx');
    rerender(owned(['z', 'a', 'b']));
    expect(entry(3)).toHaveValue('bx');
    fireEvent.blur(entry(3));
    expect(onChange.mock.calls).toEqual([[['z', 'a', 'bx']]]);
  });

  it('is dropped when one of several entries alike goes, since nothing says which', () => {
    const { rerender } = render(owned(['*.ts', '*.ts', '*.tsx']));
    type(entry(1), '*.js');
    rerender(owned(['*.ts', '*.tsx']));
    fireEvent.blur(entry(1));
    expect(onChange).not.toHaveBeenCalled();
    expect(entry(1)).toHaveValue('*.ts');
  });

  it('stays when the owner hands back an equal copy of the list, duplicates and all', () => {
    const { rerender } = render(owned(['a', 'a']));
    type(entry(2), 'ab');
    rerender(owned(['a', 'a']));
    fireEvent.blur(entry(2));
    expect(onChange.mock.calls).toEqual([[['a', 'ab']]]);
  });

  it('keeps the caret in its entry when the owner reverses the list', () => {
    const { rerender } = render(owned(['a', 'b']));
    type(entry(1), 'ax');
    rerender(owned(['b', 'a']));
    expect(entry(2)).toHaveFocus();
    fireEvent.change(document.activeElement!, { target: { value: 'axy' } });
    fireEvent.blur(entry(2));
    expect(onChange.mock.calls).toEqual([[['b', 'axy']]]);
  });

  it('is dropped when no one entry holds the text it began from', () => {
    const { rerender } = render(owned(['a', 'b']));
    type(entry(2), 'bx');
    rerender(owned(['b', 'a', 'b']));
    fireEvent.blur(entry(2));
    expect(onChange).not.toHaveBeenCalled();
    expect(entry(2)).toHaveValue('a');
  });

  it('commits nothing, at rest or on blur, once the list turns read-only', () => {
    const { rerender } = render(owned(['a']));
    type(entry(1), 'ab');
    rerender(owned(['a'], true));
    wait(IDLE_SETTLE_MS * 2);
    fireEvent.blur(entry(1));
    expect(onChange).not.toHaveBeenCalled();
    expect(entry(1)).toHaveValue('a');
  });
});
