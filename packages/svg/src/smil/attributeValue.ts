/** How an animation reads a value of one attribute of its target. */
import { getOwn } from '@weasel-js/registry';
import { EMPTY_STYLE, resolveCurrentColor } from '../cascade/cascade';
import { fontSizeOf } from '../properties/fontSize';
import { lengthAxisOf } from '../read/lowerLeaf';
import { resolveLength } from '../properties/lengths';
import { readStrokeWidth, worldLength } from '../properties/propertyLengths';
import { dashesValue, smilKind, smilValue, type SmilValue } from './smilValues';
import { styleAt } from '../cascade/styleAt';
import { tagOf } from '../read/svgTag';
import { instanceParentOf } from '../cascade/useInstances';

const quiet = (): void => {};

/** The stroke properties whose values are lengths, each read as the static stroke reader reads it at a font size. */
const STROKE_LENGTHS: Readonly<Record<string, (raw: string, fontSize: number) => SmilValue | null>> = {
  'stroke-width': (raw, fontSize) => readStrokeWidth(raw.trim(), quiet, 'stroke-width', fontSize) ?? null,
  'stroke-dashoffset': (raw, fontSize) => worldLength(raw.trim(), quiet, 'stroke-dashoffset', fontSize) ?? null,
  'stroke-dasharray': dashesValue,
};

/** The reader of `attribute`'s values on `target`: a shape's length as its shape reads it, a percentage of the
 *  viewport or an em included, a stroke length as the stroke reader reads it at the target's font size, `currentColor`
 *  as the color it computes to there, and anything else as {@link smilValue} reads its kind. */
export function attributeReader(target: Element, attribute: string): (raw: string) => SmilValue | null {
  const stroke = getOwn(STROKE_LENGTHS, attribute);
  if (stroke) {
    const fontSize = fontSizeOf(styleAt(target));
    return (raw) => stroke(raw, fontSize);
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
