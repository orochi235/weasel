import { describe, expect, it } from 'vitest';
import type { DrawCommand, TextDrawCommand } from '@weasel-js/core/renderer';
import { resolveTheme, weaselTheme } from '@weasel-js/theme';
import { solidFill } from '@weasel-js/paint';
import { exactly, fixedWidth } from '@weasel-js/ui-logic';
import { hudItemList, type HudListState } from './drawList';
import { createList } from './list';
import { hudMeasureEnv } from '../../measureEnv';

const tokens = resolveTheme(weaselTheme, { mode: 'dark' });
const ctx = { dims: { width: 400, height: 400 }, defaultFont: 'D', color: () => '#000000', tokens };
const base: HudListState = { rows: [], mode: 'listbox', active: null, hover: null, ring: false };
const textsOf = (cmds: DrawCommand[]): TextDrawCommand[] => cmds.flatMap((c) =>
  c.kind === 'text' ? [c] : c.kind === 'group' ? textsOf(c.children) : []);
const rings = (cmds: DrawCommand[]) => cmds.filter((c) =>
  c.kind === 'path' && c.stroke !== undefined && (c.stroke.paint as { color: string }).color === tokens['--wzl-focus-ring']);

describe('hudItemList.draw', () => {
  it('clips a wrapping empty message to a fixed-height list, and scrolls it', () => {
    const state = { ...base, empty: 'Nothing here yet, so this message wraps over several lines in a narrow list' };
    const bounds = { x: 0, y: 0, width: 80, height: 20 };
    const [group] = hudItemList.draw(state, { bounds, ctx });
    expect(group).toMatchObject({ kind: 'group', clip: { kind: 'rect', ...bounds } });
    const at = textsOf(hudItemList.draw(state, { bounds, ctx })).map((c) => c.y);
    const scrolled = textsOf(hudItemList.draw({ ...state, scrollTop: 10 }, { bounds, ctx })).map((c) => c.y);
    expect(scrolled).toEqual(at.map((y) => expect.closeTo(y - 10)));
  });

  it('emits no clip group when everything fits', () => {
    const cmds = hudItemList.draw({ ...base, rows: [{ id: 'a', label: 'A' }] }, { bounds: { x: 0, y: 0, width: 200, height: 100 }, ctx });
    expect(cmds.some((c) => c.kind === 'group')).toBe(false);
  });

  it('clips a cut label wider than the list', () => {
    const rows = [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }];
    const state: HudListState = { ...base, rows, cuts: { names: ['b'], minGroup: 1, editable: false, label: () => 'A cut label far wider than the list' } };
    const { height } = hudItemList.measure(state, fixedWidth(40), hudMeasureEnv(ctx));
    const cmds = hudItemList.draw(state, { bounds: { x: 0, y: 0, width: 40, height }, ctx });
    expect(cmds).toHaveLength(1);
    expect(cmds[0]).toMatchObject({ kind: 'group', clip: { kind: 'rect', x: 0, y: 0, width: 40 } });
  });

  it('draws a swatch a row names, measured and drawn, with no leadingWidth given', () => {
    const state = { ...base, rows: [{ id: 'a', label: 'Red', swatch: '#ff0000' }] };
    const m = hudItemList.measure(state, exactly(200, 40), hudMeasureEnv(ctx));
    expect(m.layout.rows[0]!.leading?.width).toBe(12);
    const fills = hudItemList.draw(state, { bounds: { x: 0, y: 0, width: 200, height: 40 }, ctx })
      .flatMap((c) => (c.kind === 'path' && c.fill && 'paint' in c.fill ? [(c.fill.paint as { color: string }).color] : []));
    expect(fills).toContain('#ff0000');
  });

  it('rings a focused empty list around its bounds, unmoved by scroll', () => {
    const bounds = { x: 0, y: 0, width: 80, height: 20 };
    const state = { ...base, ring: true, empty: 'Nothing here yet, so this message wraps over lines', scrollTop: 10 };
    const [ring] = rings(hudItemList.draw(state, { bounds, ctx }));
    expect(ring).toBeDefined();
    expect(rings(hudItemList.draw({ ...state, scrollTop: 0 }, { bounds, ctx }))).toEqual([ring]);
    expect(rings(hudItemList.draw({ ...state, ring: false }, { bounds, ctx }))).toEqual([]);
  });

  it('shows the ring on a selectable list with no rows when Tab focuses it', () => {
    const l = createList({ id: 'l', x: 0, y: 0, width: 200, rows: [], empty: 'None', selectionMode: 'single', onActivate: () => {} });
    expect(l.focusable).toBe(true);
    l.onFocusChange!(true);
    expect(rings(l.draw({ ...ctx, focusVisible: true }))).toHaveLength(1);
  });
});

it('resolves the cut color hook for the lines and label', () => {
  const rows = [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }];
  const state = { ...base, rows, cuts: { names: ['b'], editable: false, label: () => 'Cut' } };
  const fg = '#abc123';
  const cutTokens = { ...tokens, '--wzl-fg': fg, '--wzl-cut-color': 'currentColor' };
  const cmds = hudItemList.draw(state, {
    bounds: { x: 0, y: 0, width: 240, height: 240 },
    ctx: { ...ctx, tokens: cutTokens },
  });
  const cut = textsOf(cmds).find((c) => c.runs.some((r) => r.text === 'Cut'));
  expect(cut?.runs[0]?.fill).toMatchObject({ paint: { color: fg } });
  expect(cmds).toContainEqual(expect.objectContaining({ kind: 'path', fill: { paint: { kind: 'solid', color: fg } } }));
});

it('reserves space only for decorations the HUD can draw', () => {
  const row = { id: 'a', label: 'A', leadingWidth: 50, trailingWidth: 50 };
  const measure = (rows: HudListState['rows']) => hudItemList.measure({ ...base, rows }, fixedWidth(200), hudMeasureEnv(ctx)).layout.rows[0];
  expect(measure([row])).toEqual(measure([{ id: 'a', label: 'A' }]));
  expect(measure([{ ...row, swatch: '#ff0000' }])).toEqual(measure([{ id: 'a', label: 'A', swatch: '#ff0000' }]));
});

it.each(['ltr', 'rtl'] as const)('clips an overflowing swatch in a narrow %s list', (direction) => {
  const bounds = { x: 0, y: 0, width: 16, height: 100 };
  const state = { ...base, rows: [{ id: 'a', label: 'Red', swatch: '#ff0000' }] };
  expect(hudItemList.draw(state, { bounds, ctx: { ...ctx, direction } })[0])
    .toMatchObject({ kind: 'group', clip: { kind: 'rect', ...bounds } });
});

it('paints the hover wash on an unselected row', () => {
  const state = { ...base, rows: [{ id: 'a', label: 'A' }], hover: 0 };
  const cmds = hudItemList.draw(state, { bounds: { x: 0, y: 0, width: 200, height: 100 }, ctx });
  expect(cmds[0]).toMatchObject({ fill: solidFill(tokens['--wzl-surface-hover']) });
});

it('uses the HUD paragraph direction for rows, cuts, heads, and empty text', () => {
  const rtl = { bounds: { x: 0, y: 0, width: 240, height: 240 }, ctx: { ...ctx, direction: 'rtl' as const } };
  const rows = [{ id: 'a', label: 'Export!' }, { id: 'b', label: 'Import!' }];
  const state = { ...base, rows, cuts: { names: ['b'], label: () => 'Cut!' }, head: () => 'Head!' };
  const text = textsOf(hudItemList.draw(state, rtl));
  expect(text.map((c) => c.runs.map((r) => r.text).join(''))).toEqual(expect.arrayContaining(['Export!', 'Cut!', 'Head!']));
  expect(text.map((c) => c.direction)).toEqual(text.map(() => 'rtl'));
  expect(textsOf(hudItemList.draw({ ...base, empty: 'Empty!' }, rtl))[0]?.direction).toBe('rtl');
});
