/**
 * Which of a pyramid's bakes are out, and whether an edit met each: a bake that answered null may
 * arrive later, holding content from when it was asked, so an edit since makes it stale on arrival.
 */

interface Out<K> {
  key: K;
  /** The last frame an edit met it in, or -1. */
  dirtiedAt: number;
}

/**
 * The bakes a pyramid is waiting on, by tile id.
 *
 * Every bake out is kept, with its key and the last edit that met it, until it arrives or is restarted:
 * however long ago it was asked, it may still arrive holding content from before an edit, and only an
 * edit that meets its own tile makes it stale. A baker that cancels a bake says so through `restart`,
 * which is what lets go of that record. `edit` walks every bake out, as `TileCache.dirty` walks every
 * held tile.
 */
export class BakeLedger<K> {
  private readonly out = new Map<string, Out<K>>();

  /** An edit in `frame` met the bakes out whose keys `meets`, or every one without it. */
  edit(frame: number, meets?: (key: K) => boolean): void {
    for (const b of this.out.values()) if (meets === undefined || meets(b.key)) b.dirtiedAt = frame;
  }

  /** A bake of `key` is asked for, before the caller's code runs, so an edit it makes counts. Answers whether
   *  this ask made the record, rather than polling one already out. */
  ask(id: string, key: K): boolean {
    if (this.out.has(id)) return false;
    this.out.set(id, { key, dirtiedAt: -1 });
    return true;
  }

  /** The bake of `id` answered a payload: the frame an edit last met it in, or -1 for a fresh one. */
  arrived(id: string): number {
    const b = this.out.get(id);
    if (b === undefined) return -1;
    this.out.delete(id);
    return b.dirtiedAt;
  }

  /** The bake of `id` was thrown away, or never started: nothing of it will arrive, and its next bake is a new one. */
  restart(id: string): void {
    this.out.delete(id);
  }

  /** Everything was cleared in `frame`: a bake still out holds content from before it. */
  clear(frame: number): void {
    this.edit(frame);
  }
}
