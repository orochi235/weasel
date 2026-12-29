import {
  EMPTY_TYPEAHEAD, IDLE_PRESS, pressStep, rowKey, typeaheadSearching, typeaheadStep,
  type PressState, type TypeaheadBuffer,
} from '@weasel-js/ui-input';
import { collapseLabelWhitespace, type ListMode } from '@weasel-js/ui-logic';
import type { HudKeyEvent, HudPointerEvent } from '../../widget';
import type { HudListRow } from './drawList';

/** Where the keyboard and pointer are in a HUD list, and what they do to it. Each handler returns whether it
 *  changed what the list draws. */
export interface ListNav {
  readonly active: number | null;
  readonly hover: number | null;
  /** Whether the list holds focus. */
  readonly focused: boolean;
  /** Whether the active row shows its ring: the list holds focus, and the HUD shows focus or the keyboard moved last. */
  ring(focusVisible: boolean): boolean;
  pointerFocus(): void;
  pointer(evt: HudPointerEvent, rowAt: (x: number, y: number) => number | null): boolean;
  /** `handled` false for a key that falls through to the canvas. */
  key(evt: HudKeyEvent): { handled: boolean; changed: boolean; reveal?: boolean };
  focus(focused: boolean): boolean;
  /** The keyboard lands on row `i`, as when the cut it was on is removed. Nothing for an index not among the rows. */
  focusRow(i: number): void;
  /** The rows changed from `prev`: the active, hovered and pressed rows follow their row ids. A row gone leaves
   *  the active row on the one now at its place (the last, past the end), and the hover and the press on none.
   *  A focused list with no active row lands on its home row, as on focus. */
  rebase(prev: readonly HudListRow[]): void;
}

/** A list's keyboard and pointer, over `rows()`, calling `activate` for a pressed or Enter'd row. */
export function createListNav(
  rows: () => readonly HudListRow[], mode: ListMode, activate: (i: number) => void,
): ListNav {
  let active: number | null = null;
  let hover: number | null = null;
  let press: PressState = IDLE_PRESS;
  let pressRow: number | null = null;
  let focused = false;
  let keyed = false;
  let typed: TypeaheadBuffer = EMPTY_TYPEAHEAD;
  const live = mode !== 'list';
  const home = () => {
    const all = rows();
    const sel = all.findIndex((r) => r.selected);
    return sel >= 0 ? sel : all.length ? 0 : null;
  };

  return {
    get active() { return active; },
    get hover() { return hover; },
    get focused() { return focused; },
    ring(focusVisible) { return focused && (keyed || focusVisible); },
    pointerFocus() { keyed = false; },
    pointer(evt, rowAt) {
      switch (evt.type) {
        case 'down': {
          const i = rowAt(evt.x, evt.y);
          press = pressStep(press, { type: 'down' }).state;
          pressRow = i;
          if (i !== null && live) active = i;
          return true;
        }
        case 'up': {
          const step = pressStep(press, { type: 'up', inside: rowAt(evt.x, evt.y) === pressRow });
          press = step.state;
          if (step.pressed && live && pressRow !== null) activate(pressRow);
          pressRow = null;
          return false;
        }
        case 'cancel': press = IDLE_PRESS; pressRow = null; return false;
        case 'hovermove': {
          const i = rowAt(evt.x, evt.y);
          if (i === hover) return false;
          hover = i;
          return true;
        }
        case 'hoverleave': {
          if (hover === null) return false;
          hover = null;
          return true;
        }
        default: return false;
      }
    },
    key(evt) {
      const all = rows();
      if (evt.type !== 'keydown' || !live || all.length === 0) return { handled: false, changed: false };
      const at = active ?? home() ?? 0;
      const searching = typeaheadSearching(typed, Date.now());
      // The native event's modifier state tells AltGr typing a character from a Ctrl+Alt chord.
      const native = evt.native;
      const press = native ? { ...evt, getModifierState: (m: string) => native.getModifierState(m) } : evt;
      const action = rowKey(all, at, press, { activate: true, typeahead: true }, searching);
      if (!action) return { handled: false, changed: false };
      keyed = true;
      if (action.kind === 'move') {
        active = action.at ?? active;
        return { handled: true, changed: true, reveal: true };
      }
      if (action.kind === 'activate') activate(at);
      else if (action.kind === 'type') {
        const t = typeaheadStep(all, at, typed, evt.key, Date.now(), { label: (r) => collapseLabelWhitespace(r.label) });
        typed = t.buffer;
        if (t.hit !== null) {
          active = t.hit;
          return { handled: true, changed: true, reveal: true };
        }
        if (!action.held) return { handled: false, changed: true };
      }
      return { handled: true, changed: true };
    },
    focus(f) {
      focused = f;
      // A visit's typed query ends with it, as the menu's buffer ends when its stack changes.
      if (!f) typed = EMPTY_TYPEAHEAD;
      if (f && active === null) active = home();
      return true;
    },
    focusRow(i) {
      if (i < 0 || i >= rows().length) return;
      active = i;
      keyed = true;
    },
    rebase(prev) {
      const all = rows();
      const follow = (i: number | null): number | null => {
        const id = i === null ? undefined : prev[i]?.id;
        if (id === undefined) return null;
        const at = all.findIndex((r) => r.id === id);
        return at >= 0 ? at : null;
      };
      const n = all.length;
      active = active === null ? null : follow(active) ?? (n ? Math.min(active, n - 1) : null);
      if (focused && active === null) active = home();
      hover = follow(hover);
      pressRow = follow(pressRow);
    },
  };
}
