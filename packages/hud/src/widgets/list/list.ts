import type { DrawCommand } from '@weasel-js/core/renderer';
import { LIST_ROLES, listMode, type RowListLayout } from '@weasel-js/ui-logic';
import { createEmitter } from '@weasel-js/registry';
import { createRevision, DEFAULT_WIDGET_CLAIMS } from '../../widget';
import type {
  HudAccessibleNode, HudAccessibleTree, HudDrawCtx, HudKeyEvent, HudPointerEvent, Widget, WidgetBounds,
} from '../../widget';
import { hudItemList, type HudListRow } from './drawList';
import { createListNav, type ListNav } from './listNav';
import { createListCuts, type ListCutOptions, type ListCuts } from './listCuts';
import { createListView, type ListView } from './listView';
import { createListReveal, type ListReveal } from './listReveal';
import { rectContainsPointHalfOpen } from '@weasel-js/geom';
import type { ClaimableGesture } from '@weasel-js/core';

/** Options for a list widget. */
export interface ListOptions extends ListCutOptions {
  id: string;
  x: number; y: number; width: number;
  /** Default: as tall as its rows, measured again whenever they or the theme change. Shorter than its rows, the list
   *  clips them and scrolls: by the wheel, and to keep the keyboard's row in view. */
  height?: number;
  rows: readonly HudListRow[];
  /** Shown in place of the rows when there are none. */
  empty?: string;
  /** Whether rows are selectable, and how many at once. As with ui's `ItemList`, the list announces `selected`;
   *  what is selected stays with `onActivate`. */
  selectionMode?: 'single' | 'multiple';
  /** A row was pressed, or Enter or Space was pressed on it. */
  onActivate?(id: string, index: number): void;
  /** What assistive tech calls the list. */
  accessibleName?: string;
  fontFamily?: string;
  /** Position in the HUD's tab order; see {@link Widget.tabOrder}. */
  tabOrder?: number;
  /** Injected by Hud factories to trigger redraw on mutation. */
  onChange?: () => void;
  /** Injected by Hud factories. Called from dispose() to remove this widget from its HUD's list. */
  removeFromHud?: () => void;
}

/** A flat column of rows drawn on the HUD, with ui's `ItemList`'s keyboard: Up and Down, Home and End,
 *  typeahead, and Enter or Space to activate. Focusable when it selects or activates, or its cuts can be edited.
 *  Cuts split its rows into groups as `ItemList`'s do: a cut's bar drags gap to gap, and Tab stops at each cut, in
 *  the order they are drawn among the rows, where Up and Down, Home and End move it and Delete removes it. */
export interface ListWidget extends Widget {
  setRows(rows: readonly HudListRow[]): void;
  /** The owner's cuts, after `onCutsChange` or any change of its own. Tab stops at each cut's bar and at the rows,
   *  in the order they are drawn, as the DOM list's do. */
  setCuts(cuts: readonly string[]): void;
  /** A height given fixes the list's height, as `height` does at creation; one left out has it follow its rows. */
  setBounds(b: Omit<WidgetBounds, 'height'> & { height?: number }): void;
  setHidden(hidden: boolean): void;
  /** The row the keyboard is on. */
  readonly active: number | null;
  /** How far the rows are scrolled up, in px: 0 unless the list is shorter than its rows. */
  readonly scrollTop: number;
  dispose(): void;
}

const SCROLLING_CLAIMS: readonly ClaimableGesture[] = [...DEFAULT_WIDGET_CLAIMS, 'wheel'];

/** A list's rows, cuts, and group heads as its assistive tech tree, in the order they are drawn: the container and
 *  row roles its mode gives, a separator for each cut and a labeled row or item for each head, and the keyboard's row
 *  or cut active. */
function listTree(
  opts: ListOptions, rows: readonly HudListRow[], active: number | null, layout: RowListLayout, cuts: ListCuts,
): HudAccessibleNode {
  // Announced as `ItemList` announces it: cuts, editable ones, or group heads split the rows, and a listbox owns no
  // split, so it becomes a grid. Cuts come and go with `setCuts`, so this reads the current ones.
  const split = opts.onCutsChange !== undefined || cuts.shown.length > 0 || opts.groupLabel !== undefined;
  const shown = listMode({ ...modeInput(opts), split });
  const roles = LIST_ROLES[shown];
  const selects = opts.selectionMode !== undefined && shown !== 'list';
  const rowNode = (r: HudListRow, i: number): HudAccessibleNode => ({
    role: roles.row, key: `row:${r.id}`, label: r.label,
    ...(shown === 'grid' ? { children: [{ role: 'gridcell', key: 'label', label: r.label }] } : {}),
    ...(i === active && cuts.focused === null ? { active: true } : {}),
    ...(selects ? { selected: !!r.selected } : {}),
  });
  // A grid owns rows and a list items, never a separator or bare text.
  const cutNode = (bar: RowListLayout['cuts'][number]): HudAccessibleNode => {
    const key = `cut:${cuts.keyAt(bar.slot)}`;
    const node = cuts.node(bar, key);
    return shown === 'grid'
      ? { role: 'row', key, children: [{ role: 'gridcell', key: 'cut', children: [node] }] }
      : { role: 'listitem', key, children: [node] };
  };
  const headNode = (head: RowListLayout['heads'][number]): HudAccessibleNode => {
    const label = opts.groupLabel?.(head.group) ?? head.lines?.join(' ') ?? '';
    const slot = head.group.cut === null ? -1 : cuts.shown.indexOf(head.group.cut);
    const key = slot < 0 ? 'head:first' : `head:${cuts.keyAt(slot)}`;
    return shown === 'grid'
      ? { role: 'row', key, children: [{ role: 'gridcell', key: 'head', label }] }
      : { role: 'listitem', key, label };
  };
  // Sorted by where each is drawn; a bar and the head under it in one gap keep that order.
  const drawn = [
    ...layout.rows.map((b, i) => ({ y: b.rect.y, node: rowNode(rows[i]!, i) })),
    ...layout.cuts.map((b) => ({ y: b.rect.y, node: cutNode(b) })),
    ...layout.heads.map((h) => ({ y: h.rect.y, node: headNode(h) })),
  ].sort((a, b) => a.y - b.y);
  const emptyLabel = layout.emptyLines?.length ? (opts.empty ?? '—') : undefined;
  const emptyNode: HudAccessibleNode = shown === 'grid'
    ? { role: 'row', key: 'empty', children: [{ role: 'gridcell', key: 'label', label: emptyLabel! }] }
    : { role: roles.row, key: 'empty', label: emptyLabel!, ...(shown === 'listbox' ? { disabled: true } : {}) };
  return {
    role: roles.container, key: 'list', label: opts.accessibleName ?? opts.id,
    ...(opts.selectionMode === 'multiple' && selects ? { multiselectable: true } : {}),
    children: emptyLabel === undefined ? drawn.map((d) => d.node) : [emptyNode],
  };
}

/** What a list's options say of its mode, apart from whether its rows are split. Editable cuts make each row a
 *  keyboard target, for Mod+Enter, as ItemList's do. */
const modeInput = (opts: ListOptions) => ({
  selectionMode: opts.selectionMode, activatable: opts.onActivate !== undefined || opts.onCutsChange !== undefined,
});

/** A pointer event to the cuts first, then the rows. A press on a cut's bar is the cut's: its drag rides the HUD's
 *  `hud.drag` action, as any widget's drag does. */
function routePointer(
  evt: HudPointerEvent, cuts: ListCuts, rowsHear: (evt: HudPointerEvent) => boolean,
): { changed: boolean } {
  const c = cuts.pointer(evt);
  if (c.handled && evt.type !== 'cancel') return { changed: true };
  return { changed: rowsHear(evt) || c.changed };
}

/** A key to the cuts first, then, while the keyboard is on the rows, to them. */
function routeKey(
  evt: HudKeyEvent, rows: readonly HudListRow[], cuts: ListCuts, nav: ListNav,
): { handled: boolean; changed: boolean; reveal?: boolean } {
  const c = cuts.key(evt, nav.active === null ? null : rows[nav.active]?.id ?? null);
  if (c.focusRow !== undefined) nav.focusRow(rows.findIndex((r) => r.id === c.focusRow));
  if (c.handled || c.changed || cuts.focused !== null) return { handled: c.handled, changed: c.changed };
  return nav.key(evt);
}

function createListPointer(view: ListView, cuts: ListCuts, nav: ListNav, reveal: ListReveal, changed: () => void) {
  let hoverPoint: Extract<HudPointerEvent, { type: 'hovermove' }> | null = null;
  const hearPointer = (evt: HudPointerEvent) => routePointer(evt, cuts, (e) => nav.pointer(e, view.rowAt));
  const refreshHover = () => {
    if (hoverPoint && !cuts.dragLive) hearPointer(hoverPoint);
  };
  return {
    refreshHover,
    cancel() {
      hearPointer({ type: 'cancel', native: null });
      hoverPoint = null;
      hearPointer({ type: 'hoverleave', native: null });
    },
    onPointer(evt: HudPointerEvent): void | 'pass' {
      if (evt.type === 'wheel') {
        hoverPoint = { type: 'hovermove', x: evt.x, y: evt.y, native: evt.native };
        // A trackpad's sideways swipe drifts a little down: the list takes only a wheel that is mostly vertical.
        if (Math.abs(evt.deltaX) > Math.abs(evt.deltaY) || !view.scrollBy(evt.deltaY)) return 'pass';
        reveal.relayout(() => undefined);
        refreshHover();
        changed();
        return;
      }
      if (evt.type === 'hovermove') hoverPoint = evt;
      if (evt.type === 'hoverleave') hoverPoint = null;
      if (evt.type === 'down') nav.pointerFocus();
      // A cut's preview, or a drag ended by a cancel, changes the layout.
      const r = reveal.relayout(() => hearPointer(evt));
      // A drag brings the bar it places into view, so a pointer held past an edge scrolls on with each move; the drag
      // is then placed again from its point, which the scroll moved over other rows.
      const scrolled = evt.type === 'move' && reveal.revealDragged();
      if (r.changed || scrolled) changed();
    },
  };
}

export function createList(opts: ListOptions): ListWidget {
  const rev = createRevision(opts.onChange);
  let subs = createEmitter();
  const mode = listMode(modeInput(opts));
  let disposed = false;
  let hidden = false;
  let rows: readonly HudListRow[] = [];
  const nav = createListNav(() => rows, mode, (i) => opts.onActivate?.(rows[i]!.id, i));
  const cuts = createListCuts(
    opts, () => rows.map((r) => r.id), () => !disposed && !hidden,
    (face) => ({ layout: view.measure(face), origin: { x: view.bounds.x, y: view.bounds.y - view.scrollTop } }),
  );
  const view = createListView(
    { x: opts.x, y: opts.y, width: opts.width, height: opts.height ?? 0, fixedHeight: opts.height !== undefined },
    () => ({ rows, empty: opts.empty, ...cuts.face() }), opts.fontFamily,
  );

  const changed = () => { rev.changed(); subs.emit(); };
  const assertLive = () => { if (disposed) throw new Error('weasel-hud: cannot mutate a disposed widget.'); };
  const layout = createListReveal(view, cuts, nav, (i) => rows[i]?.id);
  const { relayout, reveal, settle } = layout;
  const pointer = createListPointer(view, cuts, nav, layout, changed);
  const setRowsInner = (next: readonly HudListRow[]) => relayout(() => {
    const prev = rows;
    rows = next;
    nav.rebase(prev);
    cuts.rebase();
  });
  setRowsInner(opts.rows);
  const tree: HudAccessibleTree = {
    read: () => listTree(opts, rows, nav.active, view.measure(), cuts),
    subscribe: (fn) => subs.subscribe(fn),
  };

  return {
    id: opts.id,
    deps: rev.deps,
    get bounds() { return view.bounds; },
    get hidden() { return hidden; },
    get disposed() { return disposed; },
    get active() { return nav.active; },
    get scrollTop() { return view.scrollTop; },
    // The wheel is the list's only while it has rows to scroll to; otherwise it falls through to the canvas.
    get claims() { return view.overflows() ? SCROLLING_CLAIMS : DEFAULT_WIDGET_CLAIMS; },
    focusable: mode !== 'list',
    focusRing: false,
    ...(opts.tabOrder !== undefined ? { tabOrder: opts.tabOrder } : {}),
    accessibleName: opts.accessibleName ?? opts.id,
    accessibleTree: tree,
    setRows(next) { assertLive(); setRowsInner(next); changed(); },
    setCuts(next) {
      assertLive();
      relayout(() => cuts.set(next));
      pointer.refreshHover();
      changed();
    },
    setBounds(b) { assertLive(); relayout(() => view.setBounds(b)); changed(); },
    setHidden(h) {
      assertLive();
      relayout(() => {
        hidden = h;
        if (h) pointer.cancel();
      });
      changed();
    },
    draw(ctx: HudDrawCtx): DrawCommand[] {
      // A theme with taller rows: the new height lands on the next frame.
      if (relayout(() => view.theme(ctx))) changed();
      return hudItemList.draw(
        {
          rows, empty: opts.empty, mode, active: nav.active, hover: nav.hover, ring: nav.ring(ctx.focusVisible === true),
          scrollTop: view.scrollTop, ...cuts.face(), cutMarks: { focused: cuts.focused, dragging: cuts.dragging, hover: cuts.hover },
        },
        { bounds: view.bounds, ctx, fontFamily: opts.fontFamily },
      );
    },
    hitTest(x, y) {
      return !hidden && rectContainsPointHalfOpen(view.bounds, x, y);
    },
    cursorAt(x, y) { return cuts.movableAt(view.local(x, y), view.measure()) ? 'row-resize' : 'default'; },
    onPointer: pointer.onPointer,
    onKey(evt: HudKeyEvent): boolean {
      const before = view.scrollTop;
      const r = relayout(() => routeKey(evt, rows, cuts, nav));
      if (r.reveal) reveal();
      const scrolled = view.scrollTop !== before;
      if (scrolled) pointer.refreshHover();
      if (r.changed || scrolled) changed();
      return r.handled;
    },
    onFocusChange(f: boolean, how?: { step?: 'next' | 'prev'; pointer?: boolean }) {
      if (!f) {
        // Blur ends a drag and drops its preview: the list refits and holds its scroll.
        relayout(() => { cuts.blur(); nav.focus(false); });
        changed();
        return;
      }
      nav.focus(true);
      cuts.enter(how?.step, nav.active);
      // Tab and `hud.focus` scroll to the keyboard's target, as DOM focus does; a press is left to land where it is.
      if (how?.pointer !== true) reveal();
      else settle();
      changed();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      subs = createEmitter();
      opts.removeFromHud?.();
    },
  };
}
