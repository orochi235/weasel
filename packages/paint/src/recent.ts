/** Values held by what they were made from, those read last first. */

/** The share of a cache's room one value may count for. A larger one is still held, but counts for no more. */
const MOST_OF_ROOM = 1 / 4;

/**
 * A reader of values by key that makes one it does not hold. It holds as many as together weigh `room`, and lets go of
 * those read longest ago to take in another. One that weighs over a quarter of `room` counts as a quarter, so it stays
 * from read to read and leaves the others most of the room.
 */
export function recentlyRead<T>(room: number, weigh: (key: string, value: T) => number): (key: string, make: () => T) => T {
  const held = new Map<string, { readonly value: T; readonly weight: number }>();
  let total = 0;
  return (key, make) => {
    let entry = held.get(key);
    if (entry) {
      // A `Map` keeps the order its keys were set in, so this makes the entry the last to go.
      held.delete(key);
    } else {
      const value = make();
      entry = { value, weight: Math.min(weigh(key, value), room * MOST_OF_ROOM) };
      total += entry.weight;
      for (const [oldest, { weight }] of held) {
        if (total <= room) break;
        held.delete(oldest);
        total -= weight;
      }
    }
    held.set(key, entry);
    return entry.value;
  };
}
