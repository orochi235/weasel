/**
 * A reach tree's records and how they recompute: each node's own box read
 * from the source, its reach from its own and its children's, and the queue
 * that recomputes touched records deepest first and climbs while a reach
 * moves.
 */
import { imageGrowth, readImage } from './reachCopies';
import { sameBox, unionInto } from './reachRegion';
import { ReachRec, ReachSlab } from './reachRec';
import { BOX_ALL, BOX_NONE, BOX_SOME, type BoxKind, type ReachSource } from './reachTypes';
import { WideChildren } from './wideChildren';

/** What a node with no children's children reach. */
const NO_REACH = { kind: BOX_NONE, tags: 0, growth: 1 } as const;

export class ReachBoxes {
  slab: ReachSlab;
  recs = new Map<string, ReachRec>();
  root: ReachRec;
  /** Records waiting to recompute, by depth, deepest drained first. */
  private queue: ReachRec[][] = [];
  private readonly scratch: Float64Array;
  private readonly image: Float64Array;

  constructor(private readonly source: ReachSource, private readonly wideAt: number, capacity = 64) {
    this.slab = new ReachSlab(source.dim, capacity);
    this.root = new ReachRec(null, this.slab.alloc());
    this.scratch = new Float64Array(2 * source.dim);
    this.image = new Float64Array(2 * source.dim);
  }

  recOf(id: string | null): ReachRec | undefined {
    return id === null ? this.root : this.recs.get(id);
  }

  /** Queue `rec` at its depth now, leaving any entry it has at a depth it was moved from to be skipped. */
  enqueue(rec: ReachRec): void {
    let d = 0;
    for (let p = rec.parent; p !== null; p = p.parent) d++;
    if (rec.queued && rec.depth === d) return;
    rec.queued = true;
    rec.depth = d;
    (this.queue[d] ??= []).push(rec);
  }

  create(id: string): ReachRec {
    const rec = new ReachRec(id, this.slab.alloc());
    this.recs.set(id, rec);
    return rec;
  }

  drop(rec: ReachRec): void {
    rec.parent?.wide?.drop(rec);
    if (rec.parent) this.enqueue(rec.parent);
    this.recs.delete(rec.id!);
    this.slab.release(rec.slot);
  }

  /** Box every node under the roots, bottom up. */
  build(): void {
    const open = (rec: ReachRec) => {
      this.readOwn(rec);
      return { rec, kids: this.source.childrenOf(rec.id), at: 0 };
    };
    const stack = [open(this.root)];
    while (stack.length > 0) {
      const entry = stack.at(-1)!;
      if (entry.at === entry.kids.length) {
        this.recompute(entry.rec, entry.kids);
        stack.pop();
      } else {
        const child = this.create(entry.kids[entry.at++]!);
        child.parent = entry.rec;
        stack.push(open(child));
      }
    }
  }

  /** Recompute every queued record, deepest first, and each ancestor whose child's reach moved. */
  drain(): void {
    const { queue } = this;
    for (let d = queue.length - 1; d >= 0; d--) {
      const level = queue[d];
      if (level === undefined) continue;
      for (let i = 0; i < level.length; i++) {
        const rec = level[i]!;
        if (!rec.queued || rec.depth !== d) continue;
        rec.queued = false;
        if (rec.id !== null && !this.recs.has(rec.id)) continue;
        const moved = this.recompute(rec);
        const joined = rec.joined;
        rec.joined = false;
        if ((!moved && !joined) || rec.parent === null) continue;
        rec.parent.wide?.put(rec);
        this.enqueue(rec.parent);
      }
    }
    this.queue = [];
  }

  private readOwn(rec: ReachRec): void {
    if (rec.id === null) {
      rec.own = BOX_NONE;
      rec.tags = 0;
    } else {
      rec.own = this.source.ownBox(rec.id, this.slab.data, this.slab.ownAt(rec));
      rec.tags = this.source.tagsOf(rec.id);
    }
    rec.ownStale = false;
  }

  /** Fit a container's child index to how many children it has now. */
  private fitWide(rec: ReachRec, kids: readonly string[]): void {
    const wide = kids.length >= this.wideAt || (rec.wide !== null && kids.length >= this.wideAt / 2);
    if (!wide) {
      rec.wide = null;
    } else if (rec.wide === null) {
      rec.wide = new WideChildren(this.slab);
      const list: ReachRec[] = [];
      for (const k of kids) {
        const c = this.recs.get(k);
        if (c) list.push(c);
      }
      rec.wide.load(list);
    } else if (rec.orderMoved) {
      rec.wide.ranksStale = true;
    }
    rec.orderMoved = false;
    rec.childrenStale = false;
  }

  /** The union of `rec`'s children's reaches, written into `image`, their tags and their largest growth. */
  private childrenReach(rec: ReachRec, kids: readonly string[]): { kind: BoxKind; tags: number; growth: number } {
    const { slab, image } = this;
    if (rec.wide !== null) {
      const b = rec.wide.bounds(image, 0);
      return { kind: b === 'all' ? BOX_ALL : b ? BOX_SOME : BOX_NONE, tags: rec.wide.tags, growth: rec.wide.growth };
    }
    let kind: BoxKind = BOX_NONE;
    let tags = 0;
    let growth = 1;
    for (const k of kids) {
      const c = this.recs.get(k);
      if (c === undefined) continue;
      kind = unionInto(image, 0, kind, slab.data, slab.reachAt(c), c.reach, slab.dim);
      tags |= c.reachTags;
      growth = Math.max(growth, c.growth);
    }
    return { kind, tags, growth };
  }

  /** Recompute `rec`'s reach from its own box and its children's reaches. True when it moved. */
  private recompute(rec: ReachRec, kids: readonly string[] = this.source.childrenOf(rec.id)): boolean {
    if (rec.ownStale) this.readOwn(rec);
    if (rec.childrenStale) this.fitWide(rec, kids);
    const { slab, scratch, image } = this;
    const dim = slab.dim;
    const at = slab.reachAt(rec);
    const was = rec.reach;
    const wasTags = rec.reachTags;
    const wasGrowth = rec.growth;
    for (let i = 0; i < 2 * dim; i++) scratch[i] = slab.data[at + i]!;
    let reach = unionInto(slab.data, at, BOX_NONE, slab.data, slab.ownAt(rec), rec.own, dim);
    const { kind, tags, growth } = kids.length === 0 && rec.wide === null ? NO_REACH : this.childrenReach(rec, kids);
    reach = unionInto(slab.data, at, reach, image, 0, kind, dim);
    const images = rec.id !== null && kind !== BOX_NONE ? this.source.imagesOf?.(rec.id, tags) ?? null : null;
    rec.images = images !== null && images.length > 0 ? images : null;
    const own = rec.images !== null && kind === BOX_SOME ? imageGrowth(rec.images, image.slice(0, 2 * dim), dim) : 1;
    rec.growth = growth * (own === 'all' ? 1 : Math.max(1, own));
    for (const map of rec.images ?? []) {
      if (kind === BOX_ALL) {
        reach = BOX_ALL;
        break;
      }
      const out = new Float64Array(2 * dim);
      const imageKind = readImage(map, image, out);
      reach = unionInto(slab.data, at, reach, out, 0, imageKind, dim);
      if (reach === BOX_ALL) break;
    }
    rec.reach = reach;
    rec.reachTags = rec.tags | tags;
    return reach !== was || rec.reachTags !== wasTags || rec.growth !== wasGrowth || (reach === BOX_SOME && !sameBox(slab.data, at, scratch, 0, dim));
  }
}
