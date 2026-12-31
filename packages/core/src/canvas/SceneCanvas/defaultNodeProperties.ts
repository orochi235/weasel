import { getOwn } from '@weasel-js/registry';
import { prefUnit, type PrefBoundAt, type PrefBooleanEncoding, type PrefEnum, type PrefEnumEncoding, type PrefLeaf, type PrefObject, type PrefNumberUnit, type PrefSection } from '@weasel-js/prefs-schema';
import { inferredNodeRouting } from './defaultNodeRouting';
import { NODE_SHAPE_KINDS } from 'core/shapeKinds';
import { listMarkers, markerGeneration } from '@weasel-js/stroke';
import { dashForStrokeStyle, strokeDashStyleOf } from '@weasel-js/paint';
import type { NodePropertiesEntry } from 'core/scene/nodeState/NodeProperties';
import { minSizeOf, type MinSize } from 'core/scene/posing/minSize';
import { ANGLE_RADIANS, decimal } from '@weasel-js/quantity';
import { poseLinearOf } from '@weasel-js/geom';
import { settleShapeGenerator } from 'domains/paths/shapeGenerator';
import { SHAPE_GENERATOR_SECTIONS } from './shapeGeneratorProperties';
import { icon } from '../../icons.gen';
import type { IconRef } from '@weasel-js/icons';

/** Radians-stored / degrees-shown conversion for `pose.rotation` leaves.
 *  Display rounds to 0.1° so a canonical radian value doesn't render as
 *  a 15-digit float. */
export const rotationDegreesUnit: PrefNumberUnit = prefUnit(ANGLE_RADIANS, 'deg', {
  places: 1,
  suffix: '°',
});

/** How a typed number reads. The stored value keeps every digit a drag or a scale gave it. */
const TWO_PLACES = decimal({ maxPlaces: 2, grouping: false });

/** `Stroke.width` off a partly-typed stroke object, or `undefined`. */
function strokeWidthOf(stroke: Record<string, unknown> | undefined): number | { px: number } | undefined {
  const w = stroke?.width;
  if (typeof w === 'number') return w;
  if (typeof w === 'object' && w !== null && typeof (w as { px?: unknown }).px === 'number') {
    return w as { px: number };
  }
  return undefined;
}

/** `Stroke.dash` — a stored array of lengths — read and written as a named
 *  style. The presets are multiples of the sibling `width`, which is why the
 *  encoding is handed the whole stroke rather than the field. */
const strokeDashEncoding: PrefEnumEncoding = {
  read: (dash, stroke) =>
    stroke === undefined
      ? undefined
      : strokeDashStyleOf(Array.isArray(dash) ? (dash as number[]) : undefined, strokeWidthOf(stroke)),
  write: (style, stroke) =>
    style === 'dashed' || style === 'dotted'
      ? dashForStrokeStyle(style, strokeWidthOf(stroke))
      // `solid` is stored as no dash at all. `custom` is reportable, not
      // authorable: it names an imported array, and the array it names is the
      // one already stored.
      : style === 'solid'
        ? undefined
        : stroke?.dash,
};

/** A width written to a dashed or dotted stroke carries its dash along, so the style holds: the dash is stored as
 *  lengths, made from the width the style was chosen at. A dash written in the same edit, or a custom one, stays. */
function settleStrokeDash<N extends { pose: unknown; data: unknown }>(next: N, prev: N): N {
  const strokeOf = (data: unknown): Record<string, unknown> | undefined => {
    const stroke = typeof data === 'object' && data !== null ? (data as { stroke?: unknown }).stroke : undefined;
    return typeof stroke === 'object' && stroke !== null ? stroke as Record<string, unknown> : undefined;
  };
  const was = strokeOf(prev.data);
  const now = strokeOf(next.data);
  if (!was || !now || now.dash !== was.dash) return next;
  const from = strokeWidthOf(was);
  const to = strokeWidthOf(now);
  if (from === to || (typeof from === 'object' && typeof to === 'object' && from.px === to.px)) return next;
  const style = strokeDashStyleOf(Array.isArray(was.dash) ? (was.dash as number[]) : undefined, from);
  if (style !== 'dashed' && style !== 'dotted') return next;
  return { ...next, data: { ...(next.data as object), stroke: { ...now, dash: dashForStrokeStyle(style, to) } } };
}

type MarkerField = 'markerStart' | 'markerMid' | 'markerEnd';

/** The option a marker no registry holds reads as: no key is spelled with a space. */
const DRAWN_MARKER = ' drawn';

/** `Stroke.markerStart` / `markerMid` / `markerEnd` — a `MarkerRef` — read and
 *  written as its key, with the empty string standing for no marker and
 *  `DRAWN_MARKER` for one that carries its own drawing. A marker held with a
 *  `size` or an `opacity` keeps it when another key is chosen. */
function markerEncoding(field: MarkerField): PrefEnumEncoding {
  return {
    read: (ref) => {
      if (typeof ref === 'string') return ref;
      if (ref && typeof ref === 'object' && 'drawing' in ref && ref.drawing) return DRAWN_MARKER;
      if (ref && typeof ref === 'object' && 'key' in ref) return String((ref as { key: string }).key);
      return '';
    },
    write: (value, stroke) => {
      if (value === '') return undefined;
      const held = stroke?.[field];
      if (value === DRAWN_MARKER) return held;
      const { size, opacity } = (held && typeof held === 'object' ? held : {}) as { size?: unknown; opacity?: unknown };
      if (size === undefined && opacity === undefined) return value;
      return { key: value, ...(size === undefined ? {} : { size }), ...(opacity === undefined ? {} : { opacity }) };
    },
  };
}

const DEFAULT_NIB = { angle: Math.PI / 6, ratio: 0.25 };

/** `Stroke.nib` as a flag: on keeps the nib held, or starts a default one,
 *  and off removes it. */
const nibEncoding: PrefBooleanEncoding = {
  read: (stored) => stored != null && typeof stored === 'object',
  write: (on, stroke) => (on ? (stroke?.nib ?? DEFAULT_NIB) : undefined),
};

/** `pose.transform` as a flag: on while the pose carries a skew or a per-axis
 *  scale, and off removes it. On keeps the one held, since a flag cannot
 *  author a matrix. */
const transformEncoding: PrefBooleanEncoding = {
  read: (stored) => poseLinearOf({ transform: stored }) !== null,
  write: (on, pose) => (on ? pose?.transform : undefined),
};

type MarkerOptions = PrefEnum['options'];

/** The glyph of each built-in marker. A marker a consumer registers has none, and its option reads as text. */
const MARKER_ICONS: Readonly<Record<string, IconRef>> = {
  arrow: icon('markerArrow'),
  'arrow-open': icon('markerArrowOpen'),
  'arrow-concave': icon('markerArrowConcave'),
  'triangle-hollow': icon('markerTriangleHollow'),
  diamond: icon('markerDiamond'),
  'diamond-hollow': icon('markerDiamondHollow'),
  circle: icon('markerCircle'),
  square: icon('markerSquare'),
  bar: icon('markerBar'),
  dot: icon('markerDot'),
  'crow-one': icon('markerCrowOne'),
  'crow-many': icon('markerCrowMany'),
  'crow-zero-one': icon('markerCrowZeroOne'),
  'crow-one-many': icon('markerCrowOneMany'),
  'crow-zero-many': icon('markerCrowZeroMany'),
};
let markerOptionsCache: { generation: number; options: MarkerOptions } | undefined;

/** A `select` rather than a `toggle`: nine options will not fit a segmented
 *  strip. One array per state of the registry, so a reader comparing
 *  references sees a change only when the set changed. */
function markerOptions(): MarkerOptions {
  const generation = markerGeneration();
  if (markerOptionsCache?.generation !== generation) {
    markerOptionsCache = {
      generation,
      options: [
        { value: '', label: 'None', icon: icon('markerNone') },
        ...listMarkers().map((m) => ({ value: m.id, label: m.id, icon: getOwn(MARKER_ICONS, m.id) })),
        // Shown for a head the stroke carries itself, and never chosen: there is nothing to draw it from.
        { value: DRAWN_MARKER, label: 'Custom', disabled: true },
      ],
    };
  }
  return markerOptionsCache.options;
}

// An accessor: these schemas are built at module load, before a consumer can
// have registered a marker, so the list is read from the registry when asked.
function markerLeaf(field: MarkerField, leaf: Omit<PrefEnum, 'kind' | 'options' | 'default' | 'control' | 'encoding' | 'clearable'>): PrefEnum {
  return {
    kind: 'enum', default: '', control: 'select', encoding: markerEncoding(field), ...leaf,
    get options() { return markerOptions(); },
  };
}

/** `data.fill` is a whole `Fill`, so it is an object leaf, as the stroke is.
 *  Its field is a `paint` leaf, not a `color` one, because a color control
 *  would read `undefined` off a gradient and write a bare string over it.
 *  `block` for the same reason every stroke field is: the kind bar and the
 *  per-kind editor want the width a 64px label column takes. */
const FILL_LEAF: PrefLeaf = {
  kind: 'object',
  name: 'Fill',
  description: 'Fill paint.',
  default: { paint: { kind: 'solid', color: '#000000ff' } },
  block: true,
  children: {
    paint: { kind: 'paint', name: 'Fill', description: 'Fill paint.', default: { kind: 'solid', color: '#000000ff' }, alpha: true, block: true },
  },
};

/** `Stroke.trim.start` or `.end` as a fraction. An edge held as a length, anchor
 *  or subpath leaves the slider disabled rather than rewritten. */
function trimEdgeLeaf(edge: 'start' | 'end', name: string, description: string, fallback: number, pair?: PrefLeaf['pair']): PrefLeaf {
  const path = `data.stroke.trim.${edge}`;
  return {
    kind: 'number', name, description, absentIsDefault: true, default: fallback, min: 0, max: 1, step: 0.01,
    control: 'slider', enableIf: { any: [{ path, is: null }, { path, atLeast: 0 }] },
    ...(pair ? { pair } : {}),
  };
}

/** A whole `Stroke`: paint and line geometry, one value. */
const STROKE_LEAF: PrefObject = {
  kind: 'object',
  name: 'Stroke',
  description: 'Stroke paint and line geometry.',
  default: { paint: { kind: 'solid', color: '#000000ff' }, width: 1 },
  block: true,
  children: {
    // Every row is `block`: under a heading already reading STROKE,
    // a 64px label column spells the section name again and takes
    // the width the controls need. Each field leads with its own
    // glyph instead.
    // Unpaired: the paint field is a whole paint editor — a kind bar
    // over a per-kind body — and cannot share a row with a slider.
    width: { kind: 'number', name: 'Width', description: 'Stroke width.',
      encoding: {
        read: (_stored, stroke) => {
          const width = strokeWidthOf(stroke);
          return typeof width === 'object' ? width.px : width ?? 1;
        },
        write: (value, stroke) => typeof strokeWidthOf(stroke) === 'object' ? { px: value } : value,
      },
      absentIsDefault: true, default: 1, min: 0, max: 20, step: 0.5, control: 'slider', icon: icon('strokeWidth'), block: true },
    paint: { kind: 'paint', name: 'Paint', description: 'Stroke paint.', default: { kind: 'solid', color: '#000000ff' }, alpha: true, block: true },
    // Three options each: a segmented control shows every one at
    // once where a select shows the current one and hides the rest
    // behind a click.
    cap: { kind: 'enum', name: 'Cap', description: 'How an open end is drawn.', absentIsDefault: true, default: 'butt', control: 'toggle', block: true, pair: { with: ['data.stroke.join', 'data.stroke.align'], label: 'Line' }, options: [{ value: 'butt', label: 'Butt', icon: icon('capButt') }, { value: 'round', label: 'Round', icon: icon('capRound') }, { value: 'square', label: 'Square', icon: icon('capSquare') }] },
    join: { kind: 'enum', name: 'Join', description: 'How a corner is drawn.', absentIsDefault: true, default: 'miter', control: 'toggle', block: true, options: [{ value: 'miter', label: 'Miter', icon: icon('joinMiter') }, { value: 'round', label: 'Round', icon: icon('joinRound') }, { value: 'bevel', label: 'Bevel', icon: icon('joinBevel') }] },
    align: { kind: 'enum', name: 'Align', description: 'Where the ribbon sits relative to the edge.', absentIsDefault: true, default: 'center', control: 'toggle', block: true, options: [{ value: 'inner', label: 'Inner', icon: icon('alignInner') }, { value: 'center', label: 'Center', icon: icon('alignCenter') }, { value: 'outer', label: 'Outer', icon: icon('alignOuter') }] },
    // Its own row: three bars already fill the one above, and the
    // dash pattern is a property of the line rather than of how the
    // ribbon meets the geometry.
    dash: { kind: 'enum', name: 'Style', description: 'Solid, dashed or dotted. Dash lengths are multiples of the stroke width, and a width set here rescales them, so a style holds as the width changes.', default: 'solid', control: 'toggle', block: true, encoding: strokeDashEncoding, options: [{ value: 'solid', label: 'Solid', icon: icon('dashSolid') }, { value: 'dashed', label: 'Dashed', icon: icon('dashDashed') }, { value: 'dotted', label: 'Dotted', icon: icon('dashDotted') }, { value: 'custom', label: 'Custom', icon: icon('dashCustom'), disabled: true }] },
    nib: { kind: 'boolean', name: 'Nib', description: 'A broad pen: the stroke is its full width moving across the nib, and thinner moving along it.', default: false, control: 'switch', block: true, encoding: nibEncoding },
    'nib.angle': { kind: 'number', name: 'Angle', description: 'The nib\'s edge, counterclockwise from level.', default: DEFAULT_NIB.angle, step: 1, unit: rotationDegreesUnit, block: true, showIf: { path: 'data.stroke.nib' }, pair: { with: 'data.stroke.nib.ratio', label: 'Nib' } },
    'nib.ratio': { kind: 'number', name: 'Thinnest', description: 'The width moving along the nib, as a fraction of the width moving across it.', default: DEFAULT_NIB.ratio, min: 0, max: 1, step: 0.05, control: 'slider', block: true, showIf: { path: 'data.stroke.nib' } },
    markerStart: markerLeaf('markerStart', { name: 'Start', description: 'Marker at the first vertex of each open subpath.', block: true, pair: { with: ['data.stroke.markerMid', 'data.stroke.markerEnd'], label: 'Markers' } }),
    markerMid: markerLeaf('markerMid', { name: 'Mid', description: 'Marker at every interior authored vertex.', block: true }),
    markerEnd: markerLeaf('markerEnd', { name: 'End', description: 'Marker at the last vertex of each open subpath.', block: true }),
    'trim.start': trimEdgeLeaf('start', 'Start', 'Where the drawn part of the stroke begins, as a fraction of the path in pen order.', 0, { with: 'data.stroke.trim.end', label: 'Trim' }),
    'trim.end': trimEdgeLeaf('end', 'End', 'Where the drawn part of the stroke ends, as a fraction of the path in pen order.', 1),
    'trim.pace': { kind: 'enum', name: 'Pace', description: 'What a trim fraction counts: distance along the path, or anchors, each segment an equal share.', absentIsDefault: true, default: 'length', control: 'toggle', showIf: { any: [{ path: 'data.stroke.trim.start', atLeast: 0 }, { path: 'data.stroke.trim.end', atLeast: 0 }] }, options: [{ value: 'length', label: 'Length' }, { value: 'anchor', label: 'Anchor' }] },
  },
};

/** A boolean group's operation over its children, back to front. */
const BOOLEAN_SECTION: PrefSection = {
  name: 'Boolean',
  members: {
    'data.boolean': { kind: 'enum', name: 'Operation', description: 'What the group draws of its children: their union, their overlap, the backmost less the rest, or where an odd number overlap.', absentIsDefault: true, default: 'union', control: 'toggle', options: [{ value: 'union', label: 'Unite', icon: icon('union') }, { value: 'intersect', label: 'Intersect', icon: icon('intersect') }, { value: 'subtract', label: 'Minus Front', icon: icon('subtract') }, { value: 'exclude', label: 'Exclude', icon: icon('exclude') }] },
  },
};

/** A box side's floor: the node's `data.minSize`, which resize and insert hold it to as well. */
const minSizeAt = (side: keyof MinSize): PrefBoundAt => (read) => minSizeOf({ minSize: read('data.minSize') })?.[side];

/** The pose box, its rotation, and the `transform` inside that. */
const LAYOUT: PrefSection = {
  name: 'Layout',
  members: {
    'pose.x': { kind: 'number', display: TWO_PLACES, measure: 'position', name: 'X', description: 'Left edge, world units.', default: 0, pair: { with: 'pose.y', label: 'Position' } },
    'pose.y': { kind: 'number', display: TWO_PLACES, measure: 'position', name: 'Y', description: 'Top edge, world units.', default: 0 },
    'pose.width': { kind: 'number', display: TWO_PLACES, measure: 'length', name: 'W', description: 'Width, world units.', default: 0, min: 0, minAt: minSizeAt('width'), pair: { with: 'pose.height', label: 'Size' } },
    'pose.height': { kind: 'number', display: TWO_PLACES, measure: 'length', name: 'H', description: 'Height, world units.', default: 0, min: 0, minAt: minSizeAt('height') },
    'pose.rotation': { kind: 'number', name: 'Rotation', description: 'Rotation about the box center.', default: 0, step: 1, unit: rotationDegreesUnit, absentIsDefault: true },
    'pose.transform': { kind: 'boolean', name: 'Skew', description: 'The skew or per-axis scale the box and rotation cannot hold. Off removes it.', default: false, control: 'switch', encoding: transformEncoding },
  },
};

/** What {@link shapePropertiesEntry} adds to the standard sections, for a kind with fields of its own. */
export interface ShapePropertiesExtras {
  /** Omit open-path controls when this kind paints glyph outlines. */
  readonly stroke?: 'path' | 'glyph';
  /** Sections ahead of Appearance: what the node *is* outranks how it is painted, as a text node's copy does. */
  readonly lead?: Readonly<Record<string, PrefSection>>;
  /** Paints between the fill and the stroke, as a text node's background. */
  readonly appearance?: Readonly<Record<string, PrefLeaf>>;
  /** Sections after Appearance. */
  readonly trail?: Readonly<Record<string, PrefSection>>;
}

const GLYPH_STROKE_LEAF: PrefObject = {
  ...STROKE_LEAF,
  children: Object.fromEntries(Object.entries(STROKE_LEAF.children).filter(([key]) =>
    !key.startsWith('trim.') && !key.startsWith('marker'))),
};

type ShapeSchemaOptions = ShapePropertiesExtras & { generators?: readonly string[]; boolean?: boolean };

function shapeSchema(opts: ShapeSchemaOptions = {}): PrefSection {
  return {
    name: 'Properties',
    members: {
      layout: LAYOUT,
      ...(opts.boolean ? { boolean: BOOLEAN_SECTION } : {}),
      ...Object.fromEntries((opts.generators ?? []).map((g) => [g, getOwn(SHAPE_GENERATOR_SECTIONS, g)])),
      ...opts.lead,
      appearance: {
        // Headless: `Fill` and `Stroke` head their own blocks, and an
        // `Appearance` rule over them names neither of the two paints a
        // reader is looking at.
        name: '',
        members: {
          'data.fill': FILL_LEAF,
          ...opts.appearance,
          // An object leaf: `data.stroke` is a whole `Stroke`, and its fields
          // belong to one value. Sibling leaves addressing into it would each
          // write one field of a value they can only half see.
          'data.stroke': opts.stroke === 'glyph' ? GLYPH_STROKE_LEAF : STROKE_LEAF,
        },
      },
      ...opts.trail,
    },
  };
}

/** The kinds whose nodes can hold a `data.generator`, and which kinds of it. */
const GENERATED_KINDS: Record<string, readonly string[] | undefined> = {
  polygon: ['polygon'],
  star: ['star'],
  path: ['polygon', 'star'],
};

/** Standard shape fields and the settlement their stroke edits require. */
export function shapePropertiesEntry(
  name: string,
  extras: ShapePropertiesExtras = {},
  settle?: NodePropertiesEntry['settle'],
): NodePropertiesEntry {
  const generators = getOwn(GENERATED_KINDS, name);
  const schema = shapeSchema({ ...extras, boolean: name === 'boolean', ...(generators ? { generators } : {}) });
  return {
    name,
    schema,
    settle: (next, prev) => {
      const generated = generators ? settleShapeGenerator(next, prev) : next;
      return settleStrokeDash(settle ? settle(generated, prev) : generated, prev);
    },
  };
}

function shapeEntry(name: string): NodePropertiesEntry {
  return shapePropertiesEntry(name);
}

/**
 * Default properties-trait entries covering the kinds the kit's nodes are made
 * of (`NODE_SHAPE_KINDS`) — the sibling of `defaultNodeRouting`. Every kind gets
 * the standard box schema. In lockstep with `NODE_SHAPE_KINDS` by construction.
 */
export const defaultNodeProperties: readonly NodePropertiesEntry[] = NODE_SHAPE_KINDS.map(shapeEntry);

/**
 * Properties-trait entries for the *inferred* routing kinds
 * (`inferredNodeRouting`: `group` / `boolean` / `path` / `image`) — the vocabulary
 * consumers produce when they don't tag `data.kind` (e.g. WeaselDraw).
 * In lockstep with `inferredNodeRouting` by construction.
 */
export const inferredNodeProperties: readonly NodePropertiesEntry[] =
  inferredNodeRouting.map((e) => shapeEntry(e.name));
