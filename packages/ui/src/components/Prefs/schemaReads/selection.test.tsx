import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import type { PrefGroup } from '@weasel-js/prefs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PrefsForm } from '../form/PrefsForm';
import { MARKED, useHeldTab } from './selection';

afterEach(cleanup);

const flag = (name: string) => ({ kind: 'boolean', name, description: '', default: false }) as const;

const marked = (container: HTMLElement) =>
  [...container.querySelectorAll(MARKED)].map((el) => el.getAttribute('data-pref-path'));

describe('a selected fragment', () => {
  it('marks the rows of a fragment directly inside it, and not those of a section inside it', () => {
    const schema: PrefGroup = {
      name: 'Preferences',
      children: {
        look: { name: 'Look', as: 'fragment', children: {
          a: flag('A'),
          inner: { name: 'Inner', as: 'fragment', children: { b: flag('B') } },
          boxed: { name: 'Boxed', as: 'section', children: { c: flag('C') } },
        } },
      },
    };
    const { container } = render(<PrefsForm schema={schema} onChange={() => {}} selected={['look']} />);
    expect(marked(container)).toEqual(['look.a', 'look.inner.b', 'look.boxed']);
  });
});

describe('useHeldTab', () => {
  it('opens the tab a selection lies in once that tab is drawn, though the selection arrived first', () => {
    const { result, rerender } = renderHook(
      ({ ids, holder, lead }: { ids: string[]; holder: string | undefined; lead: string | undefined }) => useHeldTab(ids, holder, lead),
      { initialProps: { ids: ['a', 'b'], holder: undefined as string | undefined, lead: undefined as string | undefined } },
    );
    expect(result.current[0]).toBe('a');
    rerender({ ids: ['a'], holder: undefined, lead: 'b.x' });
    expect(result.current[0]).toBe('a');
    rerender({ ids: ['a', 'b'], holder: 'b', lead: 'b.x' });
    expect(result.current[0]).toBe('b');
    act(() => result.current[1]('a'));
    rerender({ ids: ['a', 'b'], holder: 'b', lead: 'b.x' });
    expect(result.current[0]).toBe('a');
  });

  it('stays on the tab it fell back to when the picked one comes back', () => {
    const { result, rerender } = renderHook(({ ids }) => useHeldTab(ids, undefined, undefined), { initialProps: { ids: ['a', 'b'] } });
    act(() => result.current[1]('b'));
    rerender({ ids: ['a'] });
    expect(result.current[0]).toBe('a');
    rerender({ ids: ['a', 'b'] });
    expect(result.current[0]).toBe('a');
  });
});

/** Records the path of each element `scrollIntoView` is called on while `body` runs. */
function scrolls(body: (scrolled: Array<string | null>) => void): void {
  const scrolled: Array<string | null> = [];
  const original = Element.prototype.scrollIntoView;
  Element.prototype.scrollIntoView = function scrollIntoView(this: Element) { scrolled.push(this.getAttribute('data-pref-path')); };
  try {
    body(scrolled);
  } finally {
    Element.prototype.scrollIntoView = original;
  }
}

const FLAT: PrefGroup = { name: 'Preferences', children: { a: flag('A'), b: flag('B'), c: flag('C') } };

describe('scrolling to the selection', () => {
  it('scrolls to a row selected from outside after the owner ignored a pick made here', () => {
    scrolls((scrolled) => {
      const view = (selected: string[]) => <PrefsForm schema={FLAT} onChange={() => {}} selected={selected} onSelect={vi.fn()} />;
      const { rerender } = render(view(['a']));
      scrolled.length = 0;
      fireEvent.pointerDown(screen.getByText('B'));
      rerender(view(['c']));
      expect(scrolled).toEqual(['c']);
    });
  });

  it('scrolls to a row selected from outside after the owner ignored a pick here and kept its selection, once the reader went on', () => {
    for (const go of [() => fireEvent.pointerDown(document.body), () => fireEvent.keyDown(document.body, { key: 'Tab' })]) {
      scrolls((scrolled) => {
        const kept = ['a'];
        const view = (selected: string[]) => <PrefsForm schema={FLAT} onChange={() => {}} selected={selected} onSelect={vi.fn()} />;
        const { rerender, unmount } = render(view(kept));
        fireEvent.pointerDown(screen.getByText('B'));
        rerender(view(kept));
        go();
        scrolled.length = 0;
        rerender(view(['b']));
        expect(scrolled).toEqual(['b']);
        unmount();
      });
    }
  });

  it('scrolls nowhere for an owner that answers a pick late, before the reader goes on', () => {
    scrolls((scrolled) => {
      const kept = ['a'];
      const view = (selected: string[]) => <PrefsForm schema={FLAT} onChange={() => {}} selected={selected} onSelect={vi.fn()} />;
      const { rerender } = render(view(kept));
      fireEvent.pointerDown(screen.getByText('B'));
      rerender(view(kept));
      scrolled.length = 0;
      rerender(view(['b']));
      expect(scrolled).toEqual([]);
    });
  });

  it('scrolls to the first row with a box when a selected fragment opens with another fragment', () => {
    scrolls((scrolled) => {
      const schema: PrefGroup = {
        name: 'Preferences',
        children: { look: { name: 'Look', as: 'fragment', children: {
          inner: { name: 'Inner', as: 'fragment', children: { b: flag('B') } },
        } } },
      };
      // jsdom applies no stylesheet, so it is told what `fragment.module.css` gives a fragment.
      const computed = window.getComputedStyle;
      const spy = vi.spyOn(window, 'getComputedStyle').mockImplementation((el, pseudo) =>
        el.hasAttribute('data-pref-fragment') ? ({ display: 'contents' } as CSSStyleDeclaration) : computed(el, pseudo));
      try {
        render(<PrefsForm schema={schema} onChange={() => {}} selected={['look']} />);
      } finally {
        spy.mockRestore();
      }
      expect(scrolled).toEqual(['look.inner.b']);
    });
  });
});

describe('a form nested in a row', () => {
  it('reports its own rows to its own onSelect, and the outer form the row holding it', () => {
    const inner = vi.fn();
    const outer = vi.fn();
    const nested: PrefGroup = { name: 'Nested', children: { a: flag('Inner A') } };
    const schema: PrefGroup = { name: 'Preferences', children: { a: flag('A'), host: flag('Host') } };
    render(
      <PrefsForm schema={schema} onChange={() => {}} onSelect={outer}
        renderers={{ host: () => <PrefsForm schema={nested} onChange={() => {}} onSelect={inner} /> }} />,
    );
    fireEvent.pointerDown(screen.getByText('Inner A'));
    expect(inner).toHaveBeenLastCalledWith('a', { toggle: false });
    expect(outer.mock.calls).toEqual([['host', { toggle: false }]]);
  });
});

describe('a press', () => {
  it('leaves no listener on the document once the form unmounts, however many presses lost their release', () => {
    const live = new Set<unknown>();
    const add = vi.spyOn(document, 'addEventListener').mockImplementation(function (this: Document, type, fn) {
      if (type === 'pointerup' || type === 'pointercancel') live.add(fn);
    });
    const remove = vi.spyOn(document, 'removeEventListener').mockImplementation(function (this: Document, type, fn) {
      if (type === 'pointerup' || type === 'pointercancel') live.delete(fn);
    });
    try {
      const { unmount } = render(<PrefsForm schema={FLAT} onChange={() => {}} onSelect={vi.fn()} />);
      fireEvent.pointerDown(screen.getByText('A'));
      fireEvent.pointerDown(screen.getByText('B'));
      expect(live.size).toBe(1);
      unmount();
      expect(live.size).toBe(0);
    } finally {
      add.mockRestore();
      remove.mockRestore();
    }
  });

  it("leaves no listener for a pick's expiry once the form unmounts, and one for the last pick before", () => {
    const add = vi.spyOn(document, 'addEventListener');
    const remove = vi.spyOn(document, 'removeEventListener');
    // A pick's expiry is one function heard in capture for both a press and a keystroke.
    const expiries = (calls: ReadonlyArray<readonly unknown[]>): Set<unknown> => {
      const types = new Map<unknown, Set<unknown>>();
      for (const [type, fn, capture] of calls) {
        if (capture === true && (type === 'pointerdown' || type === 'keydown')) types.set(fn, (types.get(fn) ?? new Set()).add(type));
      }
      return new Set([...types].filter(([, heard]) => heard.size === 2).map(([fn]) => fn));
    };
    const live = (): number => {
      const now = expiries(add.mock.calls);
      for (const fn of expiries(remove.mock.calls)) now.delete(fn);
      return now.size;
    };
    try {
      const { unmount } = render(<PrefsForm schema={FLAT} onChange={() => {}} onSelect={vi.fn()} />);
      fireEvent.pointerDown(screen.getByText('A'));
      fireEvent.pointerDown(screen.getByText('B'));
      expect(live()).toBe(1);
      unmount();
      expect(live()).toBe(0);
    } finally {
      add.mockRestore();
      remove.mockRestore();
    }
  });

  it('with a button other than the primary one, modified or not, leaves the selection alone, and so does the focus it gives', () => {
    const onSelect = vi.fn();
    render(<PrefsForm schema={FLAT} onChange={() => {}} selected={['a', 'b']} onSelect={onSelect} />);
    fireEvent.pointerDown(screen.getByText('A'), { button: 2, metaKey: true, ctrlKey: true });
    fireEvent.pointerDown(screen.getByText('C'), { button: 2, shiftKey: true });
    fireEvent.pointerDown(screen.getByText('C'), { button: 2 });
    fireEvent.focus(screen.getByRole('checkbox', { name: 'C' }));
    expect(onSelect).not.toHaveBeenCalled();
  });
});
