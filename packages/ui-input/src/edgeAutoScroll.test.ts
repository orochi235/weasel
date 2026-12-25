import { describe, expect, it } from 'vitest';
import { createEdgeAutoScroll, EDGE_SCROLL_SPEED, type EdgeScrollBox } from './edgeAutoScroll';
import type { Span } from './span';

/** A box showing `view` px of content `content` px long, scrolled to `at`, its top edge on screen at `top`. */
function fakeBox(top: number, view: number, content: number, at = 0) {
  const box = {
    at,
    top,
    span: (): Span => ({ from: box.top, to: box.top + view }),
    scrollBy(delta: number): number {
      const next = Math.max(0, Math.min(content - view, box.at + delta));
      const moved = next - box.at;
      box.at = next;
      return moved;
    },
  };
  return box satisfies EdgeScrollBox & { at: number };
}

/** Runs `frames` frames `ms` apart, from time 0. */
function run(scroll: ReturnType<typeof createEdgeAutoScroll>, frames: number, ms = 16, from = 0): boolean[] {
  return Array.from({ length: frames }, (_, i) => scroll.frame(from + i * ms));
}

describe('createEdgeAutoScroll', () => {
  it('is still with the pointer clear of every edge, and asks for no more frames', () => {
    const box = fakeBox(0, 200, 1000);
    const scroll = createEdgeAutoScroll({ boxes: () => [box], pointer: () => 100 });
    expect(run(scroll, 5)).toEqual([false, false, false, false, false]);
    expect(box.at).toBe(0);
  });

  it('scrolls at a speed set by frame time, not frame rate', () => {
    const at60 = fakeBox(0, 200, 10_000);
    const at120 = fakeBox(0, 200, 10_000);
    run(createEdgeAutoScroll({ boxes: () => [at60], pointer: () => 200 }), 61, 1000 / 60);
    run(createEdgeAutoScroll({ boxes: () => [at120], pointer: () => 200 }), 121, 1000 / 120);
    expect(at60.at).toBeGreaterThan(EDGE_SCROLL_SPEED - 2);
    expect(at60.at).toBeLessThanOrEqual(EDGE_SCROLL_SPEED);
    expect(Math.abs(at60.at - at120.at)).toBeLessThanOrEqual(1);
  });

  it('scrolls nothing on its first frame, which has no time before it', () => {
    const box = fakeBox(0, 200, 1000);
    const scroll = createEdgeAutoScroll({ boxes: () => [box], pointer: () => 200 });
    expect(scroll.frame(5000)).toBe(true);
    expect(box.at).toBe(0);
  });

  it('keeps full speed with the pointer past the edge, and scrolls up past the top', () => {
    const atEdge = fakeBox(0, 200, 10_000);
    const past = fakeBox(0, 200, 10_000);
    run(createEdgeAutoScroll({ boxes: () => [atEdge], pointer: () => 200 }), 11);
    run(createEdgeAutoScroll({ boxes: () => [past], pointer: () => 900 }), 11);
    expect(past.at).toBe(atEdge.at);
    const up = fakeBox(0, 200, 10_000, 5000);
    run(createEdgeAutoScroll({ boxes: () => [up], pointer: () => -300 }), 11);
    expect(up.at).toBe(5000 - atEdge.at);
  });

  it('moves a slow push by whole pixels, carrying the fraction', () => {
    const box = fakeBox(0, 200, 10_000);
    const moves: number[] = [];
    const scroll = createEdgeAutoScroll({
      boxes: () => [{ span: box.span, scrollBy: (d) => { moves.push(d); return box.scrollBy(d); } }],
      // 47 px in from the bottom of a 48 px margin: a push of 1/48, 0.4 px a frame at 16 ms.
      pointer: () => 153,
    });
    run(scroll, 51);
    expect(moves.every((d) => Number.isInteger(d))).toBe(true);
    expect(box.at).toBeGreaterThan(15);
  });

  it('stops at the scroll limit and keeps asking while the pointer pushes', () => {
    const box = fakeBox(0, 200, 300, 90);
    const scroll = createEdgeAutoScroll({ boxes: () => [box], pointer: () => 250 });
    expect(run(scroll, 20).every(Boolean)).toBe(true);
    expect(box.at).toBe(100);
  });

  it('never scrolls past the wall of what the drag can land on', () => {
    const box = fakeBox(0, 200, 10_000);
    // The last row a drop can land beside ends at content 500, on screen 500 − scroll.
    const scroll = createEdgeAutoScroll({
      boxes: () => [box], pointer: () => 220, wall: () => ({ from: -Infinity, to: 500 - box.at }),
    });
    run(scroll, 60);
    expect(box.at).toBe(300);
  });

  it('scrolls the innermost box that can still move, then the next out', () => {
    const outer = fakeBox(0, 400, 2000);
    const inner = fakeBox(100, 200, 260);
    const scrolled: string[] = [];
    const scroll = createEdgeAutoScroll({
      boxes: () => [inner, outer],
      // At the inner box's bottom edge, which is well inside the outer's margin too (400 − 48).
      pointer: () => 380,
      onScroll: (b) => scrolled.push(b === inner ? 'inner' : 'outer'),
    });
    run(scroll, 30);
    expect(inner.at).toBe(60);
    expect(scrolled[0]).toBe('inner');
    expect(scrolled.at(-1)).toBe('outer');
    expect(outer.at).toBeGreaterThan(0);
  });

  it('leaves an outer box alone where the pointer pushes only the inner one', () => {
    const outer = fakeBox(0, 1000, 5000);
    const inner = fakeBox(100, 200, 260, 60);
    const scroll = createEdgeAutoScroll({ boxes: () => [inner, outer], pointer: () => 290 });
    run(scroll, 30);
    expect(outer.at).toBe(0);
  });

  it('stops where it is when the pointer leaves the edge, and a rebase drops the time between', () => {
    const box = fakeBox(0, 200, 10_000);
    let p = 200;
    const scroll = createEdgeAutoScroll({ boxes: () => [box], pointer: () => p });
    run(scroll, 11);
    const held = box.at;
    p = 100;
    expect(scroll.frame(200)).toBe(false);
    expect(box.at).toBe(held);
    p = 200;
    scroll.frame(60_000);
    expect(box.at).toBe(held);
    scroll.rebase();
    scroll.frame(120_000);
    scroll.frame(120_016);
    expect(box.at - held).toBeLessThanOrEqual(Math.ceil(EDGE_SCROLL_SPEED * 0.016));
  });

  it('counts a stalled frame as no longer than a tenth of a second', () => {
    const box = fakeBox(0, 200, 100_000);
    const scroll = createEdgeAutoScroll({ boxes: () => [box], pointer: () => 200 });
    scroll.frame(0);
    scroll.frame(10_000);
    expect(box.at).toBe(EDGE_SCROLL_SPEED / 10);
  });

  it('scrolls nothing with no pointer reading', () => {
    const box = fakeBox(0, 200, 1000);
    const scroll = createEdgeAutoScroll({ boxes: () => [box], pointer: () => null });
    expect(run(scroll, 3)).toEqual([false, false, false]);
  });
});
