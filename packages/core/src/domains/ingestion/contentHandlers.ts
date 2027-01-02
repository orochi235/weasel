/**
 * Content-handler registry for external-content ingestion.
 *
 * All three arrival paths (OS drop, clipboard paste, file picker /
 * `CanvasExtensionApi.ingest`) converge here: `runIngest(items, ctx)`
 * partitions the items across registered handlers in priority order — the
 * first matching handler takes every item it matches; leftovers continue
 * down the list.
 *
 * MIME matching delegates to `mimeMatchesGlob` from `@weasel-js/gestures` —
 * the SAME matcher the binding-level `types` filter uses, so a binding that
 * matched can never disagree with the registry about what a glob means.
 */
import { mimeMatchesGlob, UNKNOWN_MIME } from '@weasel-js/gestures';
import { ExtensionConflictError } from '@weasel-js/registry';
import { dwarn } from '../../debug';
import type { Scene } from 'core/scene/types';
import type { OperandsDep } from 'interactions/actions/depTypes/operands';
import type { Op } from 'core/ops/types';
import type { ClipboardIngestCtx, InsertDep, SnapDep, SvgIngestOptions } from 'interactions/actions/depTypes/depSchema';
import { admitIngestMime, type ActionDeps, type CarriedItem, type IngestItem } from '@weasel-js/routing';
import { createReflectable, createValuesReader, type Reflection } from '@weasel-js/registry';
import type { Rect } from '@weasel-js/geom';

/** Context handed to every content handler for one ingest event. */
export interface IngestCtx {
  /** World-space arrival point (drop / pointed imperative ingest); `null`
   *  for paste and point-less calls — handlers pick their own policy
   *  (the kit image handler centers on the viewport). */
  point: { x: number; y: number } | null;
  /** Every item the arrival carried, the ones other handlers took included:
   *  a handler can tell that the string it was given rides beside a file.
   *  Absent reads as the items the handler was handed. */
  items?: readonly IngestItem[];
  /** The items some handler took, set by `runIngest` before any handler runs: a handler can tell
   *  whether a file beside its string will land. Absent reads as `items`. */
  claimed?: readonly IngestItem[];
  /** Visible canvas area in world coordinates. */
  viewportWorldRect(): Rect;
  /** The world distance one CSS px spans along each screen axis, signed so a
   *  positive step runs right and down on screen. Absent reads as `{ x: 1, y: 1 }`. */
  worldPerPx?(): { x: number; y: number };
  /** The kit insert dep — id/layer/undoable-op supplied; the canonical way
   *  for a handler to mint a node (`insert.commit(bounds, { kind, ... })`). */
  insert: InsertDep;
  /** The canvas's snap dep, for a handler that places what it inserts where a
   *  gesture would: begin a session, take `at()`, `end()`. Its points are ctx
   *  coordinates: world on a 2D canvas, screen in a 3D host. */
  snap?: SnapDep;
  /** Raw op commit for handlers that build their own ops. */
  applyOps(ops: Op[], label?: string): void | boolean;
  scene: Scene<unknown, string, unknown>;
  /** What the ingest acts on; it hands what it places back here. */
  operands: OperandsDep;
  /** Consumer file→src resolver (SceneCanvas `ingestion.resolveSrc`).
   *  When absent, the kit image handler embeds as a `data:` URI. */
  resolveSrc?: (file: File) => Promise<string>;
  /** Kit SVG-handler options (SceneCanvas `ingestion.svg`) — e.g.
   *  `{ unpack: unpackSvgFiles }` (from `@weasel-js/svg`) to parse SVG files
   *  into scene nodes. */
  svg?: SvgIngestOptions;
  /** Clipboard-paste seam — present when the hosting `SceneCanvas` supplied
   *  an adapter with `commitPaste`. `reviver` comes from
   *  `SceneCanvasProps.ingestion.clipboard`. Absent, the kit weasel-JSON
   *  handler still claims the raw weasel JSON flavors and declines them inert
   *  (dwarn, nothing ingested), while an SVG carrying the payload goes to
   *  `kit:svg` as the picture it is. */
  clipboard?: ClipboardIngestCtx;
  /** Set to `true` by the kit weasel-JSON handler when a canvas that can
   *  paste weasel copies gets one in this event, whether or not the paste
   *  makes anything. `kit:svg`'s `text/plain` SVG fallback reads this to
   *  decline that copy's SVG flavor, so the copy is never pasted twice, nor
   *  as a picture of what its paste left out. */
  consumedWeaselPayload?: boolean;
  /** Full action-deps bag, for consumer handlers that need more. */
  deps: ActionDeps;
}

/** A handler for content arriving by paste, drop or file picker. Handlers are
 *  matched by MIME glob or predicate and run highest-priority first; the kit's
 *  own register at a low priority so a consumer's handler wins by default. */
export interface ContentHandlerEntry {
  /** Names the handler in errors and debugging (`'kit:image'`, `'app:csv'`), and is unique among
   *  registered handlers: a different entry under an id already registered throws unless registered
   *  with `replace`. Unregistering goes by the disposer `registerContentHandler` returns. */
  id: string;
  /** MIME glob(s) (`'image/*'`, `'text/csv'`), without parameters, or an item predicate, handed the
   *  arrival's ctx when one is available to land or preflight the item. A drop
   *  or paste keeps string flavors of any exact MIME named here or in
   *  `types` while the handler is registered, so a handler can claim a drag
   *  from the app's own UI by a type of its own. */
  match: string | string[] | ((item: IngestItem, ctx?: IngestCtx) => boolean);
  /** For a predicate `match`: the MIME globs it could say yes to. A drag
   *  still in flight shows its MIMEs and no contents, so a predicate cannot be
   *  asked about it; this is what it is asked instead. Without it, no drag
   *  can be refused while this handler is registered. */
  types?: readonly string[];
  /** Higher runs earlier. Kit defaults register at -100 so any consumer
   *  handler (default 0) beats them. */
  priority?: number;
  handle(items: IngestItem[], ctx: IngestCtx): void | Promise<void>;
}

const HANDLERS = createReflectable<ContentHandlerEntry>({ name: 'content handlers' });
/** Every registration's removal, for the test reset. */
const REGISTERED = new Set<() => void>();
/** Each id's live registrations, by their removal, so a replacement retires them all. */
const BY_ID = new Map<string, Set<() => void>>();

/** The handlers {@link registerContentHandler} put in for every canvas, by id; one entry may hold an id at
 *  a time, registered once or more. */
export const contentHandlerRegistry: Reflection<ContentHandlerEntry> = HANDLERS.reflection;

const registered = createValuesReader(HANDLERS);

/** The exact MIMEs a handler names, for string flavors to be kept. A glob
 *  names no one flavor, and `application/octet-stream` is what an untyped
 *  file reports, never a string flavor anyone meant. */
function namedMimes(entry: ContentHandlerEntry): string[] {
  const named = [...(typeof entry.match === 'function' ? [] : [entry.match].flat()), ...(entry.types ?? [])];
  return [...new Set(named)].filter((m) => !m.includes('*') && m !== 'application/octet-stream');
}

/** Throws if `entry` names a MIME with parameters: an arriving item is matched on its essence, so the
 *  parameters could never be required of it. */
function assertBareMimes(entry: ContentHandlerEntry): void {
  const named = [...(typeof entry.match === 'function' ? [] : [entry.match].flat()), ...(entry.types ?? [])];
  const carrying = named.find((m) => m.includes(';'));
  if (carrying === undefined) return;
  throw new Error(
    `weasel ingest: content handler "${entry.id}" names "${carrying}", whose parameters no item can be matched on: `
    + 'MIME parameters are stripped on arrival. Name the bare type, and distinguish variants by their contents or by a distinct MIME type.',
  );
}

/** Keep the string flavors `entries` name exactly, as registering them would, until the
 *  returned disposer runs: for handlers one canvas holds rather than the registry. Throws for an
 *  entry naming a MIME with parameters, as {@link registerContentHandler} does. */
export function admitHandlerMimes(entries: readonly ContentHandlerEntry[]): () => void {
  entries.forEach(assertBareMimes);
  const releases = [...new Set(entries.flatMap(namedMimes))].map(admitIngestMime);
  let released = false;
  return () => {
    if (released) return;
    released = true;
    for (const release of releases) release();
  };
}

/** Register a content handler for every canvas on the page. Returns a disposer that removes
 *  it. A handler for one canvas goes in that canvas's `ingestion.handlers` instead.
 *
 *  The same entry again is a second registration, held until both disposers run. A different entry
 *  under an `id` a live handler holds throws, unless `options.replace` takes its place, as on hot
 *  reload; the displaced entry's disposers then do nothing. Throws for an entry whose `match` or
 *  `types` names a MIME with parameters (`'text/csv;charset=utf-8'`): items are matched on the bare
 *  type. Distinguish variants by their contents or by a distinct MIME type. */
export function registerContentHandler(entry: ContentHandlerEntry, options: { replace?: boolean } = {}): () => void {
  assertBareMimes(entry);
  const live = HANDLERS.get(entry.id);
  const displaces = live !== undefined && live !== entry;
  if (displaces && !options.replace) throw new ExtensionConflictError('content handler', entry.id);
  return HANDLERS.batch(() => {
    if (displaces) for (const retire of [...(BY_ID.get(entry.id) ?? [])]) retire();
    const admits = namedMimes(entry).map(admitIngestMime);
    const release = HANDLERS.push(entry.id, entry);
    let removed = false;
    const remove = (): void => {
      if (removed) return;
      removed = true;
      REGISTERED.delete(remove);
      const held = BY_ID.get(entry.id);
      held?.delete(remove);
      if (held?.size === 0) BY_ID.delete(entry.id);
      for (const unadmit of admits) unadmit();
      release();
    };
    REGISTERED.add(remove);
    const held = BY_ID.get(entry.id) ?? new Set<() => void>();
    BY_ID.set(entry.id, held);
    held.add(remove);
    return remove;
  });
}

function byPriority(handlers: readonly ContentHandlerEntry[]): ContentHandlerEntry[] {
  return [...handlers].sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0));
}

/** Snapshot of registered handlers, priority-ordered (stable within ties —
 *  registration order; Array.prototype.sort is stable per ES2019). */
export function getContentHandlers(): readonly ContentHandlerEntry[] {
  return byPriority(registered());
}

/** The handlers an arrival on one canvas routes through: the canvas's own, then the
 *  registry's, priority-ordered, so at equal priority the canvas's own run first. */
export function handlersFor(own: readonly ContentHandlerEntry[] | undefined): ContentHandlerEntry[] {
  return byPriority([...(own ?? []), ...registered()]);
}

/** Options for {@link runIngest}. */
export interface RunIngestOptions {
  /**
   * The handlers to route through, in place of the registry. The registry is
   * shared by every canvas on the page, so this is how one canvas routes
   * through its own handlers, and how one arrival path accepts a narrower set
   * of content than the canvas has handlers for.
   * Ordered by `priority` like registered handlers; an item none of them
   * matches is ignored.
   */
  handlers?: readonly ContentHandlerEntry[];
}

function entryMatches(entry: ContentHandlerEntry, item: IngestItem, ctx?: IngestCtx): boolean {
  const { match } = entry;
  if (typeof match === 'function') {
    try {
      return match(item, ctx);
    } catch (err) {
      console.warn(`weasel ingest: handler "${entry.id}" match predicate threw`, err);
      return false;
    }
  }
  const globs = Array.isArray(match) ? match : [match];
  return globs.some((g) => mimeMatchesGlob(item.mime, g));
}

/**
 * Whether some handler could claim one of `items`: the registry's, or
 * `handlers`. An item with contents is put to each handler's `match` with the arrival context when available. One
 * with a MIME alone, from a drag still in flight, is answered from the globs
 * and a predicate's declared `types`; while any handler is there, it is never
 * refused when its MIME is `UNKNOWN_MIME`, or while a predicate handler
 * declares no types. With no handlers, nothing can be claimed.
 */
export function couldClaim(
  items: readonly CarriedItem[],
  handlers: readonly ContentHandlerEntry[] = registered(),
  ctx?: IngestCtx,
): boolean {
  return items.some((item) => {
    if (item.kind !== undefined) return handlers.some((h) => entryMatches(h, item, ctx));
    if (item.mime === UNKNOWN_MIME) return handlers.length > 0;
    return handlers.some((h) => {
      const globs = typeof h.match === 'function' ? h.types : [h.match].flat();
      return globs === undefined || globs.some((g) => mimeMatchesGlob(item.mime, g));
    });
  });
}

/**
 * Route one ingest event's items through the registry. Handlers are queued
 * as microtasks in priority order and their async work then overlaps (each
 * already owns a disjoint item set); a throwing or rejecting handler
 * `console.warn`s and doesn't block the others. The queue order is a real
 * invariant: a higher-priority handler's `handle` body runs before lower
 * ones start, so ctx-flag coordination (e.g. `consumedWeaselPayload`)
 * works — but only while the writing handler stays synchronous up to the
 * write and the reading handler reads before its first `await`.
 * Unmatched items are ignored with a debug-gated `dwarn('ingest', ...)`.
 */
export async function runIngest(
  items: readonly IngestItem[],
  ctx: IngestCtx,
  opts: RunIngestOptions = {},
): Promise<void> {
  let remaining = items;
  const handlers = opts.handlers ? byPriority(opts.handlers) : getContentHandlers();
  const shares: [ContentHandlerEntry, IngestItem[]][] = [];
  for (const entry of handlers) {
    if (remaining.length === 0) break;
    const mine = remaining.filter((it) => entryMatches(entry, it, ctx));
    if (mine.length === 0) continue;
    remaining = remaining.filter((it) => !mine.includes(it));
    shares.push([entry, mine]);
  }
  ctx.claimed = shares.flatMap(([, mine]) => mine);
  const runs = shares.map(([entry, mine]) =>
    Promise.resolve()
      .then(() => entry.handle(mine, ctx))
      .catch((err) => {
        console.warn(`weasel ingest: handler "${entry.id}" threw`, err);
      }),
  );

  if (remaining.length > 0) {
    dwarn(
      'ingest',
      `no content handler matched ${remaining.length} item(s):`,
      remaining.map((it) => it.mime).join(', '),
    );
  }

  await Promise.all(runs);
}

/** @internal test seam — clear the registry. Not part of the public barrel. */
export function _resetContentHandlersForTests(): void {
  for (const remove of [...REGISTERED]) remove();
}
