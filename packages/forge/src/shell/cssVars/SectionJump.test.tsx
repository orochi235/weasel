import { act, fireEvent, screen } from '@testing-library/react';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { Profiler } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SectionJump } from './SectionJump';

interface MountOptions {
  readonly hostClass?: string;
  /** Lays the sections out at these tops within the list's content, which starts at the viewport's top; jsdom lays
   *  nothing out, so without it every box sits at 0. */
  readonly at?: { readonly color: number; readonly motion: number };
  readonly onRender?: () => void;
}

const resized = new Set<() => void>();
beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class {
    readonly #fire: () => void;
    constructor(fire: () => void) { this.#fire = fire; }
    observe() { resized.add(this.#fire); }
    unobserve() {}
    disconnect() { resized.delete(this.#fire); }
  });
});
afterEach(() => {
  resized.clear();
  vi.unstubAllGlobals();
});

/** A bar and a panel of colors then motion, with the list scrolled as `scrollTop` says. */
function mount({ hostClass, at, onRender = () => {} }: MountOptions = {}) {
  const tree = (key: number) => (
    <div className={hostClass}>
      <Profiler id="jump" onRender={onRender}>
        <SectionJump />
      </Profiler>
      <div className="fg-css-vars" key={key}>
        <div className="fg-css-vars__list">
          <section data-token-category="color" data-spy-section="color" />
          <section data-token-category="motion" data-spy-section="motion" />
        </div>
      </div>
    </div>
  );
  const { rerender } = renderWithIcons(tree(0));
  let top = 0;
  const layout = at ? { ...at } : null;
  const arm = () => {
    const list = document.querySelector<HTMLElement>('.fg-css-vars__list')!;
    Object.defineProperty(list, 'scrollTop', { get: () => top, set: (v: number) => (top = v), configurable: true });
    if (!layout) return list;
    for (const section of list.querySelectorAll<HTMLElement>('section')) {
      const id = section.dataset.tokenCategory as 'color' | 'motion';
      section.getBoundingClientRect = () => DOMRect.fromRect({ y: layout[id] - top, height: 10 });
    }
    return list;
  };
  let list = arm();
  return {
    list: () => list,
    layout: layout!,
    scrollBy: (dy: number) => act(() => { top += dy; fireEvent.scroll(list); }),
    /** Replaces the panel, as a new trial's does. */
    remount: async () => {
      await act(async () => rerender(tree(1)));
      list = arm();
    },
    /** Changes the list's markup and its size with it, as folding a section does. */
    mutate: () => act(async () => {
      list.querySelector('section')!.append(document.createElement('div'));
      for (const fire of resized) fire();
    }),
    resize: () => act(() => { for (const fire of resized) fire(); }),
  };
}

const lit = () => screen.getByRole('radiogroup', { name: 'Jump to section' }).querySelector('[aria-checked="true"]')?.getAttribute('aria-label');

describe('SectionJump', () => {
  it('jumps to a section in a host that is not a sidebar section or a tile, where it reads the panel too', () => {
    mount();
    expect(lit()).toBe('Motion');
    fireEvent.click(screen.getByRole('radio', { name: 'Color' }));
    expect(lit()).toBe('Color');
  });

  it('lets go of a picked section once the list moves other than by wheel, touch or key', () => {
    const { scrollBy } = mount({ hostClass: 'lk-sidebar-section' });
    fireEvent.click(screen.getByRole('radio', { name: 'Color' }));
    scrollBy(0);
    expect(lit()).toBe('Color');
    scrollBy(40);
    expect(lit()).toBe('Motion');
  });

  it('does not render again on a scroll or a change that leaves the sections and the lit one as they were', async () => {
    let renders = 0;
    const { scrollBy, mutate } = mount({ onRender: () => renders++ });
    // React renders once more after the mount's update before it can bail out of an unchanged state.
    scrollBy(10);
    const settled = renders;
    scrollBy(10);
    scrollBy(10);
    await mutate();
    await mutate();
    expect(renders).toBe(settled);
  });

  it('lets go of a picked section once its list is replaced', async () => {
    const { remount, scrollBy } = mount();
    fireEvent.click(screen.getByRole('radio', { name: 'Color' }));
    await remount();
    scrollBy(0);
    expect(lit()).toBe('Motion');
  });

  it('lets go of a picked section once it moves in the list without the list scrolling, as a fold above it moves it', async () => {
    const { layout, mutate, scrollBy } = mount({ at: { color: 0, motion: 100 } });
    scrollBy(0);
    expect(lit()).toBe('Color');
    fireEvent.click(screen.getByRole('radio', { name: 'Motion' }));
    expect(lit()).toBe('Motion');
    layout.motion = 150;
    await mutate();
    expect(lit()).toBe('Color');
  });

  it('scrolls back to the start of the lit section when it is picked again', () => {
    const { list, scrollBy } = mount({ at: { color: 0, motion: 100 } });
    scrollBy(120);
    expect(lit()).toBe('Motion');
    fireEvent.click(screen.getByRole('radio', { name: 'Motion' }));
    expect(list().scrollTop).toBe(100);
    expect(lit()).toBe('Motion');
  });

  it('keeps a picked section lit through a wheel or a scroll outside the list, which leave the list where it is', () => {
    const { list } = mount();
    fireEvent.click(screen.getByRole('radio', { name: 'Color' }));
    fireEvent.wheel(document.body);
    fireEvent.scroll(document.body);
    fireEvent.wheel(list());
    expect(lit()).toBe('Color');
  });

  it('lights the section at the top once a resize moves one there with no scroll', () => {
    const { layout, resize } = mount({ at: { color: 0, motion: 100 } });
    resize();
    expect(lit()).toBe('Color');
    layout.motion = 0;
    resize();
    expect(lit()).toBe('Motion');
  });
});
