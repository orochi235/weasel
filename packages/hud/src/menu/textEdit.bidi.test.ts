import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { bidi } from '@weasel-js/bidi';
import { registerBidi, registerShaper, type ShapedGlyph, type TextShaper } from '@weasel-js/text';
import { editKey, startEdit, type EditMods, type HudTextEdit } from './textEdit';
import { textLine } from './textWidth';
import { typedLine } from './typedLine';
import { outlineFace } from './menu.fixture';

/**
 * The arrows in right-to-left and mixed text, laid out by the renderer with the bidi engine in a face whose every
 * glyph is 7 px: they move the caret across the screen, as macOS's do.
 */

const entry = { kind: 'text' as const, key: 't', label: 'T', value: '', set: () => {} };
const laid = (draft: string) => textLine(draft, 14, 'Even');
const at = (draft: string, caret: number, anchor = caret): HudTextEdit => ({ ...startEdit(entry, draft), caret, anchor });
const press = (e: HudTextEdit, key: string, mods: EditMods = {}) => editKey(e, key, mods, laid(e.draft)).edit!;
/** Where `e`'s caret is drawn, line-local. */
const xOf = (e: HudTextEdit) => typedLine(e.draft, laid(e.draft).width, laid(e.draft)).xAt(e.caret, e.onNext);
/** The places ArrowRight (or ArrowLeft) visits from `e`, until the caret stops moving. */
function walk(e: HudTextEdit, key: string): HudTextEdit[] {
  const out = [e];
  for (let i = 0; i < 20; i++) {
    const next = press(out[out.length - 1]!, key);
    if (xOf(next) === xOf(out[out.length - 1]!)) return out;
    out.push(next);
  }
  return out;
}

/** Arabic letters as one 0.5 em glyph each, shaped right to left; anything else left to right. */
const arabic: TextShaper = {
  shape: (_face, text): ShapedGlyph[] => Array.from(text, (ch, i) => ({
    gid: ch.charCodeAt(0), cluster: i, advance: 0.5, dx: 0, dy: 0, rtl: /[؀-ۿ]/.test(ch),
  })),
  glyphD: () => null,
  hasFeature: () => false,
};

let drop: Array<() => void> = [];
beforeEach(async () => { drop = [await outlineFace('Even', 0.5), registerBidi(bidi), registerShaper(arabic)]; });
afterEach(() => { for (const d of drop) d(); });

describe('arrow keys in right-to-left text', () => {
  it.each([['Hebrew', 'שלום'], ['Arabic', 'سلام']])('step %s across the screen, one letter at a time', (_name, word) => {
    // Typed in full, the caret is after the last letter: at the line's left end.
    const right = walk(at(word, 4), 'ArrowRight');
    expect(right.map((e) => e.caret)).toEqual([4, 3, 2, 1, 0]);
    expect(right.map(xOf)).toEqual([0, 7, 14, 21, 28]);
    expect(walk(at(word, 0), 'ArrowLeft').map((e) => e.caret)).toEqual([0, 1, 2, 3, 4]);
  });

  it('extends a selection across the screen with Shift, and collapses one to its end drawn further that way', () => {
    expect(press(at('שלום', 0), 'ArrowLeft', { shift: true })).toMatchObject({ caret: 1, anchor: 0 });
    // Offsets 1..3 cover ל and ו; offset 3 is drawn left of offset 1.
    expect(press(at('שלום', 1, 3), 'ArrowLeft')).toMatchObject({ caret: 3, anchor: 3 });
    expect(press(at('שלום', 3, 1), 'ArrowRight')).toMatchObject({ caret: 1, anchor: 1 });
  });

  it('takes a word and the line by the paragraph\'s direction, and Home, End, Ctrl+B and Ctrl+F through the text', () => {
    const text = 'שלום עולם';
    expect(press(at(text, 0), 'ArrowLeft', { word: true }).caret).toBe(4);
    expect(press(at(text, 9), 'ArrowRight', { word: true }).caret).toBe(5);
    expect(press(at(text, 3), 'ArrowLeft', { line: true }).caret).toBe(9);
    expect(press(at(text, 3), 'ArrowRight', { line: true }).caret).toBe(0);
    expect(press(at(text, 3), 'Home').caret).toBe(0);
    expect(press(at(text, 3), 'End').caret).toBe(9);
    expect(press(at(text, 3), 'b', { ctrl: true }).caret).toBe(2);
    expect(press(at(text, 3), 'f', { ctrl: true }).caret).toBe(4);
  });
});

describe('arrow keys in mixed-direction text', () => {
  // "ab" then "שם", drawn a b ם ש: the end of "ab" and the start of "שם" are offset 2, drawn after b or right of ש.
  it('visit every place between drawn letters, left to right and back, drawing the caret at each', () => {
    const right = walk(at('abשם', 0), 'ArrowRight');
    expect(right.map((e) => [e.caret, e.onNext === true])).toEqual([[0, false], [1, false], [2, false], [3, false], [2, true]]);
    expect(right.map(xOf)).toEqual([0, 7, 14, 21, 28]);
    const left = walk(right[right.length - 1]!, 'ArrowLeft');
    expect(left.map(xOf)).toEqual([28, 21, 14, 7, 0]);
    expect(left.map((e) => e.caret)).toEqual([2, 3, 4, 1, 0]);
  });

  it('forgets which side the caret was drawn on once anything is typed', () => {
    const typed = editKey({ ...at('abשם', 2), onNext: true }, 'x').edit!;
    expect(typed.onNext).toBeUndefined();
  });
});

it('collapses a selection to the visual edge where it started', () => {
  const anchor: HudTextEdit = { ...at('abשם', 2), onNext: true, anchorOnNext: true };
  const selected = press(anchor, 'ArrowLeft', { shift: true });
  expect(xOf(selected)).toBeLessThan(xOf(anchor));
  expect(xOf(press(selected, 'ArrowRight'))).toBe(xOf(anchor));
  expect(xOf(press(selected, 'ArrowLeft'))).toBe(xOf(selected));
});
