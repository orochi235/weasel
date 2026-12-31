import { describe, expect, it, vi } from 'vitest';
import { exactly, measureRowList } from '@weasel-js/ui-logic';
import type { DrawCommand, TextDrawCommand } from '@weasel-js/core/renderer';
import { resolveTheme, weaselTheme } from '@weasel-js/theme';
import { createList } from './list';
import { createHud } from '../../hud';
import { createLayerDraw } from '../../layerDraw';
import { hudMeasureEnv } from '../../measureEnv';
import { textWidth } from '../../menu/textWidth';
import type { HudKeyEvent } from '../../widget';

const tokens = resolveTheme(weaselTheme, { mode: 'dark' });
const ctx = { dims: { width: 400, height: 400 }, defaultFont: 'D', color: () => '#000000', tokens };
const rowH = Number.parseFloat(tokens['--wzl-control-h']);
const rows = [
  { id: 'a', label: 'Apple' },
  { id: 'b', label: 'Banana', selected: true },
  { id: 'c', label: 'Cherry', swatch: '#ff0000' },
];
const key = (k: string): HudKeyEvent => ({
  type: 'keydown', key: k, code: '', altKey: false, ctrlKey: false, metaKey: false, shiftKey: false,
  repeat: false, native: null,
});
const texts = (cmds: DrawCommand[]) =>
  cmds.filter((c): c is TextDrawCommand => c.kind === 'text').map((c) => c.runs.map((r) => r.text).join(''));

describe('list widget', () => {
  it('exposes a busy cut in the accessibility tree', () => {
    const l = createList({ id: 'l', x: 0, y: 0, width: 200, rows, cuts: ['b'], cutBusy: () => true });
    expect(l.accessibleTree!.read().children!.flatMap((n) => n.children ?? [])
      .find((n) => n.role === 'separator')).toMatchObject({ busy: true });
  });

  it.each(['Home', 'End'])('reveals the current row on %s after wheeling away', (k) => {
    const l = createList({ id: 'l', x: 0, y: 0, width: 200, height: rowH, rows, selectionMode: 'single' });
    l.onFocusChange!(true);
    l.onKey!(key(k));
    const atRow = l.scrollTop;
    l.onPointer({ type: 'wheel', x: 10, y: 5, deltaX: 0, deltaY: k === 'Home' ? rowH + 1 : -rowH - 1, native: null });
    expect(l.scrollTop).not.toBe(atRow);
    expect(l.onKey!(key(k))).toBe(true);
    expect(l.scrollTop).toBe(atRow);
  });

  it('types ahead from the start of the displayed row label', () => {
    const l = createList({
      id: 'l', x: 0, y: 0, width: 200, rows: [...rows, { id: 's', label: '\n    Sketch' }], selectionMode: 'single',
    });
    l.onFocusChange!(true);
    expect(l.onKey!(key('s'))).toBe(true);
    expect(l.active).toBe(3);
  });

  it('refreshes hover at the pointer after keyboard scrolling or a cut move', () => {
    const more = [...rows, { id: 'd', label: 'Date' }, { id: 'e', label: 'Elderberry' }];
    const check = (withCut: boolean) => {
      const onCutsChange = vi.fn();
      const l = createList({
        id: 'l', x: 0, y: 0, width: 200, rows: more, selectionMode: 'single',
        ...(withCut ? { cuts: ['b'], onCutsChange } : { height: (rowH + 1) * 2 }),
      });
      const bar = measureRowList(
        { rows: more, cuts: { names: ['b'], editable: true } }, exactly(200, 400), hudMeasureEnv(ctx),
      ).layout.cuts[0]!;
      l.onFocusChange!(true);
      const point = { x: 10, y: withCut ? bar.rect.y + 2 : 5, native: null };
      l.onPointer({ type: 'hovermove', ...point });
      if (withCut) l.onPointer({ type: 'down', ...point });
      l.onKey!(key('End'));
      if (withCut) l.setCuts(onCutsChange.mock.lastCall![0]);
      const before = l.draw(ctx);
      l.onPointer({ type: 'hovermove', ...point });
      expect.soft(before).toEqual(l.draw(ctx));
    };
    check(false);
    check(true);
  });

  it('leaves scroll at the cut when Tab exits the list', () => {
    const l = createList({
      id: 'l', x: 0, y: 0, width: 200, height: rowH, rows: rows.map((r) => ({ ...r, selected: false })),
      cuts: ['c'], onCutsChange: vi.fn(),
    });
    l.onFocusChange!(true, { step: 'next' });
    expect(l.onKey!(key('Tab'))).toBe(true);
    const atCut = l.scrollTop;
    expect(atCut).toBeGreaterThan(0);
    expect(l.onKey!(key('Tab'))).toBe(false);
    l.onFocusChange!(false);
    expect(l.scrollTop).toBe(atCut);
  });

  it('keeps cut focus when the owner removes the drag preview destination', () => {
    const more = [...rows, { id: 'd', label: 'Date' }, { id: 'e', label: 'Elderberry' }];
    const l = createList({ id: 'l', x: 0, y: 0, width: 200, rows: more, cuts: ['b'], onCutsChange: vi.fn() });
    const layout = measureRowList(
      { rows: more, cuts: { names: ['b'], editable: true } }, exactly(200, 400), hudMeasureEnv(ctx),
    ).layout;
    l.onFocusChange!(true);
    l.onPointer({ type: 'down', x: 10, y: layout.cuts[0]!.rect.y + 2, native: null });
    l.onPointer({ type: 'move', x: 10, y: layout.rows[3]!.rect.y + 2, native: null });
    l.setRows(more.filter((r) => r.id !== 'd'));
    expect(l.accessibleTree!.read().children!.flatMap((n) => n.children ?? [])
      .flatMap((n) => n.children ?? []).find((n) => n.role === 'separator')?.active).toBe(true);
  });

  it('switches to pointer focus styling when pressing a cut after keyboard navigation', () => {
    const opts = { id: 'l', x: 0, y: 0, width: 200, rows, cuts: ['b'], onCutsChange: vi.fn() };
    const bar = measureRowList(
      { rows, cuts: { names: opts.cuts, editable: true } }, exactly(200, 400), hudMeasureEnv(ctx),
    ).layout.cuts[0]!;
    const drawAfterPress = (useKey: boolean) => {
      const l = createList(opts);
      l.onFocusChange!(true, { pointer: true });
      if (useKey) l.onKey!(key('Home'));
      l.onPointer({ type: 'down', x: 10, y: bar.rect.y + 2, native: null });
      return l.draw(ctx);
    };
    expect(drawAfterPress(true)).toEqual(drawAfterPress(false));
  });

  it('exposes the empty message in the accessible list', () => {
    const l = createList({
      id: 'l', x: 0, y: 0, width: 200, rows: [], selectionMode: 'single', empty: 'No matching layers',
    });
    l.onFocusChange!(true);
    expect(l.accessibleTree!.read().children).toMatchObject([{ label: 'No matching layers' }]);
  });

  it('keeps accessibility keys distinct by kind and stable when a cut is inserted', () => {
    const l = createList({
      id: 'l', x: 0, y: 0, width: 200, rows: [{ id: 'head:0', label: 'Layers' }, ...rows],
      cuts: ['c'], groupLabel: (g) => g.cut ?? 'First', cutLabel: (g) => g.cut ?? undefined,
    });
    const before = l.accessibleTree!.read().children!;
    const keys = before.map((n) => n.key);
    expect.soft(new Set(keys).size).toBe(keys.length);
    l.setCuts(['a', 'c']);
    const after = l.accessibleTree!.read().children!;
    expect.soft(after.find((n) => n.children?.[0]?.label === 'c')?.key)
      .toBe(before.find((n) => n.children?.[0]?.label === 'c')?.key);
    expect(after.find((n) => n.label === 'c')?.key).toBe(before.find((n) => n.label === 'c')?.key);
  });

  it.each([false, true])('places a cut against the owner layout and commits the preview (wrapped head: %s)', (wrap) => {
    const more = [...rows, { id: 'd', label: 'Date' }, { id: 'e', label: 'Elderberry' }];
    const groupLabel = (g: { ids: readonly string[] }) => g.ids.includes('a') && g.ids.length >= 3
      ? 'A long heading that takes considerably more room and wraps onto several lines'
      : 'Short';
    const head = wrap ? groupLabel : undefined;
    const onCutsChange = vi.fn();
    const l = createList({
      id: 'l', x: 0, y: 0, width: 120, rows: more, cuts: ['c'], onCutsChange, ...(head ? { groupLabel: head } : {}),
      cutLabel: (g) => g.cut ?? undefined,
    });
    const layout = (cut: string) => measureRowList(
      { rows: more, cuts: { names: [cut], editable: true, label: (g) => g.cut ?? undefined }, ...(head ? { head } : {}) },
      exactly(120, l.bounds.height), hudMeasureEnv(ctx),
    ).layout;
    l.draw(ctx);
    const owner = layout('c');
    const preview = layout('d');
    const mid = (l: typeof owner) => l.rows[2]!.rect.y + l.rows[2]!.rect.height / 2;
    const send = (type: 'down' | 'move' | 'up', y: number) => l.onPointer({ type, x: 10, y, native: null });
    const shown = () => l.accessibleTree!.read().children!.flatMap((n) => n.children ?? [])
      .flatMap((n) => n.children ?? []).find((n) => n.role === 'separator')?.label;
    send('down', owner.cuts[0]!.rect.y + 2);
    send('move', mid(owner) + 1);
    expect(shown()).toBe('d');
    const between = (mid(owner) + mid(preview)) / 2;
    send('move', between);
    const last = wrap ? 'd' : 'c';
    expect.soft(shown()).toBe(last);
    send('up', between);
    if (wrap) expect(onCutsChange).toHaveBeenCalledExactlyOnceWith(['d']);
    else expect(onCutsChange).not.toHaveBeenCalled();
  });

  it('cancels an armed press when a widget is hidden and shown', () => {
    const onActivate = vi.fn();
    const hud = createHud();
    const button = hud.button({ id: 'b', x: 0, y: 0, width: 100, height: rowH, label: 'Button' });
    button.subscribe('press', onActivate);
    const list = createList({ id: 'l', x: 0, y: 0, width: 100, rows, onActivate });
    const point = { x: 10, y: rowH / 2, native: null };
    for (const widget of [button, list]) {
      const idle = widget.draw(ctx);
      widget.onPointer({ type: 'hovermove', ...point });
      widget.onPointer({ type: 'down', ...point });
      widget.setHidden(true);
      widget.setHidden(false);
      expect.soft(widget.draw(ctx)).toEqual(idle);
      widget.onPointer({ type: 'up', ...point });
      expect.soft(onActivate).not.toHaveBeenCalled();
      onActivate.mockClear();
    }
    button.onKey!({ ...key(' '), code: 'Space' });
    button.setHidden(true);
    button.setHidden(false);
    button.onKey!({ ...key(' '), type: 'keyup', code: 'Space' });
    expect(onActivate).not.toHaveBeenCalled();
  });

  it('is as tall as its rows, a pixel apart, when given no height', () => {
    const l = createList({ id: 'l', x: 10, y: 20, width: 200, rows });
    expect(l.bounds).toEqual({ x: 10, y: 20, width: 200, height: rowH * 3 + 2 });
  });

  it('keeps a height setBounds gives, and follows its rows again when setBounds leaves height out', () => {
    const l = createList({ id: 'l', x: 0, y: 0, width: 200, rows });
    l.setBounds({ x: 0, y: 0, width: 200, height: rowH });
    expect(l.bounds.height).toBe(rowH);
    l.setRows([...rows, { id: 'd', label: 'Date' }]);
    expect(l.bounds.height).toBe(rowH);
    l.setBounds({ x: 5, y: 0, width: 200 });
    expect(l.bounds).toEqual({ x: 5, y: 0, width: 200, height: rowH * 4 + 3 });
  });

  it('lands a focused list on its home row when rows come back after going empty', () => {
    const l = createList({ id: 'l', x: 0, y: 0, width: 200, rows, selectionMode: 'single', onActivate: () => {} });
    l.onFocusChange!(true);
    l.setRows([]);
    expect(l.active).toBeNull();
    l.setRows(rows);
    expect(l.active).toBe(1);
  });

  it('rings its active row when the HUD shows focus, as on Tab, and not after a press', () => {
    const hud = createHud();
    const l = hud.list({ id: 'l', x: 0, y: 0, width: 200, rows, selectionMode: 'single', onActivate: () => {} });
    const draw = createLayerDraw(hud, 'D', { get: () => ({ tokens, color: () => '#000000' }) });
    const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };
    const rings = () => (draw(undefined, view, { ...ctx.dims, dpr: 1 }) as DrawCommand[]).filter((c) =>
      c.kind === 'path' && c.stroke !== undefined && (c.stroke.paint as { color: string }).color === tokens['--wzl-focus-ring']).length;
    hud.focus(l, { visible: true });
    expect(rings()).toBe(1);
    hud.focus(l, { visible: false });
    expect(rings()).toBe(0);
  });

  it('draws each label, the selected row filled, and a swatch in its leading slot', () => {
    const l = createList({ id: 'l', x: 0, y: 0, width: 200, rows, selectionMode: 'single', onActivate: () => {} });
    const cmds = l.draw(ctx);
    expect(texts(cmds)).toEqual(['Apple', 'Banana', 'Cherry']);
    const fills = cmds.flatMap((c) => (c.kind === 'path' && c.fill && 'paint' in c.fill ? [(c.fill.paint as { color: string }).color] : []));
    expect(fills).toContain(tokens['--wzl-border']);
    expect(fills).toContain('#ff0000');
  });

  it('lays its parts where the shared measure puts them', () => {
    const l = createList({ id: 'l', x: 5, y: 7, width: 180, rows });
    const m = measureRowList({ rows: [...rows.slice(0, 2), { ...rows[2]!, leadingWidth: 12 }] }, exactly(180, l.bounds.height), hudMeasureEnv(ctx));
    const cherry = l.draw(ctx).filter((c): c is TextDrawCommand => c.kind === 'text')[2]!;
    expect(cherry.x).toBe(5 + m.layout.rows[2]!.label.x);
    expect(cherry.y).toBe(7 + m.layout.rows[2]!.rect.y);
  });

  it('activates the row pressed, and not one released elsewhere', () => {
    const onActivate = vi.fn();
    const l = createList({ id: 'l', x: 0, y: 0, width: 200, rows, onActivate });
    const y = rowH * 1.5 + 1;
    l.onPointer({ type: 'down', x: 10, y, native: null });
    l.onPointer({ type: 'up', x: 10, y, native: null });
    expect(onActivate).toHaveBeenCalledWith('b', 1);
    l.onPointer({ type: 'down', x: 10, y, native: null });
    l.onPointer({ type: 'up', x: 10, y: 2, native: null });
    expect(onActivate).toHaveBeenCalledTimes(1);
  });

  it('moves with the arrows from the selected row, types ahead, and activates on Enter', () => {
    const onActivate = vi.fn();
    const l = createList({ id: 'l', x: 0, y: 0, width: 200, rows, selectionMode: 'single', onActivate });
    l.onFocusChange!(true);
    expect(l.active).toBe(1);
    expect(l.onKey!(key('ArrowDown'))).toBe(true);
    expect(l.active).toBe(2);
    expect(l.onKey!(key('a'))).toBe(true);
    expect(l.active).toBe(0);
    l.onKey!(key('Enter'));
    expect(onActivate).toHaveBeenCalledWith('a', 0);
    expect(l.onKey!(key('Tab'))).toBe(false);
  });

  it('types ahead with a character AltGr makes, read off the native event', () => {
    const l = createList({ id: 'l', x: 0, y: 0, width: 200, rows: [...rows, { id: 't', label: '@team' }], selectionMode: 'single', onActivate: () => {} });
    l.onFocusChange!(true);
    const native = { getModifierState: (m: string) => m === 'AltGraph' } as unknown as KeyboardEvent;
    expect(l.onKey!({ ...key('@'), code: 'KeyQ', ctrlKey: true, altKey: true, native })).toBe(true);
    expect(l.active).toBe(3);
  });

  it('starts a fresh type-ahead query on each visit, not the last visit\'s', () => {
    const l = createList({ id: 'l', x: 0, y: 0, width: 200, rows, selectionMode: 'single', onActivate: () => {} });
    l.onFocusChange!(true);
    l.onKey!(key('c'));
    expect(l.active).toBe(2);
    l.onFocusChange!(false);
    l.onFocusChange!(true);
    l.onKey!(key('a'));
    expect(l.active).toBe(0);
  });

  it('rings the keyboard row only once a key has moved it', () => {
    const l = createList({ id: 'l', x: 0, y: 0, width: 200, rows, selectionMode: 'single', onActivate: () => {} });
    const ring = () => l.draw(ctx).some((c) => c.kind === 'path' && !!c.stroke && c.stroke.width === 2);
    l.onFocusChange!(true);
    expect(ring()).toBe(false);
    l.onKey!(key('ArrowUp'));
    expect(ring()).toBe(true);
  });

  it('is a listbox of options to assistive tech, the keyboard row active', () => {
    const l = createList({ id: 'l', x: 0, y: 0, width: 200, rows, selectionMode: 'multiple', accessibleName: 'Fruit' });
    l.onFocusChange!(true);
    const tree = l.accessibleTree!.read();
    expect(tree).toMatchObject({ role: 'listbox', label: 'Fruit', multiselectable: true });
    expect(tree.children!.map((c) => [c.role, c.selected, !!c.active])).toEqual([
      ['option', false, false], ['option', true, true], ['option', false, false],
    ]);
  });

  it('resolves the subtle color against the foreground, for muted rows and the empty state', () => {
    const colors = (cmds: DrawCommand[]) => cmds.filter((c): c is TextDrawCommand => c.kind === 'text')
      .map((c) => JSON.stringify(c.runs[0]!.fill));
    const empty = createList({ id: 'e', x: 0, y: 0, width: 200, rows: [] });
    const muted = createList({ id: 'm', x: 0, y: 0, width: 200, rows: [{ id: 'a', label: 'A', muted: true }] });
    for (const c of [...colors(empty.draw(ctx)), ...colors(muted.draw(ctx))]) expect(c).not.toContain('currentColor');
  });

  it('takes no focus and no keys when it neither selects nor activates', () => {
    const l = createList({ id: 'l', x: 0, y: 0, width: 200, rows });
    expect(l.focusable).toBe(false);
    expect(l.onKey!(key('ArrowDown'))).toBe(false);
    expect(l.accessibleTree!.read().children![0]!.role).toBe('listitem');
  });

  it('keeps the keyboard, hovered and pressed rows on their rows when setRows inserts or reorders', () => {
    const onActivate = vi.fn();
    const l = createList({ id: 'l', x: 0, y: 0, width: 200, rows, onActivate });
    l.onFocusChange!(true);
    l.onKey!(key('End'));
    expect(l.active).toBe(2);
    l.setRows([{ id: 'n', label: 'New' }, ...rows]);
    expect(l.active).toBe(3);
    l.onKey!(key('Enter'));
    expect(onActivate).toHaveBeenLastCalledWith('c', 3);

    const y = rowH * 0.5;
    l.onPointer({ type: 'down', x: 10, y, native: null });
    l.setRows([...rows, { id: 'n', label: 'New' }]);
    l.onPointer({ type: 'up', x: 10, y, native: null });
    expect(onActivate).toHaveBeenCalledTimes(1);
  });

  it('puts the keyboard row on its neighbor when its row is removed', () => {
    const l = createList({ id: 'l', x: 0, y: 0, width: 200, rows, onActivate: () => {} });
    l.onFocusChange!(true);
    l.onKey!(key('Home'));
    l.onKey!(key('ArrowDown'));
    l.setRows(rows.filter((r) => r.id !== 'b'));
    expect(l.active).toBe(1);
    l.setRows([rows[0]!]);
    expect(l.active).toBe(0);
    l.setRows([]);
    expect(l.active).toBeNull();
  });

  it('draws the label it measured, its white space collapsed', () => {
    const l = createList({ id: 'l', x: 0, y: 0, width: 400, rows: [{ id: 'a', label: 'Layer      one' }] });
    expect(texts(l.draw(ctx))).toEqual(['Layer one']);
  });

  it('ends a label too long for its row with an ellipsis, inside the row', () => {
    const l = createList({ id: 'l', x: 0, y: 0, width: 120, rows: [{ id: 'a', label: 'A very long layer name indeed' }] });
    const m = measureRowList({ rows: [{ id: 'a', label: 'A very long layer name indeed' }] }, exactly(120, l.bounds.height), hudMeasureEnv(ctx));
    const [label] = texts(l.draw(ctx));
    expect(label).toMatch(/…$/);
    expect(textWidth(label!, m.layout.metrics.font.size, 'D')).toBeLessThanOrEqual(m.layout.rows[0]!.label.width);
  });

  it('falls back to its own height when a drag that wrapped a head is ended by blur', () => {
    const heard: string[][] = [];
    const sixRows = ['a', 'b', 'c', 'd', 'e', 'f'].map((id) => ({ id, label: id.toUpperCase() }));
    // A group of five or more summarizes itself in a head that wraps.
    const summary = (g: { ids: readonly string[] }) => (g.ids.length > 4 ? 'A summary long enough to wrap onto more lines than one' : 'Few');
    const l = createList({
      id: 'l', x: 0, y: 0, width: 120, rows: sixRows, onActivate: () => {}, cuts: ['e'], onCutsChange: (n) => { heard.push(n); },
      groupLabel: summary,
    });
    const resting = l.bounds.height;
    const { cuts: [bar], rows: r } = measureRowList(
      { rows: sixRows, cuts: { names: ['e'], editable: true }, head: summary },
      exactly(120, resting), hudMeasureEnv(ctx),
    ).layout;
    l.onFocusChange!(true);
    l.onPointer({ type: 'down', x: 10, y: bar!.rect.y + 2, native: null });
    l.onPointer({ type: 'move', x: 10, y: r[1]!.rect.y + 1, native: null });
    expect(l.bounds.height).not.toBe(resting);
    l.onFocusChange!(false);
    expect(l.bounds.height).toBe(resting);
    expect(heard).toEqual([]);
  });

  describe('shorter than its rows', () => {
    const eight = Array.from({ length: 8 }, (_, i) => ({ id: `r${i}`, label: `Row ${i}` }));
    const pitch = rowH + 1;
    const make = (onActivate = vi.fn()) =>
      createList({ id: 'l', x: 0, y: 0, width: 200, height: pitch * 2, rows: eight, onActivate });

    it('clips its rows to its bounds and draws none wholly outside them', () => {
      const cmds = make().draw(ctx);
      expect(cmds).toHaveLength(1);
      const group = cmds[0]!;
      expect(group).toMatchObject({ kind: 'group', clip: { kind: 'rect', x: 0, y: 0, width: 200, height: pitch * 2 } });
      expect(texts((group as { children: DrawCommand[] }).children)).toEqual(['Row 0', 'Row 1']);
    });

    it('scrolls the keyboard row into view, and draws and presses the rows it scrolled to', () => {
      const onActivate = vi.fn();
      const l = make(onActivate);
      l.onFocusChange!(true);
      l.onKey!(key('End'));
      expect(l.scrollTop).toBe(pitch * 8 - 1 - pitch * 2);
      const group = l.draw(ctx)[0] as { children: DrawCommand[] };
      expect(texts(group.children)).toContain('Row 7');
      const y = pitch * 2 - 2;
      l.onPointer({ type: 'down', x: 10, y, native: null });
      l.onPointer({ type: 'up', x: 10, y, native: null });
      expect(onActivate).toHaveBeenCalledWith('r7', 7);
      l.onKey!(key('Home'));
      expect(l.scrollTop).toBe(0);
    });

    it('hovers the row under a still pointer after the wheel scrolls', () => {
      const at = { x: 10, y: 5, native: null };
      const wheel = { type: 'wheel' as const, ...at, deltaX: 0, deltaY: pitch, native: null };
      const hovered = make();
      hovered.onPointer({ type: 'hovermove', ...at });
      hovered.onPointer(wheel);
      const fresh = make();
      fresh.onPointer(wheel);
      fresh.onPointer({ type: 'hovermove', ...at });
      expect(hovered.draw(ctx)).toEqual(fresh.draw(ctx));
    });

    it('scrolls a focused list to its keyboard row when setRows moves that row out of view', () => {
      const l = make();
      l.onFocusChange!(true);
      expect(l.active).toBe(0);
      l.setRows([...eight.slice(1), eight[0]!]);
      expect(l.active).toBe(7);
      expect(l.scrollTop).toBe(pitch * 8 - 1 - pitch * 2);
    });

    it('keeps a wheel scroll through a setRows that leaves the keyboard row where it was', () => {
      const l = make();
      l.onFocusChange!(true);
      l.onPointer({ type: 'wheel', x: 10, y: 10, deltaX: 0, deltaY: pitch * 3, native: null });
      l.setRows(eight.map((r) => (r.id === 'r5' ? { ...r, label: 'Renamed' } : r)));
      expect(l.scrollTop).toBe(pitch * 3);
    });

    it('reveals the keyboard row when setBounds shortens the list under it', () => {
      const l = createList({ id: 'l', x: 0, y: 0, width: 200, rows: eight, onActivate: () => {} });
      l.onFocusChange!(true);
      l.onKey!(key('End'));
      l.setBounds({ x: 0, y: 0, width: 200, height: pitch * 2 });
      expect(l.scrollTop).toBe(pitch * 8 - 1 - pitch * 2);
    });

    it('reveals the keyboard row when a theme with taller rows moves it', () => {
      const l = make();
      l.onFocusChange!(true);
      l.onKey!(key('ArrowDown'));
      expect(l.scrollTop).toBe(0);
      const tall = rowH * 2;
      l.draw({ ...ctx, tokens: { ...tokens, '--wzl-control-h': `${tall}px` } });
      expect(l.scrollTop).toBe(tall + 1 + tall - pitch * 2);
    });

    it('reveals a cut the owner moved after its key, when the owner applies the move later', () => {
      const heard: string[][] = [];
      const l = createList({
        id: 'l', x: 0, y: 0, width: 200, height: pitch * 2, rows: eight, onActivate: () => {}, cuts: ['r2'],
        onCutsChange: (n) => { heard.push(n); },
      });
      l.onFocusChange!(true, { step: 'next' });
      l.onKey!(key('Tab'));
      l.onKey!(key('End'));
      l.setCuts(heard.at(-1)!);
      const bar = measureRowList({ rows: eight, cuts: { names: heard.at(-1)!, editable: true } }, exactly(200, pitch * 2), hudMeasureEnv(ctx)).layout.cuts[0]!;
      expect(bar.rect.y).toBeGreaterThanOrEqual(l.scrollTop);
      expect(bar.rect.y + bar.rect.height).toBeLessThanOrEqual(l.scrollTop + pitch * 2);
    });

    it('reveals the keyboard row when a head above it wraps', () => {
      // The head summarizes its rows, so renaming one rewraps it.
      let current = eight.slice(0, 3);
      const l = createList({
        id: 'l', x: 0, y: 0, width: 120, height: pitch * 3, rows: eight.slice(0, 3), onActivate: () => {},
        groupLabel: () => (current.some((r) => r.label === 'Renamed') ? 'A heading long enough that it wraps onto several lines at this width' : 'Short'),
      });
      l.onFocusChange!(true);
      l.onKey!(key('End'));
      const before = l.scrollTop;
      current = current.map((r) => (r.id === 'r0' ? { ...r, label: 'Renamed' } : r));
      l.setRows(current);
      expect(l.scrollTop).toBeGreaterThan(before);
    });

    it('passes a wheel that does not scroll it: a sideways one, and one past either end', () => {
      const l = make();
      const wheel = (deltaX: number, deltaY: number) => l.onPointer({ type: 'wheel', x: 10, y: 10, deltaX, deltaY, native: null });
      expect(wheel(0, -30)).toBe('pass');
      expect(wheel(40, 3)).toBe('pass');
      expect(l.scrollTop).toBe(0);
      expect(wheel(3, 40)).toBeUndefined();
      expect(l.scrollTop).toBe(40);
      wheel(0, 10_000);
      expect(wheel(0, 10)).toBe('pass');
    });

    it('scrolls by the wheel, within its rows, and claims the wheel only while it can scroll', () => {
      const l = make();
      expect(l.claims).toContain('wheel');
      l.onPointer({ type: 'wheel', x: 10, y: 10, deltaX: 0, deltaY: 30, native: null });
      expect(l.scrollTop).toBe(30);
      l.onPointer({ type: 'wheel', x: 10, y: 10, deltaX: 0, deltaY: 10_000, native: null });
      expect(l.scrollTop).toBe(pitch * 8 - 1 - pitch * 2);
      l.setRows(eight.slice(0, 2));
      expect(l.scrollTop).toBe(0);
      expect(l.claims).not.toContain('wheel');
    });
  });
});
