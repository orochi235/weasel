import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useKitSetting, useLatest } from '@weasel-js/react';
import { after } from '@weasel-js/registry';
import { activeNear } from '../../focusNear';
import type {} from '../../kitSettings';

/** How long the pointer or keyboard focus rests on a row before its tooltip opens. */
export const REST_MS = 300;
/** How long after a row's tooltip closes another row's opens with no rest, as moving across a separator does. */
export const WARM_MS = 500;

// Shared by every row tip, so the pointer moving from a tab or tree to the next keeps a tooltip up as it does in one menu.
let shown = 0;
let cooledAt = Number.NEGATIVE_INFINITY;
/** Whether a row's tooltip is open, or closed by moving off its row so lately that the next opens at once. */
function warm(): boolean {
  const since = Date.now() - cooledAt;
  return shown > 0 || (since >= 0 && since < WARM_MS);
}

/** The row whose tooltip is open, and the element the tooltip points at. */
export interface RowTip {
  id: string;
  el: HTMLElement;
}

/** What rests on a row to open its tooltip. */
export type TipSource = 'hover' | 'focus';

export interface RowTipOptions {
  /** Whether a row has a tooltip that is drawn; asked after each render, and one that has none lets go. Default: it does. */
  tipped?(id: string): boolean;
  /** The element that takes a row's focus, where that is not the one its tooltip points at. */
  focusEl?(id: string): HTMLElement | undefined;
}

export interface RowTips {
  tip: RowTip | null;
  /** `source` came to row `id`: its tooltip opens once the rest is up, or at once while another row's is open or just closed. */
  rest(source: TipSource, id: string, el: HTMLElement): void;
  /** `source` left row `id`. The tooltip closes, or goes back to the row the other source still rests on. */
  leave(source: TipSource, id: string): void;
  /** Closes the tooltip and drops every rest, as a press does. */
  clear(): void;
}

const sameRow = (a: RowTip | null | undefined, b: RowTip): boolean => a?.id === b.id && a.el === b.el;

/** Counts `tip` among those open while it is, and answers a way to close it that leaves the next row to rest in full. */
function useWarmth(tip: RowTip | null): { dismissed(): void } {
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const cold = useRef(false);
  // A tooltip closing because its whole host went away, as a menu closing, warms nothing.
  useEffect(() => {
    if (!tip) return;
    shown++;
    return () => {
      shown--;
      if (cold.current) cooledAt = Number.NEGATIVE_INFINITY;
      else if (mounted.current) cooledAt = Date.now();
      cold.current = false;
    };
  }, [tip]);
  return { dismissed: () => { cold.current = true; } };
}

/**
 * Which row's tooltip is open: that of the row the pointer or keyboard focus last came to and still rests on. Escape
 * closes it until either comes to a row again. A row is not a tooltip trigger of React Aria's: that would make the row
 * itself focusable, and a tree keeps focus on its items. So the tree times the rest itself, hears the Escape, and hands
 * the tooltip the row.
 */
export function useRowTip(options: RowTipOptions = {}): RowTips {
  const [tip, setTip] = useState<RowTip | null>(null);
  const restMs = useKitSetting('tree.tipRestMs') ?? REST_MS;
  const held = useRef<Record<TipSource, RowTip | null>>({ hover: null, focus: null });
  const pending = useRef<{ row: RowTip; cancel(): void } | null>(null);
  /** `tip`, as last set. */
  const open = useRef<RowTip | null>(null);
  const warmth = useWarmth(tip);

  const stopRest = () => {
    pending.current?.cancel();
    pending.current = null;
  };
  const show = (row: RowTip | null) => {
    stopRest();
    open.current = row;
    setTip(row);
  };
  const aim = (row: RowTip) => {
    if (sameRow(open.current, row) || sameRow(pending.current?.row, row)) return;
    if (open.current || warm()) { show(row); return; }
    stopRest();
    pending.current = { row, cancel: after(restMs, () => { if (row.el.isConnected) show(row); }) };
  };

  const rest = (source: TipSource, id: string, el: HTMLElement) => {
    held.current[source] = { id, el };
    aim(held.current[source]);
  };
  const leave = (source: TipSource, id: string) => {
    if (held.current[source]?.id !== id) return;
    held.current[source] = null;
    const still = held.current.hover ?? held.current.focus;
    if (still) aim(still);
    else show(null);
  };
  const clear = () => {
    held.current = { hover: null, focus: null };
    show(null);
  };

  // A row can leave with no pointerleave: folded away by key, filtered out, or redrawn as another element.
  useLayoutEffect(() => {
    for (const source of ['hover', 'focus'] as const) {
      const row = held.current[source];
      if (row && (!row.el.isConnected || options.tipped?.(row.id) === false)) leave(source, row.id);
    }
  });
  useEffect(() => stopRest, []);

  const onEscape = useLatest((e: KeyboardEvent) => {
    if (!tip) return;
    // As on any tooltip's trigger, an Escape on the row only closes the tooltip; one from elsewhere goes on to where it was pressed.
    if (activeNear(tip.el) === (options.focusEl?.(tip.id) ?? tip.el)) e.stopPropagation();
    warmth.dismissed();
    clear();
  });
  useEffect(() => {
    if (!tip) return undefined;
    const doc = tip.el.ownerDocument;
    const onKeyDown = (e: KeyboardEvent) => { if (e.key === 'Escape') onEscape.current(e); };
    doc.addEventListener('keydown', onKeyDown, true);
    return () => { doc.removeEventListener('keydown', onKeyDown, true); };
  }, [tip, onEscape]);

  return { tip, rest, leave, clear };
}
