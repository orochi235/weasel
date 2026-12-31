/**
 * The kit's built-in shape kinds — one table, every other spelling derived.
 *
 * This module imports nothing through the package barrel at runtime on purpose:
 * anything barrel-reachable that needs these lists at module-evaluation time
 * must not route through it.
 */

import { getOwn } from '@weasel-js/registry';
import type { CoreIconName } from '../icons.gen';

/** What the kit knows about one built-in shape kind. */
export interface ShapeKindDescriptor {
  /** Mounted as a built-in shape tool by editing's `shapeToolKitPreset`, and so a
   *  member of `BuiltinShapeToolId` / `KIT_SHAPE_KINDS`. `image` is false:
   *  `useImageTool` needs a `src` and can't be auto-mounted. So are `pen` and
   *  `pencil`, whose tools `@weasel-js/path-tools` ships. */
  readonly tool: boolean;
  /** `insertAction` emits an `insertPreview` overlay for this kind, and the
   *  dispatcher overlay layer knows how to draw it. Kinds without one still
   *  commit; they just have no live drag preview. */
  readonly insertPreview: boolean;
  /** The tool family a kind with a tool belongs to: which built-in tool set
   *  names it, and so which palette group it sits in. */
  readonly family?: 'shape' | 'select';
  /** The core glyph for a kind with no auto-mounted tool, whose tool's
   *  `presentation.icon` therefore can't be read off a mounted canvas: `image`, and the pen and
   *  pencil, whose tools are `@weasel-js/path-tools`'. A kind
   *  with `tool: true` takes its icon from its tool. */
  readonly icon?: CoreIconName;
}

/**
 * Declaration order is the enumeration order of every derived list —
 * `KIT_SHAPE_KINDS` and through it `KIT_TOOL_IDS`, and `NODE_SHAPE_KINDS` and
 * through it `defaultNodeRouting` / `defaultNodeProperties`.
 */
export const SHAPE_KINDS = {
  rect: { tool: true, insertPreview: true, family: 'shape' },
  ellipse: { tool: true, insertPreview: true, family: 'shape' },
  line: { tool: true, insertPreview: true, family: 'shape' },
  polygon: { tool: true, insertPreview: true, family: 'shape' },
  star: { tool: true, insertPreview: true, family: 'shape' },
  pen: { tool: false, insertPreview: false, icon: 'pen' },
  pencil: { tool: false, insertPreview: true, icon: 'pencil' },
  lasso: { tool: true, insertPreview: false, family: 'select' },
  image: { tool: false, insertPreview: true, icon: 'image' },
} as const satisfies Record<string, ShapeKindDescriptor>;

/** Every kind in the table, tool or not. */
export type ShapeKind = keyof typeof SHAPE_KINDS;

/** The boolean fields of a shape-kind descriptor. */
export type ShapeKindFlag = {
  [K in keyof ShapeKindDescriptor]-?: ShapeKindDescriptor[K] extends boolean ? K : never;
}[keyof ShapeKindDescriptor];

/** The keys of a shape-kind table whose descriptor can set `F` to `true`. */
export type ShapeKindsWhere<T, F extends ShapeKindFlag> = F extends keyof ShapeKindDescriptor ? {
  [K in keyof T]-?: K extends string | number
    ? F extends keyof T[K] ? true extends T[K][F] ? `${K}` : never : never
    : never;
}[keyof T] : never;

/** Built-in shape tool ids, the tools editing's `shapeToolKitPreset` mounts. */
export type BuiltinShapeToolId = ShapeKindsWhere<typeof SHAPE_KINDS, 'tool'>;

/** The insert kinds the kit's dispatcher overlay layer draws a shape of its own for.
 *  A consumer-defined kind falls outside it and previews as the outline of its box. */
export type KitInsertShape = ShapeKindsWhere<typeof SHAPE_KINDS, 'insertPreview'>;

const flagReaders = {
  tool: (descriptor: ShapeKindDescriptor) => descriptor.tool,
  insertPreview: (descriptor: ShapeKindDescriptor) => descriptor.insertPreview,
} satisfies Record<ShapeKindFlag, (descriptor: ShapeKindDescriptor) => boolean>;

/** Kinds in `table` whose descriptor sets `field` to `true`, in key order. */
export function shapeKindsWhere<T extends Record<string, ShapeKindDescriptor>, F extends ShapeKindFlag>(
  table: T,
  field: F,
): ShapeKindsWhere<T, F>[] {
  const readFlag = getOwn(flagReaders, field);
  return Object.keys(table).filter((kind): kind is ShapeKindsWhere<T, F> =>
    readFlag?.(getOwn<ShapeKindDescriptor>(table, kind)!) === true);
}

/** The descriptor for `kind`, or `undefined` for a kind the kit doesn't ship.
 *  The one accessor: ask it rather than testing membership of a derived list. */
export function shapeKindInfo(kind: string): ShapeKindDescriptor | undefined {
  return getOwn(SHAPE_KINDS as Record<string, ShapeKindDescriptor>, kind);
}

/** Runtime, iterable list of the shape-tool ids in `BuiltinShapeToolId`. */
export const KIT_SHAPE_KINDS: readonly BuiltinShapeToolId[] =
  shapeKindsWhere(SHAPE_KINDS, 'tool');

/** The kinds nodes are made of, in declaration order: every kind but a selection tool's, which makes no node.
 *  What `defaultNodeRouting` and `defaultNodeProperties` cover. */
export const NODE_SHAPE_KINDS: readonly ShapeKind[] = (Object.keys(SHAPE_KINDS) as ShapeKind[])
  .filter((k) => (SHAPE_KINDS as Record<string, ShapeKindDescriptor>)[k]!.family !== 'select');

/** The shape-tool ids of one family, in declaration order. */
export function kitShapeKindsOf(family: NonNullable<ShapeKindDescriptor['family']>): BuiltinShapeToolId[] {
  return KIT_SHAPE_KINDS.filter((k) => (SHAPE_KINDS as Record<string, ShapeKindDescriptor>)[k]!.family === family);
}
