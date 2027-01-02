/**
 * The reach tree: each node's own box, and its reach — own and every
 * descendant's, under each copy its container paints — kept up to date from
 * the scene's touched-ids feed. A touched node and its ancestors recompute;
 * nothing else does. A container with many children indexes them in a BVH
 * ({@link WideChildren}), so asking which of them meet a region costs what
 * it finds.
 *
 * It is generic over dimension and over the box: the render index boxes
 * paint, the pick indexes their broad boxes, kernel3d its 3D boxes.
 */
import { ReachBoxes } from './reachBoxes';
import { boxMeets, boxWithin } from './reachRegion';
import type { ReachRec } from './reachRec';
import { copiedBoxes } from './reachCopies';
import { BOX_ALL, BOX_NONE, type BoxKind, type ReachQuery, type ReachSource } from './reachTypes';
import type { WideChildren } from './wideChildren';

/** Children past which a container indexes them; below half of it, it stops. */
export const WIDE_AT = 64;

/** A scene's paint or pick boxes kept up to date from its touched-ids feed, answering which nodes meet a view, a
 *  point or a ray without walking the whole scene. Made by `createReachTree`. */
export interface ReachTree {
  /** Bring every box up to date with the scene, and answer true. When only a build from the whole scene would,
   *  and `rebuild` is false, forget every box instead and answer false. */
  ensure(rebuild?: boolean): boolean;
  /** Forget every box: the next {@link ReachTree.ensure} builds from the whole scene. */
  invalidate(): void;
  /** Those of `children`, the children of `parent` (`null` for the roots), whose reach meets `q`, in order. */
  childrenMeeting(parent: string | null, children: readonly string[], q: ReachQuery): readonly string[];
  /** Every node whose own box meets `q`, in tree preorder, until `visit` answers false. */
  collect(q: ReachQuery, visit: (id: string) => boolean | void): void;
  /** How often it built from the whole scene, and how many nodes it holds. */
  stats(): { builds: number; records: number; wide: number };
  /** A node's reach (`null` for the roots' together): its box, `'all'` when nothing bounds it, or
   *  null when it paints nothing or is not held. */
  reachOf(id: string | null): Float64Array | 'all' | null;
}

/** Where a change to the tree's boxes landed: each moved box as it was and as it is, or `'all'` when
 *  the tree was built again from the whole scene, or a box that moved is unbounded. A node's box comes with its
 *  id and the source's tags for it when that box was read, so a box as it was carries the tags it had then.
 *  `grow` is how many times as far as in the node's own box a margin around it reaches here, past the copies
 *  that painted it: 4 for a copy magnifying by 4, so a screen-sized stroke reaches 4 times as many texels. */
export type ReachDamage = (box: Float64Array | 'all', id?: string, tags?: number, grow?: number) => void;

let totalBuilds = 0;

/** How many reach trees have been built from a whole scene, for tests and benches that pin when one rebuilds. */
export function reachTreeBuildCount(): number {
  return totalBuilds;
}

class Tree implements ReachTree {
  private boxes: ReachBoxes;
  private token: number | null = null;
  private builds = 0;

  constructor(private readonly source: ReachSource, private readonly wideAt: number, private readonly damage?: ReachDamage) {
    this.boxes = new ReachBoxes(source, wideAt);
  }

  /** The token is held only while the records match it: it is cleared before any work and set as the last step, so
   *  a callback that throws leaves none, and the next ensure builds from the whole scene. */
  ensure(rebuild = true): boolean {
    const changed = this.source.changesSince(this.token ?? undefined);
    if (this.token === null || changed.ids === 'unknown') {
      this.token = null;
      if (!rebuild) {
        this.forget();
        return false;
      }
      if (this.builds > 0) this.damage?.('all');
      this.buildAll();
      this.token = changed.token;
      return true;
    }
    if (changed.ids.size === 0 && changed.parents.size === 0) {
      this.token = changed.token;
      return true;
    }
    this.token = null;
    if (this.damage) this.report(changed.ids, changed.parents);
    this.apply(changed.ids, changed.parents);
    this.boxes.drain();
    if (this.damage) this.report(changed.ids, changed.parents);
    this.token = changed.token;
    return true;
  }

  /** Drop every record, so nothing answers from boxes no longer kept up to date. */
  private forget(): void {
    this.token = null;
    this.boxes = new ReachBoxes(this.source, this.wideAt);
    this.source.dropped?.(null);
  }

  /** Report where the nodes a change names paint, run before it applies and after: a kit op names every node it
   *  moves, adds, removes or reorders, and the feed widens those to their descendants and dependents. Each own box
   *  goes with every copy the containers above paint of it, and a copying container's whole reach goes too, since
   *  its copies move when it does. A copying container whose children changed goes whole as well: its copies may be
   *  computed from its child list, so each untouched child's copies can move. Between the two passes each record
   *  holds the copies it was last computed with, so the first reads where copies were and the second where they are. */
  private report(ids: ReadonlySet<string>, parents: ReadonlySet<string | null>): void {
    const { slab } = this.boxes;
    for (const id of ids) {
      const rec = this.boxes.recs.get(id);
      if (rec === undefined) continue;
      // The reach holds children of any layer, so it is reported with no id to filter it by.
      if (rec.images) this.reportBox(rec.reach, slab.reachAt(rec), rec.parent, undefined, undefined, rec.growth);
      this.reportBox(rec.own, slab.ownAt(rec), rec.parent, id, rec.tags, 1);
    }
    for (const p of parents) {
      if (p === null || ids.has(p)) continue;
      const rec = this.boxes.recs.get(p);
      if (rec === undefined) continue;
      if (rec.images) this.reportBox(rec.reach, slab.reachAt(rec), rec.parent, undefined, undefined, rec.growth);
      this.reportBox(rec.own, slab.ownAt(rec), rec.parent, p, rec.tags, 1);
    }
  }

  private reportBox(kind: BoxKind, at: number, from: ReachRec | null, id: string | undefined, tags: number | undefined, grow: number): void {
    if (kind === BOX_NONE) return;
    if (kind === BOX_ALL) {
      this.damage!('all');
      return;
    }
    const { slab } = this.boxes;
    const boxes = copiedBoxes(slab, from, slab.data.slice(at, at + 2 * slab.dim), grow);
    if (boxes === 'all') {
      this.damage!('all');
      return;
    }
    for (const b of boxes) this.damage!(b.box, id, tags, b.grow);
  }

  reachOf(id: string | null): Float64Array | 'all' | null {
    const rec = this.boxes.recOf(id);
    if (rec === undefined || rec.reach === BOX_NONE) return null;
    if (rec.reach === BOX_ALL) return 'all';
    const { slab } = this.boxes;
    const at = slab.reachAt(rec);
    return slab.data.slice(at, at + 2 * slab.dim);
  }

  invalidate(): void {
    this.forget();
  }

  private buildAll(): void {
    this.builds++;
    totalBuilds++;
    this.boxes = new ReachBoxes(this.source, this.wideAt, Math.max(64, this.boxes.recs.size + 1));
    this.source.dropped?.(null);
    this.boxes.build();
  }

  private apply(ids: ReadonlySet<string>, parents: ReadonlySet<string | null>): void {
    const { boxes, source } = this;
    for (const p of parents) {
      const rec = boxes.recOf(p);
      if (rec === undefined) continue;
      rec.ownStale = true;
      rec.childrenStale = true;
      boxes.enqueue(rec);
    }
    // Every id first gets a record, so a node added under another added node finds its parent's.
    const live: ReachRec[] = [];
    for (const id of ids) {
      const parent = source.parentOf(id);
      const rec = boxes.recs.get(id);
      if (parent === undefined) {
        if (rec) {
          boxes.drop(rec);
          source.dropped?.(id);
        }
        continue;
      }
      live.push(rec ?? boxes.create(id));
    }
    const joined = new Map<ReachRec, ReachRec[]>();
    // Parents left are queued only once every pointer is set: coalesced moves set one at a time can point two
    // records at each other for a moment, and a depth read through them then never ends.
    const left: ReachRec[] = [];
    for (const rec of live) {
      const parent = boxes.recOf(source.parentOf(rec.id!) ?? null) ?? boxes.root;
      const joinedNow = rec.parent !== parent;
      if (joinedNow) {
        if (rec.parent) {
          rec.parent.wide?.drop(rec);
          left.push(rec.parent);
        }
        rec.parent = parent;
        rec.joined = true;
      }
      // One that joined, or was touched in place under a container whose children changed: it may have moved among them.
      if (joinedNow || parents.has(parent.id)) {
        const list = joined.get(parent);
        if (list) list.push(rec);
        else joined.set(parent, [rec]);
      }
      rec.ownStale = true;
    }
    for (const rec of left) boxes.enqueue(rec);
    for (const [parent, list] of joined) this.rankJoined(parent, list);
    for (const rec of live) boxes.enqueue(rec);
  }

  /** Rank the children that joined or moved within a wide container, when they are all at its end, after the rest;
   *  otherwise it re-ranks whole. A child leaving keeps the others' order, so it needs nothing. */
  private rankJoined(parent: ReachRec, list: readonly ReachRec[]): void {
    if (parent.wide === null || parent.wide.ranksStale || parent.orderMoved) return;
    const kids = this.source.childrenOf(parent.id);
    const tail = new Set(kids.slice(kids.length - list.length));
    if (!list.every((r) => tail.has(r.id!))) {
      parent.orderMoved = true;
      return;
    }
    for (let i = kids.length - list.length; i < kids.length; i++) {
      const c = this.boxes.recs.get(kids[i]!);
      if (c) c.rank = parent.wide.nextRank++;
    }
  }

  private rankChildren(wide: WideChildren, children: readonly string[]): void {
    for (let i = 0; i < children.length; i++) {
      const c = this.boxes.recs.get(children[i]!);
      if (c) c.rank = i;
    }
    wide.ranksStale = false;
    wide.nextRank = children.length;
  }

  childrenMeeting(parent: string | null, children: readonly string[], q: ReachQuery): readonly string[] {
    const { boxes } = this;
    const rec = boxes.recOf(parent);
    if (rec === undefined || children.length === 0) return children;
    const { slab } = boxes;
    const { data, dim } = slab;
    if (boxWithin(rec.reach, rec.reachTags, data, slab.reachAt(rec), dim, q)
      && sameIds(children, this.source.childrenOf(parent))) {
      if (rec.wide?.allBoundedAndTagged(children.length) && (rec.reachTags & ~q.wanted) === 0) return children;
      return children.filter((id) => {
        const child = boxes.recs.get(id);
        return child === undefined || (child.reach !== BOX_NONE && (child.reachTags & q.wanted) !== 0);
      });
    }
    // The index answers for the source's children; for any other list, each child is asked alone.
    if (rec.wide === null || !sameIds(children, this.source.childrenOf(parent))) {
      return children.filter((id) => {
        const c = boxes.recs.get(id);
        return c === undefined || boxMeets(c.reach, c.reachTags, data, slab.reachAt(c), dim, q);
      });
    }
    if (rec.wide.ranksStale) this.rankChildren(rec.wide, children);
    const hits: ReachRec[] = [];
    rec.wide.meeting(q, hits);
    hits.sort((a, b) => a.rank - b.rank);
    return hits.map((h) => h.id!);
  }

  collect(q: ReachQuery, visit: (id: string) => boolean | void): void {
    const children = (parent: string | null) => this.childrenMeeting(parent, this.source.childrenOf(parent), q);
    const stack = [{ ids: children(null), at: 0 }];
    while (stack.length > 0) {
      const entry = stack.at(-1)!;
      if (entry.at === entry.ids.length) {
        stack.pop();
        continue;
      }
      const id = entry.ids[entry.at++]!;
      const c = this.boxes.recs.get(id);
      const { slab } = this.boxes;
      if (c && boxMeets(c.own, c.tags, slab.data, slab.ownAt(c), slab.dim, q) && visit(id) === false) return;
      const below = children(id);
      if (below.length > 0) stack.push({ ids: below, at: 0 });
    }
  }

  stats(): { builds: number; records: number; wide: number } {
    let wide = this.boxes.root.wide ? 1 : 0;
    for (const rec of this.boxes.recs.values()) if (rec.wide) wide++;
    return { builds: this.builds, records: this.boxes.recs.size, wide };
  }
}

function sameIds(a: readonly string[], b: readonly string[]): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

/** A reach tree over `source`'s nodes, built on its first {@link ReachTree.ensure}. */
export function createReachTree(source: ReachSource, wideAt = WIDE_AT, damage?: ReachDamage): ReachTree {
  return new Tree(source, wideAt, damage);
}
