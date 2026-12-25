import { describe, expect, it, vi } from 'vitest';
import { LIST_END, fixedWidth, measureRowList, type RowListCutsFace } from '@weasel-js/ui-logic';
import type { TextDrawCommand } from '@weasel-js/core/renderer';
import { resolveTheme, weaselTheme } from '@weasel-js/theme';
import { createList, type ListOptions } from './list';
import { createHud } from '../../hud';
import { hudMeasureEnv } from '../../measureEnv';
import type { HudAccessibleNode, HudKeyEvent } from '../../widget';

const tokens = resolveTheme(weaselTheme, { mode: 'dark' });
const ctx = { dims: { width: 400, height: 400 }, defaultFont: 'D', color: () => '#000000', tokens };
const rows = ['a', 'b', 'c', 'd', 'e', 'f'].map((id) => ({ id, label: id.toUpperCase() }));
const key = (k: string, mods: Partial<HudKeyEvent> = {}): HudKeyEvent => ({
  type: 'keydown', key: k, code: '', altKey: false, ctrlKey: false, metaKey: false, shiftKey: false,
  repeat: false, native: null, ...mods,
});

/** A list on `cuts` whose owner takes each change, and the layout its rows and bars are drawn at. */
function cutList(cuts: string[], extra: Partial<ListOptions> = {}) {
  const heard: string[][] = [];
  const l = createList({
    id: 'l', x: 0, y: 0, width: 200, rows, selectionMode: 'single', onActivate: () => {}, cuts,
    onCutsChange: (next) => { heard.push(next); l.setCuts(next); }, ...extra,
  });
  const layout = (face: RowListCutsFace = { names: heard.at(-1) ?? cuts, editable: true, minGroup: extra.minGroup ?? 1 }) =>
    l.draw(ctx) && measureRowList({ rows, cuts: face }, fixedWidth(200), hudMeasureEnv(ctx)).layout;
  return { l, heard, layout };
}

/** Every node of the tree under `n`, in order. */
const nodesOf = (n: HudAccessibleNode): HudAccessibleNode[] => [n, ...(n.children ?? []).flatMap(nodesOf)];

describe('a HUD list with cuts', () => {
  it('draws a bar between its groups, with its label, and grows by it', () => {
    const { l, layout } = cutList(['c'], { cutLabel: (g) => `after ${g.index}` });
    const texts = l.draw(ctx).filter((c): c is TextDrawCommand => c.kind === 'text').map((c) => c.runs[0]!.text);
    expect(texts).toEqual(['A', 'B', 'C', 'D', 'E', 'F', 'after 1']);
    const { rows: r, cuts: [bar] } = layout({ names: ['c'], editable: true, label: (g) => `after ${g.index}` });
    expect(bar!.rect.y).toBe(r[1]!.rect.y + r[1]!.rect.height + 1);
    expect(l.bounds.height).toBe(r[5]!.rect.y + r[5]!.rect.height);
  });

  it('moves a cut by dragging its bar, reporting once at the release', () => {
    const { l, heard, layout } = cutList(['c']);
    const { cuts: [bar], rows: r } = layout();
    expect(l.cursorAt!(10, bar!.rect.y + 2)).toBe('row-resize');
    l.onPointer({ type: 'down', x: 10, y: bar!.rect.y + 2, native: null });
    l.onPointer({ type: 'move', x: 10, y: r[4]!.rect.y + 1, native: null });
    expect(heard).toEqual([]);
    l.onPointer({ type: 'up', x: 10, y: r[4]!.rect.y + 1, native: null });
    expect(heard).toEqual([['e']]);
  });

  it('drags a cut below the last row under minGroup 0, naming the end', () => {
    const { l, heard, layout } = cutList(['c'], { minGroup: 0 });
    const { cuts: [bar] } = layout();
    l.onPointer({ type: 'down', x: 10, y: bar!.rect.y + 2, native: null });
    l.onPointer({ type: 'move', x: 10, y: 1000, native: null });
    l.onPointer({ type: 'up', x: 10, y: 1000, native: null });
    expect(heard).toEqual([[LIST_END]]);
    const after = layout();
    expect(after.cuts[0]!.rect.y).toBeGreaterThan(after.rows[5]!.rect.y);
  });

  it('puts the cut back on Escape mid-drag', () => {
    const { l, heard, layout } = cutList(['c']);
    const { cuts: [bar], rows: r } = layout();
    l.onPointer({ type: 'down', x: 10, y: bar!.rect.y + 2, native: null });
    l.onPointer({ type: 'move', x: 10, y: r[4]!.rect.y + 1, native: null });
    expect(l.onKey!(key('Escape'))).toBe(true);
    l.onPointer({ type: 'up', x: 10, y: r[4]!.rect.y + 1, native: null });
    expect(heard).toEqual([]);
  });

  describe('the keyboard and the pointer stay on their cut while the owner edits the cuts', () => {
    /** A list whose owner applies nothing itself, with the bar of slot `i` pressed and released in place. */
    const pressed = (cuts: string[], i: number) => {
      const heard: string[][] = [];
      const l = createList({ id: 'l', x: 0, y: 0, width: 200, rows, selectionMode: 'single', onActivate: () => {}, cuts, onCutsChange: (n) => { heard.push(n); } });
      const bar = measureRowList({ rows, cuts: { names: cuts, editable: true } }, fixedWidth(200), hudMeasureEnv(ctx)).layout.cuts[i]!;
      l.onFocusChange!(true);
      l.onPointer({ type: 'down', x: 10, y: bar.rect.y + 2, native: null });
      l.onPointer({ type: 'up', x: 10, y: bar.rect.y + 2, native: null });
      return { l, heard };
    };

    it('keeps the keyboard on its cut when the owner removes one before it', () => {
      const { l, heard } = pressed(['b', 'd', 'f'], 1);
      l.setCuts(['d', 'f']);
      l.onKey!(key('Delete'));
      expect(heard).toEqual([['f']]);
    });

    it('keeps the keyboard on its cut when the owner adds one before it', () => {
      const { l, heard } = pressed(['b', 'd'], 1);
      l.setCuts(['b', 'c', 'd']);
      l.onKey!(key('Delete'));
      expect(heard).toEqual([['b', 'c']]);
    });

    it('keeps the keyboard on a cut its key moved', () => {
      const { l, heard } = pressed(['b', 'd'], 1);
      l.onKey!(key('ArrowDown'));
      l.setCuts(heard.at(-1)!);
      l.onKey!(key('ArrowDown'));
      expect(heard).toEqual([['b', 'e'], ['b', 'f']]);
    });

    it('puts the keyboard on the rows when the owner removes its cut', () => {
      const { l, heard } = pressed(['b', 'd'], 1);
      l.setCuts(['b']);
      expect(l.onKey!(key('Delete'))).toBe(false);
      expect(heard).toEqual([]);
    });
  });

  it('commits nothing for a press and release on a bar with no move between, though rows came in above it', () => {
    const { l, heard, layout } = cutList(['c']);
    const { cuts: [bar] } = layout();
    l.onPointer({ type: 'down', x: 10, y: bar!.rect.y + 2, native: null });
    l.setRows([{ id: 'x', label: 'X' }, { id: 'y', label: 'Y' }, ...rows]);
    l.onPointer({ type: 'up', x: 10, y: bar!.rect.y + 2, native: null });
    expect(heard).toEqual([]);
  });

  describe('a key that edits a cut mid-drag', () => {
    const drag = (applies: boolean) => {
      const heard: string[][] = [];
      const l = createList({
        id: 'l', x: 0, y: 0, width: 200, rows, selectionMode: 'single', onActivate: () => {}, cuts: ['c'],
        onCutsChange: (n) => { heard.push(n); if (applies) l.setCuts(n); },
      });
      const { cuts: [bar], rows: r } = measureRowList({ rows, cuts: { names: ['c'], editable: true } }, fixedWidth(200), hudMeasureEnv(ctx)).layout;
      l.onFocusChange!(true);
      l.onPointer({ type: 'down', x: 10, y: bar!.rect.y + 2, native: null });
      l.onPointer({ type: 'move', x: 10, y: r[4]!.rect.y + 1, native: null });
      return { l, heard, release: () => l.onPointer({ type: 'up', x: 10, y: r[4]!.rect.y + 1, native: null }) };
    };

    for (const applies of [true, false]) {
      it(`cancels the drag first and reports only the key's edit, for an owner that ${applies ? 'applies at once' : 'defers'}`, () => {
        for (const k of [key('ArrowDown'), key('Home'), key('End'), key('Delete')]) {
          const { l, heard, release } = drag(applies);
          l.onKey!(k);
          release();
          expect(heard).toHaveLength(1);
          expect(heard[0]).not.toEqual(['e']);
        }
      });

      it(`cancels the drag on Mod+Enter on a row, for an owner that ${applies ? 'applies at once' : 'defers'}`, () => {
        const { l, heard, release } = drag(applies);
        // Back to the rows, onto B, and cut above it.
        l.onKey!(key('Tab', { shiftKey: true }));
        l.onKey!(key('ArrowDown'));
        l.onKey!(key('Enter', { ctrlKey: true, metaKey: true }));
        release();
        expect(heard).toHaveLength(1);
        expect(heard[0]).toContain('c');
      });
    }
  });

  it('steps the keyboard from the rows to each cut with Tab, and moves and removes the cut it is on', () => {
    const { l, heard } = cutList(['c', 'e']);
    l.onFocusChange!(true);
    expect(l.onKey!(key('Tab'))).toBe(true);
    const separators = () => nodesOf(l.accessibleTree!.read()).filter((c) => c.role === 'separator');
    expect(separators()[0]).toMatchObject({ active: true, range: { now: 2, min: 1, max: 3 } });
    expect(l.onKey!(key('ArrowDown'))).toBe(true);
    expect(heard).toEqual([['d', 'e']]);
    expect(l.onKey!(key('Tab'))).toBe(true);
    expect(separators()[1]).toMatchObject({ active: true });
    expect(l.onKey!(key('Delete'))).toBe(true);
    expect(heard.at(-1)).toEqual(['d']);
    expect(l.active).toBe(4);
    // The keyboard's row is now below the one cut left, so that cut's stop comes before the rows'.
    expect(l.onKey!(key('Tab'))).toBe(false);
    expect(l.onKey!(key('Tab', { shiftKey: true }))).toBe(true);
    expect(separators()[0]).toMatchObject({ active: true });
  });

  it('stops Tab at its bars and rows in the order they are drawn, entering at the last by Shift+Tab', () => {
    const hud = createHud();
    const heard: string[][] = [];
    const l = hud.list({
      id: 'l', x: 0, y: 0, width: 200, rows: rows.map((r) => ({ ...r, selected: r.id === 'd' })), selectionMode: 'single',
      onActivate: () => {}, cuts: ['c', LIST_END], minGroup: 0, cutLabel: (g) => `cut ${g.index}`,
      onCutsChange: (next) => { heard.push(next); l.setCuts(next); },
    });
    const at = () => nodesOf(l.accessibleTree!.read()).find((c) => c.active)?.label;
    // Drawn: A B |cut 1| C D(selected) E F |cut 2|, so the stops run cut 1, the rows at D, cut 2.
    hud.moveFocus('prev');
    expect(at()).toBe('cut 2');
    expect(l.onKey!(key('Tab', { shiftKey: true }))).toBe(true);
    expect(at()).toBe('D');
    expect(l.onKey!(key('Tab', { shiftKey: true }))).toBe(true);
    expect(at()).toBe('cut 1');
    expect(l.onKey!(key('Tab', { shiftKey: true }))).toBe(false);
    hud.focus(null);
    hud.moveFocus('next');
    expect(at()).toBe('cut 1');
    expect(l.onKey!(key('Tab'))).toBe(true);
    expect(at()).toBe('D');
    hud.focus(null);
    hud.focus(l);
    expect(at()).toBe('D');
    expect(heard).toEqual([]);
  });

  it('cuts above the keyboard row with Mod+Enter, and does not activate it', () => {
    const onActivate = vi.fn();
    const { l, heard } = cutList(['e'], { onActivate });
    l.onFocusChange!(true);
    l.onKey!(key('ArrowDown'));
    l.onKey!(key('Enter', { ctrlKey: true, metaKey: true }));
    expect(heard).toEqual([['e', 'b']]);
    expect(onActivate).not.toHaveBeenCalled();
  });

  it('lists each cut to assistive tech as a separator in its place among the rows', () => {
    const { l } = cutList(['c'], { cutLabel: () => 'Later' });
    const { children } = l.accessibleTree!.read();
    expect(children!.map((c) => c.label ?? c.children![0]!.children![0]!.label)).toEqual(['A', 'B', 'Later', 'C', 'D', 'E', 'F']);
  });

  it('gives assistive tech only rows of cells in a grid, and only items in a list', () => {
    const { l } = cutList(['c'], { selectionMode: 'single' });
    const grid = l.accessibleTree!.read();
    expect(grid.role).toBe('grid');
    expect(new Set(grid.children!.map((c) => `${c.role} ${c.children?.map((d) => d.role)}`))).toEqual(new Set(['row gridcell']));
    const fixed = createList({ id: 'l', x: 0, y: 0, width: 200, rows, cuts: ['c'] }).accessibleTree!.read();
    expect(fixed.role).toBe('list');
    expect(new Set(fixed.children!.map((c) => c.role))).toEqual(new Set(['listitem']));
  });

  it('announces a selectable list split only by group heads as a grid, with each head in its drawn place', () => {
    const l = createList({
      id: 'l', x: 0, y: 0, width: 200, rows: rows.slice(0, 2), selectionMode: 'single', groupLabel: () => 'Fruit',
    });
    const tree = l.accessibleTree!.read();
    expect(tree.role).toBe('grid');
    expect(tree.children!.map((c) => [c.role, c.children![0]!.label])).toEqual([['row', 'Fruit'], ['row', 'A'], ['row', 'B']]);
    const plain = createList({ id: 'p', x: 0, y: 0, width: 200, rows: rows.slice(0, 1), groupLabel: () => 'Fruit' }).accessibleTree!.read();
    expect(plain.children!.map((c) => [c.role, c.label])).toEqual([['listitem', 'Fruit'], ['listitem', 'A']]);
  });

  it('draws fixed cuts with no grip, and moves none', () => {
    const l = createList({ id: 'l', x: 0, y: 0, width: 200, rows, cuts: ['c'] });
    const { cuts: [bar] } = measureRowList({ rows, cuts: { names: ['c'] } }, fixedWidth(200), hudMeasureEnv(ctx)).layout;
    expect(bar!.grip).toBeUndefined();
    expect(l.cursorAt!(10, bar!.rect.y + 2)).toBe('default');
    expect(l.focusable).toBe(false);
  });

  it('heads each group with groupLabel', () => {
    const { l } = cutList(['c'], { groupLabel: (g) => `Group ${g.index + 1}` });
    const texts = l.draw(ctx).filter((c): c is TextDrawCommand => c.kind === 'text').map((c) => c.runs[0]!.text);
    expect(texts).toEqual(expect.arrayContaining(['Group 1', 'Group 2']));
  });
});
