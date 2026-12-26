/**
 * @weasel-js/ui-input — what a key or a pointer does to a control, as pure functions: steps, sliders and
 * tracks, lists and grids, selection, reorder, focus order. No React, no DOM, nothing drawn.
 *
 * @packageDocumentation
 */
export { arrowDir, firstStop, stepStop, rovingKey, rowKey } from './list';
export type { ListShape, RovingResult, KeyPress, RowKeysShape, RowKeyAction } from './list';
export {
  typeaheadMatch, typeaheadStep, typeaheadSearching, EMPTY_TYPEAHEAD, TYPEAHEAD_RESET_MS,
} from './typeahead';
export type { TypeaheadBuffer, TypeaheadShape } from './typeahead';
export { tabBefore, tabSort, tabStep } from './tabOrder';
export { cutKey } from './cut';
export type { CutKey } from './cut';
export { COARSE_STEPS, arrowSteps, rangeKey } from './keySteps';
export { usableStops, attract, evenMap, sliderAt, clampOrdered, reachableStops, sliderKey } from './slider';
export type { SliderStop, StopReach, SliderKeyShape, SliderAtShape, TrackMap } from './slider';
export { spanFraction, spanValue, spanShare, spanMap, spanClamp, spanPan, spanZoom } from './span';
export type { Span } from './span';
export { createControlEdits } from './controlEdits';
export type { BeginOptions, ControlEdits, Edit, EditCallbacks, EditHost, EditPart, HostCallbacks, NestedEdit } from './controlEdits';
export { editEnd, imeKey } from './textCommit';
export type { EditCause, EditEnd, EditEndShape, KeySource } from './textCommit';
export {
  moveItems, movedIndex, isNoopDrop, nudgeGap, gapByMidpoint, nearestGap, dropBand, dropSide, isNudgeChord, nudgeOf,
} from './reorder';
export { IDLE_PRESS, pressStep, isPressKey } from './press';
export type { PressState, PressInput } from './press';
export type { NudgeKey } from './reorder';
export { EDGE_SCROLL_MARGIN, edgePush, edgeScroll } from './edgeScroll';
export { EDGE_SCROLL_SPEED, createEdgeAutoScroll } from './edgeAutoScroll';
export type { EdgeAutoScroll, EdgeAutoScrollOptions, EdgeScrollBox } from './edgeAutoScroll';
export { WHEEL_LINE_PX, wheelPixels } from './wheel';
export type { WheelDeltas } from './wheel';
export { HEADING_DRIFT, headingOf, headingCost, nearestToward } from './spatial';
export type { Heading } from './spatial';
export { soloChanges } from './solo';
export { treeKey } from './tree';
export type { TreeShape, TreeKeyResult } from './tree';
export { timerScheduler } from './scheduler';
export type { Scheduler } from './scheduler';
export { createStepRepeat, REPEAT_DELAY_MS, REPEAT_EVERY_MS } from './stepRepeat';
export type { StepRepeat, StepRepeatOptions } from './stepRepeat';
export { SWEEP_CAP, stepsOf, rangeSweep, valuesSweep, framesSweep, sweepUntil } from './sweep';
export type { Sweep, RangeSpec, FrameSpan, FrameOptions } from './sweep';
export { rowOffset, tileGrid, tileRows, tileKey, tileColumn, gridColumn, gridLayout, rovingGridTarget, wholeColumns } from './grid';
export type { LastRow, Tiling, TileGrid, GridLayout, ColumnSpan } from './grid';
export { createSelectionModel, createEachSelectionModel, refill, refilling, selectionKeys, soloFrom, soloSweepFrom, sweepFrom } from './selection';
export { createLiveSelectionModel } from './createLiveSelectionModel';
export type {
  SelectState, SingleSelection, MultipleSelection, SelectionSpec, OwnSelection, SelectionEdit, SelectionModel, SweepRun,
} from './selection';
