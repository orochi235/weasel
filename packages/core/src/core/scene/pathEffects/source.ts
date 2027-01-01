/**
 * A path effect's source, as the effect reads it: the outline its node is
 * drawn with, and the fill and stroke that outline is painted in. Both belong
 * to the node's painter, so the reader is handed to
 * `createPathEffectDerivations` by the layer that owns the painters.
 */
import type { Path } from '@weasel-js/geom';
import type { Fill, Stroke } from '@weasel-js/paint';
import type { DerivedPart } from '../derived/derivedParts';
import type { DerivedDep } from '../types';

/** Options every path effect may take. */
export interface PathEffectOptions {
  /** Its sources are hidden while it shows them. */
  hideSources?: boolean;
  /**
   * With `hideSources`, the ids of the sources that were hidden already when
   * it took them: it leaves them hidden when it goes, and takes none of them
   * with it. Absent, it hid them all. An id it no longer reads counts for
   * nothing. An effect saved before 2026-12-31 may hold positions in its
   * sources here; `foundHiddenIn` reads both.
   */
  foundHidden?: readonly string[];
}

/** One rigid piece an effect lays along a path, in its own frame: x from 0 at its leading edge to `length`, y down,
 *  its anchor line (a glyph's baseline) at y = 0. */
export interface EffectItem {
  /** How much of the path it takes. */
  length: number;
  /** Height above the anchor line of the line it centers on — a glyph's x-height middle. */
  middle: number;
  /** What it paints; empty for a piece that only takes room, such as a space. */
  parts: readonly DerivedPart[];
  /** Rules it carries across its stretch — a text decoration cut to one cluster. A band that runs to the item's end
   *  joins one alike in paint and depth that starts the next item, so the effect draws them as one ribbon bent along
   *  the path rather than as rigid pieces. */
  bands?: readonly EffectBand[];
}

/** A rule across part of an item, in the item's frame. */
export interface EffectBand {
  /** Its ends along the item, 0..`length`. */
  x0: number;
  x1: number;
  /** Its top and bottom edges, y down from the anchor line. */
  y0: number;
  y1: number;
  fill: Fill | null;
  stroke: Stroke | null;
}

/** A source shape. */
export interface EffectSource {
  /** Its outline where it is drawn, or null for an item-only source. */
  world: Path | null;
  /**
   * The same outline before its pose turns it, with the turn: what lets a
   * tween interpolate rotation as a rotation rather than squash a turned
   * shape through its neighbors. A pose's `transform` (a stretch or skew) is
   * part of the unturned outline. Absent where the outline comes from
   * somewhere other than the pose — an override's path, a derivation.
   */
  framed?: { path: Path; cx: number; cy: number; rotation: number };
  /** The paint it shows, resolved as its painter resolves it, so `null` is
   *  a real "none". */
  fill: Fill | null;
  stroke: Stroke | null;
  /** The painted pieces it shows, where it shows more than one paint, as a
   *  tween or another effect does: each with its paint resolved as its
   *  painter resolves it. `world` is their outline joined, and `fill` and
   *  `stroke` the node's own. An effect that paints in its source's paint
   *  works on these. */
  parts?: readonly DerivedPart[];
  /** The pieces it lays one by one along a path — a text node's grapheme
   *  clusters. Called only by an effect that lays items. */
  items?: () => readonly EffectItem[];
}

/** Reads one dependency as a source; `null` when it has neither an outline nor an item provider. */
export type EffectSourceReader = (dep: DerivedDep<unknown>) => EffectSource | null;
