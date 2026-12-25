/**
 * The starvation retry, per set of pages: a glyph that found no room while its pages refilled bakes again once they
 * settle, unless the same working set already emptied them for nothing.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BmFontChar } from '../FontAtlas';
import { PAGE_SIZE, _resetPagesForTests } from './dynamicPages';
import {
  noteRequest, onPagesEmptied, onSharpPagesEmptied, requestBake, resetBakeBudget, retryStarved, _resetBakeQueueForTests,
} from './bakeQueue';
import { subscribeGlyphReady, _clearGlyphReadySubscribers } from '../glyphReady';

/** A color glyph a page wide, so four fill the pages. */
const raster = { width: PAGE_SIZE, height: PAGE_SIZE, rgba: new Uint8ClampedArray(PAGE_SIZE * PAGE_SIZE * 4), left: 0, top: 0, advance: 1 };

/** Glyphs measured once each and forgotten when their pages empty, as a face's are. */
function glyphs(sharp: boolean): { records: Map<number, BmFontChar>; ask(ids: readonly number[]): void } {
  const records = new Map<number, BmFontChar>();
  return {
    records,
    ask(ids) {
      for (const id of ids) {
        const cached = records.get(id);
        if (cached) {
          noteRequest(sharp ? 'sharp' : 'color');
          if (cached.page === -1) retryStarved(cached);
          continue;
        }
        const char: BmFontChar = { id, x: 0, y: 0, width: 0, height: 0, xoffset: 0, yoffset: 0, xadvance: 1, page: -1, color: true };
        records.set(id, char);
        requestBake(char, raster, sharp);
      }
    },
  };
}

let color: ReturnType<typeof glyphs>;
let sharp: ReturnType<typeof glyphs>;
const FIVE = [1, 2, 3, 4, 5];
const frame = (ask: () => void): void => {
  resetBakeBudget(Infinity);
  ask();
  vi.runAllTimers();
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  _resetBakeQueueForTests();
  _resetPagesForTests();
  _clearGlyphReadySubscribers();
  color = glyphs(false);
  sharp = glyphs(true);
  onPagesEmptied(() => { color.records.clear(); sharp.records.clear(); });
  onSharpPagesEmptied(() => sharp.records.clear());
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

/** Pages filled, emptied, and refilled by text needing one glyph more than they hold, which leaves glyph 5 starved. */
function starveFifth(set: ReturnType<typeof glyphs>): void {
  frame(() => set.ask(FIVE));
  frame(() => set.ask(FIVE));
  expect(set.records.get(5)!.page).toBe(-1);
}

describe('the starvation retry', () => {
  it('gives a starved glyph its room back once the text shrinks to it, though no new glyph is measured', () => {
    starveFifth(color);
    // Its retry empties the pages, it starves again, and the same text is then held off.
    for (let i = 0; i < 6; i++) frame(() => color.ask(FIVE));
    expect(color.records.get(5)!.page).toBe(-1);
    for (let i = 0; i < 3; i++) frame(() => color.ask([5]));
    expect(color.records.get(5)!.page).toBe(0);
  });

  it('holds off text that needs more than the pages hold after one emptying', () => {
    const notified = vi.fn();
    starveFifth(color);
    subscribeGlyphReady(notified);
    for (let i = 0; i < 8; i++) frame(() => color.ask(FIVE));
    expect(notified).toHaveBeenCalledTimes(1);
  });

  it('keeps one set of pages blocked without blocking another', () => {
    starveFifth(color);
    // The sharp set overflows, retries, and overflows again while the color text is off screen.
    for (let i = 0; i < 6; i++) frame(() => sharp.ask(FIVE));
    expect(sharp.records.get(5)!.page).toBe(-1);
    for (let i = 0; i < 3; i++) frame(() => color.ask([5]));
    expect(color.records.get(5)!.page).toBe(0);
  });

  it('asks for a frame when the pages settle with a starved glyph that would now bake', () => {
    starveFifth(color);
    const notified = vi.fn();
    subscribeGlyphReady(notified);
    resetBakeBudget();
    resetBakeBudget();
    vi.runAllTimers();
    expect(notified).toHaveBeenCalledTimes(1);
    resetBakeBudget();
    vi.runAllTimers();
    expect(notified).toHaveBeenCalledTimes(1);
  });

  it('asks for no frame when the pages settle with nothing starved', () => {
    frame(() => color.ask(FIVE));
    frame(() => color.ask([1, 2]));
    const notified = vi.fn();
    subscribeGlyphReady(notified);
    resetBakeBudget();
    resetBakeBudget();
    vi.runAllTimers();
    expect(notified).not.toHaveBeenCalled();
  });
});
