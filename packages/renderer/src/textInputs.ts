/**
 * A text command's own copies of what it was built from, which its caller may rewrite in place or build another
 * command with. Paints are shared, and so are the strokes on the runs a command draws: the stroke caches key on them.
 */
import { getOwn } from '@weasel-js/registry';
import type { StyledRun, TextPose, TextStyle } from '@weasel-js/text';
import type { ScreenLength, Stroke } from '@weasel-js/paint';

const ownLength = (length: ScreenLength): ScreenLength => (typeof length === 'object' ? { ...length } : length);

function ownLengths<T extends { fontSize?: ScreenLength; letterSpacing?: ScreenLength }>(own: T): T {
  if (own.fontSize !== undefined) own.fontSize = ownLength(own.fontSize);
  if (own.letterSpacing !== undefined) own.letterSpacing = ownLength(own.letterSpacing);
  return own;
}

/** A copy of `style`, or `held`, an earlier one, where it still says the same: text refilled every frame seldom changes
 *  its style. */
export function ownStyle(style: TextStyle | undefined, held?: TextStyle): TextStyle {
  if (held !== undefined && sameStyle(held, style ?? NO_STYLE)) return held;
  return ownLengths({ ...style });
}

const NO_STYLE: TextStyle = Object.freeze({});

/** False for one object: that one is the caller's, to rewrite. */
function sameStyle(a: TextStyle, b: TextStyle): boolean {
  if (a === b) return false;
  return sameFields(a, b) && sameFields(b, a);
}

/** Whether `b` says what `a` does in every field `a` has. */
function sameFields(a: object, b: object): boolean {
  for (const key in a) {
    const x: unknown = getOwn(a as Fields, key), y: unknown = getOwn(b as Fields, key);
    if (x !== y && !(isPx(x) && isPx(y) && x.px === y.px)) return false;
  }
  return true;
}

type Fields = Readonly<Record<string, unknown>>;
const isPx = (value: unknown): value is { px: number } => typeof value === 'object' && value !== null && 'px' in value;

/** A copy of `run` to resolve again later, its stroke's lengths included. */
export function ownRun(run: StyledRun): StyledRun {
  const own = ownLengths({ ...run });
  if (own.stroke) own.stroke = ownStrokeLengths(own.stroke);
  return own;
}

/** A copy of `pose` to resolve again later. */
export function ownPose(pose: TextPose): TextPose {
  const own: TextPose = { ...pose };
  if (pose.style) own.style = ownStyle(pose.style);
  if (pose.runs) own.runs = pose.runs.map(ownRun);
  if (pose.stroke) own.stroke = ownStrokeLengths(pose.stroke);
  return own;
}

function ownStrokeLengths(stroke: Stroke): Stroke {
  const own: Stroke = { ...stroke };
  if (own.width !== undefined) own.width = ownLength(own.width);
  if (own.dash) own.dash = own.dash.slice();
  return own;
}
