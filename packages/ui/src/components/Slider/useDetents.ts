import { useEffect, useRef, useState, type ReactNode } from 'react';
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

/** The {@link Slider} props {@link useDetents} supplies; spread them onto one. */
export type DetentSliderProps = Required<Pick<SliderProps, 'thumbs' | 'min' | 'max' | 'stops' | 'snap' | 'trackClick' | 'onChange'>>
  & Pick<SliderProps, 'onInput' | 'onCancel'>;

function normalize<V extends DetentValue>(items: readonly (V | DetentItem<V>)[]): DetentItem<V>[] {
  return items.map(it => (typeof it === 'object' && it !== null ? it : ({ value: it } as DetentItem<V>)));
}

/**
 * The detent `value` selects. An exact match wins; a number that matches none
 * lands on the nearest one, so a value arriving from a numeric field or an
 * older save renders where it belongs rather than silently reading as the
 * first detent.
 */
function detentIndex<V extends DetentValue>(items: readonly (V | DetentItem<V>)[], value: V): number {
  const values = normalize(items).map(it => it.value);
  const exact = values.indexOf(value);
  if (exact !== -1) return exact;
  if (typeof value !== 'number') return 0;
  let best = 0;
  let bestGap = Infinity;
  values.forEach((v, i) => {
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
 * For numbers that may also rest between the detents, give `Slider` magnetic
 * stops and `spacing="even"` instead.
 */
export function useDetents<V extends DetentValue = number>(options: DetentsOptions<V>): DetentSliderProps {
  const { value, onInput, onChange, onCancel, formatLabel } = options;
  const items = normalize(options.items);
  const index = detentIndex(items, value);
  // A commit-only caller leaves the preview to the hook, so the thumb and the label it speaks move with the drag.
  const [draft, setDraft] = useState<{ index: number; from: V } | null>(null);
  const held = draft !== null && !onInput && draft.from === value && draft.index < items.length;
  if (draft !== null && !held) setDraft(null);
  const shown = held ? draft.index : index;

  // A drag reports each move, and crosses each detent over several of them.
  const liveRef = useRef(index);
  useEffect(() => {
    liveRef.current = index;
  }, [index]);

  const labelOf = (item: DetentItem<V>, i: number): ReactNode =>
    item.label ?? formatLabel?.(item.value, i) ?? String(item.value);
  const current = items[shown];
  // The detent a thumb list names, or none: a removed thumb leaves an empty list, and a drag that began over a longer
  // list can name a detent `items` no longer has.
  const detentOf = (next: readonly Thumb[]): number | undefined => {
    const i = next[0]?.value;
    return i !== undefined && Number.isInteger(i) && i >= 0 && i < items.length ? i : undefined;
  };
  // The `value` an edit the caller's onInput heard began from, which a cancel hands back rather than its detent.
  const fromRef = useRef<{ value: V; index: number } | null>(null);
  const cancel = (): void => {
    liveRef.current = index;
    setDraft(null);
    const from = fromRef.current;
    fromRef.current = null;
    if (from) onInput?.(from.value, from.index);
    onCancel?.();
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
    onInput: (next: Thumb[]) => {
      const i = detentOf(next);
      if (i === undefined || i === liveRef.current) return;
      const was = Math.min(liveRef.current, items.length - 1);
      liveRef.current = i;
      if (onInput) {
        fromRef.current ??= { value, index };
        // A pointer can skip detents between two moves; the caller still hears each one the thumb passes.
        for (let j = was === i ? i : was + Math.sign(i - was); ; j += Math.sign(i - j)) {
          onInput(items[j].value, j);
          if (j === i) break;
        }
      } else setDraft({ index: i, from: value });
    },
    onChange: (next: Thumb[]) => {
      // The next edit starts from where the value is, which a consumer that declined the detent left unchanged.
      const i = detentOf(next);
      if (i === undefined) return cancel();
      liveRef.current = index;
      fromRef.current = null;
      setDraft(null);
      onChange?.(items[i].value, i);
    },
    onCancel: cancel,
  };
}
