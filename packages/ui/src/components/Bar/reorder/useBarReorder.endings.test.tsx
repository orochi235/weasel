/** Every way a Cmd-drag that reorders a bar ends, and which presses it leaves alone. */
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useRef, type ReactNode } from 'react';
import { isApplePlatform } from '@weasel-js/gestures';
import { useControlDrags } from '@weasel-js/routing/react';
import { Bar, type BarProps } from '../Bar';
import { BAR_ROOT, BAR_UNIT } from './barOrder';

// jsdom lays nothing out: every marked unit is 40 px wide, side by side along x in document order.
const realRect = Element.prototype.getBoundingClientRect;
beforeAll(() => {
  Element.prototype.getBoundingClientRect = function box(this: Element) {
    const i = Array.from(this.ownerDocument.querySelectorAll('[data-bar-unit]')).indexOf(this);
    const [left, width] = i < 0 ? [0, 0] : [i * 40, 40];
    return { x: left, y: 0, left, top: 0, right: left + width, bottom: 20, width, height: 20, toJSON: () => {} } as DOMRect;
  };
});
afterAll(() => { Element.prototype.getBoundingClientRect = realRect; });
afterEach(cleanup);

const MOD = isApplePlatform() ? { metaKey: true } : { ctrlKey: true };
const at = (clientX: number, buttons = 1) => ({ pointerId: 1, pointerType: 'mouse', button: 0, buttons, clientX, clientY: 10, ...MOD });
const unit = (key: string, node: ReactNode = key) => <span key={key} data-testid={key}>{node}</span>;

function setup({ keys = ['a', 'b', 'c'], ...props }: Partial<BarProps> & { keys?: string[] } = {}) {
  const onReorder = vi.fn<NonNullable<BarProps['onReorder']>>();
  const bar = (shown: string[]) => <Bar label="T" onReorder={onReorder} {...props}>{shown.map((key) => unit(key))}</Bar>;
  const view = render(bar(keys));
  return { onReorder, unmount: view.unmount, draw: (shown: string[]) => { view.rerender(bar(shown)); } };
}

const el = (key: string) => screen.getByTestId(key);
const move = (x: number) => fireEvent.pointerMove(document, at(x));
const release = (x: number) => fireEvent.pointerUp(document, at(x, 0));
const marks = () => document.querySelectorAll('[data-bar-dragging], [data-bar-drop]').length;
const MOVED = [[{ '': ['b', 'c', 'a'] }]];

describe('a Cmd-drag of a bar\'s unit', () => {
  it('reorders once at its release and swallows its click', () => {
    const { onReorder } = setup();
    fireEvent.pointerDown(el('a'), at(20));
    move(40);
    move(110);
    expect(marks()).toBe(2);
    release(110);
    const click = vi.fn();
    el('a').addEventListener('click', click);
    fireEvent.click(el('a'));
    expect([click.mock.calls.length, marks()]).toEqual([0, 0]);
    expect(onReorder.mock.calls).toEqual(MOVED);
  });

  it('lands where it is let go, though no move reached there first', () => {
    for (const moves of [[], [40]]) {
      const { onReorder, unmount } = setup();
      fireEvent.pointerDown(el('a'), at(20));
      for (const x of moves) move(x);
      release(110);
      expect(onReorder.mock.calls).toEqual(MOVED);
      unmount();
    }
  });

  it('let go in place reorders nothing and leaves the click', () => {
    const { onReorder } = setup();
    const click = vi.fn();
    el('a').addEventListener('click', click);
    fireEvent.pointerDown(el('a'), at(20));
    release(22);
    fireEvent.click(el('a'));
    expect([click.mock.calls.length, onReorder.mock.calls.length]).toEqual([1, 0]);
  });

  it.each<[string, (unmount: () => void) => void]>([
    ['Escape', () => { fireEvent.keyDown(document.body, { key: 'Escape' }); }],
    ['a window blur', () => { fireEvent.blur(window); }],
    ['a lost pointer', () => { fireEvent.pointerCancel(document, { pointerId: 1 }); }],
    ['a new press of the same pointer', () => { fireEvent.pointerDown(document.body, { ...at(0), metaKey: false, ctrlKey: false }); }],
    ['an unmount', (unmount) => { unmount(); }],
  ])('reorders nothing on %s, then or later, and clears its marks', (_, interrupt) => {
    const { onReorder, unmount } = setup();
    fireEvent.pointerDown(el('a'), at(20));
    move(110);
    interrupt(unmount);
    expect(marks()).toBe(0);
    move(100);
    release(110);
    expect(onReorder).not.toHaveBeenCalled();
  });

  it('never starts from a release the page did not see, wherever the pointer comes back', () => {
    const { onReorder } = setup();
    fireEvent.pointerDown(el('a'), at(20));
    fireEvent.pointerMove(document, at(110, 0));
    expect([marks(), onReorder.mock.calls.length]).toEqual([0, 0]);
  });

  it('lands where it was last marked for a release the page did not see', () => {
    const { onReorder } = setup();
    fireEvent.pointerDown(el('a'), at(20));
    move(110);
    fireEvent.pointerMove(document, at(10, 0));
    expect(onReorder.mock.calls).toEqual(MOVED);
  });

  it('belongs to the finger that began it', () => {
    const { onReorder } = setup();
    fireEvent.pointerDown(el('a'), at(20));
    move(40);
    fireEvent.pointerDown(el('c'), { ...at(100), pointerId: 2 });
    fireEvent.pointerMove(document, { ...at(10), pointerId: 2 });
    fireEvent.pointerUp(document, { ...at(10, 0), pointerId: 2 });
    expect(onReorder).not.toHaveBeenCalled();
    move(110);
    release(110);
    expect(onReorder.mock.calls).toEqual(MOVED);
  });

  it.each(['a', 'b'])('uses the rendered units when %s disappears before release', (removed) => {
    const { onReorder, draw } = setup();
    fireEvent.pointerDown(el('a'), at(20));
    move(110);
    draw(['a', 'b', 'c'].filter((key) => key !== removed));
    release(110);
    expect(onReorder.mock.calls).toEqual(removed === 'a' ? [] : [[{ '': ['c', 'a'] }]]);
  });

  it.each(['disabled', 'readOnly'] as const)('ends at once, marks and all, as the bar turns %s', (held) => {
    const onReorder = vi.fn();
    const bar = (on: boolean) => <Bar label="T" onReorder={onReorder} {...{ [held]: on }}>{['a', 'b', 'c'].map((key) => unit(key))}</Bar>;
    const { rerender } = render(bar(false));
    fireEvent.pointerDown(el('a'), at(20));
    move(110);
    expect(marks()).toBe(2);
    rerender(bar(true));
    expect(marks()).toBe(0);
    rerender(bar(false));
    release(110);
    expect(onReorder).not.toHaveBeenCalled();
  });

  it('outlives the element it began on', () => {
    const { onReorder, draw } = setup();
    fireEvent.pointerDown(el('a'), at(20));
    move(110);
    draw(['b', 'c']);
    draw(['a', 'b', 'c']);
    release(110);
    expect(onReorder.mock.calls).toEqual(MOVED);
  });
});

/** A control in the bar with a drag of its own, logging where it goes. */
function Knob({ heard }: { heard: number[] }) {
  const ref = useRef<HTMLDivElement>(null);
  useControlDrags(ref, [{ id: 'knob', label: 'Knob', opens: 'press', begin: () => ({ move: (to) => { heard.push(to.x); }, end: () => {} }) }]);
  return <div ref={ref} data-testid="knob" />;
}

it('a Cmd-drag from a control with a drag of its own moves the unit and not the control', () => {
  const heard: number[] = [];
  const onReorder = vi.fn();
  render(<Bar label="T" onReorder={onReorder}>{[unit('a', <Knob heard={heard} />), unit('b'), unit('c')]}</Bar>);
  fireEvent.pointerDown(el('knob'), at(20));
  move(110);
  release(110);
  expect(onReorder.mock.calls).toEqual(MOVED);
  expect(heard).toEqual([]);
});

describe('a press the reorder leaves alone', () => {
  it('a drag without Cmd is the pressed control\'s own', () => {
    const heard: number[] = [];
    const onReorder = vi.fn();
    render(<Bar label="T" onReorder={onReorder}>{[unit('a', <Knob heard={heard} />), unit('b'), unit('c')]}</Bar>);
    const plain = { metaKey: false, ctrlKey: false };
    fireEvent.pointerDown(el('knob'), { ...at(20), ...plain });
    fireEvent.pointerMove(document, { ...at(110), ...plain });
    fireEvent.pointerUp(document, { ...at(110, 0), ...plain });
    expect(heard).toEqual([110]);
    expect(onReorder).not.toHaveBeenCalled();
  });

  it('a Cmd-drag in a bar nested in a unit, one that reorders its own, is that bar\'s', () => {
    const outer = vi.fn();
    const inner = vi.fn();
    render(
      <Bar label="Outer" onReorder={outer}>
        {[unit('a', <Bar label="Inner" onReorder={inner}>{[unit('x'), unit('y')]}</Bar>), unit('b')]}
      </Bar>,
    );
    expect(document.querySelectorAll(`[${BAR_ROOT}]`)).toHaveLength(2);
    const units = Array.from(document.querySelectorAll(`[${BAR_UNIT}]`)).map((u) => u.getAttribute(BAR_UNIT));
    const middle = (key: string) => units.indexOf(key) * 40 + 20;
    fireEvent.pointerDown(el('x'), at(middle('x')));
    move(middle('y') + 10);
    release(middle('y') + 10);
    expect(outer).not.toHaveBeenCalled();
    expect(inner.mock.calls).toEqual([[{ '': ['y', 'x'] }]]);
  });
});
