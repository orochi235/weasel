import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState, type ReactNode } from 'react';
import { arcShape } from '@weasel-js/geom';
import type { PrefOrder } from '@weasel-js/prefs';
import { Along } from '../Along';
import { Bar } from './Bar';

// jsdom lays nothing out: a separator is 1 px, every other item 40, the More button 20, and a straight bar 145 px of
// room, which holds three items and the button.
const realRect = Element.prototype.getBoundingClientRect;
const real = ['offsetWidth', 'clientWidth'].map((k) => [k, k === 'offsetWidth' ? HTMLElement.prototype : Element.prototype] as const)
  .map(([k, proto]) => [k, proto, Object.getOwnPropertyDescriptor(proto, k)!] as const);
const widthOf = (el: Element): number => {
  if (el.getAttribute('role') === 'separator') return 1;
  return el.matches('[data-bar-item]') ? 40 : el.matches('[data-bar-more]') ? 20 : 145;
};
beforeAll(() => {
  Element.prototype.getBoundingClientRect = function box(this: Element) {
    const width = widthOf(this);
    return { x: 0, y: 0, left: 0, top: 0, right: width, bottom: 20, width, height: 20, toJSON: () => {} } as DOMRect;
  };
  for (const [k, proto] of real) Object.defineProperty(proto, k, { configurable: true, get(this: Element) { return widthOf(this); } });
});
afterAll(() => {
  Element.prototype.getBoundingClientRect = realRect;
  for (const [k, proto, d] of real) Object.defineProperty(proto, k, d);
});
afterEach(cleanup);

const button = (name: string) => screen.getByRole('button', { name });
const item = (id: string) => <Bar.Item key={id} id={id} in={id.includes('.') ? 'g' : ''}><button type="button">{id}</button></Bar.Item>;

/** `a`, then a group of three the line cuts, in a bar that keeps the order it is told of; `drops` leaves `a` out of it. */
function Held({ drops = false, divided = false }: { drops?: boolean; divided?: boolean }) {
  const [order, setOrder] = useState<PrefOrder>();
  const ids = ['a', 'g.p', 'g.q', 'g.r'].filter((id) => !(drops && order && id === 'a'));
  return <Bar label="Tools" overflow="menu" divided={divided} order={order} onReorder={setOrder}>{ids.map(item)}</Bar>;
}

const arc = (bar: ReactNode) => <Along shape={arcShape({ center: { x: 100, y: 100 }, radius: 90, start: 315, end: 45 })}>{bar}</Along>;

describe('Alt+Right on a control past a group the line cuts', () => {
  it.each([
    ['on a straight bar', <Held key="s" />],
    ['on a divided bar, whose new dividers are measured first', <Held key="d" divided />],
    ['on a curved bar', arc(<Held />)],
  ])('moves focus to the More button that now holds it, %s', (_, bar) => {
    render(bar);
    button('a').focus();
    fireEvent.keyDown(button('a'), { key: 'ArrowRight', altKey: true });
    expect(screen.queryByRole('button', { name: 'a' })).toBeNull();
    expect(button('More')).toHaveFocus();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('leaves focus alone when the host takes the control out', () => {
    render(<Held drops />);
    button('a').focus();
    fireEvent.keyDown(button('a'), { key: 'ArrowRight', altKey: true });
    expect(document.body).toHaveFocus();
  });
});

describe('Alt+Shift+Right on a group holding a disabled control', () => {
  /** A group of Undo, disabled, Redo and Clear, then `x`, on a divided bar whose moved group is measured afresh. */
  function Grouped() {
    const [order, setOrder] = useState<PrefOrder>();
    const cells = {
      g: (
        <Bar.Group key="g" aria-label="Edit">
          <button type="button" disabled>Undo</button>
          <button type="button">Redo</button>
          <button type="button">Clear</button>
        </Bar.Group>
      ),
      x: <button key="x" type="button">x</button>,
    };
    const keys = order?.[''] ?? ['g', 'x'];
    return <Bar label="Tools" overflow="menu" divided order={order} onReorder={setOrder}>{keys.map((key) => cells[key as 'g' | 'x'])}</Bar>;
  }

  it('leaves focus on the control that had it, counting the same controls on both sides of the move', () => {
    render(<Grouped />);
    button('Redo').focus();
    fireEvent.keyDown(button('Redo'), { key: 'ArrowRight', altKey: true, shiftKey: true });
    expect(button('Redo')).toHaveFocus();
  });
});

describe('a reorder among cells some of which are folded into More', () => {
  it('announces a move that folds the moved control into More, counting the folded cells', () => {
    render(<Held />);
    button('a').focus();
    fireEvent.keyDown(button('a'), { key: 'ArrowRight', altKey: true });
    expect(document.querySelector('[data-bar-announce]')!.textContent).toBe('a, 2 of 2');
  });

  it('keeps the folded cells in their places when the bar is given no keysOf', () => {
    const onReorder = vi.fn();
    const keys = ['E', 'D', 'C', 'B', 'A'];
    render(
      <Bar label="Tools" overflow="menu" order={{ '': keys }} onReorder={onReorder}>
        {['A', 'B', 'C', 'D', 'E'].map((key) => <button key={key} type="button">{key}</button>)}
      </Bar>,
    );
    expect(screen.queryByRole('button', { name: 'A' })).toBeNull();
    button('E').focus();
    fireEvent.keyDown(button('E'), { key: 'ArrowRight', altKey: true });
    expect(onReorder).toHaveBeenLastCalledWith({ '': ['D', 'E', 'C', 'B', 'A'] });
  });

  it.each([['straight', (bar: ReactNode) => bar], ['curved', arc]])('moves the last cell on a %s line past the first one folded, and focus to More', (_, on) => {
    const onReorder = vi.fn();
    function Four() {
      const [order, setOrder] = useState<PrefOrder>();
      return (
        <Bar label="Tools" overflow="menu" order={order} onReorder={(next) => { onReorder(next); setOrder(next); }}>
          {['a', 'b', 'c', 'd'].map((key) => <button key={key} type="button">{key}</button>)}
        </Bar>
      );
    }
    render(on(<Four />));
    const shown = screen.getAllByRole('button').map((b) => b.textContent).filter(Boolean);
    const order = ['a', 'b', 'c', 'd'];
    const at = shown.length - 1;
    expect(at).toBeLessThan(3);
    button(order[at]!).focus();
    fireEvent.keyDown(button(order[at]!), { key: 'ArrowRight', altKey: true });
    [order[at], order[at + 1]] = [order[at + 1]!, order[at]!];
    expect(onReorder).toHaveBeenLastCalledWith({ '': order });
    expect(button('More')).toHaveFocus();
  });

  it("marks no keyed child its container's keysOf leaves out, which never moves", () => {
    render(
      <Bar label="Tools" onReorder={() => {}} keysOf={() => ['a', 'b']}>
        <button key="a" type="button">a</button>
        <button key="b" type="button">b</button>
        <button key="help" type="button">help</button>
      </Bar>,
    );
    expect(button('a').closest('[data-bar-unit]')).not.toBeNull();
    expect(button('help').closest('[data-bar-unit]')).toBeNull();
  });
});
