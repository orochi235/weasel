import { useState, type ButtonHTMLAttributes, type CSSProperties, type FocusEvent, type KeyboardEvent, type ReactElement } from 'react';
import { tileColumn, tileKey, type ColumnSpan, type LastRow } from '@weasel-js/ui-input';
import { ownMatches } from '@weasel-js/gestures';
import { inlineDirection } from '../../useRovingTabIndex';
import { useRecordRecentColor } from '../RecentColors/RecentColorsProvider';
import { describedBy, useHoldReason } from '../Disabled/HoldReason';
import { droppedHeldHandlers } from '../Disabled/heldHandlers';
import { composeHandler, type DataAttributes } from '../../nativeProps';
import type { SwatchGridOption } from './SwatchGrid';
import { repeatKeys } from '../../repeatKeys';
import s from './SwatchGrid.module.css';

function nameOf(o: SwatchGridOption): string {
  return o.label ?? o.value ?? 'None';
}

/** What tells a swatch apart from the rest: its `id`, else its color. */
export function swatchId(o: SwatchGridOption): string | null {
  return o.id ?? o.value;
}

/** A React key per swatch, apart from any other child's key, with a repeated id told apart by how many came before. */
export function swatchKeys(options: readonly SwatchGridOption[]): string[] {
  return repeatKeys(options, (o) => {
    const id = swatchId(o);
    return id === null ? 'swatch-none' : `swatch:${id}`;
  });
}

/** A palette's `value`: the id of its one current swatch, or a list of the ids pressed, which makes every swatch a
 *  toggle. */
export type SwatchValue = string | null | readonly (string | null)[];

/** Which of `options` a palette's `value` marks, whether they are toggles, and the first marked, or -1. */
export function swatchMarks(options: readonly SwatchGridOption[], value: SwatchValue | undefined): {
  toggles: boolean;
  marked: (i: number) => boolean;
  first: number;
} {
  if (value === undefined || value === null || typeof value === 'string') {
    const current = value === undefined ? -1 : options.findIndex((o) => swatchId(o) === value);
    return { toggles: false, marked: (i) => i === current, first: current };
  }
  const ids = new Set(value);
  const marked = (i: number) => ids.has(swatchId(options[i]!));
  return { toggles: true, marked, first: options.findIndex((_, i) => marked(i)) };
}

/** What a palette is told when a swatch applies: the swatch's id (its color unless it names one), and the swatch. */
export type SwatchSelect = (id: string | null, option: SwatchGridOption) => void;

/** What a palette does with a swatch: apply it to either target, recording its color as recent. */
export interface SwatchApply {
  onSelect: (option: SwatchGridOption) => void;
  onAltSelect: ((option: SwatchGridOption) => void) | undefined;
}

/** Applies that call `onSelect` or `onAltSelect` with the swatch's id and record its color into the nearest recent
 *  colors. */
export function useSwatchApply(onSelect: SwatchSelect, onAltSelect?: SwatchSelect): SwatchApply {
  const record = useRecordRecentColor();
  const recorded = (to: SwatchSelect) => (o: SwatchGridOption): void => {
    to(swatchId(o), o);
    if (o.value !== null) record(o.value);
  };
  return { onSelect: recorded(onSelect), onAltSelect: onAltSelect && recorded(onAltSelect) };
}

const GRID_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End']);

/** The attribute on a palette's root: what tells its swatches from those of a palette nested in it, as in a lead. */
export const PALETTE_ROOT = 'data-swatch-palette';

/** The swatches of the palette whose root is `root`, in order, and none of a palette nested in it. */
export const swatchesIn = (root: Element | null): HTMLElement[] =>
  (root === null ? [] : ownMatches(root, '[data-swatch]', `[${PALETTE_ROOT}]`));

/** The column a run of Up and Down presses in a palette started from, and what it holds for: the swatch (by its
 *  {@link swatchKeys} key) the last of them landed on, and the layout it was read in. */
export interface SwatchColumn {
  span: ColumnSpan;
  at: string;
  count: number;
  columns: number;
  lastRow: LastRow;
}

/** The key handler of swatch `i`: arrows rove focus among `swatches()`, Shift+Enter applies to the alternate target.
 *  `held`, given, keeps the column across consecutive Up and Down presses, so Down then Up comes back to the swatch it
 *  left; any other arrow, Home, or End lets go of it, and so should focus arriving any other way. */
export function swatchKeyDown(
  i: number, options: readonly SwatchGridOption[], columns: number, apply: SwatchApply, swatches: () => HTMLElement[],
  lastRow: LastRow = 'start', held?: { current: SwatchColumn | null },
) {
  return (e: KeyboardEvent<HTMLButtonElement>): void => {
    if (e.key === 'Enter') {
      if (e.shiftKey && apply.onAltSelect) {
        e.preventDefault();
        if (!options[i]!.disabled) apply.onAltSelect(options[i]!);
      }
      return;
    }
    if (!GRID_KEYS.has(e.key)) return;
    e.preventDefault();
    const count = options.length;
    const spec = { columns, lastRow };
    const vertical = e.key === 'ArrowUp' || e.key === 'ArrowDown';
    const keys = held && vertical ? swatchKeys(options) : [];
    const kept = held?.current;
    const span = !held || !vertical ? undefined
      : kept && kept.at === keys[i] && kept.count === count && kept.columns === columns && kept.lastRow === lastRow ? kept.span
      : tileColumn(i, count, spec) ?? undefined;
    const next = tileKey(i, e.key, count, spec, { dir: inlineDirection(e.currentTarget), column: span });
    if (next === null || next === i) return;
    if (held) held.current = span ? { span, at: keys[next]!, count, columns, lastRow } : null;
    swatches()[next]?.focus();
  };
}

/** Which of a palette's swatches, keyed by `keys` ({@link swatchKeys}), holds its one tab stop: the focused one while
 *  focus is inside, so Tab leaves the palette from wherever the arrows took it, else `current`, else the first. Each
 *  swatch reports its focus through `focused`, and the palette's root takes `onBlur`. The focused swatch is held by its
 *  key, and let go once focus leaves or the swatch is gone, a removal that sends no blur included. */
export function useSwatchStop(current: number, keys: readonly string[]): {
  stop: number;
  focused: (i: number) => void;
  onBlur: (e: FocusEvent<HTMLElement>) => void;
} {
  const [inside, setInside] = useState<string | null>(null);
  const at = inside === null ? -1 : keys.indexOf(inside);
  // Let go during render, so a swatch with its key added back later does not take the stop with focus elsewhere.
  if (inside !== null && at < 0) setInside(null);
  return {
    stop: at >= 0 ? at : current >= 0 ? current : 0,
    focused: (i) => setInside(keys[i] ?? null),
    onBlur: (e) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setInside(null);
    },
  };
}

/** Props of {@link SwatchButton}. Every native `<button>` attribute and handler but the ones it writes itself
 *  passes through: a palette's roving keys and focus, the data attributes a layout reads off the swatch, and the
 *  attributes its palette's hold puts on it (`aria-disabled`, `aria-describedby`). */
export type SwatchButtonProps = Omit<
  ButtonHTMLAttributes<HTMLButtonElement>, 'type' | 'aria-label' | 'aria-current' | 'aria-pressed' | 'tabIndex' | 'children'
> & DataAttributes & {
  // Refused by name too: JSX takes a hyphenated attribute the props merely leave out.
  'aria-label'?: never;
  'aria-current'?: never;
  'aria-pressed'?: never;
  option: SwatchGridOption;
  /** Whether this swatch is its palette's one tab stop. */
  tabStop: boolean;
  /** Whether to mark this swatch current, or, a toggle, pressed. */
  current: boolean;
  /** Whether the swatch is a toggle, `current` read as `aria-pressed` rather than `aria-current`. */
  toggle?: boolean;
  /** What a click, a shift-click and a right-click apply to: {@link useSwatchApply}'s. A caller's `onClick` or
   *  `onContextMenu` runs first, and one that calls `preventDefault()` applies nothing. A `disabled` swatch runs none of a caller's
   *  press, drag, or context-menu handlers. */
  apply: SwatchApply;
};

/** One swatch: its color over the checker, its glyph centered over that in its ink, named by its label, applying on
 *  click and to the alternate target on shift-click or right-click. A `disabled` swatch applies nothing and stays
 *  reachable by the arrows, as an item of a composite does, saying its `disabledReason` where it has one. */
export function SwatchButton(
  { option: o, tabStop, current, toggle = false, apply, className, style, onClick, onContextMenu, ...native }: SwatchButtonProps,
): ReactElement {
  const name = nameOf(o);
  const off = o.disabled === true;
  const reason = useHoldReason(off ? o.disabledReason : undefined);
  const paint = {
    ...style,
    ...(o.value === null ? {} : { '--swatch': o.value }),
    ...(o.ink === undefined ? {} : { '--swatch-ink': o.ink }),
  } as CSSProperties;
  return reason.wrap(
    <button
      title={reason.tells ? undefined : name}
      {...native}
      type="button"
      className={className ? `${s.swatch} ${className}` : s.swatch}
      aria-label={name}
      tabIndex={tabStop ? 0 : -1}
      aria-current={!toggle && current ? 'true' : undefined}
      aria-pressed={toggle ? current : undefined}
      {...(off ? { ...droppedHeldHandlers(native), draggable: undefined, 'aria-disabled': true, 'data-disabled': '' } : {})}
      aria-describedby={describedBy(native['aria-describedby'], reason.describedBy)}
      data-swatch=""
      {...(o.value === null ? { 'data-none': '' } : {})}
      style={paint}
      onClick={off ? undefined : composeHandler(onClick, (e) => {
        if (e.shiftKey && apply.onAltSelect) apply.onAltSelect(o);
        else apply.onSelect(o);
      })}
      onContextMenu={composeHandler(
        off ? undefined : onContextMenu,
        apply.onAltSelect ? (e) => { e.preventDefault(); if (!off) apply.onAltSelect?.(o); } : undefined,
      )}
    >
      {o.glyph != null && <span className={s.glyph} aria-hidden="true">{o.glyph}</span>}
    </button>,
  );
}
