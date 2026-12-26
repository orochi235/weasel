import { afterEach, describe, expect, it } from 'vitest';
import { act, render } from '@testing-library/react';
import { SegmentedBar } from './SegmentedBar';

afterEach(() => { delete (document as { elementFromPoint?: unknown }).elementFromPoint; });

type Key = 'a' | 'b' | 'c';

/** An 'each' bar over `on`, which its segments' changes and previews write to, as the app holding it would. */
function EachBar({ order, on, calls }: { order: readonly Key[]; on: Record<Key, boolean>; calls: string[] }) {
  return (
    <SegmentedBar
      mode="each"
      sweep
      aria-label="opts"
      items={order.map((v) => ({
        value: v,
        label: v,
        selected: on[v],
        onChange: (next: boolean) => { on[v] = next; },
        onInput: (next: boolean) => { calls.push(`${v}:${next}`); on[v] = next; },
      }))}
    />
  );
}

/** A 'multiple' bar holding `value`, each value it previews pushed onto `seen`. */
function MultipleBar({ order, value, seen }: { order: readonly Key[]; value: Key[]; seen: Key[][] }) {
  return <SegmentedBar mode="multiple" sweep aria-label="opts" items={order.map((v) => ({ value: v, label: v }))} value={value} onChange={() => {}} onInput={(next) => { seen.push(next); }} />;
}

/** A pointer driver over the first-drawn buttons, `x / 10` picking the button, and Escape. */
function driver(buttons: HTMLElement[]) {
  document.elementFromPoint = (x: number) => buttons[Math.floor(x / 10)] ?? null;
  const fire = (type: string, x: number, altKey = false): void => {
    act(() => {
      buttons[0]!.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, button: 0, buttons: 1, clientX: x, clientY: 5, altKey }));
    });
  };
  const escape = (): void => { act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); }); };
  return { fire, escape };
}

describe('canceling a sweep after a reorder', () => {
  it('in each mode puts back only what the sweep changed, keeping a change the app made meanwhile', () => {
    const calls: string[] = [];
    const on = { a: false, b: false, c: false };
    const utils = render(<EachBar order={['a', 'b', 'c']} on={on} calls={calls} />);
    const { fire, escape } = driver(utils.getAllByRole('button'));
    fire('pointerdown', 5);
    fire('pointermove', 9);
    expect(calls).toEqual(['a:true']);
    on.c = true;
    utils.rerender(<EachBar order={['c', 'b', 'a']} on={on} calls={calls} />);
    escape();
    expect(calls).toEqual(['a:true', 'a:false']);
    expect(on).toEqual({ a: false, b: false, c: true });
  });

  it('after an Alt-sweep puts back the segments it turned off as well as on, and leaves the app\'s change', () => {
    const calls: string[] = [];
    const on = { a: false, b: true, c: false };
    const utils = render(<EachBar order={['a', 'b', 'c']} on={on} calls={calls} />);
    const { fire, escape } = driver(utils.getAllByRole('button'));
    fire('pointerdown', 5, true);
    fire('pointermove', 9, true);
    expect(calls).toEqual(['a:true', 'b:false']);
    on.c = true;
    utils.rerender(<EachBar order={['c', 'b', 'a']} on={on} calls={calls} />);
    escape();
    expect(calls.slice(2).sort()).toEqual(['a:false', 'b:true']);
    expect(on).toEqual({ a: false, b: true, c: true });
  });

  it('in multiple mode keeps a value the app turned on meanwhile', () => {
    const seen: Key[][] = [];
    const utils = render(<MultipleBar order={['a', 'b', 'c']} value={[]} seen={seen} />);
    const { fire, escape } = driver(utils.getAllByRole('button'));
    fire('pointerdown', 5);
    fire('pointermove', 9);
    expect(seen).toEqual([['a']]);
    utils.rerender(<MultipleBar order={['c', 'b', 'a']} value={['a', 'c']} seen={seen} />);
    escape();
    expect(seen.at(-1)).toEqual(['c']);
  });

  it('in multiple mode commits a drawn sweep over the value the app holds by then', () => {
    const seen: Key[][] = [];
    const Commit = ({ order, value }: { order: readonly Key[]; value: Key[] }) => (
      <SegmentedBar mode="multiple" sweep aria-label="opts" items={order.map((v) => ({ value: v, label: v }))} value={value} onChange={(next) => { seen.push(next); }} />
    );
    const utils = render(<Commit order={['a', 'b', 'c']} value={[]} />);
    const { fire } = driver(utils.getAllByRole('button'));
    fire('pointerdown', 5);
    fire('pointermove', 9);
    expect(seen).toEqual([]);
    utils.rerender(<Commit order={['c', 'b', 'a']} value={['c']} />);
    fire('pointerup', 9);
    expect(seen).toEqual([['c', 'a']]);
  });
});
