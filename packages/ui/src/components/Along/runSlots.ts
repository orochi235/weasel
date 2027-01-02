import { useContext, useLayoutEffect, useRef, useState, useSyncExternalStore, type Context, type CSSProperties, type RefObject } from 'react';
import { useListenOn } from '@weasel-js/react';
import type { RunAlign, TrackRun } from '@weasel-js/geom';
import { createEmitter } from '@weasel-js/registry';
import { ownMatches } from '@weasel-js/gestures';
import { clamp, maxOf } from '@weasel-js/geom';
import { insideOf } from './runBend';
import { rewatch, useItemLengths, type RunItemsOf, type RunKeyOf, type Watch } from './useItemLengths';
import { useRunRow, type RunItemPlace, type RunOverflow, type RunRow } from './useRunRow';

/** The attribute a slot's element carries its key in, and a host's root carries to mark where its slots end. */
export const RUN_SLOT = 'data-run-slot';
export const RUN_HOST = 'data-run-host';

/** What a part spreads on its element to take its place on a run: its key always, its place once laid out. */
export interface RunSlotProps {
  [RUN_SLOT]: string;
  className?: string;
  style?: CSSProperties;
  'data-clipped'?: RunItemPlace['clipped'];
  /** Px along the run to the part's center. */
  'data-run-at'?: number;
  /** Which of the part's own sides, as drawn, faces the inside of the run's bend. */
  'data-inside'?: 'top' | 'bottom';
}

/**
 * Places handed by key from a host that lays parts along a run to the parts themselves, which it does not render: a
 * tab list's tabs, a radio group's radios. Without a host publishing, every part reads `undefined` and draws as it
 * would off a run.
 */
export interface RunSlots {
  /** Whether a component above the one that made the channel hosts its slots, so a part that would host them joins. */
  readonly held: boolean;
  subscribe(listener: () => void): () => void;
  /** The places published, or null while nothing hosts. */
  current(): ReadonlyMap<string, RunSlotProps> | null;
  publish(places: ReadonlyMap<string, RunSlotProps> | null): void;
}

/** A channel for {@link RunSlots}; `held` when the component making it hosts the slots itself. */
export function createRunSlots(held = false): RunSlots {
  let places: ReadonlyMap<string, RunSlotProps> | null = null;
  let signature = 'null';
  const changed = createEmitter();
  return {
    held,
    subscribe: changed.subscribe,
    current: () => places,
    publish(next) {
      const sig = next === null ? 'null' : JSON.stringify([...next]);
      if (sig === signature) return;
      signature = sig;
      places = next;
      changed.emit();
    },
  };
}

const NO_SLOTS = { subscribe: () => () => {}, current: () => null };

/**
 * The props a part keyed `key` spreads to take its place on the run its family's channel hosts, or undefined off one.
 * Each family of parts reads its own context, so a radio inside a tab's panel never takes a tab's place.
 */
export function useRunSlot(context: Context<RunSlots | null>, key: string | undefined): RunSlotProps | undefined {
  const slots = useContext(context) ?? NO_SLOTS;
  return slotOf(useSyncExternalStore(slots.subscribe, slots.current, slots.current), key);
}

/** The props for `key` among `places` as a channel publishes them; a host reads its own parts' with it. */
export function slotOf(places: ReadonlyMap<string, RunSlotProps> | null, key: string | undefined): RunSlotProps | undefined {
  if (places === null || key === undefined) return undefined;
  return places.get(key) ?? { [RUN_SLOT]: key };
}

/** `className` and `slot`'s class joined, for a part merging its own class with its place. */
export function slotClass(slot: RunSlotProps | undefined, className: string | undefined): string | undefined {
  return [className, slot?.className].filter(Boolean).join(' ') || undefined;
}

/** A part's own `style`, a React Aria render-prop function included, with `slot`'s placement over it. */
export function slotStyle<R>(
  slot: RunSlotProps | undefined,
  own: CSSProperties | ((values: R) => CSSProperties | undefined) | undefined,
): CSSProperties | ((values: R) => CSSProperties | undefined) | undefined {
  const place = slot?.style;
  if (place === undefined) return own;
  return typeof own === 'function' ? (values) => ({ ...own(values), ...place }) : { ...own, ...place };
}

const keyOf: RunKeyOf = (el) => el.getAttribute(RUN_SLOT);

/** The slots under `root` in document order that no nearer host holds. */
export const slotItems: RunItemsOf = (root) => ownMatches(root, `[${RUN_SLOT}]`, `[${RUN_HOST}]`);

/** What {@link useRunSlotHost} reads. */
export interface RunSlotHostArgs {
  slots: RunSlots;
  /** The host's root, which carries {@link RUN_HOST} and the row's `rootProps`. */
  root: RefObject<HTMLElement | null>;
  run: TrackRun;
  gap: number;
  align: RunAlign;
  overflow?: RunOverflow;
  /** Whether a press on `target` is its own to drag, so the run does not scroll from it. Default: none is. */
  ownsPress?: (target: Element) => boolean;
}

/** A run row of slots, as {@link useRunSlotHost} lays them. */
export interface RunSlotHost extends RunRow {
  /** The slots found, in run order. */
  keys: readonly string[];
  /** The tallest slot's height, px: how thick the row stands across the run. */
  thickness: number;
  /** A slot's place, or undefined for a key not on the run. */
  placeOf(key: string): RunItemPlace | undefined;
  /** A slot's length along the run, px; 0 for a key not on it. */
  lengthOf(key: string): number;
}

/**
 * Lays the slots under `root` along `run` in document order and publishes each one's place on `slots` by its key, for
 * the parts reading them with {@link useRunSlot}. Read again after every commit, so a part added, removed or reordered
 * takes its place.
 */
export function useRunSlotHost({ slots, root, run, gap, align, overflow, ownsPress }: RunSlotHostArgs): RunSlotHost {
  const [seen, setSeen] = useState(EMPTY_SEEN);
  // A slot can grow taller with no commit here, as when a font lands; the item lengths only follow its width.
  const sizes = useRef<Watch | null>(null);
  useLayoutEffect(() => {
    const look = (): void => setSeen((prev) => seenUnder(root.current, prev));
    look();
    if (sizes.current !== null && root.current !== null) rewatch(sizes.current, slotItems(root.current));
  });
  // Re-rendered with the parts it publishes to, so it reads them again once they carry their keys.
  useSyncExternalStore(slots.subscribe, slots.current, slots.current);
  // A part that renders elsewhere, as React Aria renders a tab, may take its key in a commit of its own.
  useListenOn(root, (el) => {
    if (typeof MutationObserver === 'undefined') return () => {};
    const look = (): void => setSeen((prev) => seenUnder(root.current, prev));
    look();
    const watch = new MutationObserver(look);
    watch.observe(el, { subtree: true, childList: true, attributes: true, attributeFilter: [RUN_SLOT, RUN_HOST] });
    if (typeof ResizeObserver !== 'undefined') {
      sizes.current = { observer: new ResizeObserver(look), watched: new Set() };
      rewatch(sizes.current, slotItems(el));
    }
    return () => {
      watch.disconnect();
      sizes.current?.observer.disconnect();
      sizes.current = null;
    };
  });
  const lengths = useItemLengths(root, seen.keys, keyOf, slotItems);
  const row = useRunRow({ root, keyOf, keys: seen.keys, itemsOf: slotItems, run, lengths: seen.keys.map((key) => lengths.get(key) ?? 0), gap, align, overflow, ownsPress });
  const index = new Map(seen.keys.map((key, i) => [key, i]));
  const placeOf = (key: string): RunItemPlace | undefined => {
    const i = index.get(key);
    return i === undefined ? undefined : row.place(i);
  };

  const places = new Map<string, RunSlotProps>();
  for (const key of seen.keys) {
    const at = placeOf(key)!;
    const drawnAt = at.past === 'hold' && at.clipped === 'past' ? clamp(at.at, 0, 1) : at.at;
    places.set(key, { [RUN_SLOT]: key, className: at.className, style: at.style, 'data-clipped': at.clipped, 'data-run-at': at.at * run.length, 'data-inside': insideOf(run, drawnAt, at.past) });
  }
  useLayoutEffect(() => slots.publish(root.current === null ? null : places));
  useLayoutEffect(() => () => slots.publish(null), [slots]);
  return { ...row, keys: seen.keys, thickness: seen.thickness, placeOf, lengthOf: (key) => (index.has(key) ? (lengths.get(key) ?? 0) : 0) };
}

/** The slots a host last found, the elements themselves kept so one replaced under the same key commits the host,
 *  which then watches the new element's size. */
interface Seen {
  items: readonly Element[];
  keys: readonly string[];
  thickness: number;
}

const EMPTY_SEEN: Seen = { items: [], keys: [], thickness: 0 };

/** The slots under `el` and the tallest one's height, or `prev` itself when none of them has changed. */
function seenUnder(el: HTMLElement | null, prev: Seen): Seen {
  if (el === null) return EMPTY_SEEN;
  const items = slotItems(el) as HTMLElement[];
  const keys = items.map((item) => keyOf(item)!);
  const thickness = Math.max(0, maxOf(items, (item) => item.offsetHeight));
  const same = prev.thickness === thickness && prev.items.length === items.length && items.every((item, i) => item === prev.items[i] && keys[i] === prev.keys[i]);
  return same ? prev : { items, keys, thickness };
}
