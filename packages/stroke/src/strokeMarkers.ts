/**
 * The stroke-marker registry — arrowheads and other line terminators.
 *
 * Keyed by string, because a key is what sits in `stroke.markerEnd`. That is
 * the difference from `registerNodeShape`, which resolves by first-matching
 * predicate; its `id` names the painter and must be unique, but never selects it.
 *
 * A built-in's SVG slot lives in `@weasel-js/svg` and cannot be imported here
 * without inverting a package dependency, so an entry carries `toSvg` for that
 * package to consume — the same split `PaintKindEntry` uses.
 */

import type { MarkerDrawing, MarkerKey, MarkerPaint, MarkerRef, Paint, Stroke } from '@weasel-js/paint';
import { pathFromD, worldCoords, type Path } from '@weasel-js/geom';
import { createPart, createReflectable, type Reflection } from '@weasel-js/registry';
import { BUILTIN_MARKERS } from './strokeMarkerShapes';

/** What an entry's `path` is given. Entries that ignore it may return a
 *  constant path. */
export interface MarkerCtx {
  /** One geometry unit, in the same world units the ribbon is tessellated in.
   *  Defaults to the resolved stroke width. */
  readonly size: number;
  /** The stroke this marker belongs to, already width-resolved. */
  readonly stroke: Stroke;
  /** How far a curve may stray from its flattening, in the units of `size`.
   *  Absent, the kit's default flatten tolerance. */
  readonly tolerance?: number;
}

/** A stroke-marker registry entry: a terminator's geometry, paint and inset. */
export interface MarkerEntry {
  /** `'kit:'`-free for built-ins so the key matches the SVG attribute value;
   *  consumers should prefix (`'app-my-head'`). A key becomes the `id` of the
   *  emitted `<marker>` def, so it must be a valid XML name — no colons. */
  id: MarkerKey;
  /** Geometry with its anchor at the origin, pointing +X, in units of
   *  `ctx.size`. An arbitrary anchor is expressed by where the geometry is
   *  drawn, which is why there is no `refX`/`refY`. */
  path(ctx: MarkerCtx): Path;
  /** Default `'line'`. */
  fill?: MarkerPaint;
  /** Outline width is in the same units as `path`. `false` (the default)
   *  means no outline. */
  outline?: { width: number; paint?: MarkerPaint } | false;
  /** How far back along the line the stroke stops, in units of `ctx.size`.
   *  Default 0. A property of the shape, not a setting on the stroke: an open
   *  V needs 0 or its arms stop meeting the line. */
  inset?: number;
  /** `'auto'` (default) follows the line; a number is a fixed angle in
   *  radians, ignoring the line — SVG's `orient="<angle>"`. A start or end
   *  head with an inset keeps its back on the line's cut and turns about it,
   *  so its anchor sits `inset` from the cut along the fixed angle. */
  orient?: 'auto' | number;
  /** The stroke fields `path` reads besides `ctx.size` — `[]` for a shape
   *  drawn from size alone. Declared, a head is reused across stroke objects
   *  whose listed fields are equal; omitted, only across frames that pass the
   *  same stroke object, since `path` might read any of it. */
  reads?: readonly (keyof Stroke)[];
  /** Emits the `<marker>` def. Consumed by `@weasel-js/svg`. `entry` is this one, its paints at the opacity of the
   *  reference being written. */
  toSvg?(id: string, entry: MarkerEntry): string;
}

const MARKERS = createReflectable<MarkerEntry>({ name: 'stroke markers' });

function seedBuiltins(): void {
  for (const entry of BUILTIN_MARKERS) MARKERS.push(entry.id, entry, { source: 'kit', fallback: true });
}
seedBuiltins();

/** Every registered marker, with the overrides each displaced. */
export const markerRegistry: Reflection<MarkerEntry> = MARKERS.reflection;

/** Bumped whenever the registered set changes, for caches of marker geometry. */
export function markerGeneration(): number {
  return MARKERS.getVersion();
}

/** Register a marker. Returns a disposer. Re-registering an existing id is an
 *  override; disposing it uncovers whatever it displaced rather than deleting the key. */
export function registerMarker(entry: MarkerEntry): () => void {
  return MARKERS.push(entry.id, entry);
}

/** The entry for `key`, or `undefined`. */
export function getMarker(key: string | undefined): MarkerEntry | undefined {
  return key === undefined ? undefined : MARKERS.get(key);
}

/** Each drawing's entry, kept as long as the drawing is. */
const drawnEntries = createPart<MarkerDrawing, Map<MarkerKey, MarkerEntry>>(() => new Map());

/** The entry that draws `drawing`, named `key`. The same one for as long as the drawing lives. */
export function markerFromDrawing(key: MarkerKey, drawing: MarkerDrawing): MarkerEntry {
  const byKey = drawnEntries(drawing);
  let entry = byKey.get(key);
  if (entry === undefined) byKey.set(key, (entry = drawnEntry(key, drawing)));
  return entry;
}

function drawnEntry(id: MarkerKey, { d, fillRule = 'nonzero', fill, outline, inset, orient }: MarkerDrawing): MarkerEntry {
  const readUnit = () => {
    const path = pathFromD(d);
    return { commands: path.commands, coords: worldCoords(path) };
  };
  let unit: ReturnType<typeof readUnit> | undefined;
  return {
    id,
    reads: [],
    path: ({ size }) => {
      const { commands, coords } = (unit ??= readUnit());
      const scaled = new Float32Array(coords.length);
      for (let i = 0; i < coords.length; i++) scaled[i] = coords[i] * size;
      return { kind: 'polygon', commands, coords: scaled, fillRule, openFill: 'close' };
    },
    ...(fill !== undefined ? { fill } : {}),
    ...(outline !== undefined ? { outline } : {}),
    ...(inset !== undefined ? { inset } : {}),
    ...(orient !== undefined ? { orient } : {}),
  };
}

/** A marker paint that is its own, and not the line's. */
const ownPaint = (paint: MarkerPaint | undefined): Paint | undefined => (typeof paint === 'object' ? paint : undefined);

/** How many opacities of one entry are kept, as an animated fade gives it a new one each frame. */
const MAX_FADES = 32;
const fadedEntries = createPart<MarkerEntry, Map<number, MarkerEntry>>(() => new Map());

/** `entry` with each paint of its own at `opacity` times the opacity it has; itself where it has none. */
function fadedEntry(entry: MarkerEntry, opacity: number): MarkerEntry {
  const fill = ownPaint(entry.fill), line = entry.outline ? ownPaint(entry.outline.paint) : undefined;
  if (opacity === 1 || (!fill && !line)) return entry;
  const fades = fadedEntries(entry);
  const known = fades.get(opacity);
  if (known) return known;
  const faded = (paint: Paint): Paint => ({ ...paint, opacity: (paint.opacity ?? 1) * opacity });
  const out: MarkerEntry = {
    ...entry,
    path: (ctx) => entry.path(ctx),
    ...(entry.toSvg ? { toSvg: (id: string, as: MarkerEntry) => entry.toSvg!(id, as) } : {}),
    ...(fill ? { fill: faded(fill) } : {}),
    ...(line && entry.outline ? { outline: { ...entry.outline, paint: faded(line) } } : {}),
  };
  if (fades.size >= MAX_FADES) fades.clear();
  fades.set(opacity, out);
  return out;
}

/** What `ref` draws: its own drawing where it carries one, else the entry registered under its key, or
 *  `undefined` for neither. Its paints are at the reference's `opacity`. */
export function markerOf(ref: MarkerRef | undefined): MarkerEntry | undefined {
  if (ref === undefined) return undefined;
  if (typeof ref === 'string') return MARKERS.get(ref);
  const entry = ref.drawing === undefined ? MARKERS.get(ref.key) : markerFromDrawing(ref.key, ref.drawing);
  return entry && ref.opacity !== undefined ? fadedEntry(entry, ref.opacity) : entry;
}

/** Every registered marker, built-ins first, in registration order. */
export function listMarkers(): readonly MarkerEntry[] {
  return MARKERS.entries().map((e) => e.value);
}

/** Test helper. Do not call from product code. */
export function _resetMarkersForTests(): void {
  MARKERS.clear();
  seedBuiltins();
}
