import type { DrawCommand } from '@weasel-js/renderer';
import type { LayerDims } from '@weasel-js/core';
import type { ClaimableGesture } from '@weasel-js/gestures';
import type { Rect, View } from '@weasel-js/geom';
import type { ColorSource } from '@weasel-js/paint';
import type { ResolvedTheme } from '@weasel-js/theme';
import type { InlineDirection } from '@weasel-js/ui-logic';

/** A widget's rectangle, in screen-space CSS pixels relative to the canvas. */
export type WidgetBounds = Rect;

/** Everything a widget is given to draw itself. Deliberately carries no scene
 *  data, which is what lets a HUD render identically headlessly — a window's
 *  `content` painter is the one opt-in exception (see {@link HudContentCtx}). */
export interface HudDrawCtx {
  /** Canvas size in CSS pixels. */
  dims: { width: number; height: number };
  /** Family name of the auto-registered default font. */
  defaultFont: string;
  /** The resolved theme, keyed by CSS custom-property name. Supplied by the
   *  caller rather than read back off the DOM, so a HUD drawn headlessly is
   *  themed the same way one drawn in a browser is. */
  tokens: ResolvedTheme;
  /** A color source as a hex, resolved against the theme, tint list, and
   *  palette the hud was attached with; `undefined` for one nothing answers. */
  color(source: ColorSource): string | undefined;
  /** Which way the HUD reads: the first part of a button, a row, or a menu line sits at the right under `'rtl'`.
   *  Absent means `'ltr'`. */
  direction?: InlineDirection;
  /** Whether the HUD shows its focused widget's focus, as `:focus-visible` does: true after Tab, false after a
   *  press. A widget that draws its own focus (`focusRing: false`) reads it. Absent means false. */
  focusVisible?: boolean;
}

/** Input to a widget's optional `content` painter — the one place hud sees
 *  the scene. */
export interface HudContentCtx {
  /** Scene data the hud layer was handed. Opaque here; painters that need
   *  it cast to a known shape. */
  data: unknown;
  /** The outer view. A painter deriving an inner view starts from this. */
  view: View;
  dims: LayerDims;
  /** Where the content is painted, in screen-space CSS px. The group the
   *  painter's commands land in carries a clip but no transform, so those
   *  commands are in absolute canvas coordinates — a painter that treats the
   *  rect's origin as (0,0) silently draws nothing. */
  rect: WidgetBounds;
  /** As {@link HudDrawCtx.direction}. */
  direction?: InlineDirection;
  defaultFont: string;
  tokens: ResolvedTheme;
  color(source: ColorSource): string | undefined;
}

/**
 * Input handed to a widget, in screen space.
 *
 * `native` is the originating DOM event when there is one, and `null`
 * otherwise — it is **not** guaranteed. Hover arrives through the layer's
 * `onUncapturedMove`, so `hovermove` carries the real `PointerEvent` — and,
 * being uncaptured-only, stops for the duration of any drag.
 * Every other arm arrives through the gesture dispatcher, which hands
 * actions normalized input rather than the event that produced it, so they
 * carry `null`. A widget that needs `native` must handle its absence;
 * prefer the normalized `x` / `y` and the event `type`.
 */
export type HudPointerEvent =
  | { type: 'down'; x: number; y: number; native: PointerEvent | null }
  | { type: 'move'; x: number; y: number; native: PointerEvent | null }
  | { type: 'up'; x: number; y: number; native: PointerEvent | null }
  | { type: 'cancel'; native: PointerEvent | null }
  | { type: 'hovermove'; x: number; y: number; native: PointerEvent | null }
  | { type: 'hoverleave'; native: PointerEvent | null }
  | { type: 'doubleclick'; x: number; y: number; native: PointerEvent | null }
  | { type: 'contextmenu'; x: number; y: number; native: PointerEvent | null }
  | { type: 'longpress'; x: number; y: number; native: PointerEvent | null }
  | {
      type: 'wheel'; x: number; y: number;
      deltaX: number; deltaY: number; native: PointerEvent | null;
    };

/**
 * A key event delivered to the focused widget, from the canvas element that
 * holds DOM focus. `native` is the originating `KeyboardEvent` when there is
 * one; a test or a headless host may pass `null`.
 */
export interface HudKeyEvent {
  type: 'keydown' | 'keyup';
  key: string;
  code: string;
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  repeat: boolean;
  native: KeyboardEvent | null;
}

/**
 * A kit widget's change counter. Every setter calls `changed`, which is also
 * what schedules the redraw, so a mutation cannot repaint without
 * invalidating the widget's cached commands. `deps` is the widget's
 * {@link Widget.deps}.
 */
export function createRevision(onChange: (() => void) | undefined): {
  changed(): void;
  deps(): readonly unknown[];
} {
  // One array a revision, so asking unchanged builds nothing.
  let deps: readonly unknown[] = [0];
  return {
    changed() { deps = [(deps[0] as number) + 1]; onChange?.(); },
    deps: () => deps,
  };
}

export function widgetShowing(w: Widget): boolean {
  return !w.hidden && w.disposed !== true;
}

/** True when `w` can take keyboard focus right now: it declares `focusable`,
 *  is showing, and has not been disposed. */
export function isFocusable(w: Widget): boolean {
  return w.focusable === true && widgetShowing(w);
}

/** What a widget consumes when it declares nothing: chrome is opaque to every
 *  pointer-family gesture except the wheel, which stays with the viewport
 *  unless a widget asks for it. */
export const DEFAULT_WIDGET_CLAIMS: readonly ClaimableGesture[] =
  ['pointer', 'doubleClick', 'contextMenu', 'longPress'];

/** The gestures `w` consumes, applying {@link DEFAULT_WIDGET_CLAIMS} when the
 *  widget declares none. */
export function claimsOf(w: Widget): readonly ClaimableGesture[] {
  return w.claims ?? DEFAULT_WIDGET_CLAIMS;
}

/** Cursor for a point on `w`: what the widget says, else `'pointer'` if it
 *  takes the press at all. Keyed on the claim a widget already declares, so a
 *  consumer-authored widget answers without implementing anything; decoration
 *  never reaches here, since the hit walk descends past it. */
export function cursorOf(w: Widget, x: number, y: number): string | undefined {
  return w.cursorAt?.(x, y)
    ?? (claimsOf(w).includes('pointer') ? 'pointer' : undefined);
}

/**
 * The contract every HUD widget implements: a rectangle, a painter, a
 * hit-test, and a pointer handler. Widgets are plain objects — consumers can
 * write their own without any registration step.
 */
export interface Widget {
  readonly id: string;
  readonly bounds: WidgetBounds;
  readonly hidden: boolean;
  draw(ctx: HudDrawCtx): DrawCommand[];
  /**
   * Settles the widget's geometry for a canvas of `dims`, before anything of it is painted: the HUD layer calls it on
   * every showing widget ahead of the content pass, so `contentRect` and `bounds` already answer for this frame's
   * canvas when the content and the frame are drawn. A widget that holds itself on the canvas (a window pulled back
   * onto a narrowed one) does it here. Optional; a widget whose geometry ignores the canvas has none.
   */
  layout?(dims: { width: number; height: number }): void;
  /**
   * What `draw` reads besides `ctx`, `bounds`, focus and text measurement
   * (the loaded faces and the installed shaper and bidi engine), which the
   * HUD already watches. Declared, the HUD reuses the widget's previous commands
   * for as long as every entry is `Object.is`-equal to the last call's — the
   * same contract as `RenderLayer.deps`. Absent, `draw` runs on every repaint,
   * which is right for a readout that changes every frame anyway.
   *
   * The commands `draw` returns must then be treated as immutable: a cached
   * tree is handed to the renderer again on later frames.
   */
  deps?(ctx: HudDrawCtx): readonly unknown[];
  /** Optional interior painter, drawn beneath every widget frame and
   *  clipped to `contentRect`. See {@link HudContentCtx}. */
  content?(ctx: HudContentCtx): DrawCommand[];
  /** Region `content` is clipped to. Required when `content` is set. */
  readonly contentRect?: WidgetBounds;
  /** `'round'` when the widget is the circle inscribed in its bounds: its content is clipped to the circle inscribed
   *  in `contentRect`, and its focus ring is round. Default `'rect'`. */
  readonly shape?: 'rect' | 'round';
  hitTest(x: number, y: number): boolean;
  /** True where the widget covers a point but hands its input to what it
   *  shows — a window whose interior is a view on the canvas. The hit walk
   *  stops there without claiming, so neither a widget beneath nor the HUD
   *  takes the press. */
  passes?(x: number, y: number): boolean;
  /** Which gestures this widget consumes. Absent means
   *  {@link DEFAULT_WIDGET_CLAIMS}; `[]` is decoration, and the hit-test walk
   *  descends past it to whatever lies beneath. A gesture not listed goes on
   *  to the topmost widget beneath that claims it, or to the scene where none
   *  does. Read at every hit-test, so a getter may answer differently from one
   *  press to the next. */
  readonly claims?: readonly ClaimableGesture[];
  /** CSS cursor for a point inside this widget, in screen space. Resolved per
   *  point rather than read off hover state, because the layer's `hitTest`
   *  runs for a point and hover state may lag it. */
  cursorAt?(x: number, y: number): string;
  /** Hears each event the widget claims. Return `'pass'` for a wheel it has no use for, such as one along an axis it
   *  does not scroll or past the end of its range: the wheel then goes to the canvas, as if the widget had not claimed
   *  it. The answer to any other event is not read. */
  onPointer(evt: HudPointerEvent): void | 'pass';
  /** True if the widget takes keyboard focus. A press on it focuses it, and
   *  Tab reaches it. Absent means false. */
  readonly focusable?: boolean;
  /** Whether the HUD draws its focus ring around this widget when it has
   *  keyboard focus. Absent means true. A widget that shows focus its own
   *  way — a menu's highlighted row — sets false. */
  readonly focusRing?: boolean;
  /** Position in the HUD's tab order. Widgets that declare one come first,
   *  ascending; the rest follow in the order they were added. */
  readonly tabOrder?: number;
  /** What assistive tech announces when this widget takes focus. */
  readonly accessibleName?: string;
  /** What assistive tech is shown of the widget's insides while it holds focus: a tree of roles
   *  the HUD mirrors as hidden DOM beside the canvas, with the node marked `active` as the
   *  canvas's active descendant. `subscribe` hears each change to the tree. */
  readonly accessibleTree?: HudAccessibleTree;
  /** The text the widget is having typed into it, if it ever does. While this widget holds focus and
   *  `read` gives an edit, the HUD backs it with a hidden DOM input at that spot, which takes the
   *  canvas's DOM focus so an input method can compose into it. Keys still arrive through `onKey`. */
  readonly textInput?: HudTextInput;
  /** Key input while this widget is focused. Return `true` for a key the
   *  widget handled: it then never reaches the canvas's key bindings. Return
   *  `false` and the key falls through to them as if nothing were focused. */
  onKey?(evt: HudKeyEvent): boolean;
  /** Called when the widget gains (`true`) or loses (`false`) focus. `how.step` is the way Tab or Shift+Tab moved
   *  focus onto it (`next` or `prev`), for a widget with stops of its own that enters at its first or its last;
   *  absent when focus came another way, such as a press or `hud.focus`. `how.pointer` is true when a pointer press
   *  focused it, ahead of the press itself: a widget that scrolls to its keyboard target on focus leaves the scroll
   *  alone then, so the press lands on what is under the pointer. */
  onFocusChange?(focused: boolean, how?: { step?: 'next' | 'prev'; pointer?: boolean }): void;
  /** Called by Hud.remove or widget.dispose. Detach event listeners, etc. */
  dispose(): void;
  /** True once disposed. A consumer holding a widget after `hud.remove`
   *  otherwise has no way to ask whether it is still live. Optional so a
   *  hand-written widget stays a plain object; every kit widget reports it. */
  readonly disposed?: boolean;
}

/** One node of a widget's accessibility tree: an element with an ARIA role. */
export interface HudAccessibleNode {
  role: string;
  /** Unique among its siblings, and the same from one read to the next while it stands for the same thing. */
  key: string;
  /** The node's accessible name: the text of a leaf whose role is named by its text, such as `menuitem`, and
   *  `aria-label` on any other. */
  label?: string;
  /** Read after the name: what the node does, or why it is disabled. */
  description?: string;
  /** The node the keyboard is on. At most one in a tree. */
  active?: boolean;
  checked?: boolean;
  /** Set on an option of a list that selects: whether it is selected. */
  selected?: boolean;
  /** Set on a list that selects: whether it selects more than one row at once. */
  multiselectable?: boolean;
  disabled?: boolean;
  /** Set on a node that opens a menu: whether it is open. */
  expanded?: boolean;
  /** Set on the node for the page that is open, written as `aria-current`. */
  current?: 'page';
  /** Set on a node that holds a value in a range, such as a separator that moves: `aria-valuenow`, `-valuemin`, and
   *  `-valuemax`. */
  range?: { now: number; min: number; max: number };
  /** Which way the node runs, written as `aria-orientation`. */
  orientation?: 'horizontal' | 'vertical';
  /** Whether the node is busy, written as `aria-busy` when true. */
  busy?: boolean;
  children?: readonly HudAccessibleNode[];
}

/** A text edit a widget runs, as {@link Widget.textInput} declares it. */
export interface HudTextInput {
  /** While an edit runs, where its caret is in canvas CSS pixels and what the edited field is called; null between
   *  edits. */
  read(): { rect: WidgetBounds; label?: string } | null;
  /** Hear each change to what `read` gives. Returns an unsubscribe. */
  subscribe(fn: () => void): () => void;
  /** The input method's text still being composed, shown in place of the selection; '' once there is none. */
  compose(text: string): void;
  /** Text entered without a key: a finished composition, or a character from the platform's picker. Ends any
   *  composition. */
  insert(text: string): void;
  /** The text a copy takes: the selection, '' with none. Without it a copy takes nothing. */
  selection?(): string;
  /** Take the selection out, as a cut does, and give back what it held; '' with none. Without it a cut takes
   *  nothing. A paste arrives as {@link HudTextInput.insert}. */
  cut?(): string;
}

/** A widget's accessibility tree and how to hear it change. */
export interface HudAccessibleTree {
  read(): HudAccessibleNode;
  subscribe(fn: () => void): () => void;
}

