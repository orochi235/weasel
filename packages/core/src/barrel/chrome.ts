/**
 * Part of the `@weasel-js/core` barrel. Selection, affordances, chrome visibility, and units.
 *
 * @packageDocumentation
 */

// ─── Selection: the contract, and the view a canvas keeps with no preset building one ──
export type { SelectionFactory, SelectionOptions, SelectionStore } from '../core/selection/selectionContract';
export { useSeedSelection } from '../core/selection/useSeedSelection';
export { viewerSelection } from '../core/selection/viewerSelection';

// ─── The entered group: the group a press resolves inside of ────────────────
export { createEnteredGroup, useEnteredGroup } from '../canvas/deps/enteredGroup';
export type { EnteredGroupApi } from '../canvas/deps/enteredGroup';
export { createEnteredGroupScope } from '../domains/selection/enteredGroupScope';

// ─── Affordances: cross-tool hittable chrome ────────────────────────────────
export {
  composeAffordanceLayer,
  hitAffordanceRegions,
  annulusSemiAxes,
  pointRegionFrame,
  createPathAnchorAffordances,
  PATH_ANCHOR_CHROME_ID,
  type Affordance,
  type AffordanceBinding,
  type AffordanceRegion,
  type AffordanceRegionBase,
  type AnnulusRegionPaint,
  type AnnulusRegionShape,
  type CustomRegionPaint,
  type PointRegionPaint,
  type PointRegionShape,
  type RegionLook,
  type RegionShape,
  type AffordanceRegionHit,
  type AnchorScratch,
  type AnchorState,
  type AnchorStateBase,
  type CommonAffordanceScratch,
  type CustomPaintContext,
  type LayerHit,
  type PathAnchorAffordanceOptions,
  type TargetTransform,
} from '../affordances';
export { layerAffordance } from '../canvas/hitTargets/affordanceAt';
export type { ChromeState } from '../core/selection/chromeState';
export { paintsLayer } from '../core/selection/chromeState';
export { canvasKeyFrom, isVisibleFrom } from '../canvas/nodeDraw/drawEnvelope';
export { CHROME_COLORS, chromeColorFrom, resolveChromeColor } from '../core/selection/chromeColors';
export type { ChromeColorReader, ChromeColorRole, ChromeColors } from '../core/selection/chromeColors';

// ─── chrome-caps: declarative chrome-visibility rules ──────────────────────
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
  defaultVisibilityRules,
  mergeVisibilityRules,
  resolveVisibility,
  useHoverTracking,
} from '../domains/chrome-caps';
export type {
  ChromeId,
  Condition,
  VisibilityRules,
  UseHoverTrackingArgs,
  HoverTracking,
} from '../domains/chrome-caps';
export type { ChromeRulesDep, VisibilityRule } from '../canvas/deps/chromeRules';

// ─── Selection chrome: the overlay slot's option types; the layers that draw it are in @weasel-js/editing ─
export type {
  SelectionChrome,
  SelectionChromeSizes,
  SelectionOutlineLayerOptions,
  SelectionHandlesLayerOptions,
  SelectionOverlayLayerOptions,
  SelectionHandleStyle,
  SelectionLayerCommon,
} from '../canvas/hitTargets/selectionChrome';

