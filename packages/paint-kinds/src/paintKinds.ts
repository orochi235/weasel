/**
 * The paint-kind registry — what makes `Paint` open. The built-in kinds
 * are registered here at module load so an editor's kind bar can enumerate
 * every kind through one list.
 *
 * Every entry is also handed to the renderer's own registry, which reads only
 * its draw slots. A built-in kind has none: its render slot is a branch in the
 * GL renderer and its serialize slot lives in `@weasel-js/svg`.
 */

import type {
  ColorRamp, Paint, GradientPaint, GradientKind, GradStop, ImagePatternPaint, TexturePaint, TileKind, TilePaint,
} from '@weasel-js/paint';
import {
  gradientForBounds, isGradientPaint, isTilePaint, placedStops, relativeLuminance, tryParseColor, withGradientKind,
} from '@weasel-js/paint';
import { createReflectable, createValuesReader, type PushOptions, type Reflection } from '@weasel-js/registry';
import {
  registerPaintDrawKind, registerPaintDrawKindLoader, resolvePaintPattern, warmPaintKinds,
} from '@weasel-js/renderer';
import type { PaintKind, PaintKindEntry, PaintKindFamily } from './paintKindEntry';
import type { IconRef } from '@weasel-js/icons';
import { icon } from './icons.gen';

/** The family the built-in tiles, `image` and `texture` are offered under. A consumer's
 *  own pattern kind joins it by naming this as its `family`. */
export const patternFamily: PaintKindFamily = { id: 'pattern', label: 'Pattern', icon: icon('pattern') };

const BUILTINS: readonly PaintKindEntry[] = [
  {
    id: 'solid',
    label: 'Solid',
    icon: icon('solid'),
    seed: (color) => ({ color }),
    colorOf: (paint) => ((paint.kind ?? 'solid') === 'solid'
      ? (paint as { color: string }).color
      : undefined),
  },
  gradientKind('linear-gradient', 'Linear', icon('linear')),
  gradientKind('radial-gradient', 'Radial', icon('radial')),
  gradientKind('conic-gradient', 'Conic', icon('conic')),
  tileKind('hatch', 'Hatch'),
  tileKind('crosshatch', 'Crosshatch'),
  tileKind('dots', 'Dots'),
  tileKind('chunks', 'Chunks'),
  {
    id: 'image',
    label: 'Image',
    family: patternFamily,
    seed: seedImage,
    colorOf: () => undefined,
  },
  {
    id: 'texture',
    label: 'Texture',
    family: patternFamily,
    // The texture that draws the seeded image: a handle derived from its source, so it persists no state here.
    seed: (color) => resolvePaintPattern(seedImage(color)) as TexturePaint,
    colorOf: () => undefined,
  },
];

const BUILTIN_ENTRIES: ReadonlySet<PaintKindEntry> = new Set(BUILTINS);

function tileKind(id: TileKind, label: string): PaintKindEntry {
  return {
    id,
    label,
    family: patternFamily,
    seed: (color) => seedTile(id, color),
    colorOf: (paint) => (isTilePaint(paint) ? paint.color : undefined),
  };
}

/** A tile paint seeded from a color. `units: 'bounds'` anchors the tile to the
 *  node's box, so the texture travels with the shape. */
export function seedTile(kind: TileKind, color: string): TilePaint {
  // `chunks` is a scatter over a ground rather than a line texture; without a
  // background it reads as loose specks on whatever sits beneath.
  return kind === 'chunks'
    ? { kind, color, bg: contrastingEnd(color), units: 'bounds' }
    : { kind, color, units: 'bounds' };
}

/** An image paint of a single pixel of `color`, repeated over the node's box: a picture to replace, made from the
 *  color it was switched from. */
function seedImage(color: string): ImagePatternPaint {
  const fill = color.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"><rect width="1" height="1" fill="${fill}"/></svg>`;
  return { kind: 'image', src: `data:image/svg+xml,${encodeURIComponent(svg)}`, units: 'bounds' };
}

function gradientKind(id: GradientKind, label: string, icon: IconRef): PaintKindEntry {
  return {
    id,
    label,
    icon,
    // `bounds` units make the seed independent of the node's actual size.
    seed: (color) => gradientForBounds(id, UNIT_BOX, twoStopRamp(color), 'bounds'),
    colorOf: (paint) => firstStop((paint as Partial<GradientPaint>).stops)?.color,
    stopsOf: (paint) => (paint as Partial<GradientPaint>).stops ?? [],
    fromStops: ({ stops, interpolate, hue }) => ({
      ...gradientForBounds(id, UNIT_BOX, placedStops(stops), 'bounds'), ...blendFields(interpolate, hue),
    }),
  };
}

/** How a ramp blends, less the fields it leaves out. */
function blendFields(interpolate: ColorRamp['interpolate'], hue: ColorRamp['hue']): Pick<ColorRamp, 'interpolate' | 'hue'> {
  return { ...(interpolate !== undefined ? { interpolate } : {}), ...(hue !== undefined ? { hue } : {}) };
}

/** The stop at the gradient's start: stop lists are drawn sorted, and stably, but need not be written so. Of
 *  several at the lowest offset, the first written pads the ramp before them, so it is the one at 0 unless they
 *  sit at 0 or below, where the last written is the one painted from there on. */
function firstStop(stops: readonly GradStop[] | undefined): GradStop | undefined {
  let first: GradStop | undefined;
  for (const stop of stops ?? []) {
    if (!first || stop.offset < first.offset || (stop.offset === first.offset && stop.offset <= 0)) first = stop;
  }
  return first;
}

const UNIT_BOX = { x: 0, y: 0, width: 1, height: 1 };

/** `color` to a contrasting end. */
function twoStopRamp(color: string): GradStop[] {
  return [{ offset: 0, color }, { offset: 1, color: contrastingEnd(color) }];
}

/** White reads against any hue; against white and the colors too light to tell from it, black does. */
function contrastingEnd(color: string): string {
  const rgba = tryParseColor(color);
  return rgba !== null && relativeLuminance(rgba[0], rgba[1], rgba[2]) > NEAR_WHITE ? '#000000ff' : '#ffffffff';
}

/** The relative luminance past which a color is too light for a white end to show: a contrast with white
 *  under 1.25. Pure yellow (0.93) is past it; cyan (0.79) and lighter grays than #e0e0e0 (0.75) are not. */
const NEAR_WHITE = 0.79;

const KINDS = createReflectable<PaintKindEntry>({ name: 'paint kinds' });

/** The live loaders each id has here, one token per declaration. A kind whose draw half alone is registered, or that
 *  only a renderer loader declares, has nothing to load into this registry. A reset replaces the sets, so a disposer
 *  held from before it removes its token from a set nothing reads. */
const LOADERS_HERE = new Map<string, Set<object>>();

/** Resolves with the entry for a kind that is loaded on first use. */
export type PaintKindLoader = () => Promise<PaintKindEntry>;

// A built-in kind heavy enough to keep off a consumer's bundle until a paint
// of it turns up. Importing the module statically still registers it at once.
const LAZY_BUILTINS: ReadonlyArray<readonly [string, PaintKindLoader]> = [
  ['mesh-gradient', async () => (await import('./meshKindLazy')).meshGradientKind],
];

/** Each id's place in the kind order: where it was first registered or declared with a loader, so a kind loaded on
 *  first use lands where it was declared rather than after whatever registered before it landed. */
const SLOTS = new Map<string, number>();

function claimSlot(id: string): void {
  if (!SLOTS.has(id)) SLOTS.set(id, SLOTS.size);
}

function seed(): void {
  for (const entry of BUILTINS) {
    claimSlot(entry.id);
    KINDS.push(entry.id, entry, { source: 'kit', fallback: true });
    registerPaintDrawKind(entry, { fallback: true });
  }
  for (const [id, load] of LAZY_BUILTINS) registerPaintKindLoader(id, load, { fallback: true });
}
seed();

/** Every registered paint kind, with the overrides each displaced. */
export const paintKindRegistry: Reflection<PaintKindEntry> = KINDS.reflection;

/** Register a paint kind. Returns a disposer that removes it. Re-registering an
 *  existing id is an override; disposing it uncovers whatever it displaced.
 *  `fallback` marks an engine default, which a later registration replaces
 *  without the development clash warning, and which goes beneath an override
 *  registered before it, so importing a module that registers a built-in late
 *  leaves an app's override live. */
export function registerPaintKind(entry: PaintKindEntry, options?: Pick<PushOptions, 'fallback'>): () => void {
  if ((entry.stopsOf === undefined) !== (entry.fromStops === undefined)) {
    const missing = entry.stopsOf === undefined ? 'stopsOf' : 'fromStops';
    throw new Error(
      `weasel registerPaintKind: kind "${entry.id}" is missing ${missing}. A ` +
      'gradient kind reads as a stop list and builds from one; supply both or neither.',
    );
  }
  claimSlot(entry.id);
  // The draw half goes on first and comes off first: it is the one that can
  // throw, and the editor's list fires its subscribers, who may read both.
  const dropDraw = registerPaintDrawKind(entry, options);
  const dropEntry = KINDS.push(entry.id, entry, options);
  return () => {
    dropDraw();
    dropEntry();
  };
}

/**
 * Declare a paint kind that is loaded the first time something looks it up
 * or lists the kinds, so its code stays out of the bundle until a paint of it
 * appears or an editor offers it — typically
 * `() => import('./myKind').then((m) => m.myKindEntry)`. It takes its place in
 * {@link listPaintKinds} here, where it is declared, not where it lands.
 *
 * Until it lands the kind is unregistered: the renderer draws nothing for its
 * paints, and every other reader treats it as unknown. Declaring the loader,
 * disposing it, and registering the kind each fire `paintKindRegistry`'s subscribers. Call `warmPaintKinds` to load ahead of
 * the first frame instead.
 *
 * A kind that is already registered never calls its loader. Declaring a
 * second loader for an id overrides the first, whether or not the first has
 * started or failed. The returned disposer removes this loader, uncovering
 * whatever it displaced, and the kind it registered.
 */
export function registerPaintKindLoader(id: string, load: PaintKindLoader, options?: Pick<PushOptions, 'fallback'>): () => void {
  claimSlot(id);
  const token = {};
  const live = LOADERS_HERE.get(id) ?? new Set<object>();
  LOADERS_HERE.set(id, live);
  live.add(token);
  const drop = registerPaintDrawKindLoader(id, load, {
    fallback: options?.fallback,
    register: (entry: PaintKindEntry) => registerPaintKind(entry, options),
    has: (kind) => KINDS.has(kind),
  });
  // A reader that met the kind unknown reads again, and this time starts the load.
  KINDS.bump();
  let done = false;
  return () => {
    if (done) return;
    done = true;
    live.delete(token);
    if (live.size === 0 && LOADERS_HERE.get(id) === live) LOADERS_HERE.delete(id);
    drop();
    KINDS.bump();
  };
}

/** The entry for `kind`, or `undefined`. A lookup that misses on a kind with
 *  a loader starts that load; see {@link registerPaintKindLoader}. */
export function getPaintKind(kind: string | undefined): PaintKindEntry | undefined {
  const id = kind ?? 'solid';
  const entry = KINDS.get(id);
  if (!entry && LOADERS_HERE.has(id)) void warmPaintKinds([id]).catch(() => {});
  return entry;
}

/** Every registered kind, built-ins first, each where it was first registered or declared with a loader. Listing
 *  starts the load of every kind declared with one, which joins the list when it lands. The same array until the
 *  registry changes. */
export function listPaintKinds(): readonly PaintKindEntry[] {
  for (const id of LOADERS_HERE.keys()) if (!KINDS.has(id)) void warmPaintKinds([id]).catch(() => {});
  const all = allKinds();
  if (all !== orderedFrom) {
    orderedFrom = all;
    ordered = Object.freeze([...all].sort((a, b) => slotOf(a.id) - slotOf(b.id)));
  }
  return ordered;
}
const allKinds = createValuesReader(KINDS.reflection);
let orderedFrom: readonly PaintKindEntry[] | undefined;
let ordered: readonly PaintKindEntry[] = [];

function slotOf(id: string): number {
  return SLOTS.get(id) ?? Number.MAX_SAFE_INTEGER;
}

/** Every registered gradient kind — the ones that read as and build from a
 *  stop list — in {@link listPaintKinds}' order. The same array until the registry
 *  changes. */
export function listGradientKinds(): readonly PaintKindEntry[] {
  const all = listPaintKinds();
  if (all !== gradientsFrom) {
    gradientsFrom = all;
    gradients = Object.freeze(all.filter((entry) => entry.stopsOf && entry.fromStops));
  }
  return gradients;
}
let gradientsFrom: readonly PaintKindEntry[] | undefined;
let gradients: readonly PaintKindEntry[] = [];

/**
 * `paint` retargeted to gradient kind `kind`, or `undefined` when either side
 * is not a gradient kind.
 *
 * Between two of the built-in stop gradients this is `withGradientKind`, which
 * carries the geometry. Any other pair, an override of a built-in included,
 * goes through the stop list — `stopsOf` on the way out, `fromStops` on the
 * way in, handed the ramp whole — keeping `interpolate`, `hue`, and `opacity`.
 * Lossy wherever the kinds hold different information.
 */
export function withPaintKind(paint: Paint, kind: PaintKind): Paint | undefined {
  const from = paintKindOf(paint);
  const to = getPaintKind(kind);
  if (!from?.stopsOf || !to?.fromStops) return undefined;
  if (from.id === to.id) return paint;
  if (BUILTIN_ENTRIES.has(from) && BUILTIN_ENTRIES.has(to) && isGradientPaint(paint) && isGradientPaint({ kind } as Paint)) {
    return withGradientKind(paint, kind as GradientKind);
  }
  const { interpolate, hue, opacity } = paint as Partial<GradientPaint>;
  return {
    ...to.fromStops({ stops: from.stopsOf(paint), ...blendFields(interpolate, hue) }),
    ...blendFields(interpolate, hue),
    ...(opacity !== undefined ? { opacity } : {}),
  } as Paint;
}

/** The registry entry for a paint, or `undefined` when its kind is unknown. */
export function paintKindOf(paint: Paint): PaintKindEntry | undefined {
  return getPaintKind(paint.kind ?? 'solid');
}

/** @internal Back to the built-ins alone, once the renderer's half is reset too; tests reach it
 *  through `_resetPaintKindsForTests` in `@weasel-js/paint-kinds/test-seams`. */
export function _reseedPaintKinds(): void {
  KINDS.clear();
  LOADERS_HERE.clear();
  SLOTS.clear();
  seed();
}
