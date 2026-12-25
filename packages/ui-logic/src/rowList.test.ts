import { describe, expect, it } from 'vitest';
import { listMode, measureRowList, rowAtY, rowSpansOf } from './rowList';
import { LIST_END, withCutMoved } from './cuts';
import { exactly, UNBOUNDED, type MeasureEnv } from './measure';

const TOKENS: Record<string, string> = {
  '--wzl-control-h': '24px', '--wzl-space-4': '8px', '--wzl-space-6': '12px', '--wzl-font-size-sm': '10px', '--wzl-leading-snug': '1.3',
  '--wzl-space-1': '2px', '--wzl-space-2': '4px', '--wzl-font-size-xs': '8px',
};
const env: MeasureEnv = {
  token: (n) => TOKENS[n],
  text: (t) => ({ width: t.length * 5, ascent: 10, descent: 3 }),
};

it('moves every slot for the same visible cut without disturbing later cuts', () => {
  const ids = ['a', 'b', 'c', 'd'];
  expect(withCutMoved(ids, ['b', 'b'], 'b', 2)).toEqual(['c', 'c']);
  expect(withCutMoved(ids, ['b', 'b', 'd'], 'b', 2)).toEqual(['c', 'c', 'd']);
});

describe('listMode', () => {
  it('is a grid with row controls or activation alone, a listbox with selection, else a list', () => {
    expect(listMode({})).toBe('list');
    expect(listMode({ selectionMode: 'single' })).toBe('listbox');
    expect(listMode({ selectionMode: 'multiple', activatable: true })).toBe('listbox');
    expect(listMode({ selectionMode: 'single', split: true })).toBe('grid');
    expect(listMode({ split: true })).toBe('list');
    expect(listMode({ activatable: true })).toBe('grid');
    expect(listMode({ selectionMode: 'single', controls: true })).toBe('grid');
  });
});

describe('measureRowList', () => {
  const rows = [
    { id: 'a', label: 'Alpha', leadingWidth: 12 },
    { id: 'b', label: 'Be', trailingWidth: 20 },
  ];

  it('stacks control-height rows a pixel apart, as wide as the widest row', () => {
    const m = measureRowList({ rows }, UNBOUNDED, env);
    // Alpha: 8 + 12 + 8 + 25 + 8 = 61; Be: 8 + 10 + 8 + 20 + 8 = 54.
    expect([m.width, m.height]).toEqual([61, 49]);
    expect(m.layout.rows[1]!.rect).toEqual({ x: 0, y: 25, width: 61, height: 24 });
    // Line 13 tall (10px × 1.3) in a 24px row: 5.5 down, and the 13px face fills it.
    expect(m.baseline).toBeCloseTo(5.5 + 10);
  });

  it('carries each row\'s label text as it measured it, its white space collapsed', () => {
    const m = measureRowList({ rows: [{ id: 'a', label: ' Layer    one ' }] }, UNBOUNDED, env);
    expect(m.layout.rows[0]!.labelText).toBe('Layer one');
  });

  it('lets the label fill what the leading and trailing parts leave', () => {
    const m = measureRowList({ rows }, exactly(200, 49), env);
    const [a, b] = m.layout.rows;
    expect(a!.leading).toEqual({ x: 8, y: 0, width: 12, height: 24 });
    expect(a!.label).toMatchObject({ x: 28, width: 164 });
    expect(b!.trailing).toEqual({ x: 172, y: 25, width: 20, height: 24 });
    expect(b!.label).toMatchObject({ x: 8, width: 156 });
  });

  it('measures the empty state as its padded line', () => {
    const m = measureRowList({ rows: [] }, UNBOUNDED, env);
    expect(m.width).toBe(5 + 16);
    expect(m.height).toBeCloseTo(13 + 24);
    expect(m.layout.empty).toMatchObject({ x: 8, y: 12, width: 5 });
    expect(m.layout.empty!.height).toBeCloseTo(13);
  });

  it('finds the row under a point, and none in the gap between rows', () => {
    const { layout } = measureRowList({ rows }, UNBOUNDED, env);
    expect(rowAtY(layout, 3)).toBe(0);
    expect(rowAtY(layout, 24.5)).toBeNull();
    expect(rowAtY(layout, 30)).toBe(1);
    expect(rowAtY(layout, 60)).toBeNull();
  });

  it('measures a million rows without overflowing the call stack', () => {
    const many = Array.from({ length: 1_000_000 }, (_, i) => ({ id: `r${i}`, label: i === 5 ? 'Longest' : 'A' }));
    expect(measureRowList({ rows: many }, UNBOUNDED, env).width).toBe(measureRowList({ rows: [many[5]!] }, UNBOUNDED, env).width);
  });
});

describe('the empty state', () => {
  it.each(['', '  '])('uses only padding for a blank message (%j)', (empty) => {
    const m = measureRowList({ rows: [], empty }, UNBOUNDED, env);
    expect(m.height).toBe(24);
    expect(m.baseline).toBe(m.height);
    expect(m.layout.emptyLines).toEqual([]);
  });

  it('is measured in italic, as ItemList sets it', () => {
    const styled: MeasureEnv = { ...env, text: (t, f) => ({ width: t.length * (f.style === 'italic' ? 6 : 5), ascent: 10, descent: 3 }) };
    expect(measureRowList({ rows: [], empty: 'None' }, UNBOUNDED, styled).width).toBe(4 * 6 + 8 * 2);
  });
});

describe('measureRowList with cuts and group heads', () => {
  const rows = ['Alpha', 'Bravo', 'Charlie', 'Delta'].map((label) => ({ id: label[0]!.toLowerCase(), label }));
  const cuts = { names: ['c'], editable: true, label: () => 'Go' };
  const head = (g: { index: number }) => `G${g.index}`;

  it('stacks each group\'s bar and head ahead of its rows, a pixel apart', () => {
    const m = measureRowList({ rows, cuts, head }, { minWidth: 100, maxWidth: 100, minHeight: 0, maxHeight: Infinity }, env);
    const { rows: r, cuts: [bar], heads } = m.layout;
    // A head: one 8px line at 1.3 under a 4px inset. A bar: its 10px grip, over the 8px label and the 9px floor.
    expect(heads.map((h) => [h.rect.y, h.rect.height])).toEqual([[0, 14.4], [76.4, 14.4]].map((pair) => pair.map((n) => expect.closeTo(n))));
    expect(r.map((b) => b.rect.y)).toEqual([15.4, 40.4, 91.8, 116.8].map((y) => expect.closeTo(y)));
    expect(bar!.rect).toEqual({ x: 0, y: expect.closeTo(65.4), width: 100, height: 10 });
    expect(m.height).toBeCloseTo(140.8);
    expect(m.baseline).toBeCloseTo(4 + (10.4 - 13) / 2 + 10);
    expect(heads[1]!.content).toMatchObject({ x: 8, width: 84 });
    expect(heads[1]!.lines).toEqual(['G1']);
  });

  it('lays a bar\'s grip, label, and line along it, the line split either side of the label', () => {
    const { cuts: [bar] } = measureRowList({ rows, cuts }, { minWidth: 100, maxWidth: 100, minHeight: 0, maxHeight: Infinity }, env).layout;
    expect(bar).toMatchObject({ cut: 'c', slot: 0, gap: 2, labelText: 'Go' });
    expect(bar!.grip).toMatchObject({ x: 2, width: 5, height: 10 });
    expect(bar!.lines.map((l) => [l.x, l.width, l.height])).toEqual([[11, 31.5, 1], [60.5, 31.5, 1]]);
    expect(bar!.label).toMatchObject({ x: 46.5, width: 10, height: 8 });
  });

  it('reserves both lines around a whitespace-only cut label', () => {
    const { cuts: [bar] } = measureRowList({ rows, cuts: { ...cuts, label: () => ' ' } }, UNBOUNDED, env).layout;
    expect(bar!.lines).toHaveLength(2);
    expect(bar!.label?.width).toBe(0);
  });

  it('draws no grip on cuts that do not edit, and a spinner on a busy one', () => {
    const { cuts: [bar] } = measureRowList({ rows, cuts: { names: ['c'], busy: () => true } }, UNBOUNDED, env).layout;
    expect(bar!.grip).toBeUndefined();
    expect(bar!.spinner).toMatchObject({ width: 10, height: 10 });
    expect(bar!.lines).toHaveLength(2);
  });

  it('wraps Japanese headings and empty messages without spaces', () => {
    const text = '日本語見出し';
    const c = exactly(31, 100);
    expect(measureRowList({ rows, head: () => text }, c, env).layout.heads[0]!.lines).toEqual(['日本語', '見出し']);
    expect(measureRowList({ rows: [], empty: text }, c, env).layout.emptyLines).toEqual(['日本語', '見出し']);
  });

  it('wraps a text head at the list\'s width', () => {
    const { heads: [h] } = measureRowList({ rows, head: () => 'one two three' }, { minWidth: 56, maxWidth: 56, minHeight: 0, maxHeight: Infinity }, env).layout;
    // 40px of room: "one two" is 35 wide, "one two three" 65.
    expect(h!.lines).toEqual(['one two', 'three']);
    expect(h!.rect.height).toBeCloseTo(4 + 2 * 10.4);
  });

  it('takes a head\'s size where it is not text', () => {
    const { heads: [h] } = measureRowList({ rows, head: () => ({ width: 30, height: 20 }) }, UNBOUNDED, env).layout;
    expect(h!.rect.height).toBe(24);
    expect(h!.lines).toBeUndefined();
  });

  it('draws a cut at the end after the last row', () => {
    const { cuts: [bar], rows: r } = measureRowList({ rows, cuts: { names: [LIST_END], minGroup: 0 } }, UNBOUNDED, env).layout;
    expect(bar!.gap).toBe(4);
    expect(bar!.rect.y).toBeCloseTo(r[3]!.rect.y + 25);
  });

  it('runs along x: each part as wide as its content, the list as tall as its tallest', () => {
    const m = measureRowList({ rows, cuts, head, axis: 'x' }, UNBOUNDED, env);
    const { rows: r, cuts: [bar], heads } = m.layout;
    // Alpha: 8 + 25 + 8. A head: "G0" and its insets, 26. A bar standing upright: its grip, label, and insets, 42 tall.
    expect(r.map((b) => [b.rect.x, b.rect.width])).toEqual([[27, 41], [69, 41], [148, 51], [200, 41]]);
    expect(heads.map((h) => [h.rect.x, h.rect.width, h.rect.height])).toEqual([[0, 26, 42], [121, 26, 42]]);
    expect(bar!.rect).toEqual({ x: 111, y: 0, width: 9, height: 42 });
    expect(r[0]!.rect.height).toBe(24);
    expect([m.width, m.height]).toEqual([241, 42]);
    expect(bar!.grip).toMatchObject({ y: 2, height: 10, width: 5 });
    expect(bar!.label).toMatchObject({ width: 8, height: 10 });
    expect(rowSpansOf(m.layout)[1]).toEqual({ start: 69, end: 110 });
  });
});

it('measures suppressed and sized empty messages without a text line', () => {
  const blank = measureRowList({ rows: [], empty: '' }, UNBOUNDED, env);
  const sized = measureRowList({ rows: [], empty: { width: 100, height: 24 } }, UNBOUNDED, env);
  expect(blank.layout.emptyLines).toEqual([]);
  expect(blank.layout.empty?.height).toBe(0);
  expect(sized.layout.emptyLines).toBeUndefined();
  expect(sized.layout.empty).toMatchObject({ width: 100, height: 24 });
  expect(sized.height - blank.height).toBe(24);
});

it('drops an unused soft hyphen from an empty message that fits its line', () => {
  expect(measureRowList({ rows: [], empty: 'no\u00adthing' }, UNBOUNDED, env).layout.emptyLines).toEqual(['nothing']);
});
