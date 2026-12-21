import { type ConfigSchema, f } from '@weasel-js/labkit';
import {
  BADGE_LOOKS, BADGE_SHAPES, type BadgeLook, type BadgeShape, type BadgeVariant,
} from '@weasel-js/ui/components/Badge';
import { getOwn } from '@weasel-js/registry';
import { changedParams, literal, type Params } from '../params';
import { SHAPE_PARAMS } from '../shapeParams';

export interface ShapesConfig {
  look: { variant: BadgeVariant; look: Exclude<BadgeLook, 'tint'>; label: string };
  /** The shape whose params the panel shows. */
  selected: BadgeShape;
  params: Partial<Record<BadgeShape, Params>>;
}

const shaped = BADGE_SHAPES.filter((shape) => SHAPE_PARAMS[shape]);

export const shapesConfig = f.schema({
  look: f.group({
    variant: f.enum<BadgeVariant>('outline', ['outline', 'solid', 'subtle']),
    look: f.enum<Exclude<BadgeLook, 'tint'>>('low', BADGE_LOOKS),
    label: f.string('ZORF'),
  }).section('Appearance'),
  selected: f.enum<BadgeShape>('square', BADGE_SHAPES).label('Shape').section('Params'),
  params: f.group(Object.fromEntries(shaped.map((shape) => [
    shape,
    f.group(SHAPE_PARAMS[shape]!).label(shape).showIf({ path: 'selected', is: shape }),
  ]))).section('Params'),
}) as unknown as ConfigSchema<ShapesConfig>;

/** Each shape's params that differ from its defaults; a shape with none is left out. */
export function changedShapeParams(params: ShapesConfig['params']): Partial<Record<BadgeShape, Params>> {
  const out: Partial<Record<BadgeShape, Params>> = {};
  for (const shape of shaped) {
    const changed = changedParams(SHAPE_PARAMS[shape]!, params[shape] ?? {});
    if (Object.keys(changed).length > 0) out[shape] = changed;
  }
  return out;
}

/** Where a shape's drawing defaults live: the `DEFAULTS` of its file in Badge's `shapes/`. */
const SHAPES_DIR = 'packages/ui/src/components/Badge/shapes';
/** Where the lab's fields for each shape live, whose defaults mirror the shape's `DEFAULTS`. */
const SHAPE_PARAMS_FILE = 'apps/ui-lab/src/badge/shapeParams.ts';

interface FieldNode {
  kind?: string;
  annotations?: { min?: number; max?: number; step?: number; options?: readonly { value: string }[] };
}

/** The field `field` as `SHAPE_PARAMS` declares it, with `value` for its default. */
function fieldSource(field: unknown, value: unknown): string {
  const { kind, annotations: a = {} } = (field ?? {}) as FieldNode;
  const v = literal(value);
  if (kind === 'number') {
    if (a.min !== undefined && a.max !== undefined && a.step !== undefined) return `num(${v}, ${a.min}, ${a.max}, ${a.step})`;
    const bounds = `${a.min !== undefined ? `.min(${a.min})` : ''}${a.max !== undefined ? `.max(${a.max})` : ''}`;
    return `f.number(${v})${bounds}${a.step !== undefined ? `.step(${a.step})` : ''}`;
  }
  if (kind === 'enum') return `f.enum(${v}, ${literal((a.options ?? []).map((option) => option.value))})`;
  return `f.${kind ?? 'value'}(${v})`;
}

/**
 * The changed params as source to paste in each place that holds them, each in that place's own form: over each
 * shape's `DEFAULTS`, which the shape draws with, and over its fields in `SHAPE_PARAMS`, the panel's, whose defaults
 * mirror those.
 */
export function shapeParamsSnippet(params: ShapesConfig['params']): string {
  const diff = changedShapeParams(params);
  if (Object.keys(diff).length === 0) return '// (no changes from defaults)';
  const lines: string[] = [`// New defaults for the renderer, in each shape's DEFAULTS in ${SHAPES_DIR}/:`];
  for (const [shape, changed] of Object.entries(diff)) {
    lines.push(`// ${shape[0]!.toUpperCase()}${shape.slice(1)}.tsx`);
    for (const [k, v] of Object.entries(changed)) lines.push(`${k}: ${literal(v)},`);
  }
  lines.push('', `// The same defaults for the lab, in each shape's fields in SHAPE_PARAMS in ${SHAPE_PARAMS_FILE}:`);
  for (const [shape, changed] of Object.entries(diff)) {
    lines.push(`// ${shape}`);
    for (const [k, v] of Object.entries(changed)) lines.push(`${k}: ${fieldSource(getOwn(getOwn(SHAPE_PARAMS, shape) ?? {}, k), v)},`);
  }
  return lines.join('\n');
}
