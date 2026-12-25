import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { Badge } from './Badge';

interface Watcher { cb: ResizeObserverCallback; targets: Set<Element>; live: boolean }
let watchers: Watcher[] = [];

beforeEach(() => {
  watchers = [];
  vi.stubGlobal('ResizeObserver', class {
    w: Watcher;
    constructor(cb: ResizeObserverCallback) { this.w = { cb, targets: new Set(), live: true }; watchers.push(this.w); }
    observe(el: Element) { this.w.targets.add(el); }
    unobserve(el: Element) { this.w.targets.delete(el); }
    disconnect() { this.w.live = false; this.w.targets.clear(); }
  });
});
afterEach(() => { vi.unstubAllGlobals(); });

/** Reports `el` laid out `width` by `height` to every live observer watching it; whether any was. */
function resize(el: Element, width: number, height: number): boolean {
  const entry = { target: el, borderBoxSize: [{ inlineSize: width, blockSize: height }], contentRect: { width, height } } as unknown as ResizeObserverEntry;
  const watching = watchers.filter((w) => w.live && w.targets.has(el));
  act(() => { for (const w of watching) w.cb([entry], {} as ResizeObserver); });
  return watching.length > 0;
}

const rootOf = (container: HTMLElement) => container.querySelector<HTMLElement>('[data-shape]')!;
const contentOf = (container: HTMLElement) => rootOf(container).querySelector(':scope > svg')!.nextElementSibling!;
const insetsOf = (container: HTMLElement) =>
  ['top', 'right', 'bottom', 'left'].map((side) => rootOf(container).style.getPropertyValue(`--badge-inset-${side}`));
const outlineOf = (container: HTMLElement) => rootOf(container).querySelector('.badge-stroke, .badge-fill')?.getAttribute('d');

/** What `after` reads once its content, or its SVG, is laid out at a size: mounted as `before` and changed, or mounted as itself. */
function settle(before: ReactElement | null, after: ReactElement, node: 'content' | 'svg', read: (c: HTMLElement) => unknown) {
  const { container, rerender, unmount } = render(before ?? after);
  if (before) rerender(after);
  const el = node === 'content' ? contentOf(container) : rootOf(container).querySelector(':scope > svg')!;
  const watched = resize(el, 220, 40);
  const out = read(container);
  unmount();
  return { watched, out };
}

describe('a badge whose root is replaced under it', () => {
  const changes: [string, (shape: 'quatrefoil' | 'cloud') => ReactElement, (shape: 'quatrefoil' | 'cloud') => ReactElement][] = [
    ['gains a tooltip', (shape) => <Badge shape={shape}>label</Badge>, (shape) => <Badge shape={shape} tooltip="t">label</Badge>],
    ['loses its tooltip', (shape) => <Badge shape={shape} tooltip="t">label</Badge>, (shape) => <Badge shape={shape}>label</Badge>],
    ['becomes a button', (shape) => <Badge shape={shape}>label</Badge>, (shape) => <Badge shape={shape} onClick={() => {}}>label</Badge>],
  ];

  for (const [change, before, after] of changes) {
    it(`fits a quatrefoil to its new content when it ${change}`, () => {
      const changed = settle(before('quatrefoil'), after('quatrefoil'), 'content', insetsOf);
      const fresh = settle(null, after('quatrefoil'), 'content', insetsOf);
      expect(changed.watched).toBe(true);
      expect(changed.out).toEqual(fresh.out);
    });

    it(`sizes a cloud's outline by its new SVG when it ${change}`, () => {
      const changed = settle(before('cloud'), after('cloud'), 'svg', outlineOf);
      const fresh = settle(null, after('cloud'), 'svg', outlineOf);
      expect(changed.watched).toBe(true);
      expect(changed.out).toEqual(fresh.out);
    });
  }
});
