/** How an animation reads a value of one attribute of its target. */
import { lengthAxisOf } from './lowerLeaf';
import { resolveLength } from './lengths';
import { smilKind, smilValue, type SmilValue } from './smilValues';
import { tagOf } from './svgTag';

const quiet = (): void => {};

/** The reader of `attribute`'s values on `target`: a shape's length as its shape reads it, a percentage of the
 *  viewport or an em included, and anything else as {@link smilValue} reads its kind. */
export function attributeReader(target: Element, attribute: string): (raw: string) => SmilValue | null {
  const axis = lengthAxisOf(tagOf(target), attribute);
  if (!axis) {
    const kind = smilKind(attribute);
    return (raw) => smilValue(kind, raw);
  }
  return (raw) => {
    const n = resolveLength(raw, target, attribute, axis, NaN, quiet);
    return Number.isFinite(n) ? n : null;
  };
}
