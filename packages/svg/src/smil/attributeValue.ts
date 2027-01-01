/** How an animation reads a value of one attribute of its target. */
import { getOwn } from '@weasel-js/registry';
import { EMPTY_STYLE, mediaOf, resolveCurrentColor, rootFontSizeOf } from '../cascade/cascade';
import { computedFontSize, DEFAULT_FONT_SIZE, fontSizeOf } from '../properties/fontSize';
import { lengthAxisOf } from '../read/lowerLeaf';
import { resolveLength, strokeScale } from '../properties/lengths';
import { readDashArray, readStrokeWidth, worldLength, type UnitScale } from '../properties/propertyLengths';
import { smilKind, smilValue, type SmilValue } from './smilValues';
import { styleAt } from '../cascade/styleAt';
import { tagOf } from '../read/svgTag';
import { instanceParentOf } from '../cascade/useInstances';

const quiet = (): void => {};

/** The stroke properties whose values are lengths, each read as the static stroke reader reads it at a font size, but for a
 *  width that is a `change` added to one, which may be negative. */
const STROKE_LENGTHS: Readonly<Record<string, (raw: string, fontSize: number, change: boolean, scale: UnitScale) => SmilValue | null>> = {
  'stroke-width': (raw, fontSize, change, scale) => (change ? worldLength : readStrokeWidth)(raw.trim(), quiet, 'stroke-width', fontSize, scale) ?? null,
  'stroke-dashoffset': (raw, fontSize, _change, scale) => worldLength(raw.trim(), quiet, 'stroke-dashoffset', fontSize, scale) ?? null,
  'stroke-dasharray': (raw, fontSize, _change, scale) => readDashArray(raw.trim(), quiet, 'stroke-dasharray', fontSize, scale) ?? (raw.trim().toLowerCase() === 'none' ? [] : null),
};

/** The reader of a `font-size` on `target`, a relative one taken against its parent's size, as the static reader takes it.
 *  A negative size is none, but one that is a `change` added to a size may be. */
function fontSizeReader(target: Element, change: boolean): (raw: string) => number | null {
  const parent = instanceParentOf(target);
  const parentSize = parent ? fontSizeOf(styleAt(parent)) : DEFAULT_FONT_SIZE;
  const rootSize = parent ? rootFontSizeOf(target.ownerDocument) : DEFAULT_FONT_SIZE;
  const media = mediaOf(target.ownerDocument);
  return (raw) => {
    const size = computedFontSize(raw, parentSize, rootSize, media);
    return size === undefined || !Number.isFinite(size) || (size < 0 && !change) ? null : size;
  };
}

/** The reader of `attribute`'s values on `target`: a shape's length as its shape reads it, a percentage of the
 *  viewport or an em included, a stroke length as the stroke reader reads it at the target's font size, a font size as
 *  {@link fontSizeReader} does, `change` where the values add onto another, `currentColor`
 *  as the color it computes to there, and anything else as {@link smilValue} reads its kind. */
export function attributeReader(target: Element, attribute: string, change = false): (raw: string) => SmilValue | null {
  if (attribute === 'font-size') return fontSizeReader(target, change);
  const stroke = getOwn(STROKE_LENGTHS, attribute);
  if (stroke) {
    const fontSize = fontSizeOf(styleAt(target));
    const scale = (unit: string) => strokeScale(target, unit);
    return (raw) => stroke(raw, fontSize, change, scale);
  }
  const axis = lengthAxisOf(tagOf(target), attribute);
  if (!axis) {
    const kind = smilKind(attribute);
    if (kind !== 'color') return (raw) => smilValue(kind, raw);
    // The `color` property's own `currentColor` is the color it inherits.
    const around = attribute === 'color' ? instanceParentOf(target) : target;
    const style = around ? styleAt(around) : EMPTY_STYLE;
    return (raw) => smilValue(kind, resolveCurrentColor(raw, style)!);
  }
  return (raw) => {
    const n = resolveLength(raw, target, attribute, axis, NaN, quiet);
    return Number.isFinite(n) ? n : null;
  };
}
