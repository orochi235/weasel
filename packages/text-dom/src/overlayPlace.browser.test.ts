/**
 * Where an unwrapped overlay sets its ink, against a real layout engine: the
 * canvas aligns each line on its ink and lets trailing spaces and tabs hang,
 * so typing spaces at the end of a right-aligned or centered label must not
 * move its words, on the last line or before a forced break.
 */
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { registerCanvasFont } from '@weasel-js/font';
import { resolveTextStyle, type TextStyle } from '@weasel-js/text';
import { applyOverlayStyle } from './overlayStyle';
import { mountOverlayBoxes, placeOverlay, type OverlayBoxes } from './overlayPlace';
import type { TextEditScreenPose } from './textEditTypes';

const POSE = { x: 40, y: 40, width: 120, height: 60, fontSize: 20 };
let container: HTMLDivElement;
let boxes: OverlayBoxes | null = null;

beforeAll(() => {
  registerCanvasFont('Arial');
  container = document.createElement('div');
  Object.assign(container.style, { position: 'fixed', left: '0px', top: '0px', width: '600px', height: '400px' });
  document.body.style.margin = '0';
  document.body.appendChild(container);
});

afterEach(() => { boxes?.remove(); boxes = null; });

function overlay(text: string, style: TextStyle, pose: Partial<TextEditScreenPose> = {}): HTMLDivElement {
  boxes?.remove();
  const el = document.createElement('div');
  el.textContent = text;
  boxes = mountOverlayBoxes(container, el);
  const resolved = resolveTextStyle({ fontFamily: 'Arial', fontSize: 20, wrap: false, ...style });
  applyOverlayStyle(el, resolved);
  placeOverlay(el, boxes, { ...POSE, ...pose }, null, resolved);
  return el;
}

/** Screen box of characters `[from, to)` of the overlay's text. */
function ink(el: HTMLElement, from: number, to: number): DOMRect {
  const range = document.createRange();
  range.setStart(el.firstChild!, from);
  range.setEnd(el.firstChild!, to);
  return range.getBoundingClientRect();
}

/** How many lines the overlay's visible characters sit on. */
function lineCount(el: HTMLElement): number {
  const text = el.textContent!;
  const tops = new Set<number>();
  for (let i = 0; i < text.length; i++) if (!/\s/.test(text[i]!)) tops.add(Math.round(ink(el, i, i + 1).top));
  return tops.size;
}

describe('an unwrapped overlay hangs trailing white space, as the canvas does', () => {
  for (const align of ['right', 'center'] as const) {
    it(`keeps a ${align}-aligned word where it is as spaces are typed after it`, () => {
      const bare = ink(overlay('Total', { align }), 0, 5);
      const spaced = ink(overlay('Total   ', { align }), 0, 5);
      expect(spaced.left).toBeCloseTo(bare.left, 0);
      const anchor = POSE.x + POSE.width * (align === 'right' ? 1 : 0.5);
      expect(align === 'right' ? bare.right : (bare.left + bare.right) / 2).toBeCloseTo(anchor, 0);
    });

    it(`keeps a ${align}-aligned word put when its trailing spaces sit before a forced break`, () => {
      const bare = ink(overlay('Total\nab', { align }), 0, 5);
      const spaced = overlay('Total   \nab', { align });
      expect(ink(spaced, 0, 5).left).toBeCloseTo(bare.left, 0);
      expect(lineCount(spaced)).toBe(2);
    });

    it(`keeps a ${align}-aligned longest line put when it is the one with trailing spaces`, () => {
      const text = 'wide words here';
      const bare = ink(overlay(`${text}\nab`, { align }), 0, text.length);
      const spaced = overlay(`${text}    \nab`, { align });
      expect(ink(spaced, 0, text.length).left).toBeCloseTo(bare.left, 0);
      expect(lineCount(spaced)).toBe(2);
    });
  }

  it('hangs trailing tabs too', () => {
    const bare = ink(overlay('Total', { align: 'right' }), 0, 5);
    expect(ink(overlay('Total\t\t', { align: 'right' }), 0, 5).left).toBeCloseTo(bare.left, 0);
  });

  it('hangs a right-to-left line\'s trailing spaces at its left', () => {
    const word = '\u05e9\u05dc\u05d5\u05dd';
    const bare = ink(overlay(word, { align: 'left', direction: 'rtl' }), 0, 4);
    expect(ink(overlay(`${word}   `, { align: 'left', direction: 'rtl' }), 0, 4).left).toBeCloseTo(bare.left, 0);
  });

  it('never wraps a line longer than its box', () => {
    const el = overlay('a line much longer than the box it sits in', { align: 'right' });
    expect(lineCount(el)).toBe(1);
  });

  it('keeps the word put at a zoom', () => {
    const pose = { width: 60, fontSize: 10, zoom: 2 };
    const bare = ink(overlay('Total', { align: 'right', fontSize: 10 }, pose), 0, 5);
    const spaced = ink(overlay('Total   ', { align: 'right', fontSize: 10 }, pose), 0, 5);
    expect(spaced.left).toBeCloseTo(bare.left, 0);
    expect(bare.right).toBeCloseTo(POSE.x + 60 * 2, 0);
  });

  it('keeps the word put in a node that clips its text', () => {
    const clip = { clip: { top: 4, right: 4, bottom: 4, left: 4 } };
    for (const align of ['right', 'center'] as const) {
      const bare = ink(overlay('Total', { align }, clip), 0, 5);
      const spaced = overlay('Total   ', { align }, clip);
      expect(ink(spaced, 0, 5).left).toBeCloseTo(bare.left, 0);
      expect(lineCount(spaced)).toBe(1);
    }
    const long = overlay('a line much longer than the box it sits in   ', { align: 'right' }, clip);
    expect(lineCount(long)).toBe(1);
  });
});
