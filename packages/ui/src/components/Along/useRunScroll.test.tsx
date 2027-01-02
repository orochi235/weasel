import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { useControlDrags } from '@weasel-js/routing/react';
import { KitSettingsProvider } from '@weasel-js/react';
import type { FocusEvent as ReactFocusEvent } from 'react';
import { arcShape, lineShape, pathFromD, pathShape, runPlaces, trackRun, type TrackRun } from '@weasel-js/geom';
import { createTravelReader, positionAt, useRunScroll, type RunPlacement } from './useRunScroll';

// Five items 20 long with 15 between run to 160 along a run 100 long; jsdom puts every box at (0, 0).
const run = trackRun(lineShape({ x: 0, y: 0 }, { x: 100, y: 0 }));
const GAP = 15;
const lengths = [20, 20, 20, 20, 20];
const keyOf = (el: Element): string | null => el.getAttribute('data-run-item');

function mount(total: number, opts: { modReorders?: boolean; dragPx?: number; along?: TrackRun } = {}) {
  const path = { run: opts.along ?? run };
  const root = document.createElement('div');
  for (let i = 0; i < lengths.length; i++) {
    const item = document.createElement('button');
    item.setAttribute('data-run-item', `k${i}`);
    root.append(item);
  }
  document.body.append(root);
  const ref: { current: HTMLElement } = { current: root };
  const size = { total };
  const keys = lengths.map((_, i) => `k${i}`);
  const hook = renderHook(() => {
    const placements = new Map<string, RunPlacement>();
    const scroll = useRunScroll({ root: ref, keyOf, run: path.run, total: size.total, modReorders: opts.modReorders, placements });
    const spots = runPlaces(keys.map(() => 20), GAP, path.run.length, 'start', scroll.offset);
    for (const [i, key] of keys.entries()) placements.set(key, { center: spots[i]!.center, length: 20, past: 'hold' });
    return scroll;
  }, opts.dragPx === undefined ? undefined : {
    wrapper: ({ children }: { children: ReactNode }) => createElement(KitSettingsProvider, { value: { gestures: { dragPx: opts.dragPx } } }, children),
  });
  const items = Array.from(root.children) as HTMLElement[];
  const resize = (next: number) => {
    size.total = next;
    hook.rerender();
  };
  const reroute = (next: TrackRun) => {
    path.run = next;
    hook.rerender();
  };
  const commitKey = (key: string) => {
    keys.push(key);
    resize(size.total + 35);
  };
  return { root, ref, items, hook, resize, reroute, commitKey };
}

const wheel = (root: HTMLElement, deltaY: number, deltaMode = 0): WheelEvent => {
  const e = new WheelEvent('wheel', { deltaY, deltaMode, bubbles: true, cancelable: true });
  act(() => {
    root.dispatchEvent(e);
  });
  return e;
};

const press = (on: HTMLElement, x: number, mods: { metaKey?: boolean; ctrlKey?: boolean } = {}) => {
  on.dispatchEvent(new PointerEvent('pointerdown', { button: 0, buttons: 1, pointerId: 1, clientX: x, clientY: 0, bubbles: true, ...mods }));
};
const pointer = (type: string, x: number) => new PointerEvent(type, { pointerId: 1, buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: 0, bubbles: true });

/** Whether a click dispatched on `el` reaches a listener on it. */
function clickReaches(el: HTMLElement, pointerId = 1): boolean {
  let reached = false;
  const listen = () => {
    reached = true;
  };
  el.addEventListener('click', listen);
  el.dispatchEvent(new PointerEvent('click', { bubbles: true, cancelable: true, pointerId }));
  el.removeEventListener('click', listen);
  return reached;
}

/** Runs the frames a glide asks for until it lands. */
const settle = () => act(() => {
  vi.advanceTimersByTime(1000);
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'setTimeout', 'clearTimeout', 'performance'] });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

describe('useRunScroll', () => {
  test('a wheel moves the offset and holds it inside the run', () => {
    const { root, hook } = mount(160);
    const first = wheel(root, 30);
    settle();
    expect(hook.result.current.offset).toBe(30);
    expect(first.defaultPrevented).toBe(true);
    wheel(root, 100);
    settle();
    expect(hook.result.current.offset).toBe(60);
  });

  test('a sideways wheel moves the items the way it swipes, whichever way the run reads across the screen', () => {
    const swipe = (root: HTMLElement, deltaX: number) => act(() => {
      root.dispatchEvent(new WheelEvent('wheel', { deltaX, bubbles: true, cancelable: true }));
    });
    const forward = mount(160);
    swipe(forward.root, 30);
    settle();
    expect(forward.hook.result.current.offset).toBe(30);
    const back = mount(160, { along: trackRun(lineShape({ x: 0, y: 0 }, { x: 100, y: 0 }), 0, 1, { direction: 'rtl' }) });
    act(() => {
      back.hook.result.current.onFocusCapture({ target: back.items[4]! } as unknown as ReactFocusEvent);
    });
    settle();
    swipe(back.root, 30);
    settle();
    expect(back.hook.result.current.offset).toBe(30);
  });

  test('a sideways swipe with a little vertical drift moves the way it swipes', () => {
    const { root, hook } = mount(160);
    const e = new WheelEvent('wheel', { deltaX: 30, deltaY: -1, bubbles: true, cancelable: true });
    act(() => {
      root.dispatchEvent(e);
    });
    settle();
    expect(hook.result.current.offset).toBe(30);
  });

  test('a pinch, a Ctrl+wheel, is left to the browser', () => {
    const { root, hook } = mount(160);
    const e = new WheelEvent('wheel', { deltaY: 30, ctrlKey: true, bubbles: true, cancelable: true });
    act(() => {
      root.dispatchEvent(e);
    });
    settle();
    expect(hook.result.current.offset).toBe(0);
    expect(e.defaultPrevented).toBe(false);
  });

  test('a wheel a nested row already claimed leaves this one where it is', () => {
    const { items, hook } = mount(160);
    items[1]!.addEventListener('wheel', (e) => e.preventDefault());
    act(() => {
      items[1]!.dispatchEvent(new WheelEvent('wheel', { deltaY: 30, bubbles: true, cancelable: true }));
    });
    settle();
    expect(hook.result.current.offset).toBe(0);
  });

  test('a root replaced under the same ref takes the wheel in its place', () => {
    const { ref, hook } = mount(160);
    const next = document.createElement('footer');
    document.body.append(next);
    ref.current = next;
    hook.rerender();
    const e = wheel(next, 30);
    settle();
    expect(hook.result.current.offset).toBe(30);
    expect(e.defaultPrevented).toBe(true);
  });

  test('a line-mode wheel moves 16 px a line, and a page-mode one a run length a page', () => {
    const { root, hook } = mount(400);
    wheel(root, 1, WheelEvent.DOM_DELTA_LINE);
    settle();
    expect(hook.result.current.offset).toBe(16);
    wheel(root, 1, WheelEvent.DOM_DELTA_PAGE);
    settle();
    expect(hook.result.current.offset).toBe(116);
  });

  test('a wheel glides the run to where it sends it rather than jumping there', () => {
    const { root, hook } = mount(160);
    wheel(root, 30);
    expect(hook.result.current.offset).toBe(0);
    act(() => {
      vi.advanceTimersByTime(40);
    });
    const midway = hook.result.current.offset;
    expect(midway).toBeGreaterThan(0);
    expect(midway).toBeLessThan(30);
    settle();
    expect(hook.result.current.offset).toBe(30);
  });

  test('a reader who prefers reduced motion gets the wheel’s move at once', () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduced-motion'), addEventListener() {}, removeEventListener() {} }));
    const { root, hook } = mount(160);
    wheel(root, 30);
    expect(hook.result.current.offset).toBe(30);
  });

  test('a press that does not travel is a press, not a scroll', () => {
    const { items, hook } = mount(160);
    act(() => {
      press(items[1]!, 50);
      document.dispatchEvent(pointer('pointermove', 52));
      document.dispatchEvent(pointer('pointerup', 52));
    });
    expect(hook.result.current.offset).toBe(0);
    expect(clickReaches(items[1]!)).toBe(true);
  });

  test('a drag along the run past the slop scrolls it and swallows the click', () => {
    const { items, hook } = mount(160);
    act(() => {
      press(items[1]!, 50);
      document.dispatchEvent(pointer('pointermove', 30));
    });
    expect(hook.result.current.offset).toBe(20);
    act(() => {
      document.dispatchEvent(pointer('pointerup', 30));
    });
    expect(clickReaches(items[1]!, 2)).toBe(true);
    expect(clickReaches(items[1]!)).toBe(false);
  });

  test('a non-scrolling nested row leaves its drag to the outer row', () => {
    const { items, hook } = mount(160);
    const inner = document.createElement('span');
    inner.setAttribute('data-run-row', '');
    const chip = inner.appendChild(document.createElement('button'));
    items[1]!.append(inner);
    act(() => {
      press(chip, 50);
      document.dispatchEvent(pointer('pointermove', 30));
      document.dispatchEvent(pointer('pointerup', 30));
    });
    expect(hook.result.current.offset).toBe(20);
  });

  test('keeps the focused item visible when its run shrinks', () => {
    const along = trackRun(lineShape({ x: 0, y: 0 }, { x: 180, y: 0 }));
    const { items, hook, reroute } = mount(160, { along });
    items[4]!.focus();
    reroute(run);
    settle();
    expect(hook.result.current.offset).toBe(60);
  });

  test('a nested control that owns the press keeps its drag', () => {
    const { items, hook } = mount(160);
    const inner = document.createElement('span');
    items[1]!.append(inner);
    const move = vi.fn();
    renderHook(() => useControlDrags({ current: inner }, [{
      id: 'inner.drag', label: 'Drag', opens: 'press',
      begin: () => ({ move, end() {} }),
    }]));
    act(() => {
      press(inner, 50);
      document.dispatchEvent(pointer('pointermove', 30));
      document.dispatchEvent(pointer('pointerup', 30));
    });
    expect(move).toHaveBeenCalled();
    expect(hook.result.current.offset).toBe(0);
  });

  test('a drag pressed in a scrolling row nested in this one is left to that row', () => {
    const { items, hook } = mount(160);
    const inner = document.createElement('span');
    inner.setAttribute('data-scrolls', '');
    const chip = inner.appendChild(document.createElement('button'));
    items[1]!.append(inner);
    act(() => {
      press(chip, 50);
      document.dispatchEvent(pointer('pointermove', 30));
    });
    expect(hook.result.current.offset).toBe(0);
    act(() => {
      document.dispatchEvent(pointer('pointerup', 30));
    });
  });

  test('a drag that is canceled lets go of the pointer it took', () => {
    const { root, items } = mount(160);
    const held = new Set<number>();
    root.setPointerCapture = (id: number) => void held.add(id);
    root.releasePointerCapture = (id: number) => void held.delete(id);
    act(() => {
      press(items[1]!, 50);
      document.dispatchEvent(pointer('pointermove', 30));
    });
    expect(held.has(1)).toBe(true);
    act(() => {
      window.dispatchEvent(new Event('blur'));
    });
    expect(held.has(1)).toBe(false);
  });

  test('releases capture and ends a drag when its scroll range disappears', () => {
    const { root, items, hook, resize } = mount(160);
    root.setPointerCapture = vi.fn();
    root.releasePointerCapture = vi.fn();
    act(() => {
      press(items[1]!, 50);
      document.dispatchEvent(pointer('pointermove', 30));
    });
    expect(hook.result.current.offset).toBe(20);
    resize(100);
    expect(root.releasePointerCapture).toHaveBeenCalledWith(1);
    resize(160);
    act(() => { document.dispatchEvent(pointer('pointermove', 10)); });
    expect(hook.result.current.offset).toBe(0);
  });

  test('a drag jumps to the limit even when the wheel is gliding there', () => {
    const { root, items, hook } = mount(160);
    act(() => { press(items[1]!, 50); });
    wheel(root, 100);
    act(() => { document.dispatchEvent(pointer('pointermove', -20)); });
    expect(hook.result.current.offset).toBe(60);
  });

  test('a run reversed under a press measures the press from where it is on the new run', () => {
    const { items, hook, reroute } = mount(160);
    act(() => {
      hook.result.current.onFocusCapture({ target: items[4]! } as unknown as ReactFocusEvent);
    });
    settle();
    expect(hook.result.current.offset).toBe(60);
    act(() => {
      press(items[1]!, 20);
    });
    reroute(trackRun(lineShape({ x: 0, y: 0 }, { x: 100, y: 0 }), 0, 1, { direction: 'rtl' }));
    act(() => {
      document.dispatchEvent(pointer('pointermove', 21));
      document.dispatchEvent(pointer('pointerup', 21));
    });
    expect(hook.result.current.offset).toBe(60);
    expect(clickReaches(items[1]!)).toBe(true);
  });

  test('a drag that starts mid-glide moves the run from where it is drawn, not from where the glide is going', () => {
    const { root, items, hook } = mount(160);
    wheel(root, 60);
    act(() => {
      vi.advanceTimersByTime(20);
    });
    const drawn = hook.result.current.offset;
    expect(drawn).toBeLessThan(60);
    act(() => {
      press(items[1]!, 50);
      document.dispatchEvent(pointer('pointermove', 40));
    });
    expect(hook.result.current.offset).toBeCloseTo(drawn + 10);
    settle();
    expect(hook.result.current.offset).toBeCloseTo(drawn + 10);
    act(() => {
      document.dispatchEvent(pointer('pointerup', 40));
    });
    expect(clickReaches(items[1]!)).toBe(false);
  });

  test('a drag scrolls only once it passes the gestures.dragPx kit setting', () => {
    const { items, hook } = mount(160, { dragPx: 30 });
    act(() => {
      press(items[1]!, 50);
      document.dispatchEvent(pointer('pointermove', 30));
    });
    expect(hook.result.current.offset).toBe(0);
    act(() => {
      document.dispatchEvent(pointer('pointermove', 10));
    });
    expect(hook.result.current.offset).toBe(40);
    act(() => {
      document.dispatchEvent(pointer('pointerup', 10));
    });
    settle();
  });

  test('a drag with Cmd and Ctrl held scrolls a run that does not reorder', () => {
    const { items, hook } = mount(160);
    act(() => {
      press(items[1]!, 50, { metaKey: true, ctrlKey: true });
      document.dispatchEvent(pointer('pointermove', 30));
      document.dispatchEvent(pointer('pointerup', 30));
    });
    expect(hook.result.current.offset).toBe(20);
    // Lets go of the click the release would raise, so it does not swallow a later test's.
    settle();
  });

  test('a drag with Cmd and Ctrl held is left to a run that reorders', () => {
    const { items, hook } = mount(160, { modReorders: true });
    act(() => {
      press(items[1]!, 50, { metaKey: true, ctrlKey: true });
      document.dispatchEvent(pointer('pointermove', 30));
      document.dispatchEvent(pointer('pointerup', 30));
    });
    expect(hook.result.current.offset).toBe(0);
  });

  test('a drag that carries on past the end of the run keeps scrolling it', () => {
    const { items, hook } = mount(160);
    act(() => {
      press(items[0]!, 20);
      document.dispatchEvent(pointer('pointermove', -20));
    });
    expect(hook.result.current.offset).toBe(40);
  });

  test('focus on an item past the end scrolls it fully into view at that end', () => {
    const { items, hook } = mount(160);
    act(() => {
      hook.result.current.onFocusCapture({ target: items[4]! } as unknown as ReactFocusEvent);
    });
    settle();
    expect(hook.result.current.offset).toBe(60);
    act(() => {
      hook.result.current.onFocusCapture({ target: items[0]! } as unknown as ReactFocusEvent);
    });
    settle();
    expect(hook.result.current.offset).toBe(0);
  });

  test('replays focus once a newly inserted item has a committed placement', () => {
    const { root, hook, commitKey } = mount(160);
    const added = document.createElement('button');
    added.setAttribute('data-run-item', 'new');
    act(() => {
      root.append(added);
      added.focus();
      hook.result.current.reveal(added);
    });
    settle();
    expect(hook.result.current.offset).toBe(0);
    commitKey('new');
    settle();
    expect(hook.result.current.offset).toBe(95);
  });

  test('focus mid-glide brings an item into view from where the run is going, not where it is drawn', () => {
    const { items, hook } = mount(160);
    act(() => {
      hook.result.current.onFocusCapture({ target: items[4]! } as unknown as ReactFocusEvent);
      vi.advanceTimersByTime(20);
    });
    // Drawn part way to 60, the first item still shows its tail; going to 60, it is wholly off the start.
    act(() => {
      hook.result.current.onFocusCapture({ target: items[0]! } as unknown as ReactFocusEvent);
    });
    settle();
    expect(hook.result.current.offset).toBe(0);
  });

  test('focus right after a move that has not rendered yet measures the item from where the move sends it', () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduced-motion'), addEventListener() {}, removeEventListener() {} }));
    const { root, items, hook } = mount(160);
    // The fourth item lies 105..125; the wheel's 20 brings it to 85..105, 5 short of whole.
    act(() => {
      root.dispatchEvent(new WheelEvent('wheel', { deltaY: 20, bubbles: true, cancelable: true }));
      hook.result.current.onFocusCapture({ target: items[3]! } as unknown as ReactFocusEvent);
    });
    expect(hook.result.current.offset).toBe(25);
  });

  test('a run whose range shrinks under its offset scrolls from the end it is drawn at, and keeps it when the range grows back', () => {
    const { items, hook, resize } = mount(160);
    act(() => {
      hook.result.current.onFocusCapture({ target: items[4]! } as unknown as ReactFocusEvent);
    });
    settle();
    expect(hook.result.current.offset).toBe(60);
    resize(130);
    expect(hook.result.current.offset).toBe(30);
    resize(160);
    settle();
    expect(hook.result.current.offset).toBe(30);
    act(() => {
      hook.result.current.onFocusCapture({ target: items[0]! } as unknown as ReactFocusEvent);
    });
    settle();
    expect(hook.result.current.offset).toBe(0);
  });

  test('a run that fits never scrolls', () => {
    const { root, items, hook } = mount(80);
    const e = wheel(root, 30);
    expect(hook.result.current.offset).toBe(0);
    expect(e.defaultPrevented).toBe(false);
    act(() => {
      press(items[1]!, 50);
      document.dispatchEvent(pointer('pointermove', 30));
      document.dispatchEvent(pointer('pointerup', 30));
    });
    expect(hook.result.current.offset).toBe(0);
    expect(clickReaches(items[1]!)).toBe(true);
  });

  test('a run of no length never scrolls, however long its items', () => {
    const { root, hook } = mount(160, { along: trackRun(lineShape({ x: 50, y: 0 }, { x: 50, y: 0 })) });
    const e = wheel(root, 30);
    expect(hook.result.current.offset).toBe(0);
    expect(e.defaultPrevented).toBe(false);
  });

  test.each([60, 55])('starts travel at the last pointer position after the frame recovers (%d)', (x) => {
    const frame = document.createElement('div');
    Object.defineProperty(frame, 'offsetWidth', { value: 100 });
    let width = 0;
    frame.getBoundingClientRect = () => DOMRect.fromRect({ width, height: 20 });
    const read = createTravelReader(frame, run, { clientX: 60, clientY: 0 });
    width = 100;
    expect(read({ clientX: x, clientY: 0 }, run)).toBeCloseTo(x - 60);
  });

  test.each(['', ' Z'])('follows the same arm through a path crossing (%s)', (close) => {
    const along = trackRun(pathShape(pathFromD(`M0 0 L100 100 L0 100 L100 0${close}`))!);
    const frame = document.createElement('div');
    for (const [start, end] of [[46, 54], [54, 46]] as const) {
      const read = createTravelReader(frame, along, { clientX: start, clientY: start });
      const at = read({ clientX: 51, clientY: 49 }, along);
      expect(Math.abs(at)).toBeLessThan(7);
      expect(Math.abs(read({ clientX: end, clientY: end }, along))).toBeCloseTo(Math.SQRT2 * Math.abs(end - start), 1);
    }
  });

  test('a drag across the seam of a closed run reads on past it rather than jumping a whole length', () => {
    const circle = trackRun(arcShape({ center: { x: 50, y: 50 }, radius: 50, start: 0, end: 0 }));
    const frame = document.createElement('div');
    const onCircle = (deg: number) => {
      const a = (deg * Math.PI) / 180;
      return { clientX: 50 + 50 * Math.sin(a), clientY: 50 - 50 * Math.cos(a) };
    };
    const before = positionAt(frame, circle, onCircle(-2))!;
    const after = positionAt(frame, circle, onCircle(2), before)!;
    expect(Math.abs(after - before)).toBeCloseTo(circle.length * 4 / 360, 6);
  });

  test('a drag through the gap of a nearly closed run reads on past the end it left by, rather than jumping a length', () => {
    const open = trackRun(arcShape({ center: { x: 50, y: 50 }, radius: 50, start: 185, end: 175 }));
    const frame = document.createElement('div');
    const onCircle = (deg: number) => {
      const a = (deg * Math.PI) / 180;
      return { clientX: 50 + 50 * Math.sin(a), clientY: 50 - 50 * Math.cos(a) };
    };
    const read = createTravelReader(frame, open, onCircle(170));
    let at = 0;
    for (let deg = 171; deg <= 186; deg++) {
      const next = read(onCircle(deg), open);
      expect(Math.abs(next - at)).toBeLessThan(5);
      at = next;
    }
  });
});
