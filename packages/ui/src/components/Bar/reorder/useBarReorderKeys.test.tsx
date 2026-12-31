import { afterEach, describe, expect, it, vi } from 'vitest';
import { act as settle, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState, type ReactNode } from 'react';
import { ActionsProvider } from '@weasel-js/routing/react';
import type { PrefGroup, PrefLeaf, PrefOrder } from '@weasel-js/prefs';
import { PrefsBar } from '../../PrefsBar/PrefsBar';
import { Bar } from '../Bar';
import { RegisterAction } from '@weasel-js/routing/testing/registerAction';

afterEach(cleanup);

const act = (name: string): PrefLeaf => ({ kind: 'action', name, description: '', default: undefined, action: `x.${name}` }) as PrefLeaf;
const num = (name: string): PrefLeaf => ({ kind: 'number', name, description: '', default: 1 }) as PrefLeaf;

const host = (node: ReactNode) => (
  <ActionsProvider>
    {['a', 'b', 'c', 'p', 'q'].map((n) => (
      <RegisterAction key={n} action={{ id: `x.${n}`, label: n, group: 'x', invoker: { timing: 'immediate', run: () => {} } }} />
    ))}
    {node}
  </ActionsProvider>
);

const flat: PrefGroup = { name: 'Tools', children: { a: act('a'), b: act('b'), c: act('c') } };
const nested: PrefGroup = {
  name: 'Tools',
  children: { a: act('a'), g: { name: 'G', as: 'section', children: { p: act('p'), q: act('q') } }, c: act('c') },
};
const withNumber: PrefGroup = { name: 'Tools', children: { a: act('a'), n: num('n'), c: act('c') } };

const button = (name: string) => screen.getByRole('button', { name });
const alt = (el: Element, key: string, more: Record<string, boolean> = {}) => fireEvent.keyDown(el, { key, altKey: true, ...more });

/** A bar that keeps the order it is told of, as a host would. */
function Held({ schema, onReorder }: { schema: PrefGroup; onReorder: (o: PrefOrder) => void }) {
  const [order, setOrder] = useState<PrefOrder>();
  return (
    <PrefsBar
      schema={schema}
      order={order}
      onReorder={(o) => {
        setOrder(o);
        onReorder(o);
      }}
    />
  );
}

describe('Alt+arrow reordering', () => {
  it('Alt+Right on the first of three moves it second and keeps focus on it', () => {
    const onReorder = vi.fn();
    render(host(<Held schema={flat} onReorder={onReorder} />));
    button('a').focus();
    alt(button('a'), 'ArrowRight');
    expect(onReorder).toHaveBeenCalledWith({ '': ['b', 'a', 'c'] });
    expect(button('a')).toHaveFocus();
    expect(screen.getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual(['b', 'a', 'c']);
  });

  it('brings a control that kept focus through a move back into view', () => {
    const scrolled: Element[] = [];
    const real = HTMLElement.prototype.scrollIntoView;
    HTMLElement.prototype.scrollIntoView = function scroll(this: HTMLElement) { scrolled.push(this); };
    try {
      render(host(<Held schema={flat} onReorder={() => {}} />));
      button('b').focus();
      alt(button('b'), 'ArrowLeft');
      expect(button('b')).toHaveFocus();
      expect(scrolled).toContain(button('b'));
    } finally {
      HTMLElement.prototype.scrollIntoView = real;
    }
  });

  it('names the shortcuts on a control a cell mounts, or renames, without the bar rendering', async () => {
    let load = (_: string): void => {};
    function Late() {
      const [own, setOwn] = useState<string>();
      load = setOwn;
      return own === undefined ? <i /> : <button type="button" aria-keyshortcuts={own}>late</button>;
    }
    render(host(<Bar onReorder={() => {}}><Late key="late" /><button key="b" type="button">b</button></Bar>));
    await settle(async () => load('L'));
    expect(button('late')).toHaveAttribute('aria-keyshortcuts', 'L Alt+ArrowLeft Alt+ArrowRight');
    await settle(async () => load('M'));
    expect(button('late')).toHaveAttribute('aria-keyshortcuts', 'M Alt+ArrowLeft Alt+ArrowRight');
  });

  it('announces the new position', () => {
    render(host(<Held schema={flat} onReorder={() => {}} />));
    button('a').focus();
    alt(button('a'), 'ArrowRight');
    const say = document.querySelector('[data-bar-announce]');
    expect(say).toHaveTextContent('a, 2 of 3');
    expect(say).toHaveAttribute('aria-live', 'polite');
    expect(say).toHaveAttribute('aria-atomic', 'true');
    // A role of status would collide with an app's own status bar.
    expect(say).not.toHaveAttribute('role');
  });

  it('does nothing and says nothing at either end', () => {
    const onReorder = vi.fn();
    render(host(<PrefsBar schema={flat} onReorder={onReorder} />));
    alt(button('a'), 'ArrowLeft');
    alt(button('c'), 'ArrowRight');
    expect(onReorder).not.toHaveBeenCalled();
    expect(document.querySelector('[data-bar-announce]')).toHaveTextContent('');
  });

  it('keeps focus where it is at either end of a roving bar', () => {
    render(host(<PrefsBar schema={nested} roving onReorder={() => {}} label="Tools" />));
    button('c').focus();
    alt(button('c'), 'ArrowRight');
    expect(button('c')).toHaveFocus();
    button('q').focus();
    alt(button('q'), 'ArrowRight');
    expect(button('q')).toHaveFocus();
  });

  it('leaves Alt+Arrow alone inside a number input', () => {
    const onReorder = vi.fn();
    render(host(<PrefsBar schema={withNumber} onReorder={onReorder} />));
    alt(screen.getByRole('spinbutton'), 'ArrowRight');
    expect(onReorder).not.toHaveBeenCalled();
  });

  it('leaves Alt+Arrow alone in editable text inside a unit', () => {
    const onReorder = vi.fn();
    render(host(<PrefsBar schema={flat} onReorder={onReorder} />));
    const editable = document.createElement('span');
    editable.setAttribute('contenteditable', 'true');
    button('a').closest('[data-bar-unit]')!.append(editable);
    alt(editable, 'ArrowRight');
    expect(onReorder).not.toHaveBeenCalled();
  });

  it('Alt+Shift+Right moves the group among its siblings', () => {
    const onReorder = vi.fn();
    render(host(<PrefsBar schema={nested} onReorder={onReorder} />));
    alt(button('p'), 'ArrowRight', { shiftKey: true });
    expect(onReorder).toHaveBeenCalledWith({ '': ['a', 'c', 'g'] });
  });

  it('Alt+Right on an item in a group moves it inside the group only', () => {
    const onReorder = vi.fn();
    render(host(<PrefsBar schema={nested} onReorder={onReorder} />));
    alt(button('p'), 'ArrowRight');
    expect(onReorder).toHaveBeenCalledWith({ g: ['q', 'p'] });
  });

  it('a vertical bar answers to Alt+Up and Down, not Left and Right', () => {
    const onReorder = vi.fn();
    render(host(<PrefsBar schema={flat} orientation="vertical" onReorder={onReorder} />));
    alt(button('b'), 'ArrowRight');
    expect(onReorder).not.toHaveBeenCalled();
    alt(button('b'), 'ArrowUp');
    expect(onReorder).toHaveBeenCalledWith({ '': ['b', 'a', 'c'] });
  });

  it('on a right-to-left bar, Alt+Right moves an item toward the visual right, back along the list', () => {
    const onReorder = vi.fn();
    render(host(<div dir="rtl"><PrefsBar schema={flat} onReorder={onReorder} /></div>));
    alt(button('b'), 'ArrowRight');
    expect(onReorder).toHaveBeenLastCalledWith({ '': ['b', 'a', 'c'] });
    alt(button('b'), 'ArrowLeft');
    expect(onReorder).toHaveBeenLastCalledWith({ '': ['a', 'c', 'b'] });
  });

  it('a vertical bar keeps Up as back under right-to-left', () => {
    const onReorder = vi.fn();
    render(host(<div dir="rtl"><PrefsBar schema={flat} orientation="vertical" onReorder={onReorder} /></div>));
    alt(button('b'), 'ArrowUp');
    expect(onReorder).toHaveBeenCalledWith({ '': ['b', 'a', 'c'] });
  });

  it('names its shortcuts on each unit, by orientation', () => {
    const { rerender } = render(host(<PrefsBar schema={flat} onReorder={() => {}} />));
    expect(button('a')).toHaveAttribute('aria-keyshortcuts', 'Alt+ArrowLeft Alt+ArrowRight');
    rerender(host(<PrefsBar schema={flat} orientation="vertical" onReorder={() => {}} />));
    expect(button('a')).toHaveAttribute('aria-keyshortcuts', 'Alt+ArrowUp Alt+ArrowDown');
  });

  it('names no shortcuts on a text-entry control, where Alt+arrows move by word', () => {
    render(host(<PrefsBar schema={withNumber} onReorder={() => {}} />));
    expect(screen.getByRole('spinbutton')).not.toHaveAttribute('aria-keyshortcuts');
    expect(button('a')).toHaveAttribute('aria-keyshortcuts', 'Alt+ArrowLeft Alt+ArrowRight');
  });

  it('draws no announcer and no shortcuts without onReorder', () => {
    render(host(<PrefsBar schema={flat} />));
    expect(document.querySelector('[data-bar-announce]')).toBeNull();
    expect(button('a')).not.toHaveAttribute('aria-keyshortcuts');
  });

  it('takes no focus back later when a host refuses the move', () => {
    const bar = (label: string) => host(<><PrefsBar schema={flat} label={label} onReorder={() => {}} /><button type="button">outside</button></>);
    const { rerender } = render(bar('Tools'));
    button('a').focus();
    alt(button('a'), 'ArrowRight');
    alt(button('a'), 'ArrowRight');
    button('outside').focus();
    rerender(bar('Tools again'));
    expect(button('outside')).toHaveFocus();
  });

  it('takes its shortcuts back off the units when onReorder goes', () => {
    const { rerender } = render(host(<PrefsBar schema={flat} onReorder={() => {}} />));
    expect(button('a')).toHaveAttribute('aria-keyshortcuts');
    rerender(host(<PrefsBar schema={flat} />));
    expect(button('a')).not.toHaveAttribute('aria-keyshortcuts');
  });

  it("adds its shortcuts to a control's own, and leaves the control's own when onReorder goes", () => {
    const bar = (reorder: boolean) => (
      <Bar {...(reorder ? { onReorder: () => {} } : {})}>
        <button key="save" type="button" aria-keyshortcuts="Meta+S">save</button>
      </Bar>
    );
    const { rerender } = render(bar(true));
    expect(button('save')).toHaveAttribute('aria-keyshortcuts', 'Meta+S Alt+ArrowLeft Alt+ArrowRight');
    rerender(bar(false));
    expect(button('save')).toHaveAttribute('aria-keyshortcuts', 'Meta+S');
  });

  it('tracks changes to the shortcuts on later controls in a group', () => {
    const bar = (shortcut?: string) => (
      <Bar onReorder={() => {}}>
        <Bar.Group key="group"><input /><button type="button" aria-keyshortcuts={shortcut}>save</button></Bar.Group>
        <button key="other" type="button">other</button>
      </Bar>
    );
    const { rerender } = render(bar('Meta+S'));
    expect(button('save')).toHaveAttribute('aria-keyshortcuts', 'Meta+S Alt+ArrowLeft Alt+ArrowRight');
    rerender(bar('Control+S'));
    expect(button('save')).toHaveAttribute('aria-keyshortcuts', 'Control+S Alt+ArrowLeft Alt+ArrowRight');
    rerender(bar('Control+S'));
    expect(button('save')).toHaveAttribute('aria-keyshortcuts', 'Control+S Alt+ArrowLeft Alt+ArrowRight');
    rerender(bar());
    expect(button('save')).toHaveAttribute('aria-keyshortcuts', 'Alt+ArrowLeft Alt+ArrowRight');
  });

  it('announces no move when the host declines it', () => {
    render(host(<PrefsBar schema={flat} onReorder={() => {}} />));
    alt(button('a'), 'ArrowRight');
    expect(document.querySelector('[data-bar-announce]')).toHaveTextContent(/^$/);
  });

  it('keeps the place of a child nothing draws', () => {
    const schema: PrefGroup = { name: 'Tools', children: { a: act('a'), b: { ...act('b'), hidden: true } as PrefLeaf, c: act('c') } };
    const onReorder = vi.fn();
    render(host(<PrefsBar schema={schema} onReorder={onReorder} />));
    alt(button('a'), 'ArrowRight');
    expect(onReorder).toHaveBeenCalledWith({ '': ['b', 'c', 'a'] });
  });
});
