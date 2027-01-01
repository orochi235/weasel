import { amount, presentRange, retag, type Band, type Display, type Quantity, type Retagged } from '@weasel-js/quantity';

export function untag<T, F extends Quantity>(band: Band<T, F>): Band<T> {
  return typeof band.from === 'number' ? (band as Band<T>) : { ...band, from: amount(band.from) };
}

/**
 * `next` with each `from` in the shape the consumer gave it, each band taking the tag of the input band it came
 * from: the same band, or for a band a split added, the band it was split from.
 */
export type BandStructure = { kind: 'split' | 'merge'; index: number };

export function retagBands<T, F extends Quantity>(input: readonly Band<T, F>[], next: readonly Band<T>[], structure?: BandStructure): Band<T, Retagged<F>>[] {
  const firstTagged = input.find((b) => typeof b.from !== 'number');
  if (!firstTagged) return next as Band<T, Retagged<F>>[];
  return next.map((band, i) => {
    const source = structure?.kind === 'split' && i > structure.index ? i - 1
      : structure?.kind === 'merge' && i >= structure.index ? i + 1 : i;
    return { ...band, from: retag((input[source] ?? firstTagged).from, band.from) };
  });
}

/** `max` as shown: it has no `from` of its own, so it takes the last band's tag, as `min` shows in the first's. */
export function maxTagged<T, F extends Quantity>(bands: readonly Band<T, F>[], max: number): Retagged<F> | number {
  const last = bands.at(-1)?.from;
  return last === undefined ? max : retag(last, max);
}

/** A band's accessible name: its number, its range as spoken, and whether it is locked. */
export function bandName<T, F extends Quantity>(
  bands: readonly Band<T, F>[],
  index: number,
  from: number,
  to: number,
  display: Display,
  locale: string,
  label = `Band ${index + 1}`,
): string {
  const band = bands[index]!;
  const next = bands[index + 1];
  // The last band's upper end is `max`, which has no tag of its own: it takes the band's.
  const range = presentRange(retag(band.from, from), retag((next ?? band).from, to), display, { locale }).spoken;
  return `${label}, ${range}${band.locked ? ', locked' : ''}`;
}
