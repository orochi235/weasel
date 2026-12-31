/**
 * chrome-caps — declarative overlay-chrome visibility.
 *
 * Stable ids name each user-visible chrome element; composable
 * {@link Condition}s decide when each shows. A single rules table
 * gates both paint and hit-test so visible-is-hittable falls out by
 * construction.
 *
 * @packageDocumentation
 */
export type {
  ChromeId,
  Condition,
  VisibilityRules,
} from './types';

export {
  cond,
  when,
  and,
  or,
  not,
  always,
  never,
  focused,
  gesturing,
  editingAnchors,
  resizable,
  actionIs,
  selectionEmpty,
  selectionIs,
  selectionAtLeast,
  multiActive,
  hovering,
  hoveringSelected,
  modifierHeld,
  zoomAtLeast,
  canHover,
  coarsePointer,
  modeIs,
  modeIn,
  modeNot,
  capabilityIs,
  capabilityIn,
  capabilityAll,
  capabilityNot,
} from './conditions';

export { defaultVisibilityRules } from './defaults';
export { mergeVisibilityRules, resolveVisibility } from './resolve';
export { useHoverTracking, type UseHoverTrackingArgs, type HoverTracking } from './useHoverTracking';
