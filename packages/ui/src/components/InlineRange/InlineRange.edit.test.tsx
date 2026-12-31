import { describe, it, expect, vi } from 'vitest';
import { act, useState } from 'react';
import { flushSync } from 'react-dom';
import { cleanup, render, screen, fireEvent } from '@testing-library/react';
import { Disabled } from '../Disabled';
import { pressedRangeIn } from './pressedRanges';
import { describeEditProtocol } from '../../testing/describeEditProtocol.fixtures';
import { InlineRange } from './InlineRange';

// The edit protocol, docs/conventions.md "Edit callbacks", as InlineRange keeps it under its value-named callbacks.

const range = () => screen.getByLabelText<HTMLInputElement>('Width');
const press = () => fireEvent.pointerDown(range(), { pointerId: 1, button: 0 });
const slide = (v: number) => fireEvent.input(range(), { target: { value: String(v) } });
const settle = () => fireEvent.change(range(), { target: { value: range().value } });
const release = () => fireEvent.pointerUp(range(), { pointerId: 1 });

function Previewing(props: { onChange: (n: number) => void; onCancel?: () => void; onInput?: (n: number) => void }) {
  const [v, setV] = useState(5);
  return (
    <InlineRange
      aria-label="Width" min={0} max={20} value={v}
      onValueInput={(n) => { props.onInput?.(n); setV(n); }}
      onValueChange={props.onChange}
      onValueCancel={props.onCancel}
    />
  );
}

describeEditProtocol<number>('InlineRange', {
  value: 5,
  render: (value, { onInput, onChange, onCancel }, hold) => (
    <InlineRange aria-label="Width" min={0} max={20} value={value} onValueInput={onInput} onValueChange={onChange} onValueCancel={onCancel} {...hold} />
  ),
  drawn: () => range().value,
  drag: {
    target: range,
    from: { clientX: 5, clientY: 0 }, to: { clientX: 9, clientY: 0 }, past: { clientX: 12, clientY: 0 },
    // A browser sends an input only where the value moves.
    native: { input: (at) => { if (range().value !== String(at.clientX)) slide(at.clientX); }, change: settle },
  },
});

describe('InlineRange edit protocol', () => {
  it('previews every move of a drag and commits once at its end', () => {
    const onInput = vi.fn();
    const onChange = vi.fn();
    render(<Previewing onInput={onInput} onChange={onChange} />);
    press();
    slide(7);
    slide(9);
    expect(onInput.mock.calls.map((c) => c[0])).toEqual([7, 9]);
    expect(onChange).not.toHaveBeenCalled();
    settle();
    release();
    expect(onChange.mock.calls).toEqual([[9]]);
  });

  it('commits at the release when the change comes after it, and once', () => {
    const onChange = vi.fn();
    render(<InlineRange aria-label="Width" min={0} max={20} value={5} onValueChange={onChange} />);
    press();
    slide(9);
    release();
    fireEvent.change(range(), { target: { value: '9' } });
    expect(onChange.mock.calls).toEqual([[9]]);
  });

  it('a key step is one edit: its preview and its commit', () => {
    const onInput = vi.fn();
    const onChange = vi.fn();
    render(<Previewing onInput={onInput} onChange={onChange} />);
    fireEvent.input(range(), { target: { value: '6' } });
    settle();
    fireEvent.input(range(), { target: { value: '7' } });
    settle();
    expect(onInput.mock.calls.map((c) => c[0])).toEqual([6, 7]);
    expect(onChange.mock.calls).toEqual([[6], [7]]);
  });

  it('a change with no input before it is a whole edit', () => {
    const onChange = vi.fn();
    render(<InlineRange aria-label="Width" min={0} max={20} value={5} onValueChange={onChange} />);
    fireEvent.change(range(), { target: { value: '12' } });
    expect(onChange.mock.calls).toEqual([[12]]);
  });

  it('a canceled pointer cancels the drag: back to where it began, and no commit', () => {
    const onInput = vi.fn();
    const onChange = vi.fn();
    const onCancel = vi.fn();
    render(<Previewing onInput={onInput} onChange={onChange} onCancel={onCancel} />);
    press();
    slide(9);
    fireEvent.pointerCancel(range(), { pointerId: 1 });
    fireEvent.change(range(), { target: { value: '9' } });
    expect(onInput.mock.calls.map((c) => c[0])).toEqual([9, 5]);
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onChange).not.toHaveBeenCalled();
    press();
    slide(12);
    release();
    settle();
    expect(onChange.mock.calls).toEqual([[12]]);
  });

  it('commits nothing for a drag that ends where it began', () => {
    const onChange = vi.fn();
    render(<Previewing onChange={onChange} />);
    press();
    slide(8);
    slide(5);
    release();
    settle();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('commits nothing for a drag back to the step the thumb began on, when the value is off the grid', () => {
    const onChange = vi.fn();
    render(<InlineRange aria-label="Width" min={0} max={20} step={1} value={4.2} onValueChange={onChange} />);
    press();
    slide(6);
    slide(4);
    release();
    settle();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('a commit-only caller sees the drag, and the draft goes at the commit', () => {
    const onChange = vi.fn();
    render(<InlineRange aria-label="Width" min={0} max={20} value={5} onValueChange={onChange} />);
    press();
    slide(10);
    expect(range().style.getPropertyValue('--slider-fill')).toBe('50%');
    settle();
    expect(onChange.mock.calls).toEqual([[10]]);
    expect(range().style.getPropertyValue('--slider-fill')).toBe('25%');
  });

  it('keeps the Escape that cancels a drag from the dialog or popover around it', () => {
    const outer = vi.fn();
    const onWindow = vi.fn();
    const onCancel = vi.fn();
    render(
      <div onKeyDown={(e) => outer(e.key)}>
        <InlineRange aria-label="Width" min={0} max={20} value={5} onValueChange={() => {}} onValueCancel={onCancel} />
      </div>,
    );
    window.addEventListener('keydown', onWindow);
    press();
    slide(9);
    fireEvent.keyDown(range(), { key: 'Escape' });
    release();
    fireEvent.keyDown(range(), { key: 'Escape' });
    window.removeEventListener('keydown', onWindow);
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(outer.mock.calls).toEqual([['Escape']]);
    expect(onWindow).toHaveBeenCalledTimes(1);
  });

  it('commits nothing for a canceled drag whose change comes after its release', () => {
    const onChange = vi.fn();
    const onCancel = vi.fn();
    render(<Previewing onChange={onChange} onCancel={onCancel} />);
    press();
    slide(9);
    fireEvent.keyDown(range(), { key: 'Escape' });
    slide(12);
    release();
    fireEvent.change(range(), { target: { value: '12' } });
    expect(onChange).not.toHaveBeenCalled();
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('a drag canceled before it moved sends nothing as the browser drags on, and the next one works', () => {
    const onInput = vi.fn();
    const onChange = vi.fn();
    render(<Previewing onInput={onInput} onChange={onChange} />);
    press();
    fireEvent.keyDown(range(), { key: 'Escape' });
    slide(9);
    release();
    settle();
    expect(onInput).not.toHaveBeenCalled();
    press();
    slide(12);
    release();
    expect(onChange.mock.calls).toEqual([[12]]);
  });

  it('a pointer other than the one that pressed does not end the drag', () => {
    const onChange = vi.fn();
    const onCancel = vi.fn();
    render(<Previewing onChange={onChange} onCancel={onCancel} />);
    press();
    slide(9);
    fireEvent.pointerUp(document, { pointerId: 2 });
    fireEvent.pointerCancel(document, { pointerId: 2 });
    expect(onChange).not.toHaveBeenCalled();
    slide(11);
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(onCancel).toHaveBeenCalledTimes(1);
    release();
    settle();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('a drag whose pointer another element captures cancels and lets go', () => {
    const onInput = vi.fn();
    const onChange = vi.fn();
    const onCancel = vi.fn();
    render(<><Previewing onInput={onInput} onChange={onChange} onCancel={onCancel} /><div data-testid="overlay" /></>);
    press();
    slide(9);
    fireEvent.gotPointerCapture(screen.getByTestId('overlay'), { pointerId: 1 });
    fireEvent.lostPointerCapture(range(), { pointerId: 1 });
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onInput.mock.calls.at(-1)).toEqual([5]);
    fireEvent.pointerUp(document, { pointerId: 1 });
    fireEvent.change(range(), { target: { value: '9' } });
    const escape = fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(escape).toBe(true);
    expect(onChange).not.toHaveBeenCalled();
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  describe('in a closed shadow root', () => {
    const mountClosed = (nested: boolean) => {
      const outer = document.body.appendChild(document.createElement('div'));
      let root = outer.attachShadow({ mode: 'closed' });
      if (nested) root = root.appendChild(document.createElement('div')).attachShadow({ mode: 'closed' });
      const sibling = root.appendChild(document.createElement('button'));
      const container = root.appendChild(document.createElement('div'));
      const onCancel = vi.fn();
      const onChange = vi.fn();
      const view = render(<InlineRange aria-label="Width" min={0} max={20} value={5} onValueChange={onChange} onValueCancel={onCancel} />, { container });
      const input = container.querySelector('input')!;
      fireEvent.pointerDown(input, { pointerId: 1, button: 0 });
      fireEvent.input(input, { target: { value: '9' } });
      return { input, sibling, onCancel, onChange, done: () => { view.unmount(); outer.remove(); } };
    };

    it.each([false, true])('keeps a drag whose pointer the range itself captures (nested %s)', (nested) => {
      const r = mountClosed(nested);
      fireEvent.gotPointerCapture(r.input, { pointerId: 1 });
      expect(r.onCancel).not.toHaveBeenCalled();
      fireEvent.pointerUp(document, { pointerId: 1 });
      expect(r.onChange.mock.calls).toEqual([[9]]);
      r.done();
    });

    it.each([false, true])('cancels a drag whose pointer a sibling in the same root captures (nested %s)', (nested) => {
      const r = mountClosed(nested);
      fireEvent.gotPointerCapture(r.sibling, { pointerId: 1 });
      expect(r.onCancel).toHaveBeenCalledTimes(1);
      r.done();
    });

    it('cancels a drag whose pointer an element outside captures', () => {
      const r = mountClosed(false);
      const outside = document.body.appendChild(document.createElement('div'));
      fireEvent.gotPointerCapture(outside, { pointerId: 1 });
      expect(r.onCancel).toHaveBeenCalledTimes(1);
      outside.remove();
      r.done();
    });
  });

  it('a drag that loses its capture just before its release commits once, at the release', () => {
    const onChange = vi.fn();
    const onCancel = vi.fn();
    render(<Previewing onChange={onChange} onCancel={onCancel} />);
    press();
    slide(9);
    fireEvent.gotPointerCapture(range(), { pointerId: 1 });
    fireEvent.lostPointerCapture(range(), { pointerId: 1 });
    release();
    settle();
    expect(onChange.mock.calls).toEqual([[9]]);
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('a drag released after its capture is let go normally commits', () => {
    const onChange = vi.fn();
    const onCancel = vi.fn();
    render(<Previewing onChange={onChange} onCancel={onCancel} />);
    press();
    slide(9);
    release();
    fireEvent.lostPointerCapture(range(), { pointerId: 1 });
    settle();
    expect(onChange.mock.calls).toEqual([[9]]);
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('a drag in an iframe hears its release and Escape in the iframe', () => {
    const frame = document.body.appendChild(document.createElement('iframe'));
    const doc = frame.contentDocument!;
    const onChange = vi.fn();
    const onCancel = vi.fn();
    const { unmount } = render(<Previewing onChange={onChange} onCancel={onCancel} />, { container: doc.body.appendChild(doc.createElement('div')) });
    const input = doc.querySelector('input')!;
    fireEvent.pointerDown(input, { pointerId: 1, button: 0 });
    fireEvent.input(input, { target: { value: '9' } });
    fireEvent.keyDown(doc.body, { key: 'Escape' });
    expect(onCancel).toHaveBeenCalledTimes(1);
    fireEvent.pointerUp(doc.body, { pointerId: 1 });
    fireEvent.pointerDown(input, { pointerId: 1, button: 0 });
    fireEvent.input(input, { target: { value: '12' } });
    fireEvent.pointerUp(doc.body, { pointerId: 1 });
    expect(onChange.mock.calls).toEqual([[12]]);
    unmount();
    frame.remove();
  });

  it('a blur mid-drag leaves the drag to commit once, at its release', () => {
    const onChange = vi.fn();
    render(<Previewing onChange={onChange} />);
    press();
    slide(8);
    fireEvent.blur(range());
    slide(10);
    release();
    settle();
    expect(onChange.mock.calls).toEqual([[10]]);
  });

  it('keeps a drag open when a new forwarded ref replaces the old on the same input', () => {
    const onCancel = vi.fn();
    const onChange = vi.fn();
    const seen: (HTMLInputElement | null)[] = [];
    function Parent() {
      const [v, setV] = useState(5);
      return (
        <InlineRange
          ref={(el) => { seen.push(el); }}
          aria-label="Width" min={0} max={20} value={v}
          onValueInput={setV} onValueChange={onChange} onValueCancel={onCancel}
        />
      );
    }
    render(<Parent />);
    press();
    slide(7);
    slide(9);
    settle();
    release();
    expect(seen.length).toBeGreaterThan(1);
    expect(onCancel).not.toHaveBeenCalled();
    expect(onChange.mock.calls).toEqual([[9]]);
  });

  it('keeps the native handlers beside the value callbacks', () => {
    const native = vi.fn();
    const onChange = vi.fn();
    render(<InlineRange aria-label="Width" min={0} max={20} value={5} onChange={native} onValueChange={onChange} />);
    fireEvent.change(range(), { target: { value: '8' } });
    expect(native).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls).toEqual([[8]]);
  });

  it('a range given only native handlers draws its value through a drag', () => {
    render(<InlineRange aria-label="Width" min={0} max={20} value={5} onChange={() => {}} />);
    slide(10);
    expect(range().style.getPropertyValue('--slider-fill')).toBe('25%');
  });

  it('a held range reports no edit', () => {
    const onInput = vi.fn();
    const onChange = vi.fn();
    render(
      <Disabled reason="Locked">
        <InlineRange aria-label="Width" min={0} max={20} value={5} onValueInput={onInput} onValueChange={onChange} />
      </Disabled>,
    );
    slide(9);
    settle();
    expect(onInput).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
  });

  it.each([
    ['a release', () => { press(); slide(9); }, release],
    ['a blur', () => slide(9), () => fireEvent.blur(range())],
  ])('cancels, not commits, an edit the range is held during, ended by %s', (_, begin, end) => {
    const onChange = vi.fn();
    const onCancel = vi.fn();
    let hold: () => void = () => {};
    function Host() {
      const [held, setHeld] = useState(false);
      hold = () => setHeld(true);
      return <InlineRange aria-label="Width" min={0} max={20} value={5} readOnly={held} onValueChange={onChange} onValueCancel={onCancel} />;
    }
    render(<Host />);
    begin();
    act(() => hold());
    end();
    expect(onChange).not.toHaveBeenCalled();
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  describe('a callback that unmounts the range', () => {
    // Every listener added to the document or the window and not taken off again.
    const watchListeners = () => {
      const live = new Set<string>();
      const ids = new WeakMap<object, number>();
      let next = 0;
      const key = (target: string, type: string, fn: unknown, opts: unknown) => {
        if (!ids.has(fn as object)) ids.set(fn as object, next++);
        const capture = typeof opts === 'boolean' ? opts : !!(opts as { capture?: boolean } | undefined)?.capture;
        return `${target} ${type} ${ids.get(fn as object)} ${capture}`;
      };
      const spies = ([['document', document], ['window', window]] as const).flatMap(([name, target]) => {
        const add = target.addEventListener.bind(target);
        const remove = target.removeEventListener.bind(target);
        return [
          vi.spyOn(target, 'addEventListener').mockImplementation((type, fn, opts) => { live.add(key(name, type, fn, opts)); add(type, fn, opts); }),
          vi.spyOn(target, 'removeEventListener').mockImplementation((type, fn, opts) => { live.delete(key(name, type, fn, opts)); remove(type, fn, opts); }),
        ];
      });
      return { live, restore: () => spies.forEach((s) => s.mockRestore()) };
    };
    function Closing(props: { on: 'cancel' | 'change' }) {
      const [open, setOpen] = useState(true);
      const close = () => flushSync(() => setOpen(false));
      return open
        ? <InlineRange aria-label="Width" min={0} max={20} value={5} onValueInput={() => {}} onValueChange={props.on === 'change' ? close : () => {}} onValueCancel={props.on === 'cancel' ? close : () => {}} />
        : null;
    }

    it.each([
      // The press is over at the key's release: until then a listener swallows its repeats.
      ['onValueCancel, from Escape', 'cancel', () => { fireEvent.keyDown(range(), { key: 'Escape' }); fireEvent.keyUp(document.body, { key: 'Escape' }); }],
      ['onValueChange, at the release', 'change', release],
    ] as const)('from %s leaves no press, mark or document listener behind', (_, on, end) => {
      const watched = watchListeners();
      try {
        render(<Closing on={on} />);
        press();
        slide(9);
        const input = range();
        end();
        expect(screen.queryByLabelText('Width')).toBeNull();
        expect(pressedRangeIn(document.body)).toBeNull();
        expect(pressedRangeIn(input)).toBeNull();
        expect([...watched.live].filter((k) => /pointer|keydown|blur/.test(k))).toEqual([]);
      } finally {
        watched.restore();
      }
    });
  });

  describe('a press', () => {
    const inDialog = (node: React.ReactNode) => {
      const outer = vi.fn();
      render(<div onKeyDown={(e) => outer(e.key)}>{node}</div>);
      return outer;
    };
    function Holdable(props: { held: boolean; onInput?: (n: number) => void; onChange?: (n: number) => void; onCancel?: () => void }) {
      return (
        <InlineRange
          aria-label="Width" min={0} max={20} value={5} readOnly={props.held}
          onValueInput={props.onInput} onValueChange={props.onChange} onValueCancel={props.onCancel}
        />
      );
    }

    it('with the secondary button is not a drag: no mark, and Escape and the value keys go on', () => {
      const outer = inDialog(<InlineRange aria-label="Width" min={0} max={20} value={5} onValueChange={() => {}} />);
      fireEvent.pointerDown(range(), { pointerId: 1, button: 2 });
      expect(pressedRangeIn(document.body)).toBeNull();
      expect(fireEvent.keyDown(range(), { key: 'ArrowRight' })).toBe(true);
      fireEvent.keyDown(range(), { key: 'Escape' });
      expect(outer).toHaveBeenLastCalledWith('Escape');
    });

    it.each([
      ['a held range', <InlineRange key="held" aria-label="Width" min={0} max={20} value={5} readOnly onValueChange={() => {}} />],
      ['a range with no edit callbacks', <InlineRange key="plain" aria-label="Width" min={0} max={20} value={5} onChange={() => {}} />],
    ])('on %s leaves Escape to the dialog around it', (_, node) => {
      const outer = inDialog(node);
      press();
      fireEvent.keyDown(range(), { key: 'Escape' });
      expect(outer).toHaveBeenCalledWith('Escape');
      release();
    });

    it('on a held range edits nothing when the hold lifts before its release', () => {
      const onInput = vi.fn();
      const onChange = vi.fn();
      const { rerender } = render(<Holdable held onInput={onInput} onChange={onChange} />);
      press();
      expect(pressedRangeIn(document.body)).toBeNull();
      rerender(<Holdable held={false} onInput={onInput} onChange={onChange} />);
      slide(9);
      release();
      settle();
      expect(onInput).not.toHaveBeenCalled();
      expect(onChange).not.toHaveBeenCalled();
    });

    it('that the range is held under before it moves edits nothing after the hold lifts', () => {
      const onInput = vi.fn();
      const onChange = vi.fn();
      const { rerender } = render(<Holdable held={false} onInput={onInput} onChange={onChange} />);
      press();
      rerender(<Holdable held onInput={onInput} onChange={onChange} />);
      rerender(<Holdable held={false} onInput={onInput} onChange={onChange} />);
      slide(9);
      release();
      settle();
      expect(onInput).not.toHaveBeenCalled();
      expect(onChange).not.toHaveBeenCalled();
      press();
      slide(12);
      release();
      expect(onChange.mock.calls).toEqual([[12]]);
    });

    it('marks the range pressed again when a hold lifts before its release', () => {
      const { rerender } = render(<Holdable held={false} onChange={() => {}} />);
      press();
      expect(pressedRangeIn(document.body)).toBe(range());
      rerender(<Holdable held onChange={() => {}} />);
      expect(pressedRangeIn(document.body)).toBeNull();
      rerender(<Holdable held={false} onChange={() => {}} />);
      expect(pressedRangeIn(document.body)).toBe(range());
      expect(fireEvent.keyDown(range(), { key: 'ArrowRight' })).toBe(false);
      release();
      expect(pressedRangeIn(document.body)).toBeNull();
    });

    it('that began held is marked once the hold lifts, until its release', () => {
      const { rerender } = render(<Holdable held onChange={() => {}} />);
      press();
      expect(pressedRangeIn(document.body)).toBeNull();
      rerender(<Holdable held={false} onChange={() => {}} />);
      expect(pressedRangeIn(document.body)).toBe(range());
      release();
      expect(pressedRangeIn(document.body)).toBeNull();
    });

    it('with no edit callbacks that the range is held under reaches no native handler until its release', () => {
      const native = { onInput: vi.fn(), onChange: vi.fn() };
      const { rerender } = render(<InlineRange aria-label="Width" min={0} max={20} value={5} {...native} />);
      press();
      slide(7);
      expect(native.onInput).toHaveBeenCalledTimes(1);
      rerender(<InlineRange aria-label="Width" min={0} max={20} value={5} readOnly {...native} />);
      rerender(<InlineRange aria-label="Width" min={0} max={20} value={5} {...native} />);
      slide(9);
      release();
      fireEvent.change(range(), { target: { value: '9' } });
      expect(native.onInput).toHaveBeenCalledTimes(1);
      expect(native.onChange).toHaveBeenCalledTimes(1);
      press();
      slide(12);
      release();
      expect(native.onInput).toHaveBeenCalledTimes(2);
    });

    it('with no edit callbacks opens no edit from callbacks that arrive mid-press, and its native handlers hear it all', () => {
      const native = { onInput: vi.fn(), onChange: vi.fn() };
      const cb = { onValueInput: vi.fn(), onValueChange: vi.fn(), onValueCancel: vi.fn() };
      const { rerender } = render(<InlineRange aria-label="Width" min={0} max={20} value={5} {...native} />);
      press();
      rerender(<InlineRange aria-label="Width" min={0} max={20} value={5} {...native} {...cb} />);
      slide(9);
      release();
      fireEvent.change(range(), { target: { value: '9' } });
      expect(cb.onValueInput).not.toHaveBeenCalled();
      expect(cb.onValueChange).not.toHaveBeenCalled();
      expect(cb.onValueCancel).not.toHaveBeenCalled();
      expect(native.onInput).toHaveBeenCalledTimes(1);
      expect(native.onChange).toHaveBeenCalledTimes(2);
    });

    it('lost to a window blur lets the next value key step, and drops the pressed mark', () => {
      const onChange = vi.fn();
      const onCancel = vi.fn();
      render(<Previewing onChange={onChange} onCancel={onCancel} />);
      press();
      slide(9);
      fireEvent.blur(window);
      expect(onCancel).toHaveBeenCalledTimes(1);
      expect(pressedRangeIn(document.body)).toBeNull();
      slide(11);
      expect(fireEvent.keyDown(range(), { key: 'ArrowRight' })).toBe(true);
      fireEvent.input(range(), { target: { value: '6' } });
      settle();
      expect(onChange.mock.calls).toEqual([[6]]);
    });

    it('lost to a window blur gives way to a new touch with another pointer id', () => {
      const onInput = vi.fn();
      const onChange = vi.fn();
      const native = vi.fn();
      function Touch() {
        const [v, setV] = useState(5);
        return <InlineRange aria-label="Width" min={0} max={20} value={v} onInput={native} onValueInput={(n) => { onInput(n); setV(n); }} onValueChange={onChange} />;
      }
      render(<Touch />);
      fireEvent.pointerDown(range(), { pointerId: 3, pointerType: 'touch', isPrimary: true, button: 0 });
      slide(9);
      fireEvent.blur(window);
      onInput.mockClear();
      native.mockClear();
      fireEvent.pointerDown(range(), { pointerId: 4, pointerType: 'touch', isPrimary: true, button: 0 });
      expect(pressedRangeIn(document.body)).toBe(range());
      slide(12);
      expect(onInput.mock.calls).toEqual([[12]]);
      expect(native).toHaveBeenCalledTimes(1);
      fireEvent.pointerUp(document, { pointerId: 4 });
      settle();
      expect(onChange.mock.calls).toEqual([[12]]);
      expect(pressedRangeIn(document.body)).toBeNull();
    });

    it('lost to a window blur is not ended by a secondary press', () => {
      render(<Previewing onChange={() => {}} />);
      press();
      fireEvent.blur(window);
      fireEvent.pointerDown(range(), { pointerId: 2, button: 2 });
      expect(fireEvent.keyDown(range(), { key: 'ArrowRight' })).toBe(true);
    });

    it('known to be down refuses a second pointer', () => {
      const onInput = vi.fn();
      render(<Previewing onInput={onInput} onChange={() => {}} />);
      press();
      fireEvent.keyDown(range(), { key: 'Escape' });
      fireEvent.pointerDown(range(), { pointerId: 2, button: 0 });
      slide(9);
      expect(onInput).not.toHaveBeenCalled();
    });

    it('canceled by Escape refuses the value keys until its release', () => {
      render(<Previewing onChange={() => {}} />);
      press();
      fireEvent.keyDown(range(), { key: 'Escape' });
      expect(fireEvent.keyDown(range(), { key: 'ArrowRight' })).toBe(false);
      release();
      expect(fireEvent.keyDown(range(), { key: 'ArrowRight' })).toBe(true);
    });

    it('canceled by Escape reaches none of the native input handlers, through its release', () => {
      const native = { onInput: vi.fn(), onInputCapture: vi.fn(), onChange: vi.fn(), onChangeCapture: vi.fn() };
      render(<InlineRange aria-label="Width" min={0} max={20} value={5} {...native} onValueCancel={() => {}} />);
      press();
      slide(9);
      const before = Object.values(native).map((fn) => fn.mock.calls.length);
      fireEvent.keyDown(range(), { key: 'Escape' });
      slide(12);
      release();
      fireEvent.change(range(), { target: { value: '12' } });
      expect(Object.values(native).map((fn) => fn.mock.calls.length)).toEqual(before);
      fireEvent.input(range(), { target: { value: '7' } });
      expect(native.onInput).toHaveBeenCalledTimes(before[0] + 1);
    });
  });

  describe('an unset range', () => {
    const unset = (onChange: (n: number) => void, more: { unset?: boolean; value?: number } = {}) => render(
      <InlineRange aria-label="Width" min={0} max={20} value={more.value ?? 10} unset={more.unset ?? true} onValueChange={onChange} />,
    );
    // A click as a pointer's release makes it: `detail` counts it, where `click()` from script sends 0.
    const click = (on: Element = range()) => fireEvent.click(on, { detail: 1 });

    it('commits the drawn value at the click of a press that left the thumb where it was', () => {
      const onChange = vi.fn();
      unset(onChange);
      press();
      release();
      expect(onChange).not.toHaveBeenCalled();
      click();
      expect(onChange.mock.calls).toEqual([[10]]);
    });

    it('commits once for a tap whose input comes after its release', () => {
      const onChange = vi.fn();
      unset(onChange);
      press();
      release();
      slide(12);
      settle();
      click();
      expect(onChange.mock.calls).toEqual([[12]]);
    });

    it('commits nothing for a click with no press, or a range that is not unset', () => {
      const onChange = vi.fn();
      unset(onChange);
      click();
      expect(onChange).not.toHaveBeenCalled();
      cleanup();
      unset(onChange, { unset: false });
      press();
      release();
      click();
      expect(onChange).not.toHaveBeenCalled();
    });

    it('commits for the first value key that cannot move the thumb after a press was lost to a window blur', () => {
      const onChange = vi.fn();
      unset(onChange, { value: 0 });
      press();
      fireEvent.blur(window);
      fireEvent.keyDown(range(), { key: 'Home', code: 'Home' });
      fireEvent.keyUp(range(), { key: 'Home', code: 'Home' });
      expect(onChange.mock.calls).toEqual([[0]]);
    });

    it('commits the drawn value for a value key that cannot move the thumb', () => {
      const onChange = vi.fn();
      unset(onChange, { value: 0 });
      fireEvent.keyDown(range(), { key: 'Home' });
      fireEvent.keyUp(range(), { key: 'Home' });
      expect(onChange.mock.calls).toEqual([[0]]);
    });

    it('commits nothing at the click of a press its caller vetoed', () => {
      const onChange = vi.fn();
      render(<InlineRange aria-label="Width" min={0} max={20} value={10} unset onMouseDown={(e) => e.preventDefault()} onValueChange={onChange} />);
      press();
      fireEvent.mouseDown(range());
      release();
      click();
      cleanup();
      render(<InlineRange aria-label="Width" min={0} max={20} value={10} unset onPointerDown={(e) => e.preventDefault()} onValueChange={onChange} />);
      press();
      release();
      click();
      expect(onChange).not.toHaveBeenCalled();
    });

    it('commits nothing for a click that is not its release\'s', () => {
      const onChange = vi.fn();
      render(<><InlineRange aria-label="Width" min={0} max={20} value={10} unset onValueChange={onChange} /><button type="button">Other</button></>);
      press();
      release();
      // The release's click went to another element, so a later activation of the range is not its confirmation.
      click(screen.getByRole('button'));
      range().click();
      click();
      expect(onChange).not.toHaveBeenCalled();
      press();
      release();
      range().click();
      click();
      expect(onChange).not.toHaveBeenCalled();
    });

    it('commits nothing when the release\'s click lands on a label around the range', () => {
      const onChange = vi.fn();
      render(<label><span>Width label</span><InlineRange aria-label="Width" min={0} max={20} value={10} unset onValueChange={onChange} /></label>);
      press();
      release();
      click(screen.getByText('Width label'));
      expect(onChange).not.toHaveBeenCalled();
    });

    it('commits nothing at the click of a press a later key took over', () => {
      const onChange = vi.fn();
      unset(onChange);
      press();
      release();
      fireEvent.keyDown(range(), { key: 'Shift', code: 'ShiftLeft' });
      click();
      expect(onChange).not.toHaveBeenCalled();
    });

    it('waits for the keyup of the key that could not move the thumb', () => {
      const onChange = vi.fn();
      unset(onChange, { value: 0 });
      fireEvent.keyDown(range(), { key: 'Home', code: 'Home' });
      fireEvent.keyDown(range(), { key: 'Shift', code: 'ShiftLeft' });
      fireEvent.keyUp(range(), { key: 'Shift', code: 'ShiftLeft' });
      expect(onChange).not.toHaveBeenCalled();
      fireEvent.keyUp(range(), { key: 'Home', code: 'Home' });
      expect(onChange.mock.calls).toEqual([[0]]);
    });

    it('drops a key step whose key comes up after focus left', () => {
      const onChange = vi.fn();
      unset(onChange, { value: 0 });
      fireEvent.keyDown(range(), { key: 'Home', code: 'Home' });
      fireEvent.blur(range());
      fireEvent.keyUp(range(), { key: 'Shift', code: 'ShiftLeft' });
      fireEvent.keyUp(range(), { key: 'Home', code: 'Home' });
      expect(onChange).not.toHaveBeenCalled();
    });
  });
});

it('describes an unset thumb until it draws a draft', () => {
  render(<InlineRange aria-label="Width" value={0} unset onValueChange={vi.fn()} />);
  expect(range().getAttribute('aria-valuetext')).toBe('Not set');
  press();
  slide(40);
  expect(range().getAttribute('aria-valuetext')).toBeNull();
  release();
});

it.each([
  { bounds: { max: 50 }, input: 80, final: 50 },
  { bounds: { min: 50 }, input: 30, final: 50 },
  { bounds: { step: 20 }, input: 72, final: 80 },
])('commits on the current grid ($bounds)', ({ bounds, input, final }) => {
  const onValueChange = vi.fn();
  for (const preview of [false, true]) {
    function Control({ updated }: { updated: boolean }) {
      const [value, setValue] = useState(20);
      return <InlineRange aria-label="Width" value={value} onValueInput={preview ? setValue : undefined}
        onValueChange={onValueChange} {...(updated ? bounds : {})} />;
    }
    const view = render(<Control updated={false} />);
    press();
    slide(input);
    view.rerender(<Control updated />);
    release();
    view.unmount();
  }
  expect(onValueChange.mock.calls).toEqual([[final], [final]]);
});

it('drops a value key that crosses a hold', () => {
  const onValueChange = vi.fn();
  const control = (readOnly: boolean) => <InlineRange aria-label="Width" value={0} unset readOnly={readOnly} onValueChange={onValueChange} />;
  const view = render(control(false));
  fireEvent.keyDown(range(), { key: 'Home' });
  view.rerender(control(true));
  view.rerender(control(false));
  fireEvent.keyUp(range(), { key: 'Home' });
  expect(onValueChange).not.toHaveBeenCalled();
});

it('keeps the first value key pending when a second key is vetoed', () => {
  const onValueChange = vi.fn();
  render(<InlineRange aria-label="Width" value={0} unset onValueChange={onValueChange}
    onKeyDown={(e) => { if (e.key === 'ArrowLeft') e.preventDefault(); }} />);
  fireEvent.keyDown(range(), { key: 'Home' });
  fireEvent.keyDown(range(), { key: 'ArrowLeft' });
  fireEvent.keyUp(range(), { key: 'ArrowLeft' });
  fireEvent.keyUp(range(), { key: 'Home' });
  expect(onValueChange.mock.calls).toEqual([[0]]);
});

describe('events around the end of a slider press', () => {
  it('keeps release handlers silent when a hold lifts after the press', () => {
    const handlers = { onPointerUp: vi.fn(), onMouseUp: vi.fn(), onClick: vi.fn(), onClickCapture: vi.fn() };
    const draw = (readOnly: boolean) => <InlineRange aria-label="Width" value={0} readOnly={readOnly} {...handlers} />;
    const view = render(draw(true));
    press();
    view.rerender(draw(false));
    release();
    fireEvent.mouseUp(range());
    fireEvent.click(range(), { detail: 1 });
    for (const handler of Object.values(handlers)) expect(handler).not.toHaveBeenCalled();
  });

  it('drops a canceled tap’s first value events even after release', () => {
    const onInput = vi.fn();
    const onValueChange = vi.fn();
    render(<InlineRange aria-label="Width" value={0} onInput={onInput} onValueChange={onValueChange} />);
    fireEvent.pointerDown(range(), { pointerType: 'touch', pointerId: 1, button: 0 });
    fireEvent.keyDown(range(), { key: 'Escape' });
    release();
    slide(20);
    settle();
    expect(onInput).not.toHaveBeenCalled();
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('allows a standalone change after a plain press that did not move the thumb', () => {
    const onValueChange = vi.fn();
    const view = render(<InlineRange aria-label="Width" value={0} />);
    press();
    release();
    view.rerender(<InlineRange aria-label="Width" value={0} onValueChange={onValueChange} />);
    fireEvent.change(range(), { target: { value: '20' } });
    expect(onValueChange.mock.calls).toEqual([[20]]);
  });

  it('commits an unset drag once when change precedes the release click', () => {
    const onValueChange = vi.fn();
    render(<InlineRange aria-label="Width" value={0} unset onValueChange={onValueChange} />);
    press();
    slide(20);
    settle();
    release();
    fireEvent.click(range(), { detail: 1 });
    expect(onValueChange.mock.calls).toEqual([[20]]);
  });
});

describe('slider press eligibility', () => {
  it.each(['disabled', 'vetoed'])('leaves Escape available after a %s press', (reason) => {
    const outer = vi.fn();
    render(
      <fieldset disabled={reason === 'disabled'} onKeyDown={outer}>
        <InlineRange aria-label="Width" value={0} onValueChange={vi.fn()}
          onPointerDown={(e) => { if (reason === 'vetoed') e.preventDefault(); }} />
      </fieldset>,
    );
    press();
    fireEvent.keyDown(range(), { key: 'Escape' });
    expect(outer).toHaveBeenCalledTimes(1);
    release();
  });

  it('cancels when a fieldset becomes disabled and stays canceled if it re-enables before release', async () => {
    const onValueChange = vi.fn();
    const onValueCancel = vi.fn();
    const draw = (disabled: boolean) => (
      <fieldset disabled={disabled}>
        <InlineRange aria-label="Width" value={0} onValueChange={onValueChange} onValueCancel={onValueCancel} />
      </fieldset>
    );
    const view = render(draw(false));
    press();
    slide(20);
    await act(async () => { view.rerender(draw(true)); });
    expect(onValueCancel).toHaveBeenCalledTimes(1);
    view.rerender(draw(false));
    release();
    expect(onValueChange).not.toHaveBeenCalled();
  });
});
