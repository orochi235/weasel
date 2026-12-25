/**
 * Which of a pyramid's bakes are out, and whether an edit met each: a bake that answered null may
 * arrive later, holding content from when it was asked, so an edit since makes it stale on arrival.
 */

interface Out<K> {
  key: K;
  /** The frame the bake was first asked in. */
  askedAt: number;
  /** The last frame it was asked in: the bakes asked longest ago are forgotten first. */
  polledAt: number;
  /** The last frame an edit met it in, or -1. */
  dirtiedAt: number;
}

/**
 * The bakes a pyramid is waiting on, by tile id.
 *
 * A bake trimmed from the bakes out is not dropped: its id and the frame it was first asked in are
 * kept until it is asked for again or restarted, since it may still arrive holding content from before
 * an edit. A baker that cancels a bake says so through `restart`, which is what lets go of that record.
 */
export class BakeLedger<K> {
  private readonly out = new Map<string, Out<K>>();
  /** Bakes no longer polled that may still arrive, with the frame each was first asked in. */
  private readonly forgotten = new Map<string, number>();
  /** The last frame an edit was made in. */
  private editedAt = -1;

  /** An edit in `frame` met the bakes out whose keys `meets`, or every one without it. */
  edit(frame: number, meets?: (key: K) => boolean): void {
    this.editedAt = frame;
    for (const b of this.out.values()) if (meets === undefined || meets(b.key)) b.dirtiedAt = frame;
  }

  /** A bake of `key` is asked for in `frame`, before the caller's code runs, so an edit it makes counts. */
  ask(id: string, key: K, frame: number): void {
    const b = this.out.get(id);
    if (b !== undefined) {
      b.polledAt = frame;
      return;
    }
    const was = this.forgotten.get(id);
    // The bake answering may be the one forgotten, asked before an edit since: it arrives stale once.
    const dirtiedAt = was !== undefined && was <= this.editedAt ? this.editedAt : -1;
    this.forgotten.delete(id);
    this.out.set(id, { key, askedAt: was ?? frame, polledAt: frame, dirtiedAt });
  }

  /** The bake of `id` answered a payload: the frame an edit last met it in, or -1 for a fresh one. */
  arrived(id: string): number {
    const b = this.out.get(id);
    if (b === undefined) return -1;
    this.out.delete(id);
    return b.dirtiedAt;
  }

  /** The bake of `id` was thrown away: nothing of it will arrive, and its next bake is a new one. */
  restart(id: string): void {
    this.out.delete(id);
    this.forgotten.delete(id);
  }

  /**
   * Stop polling the bakes asked for longest ago past `max`, which bounds the bakes `edit` walks. Each
   * keeps a record of its id and first-asked frame until it is asked for again or restarted.
   */
  trim(max: number): void {
    if (this.out.size <= max) return;
    const old = [...this.out].sort((a, b) => a[1].polledAt - b[1].polledAt);
    for (const [id, b] of old.slice(0, this.out.size - max)) {
      this.out.delete(id);
      this.forgotten.set(id, b.askedAt);
    }
  }

  /** Everything was cleared in `frame`: a bake still out holds content from before it. */
  clear(frame: number): void {
    this.edit(frame);
  }
}
