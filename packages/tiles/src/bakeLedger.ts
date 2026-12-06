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

/** How many times the bound on bakes out `forgotten` holds: each is an id and a number. */
const FORGOTTEN_SCALE = 8;

/** The bakes a pyramid is waiting on, by tile id. */
export class BakeLedger<K> {
  private readonly out = new Map<string, Out<K>>();
  /** Bakes no longer tracked that may still arrive, with the frame each was first asked in. */
  private readonly forgotten = new Map<string, number>();
  /** The earliest frame a bake was asked in whose record `forgotten` could not keep. */
  private forgottenAt = Infinity;
  /** The last frame an edit was made in. */
  private editedAt = -1;
  /** Tiles presumed stale once because a bake past `forgotten`'s bound may have held them: the next is fresh. */
  private readonly presumed = new Set<string>();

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
    let dirtiedAt = -1;
    if (was !== undefined) {
      // The bake answering may be the one forgotten, asked before an edit since.
      this.forgotten.delete(id);
      if (was <= this.editedAt) {
        dirtiedAt = this.editedAt;
        this.presumed.add(id);
      }
    } else if (this.forgottenAt <= this.editedAt && !this.presumed.delete(id)) {
      // It may be a bake dropped past the bound, asked before the edit: rebake once to be sure.
      this.presumed.add(id);
      dirtiedAt = this.editedAt;
    } else this.presumed.delete(id);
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
    this.presumed.delete(id);
  }

  /** Forget the bakes asked for longest ago past `max`, and the oldest memories of them past it. */
  trim(max: number): void {
    if (this.out.size > max) {
      const old = [...this.out].sort((a, b) => a[1].polledAt - b[1].polledAt);
      for (const [id, b] of old.slice(0, this.out.size - max)) {
        this.out.delete(id);
        this.forgotten.delete(id);
        this.forgotten.set(id, b.askedAt);
      }
    }
    for (const [id, askedAt] of this.forgotten) {
      if (this.forgotten.size <= FORGOTTEN_SCALE * max) break;
      this.forgottenAt = Math.min(this.forgottenAt, askedAt);
      this.forgotten.delete(id);
    }
    for (const id of this.presumed) {
      if (this.presumed.size <= max) break;
      this.presumed.delete(id);
    }
  }

  /** Everything was cleared in `frame`: a bake still out holds content from before it. */
  clear(frame: number): void {
    this.edit(frame);
    this.presumed.clear();
  }
}
