/**
 * Laid-out text, memoized. The one entry point every caller of `layoutRuns`
 * should reach for — the renderer's paint path, the silhouette measurement
 * behind picking, and caret hit-testing all answer from this.
 *
 * `layoutRuns` is the most expensive derivation in the kit — it walks every
 * codepoint, resolves a face per run, measures, wraps, aligns, and places
 * every glyph — and `drawText` ran it per text command per frame. Measured,
 * when it also built the draw groups: 2.0 ms/frame for 200 short labels, 9.3
 * for 1000, and 25.9 for 200 wrapped paragraphs.
 *
 * ### Two keys, tried in order
 *
 * **Array identity**, in a `WeakMap`, the same contract as the renderer's
 * `WeakMap<Path, Mesh>` — and for the same reason: it makes the entry
 * collectable with whatever owns the runs, and the lookup is a pointer
 * compare. `kit:text`'s memoized `paint` hands back a stable array per node,
 * so the renderer stays on this path.
 *
 * **Structure**, in a bounded list, for every caller that cannot. Measuring
 * a pose resolves its style and allocates a fresh `ResolvedRun[]` each call,
 * so an identity-keyed cache could never hold anything for it — and those
 * callers run on the drag path, once per pose change. The runs are hashed,
 * and a matching hash compared field by field with the runs that filled the
 * entry, which it holds. No key is built: a HUD readout whose text changes
 * every frame misses here every frame, and a string key was a string of
 * every label's text a frame for the collector. Those held runs are why a
 * run must not be mutated once laid out, the promise the identity key
 * already asks of its array.
 *
 * Under either, one entry per distinct `(maxWidth, alignWidth, lineHeight,
 * align, direction, bidi engine, shaper, tab size)`. Position is deliberately absent:
 * `layoutRuns` emits origin-relative geometry and `drawText` translates at
 * upload, so a text node dragged across the page keeps hitting the same entry.
 * So is everything that only changes what is drawn — a run's fill, stroke and
 * decorations, the outline threshold — which `cachedPaintRuns` keys on
 * instead. Two runs arrays that differ only there share one layout.
 *
 * ### What the keys cannot see
 *
 * The font set. A face landing changes metrics with no change to the runs, so
 * every lookup compares `faceGeneration()` — advanced by a registration, a
 * load, a fallback policy, and the dynamic atlas measuring a face again or
 * emptying its pages — and drops everything when it moves. A deferred bake
 * landing does not advance it: that fills in a glyph record the layout
 * already holds, and moves no pen. Polled rather than subscribed: a
 * module-load subscription is a cross-package side effect that makes importing
 * this package require the font package's whole surface.
 *
 * ### Bounds
 *
 * Variants per runs array are capped and evicted wholesale, matching
 * `outlineMeshCache`: the refill cost is one layout, and the bookkeeping would
 * cost more than the misses it avoids. The structural list cannot ride an
 * array's lifetime the way the `WeakMap` does, so it is a real LRU with a
 * hard entry count.
 *
 * ### Giving arrays back
 *
 * A layout's columns and its paintings' quads go back to a pool for the next
 * text of the same size once nothing can reach them: `evictRuns` has removed
 * every runs array filing it, the structural list has evicted it, and every
 * call handed it passed `'read'`. One `'keep'` handout pins it for good. That
 * is what lets a readout rewritten every frame, whose widget drops the runs it
 * replaces and whose renderer only reads, lay out into last frame's arrays.
 */

import { faceGeneration } from '@weasel-js/font';
import type { ResolvedRun } from '../runs/resolveRuns';
import { layoutBidi, layoutShaper, storeAlignWidth, type LayoutRunsOptions } from './layoutOpts';
import { truncate } from './arrayPool';
import { LineBox, type LayoutColumns } from './layoutColumns';
import { layoutRuns, type LaidOutRuns } from './layoutRuns';
import { recyclePaintings, settlePainting } from './paintCache';
import { _resetRunsEntriesForTests, dropEntry, emptyEntry, entryFor, entryOf, giveEntry, type RunsEntry } from './runsEntries';
import { DEFAULT_TAB_SIZE } from './tabStops';
import { runsHash, same, sameRuns } from './runsKey';
import { _resetTextFitForTests } from './textFit';

/** Distinct option combinations held for one runs array before the whole set
 *  is dropped. Sized for "a few views onto the same text". */
export const LAYOUT_CACHE_VARIANT_LIMIT = 8;

/** Layouts held against the structural key before the least recently used one
 *  is dropped. Sized for "every text node visible on a page, plus slack". */
export const LAYOUT_CACHE_STRUCTURAL_LIMIT = 64;

/** One option combination, defaults filled in, and the layout made with it. */
export interface Variant {
  maxWidth: number; alignWidth: number; lineHeight: number; align: LayoutRunsOptions['align'];
  justify: boolean; direction: NonNullable<LayoutRunsOptions['direction']>; tabSize: number;
  bidi: ReturnType<typeof layoutBidi>; shaper: ReturnType<typeof layoutShaper>; laid: LaidOutRuns;
}

/** A layout held against the content of the runs that made it. */
export interface Structural extends Variant {
  hash: number;
  runs: readonly ResolvedRun[];
  /** When it was last read, for the eviction. */
  used: number;
}

let structural: Structural[] = [];
let structuralGeneration = -1;
let clock = 0;

function matches(v: Variant, opts: LayoutRunsOptions, bidi: Variant['bidi']): boolean {
  return same(v.maxWidth, opts.maxWidth) && same(v.alignWidth, opts.alignWidth ?? opts.maxWidth)
    && same(v.lineHeight, opts.lineHeight) && v.align === opts.align
    && v.justify === (opts.justify === true || opts.align === 'justify')
    && v.direction === (opts.direction ?? 'auto') && same(v.tabSize, opts.tabSize ?? DEFAULT_TAB_SIZE)
    && v.bidi === bidi && v.shaper === layoutShaper(opts);
}

/** What a call means to do with the layout it is handed: `'keep'` may hold
 *  it, or anything in it, for as long as it likes; `'read'` is done with it
 *  before its next call into the text caches, and keeps nothing of it. */
export type CacheUse = 'keep' | 'read';

const columnsOf = (laid: LaidOutRuns): LayoutColumns | null =>
  (laid.lines.length > 0 ? LineBox.columns(laid.lines[0]) : null);

function handOut(laid: LaidOutRuns, use: CacheUse): LaidOutRuns {
  if (use === 'keep') {
    const cols = columnsOf(laid);
    if (cols !== null) cols.pinned = true;
  }
  return laid;
}

/** Give `laid`'s arrays, and those of its paintings, back to the pool once
 *  nothing can reach it: no runs array files it, the structural list has let
 *  it go, and every caller handed it was only reading. */
function release(laid: LaidOutRuns): void {
  const cols = columnsOf(laid);
  if (cols === null || cols.owners > 0 || cols.listed || cols.pinned) return;
  recyclePaintings(laid);
  cols.recycle();
}

/** Variants of runs arrays `evictRuns` forgot, for the next runs arrays to fill. */
const spareVariants: Variant[] = [];
const SPARE_MAX = 1024;

function disown(vs: Variant[]): void {
  for (let i = 0; i < vs.length; i++) {
    const v = vs[i];
    const cols = columnsOf(v.laid);
    if (cols !== null) {
      cols.owners--;
      release(v.laid);
    }
    v.laid = NO_LAYOUT;
    if (spareVariants.length < SPARE_MAX) spareVariants.push(v);
  }
  truncate(vs, 0);
}

const NO_LAYOUT: LaidOutRuns = { lines: [], bounds: { width: 0, height: 0 } };

/** Set `v` to `opts` and `laid`, defaults filled in. */
function fill<V extends Variant>(v: V, opts: LayoutRunsOptions, bidi: Variant['bidi'], laid: LaidOutRuns): V {
  v.maxWidth = opts.maxWidth; storeAlignWidth(v, opts); v.lineHeight = opts.lineHeight;
  v.align = opts.align; v.justify = opts.justify === true || opts.align === 'justify';
  v.direction = opts.direction ?? 'auto'; v.tabSize = opts.tabSize ?? DEFAULT_TAB_SIZE; v.bidi = bidi;
  v.shaper = layoutShaper(opts); v.laid = laid;
  return v;
}

function variant(opts: LayoutRunsOptions, bidi: Variant['bidi'], laid: LaidOutRuns): Variant {
  const spare = spareVariants.pop();
  if (spare !== undefined) return fill(spare, opts, bidi, laid);
  const v: Variant = {
    maxWidth: opts.maxWidth, alignWidth: opts.maxWidth, lineHeight: opts.lineHeight,
    align: opts.align, justify: opts.justify === true || opts.align === 'justify',
    direction: opts.direction ?? 'auto', tabSize: opts.tabSize ?? DEFAULT_TAB_SIZE, bidi,
    shaper: layoutShaper(opts), laid,
  };
  storeAlignWidth(v, opts);
  return v;
}

/**
 * Lay `runs` out, reusing the previous result when nothing it depends on has
 * changed. Drop-in for `layoutRuns` — same arguments, same return value.
 *
 * **The result is shared and must be treated as immutable.** `drawText`
 * applies position and `verticalAlign` while packing vertices rather than by
 * shifting the layout, precisely so it can be handed the same object every
 * frame.
 *
 * `use` is `'read'` for a caller done with the result before its next call
 * into these caches, keeping nothing of it, which lets the cache recycle the
 * layout's arrays later; see "Giving arrays back".
 */
export function cachedLayoutRuns(
  runs: readonly ResolvedRun[],
  opts: LayoutRunsOptions,
  use: CacheUse = 'keep',
): LaidOutRuns {
  const fonts = faceGeneration();
  const bidi = layoutBidi(opts);
  const entry = entryFor(runs);
  if (entry.generation !== fonts) {
    entry.generation = fonts;
    disown(entry.variants);
  } else {
    const vs = entry.variants;
    for (let i = 0; i < vs.length; i++) {
      const v = vs[i];
      if (!matches(v, opts, bidi)) continue;
      for (let k = i; k > 0; k--) vs[k] = vs[k - 1];
      vs[0] = v;
      return handOut(v.laid, use);
    }
  }

  const laid = structuralLayout(runs, opts, bidi, fonts, entry);
  const vs = entry.variants;
  if (vs.length >= LAYOUT_CACHE_VARIANT_LIMIT) disown(vs);
  vs.unshift(variant(opts, bidi, laid));
  const cols = columnsOf(laid);
  if (cols !== null) cols.owners++;
  return handOut(laid, use);
}

/**
 * Forget what the caches hold for `runs`, which its caller will not lay out
 * again: a readout replacing its text drops the runs it drew last. A layout no
 * other runs array or caller can reach gives its arrays to the next layout of
 * the same size, so text rewritten every frame stops allocating them.
 *
 * Passing `runs` again afterwards is only a cache miss.
 */
export function evictRuns(runs: readonly ResolvedRun[]): void {
  const entry = dropEntry(runs);
  if (entry === undefined) return;
  const p = entry.painting;
  disown(entry.variants);
  if (p !== null) settlePainting(p, runs);
  giveEntry(entry);
}

function structuralLayout(
  runs: readonly ResolvedRun[], opts: LayoutRunsOptions, bidi: Variant['bidi'], fonts: number, entry: RunsEntry,
): LaidOutRuns {
  if (structuralGeneration !== fonts) {
    for (const s of structural) { unlist(s); s.runs = NO_RUNS; }
    structural = [];
    structuralGeneration = fonts;
  }
  const hash = runsHash(runs);
  let oldest = 0;
  for (let i = 0; i < structural.length; i++) {
    const s = structural[i];
    if (s.hash === hash && matches(s, opts, bidi) && sameRuns(s.runs, runs)) {
      s.used = ++clock;
      return s.laid;
    }
    if (s.used < structural[oldest].used) oldest = i;
  }
  // Evicted before laying out, so the new layout can take its arrays.
  const full = structural.length >= LAYOUT_CACHE_STRUCTURAL_LIMIT;
  if (full) blank(structural[oldest]);
  const laid = layoutRuns(runs, opts);
  // The evicted entry is refilled in place.
  const filled = full ? fill(structural[oldest], opts, bidi, laid) : structuralEntry(opts, bidi, laid);
  filled.hash = hash; filled.runs = runs; filled.used = ++clock;
  const cols = columnsOf(laid);
  if (cols !== null) cols.listed = true;
  if (!full) structural.push(filled);
  return laid;
}

/**
 * Forget what the caches hold for `runs`, which its caller is about to refill
 * in place, leaving the array filed: unlike {@link evictRuns}, the next call
 * with it costs no `WeakMap` set. A readout rewriting its text every frame
 * refills one runs array this way, so the command it hands the renderer
 * stays the same object.
 *
 * Call it before the first write to `runs` or any run in it: the structural
 * list compares later runs with these, and a painting may still have to build
 * its key from them.
 */
export function evictRunsForRefill(runs: readonly ResolvedRun[]): void {
  const entry = entryOf(runs);
  if (entry === undefined) return;
  // Every option set these runs were laid out under filled an entry of its own.
  // Each is left in the list unmatchable and oldest, for the next layout to refill.
  for (let i = 0; i < structural.length; i++) if (structural[i].runs === runs) blank(structural[i]);
  const p = entry.painting;
  disown(entry.variants);
  // After the layouts went back: a painting that went with them needs no key.
  if (p !== null) settlePainting(p, runs);
  emptyEntry(entry);
}

const NO_RUNS: readonly ResolvedRun[] = [];

function structuralEntry(opts: LayoutRunsOptions, bidi: Variant['bidi'], laid: LaidOutRuns): Structural {
  return fill({
    maxWidth: 0, alignWidth: 0, lineHeight: 0, align: 'left', justify: false, direction: 'auto', tabSize: 0,
    bidi: null, shaper: null, laid, hash: 0, runs: [], used: 0,
  }, opts, bidi, laid);
}

/** `s` let go of, and left unmatchable and oldest: a layout that throws before refilling it
 *  must not leave it handing out arrays it gave back. */
function blank(s: Structural): void {
  unlist(s);
  s.laid = NO_LAYOUT; s.runs = NO_RUNS; s.hash = -1; s.used = 0;
}

function unlist(s: Structural): void {
  const cols = columnsOf(s.laid);
  if (cols === null) return;
  cols.listed = false;
  release(s.laid);
}

/** Test helper. Do not call from product code. */
export function _resetLayoutCacheForTests(): void {
  _resetRunsEntriesForTests();
  _resetTextFitForTests();
  structural = [];
  structuralGeneration = -1;
  clock = 0;
}
