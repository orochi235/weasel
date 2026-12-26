import type { EditPart } from '@weasel-js/ui-input';
import type { Thumb } from './types';

/** Finds thumb `index` of `thumbs` in a later list: by its `id`, or with none by its index while the list keeps its
 *  length. -1 once it is gone, or cannot be told from the others. */
export function thumbLocator(thumbs: readonly Thumb[], index: number): (whole: readonly Thumb[]) => number {
  const { id } = thumbs[index]!;
  const count = thumbs.length;
  return (whole) => (id === undefined ? (whole.length === count ? index : -1) : whole.findIndex((t) => t.id === id));
}

/** Thumb `index`'s value, as an edit's part. Written null, the thumb is removed. */
export function thumbPart<T extends Thumb>(thumbs: readonly T[], index: number): EditPart<readonly T[], number | null> {
  const locate = thumbLocator(thumbs, index);
  return {
    read: (whole) => whole[locate(whole)]?.value,
    write: (whole, value) => {
      const at = locate(whole);
      return value === null ? whole.filter((_, i) => i !== at) : whole.map((t, i) => (i === at ? { ...t, value } : t));
    },
  };
}

/** The values of the thumbs at `indices`, as an edit's part: gone once any of them is. */
export function thumbsPart<T extends Thumb>(thumbs: readonly T[], indices: readonly number[]): EditPart<readonly T[], number[]> {
  const locators = indices.map((i) => thumbLocator(thumbs, i));
  return {
    read: (whole) => {
      const values = locators.map((locate) => whole[locate(whole)]?.value);
      return values.every((v) => v !== undefined) ? values : undefined;
    },
    write: (whole, values) => {
      const at = locators.map((locate) => locate(whole));
      return whole.map((t, i) => {
        const k = at.indexOf(i);
        return k < 0 ? t : { ...t, value: values[k]! };
      });
    },
  };
}

/** Finds the thumbs at `indices` of `thumbs` in a later list and sets them to `values`: the list a drag of them reads as
 *  it is now, with them where the drag started, and where each now is. Null once any of them is gone. */
export function heldList<T extends Thumb>(thumbs: readonly T[], indices: readonly number[]): (whole: readonly T[], values: readonly number[]) => { list: T[]; at: number[] } | null {
  const locators = indices.map((i) => thumbLocator(thumbs, i));
  return (whole, values) => {
    const at = locators.map((locate) => locate(whole));
    if (at.some((i) => i < 0)) return null;
    return { list: whole.map((t, i) => (at.includes(i) ? { ...t, value: values[at.indexOf(i)]! } : t)), at };
  };
}
