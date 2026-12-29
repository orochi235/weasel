import { createKeyedEmitter } from '@weasel-js/registry';
import { createRevision } from '../widget';
import type { Widget, WidgetBounds, HudDrawCtx, HudKeyEvent, HudPointerEvent } from '../widget';
import type { DrawCommand } from '@weasel-js/core/renderer';
import { roundRectPath, rectContainsPointHalfOpen } from '@weasel-js/geom';
import { IDLE_PRESS, isPressKey, pressStep, type PressInput, type PressState } from '@weasel-js/ui-input';
import {
  envPx, exactly, measureButton, type ButtonFace, type ButtonLayout, type ButtonSize, type HeadlessComponent,
} from '@weasel-js/ui-logic';
import { hudFace, hudMeasureEnv, lineExtent, startX } from '../measureEnv';
import { ellipsize } from '../menu/textWidth';
import { textCommandFromRuns } from '@weasel-js/core';
import { solidFill } from '@weasel-js/paint';
import { toIconSpec } from '@weasel-js/icons';
import { iconCommands, type GlyphSource } from '../glyph';
import { spinnerCommands } from '../spinner';

/** The events a button reports through `subscribe`. */
export type ButtonEvent = 'press' | 'hover' | 'leave';
/** A button event listener. */
export type ButtonHandler = () => void;

/** Options for a button widget. The three fill colors cover its rest, hover
 *  and pressed states. */
export interface ButtonOptions {
  id: string;
  x: number; y: number; width: number; height: number;
  label: string;
  /** The type scale the label is set at, as ui's `Button` takes it. Default `'md'`. */
  size?: ButtonSize;
  fill?: string;
  pressedFill?: string;
  hoverFill?: string;
  textColor?: string;
  /** Overrides the size's font size, as `--wzl-field-font-size` does a DOM button's. */
  fontSize?: number;
  fontFamily?: string;
  /** CSS cursor over the button's bounds. Defaults to `'pointer'`. */
  cursor?: string;
  /** Whether Tab and a press give the button keyboard focus. Default true;
   *  a focused button presses on Enter or Space. */
  focusable?: boolean;
  /** Position in the HUD's tab order; see {@link Widget.tabOrder}. */
  tabOrder?: number;
  /** Injected by Hud factories to trigger redraw on mutation. */
  onChange?: () => void;
  /** Injected by Hud factories. Called from dispose() to remove this widget
   *  from its HUD's list. No-op for bare-factory consumers. */
  removeFromHud?: () => void;
}

/** A clickable labeled box that tracks hover and press state itself and
 *  reports them to listeners. */
export interface ButtonWidget extends Widget {
  setLabel(label: string): void;
  setBounds(b: WidgetBounds): void;
  setHidden(hidden: boolean): void;
  /** Report `event` to `handler`. Returns the unsubscribe. */
  subscribe(event: ButtonEvent, handler: ButtonHandler): () => void;
  dispose(): void;
}

/** A HUD button's state: what it shows, and where a press on it stands. It draws its label in one font, so it takes
 *  no runs and no outside label width. */
export interface HudButtonState extends Omit<ButtonFace<string>, 'runs' | 'labelWidth'> {
  readonly press: PressState;
}

/** Where a HUD button draws, and the colors and face it draws in; each color defaults to the theme's. */
export interface HudButtonTarget {
  readonly bounds: WidgetBounds;
  readonly ctx: HudDrawCtx;
  readonly fill?: string;
  readonly hoverFill?: string;
  readonly pressedFill?: string;
  readonly textColor?: string;
  readonly fontFamily?: string;
  readonly fontSize?: number;
  /** Where the glyphs `icon`, `leadingIcon`, and `trailingIcon` name are found, as a menu finds its rows' icons. A
   *  name with no source, or one the source lacks, draws nothing in its part. */
  readonly icons?: GlyphSource;
}

const fontOverride = (fontSize: number | undefined) =>
  (fontSize !== undefined ? { '--wzl-field-font-size': `${fontSize}px` } : undefined);

/**
 * A button on a HUD, on the contract ui's `Button` implements in the DOM: one `measure` from `@weasel-js/ui-logic`,
 * and a `draw` that lays its parts into `target.bounds` and paints them as draw commands.
 */
export const hudButton: HeadlessComponent<HudButtonState, ButtonLayout, HudButtonTarget, DrawCommand[]> = {
  measure: measureButton,
  draw(state, target) {
    const { bounds: b, ctx } = target;
    const t = ctx.tokens;
    const env = hudMeasureEnv(ctx, target.fontFamily, fontOverride(target.fontSize));
    const { layout, baseline } = measureButton(state, exactly(b.width, b.height), env);
    const color = state.press.held ? target.pressedFill ?? t['--wzl-surface-pressed']
      : state.press.hovered ? target.hoverFill ?? t['--wzl-surface-hover']
        : target.fill ?? t['--wzl-surface-raised'];
    // ui's Button.module.css: `--wzl-button-radius`, else a tenth of the height.
    const radius = envPx(env, '--wzl-button-radius', b.height * 0.1);
    const body: DrawCommand = {
      kind: 'path', path: roundRectPath(b.x, b.y, b.width, b.height, radius), fill: solidFill(color),
    };
    const out: DrawCommand[] = [];
    // The face the measure fitted the label in: its weight and style as well as its size.
    const face = hudFace(layout.metrics.font, target.fontFamily ?? ctx.defaultFont, ctx.direction);
    const { font } = face;
    const { ascent, descent, capHeight } = lineExtent(font.fontFamily, font.fontSize, font.fontWeight, font.fontStyle);
    // With no leading, the line's baseline sits one ascent below its origin.
    const trimmed = capHeight === undefined ? undefined : { ...font, lineHeight: (ascent + descent) / font.fontSize };
    const ink = target.textColor ?? t['--wzl-fg'];
    // Every part the measure laid out, each in its rect, which already reads right to left where the ctx does.
    for (const { part, rect } of layout.parts) {
      const at = { x: b.x + rect.x, y: b.y + rect.y, width: rect.width, height: rect.height };
      if (part === 'spinner') { out.push(...spinnerCommands(at, ink)); continue; }
      if (part !== 'label') {
        const name = part === 'icon' ? state.icon : part === 'leading' ? state.leadingIcon : state.trailingIcon;
        const spec = toIconSpec(name);
        if (spec && target.icons) out.push(...iconCommands(target.icons, spec, { x: at.x, y: at.y, size: at.width, color: ink }));
        continue;
      }
      // The text the measure fitted, held to the label part's width, which it trims to what the button leaves it.
      const label = ellipsize(layout.labelText, rect.width, font.fontSize, font.fontFamily, face.measure);
      out.push(textCommandFromRuns(
        b.x + startX(rect, ctx.direction === 'rtl' ? face.width(label) : 0, ctx.direction), trimmed ? b.y + baseline - ascent : b.y,
        [{ text: label, fill: solidFill(ink) }],
        trimmed ?? font,
        undefined, trimmed ? undefined : b.height, trimmed ? undefined : 'center',
      ));
    }
    const overflows = layout.parts.some(({ rect }) =>
      rect.x < 0 || rect.y < 0 || rect.x + rect.width > b.width || rect.y + rect.height > b.height);
    return overflows ? [body, { kind: 'group', clip: { kind: 'rect', ...b }, children: out }] : [body, ...out];
  },
};

/** A HUD pointer event as a press reads it, or null for one a press ignores. */
function pressInput(evt: HudPointerEvent, inside: (x: number, y: number) => boolean): PressInput | null {
  switch (evt.type) {
    case 'down': return { type: 'down' };
    case 'move': case 'up': return { type: evt.type, inside: inside(evt.x, evt.y) };
    case 'cancel': return { type: 'cancel' };
    case 'hovermove': return { type: 'enter' };
    case 'hoverleave': return { type: 'leave' };
    default: return null;
  }
}

export function createButton(opts: ButtonOptions): ButtonWidget {
  if (!(opts.width > 0 && opts.height > 0)) {
    throw new Error(`createButton: bounds must have positive w/h (got ${opts.width}x${opts.height})`);
  }
  let disposed = false;
  const rev = createRevision(opts.onChange);
  let bounds: WidgetBounds = { x: opts.x, y: opts.y, width: opts.width, height: opts.height };
  let hidden = false;
  let label = opts.label;
  let press: PressState = IDLE_PRESS;
  // Space presses on its release, as a native `<button>` does; its keydown arms it, and focus leaving disarms it.
  let spaceArmed = false;
  const setSpaceArmed = (armed: boolean) => {
    if (spaceArmed === armed) return;
    spaceArmed = armed;
    rev.changed();
  };

  // Each report goes to the listeners held as it starts, and one that throws leaves the rest heard.
  const reports = createKeyedEmitter<ButtonEvent>();
  const emit = (e: ButtonEvent) => { reports.emit(e); };

  const isInside = (x: number, y: number) => rectContainsPointHalfOpen(bounds, x, y);

  const assertNotDisposed = () => {
    if (disposed) throw new Error('weasel-hud: cannot mutate a disposed widget.');
  };

  return {
    id: opts.id,
    deps: rev.deps,
    get bounds() { return bounds; },
    get hidden() { return hidden; },
    get disposed() { return disposed; },
    focusable: opts.focusable ?? true,
    ...(opts.tabOrder !== undefined ? { tabOrder: opts.tabOrder } : {}),
    get accessibleName() { return label; },
    // As a native `<button>`: Enter presses on keydown, each auto-repeat included; Space presses once, on keyup,
    // after a keydown this button heard. Both halves of a Space are claimed, so neither reaches the canvas alone.
    onKey(evt: HudKeyEvent): boolean {
      if (!isPressKey(evt.key)) return false;
      if (evt.key === ' ') {
        if (evt.type === 'keydown') { setSpaceArmed(true); return true; }
        if (!spaceArmed) return false;
        setSpaceArmed(false);
        emit('press');
        return true;
      }
      if (evt.type !== 'keydown') return false;
      emit('press');
      return true;
    },
    onFocusChange(focused: boolean) { if (!focused) setSpaceArmed(false); },
    setBounds(b) { assertNotDisposed(); bounds = { ...b }; rev.changed(); },
    setHidden(h) {
      assertNotDisposed();
      hidden = h;
      if (h) {
        spaceArmed = false;
        const wasHovered = press.hovered;
        press = pressStep(pressStep(press, { type: 'cancel' }).state, { type: 'leave' }).state;
        if (wasHovered) emit('leave');
      }
      rev.changed();
    },
    setLabel(l) { assertNotDisposed(); label = l; rev.changed(); },
    subscribe(event, handler) {
      assertNotDisposed();
      return reports.subscribe(event, handler);
    },
    draw(ctx: HudDrawCtx): DrawCommand[] {
      return hudButton.draw({ label, size: opts.size, press: spaceArmed ? { ...press, held: true } : press }, {
        bounds, ctx, fill: opts.fill, hoverFill: opts.hoverFill, pressedFill: opts.pressedFill,
        textColor: opts.textColor, fontFamily: opts.fontFamily, fontSize: opts.fontSize,
      });
    },
    hitTest(x, y) {
      if (hidden) return false;
      return isInside(x, y);
    },
    cursorAt(x, y) {
      if (hidden || !isInside(x, y)) return 'default';
      return opts.cursor ?? 'pointer';
    },
    // A double-click already fired two presses; the other arms are claimed so
    // they don't reach the scene, not because a button reacts to them.
    onPointer(evt: HudPointerEvent): void {
      const input = pressInput(evt, isInside);
      if (!input) return;
      const was = press;
      const step = pressStep(press, input);
      press = step.state;
      if (step.pressed) emit('press');
      if (press.hovered !== was.hovered) emit(press.hovered ? 'hover' : 'leave');
      if (press !== was && (press.held !== was.held || press.hovered !== was.hovered)) rev.changed();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      opts.removeFromHud?.();
      for (const e of ['press', 'hover', 'leave'] as const) reports.clear(e);
    },
  };
}
