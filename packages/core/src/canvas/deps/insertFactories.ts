/** What builds a node for an `insert` of a kind: the contract between the tools that insert, the canvas's
 *  `insertNodeFactories` and presets' traits, and the `insert` dep that mints the node. */
import type { DepRegistry } from '@weasel-js/routing/react';
import type { InsertExtras } from 'interactions/actions/depTypes/depSchema';
import type { InsertExtrasByKind, KitInsertExtrasByKind } from 'interactions/actions/depTypes/insertDeps';
import type { SceneBatchOptions } from 'core/scene/undoRecording/recorder';
import { transformPath, type Rect } from '@weasel-js/geom';
import { planeMatrix, toPlane, type PlaneMap } from 'core/viewport/parallax';

/**
 * Consumer-supplied node factory for one insert `kind`. Given the drag AABB
 * and the tool's `extras`, returns the node's `data` (in the consumer's own
 * data shape) plus an optional `pose` override — the dep supplies id, layer,
 * and the undoable insert op. Return `null` to reject the insert.
 *
 * Bounds and known kit geometry are in the destination plane. Custom extras are passed as authored;
 * use `across`, when present, to map custom geometry into that plane.
 *
 * A factory registered for a kit kind (`rect`, `line`, …) fully replaces the
 * kit's default `{ path, fill }` factory for that kind; a factory for a novel
 * kind adds support the kit doesn't ship (`@weasel-js/text-tools`' `text`). The paint of a kit
 * shape comes from the insert's `extras.style`: its tool's style options. See
 * `SceneCanvas`'s `insertNodeFactories` prop. It is also asked on every frame
 * of an insert's drag, inserting nothing, so a preview can show where the
 * scene's quantize rule lands the node: it must not count or mint anything.
 */
export type InsertNodeFactory<E extends InsertExtras = InsertExtras> = (
  bounds: Rect,
  extras: E,
  across?: PlaneMap,
) => InsertedNode | null;

/** What an {@link InsertNodeFactory} builds: the node's `data`, an optional `pose`, and what its commit does
 *  beyond inserting it. */
export interface InsertedNode {
  data: unknown;
  pose?: unknown;
  /** Options for the batch the commit applies, given the minted id: a node made to be filled in right away, an
   *  empty text box, opens a run its first edit joins, so one undo takes both. */
  batch?: (id: string) => SceneBatchOptions;
  /** Runs once the commit has applied, with the canvas's deps: to open the new node for editing, say. */
  inserted?: (id: string, deps: Pick<DepRegistry, 'get'>) => void;
}

/** The data a group factory gives the new container. */
export interface InsertedGroup {
  data: unknown;
  pose?: never;
  batch?: never;
  inserted?: never;
}

/** The kinds the kit's tools insert with extras of their own shape. */
export type KitInsertKind = keyof KitInsertExtrasByKind;

export type { InsertExtrasByKind, KitInsertExtrasByKind };

/** Factories registered by insert kind, each receiving the extras declared for that kind. */
export type InsertNodeFactories = {
  [K in keyof InsertExtrasByKind]?: InsertExtrasByKind[K] extends InsertExtras & { kind: K }
    ? K extends 'group' ? (bounds: Rect, extras: InsertExtrasByKind[K]) => InsertedGroup
      : InsertNodeFactory<InsertExtrasByKind[K]>
    : never;
};

/** Carries geometry known to the kit into the factory's destination plane. */
export function insertExtrasInPlane(extras: InsertExtras, across: PlaneMap): InsertExtras {
  const point = <P extends { x: number; y: number }>(p: P): P => ({ ...p, ...toPlane(across, p) });
  const radialScale = Math.min(Math.abs(across.scale.x), Math.abs(across.scale.y));
  switch (extras.kind) {
    case 'line': return { ...extras, a: point(extras.a), b: point(extras.b) };
    case 'polygon': return {
      ...extras,
      ...(extras.center && { center: point(extras.center) }),
      ...(extras.radius !== undefined && { radius: extras.radius * radialScale }),
    };
    case 'star': return {
      ...extras,
      ...(extras.center && { center: point(extras.center) }),
      ...(extras.outerRadius !== undefined && { outerRadius: extras.outerRadius * radialScale }),
    };
    case 'pencil': return { ...extras, samples: extras.samples.map(point) };
    case 'path': return { ...extras, path: transformPath(extras.path, planeMatrix(across)) as typeof extras.path };
    default: return extras;
  }
}
