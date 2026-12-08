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
    presses.opened(held, undefined, {});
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
    presses.opened(widget(seen), undefined, {});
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
    presses.opened(widget(seen), undefined, {});
    fire('pointerup', 1);
    unwatch();
    expect(vi.getTimerCount()).toBe(0);
    expect(seen).toEqual(['cancel']);
  });

  it('a press from a pointer that already holds one cancels the old one at once', () => {
    const presses = createOpenPresses();
    const unwatch = presses.watch(window);
    const first: HudPointerEvent['type'][] = [];
    fire('pointerdown', 1);
    presses.opened(widget(first), undefined, {});
    fire('pointerdown', 1);
    expect(first).toEqual(['cancel']);
    unwatch();
  });

  it('a widget whose cancel throws stops no other in the same sweep', () => {
    const presses = createOpenPresses();
    const unwatch = presses.watch(window);
    const seen: HudPointerEvent['type'][] = [];
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    fire('pointerdown', 1);
    presses.opened({ ...widget([]), onPointer: () => { throw new Error('boom'); } }, undefined, {});
    fire('pointerdown', 2);
    presses.opened(widget(seen), undefined, {});
    window.dispatchEvent(new Event('blur'));
    vi.runAllTimers();
    expect(seen).toEqual(['cancel']);
    expect(error).toHaveBeenCalledOnce();
    error.mockRestore();
    unwatch();
  });

  it('a pointerdown before a blur does not label a later press', () => {
    const presses = createOpenPresses();
    const unwatch = presses.watch(window);
    const seen: HudPointerEvent['type'][] = [];
    fire('pointerdown', 1);
    window.dispatchEvent(new Event('blur'));
    presses.opened(widget(seen), undefined, {});
    fire('pointerup', 2);
    vi.runAllTimers();
    expect(seen).toEqual(['cancel']);
    unwatch();
  });

  it('unwatching cancels the presses still open', () => {
    const presses = createOpenPresses();
    const unwatch = presses.watch(window);
    const seen: HudPointerEvent['type'][] = [];
    fire('pointerdown', 1);
    presses.opened(widget(seen), undefined, {});
    unwatch();
    expect(seen).toEqual(['cancel']);
  });

  it('another gesture neither opens, drives, nor closes a held press', () => {
    const presses = createOpenPresses();
    const held = widget([]);
    const mouse = {};
    const touch = {};
    expect(presses.opened(held, undefined, mouse)).toBe(true);
    expect(presses.opened(held, undefined, touch)).toBe(false);
    expect(presses.drives(held, touch)).toBe(false);
    expect(presses.closed(held, touch)).toBe(false);
    expect(presses.closed(held, mouse)).toBe(true);
    expect(presses.drives(held, touch)).toBe(false);
  });
});
