/**
 * Growing a node to fit its body where the outline's inset follows the box's shape. {@link measureBody}'s floor is
 * right only at its own aspect: a round rectangle's corner radius, an octagon's or a cube's inset, grows with the
 * shorter side, so a node the author made taller than the floor loses content width the rows need.
 */
import { bodyNeedOf, growToBody, measureBody, type BodyFloor, type BodySpec, type MeasureRowText } from './body';
import { contentBox, type Bounds } from './outline';
import { specContextOf } from './outlineContext';

/** How many times a box is grown by its rows' shortfall before it is taken as it stands. */
const STEPS = 8;
const EPS = 1e-6;

/**
 * `pose` grown to `floor` (`spec`'s measured floor unless given), then by whatever its rows still lack in the
 * outline's content at that size, until they fit. Never shrinks, and returns `pose` itself when it already fits.
 */
export function growToFit<TPose extends Bounds>(
  pose: TPose,
  spec: BodySpec,
  measure?: MeasureRowText,
  floor: BodyFloor = measureBody(spec, measure),
): TPose {
  let grown = growToBody(pose, floor);
  const need = bodyNeedOf(spec, measure);
  if (need === undefined) return grown;
  const shortfall = (b: Bounds) => {
    const c = contentBox(spec.outline, { x: 0, y: 0, width: b.width, height: b.height }, specContextOf(spec));
    return { width: Math.max(need.width - c.width, 0), height: Math.max(need.height - c.height, 0) };
  };
  let short = shortfall(grown);
  // Each step grows by the shortfall over how much of it the last step's growth made up.
  let rate = { width: 1, height: 1 };
  for (let i = 0; i < STEPS && (short.width > EPS || short.height > EPS); i++) {
    const step = { width: short.width / rate.width, height: short.height / rate.height };
    const next = { ...grown, width: grown.width + step.width, height: grown.height + step.height };
    const after = shortfall(next);
    // An outline whose content does not grow with the box takes the box as it was.
    if (after.width >= short.width && after.height >= short.height) break;
    rate = {
      width: step.width > 0 && after.width < short.width ? (short.width - after.width) / step.width : rate.width,
      height: step.height > 0 && after.height < short.height ? (short.height - after.height) / step.height : rate.height,
    };
    grown = next;
    short = after;
  }
  return grown;
}
