import { afterEach, describe, expect, it } from 'vitest';
import { act, render } from '@testing-library/react';
import { useState } from 'react';
import { SegmentedBar } from './SegmentedBar';

afterEach(() => { delete (document as { elementFromPoint?: unknown }).elementFromPoint; });

type Key = 'a' | 'b' | 'c';

function Bar({ order, calls }: { order: readonly Key[]; calls: string[] }) {
  const [on, setOn] = useState<Record<Key, boolean>>({ a: false, b: true, c: false });
  return (
    <SegmentedBar
      mode="each"
      sweep
      aria-label="opts"
      items={order.map((v) => ({
        value: v,
        label: v,
        selected: on[v],
        onChange: (next: boolean) => { setOn((o) => ({ ...o, [v]: next })); },
        // Each step is previewed here, so a test reads every one as it lands.
        onInput: (next: boolean) => { calls.push(`${v}:${next}`); setOn((o) => ({ ...o, [v]: next })); },
      }))}
    />
  );
}

/** Renders the bar and returns a pointer driver over its first-drawn buttons, `x / 10` picking the button. */
function setup(calls: string[]) {
  const utils = render(<Bar order={['a', 'b', 'c']} calls={calls} />);
  const buttons = utils.getAllByRole('button');
  document.elementFromPoint = (x: number) => buttons[Math.floor(x / 10)] ?? null;
  const fire = (type: string, x: number, altKey = false): void => {
    act(() => {
      buttons[0]!.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, button: 0, buttons: 1, clientX: x, clientY: 5, altKey }));
    });
  };
  const pressEscape = (): void => { act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); }); };
  return { utils, fire, pressEscape };
}

describe('SegmentedBar each-mode sweep over items that change mid-drag', () => {
  it('puts each swept segment back by its value on Escape after a reorder', () => {
    const calls: string[] = [];
    const { utils, fire, pressEscape } = setup(calls);
    fire('pointerdown', 5);
    fire('pointermove', 25);
    expect(calls).toEqual(['a:true', 'c:true']);
    utils.rerender(<Bar order={['c', 'a', 'b']} calls={calls} />);
    pressEscape();
    expect(calls).toEqual(['a:true', 'c:true', 'a:false', 'c:false']);
  });

  it("restores no removed segment's state onto the segment that takes its place", () => {
    const calls: string[] = [];
    const { utils, fire, pressEscape } = setup(calls);
    fire('pointerdown', 5);
    fire('pointermove', 25);
    expect(calls).toEqual(['a:true', 'c:true']);
    // a is gone, so b, which was on, takes its place: a's state (off) must not land on it.
    utils.rerender(<Bar order={['b', 'c']} calls={calls} />);
    pressEscape();
    expect(calls).toEqual(['a:true', 'c:true', 'c:false']);
  });

  it('reaches nothing more once an item is removed, and puts back what it changed', () => {
    const calls: string[] = [];
    const { utils, fire, pressEscape } = setup(calls);
    fire('pointerdown', 5, true);
    fire('pointermove', 9, true);
    expect(calls).toEqual(['a:true', 'b:false']);
    utils.rerender(<Bar order={['a', 'b']} calls={calls} />);
    expect(() => fire('pointermove', 15, true)).not.toThrow();
    expect(calls).toEqual(['a:true', 'b:false']);
    pressEscape();
    expect(calls).toEqual(['a:true', 'b:false', 'a:false', 'b:true']);
  });

  it('reaches nothing more after a reorder, even once the items move back to the order pressed', () => {
    const calls: string[] = [];
    const { utils, fire } = setup(calls);
    fire('pointerdown', 5);
    fire('pointermove', 9);
    expect(calls).toEqual(['a:true']);
    utils.rerender(<Bar order={['a', 'c', 'b']} calls={calls} />);
    utils.rerender(<Bar order={['a', 'b', 'c']} calls={calls} />);
    fire('pointermove', 25);
    expect(calls).toEqual(['a:true']);
  });
});
