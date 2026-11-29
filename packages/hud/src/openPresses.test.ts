import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createOpenPresses } from './openPresses';
import type { HudPointerEvent, Widget } from './widget';

function widget(seen: HudPointerEvent['type'][]): Widget {
  return {
    id: 'w', bounds: { x: 0, y: 0, width: 10, height: 10 }, hidden: false,
    draw: () => [], hitTest: () => true, onPointer: (e) => { seen.push(e.type); }, dispose: () => {},
  };
}

function fire(type: string, pointerId: number): void {
  const ev = new Event(type, { bubbles: true });
  Object.assign(ev, { pointerId });
  window.dispatchEvent(ev);
}

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe('createOpenPresses', () => {
  it('a release by another pointer leaves a held press open', () => {
    const presses = createOpenPresses();
    const unwatch = presses.watch(window);
    const seen: HudPointerEvent['type'][] = [];
    const held = widget(seen);
    fire('pointerdown', 1);
    presses.opened(held);
    fire('pointerdown', 2);
    fire('pointerup', 2);
    fire('pointercancel', 3);
    vi.runAllTimers();
    expect(seen).toEqual([]);
    fire('pointerup', 1);
    vi.runAllTimers();
    expect(seen).toEqual(['cancel']);
    unwatch();
  });

  it('a window blur closes every press made in it', () => {
    const presses = createOpenPresses();
    const unwatch = presses.watch(window);
    const seen: HudPointerEvent['type'][] = [];
    fire('pointerdown', 1);
    presses.opened(widget(seen));
    window.dispatchEvent(new Event('blur'));
    vi.runAllTimers();
    expect(seen).toEqual(['cancel']);
    unwatch();
  });

  it('unwatching drops a sweep its release had queued', () => {
    const presses = createOpenPresses();
    const unwatch = presses.watch(window);
    const seen: HudPointerEvent['type'][] = [];
    fire('pointerdown', 1);
    presses.opened(widget(seen));
    fire('pointerup', 1);
    unwatch();
    vi.runAllTimers();
    expect(seen).toEqual([]);
  });
});
