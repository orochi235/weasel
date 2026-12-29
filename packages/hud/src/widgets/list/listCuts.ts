import { modHeld } from '@weasel-js/gestures';
import { cutKey } from '@weasel-js/ui-input';
import {
  LIST_END, NO_CUT_KEYS, canDragCut, cutKeysFor, cutPlacesIn, cutRangeIn, withCut, withCutMoved, withoutCut,
  type CutGroup, type CutKeyState, type CutPlace, type CutRules, type RowListCutsFace, type RowListHeadFace, type RowListLayout,
} from '@weasel-js/ui-logic';
import { createCutDragSlot } from './cutDragSlot';
import type { HudAccessibleNode, HudKeyEvent, HudPointerEvent } from '../../widget';

/** The options that split a HUD list into groups with cuts, as ui's `ItemList` takes them. */
export interface ListCutOptions {
  /** Cuts splitting the rows into groups, each named by the id of the first row of the group below it, or `LIST_END`
   *  for a cut below the last row, as `@weasel-js/ui-logic`'s cut model names them. Set without `onCutsChange`, they are drawn
   *  but fixed. */
  cuts?: readonly string[];
  /** The cuts changed: one drag of a cut's bar (once, at its release), a key on a cut the keyboard is on (Up and Down,
   *  Home and End, Delete), or Mod+Enter on a row, which cuts above it. Each other cut keeps its slot. */
  onCutsChange?(cuts: string[]): void;
  /** Text drawn over the cut above `group`, which also names it to assistive tech. */
  cutLabel?(group: CutGroup): string | undefined;
  /** The cut above `group` waits on a change: it draws a spinner beside its label. */
  cutBusy?(group: CutGroup): boolean;
  /** A head over each group, the first included: its text. */
  groupLabel?(group: CutGroup): string;
  /** The fewest rows a group may hold. Default 1; 0 lets a cut sit above the first row or below the last. */
  minGroup?: number;
}

/** Where a list's layout sits on the canvas: the layout as drawn, and the canvas point its origin lies at, scroll
 *  applied. */
export interface ListPlace {
  readonly layout: RowListLayout;
  readonly origin: { readonly x: number; readonly y: number };
}

/** A list's cuts: what it draws of them, and what the pointer and keyboard do to them. Each handler answers whether
 *  it took the input, whether what the list draws changed, and for a cut removed by key, the row to put the keyboard
 *  on. The keyboard's cut and the hovered one are held by a key that stays with the cut across the owner's edits, so
 *  a cut removed or added before it leaves them on the same cut. */
export interface ListCuts {
  /** The cuts as drawn: mid-drag, as the drag would leave them. */
  readonly shown: readonly string[];
  /** The slot of the cut the keyboard is on; `null` while it is on the rows. */
  readonly focused: number | null;
  /** The slot of the cut being dragged, once the pointer has moved. */
  readonly dragging: number | null;
  readonly dragLive: boolean;
  readonly hover: number | null;
  /** The cuts and heads as `measureRowList` reads them. */
  face(): { cuts?: RowListCutsFace; head?(group: CutGroup): RowListHeadFace };
  /** The owner's cuts changed. */
  set(cuts: readonly string[]): void;
  /** The rows changed: the keyboard leaves a cut that no longer splits them. */
  rebase(): void;
  /** The list moved under the pointer, by a scroll or a change of its own: a drag is placed again from its last point,
   *  or ends when its cut is gone or can no longer move. Answers whether what the list draws changed. */
  sync(): boolean;
  /** A pointer event, its point on the canvas. */
  pointer(evt: HudPointerEvent): CutInput;
  /** A key while the list holds focus, with the row the keyboard is on among the rows. */
  key(evt: HudKeyEvent, activeRow: string | null): CutInput & { focusRow?: string };
  /** The list took focus by `step`, with the keyboard's row at `row`: Tab enters at its first stop and Shift+Tab at its
   *  last, which may be a cut, as the DOM list's tab order runs. */
  enter(step: 'next' | 'prev' | undefined, row: number | null): void;
  /** The list lost focus: the keyboard leaves its cut, and a drag ends without a change. */
  blur(): boolean;
  /** Whether a press at list-local `at` would drag a cut. */
  movableAt(at: { x: number; y: number }, layout: RowListLayout): boolean;
  /** Each bar's node for assistive tech, by slot. */
  node(bar: RowListLayout['cuts'][number], key: string): HudAccessibleNode;
  keyAt(slot: number): number;
}

export interface CutInput {
  handled: boolean;
  changed: boolean;
}

const NONE: CutInput = { handled: false, changed: false };

/** The slot of the bar under list-local `at`. */
function barAt(layout: RowListLayout, at: { x: number; y: number }): number | null {
  const bar = layout.cuts.find(({ rect: r }) => at.x >= r.x && at.x < r.x + r.width && at.y >= r.y && at.y < r.y + r.height);
  return bar?.slot ?? null;
}

/** The cuts and heads `opts` draws, as `measureRowList` reads them, with `names` the cuts as drawn. */
function cutsFace(
  opts: ListCutOptions, names: readonly string[], minGroup: number, editable: boolean,
): { cuts?: RowListCutsFace; head?(group: CutGroup): RowListHeadFace } {
  const { cutLabel, cutBusy, groupLabel } = opts;
  return {
    ...(names.length ? {
      cuts: { names, minGroup, editable, ...(cutLabel ? { label: cutLabel } : {}), ...(cutBusy ? { busy: cutBusy } : {}) },
    } : {}),
    ...(groupLabel ? { head: groupLabel } : {}),
  };
}

/** What a key does to a list's cuts while it holds focus, from what it reads of them. */
interface CutKeyInput {
  readonly ids: readonly string[];
  /** The owner's cuts. */
  readonly cuts: readonly string[];
  readonly rules: CutRules;
  /** Where Tab stops, in drawn order ({@link cutTabStops}). */
  readonly stops: readonly (number | null)[];
  readonly focused: number | null;
  readonly activeRow: string | null;
  readonly editable: boolean;
  readonly movable: boolean;
}

/** A key's step: whether it was taken, the cut the keyboard is on after it, the cuts it leaves when it edits them,
 *  and the row the keyboard lands on when it removes the cut it was on. */
interface CutKeyStep {
  handled: boolean;
  focused: number | null;
  cuts?: readonly string[];
  focusRow?: string;
}

/**
 * A list's Tab stops in the order they are drawn, as the DOM list's tab order runs: each editable cut's bar by its
 * slot, and the rows as one stop (`null`) at the keyboard's `row`, after every bar drawn above that row. A list with no
 * row to stop at has only its bars.
 */
export function cutTabStops(places: readonly CutPlace[], row: number | null): (number | null)[] {
  if (row === null) return places.map((p) => p.slot);
  return [...places.filter((p) => p.gap <= row).map((p) => p.slot), null, ...places.filter((p) => p.gap > row).map((p) => p.slot)];
}

/**
 * What `press` does to a list's cuts, or `null` for a key they leave to the rows. Tab and Shift+Tab step the keyboard
 * through the list's stops ({@link cutTabStops}) and off either end, which they leave to the HUD's own Tab. On a cut,
 * the arrows, Home and End move it and Delete removes it ({@link cutKey}); on a row, Mod+Enter cuts above it.
 */
export function cutKeyStep(press: HudKeyEvent, s: CutKeyInput): CutKeyStep | null {
  if (press.key === 'Tab' && !press.ctrlKey && !press.metaKey && !press.altKey) {
    const to = s.stops.indexOf(s.focused) + (press.shiftKey ? -1 : 1);
    if (to < 0 || to >= s.stops.length) return { handled: false, focused: s.focused };
    return { handled: true, focused: s.stops[to]! };
  }
  if (s.focused === null) {
    const cutAbove = s.editable && s.movable && s.activeRow !== null && press.key === 'Enter' && modHeld(press) && !press.shiftKey && !press.altKey;
    return cutAbove ? { handled: true, focused: null, cuts: withCut(s.ids, s.cuts, s.activeRow!, s.rules) } : null;
  }
  const cut = s.cuts[s.focused];
  const range = cut === undefined ? null : cutRangeIn(s.ids, s.cuts, cut, s.rules);
  const k = range && cutKey(press, range, 'y');
  if (!k || cut === undefined) return null;
  if (!s.movable) return { handled: true, focused: s.focused };
  if (k.kind === 'move') return { handled: true, focused: s.focused, cuts: withCutMoved(s.ids, s.cuts, cut, k.gap, s.rules) };
  return { handled: true, focused: null, cuts: withoutCut(s.cuts, cut), focusRow: cut === LIST_END ? s.ids.at(-1)! : cut };
}

/** The keyboard's cut and the hovered one, each held by the key its cut keeps across the owner's edits
 *  ({@link cutKeysFor}) and read by slot: a cut gone reads as none. */
function createCutHolds(cuts: readonly string[]) {
  let keys: CutKeyState = cutKeysFor(NO_CUT_KEYS, cuts);
  const held: Record<'focused' | 'hover', number | null> = { focused: null, hover: null };
  return {
    setCuts(next: readonly string[]) { keys = cutKeysFor(keys, next); },
    keyAt: (slot: number) => keys.keys[slot]!,
    slot(which: 'focused' | 'hover'): number | null {
      const key = held[which];
      const at = key === null ? -1 : keys.keys.indexOf(key);
      return at < 0 ? null : at;
    },
    /** Hold the cut at `slot`, or none; answers whether that changed what is held. */
    hold(which: 'focused' | 'hover', slot: number | null): boolean {
      const key = slot === null ? null : keys.keys[slot] ?? null;
      if (key === held[which]) return false;
      held[which] = key;
      return true;
    },
  };
}

/** A HUD list's cuts over `ids()`, from `opts`; `movable()` says whether a cut may move now, and `place()` where the
 *  list's layout lies on the canvas. A drag runs as ui-logic's {@link startCutDrag} runs the DOM list's: a press arms
 *  it, the first move places it, it reads the list afresh at each step, and a release with no move commits nothing. */
export function createListCuts(
  opts: ListCutOptions, ids: () => readonly string[], movable: () => boolean, place: (face?: ReturnType<ListCuts['face']>) => ListPlace,
): ListCuts {
  const rules = { minGroup: opts.minGroup ?? 1 };
  const editable = opts.onCutsChange !== undefined;
  let owner: readonly string[] = opts.cuts ?? [];
  const holds = createCutHolds(owner);
  const host = () => ({
    ids: ids(), cuts: owner, rules, axis: 'y' as const, movable: movable(),
    spans: () => {
      const { layout, origin } = place(cutsFace(opts, owner, rules.minGroup, editable));
      return layout.rows.map(({ rect: r }) => ({ start: origin.y + r.y, end: origin.y + r.y + r.height }));
    },
    onCutsChange: (next: string[]) => opts.onCutsChange?.(next),
  });
  const drag = createCutDragSlot(host);
  const shown = () => drag.shown(owner);
  const places = (): CutPlace[] => cutPlacesIn(ids(), shown(), rules);
  const report = (next: readonly string[]): boolean => {
    if (next === owner) return false;
    opts.onCutsChange?.([...next]);
    return true;
  };
  const sync = () => drag.sync(owner);
  const barUnder = (x: number, y: number) => {
    const { layout, origin } = place();
    return barAt(layout, { x: x - origin.x, y: y - origin.y });
  };

  return {
    get shown() { return shown(); },
    get focused() { return holds.slot('focused'); },
    get dragging() { return drag.dragging; },
    get dragLive() { return drag.live; },
    get hover() { return holds.slot('hover'); },
    face: () => cutsFace(opts, shown(), rules.minGroup, editable),
    set(cuts) {
      owner = cuts;
      holds.setCuts(owner);
      sync();
      this.rebase();
    },
    rebase() {
      const f = holds.slot('focused');
      if (f === null || !cutPlacesIn(ids(), owner, rules).some((p) => p.slot === f)) holds.hold('focused', null);
    },
    sync,
    pointer(evt) {
      switch (evt.type) {
        case 'down': {
          // A press on a bar puts the keyboard on its cut, as a press on a DOM bar focuses it; one on a row, on the rows.
          const slot = barUnder(evt.x, evt.y);
          const was = holds.slot('focused');
          drag.end('cancel');
          holds.hold('focused', editable ? slot : null);
          if (slot === null) return { handled: false, changed: was !== null };
          const cut = owner[slot];
          // Armed only: the drag places its cut at the first move.
          if (editable && cut !== undefined && canDragCut(host(), cut)) drag.arm(cut);
          return { handled: true, changed: true };
        }
        case 'move':
          return drag.live ? { handled: true, changed: drag.move({ x: evt.x, y: evt.y }, owner) } : NONE;
        case 'up':
          return drag.end('commit') ? { handled: true, changed: true } : NONE;
        case 'cancel':
          return drag.end('cancel') ? { handled: true, changed: true } : NONE;
        case 'hovermove':
        case 'hoverleave': {
          return holds.hold('hover', evt.type === 'hovermove' ? barUnder(evt.x, evt.y) : null) ? { handled: false, changed: true } : NONE;
        }
        default: return NONE;
      }
    },
    key(evt, activeRow) {
      if (evt.type !== 'keydown') return NONE;
      sync();
      if (drag.live && evt.key === 'Escape') {
        drag.end('cancel');
        return { handled: true, changed: true };
      }
      const row = activeRow === null ? null : ids().indexOf(activeRow);
      const focused = holds.slot('focused');
      const stops = cutTabStops(editable ? places() : [], row);
      const step = cutKeyStep(evt, { ids: ids(), cuts: owner, rules, stops, focused, activeRow, editable, movable: movable() });
      if (!step) return NONE;
      // A key that edits the cuts settles a drag in progress first, unchanged, so its release reports nothing.
      const ended = step.cuts !== undefined && drag.end('cancel');
      const movedFocus = step.focused !== focused;
      holds.hold('focused', step.focused);
      const edited = step.cuts !== undefined && report(step.cuts);
      return {
        handled: step.handled, changed: movedFocus || edited || ended, ...(step.focusRow !== undefined ? { focusRow: step.focusRow } : {}),
      };
    },
    enter(step, row) {
      const stops = cutTabStops(editable ? places() : [], row);
      holds.hold('focused', step === 'next' ? stops[0] ?? null : step === 'prev' ? stops.at(-1) ?? null : null);
    },
    blur() {
      const was = holds.hold('focused', null);
      return drag.end('cancel') || was;
    },
    movableAt(at, layout) {
      const slot = barAt(layout, at);
      const cut = slot === null ? undefined : owner[slot];
      return editable && cut !== undefined && canDragCut(host(), cut);
    },
    keyAt: holds.keyAt,
    node(bar, key) {
      const range = editable ? cutRangeIn(ids(), shown(), bar.cut, rules) : null;
      return {
        role: 'separator', key, label: bar.labelText || 'Cut', orientation: 'horizontal',
        ...(bar.spinner ? { busy: true } : {}),
        ...(range ? { range: { now: range.gap, min: range.min, max: range.max } } : {}),
        ...(holds.slot('focused') === bar.slot ? { active: true } : {}),
      };
    },
  };
}
