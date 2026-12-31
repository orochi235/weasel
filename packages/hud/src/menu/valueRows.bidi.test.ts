import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bidi } from '@weasel-js/bidi';
import type { OpenMenu } from '@weasel-js/routing';
import { registerBidi } from '@weasel-js/text';
import type { MenuTextEntry } from '@weasel-js/menu';
import type { HudKeyEvent } from '../widget';
import { THEME_METRICS as m, outlineFace } from './menu.fixture';
import { createMenuWidget } from './menuWidget';
import { typedLine } from './typedLine';
import { caretAt, caretX } from './valueRows';
import { startEdit } from './textEdit';
import { textLine } from './textWidth';

/** Text laid out by the renderer in a face whose every glyph is 7 px wide. */
const lineOf = (t: string) => textLine(t, 14, 'Even');
const keydown = (key: string): HudKeyEvent => ({
  type: 'keydown', key, code: key, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, repeat: false, native: null,
});

let unregister: () => void;
let dropFace: () => void;
beforeEach(async () => { dropFace = await outlineFace('Even', 0.5); unregister = registerBidi(bidi); });
afterEach(() => { unregister(); dropFace(); });

function hebrewRow() {
  const row: MenuTextEntry = { kind: 'text', key: 'name', label: 'Name', value: '', set: vi.fn() };
  const open: OpenMenu = { seq: 1, source: 'pointer', client: { x: 100, y: 100 }, entries: [row] };
  const w = createMenuWidget({
    open, close: vi.fn(), toCanvas: (p) => p, canvasSize: () => ({ width: 800, height: 600 }), measure: (t) => lineOf(t), onChange: () => {},
  });
  const type = (keys: readonly string[]) => { for (const k of keys) w.onKey!(keydown(k)); };
  const click = (x: number, y: number) => {
    w.onPointer({ type: 'down', x, y, native: null });
    w.onPointer({ type: 'up', x, y, native: null });
  };
  return { row, w, type, click };
}

describe('a HUD text row typed into in Hebrew', () => {
  it('moves the caret right with ArrowRight, back through the text', () => {
    const { w, type } = hebrewRow();
    type(['ArrowDown', 'Enter', 'ש', 'ל', 'ו', 'ם']);
    const at = () => w.textInput!.read()!.rect.x;
    const start = at();
    type(['ArrowRight']);
    expect(at()).toBe(start + 7);
    type(['ArrowLeft', 'ArrowLeft']);
    expect(at()).toBe(start);
  });

  it('puts the caret at the line\'s left end, and a click on a character\'s left half after it', () => {
    const { row, w, type, click } = hebrewRow();
    type(['ArrowDown', 'Enter', 'ש', 'ל', 'ו', 'ם']);
    const p = w.bounds;
    const right = p.x + p.width - m.padX - 3;
    const left = right - 4 * 7;
    expect(w.textInput!.read()!.rect.x).toBe(left + 1);

    // Right to left, the second character (ל) is the second cell from the right: [right - 14, right - 7].
    click(right - 14 + 2, p.y + m.padY + m.rowHeight / 2);
    type(['X', 'Enter']);
    expect(row.set).toHaveBeenCalledExactlyOnceWith('שלXום');
  });
});

describe('typedLine', () => {
  it('splits a selection that crosses a change of direction into one span per stretch', () => {
    // "ab" then "שם": the Hebrew stretch reads right to left after the Latin one.
    const line = typedLine('abשם', 100, lineOf('abשם'));
    expect(line.left).toBe(72);
    expect(line.xAt(2)).toBe(86);
    expect(line.xAt(3)).toBe(93);
    expect(line.spans(1, 3)).toEqual([[79, 86], [93, 100]]);
  });

  it('puts a click at the right edge of the first Hebrew letter after a Latin stretch before that letter, on that side', () => {
    const right = 200 - m.padX - 3;
    expect(caretAt('abשם', 200, m, right, lineOf)).toEqual({ at: 2, onNext: true });
    expect(caretAt('abשם', 200, m, right - 14, lineOf)).toEqual({ at: 2 });
  });

  it('places offsets left to right with no engine registered', () => {
    unregister();
    const line = typedLine('abc', 100, lineOf('abc'));
    expect([0, 1, 2, 3].map((i) => line.xAt(i))).toEqual([79, 86, 93, 100]);
  });
});

it.each([
  { direction: 'ltr', word: 'abc', edge: 80 },
  { direction: 'rtl', word: 'שלום', edge: 120 },
] as const)('holds the $direction caret inside the panel when trailing spaces hang', ({ direction, word, edge }) => {
  const { row } = hebrewRow();
  const metrics = { ...m, direction };
  const short = startEdit(row, word + ' ');
  const long = startEdit(row, word + ' '.repeat(12));
  const x = (edit: typeof short) => caretX(edit, 200, metrics, lineOf, edge);
  expect(x(short)).toBeGreaterThan(1);
  expect(x(short)).toBeLessThan(199);
  expect(x(long)).toBeGreaterThanOrEqual(1);
  expect(x(long)).toBeLessThanOrEqual(199);
  if (direction === 'rtl') expect(x(short)).toBeCloseTo(m.padX + 4 - lineOf(' ').width);
});
