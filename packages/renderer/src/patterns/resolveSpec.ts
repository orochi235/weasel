/**
 * `TilePatternSpec` → `TextureHandle`. The bridge between a tile paint and the
 * GL texture that paints it.
 *
 * Memoized on the spec's field values, so identical specs across nodes share
 * one texture and a re-render never re-rasterizes. The memo keeps the
 * `PATTERN_TILE_CACHE_LIMIT` tiles most recently resolved or drawn and
 * unregisters the rest, keeping more only where a registry subscriber asks
 * for each tile again as it is unregistered. A handle outliving its tile still draws: its id is
 * the spec, and the texture registry asks this module to rebuild it.
 */

import {
  TILE_SPEC_FIELDS, isImagePatternPaint, isTileKind, isTilePaint, patternPlacementOf, tileSpecOf,
  type CommandPaint, type Paint, type PosedPaint, type TilePaint, type TilePatternSpec,
} from '@weasel-js/paint';
import { after, createEmitter, getOwn, setOwn } from '@weasel-js/registry';
import {
  batchTextureChanges, ownTextureIds, registerTextureAs, unregisterTexture,
  type TextureHandle,
} from '../textures/registerTexture';
import { tryRasterizeTile } from './rasterizeTile';
import { resolveImagePattern } from './resolveImage';
import { drawTileShapes, drawnTileSpec, tileGeometry, tileSize } from './tileGeometry';

/** How many built-in tiles stay rasterized at once. A scene drawing more
 *  distinct specs than this in one frame rebuilds the overflow every frame. */
export const PATTERN_TILE_CACHE_LIMIT = 256;

const ID_PREFIX = 'pattern:';
const TILE_BYTE_BUDGET = 64 * 1024 * 1024;

interface CachedTile {
  handle: TextureHandle;
  bitmap: ImageBitmap;
  bytes: number;
  frame: number;
}

let bytes = 0;
let latestFrame = 0;
let drawingFrame = 0;

export function beginPatternFrame(): number {
  const previous = drawingFrame;
  drawingFrame = ++latestFrame;
  return previous;
}

export function endPatternFrame(previous: number): void {
  drawingFrame = previous;
}

/** Texture id → handle and the bitmap this module made for it, least recently used first. The bitmap is
 *  kept here as well as in the registry, which a public `unregisterTexture` can empty under it. */
const cache = new Map<string, CachedTile>();

/** The tiles published since the pass running began, which it spares. */
const landing = new Set<string>();
let publishing = false;

/** The ids that could not rasterize, oldest first, each `under` the `OffscreenCanvas` it was tried with: one
 *  installed since is tried again. Kept apart from `cache`, so a failure never takes a tile's place. A failure
 *  that may pass (a finite `retryAt`) keeps the `handle` handed out for it, which the tile takes once it builds, and
 *  stays until then: a retained surface drawn without the tile never asks for it again. The rest are bounded. */
const failed = new Map<string, { retryAt: number; delay: number; under: unknown; handle: TextureHandle }>();

/** The one wakeup held for the refused tile due soonest. */
let retryTimer: { at: number; cancel: () => void } | undefined;

const ready = createEmitter();
let recovered = false;

function announceRecovery(): void {
  if (!recovered) return;
  recovered = false;
  ready.emit();
}

function tileRecovered(): void {
  if (recovered) return;
  recovered = true;
  queueMicrotask(announceRecovery);
}

/** Subscribe to pattern tiles that were refused and have now rasterized, which a canvas that draws on demand has to
 *  draw again for. Returns an unsubscribe. */
export function subscribeTileReady(cb: () => void): () => void {
  return ready.subscribe(cb);
}

function canvasNow(): unknown {
  return (globalThis as { OffscreenCanvas?: unknown }).OffscreenCanvas;
}

/** Where a spec's id holds a number JSON cannot: the id is what an evicted tile is rebuilt from. */
const NON_FINITE = '$number';

/** Made of only the fields that decide how the tile draws, each as it draws, in a fixed order: specs arriving from JSON have no
 *  guaranteed field order, and an application's own fields beside them (a back-reference, a `toJSON`) must
 *  neither split one tile in two, merge two, nor fail the key. */
function specId(spec: TilePatternSpec): string {
  const bag = drawnTileSpec(spec) as unknown as Record<string, unknown>;
  const key: Record<string, unknown> = { kind: spec.kind, color: spec.color };
  const fields = isTileKind(spec.kind) ? Object.keys(TILE_SPEC_FIELDS[spec.kind]).sort() : [];
  for (const k of fields) {
    const v = getOwn(bag, k);
    if (v !== undefined) setOwn(key, k, v);
  }
  return ID_PREFIX + JSON.stringify(key, (_, v: unknown) => (
    typeof v === 'number' && !Number.isFinite(v) ? { [NON_FINITE]: String(v) } : v
  ));
}

function specOfId(id: string): unknown {
  return JSON.parse(id.slice(ID_PREFIX.length), (_, v: unknown) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) return v;
    const keys = Object.keys(v);
    const tagged = keys.length === 1 && keys[0] === NON_FINITE ? (v as Record<string, unknown>)[NON_FINITE] : undefined;
    return typeof tagged === 'string' ? Number(tagged) : v;
  });
}

/** @internal Test helper — do not call from product code. Evicts every tile, so each is unregistered and its
 *  bitmap closed rather than abandoned. */
export function _resetPatternSpecCacheForTests(): void {
  for (const id of [...cache.keys()]) evict(id);
  failed.clear();
  recovered = false;
  latestFrame = 0;
  drawingFrame = 0;
  settleRetryTimer();
}

/**
 * Build (or fetch) the texture for a spec. Returns `null` when the tile can
 * never be rasterized: an unknown kind, a size holding no whole pixel, or no
 * `OffscreenCanvas`, same as `createTilePattern`. A tile refused for now (no
 * 2D context to be had yet, or its pixels not exported) still gives its handle: it is tried again after a
 * backoff, and until then a draw of it paints nothing, as a picture still
 * loading does, so a command built meanwhile draws the tile once it can.
 * {@link subscribeTileReady} says when.
 */
export function resolvePatternSpec(spec: TilePatternSpec): TextureHandle | null {
  // A whole tile paint is a valid argument, and its placement is no part of
  // the tile.
  const tile = tileSpecOf(spec as TilePaint);
  const id = specId(tile);
  const hit = cache.get(id);
  if (hit !== undefined) {
    markUsed(id);
    return hit.handle;
  }
  return failedHere(id) ? retryHandle(id) : build(id, tile);
}

/** The handle of `id`'s failure if it may pass, else `null`. */
function retryHandle(id: string): TextureHandle | null {
  const failure = failed.get(id);
  return failure !== undefined && Number.isFinite(failure.retryAt) ? failure.handle : null;
}

/** Whether `id` failed to rasterize under the `OffscreenCanvas` installed now, and is not yet due another try. */
function failedHere(id: string): boolean {
  const failure = failed.get(id);
  return failure !== undefined && failure.under === canvasNow() && performance.now() < failure.retryAt;
}

/** Try again every tile whose failure is due another try. */
function retryFailedTiles(): void {
  if (failed.size === 0) return;
  batchTextureChanges(() => {
    for (const id of [...failed.keys()]) if (failed.has(id) && !failedHere(id)) revive(id);
  });
}

/** Wake to retry at `at`, unless already waking sooner. */
function retryBy(at: number): void {
  if (retryTimer !== undefined) {
    if (retryTimer.at <= at) return;
    retryTimer.cancel();
  }
  retryTimer = {
    at,
    cancel: after(Math.max(0, at - performance.now()), () => {
      retryTimer = undefined;
      retryFailedTiles();
      let soonest = Infinity;
      for (const { retryAt } of failed.values()) soonest = Math.min(soonest, retryAt);
      if (soonest !== Infinity) retryBy(soonest);
      announceRecovery();
    }),
  };
}

/** Drop the wakeup once no failure left may pass. */
function settleRetryTimer(): void {
  if (retryTimer === undefined) return;
  for (const { retryAt } of failed.values()) if (retryAt !== Infinity) return;
  retryTimer.cancel();
  retryTimer = undefined;
}

function markUsed(id: string): void {
  const hit = cache.get(id);
  if (hit === undefined) return;
  cache.delete(id);
  cache.set(id, hit);
  if (drawingFrame !== 0) hit.frame = drawingFrame;
}

function build(id: string, spec: TilePatternSpec): TextureHandle | null {
  const bitmap = isTileKind(spec.kind)
    ? tryRasterizeTile({
      size: tileSize(spec),
      draw: (oc) => drawTileShapes(oc, tileGeometry(spec)),
    })
    : null;
  if (bitmap === null || bitmap === 'unavailable') {
    const under = canvasNow();
    const previous = failed.get(id);
    const delay = Math.min((previous && previous.under === under ? previous.delay : 50) * 2, 2000);
    const handle = previous?.handle ?? { id };
    failed.delete(id);
    const retryAt = bitmap === null ? Infinity : performance.now() + delay;
    failed.set(id, { delay, retryAt, under, handle });
    if (bitmap === null) {
      boundPermanentFailures();
      settleRetryTimer();
    } else retryBy(retryAt);
    return retryHandle(id);
  }
  const handle: TextureHandle = failed.get(id)?.handle ?? { id };
  const wasRefused = failed.delete(id);
  if (wasRefused) settleRetryTimer();
  publish(id, { handle, bitmap, bytes: bitmap.width * bitmap.height * 4, frame: drawingFrame });
  if (wasRefused) tileRecovered();
  return handle;
}

/** Register `tile` as the one most recently used, then evict down to the limit. */
function publish(id: string, tile: CachedTile): void {
  // Kept before it is registered: a registry subscriber that resolves this spec has to find it.
  if (!cache.delete(id)) bytes += tile.bytes;
  cache.set(id, tile);
  if (drawingFrame !== 0) tile.frame = drawingFrame;
  landing.add(id);
  // The registry tells its subscribers at once, who may look up or build another tile: the pass running spares it
  // and weighs it, since it looks at the cache afresh for each tile it evicts.
  if (publishing) {
    registerTextureAs(id, tile.bitmap);
    return;
  }
  publishing = true;
  try {
    registerTextureAs(id, tile.bitmap);
    for (;;) {
      const oldest = nextToEvict();
      if (oldest === undefined) break;
      evict(oldest);
    }
  } finally {
    publishing = false;
    landing.clear();
  }
}

/** Prefer idle tiles. When a draw fills the cache with active tiles, evict the last one used so it can
 *  finish the frame from its already uploaded texture. */
function nextToEvict(): string | undefined {
  const overBytes = bytes > TILE_BYTE_BUDGET;
  if (!overBytes && cache.size <= PATTERN_TILE_CACHE_LIMIT) return undefined;
  const idleBefore = drawingFrame !== 0 ? drawingFrame - 1 : overBytes ? latestFrame : Infinity;
  let fallback: string | undefined;
  for (const [id, tile] of cache) {
    if (landing.has(id)) continue;
    if (latestFrame === 0 || tile.frame < idleBefore) return id;
    if (drawingFrame !== 0) fallback = id;
    else fallback ??= id;
  }
  return fallback;
}

/** Forget the oldest failure that cannot pass, once there are more of those than the limit. */
function boundPermanentFailures(): void {
  if (failed.size <= PATTERN_TILE_CACHE_LIMIT) return;
  let oldest: string | undefined;
  let count = 0;
  for (const [id, { retryAt }] of failed) {
    if (retryAt !== Infinity) continue;
    oldest ??= id;
    count++;
  }
  if (oldest !== undefined && count > PATTERN_TILE_CACHE_LIMIT) failed.delete(oldest);
}

function evict(id: string): void {
  const tile = cache.get(id);
  cache.delete(id);
  if (tile) bytes -= tile.bytes;
  unregisterTexture({ id });
  tile?.bitmap.close();
}

function revive(id: string): void {
  const hit = cache.get(id);
  if (hit !== undefined) {
    publish(id, hit);
    return;
  }
  if (failedHere(id)) return;
  let spec: unknown;
  try {
    spec = specOfId(id);
  } catch {
    return;
  }
  if (typeof spec !== 'object' || spec === null || !('kind' in spec)) return;
  build(id, spec as TilePatternSpec);
}

ownTextureIds(ID_PREFIX, { revive, touched: markUsed, retry: retryFailedTiles });

/**
 * Swap a tile or image paint for the `texture` paint that draws it, placement
 * and extent kept, leaving every other paint untouched. The built-in painters
 * run this alongside `paintToLocalUnits`; a consumer emitting its own draw
 * commands runs it at the same place it runs that one.
 *
 * A tile that can never rasterize drops the fill rather than painting garbage.
 * One refused for now resolves, and draws nothing until it rasterizes, as an
 * image always resolves and draws nothing until it has decoded.
 */
export function resolvePaintPattern(fill: PosedPaint): CommandPaint | null;
export function resolvePaintPattern(fill: Paint): Paint | null;
export function resolvePaintPattern(fill: Paint): Paint | null {
  if (isImagePatternPaint(fill)) {
    const { width, height } = fill;
    return {
      kind: 'texture',
      texture: resolveImagePattern(fill),
      ...(width !== undefined ? { width } : {}),
      ...(height !== undefined ? { height } : {}),
      ...patternPlacementOf(fill),
    };
  }
  if (!isTilePaint(fill)) return fill;
  const texture = resolvePatternSpec(fill);
  return texture ? { kind: 'texture', texture, ...patternPlacementOf(fill) } : null;
}
