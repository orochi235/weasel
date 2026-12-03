/**
 * Voices an interrupt has stopped, held back from blits until the animation interrupting has cued
 * its own, which may take them over with blits' `replaces`: `end` takes one out of blits.
 */
export interface Parks<V> {
  /** Holds back each `end` from here, until `flush(by)`, for an interrupt by `by`. */
  park(by: number): void;
  /** Ends `v` now, or once the latest interrupt still parked is flushed. */
  end(v: V): void;
  /** Ends what the interrupt by `by` held back. */
  flush(by: number): void;
  /** Ends everything held back. */
  flushAll(): void;
}

export function createParks<V>(end: (v: V) => void): Parks<V> {
  const parks: { by: number; gone: V[] }[] = [];
  const flush = (by: number): void => {
    const at = parks.findIndex((p) => p.by === by);
    if (at < 0) return;
    const [park] = parks.splice(at, 1);
    for (const v of park!.gone) end(v);
  };
  return {
    park: (by) => { parks.push({ by, gone: [] }); },
    end(v) {
      const park = parks.at(-1);
      if (park) park.gone.push(v);
      else end(v);
    },
    flush,
    flushAll() {
      while (parks.length > 0) flush(parks[0]!.by);
    },
  };
}
