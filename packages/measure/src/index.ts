/**
 * Measuring for a weasel canvas. Measurements are scene nodes on an
 * annotation layer, so they save and undo with the scene and stay out of
 * export; `createMeasurementsContribution` paints them and lets any tool pick and
 * edit them, `useMeasureTool` draws new ones, and `<MeasureReadout>` shows
 * the current one with its commands. The readout is styled by
 * `@weasel-js/measure/style.css`.
 *
 * @packageDocumentation
 */
import type {} from './actionParamSchema';

export {
  measureBetween, measurementOf, measureEndsOf, measureMagnification, measurePose, measureNode,
  type Measurement, type MeasurePoint, type MeasureData, type MeasureEnd, type MeasureFrames, type MeasureFrameAt,
} from './measurement';
export {
  createMeasurements, currentMeasureId, measureIds, shownMeasurement,
  type Measurements, type MeasureCell, type ShownMeasurement,
} from './measurements';
export { measureHitAt, measureEndSource, type MeasureEndSourceOptions, type MeasureHit } from './measureHit';
export { createMeasurementsContribution } from './measureContribution';
export { MEASURE_ACTION_IDS } from './actionIds';
export { MEASURE_AFFORDANCE_KIND, MEASURE_LAYER_ID } from './measureLayer';
export { MEASURE_COLOR, MEASURE_PAINTER } from './measurePainter';
export { useMeasureTool, type UseMeasureToolOptions } from './useMeasureTool';
export { MEASURE_TOOLS, useMeasureTools, type MeasureToolId } from './toolSets';
export { MeasureReadout, type MeasureReadoutProps } from './MeasureReadout';
