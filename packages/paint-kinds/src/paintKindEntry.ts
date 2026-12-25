import type { ComponentType } from 'react';
import type { IconSpec } from '@weasel-js/icons';
import type { ColorRamp, Paint, GradStop, TileKind } from '@weasel-js/paint';
import type { PaintDrawKind } from '@weasel-js/renderer';

/**
 * `Paint`'s discriminant, open on the string the way `ChromeId` is: the
 * kinds the kit ships, plus whatever a consumer registers.
 */
export type PaintKind =
  | 'solid' | 'linear-gradient' | 'radial-gradient' | 'conic-gradient'
  | TileKind | 'image' | 'texture'
  | (string & {});

/**
 * A set of kinds an editor offers as one choice. Kinds sharing a family show
 * as a single segment in a kind bar, named by the family, and the member is
 * picked inside that segment's body. The built-in tiles, `image` and `texture` are the
 * `patternFamily`.
 */
export interface PaintKindFamily {
  id: string;
  label: string;
  /** Glyph for the family's segment. */
  icon?: IconSpec;
}

/** What a registered kind's editor renders. `PaintInput` and `GradientEditor`
 *  in `@weasel-js/ui` mount it, and draw a gradient kind's blend-space switch
 *  beneath it. */
export interface PaintKindEditorProps {
  value: Paint;
  /** Identity of the paint being edited. When it changes, an edit begun on the previous owner's paint ends there,
   *  canceled, rather than carrying on into the next one's. */
  owner?: unknown;
  onInput?(next: Paint): void;
  onChange(next: Paint): void;
  /** An edit was abandoned, after `onInput` got its starting paint back. */
  onCancel?(): void;
}

/**
 * One paint kind: the renderer's draw slots, plus what an editor and a
 * serializer read ({@link PaintEditorSlots}) and, for a gradient, its stop
 * list ({@link PaintStopConversions}).
 */
export type PaintKindEntry = PaintDrawKind & PaintEditorSlots & PaintStopConversions;

/**
 * How a kind reads as a stop list and is built from a ramp, both or neither.
 * Carrying them is what makes a kind a gradient: `listGradientKinds` returns
 * the kinds that do, and `withPaintKind` converts between any two of them
 * through the list.
 */
export type PaintStopConversions =
  | {
    /** The stop list this paint reads as. */
    stopsOf(paint: Paint): GradStop[];
    /** A paint of this kind that reads as `ramp`, in `bounds` units. A ramp's
     *  stops may be bare colors: `placedStops` gives each its offset. */
    fromStops(ramp: ColorRamp): Paint;
  }
  | { stopsOf?: undefined; fromStops?: undefined };

/**
 * What an editor and a serializer read of a paint kind. `seed`, `label`, and
 * `colorOf` are the editor's slots and every kind has them. The rest are
 * optional because a kind may not need them.
 */
export interface PaintEditorSlots {
  label: string;
  /** Glyph naming this kind in an editor's kind bar. A kind without one is
   *  named by its `label`. */
  icon?: IconSpec;
  /** The family this kind is offered under; see {@link PaintKindFamily}. A
   *  kind without one is its own segment. */
  family?: PaintKindFamily;
  /** A paint of this kind seeded from a color — what an editor writes when a
   *  consumer switches a solid to this kind. */
  seed(fromColor: string): Paint;
  /** The single color this paint shows, or `undefined` when it has none. */
  colorOf(paint: Paint): string | undefined;
  /** Editor slot. */
  Editor?: ComponentType<PaintKindEditorProps>;
  /**
   * The `<defs>` entry backing a `url(#id)` reference.
   *
   * SVG has paint servers for two gradients and a pattern and nothing else, so
   * a kind beyond those has no element to target: write a foreign-namespaced
   * one under the `wzl:` prefix `@weasel-js/svg` declares on the root whenever
   * a document holds such a paint. That package emits the fallback color
   * beside the reference on its own, from `colorOf`.
   */
  toSvg?(id: string, fill: Paint): string;
}

/**
 * A consumer's own paint, typed as a `Paint`.
 *
 * `Paint` stays a closed union: opening its discriminant would widen every
 * built-in member and break the narrowing the kit's own branches depend on.
 * A registered kind declares its own interface instead and passes it through
 * here — the kit reads only `kind` and hands the whole object back to that
 * kind's slots.
 */
export function asPaint<T extends { kind: string }>(paint: T): Paint {
  return paint as unknown as Paint;
}
