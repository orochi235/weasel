/**
 * The renderer's half of a paint kind: what it takes to draw one.
 *
 * Solids, patterns and the three gradients are branches inside the
 * renderer and never come through here. A kind beyond those registers its
 * bind slot, its frame conversions and its shaders, and the renderer consults
 * this registry for any kind it does not recognize.
 */

import { createReflectable, ExtensionConflictError, getOwn, type PushOptions, type Reflection, type Registrant } from '@weasel-js/registry';
import { programHasOtherHolders, programSourceRegistry, sameProgramSource, type ProgramSource } from './shaders/registerProgram';
import { assemblePaintWgsl } from './gpu/webgpu/wgsl/paintPrelude';
import type { PaintDrawKind } from './paintKindTypes';

export type {
  PaintBindContext, PaintBinding, PaintDrawKind, PaintDrawSlots, PaintResources, PaintTexture, PaintUniform, PaintUnitConversions,
} from './paintKindTypes';

const KINDS = createReflectable<PaintDrawKind>({ name: 'draw kinds' });

/** Every registered draw kind, with the overrides each displaced. */
export const paintDrawKindRegistry: Reflection<PaintDrawKind> = KINDS.reflection;

const PROGRAMS_HELD = new Map<Registrant<PaintDrawKind>, Map<string, () => void>>();

/** Register the programs `entry` declares in place of whatever another kind's registration of those ids holds:
 *  the kind owns them. Throws `ExtensionConflictError` for one a kind of another id declares with other source,
 *  or one registered outside any kind (`registerProgram`) with other source. */
function holdPrograms(registration: Registrant<PaintDrawKind>): void {
  const entry = registration.value;
  const declaredPrograms = Object.entries(entry.programs ?? {});
  // Every source is checked before any is registered, so a throw leaves no program behind.
  for (const [id, declared] of declaredPrograms) {
    if (!declared.glsl && !declared.wgsl) {
      throw new Error(`weasel registerPaintDrawKind: kind "${entry.id}" declares program "${id}" with no source.`);
    }
  }
  for (const [id, declared] of declaredPrograms) {
    for (const { value: held } of PROGRAMS_HELD.keys()) {
      const theirs = held.id === entry.id || !held.programs ? undefined : getOwn(held.programs, id);
      if (theirs && !sameProgramSource(theirs, declared)) throw new ExtensionConflictError('shader program', id);
    }
    const have = programSourceRegistry.get(id);
    if (have && !sameProgramSource(have, paintProgramSource(declared)) && programHasOtherHolders(id, programHolds(id))) {
      throw new ExtensionConflictError('shader program', id);
    }
  }
  const releases = PROGRAMS_HELD.get(registration) ?? new Map<string, () => void>();
  for (const [id, declared] of declaredPrograms) {
    const release = programSourceRegistry.register(id, paintProgramSource(declared), { replace: true });
    releases.get(id)?.();
    releases.set(id, release);
  }
  if (releases.size > 0) PROGRAMS_HELD.set(registration, releases);
}

function programHolds(id: string): (() => void)[] {
  const holds: (() => void)[] = [];
  for (const releases of PROGRAMS_HELD.values()) {
    const release = releases.get(id);
    if (release) holds.push(release);
  }
  return holds;
}

function releasePrograms(registration: Registrant<PaintDrawKind>): void {
  for (const release of PROGRAMS_HELD.get(registration)?.values() ?? []) release();
  PROGRAMS_HELD.delete(registration);
}

/** Register a kind's draw half. Returns a disposer that removes it, and the
 *  shader programs it declared. Re-registering an existing id is an
 *  override; disposing it uncovers whatever it displaced, programs included.
 *  `fallback` marks an engine default, which a later registration replaces
 *  without the development clash warning; one registered after an override
 *  goes beneath it, and holds its programs only once disposing the override
 *  uncovers it. */
export function registerPaintDrawKind(entry: PaintDrawKind, options?: Pick<PushOptions, 'fallback'>): () => void {
  if ((entry.toLocalUnits === undefined) !== (entry.toBoundsUnits === undefined)) {
    const missing = entry.toLocalUnits === undefined ? 'toLocalUnits' : 'toBoundsUnits';
    throw new Error(
      `weasel registerPaintDrawKind: kind "${entry.id}" is missing ${missing}. A ` +
      'kind that converts one frame direction and not the other drifts on the next ' +
      'resize; supply both or neither.',
    );
  }
  const id = entry.id;
  const registration = KINDS.batch(() => {
    const before = new Set(KINDS.stack(id));
    const drop = KINDS.push(id, entry, options);
    // By identity: a fallback pushed under an override is not the live registrant.
    const record = KINDS.stack(id).find((r) => !before.has(r))!;
    if (KINDS.stack(id).at(-1) !== record) return record;
    try {
      holdPrograms(record);
    } catch (err) {
      drop();
      throw err;
    }
    return record;
  });
  return () => KINDS.batch(() => {
    const wasLive = KINDS.stack(id).at(-1) === registration;
    if (!KINDS.release(id, registration)) return;
    releasePrograms(registration);
    const live = KINDS.stack(id).at(-1);
    if (wasLive && live) holdPrograms(live);
  });
}

/** A kind's program as the registry holds it: its WGSL inside the paint prelude. */
function paintProgramSource(src: ProgramSource): ProgramSource {
  return src.wgsl ? { ...src, wgsl: { frag: assemblePaintWgsl(src.wgsl) } } : src;
}

/** The draw half for `kind`, or `undefined`. A lookup of a kind whose loader
 *  says it has not landed starts that load; see {@link registerPaintDrawKindLoader}. */
export function getPaintDrawKind(kind: string | undefined): PaintDrawKind | undefined {
  const id = kind ?? 'solid';
  const loader = LOADERS.get(id);
  if (loader && !loader.has(id)) void startLoad(id)?.catch(() => {});
  return KINDS.get(id);
}

/** Resolves with the draw half of a kind that is loaded on first use. */
export type PaintDrawKindLoader = () => Promise<PaintDrawKind>;

/** Options for {@link registerPaintDrawKindLoader}. */
export interface PaintDrawKindLoaderOptions extends Pick<PushOptions, 'fallback'> {
  /**
   * Registers what the loader resolved to and returns its disposer, which
   * runs when the loader is disposed. Defaults to
   * {@link registerPaintDrawKind} with this loader's `fallback`; a package
   * keeping a registry of its own over the draw half registers both here.
   */
  register?(entry: PaintDrawKind): () => void;
  /**
   * Whether the kind has landed, so needs no load. Defaults to whether its
   * draw half is registered; a `register` filling a registry of its own
   * answers for that one, so a draw half registered elsewhere still loads it.
   */
  has?(id: string): boolean;
}

/** One `registerPaintDrawKindLoader` call: its own object, so the same function declared twice is two loaders. */
interface Loader {
  load(): Promise<PaintDrawKind>;
  register(entry: PaintDrawKind): () => void;
  has(id: string): boolean;
  /** Its load, kept after it settles: a failed load is not retried on every frame that meets the kind. */
  started?: Promise<void>;
  /** Removes the kind this loader registered. */
  drop?: () => void;
  disposed: boolean;
}

/** Each id's loaders, newest live, as the kinds themselves stack. */
const LOADERS = createReflectable<Loader>();

/** Moves whenever a loader is declared or disposed: only a lookup starts a load, and kept pixels make none.
 *  @internal */
export function paintLoaderGeneration(): number { return LOADERS.reflection.getVersion(); }

/** Moves on each test reset: a load started before one settles into nothing, rather than loading the kind again into
 *  the registry the reset made. */
let generation = 0;

/**
 * Declare a paint kind that is loaded the first time something looks it up,
 * so its code stays out of the bundle until a paint of it appears — typically
 * `() => import('./myKind').then((m) => m.myKindEntry)`.
 *
 * Until it lands the kind is unregistered and the renderer draws nothing for
 * its paints. Call {@link warmPaintKinds} to load ahead of the first frame
 * instead.
 *
 * A kind that is already registered never calls its loader. Declaring a
 * second loader for an id overrides the first, whether or not the first has
 * started, failed or landed: the kind the first registered is removed, the
 * next lookup calls the new one, and a load the old one finishes afterward
 * registers nothing. The returned disposer removes this loader, uncovering
 * whatever it displaced, which loads again on its next lookup, and the kind
 * it registered.
 */
export function registerPaintDrawKindLoader(
  id: string, load: PaintDrawKindLoader, options: PaintDrawKindLoaderOptions = {},
): () => void {
  const register = options.register ?? ((entry: PaintDrawKind) => registerPaintDrawKind(entry, { fallback: options.fallback }));
  const has = options.has ?? ((kind: string) => KINDS.has(kind));
  const loader: Loader = { load, register, has, disposed: false };
  const was = LOADERS.get(id);
  const dropLoader = LOADERS.push(id, loader, { fallback: options.fallback });
  if (was && LOADERS.get(id) === loader) leaveLoader(was);
  return () => {
    if (loader.disposed) return;
    loader.disposed = true;
    dropLoader();
    leaveLoader(loader);
  };
}

function leaveLoader(loader: Loader): void {
  const drop = loader.drop;
  loader.drop = undefined;
  loader.started = undefined;
  drop?.();
}

function startLoad(id: string): Promise<void> | undefined {
  const loader = LOADERS.get(id);
  if (!loader) return undefined;
  if (loader.started) return loader.started;
  const from = generation;
  let resolveLoad!: (entry: Promise<PaintDrawKind>) => void;
  let rejectLoad!: (err: unknown) => void;
  const pending = new Promise<PaintDrawKind>((resolve, reject) => {
    resolveLoad = resolve;
    rejectLoad = reject;
  });
  const done: Promise<void> = pending.then(
    (entry) => {
      if (from !== generation) return;
      if (LOADERS.get(id) === loader && loader.started === done) land(id, loader, entry);
    },
    (err: unknown) => {
      if (from !== generation) return;
      if (LOADERS.get(id) === loader && loader.started === done) failed(id, err);
    },
  );
  loader.started = done;
  try {
    resolveLoad(loader.load());
  } catch (err) {
    rejectLoad(err);
  }
  return done;
}

function failed(id: string, err: unknown): never {
  console.error(`weasel: paint kind "${id}" failed to load:`, err);
  throw err;
}

function land(id: string, loader: Loader, entry: PaintDrawKind): void {
  if (entry.id !== id) failed(id, new Error(`weasel: the loader for paint kind "${id}" resolved to "${entry.id}".`));
  // Another registration holds the id: forget this load, so the kind loads again once that one is disposed.
  if (loader.has(id)) { loader.started = undefined; return; }
  try {
    const started = loader.started;
    const drop = loader.register(entry);
    if (LOADERS.get(id) === loader && loader.started === started) loader.drop = drop;
    else drop();
  } catch (err) {
    failed(id, err);
  }
}

function kindReady(id: string, loader = LOADERS.get(id)): boolean {
  return loader ? loader.has(id) : KINDS.has(id);
}

/** One load being waited on: the loader asked, the load it started, and whether that load has settled. */
interface Watched {
  loader: Loader;
  started: Promise<void> | undefined;
  settled: boolean;
}

/**
 * Wait until every kind in `ids` is ready, as one wait: it listens to both the loaders and the registered kinds, so
 * a kind registered directly while its loader's import still hangs counts, and it settles once, when all are ready
 * or at the first failure, ending every subscription it made. The loads themselves keep running and land as they
 * would; only the waiting stops.
 */
function waitForKinds(ids: readonly string[]): Promise<void> {
  if (ids.every((id) => kindReady(id))) return Promise.resolve();
  return new Promise<void>((resolve, reject) => {
    let done = false;
    let queued = false;
    const watching = new Map<string, Watched>();
    const unsubscribes: (() => void)[] = [];
    const finish = (err?: unknown): void => {
      if (done) return;
      done = true;
      for (const unsubscribe of unsubscribes) unsubscribe();
      if (err === undefined) resolve();
      else reject(err);
    };
    // Rechecked a microtask after the wake, not inside the notification: a registry whose `has` the loader reads
    // (paint-kinds' own) may not hold the kind's other half yet.
    const wake = (): void => {
      if (done || queued) return;
      queued = true;
      queueMicrotask(() => {
        queued = false;
        check();
      });
    };
    const watch = (id: string, loader: Loader): void => {
      const started = startLoad(id);
      const seen: Watched = { loader, started, settled: false };
      watching.set(id, seen);
      void started?.then(
        () => {
          seen.settled = true;
          wake();
        },
        (err: unknown) => {
          seen.settled = true;
          if (LOADERS.get(id) === loader && loader.started === started) finish(err);
          else wake();
        },
      );
    };
    const check = (): void => {
      if (done) return;
      try {
        let ready = true;
        for (const id of ids) {
          const loader = LOADERS.get(id);
          if (kindReady(id, loader)) continue;
          ready = false;
          if (!loader) throw new Error(`weasel: paint kind "${id}" lost its loader while loading.`);
          const seen = watching.get(id);
          if (!seen || seen.loader !== loader || loader.started !== seen.started) watch(id, loader);
          else if (seen.settled) throw new Error(`weasel: the loader for paint kind "${id}" did not register it.`);
        }
        if (ready) finish();
      } catch (err) {
        finish(err);
      }
    };
    unsubscribes.push(LOADERS.subscribe(wake), KINDS.subscribe(wake));
    check();
  });
}

/** Is `id` registered, or declared with a loader? */
export function isPaintKindKnown(id: string): boolean {
  return KINDS.has(id) || LOADERS.has(id);
}

/**
 * Load paint kinds ahead of their first use, so the first frame that meets
 * one draws it rather than a blank. With no list, loads every kind that has a
 * loader.
 *
 * Resolves once every kind is registered; a kind already registered counts
 * as loaded. Rejects when a load fails, or for a kind that is neither
 * registered nor loadable.
 */
export async function warmPaintKinds(kinds?: readonly string[]): Promise<void> {
  const ids = [...new Set(kinds ?? LOADERS.entries().map((e) => e.key))];
  for (const id of ids) {
    if (!kindReady(id) && !LOADERS.has(id)) {
      throw new Error(`weasel warmPaintKinds: "${id}" is neither registered nor loadable.`);
    }
  }
  await waitForKinds(ids);
}

/** @internal Test helper — do not call from product code. */
export function _resetPaintDrawKindsForTests(): void {
  KINDS.clear();
  for (const releases of PROGRAMS_HELD.values()) for (const release of releases.values()) release();
  PROGRAMS_HELD.clear();
  LOADERS.clear();
  generation++;
}
