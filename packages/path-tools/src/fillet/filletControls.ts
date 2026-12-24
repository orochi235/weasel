/**
 * The controls for the selected corners of a path in edit: a schema any
 * prefs form draws, the values and mixed fields it shows for a selection,
 * and the `setFillets` params a change to one of them makes.
 */
import {
  CORNER_KEYWORDS,
  cornerFrames,
  cornerKeywordOf,
  cornerShapeK,
  type CornerKeyword,
  type CornerShape,
  type PolygonPath, clamp,
} from '@weasel-js/geom';
import type { PrefGroup } from '@weasel-js/prefs-schema';
import { FILLET_SHAPE_OPTIONS } from './editFillet';
import { isFrameSelected } from './cornerRadii';
import { isFiniteNumber } from '@weasel-js/registry';

/** How far the parameter slider reaches either side of the bevel; the
 *  `square` and `notch` keywords stand for the two infinities beyond it. */
export const FILLET_K_SLIDER_RANGE = 4;

const ENABLED = { path: 'count', above: 0 };

/** What the fillet controls ask for while no corner is selected. */
export const FILLET_CONTROLS_PROMPT = 'Click a corner anchor (Shift-click for more) to edit it';

/** The fillet controls as a prefs schema: the keywords, the parameter, and
 *  the radius, each disabled while no corner is selected. */
export const FILLET_CONTROLS: PrefGroup = {
  name: 'Fillet',
  children: {
    count: { kind: 'number', name: 'Selected corners', description: '', default: 0, hidden: true },
    shape: {
      kind: 'enum', name: 'Shape', description: '', default: 'round', control: 'toggle', enableIf: ENABLED,
      options: FILLET_SHAPE_OPTIONS,
      // A parameter between the keywords, or a sharp corner, presses none.
      encoding: {
        read: (stored) => (CORNER_KEYWORDS.includes(stored as CornerKeyword) ? (stored as CornerKeyword) : undefined),
        write: (option) => option,
      },
    },
    k: {
      kind: 'number', name: 'Curvature', description: 'The superellipse() parameter: 1 is round, 0 a bevel, -1 a scoop.',
      // Clearable with no default, so a sharp corner, which has no parameter, shows none.
      default: undefined, clearable: true, min: -FILLET_K_SLIDER_RANGE, max: FILLET_K_SLIDER_RANGE, step: 0.05, control: 'slider', enableIf: ENABLED,
    },
    radius: {
      kind: 'number', name: 'Radius', description: 'How far along each edge the corner is cut.',
      default: 0, min: 0, step: 1, control: 'input', enableIf: ENABLED,
    },
  },
};

/** What the controls show for a selection. */
export interface FilletControlsState {
  /** `shape` is `'none'` where no keyword applies, which the leaf's encoding
   *  reads as no option: a value held, so a form does not show the default. */
  values: { count: number; shape: CornerKeyword | 'none'; k?: number; radius?: number };
  /** The fields whose selected corners disagree. */
  mixed: ReadonlySet<string>;
}

const SHARP = Symbol('sharp');

/** One value if every entry agrees, `SHARP` if they agree on being sharp,
 *  else undefined. Entries are compared as they are, before `show` turns the
 *  agreed one into what the control displays. */
function agreed<T, U = T>(values: readonly (T | typeof SHARP)[], show: (v: T) => U = (v) => v as unknown as U): { value?: U; mixed: boolean } {
  const first = values[0];
  if (!values.every((v) => Object.is(v, first))) return { mixed: true };
  return { value: first === SHARP || first === undefined ? undefined : show(first as T), mixed: false };
}

/** The controls for the corners of `path` among `selected` anchors: each
 *  corner's radius as drawn. A sharp corner shows no shape and no parameter. */
export function filletControlsState(path: PolygonPath | null, selected: ReadonlySet<number>): FilletControlsState {
  if (!path) return { values: { count: 0, shape: 'none' }, mixed: new Set() };
  const frames = cornerFrames(path).filter((f) => isFrameSelected(f, selected));
  const cut = frames.map((f) => (f.spec && f.trim > 0 ? f.spec : SHARP));
  const shape = agreed(cut.map((c) => (c === SHARP ? SHARP : keywordOr(c.shape))), (s) => (typeof s === 'number' ? 'none' : s));
  const k = agreed(cut.map((c) => (c === SHARP ? SHARP : cornerShapeK(c.shape))), clampK);
  const radius = agreed(frames.map((f) => f.trim), (r) => Math.round(r * 100) / 100);
  const mixed = new Set<string>();
  if (shape.mixed) mixed.add('shape');
  if (k.mixed) mixed.add('k');
  if (radius.mixed) mixed.add('radius');
  return {
    values: {
      count: frames.length,
      shape: shape.value ?? 'none',
      ...(k.value !== undefined ? { k: k.value } : {}),
      ...(radius.value !== undefined ? { radius: radius.value } : {}),
    },
    mixed,
  };
}

/** The keyword `shape` names or equals, or its own parameter between them. */
function keywordOr(shape: CornerShape): CornerShape {
  return typeof shape === 'number' ? cornerKeywordOf(shape) ?? shape : shape;
}

const clampK = (k: number): number => clamp(k, -FILLET_K_SLIDER_RANGE, FILLET_K_SLIDER_RANGE);

/** The `setFillets` params a change of `field` to `value` makes, or null for
 *  a field that sets nothing. */
export function filletControlsParams(field: string, value: unknown): { shape: CornerShape } | { radius: number } | null {
  if (field === 'shape' && CORNER_KEYWORDS.includes(value as CornerKeyword)) return { shape: value as CornerKeyword };
  if (field === 'k' && isFiniteNumber(value)) return { shape: value };
  if (field === 'radius' && isFiniteNumber(value)) return { radius: value };
  return null;
}
