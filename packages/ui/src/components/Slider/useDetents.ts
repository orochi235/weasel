import { useRef, useState, type ReactNode } from 'react';
import { useLatest } from '@weasel-js/react';
import type { Edit } from '@weasel-js/ui-input';
import { useControlEdits } from '../../useControlEdits';
import type { SliderProps, SliderStop, Thumb } from './types';

/** What a detent can carry. Narrowed so identity comparison and React keys
 *  both work without a keying callback. */
export type DetentValue = string | number;

/** One detent of {@link useDetents}. */
export type DetentItem<V extends DetentValue = number> = {
  value: V;
  /** Drawn under the detent. Defaults to `formatLabel(value)`, then `value`. */
  label?: ReactNode;
  /** Spoken form, when the drawn label is not the right thing to say. */
  ariaLabel?: string;
};

/**
 * Options for {@link useDetents}. `items` takes bare values or `DetentItem`s
 * interchangeably — a bare value is a detent with no label of its own.
 *
 * The callbacks are `Slider`'s, by value: `onInput` hears each detent the thumb passes through, once and in order,
 * however far one pointer move or keystroke takes it, and `onChange` the detent an edit lands on
 * (`docs/conventions.md`, "Edit callbacks").
 */
export type DetentsOptions<V extends DetentValue = number> = {
  items: readonly (V | DetentItem<V>)[];
  value: V;
  onInput?: (value: V, index: number) => void;
  onChange?: (value: V, index: number) => void;
  onCancel?: () => void;
  formatLabel?: (value: V, index: number) => ReactNode;
};

/** The value an edit moves, and the detent it is drawn on. */
interface Selected<V extends DetentValue> {
  value: V;
  index: number;
}

/** The {@link Slider} props {@link useDetents} supplies; spread them onto one. */
export type DetentSliderProps = Required<Pick<SliderProps, 'thumbs' | 'min' | 'max' | 'stops' | 'snap' | 'trackClick'>>
  & Pick<SliderProps, 'onInput' | 'onChange' | 'onCancel' | 'onRollback'>;

function normalize<V extends DetentValue>(items: readonly (V | DetentItem<V>)[]): DetentItem<V>[] {
  return items.map(it => (typeof it === 'object' && it !== null ? it : ({ value: it } as DetentItem<V>)));
}

/** The detent a selection made earlier is on now: where it was while that detent still holds its value, else where the
 *  value has gone, or undefined once it has left the list. */
function resolve<V extends DetentValue>(items: readonly DetentItem<V>[], { value, index }: Selected<V>): number | undefined {
  if (items[index]?.value === value) return index;
  const at = items.findIndex((it) => it.value === value);
  return at === -1 ? undefined : at;
}

/**
 * The detent to draw for a value the list does not hold. A number lands on
 * the nearest one, so a value arriving from a numeric field or an older save
 * renders where it belongs rather than silently reading as the first detent.
 */
function nearestDetent<V extends DetentValue>(items: readonly DetentItem<V>[], value: V): number {
  if (typeof value !== 'number') return 0;
  let best = 0;
  let bestGap = Infinity;
  items.forEach(({ value: v }, i) => {
    if (typeof v !== 'number') return;
    const gap = Math.abs(v - value);
    if (gap < bestGap) {
      bestGap = gap;
      best = i;
    }
  });
  return best;
}

function plainText(label: ReactNode, fallback: DetentValue): string {
  return typeof label === 'string' || typeof label === 'number' ? String(label) : String(fallback);
}

/**
 * A {@link Slider} over a fixed list of values: one detent per value, evenly
 * spaced, the thumb resting on one of them. The values need only be ordered,
 * not numeric.
 *
 * The slider runs over the *index* of `items`, under `snap: 'strict'`, which
 * keeps the detents evenly spaced however the values are distributed. Since
 * the index is meaningless to a screen reader, the value is published as the
 * thumb's `aria-valuetext`. Everything else — `stopLabels`, `trackHeight`,
 * `aria-label`, an `Along` — is the slider's own:
 *
 * ```tsx
 * <Slider aria-label="Rate" stopLabels="ends" {...useDetents({ items, value, onChange })} />
 * ```
 *
 * Two items may share a value: the thumb stays on the one it was moved to for
 * as long as `value` is that value, and a value set from outside selects the
 * first.
 *
 * For numbers that may also rest between the detents, give `Slider` magnetic
 * stops and `spacing="even"` instead.
 */
export function useDetents<V extends DetentValue = number>(options: DetentsOptions<V>): DetentSliderProps {
  const { value, onInput, onChange, onCancel, formatLabel } = options;
  const items = normalize(options.items);
  // The last detent reported, which tells apart two that share a value.
  const [reported, setReported] = useState<Selected<V> | null>(null);
  const indexOf = (sel: Selected<V>) => resolve(items, sel) ?? nearestDetent(items, sel.value);
  const index = indexOf(reported?.value === value ? reported : { value, index: -1 });
  const report = (send: (value: V, index: number) => void) => (sel: Selected<V>) => {
    const at = indexOf(sel);
    setReported({ value: sel.value, index: at });
    send(sel.value, at);
  };
  // The edit is of the caller's own value, so a cancel hands that back rather than the detent it is drawn on, which the
  // slider's edit puts back.
  const { shown: drawn, edits } = useControlEdits<Selected<V>>({ value, index }, {
    onInput: onInput && report(onInput),
    onChange: onChange && report(onChange),
    onCancel,
  });
  // A detent that moved in the list is still the one chosen, and one that left it no longer is.
  const shown = resolve(items, drawn) ?? index;
  const latestItems = useLatest(items);
  const same = (a: Selected<V>, b: Selected<V>): boolean =>
    a.value === b.value && resolve(latestItems.current, a) === resolve(latestItems.current, b);
  const driven = useRef<Edit<Selected<V>> | null>(null);
  // What the slider's open edit last previewed, at the index the slider knows it by.
  const previewed = useRef<Selected<V> | null>(null);
  const slider = edits.nested(edits, () => {
    driven.current = edits.begin(undefined, { drawn: { value: items[index]!.value, index }, same });
    return driven.current;
  });

  const labelOf = (item: DetentItem<V>, i: number): ReactNode =>
    item.label ?? formatLabel?.(item.value, i) ?? String(item.value);
  const current = items[shown];
  // The detent a thumb list names, or none: a removed thumb leaves an empty list, and a drag that began over a longer
  // list can name a detent `items` no longer has.
  const detentOf = (next: readonly Thumb[]): number | undefined => {
    const i = next[0]?.value;
    return i !== undefined && Number.isInteger(i) && i >= 0 && i < items.length ? i : undefined;
  };
  const cancel = () => {
    previewed.current = null;
    slider.onCancel();
  };
  const reports = {
    onInput: (next: Thumb[]) => {
      const i = detentOf(next);
      // The pointer has not left the detent it chose, though the list under it changed.
      if (i === undefined || (previewed.current?.index === i && previewed.current.value !== items[i]!.value)) return;
      const before = driven.current?.open ? driven.current.now() : { value, index };
      const was = resolve(items, before) ?? index;
      if (i === was) {
        const detent = items[i]!;
        if (detent.value !== before.value) {
          previewed.current = { value: detent.value, index: i };
          slider.onInput(previewed.current);
        }
        return;
      }
      // A pointer can skip detents between two moves; the caller still hears each one the thumb passes.
      for (let j = was + Math.sign(i - was); ; j += Math.sign(i - j)) {
        previewed.current = { value: items[j]!.value, index: j };
        slider.onInput(previewed.current);
        if (j === i) break;
      }
    },
    onChange: (next: Thumb[]) => {
      const i = next[0]?.value;
      // Released on the detent it last previewed, whatever stands at that index by now.
      const kept = previewed.current?.index === i ? previewed.current : null;
      const at = kept ? resolve(items, kept) : detentOf(next);
      if (at === undefined) { cancel(); return; }
      previewed.current = null;
      slider.onChange({ value: items[at]!.value, index: at });
    },
    onCancel: cancel,
    // The caller's own start, once: a putback of its index would read as a drag back through every detent between.
    onRollback: cancel,
  };
  return {
    min: 0,
    max: Math.max(0, items.length - 1),
    stops: items.map((item, i): SliderStop => ({ value: i, label: labelOf(item, i) })),
    snap: 'strict',
    trackClick: 'move-nearest',
    thumbs: current
      ? [{ value: shown, valueText: current.ariaLabel ?? plainText(labelOf(current, shown), current.value) }]
      : [],
    // With no callback to report to, the slider only displays.
    ...(onInput || onChange ? reports : {}),
  };
}
