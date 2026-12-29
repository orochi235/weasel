/**
 * @weasel-js/svg/internal — the reading of a clip that svg's animated writers share, for
 * `@weasel-js/lottie` to write the same way. Not public API: it changes without notice.
 *
 * @packageDocumentation
 */
export { lottieTangentsOf, numText, rounded } from './animate/easing';
export {
  clipTimingOf, createWarnOnce, nodeKindsIn, pathsIn, planClip, planWritableClip, strokeLossWarning, strokelessTrimWarning, writableTracks, type ClipFormat, type ClipPlan, type Frame, type PlannedTrack, type Warn,
} from './animate/plan';
export { keysThrough, SAMPLES } from './animate/keysThrough';
export { trimEdgesOf, trimsByLength } from './animate/trim';
export { shapePath } from './read/lowerLeaf';
export { isNonUniform, paintThroughMatrix, strokeThroughMatrix, uniformScaleOf } from './geometry/paintThroughMatrix';
export { lerpPathData, pathPartsOf, sameCommands } from './smil/smilPathData';
export type { GroupReach } from './animate/reach';
