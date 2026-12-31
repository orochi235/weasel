import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { ActionsProvider } from '@weasel-js/routing/react';
import type { Action } from '@weasel-js/routing';
import type { PrefGroup, PrefLeaf } from '@weasel-js/prefs';
import { PrefsBar } from '../../PrefsBar/PrefsBar';
import { Bar } from '../Bar';
import { movedOrder } from './barOrder';
import { RegisterAction } from '@weasel-js/routing/testing/registerAction';

afterEach(cleanup);

const act = (name: string): PrefLeaf => ({ kind: 'action', name, description: '', default: undefined, action: `x.${name}` }) as PrefLeaf;

const schema: PrefGroup = {
  name: 'Tools',
  children: {
    a: act('A'),
    b: act('B'),
    g: { name: 'G', as: 'section', children: { p: act('P'), q: act('Q') } },
    arrange: { kind: 'actions', name: 'Arrange', description: '', default: undefined, group: 'arrange' } as PrefLeaf,
  },
};

const names = (): (string | null)[] => screen.getAllByRole('button').map((b) => b.getAttribute('aria-label'));

const reg = (id: string): Action => ({ id, label: id, group: 'arrange', invoker: { timing: 'immediate', run: () => {} } });

const withActions = (node: ReactNode) => (
  <ActionsProvider>
    <RegisterAction action={reg('front')} />
    <RegisterAction action={reg('back')} />
    {node}
  </ActionsProvider>
);

describe('Bar order', () => {
  it('draws cells in the stored order', () => {
    render(<PrefsBar schema={schema} order={{ '': ['b', 'a', 'g', 'arrange'], g: ['q', 'p'] }} />);
    expect(names().slice(0, 4)).toEqual(['B', 'A', 'Q', 'P']);
  });

  it('moves a section past the units on either side of it in the section holding it', () => {
    const text: PrefGroup = {
      name: 'Tools',
      children: { text: { name: 'Text', as: 'section', children: { size: act('Size'), spacing: { name: 'Spacing', as: 'section', children: { gap: act('Gap') } }, weight: act('Weight') } } },
    };
    render(<PrefsBar schema={text} order={{ text: ['spacing', 'size', 'weight'] }} label="Tools" />);
    expect([...screen.getByRole('toolbar').children].map((el) => el.querySelector('button')?.getAttribute('aria-label') ?? '|')).toEqual(['Gap', '|', 'Size', 'Weight']);
  });

  it('marks each cell with its key and its container when onReorder is given', () => {
    const { container } = render(withActions(<PrefsBar schema={schema} onReorder={() => {}} />));
    const marks = [...container.querySelectorAll('[data-bar-unit]')].map((el) => [el.getAttribute('data-bar-in'), el.getAttribute('data-bar-unit')]);
    expect(marks).toEqual([['', 'a'], ['', 'b'], ['g', 'p'], ['g', 'q'], ['', 'arrange'], ['arrange', 'front'], ['arrange', 'back']]);
  });

  it('marks an actions run button by its wrapper, leaving the button bare', () => {
    const { container } = render(withActions(<PrefsBar schema={schema} onReorder={() => {}} />));
    const wrapper = container.querySelector('[data-bar-in="arrange"][data-bar-unit="front"]')!;
    expect(wrapper.tagName).toBe('SPAN');
    expect(wrapper.querySelector('button')).not.toHaveAttribute('data-bar-unit');
  });

  it('draws an actions run in its stored order', () => {
    render(withActions(<PrefsBar schema={schema} order={{ arrange: ['back', 'front'] }} />));
    expect(names().slice(-2)).toEqual(['back', 'front']);
  });

  it('marks nothing without onReorder', () => {
    const { container } = render(withActions(<PrefsBar schema={schema} order={{ '': ['b', 'a'] }} />));
    expect(container.querySelector('[data-bar-unit]')).toBeNull();
    expect(container.querySelector('[data-bar-in]')).toBeNull();
  });
});

describe('movedOrder', () => {
  const order = { g: ['p', 'q', 'r'] };
  it('moves an entry down to a gap counted before it is taken out', () => {
    expect(movedOrder(order, 'g', ['p', 'q', 'r'], 0, 3)).toEqual({ g: ['q', 'r', 'p'] });
    expect(movedOrder(order, 'g', ['p', 'q', 'r'], 0, 2)).toEqual({ g: ['q', 'p', 'r'] });
  });
  it('moves an entry up', () => {
    expect(movedOrder(order, 'g', ['p', 'q', 'r'], 2, 0)).toEqual({ g: ['r', 'p', 'q'] });
  });
  it('leaves the order as it was for an index out of range', () => {
    expect(movedOrder(order, 'g', ['p', 'q', 'r'], 3, 0)).toBe(order);
    expect(movedOrder(order, 'g', ['p', 'q', 'r'], 0, 4)).toBe(order);
    expect(movedOrder(order, 'g', ['p', 'q', 'r'], -1, 0)).toBe(order);
  });
  it('sets a container with no prior entry, leaving the rest', () => {
    expect(movedOrder(order, 'h', ['x', 'y'], 1, 0)).toEqual({ g: ['p', 'q', 'r'], h: ['y', 'x'] });
  });
});

describe('a raw Bar given an order', () => {
  const key = (k: string) => <button key={k} type="button" aria-label={k} />;

  it('draws its keyed children in it, leaving the rest where they are', () => {
    render(<Bar order={{ '': ['c', 'gone', 'a'] }}>{key('a')}<button type="button" aria-label="loose" />{key('b')}{key('c')}</Bar>);
    // `b` is not listed, so it keeps its place among the keyed ones, as an unlisted setting does.
    expect(names()).toEqual(['c', 'loose', 'b', 'a']);
  });

  it('moves a group whole, its spacer and dividers with it', () => {
    const { container } = render(
      <Bar order={{ '': ['g', 'a', 'b'] }}>{key('a')}{key('b')}<Bar.Group key="g">{key('p')}{key('q')}</Bar.Group></Bar>,
    );
    expect(names()).toEqual(['p', 'q', 'a', 'b']);
    expect(Array.from(container.firstElementChild!.children, (el) => el.getAttribute('role'))).toEqual([null, 'separator', null, null]);
  });

  it('orders the items of a container among themselves, and the container among its siblings', () => {
    const at = (id: string, container: string) => <Bar.Item key={id} id={id} in={container}><button type="button" aria-label={id} /></Bar.Item>;
    render(<Bar order={{ '': ['b', 'g'], g: ['q', 'p'] }}>{at('g.p', 'g')}{at('g.q', 'g')}{at('b', '')}<Bar.Item id="fixed"><button type="button" aria-label="fixed" /></Bar.Item></Bar>);
    expect(names()).toEqual(['b', 'g.q', 'g.p', 'fixed']);
  });

  it('starts a move from the order it shows, children it does not draw included', () => {
    const onReorder = vi.fn();
    render(<Bar order={{ '': ['c', 'b', 'a'] }} keysOf={() => ['a', 'b', 'c']} onReorder={onReorder}>{key('a')}{key('c')}</Bar>);
    expect(names()).toEqual(['c', 'a']);
    fireEvent.keyDown(screen.getByRole('button', { name: 'c' }), { key: 'ArrowRight', altKey: true });
    expect(onReorder).toHaveBeenCalledWith({ '': ['b', 'a', 'c'] });
  });

  it('starts a first move from its children as drawn, whatever order keysOf lists them in', () => {
    const onReorder = vi.fn();
    render(<Bar keysOf={() => ['a', 'hidden', 'b', 'c']} onReorder={onReorder}>{key('c')}{key('b')}{key('a')}</Bar>);
    fireEvent.keyDown(screen.getByRole('button', { name: 'c' }), { key: 'ArrowRight', altKey: true });
    expect(onReorder).toHaveBeenCalledWith({ '': ['hidden', 'b', 'c', 'a'] });
  });
});

it('a PrefsBar holds the place of a child its conditions hide', () => {
  const hiding: PrefGroup = { name: 'Tools', children: { h: { ...act('H'), showIf: { path: 'on' } } as PrefLeaf, a: act('A'), b: act('B') } };
  render(<PrefsBar schema={hiding} values={{ on: false }} order={{ '': ['b', 'h'] }} />);
  expect(names()).toEqual(['B', 'A']);
});
