/**
 * Part of the `@weasel-js/core` barrel. Selection, affordances, chrome visibility, and units.
 *
 * @packageDocumentation
 */

// ─── Selection: the contract, and the view a canvas keeps with no preset building one ──
export type { SelectionApi, SelectionMode, SelectionExtendKey } from '@weasel-js/routing';
export type { SelectionFactory, SelectionOptions, SelectionStore } from '../core/selection/selectionContract';
export { useSeedSelection } from '../core/selection/useSeedSelection';
export { viewerSelection } from '../core/selection/viewerSelection';

// ─── The entered group: the group a press resolves inside of ────────────────
export { createEnteredGroup, useEnteredGroup } from '../canvas/deps/enteredGroup';
export type { EnteredGroupApi } from '../canvas/deps/enteredGroup';
export { createEnteredGroupScope } from '../domains/selection/enteredGroupScope';

// --- Selection ambient context --------------------------------------------
export {
  SelectionContextProvider,
  SelectionContextProviderIfRoot,
  useSelectionContext,
  usePublishSelection,
} from '@weasel-js/routing/react';
export type { SelectionContextValue } from '@weasel-js/routing/react';

// ─── Units: pluggable physical-unit system ──────────────────────────────────
export {
  resolveUnit,
  resolveUnitLength,
  formatUnit,
  unitScale,
  ANGLE_RADIANS,
  IMPERIAL_INCHES,
  METRIC_MM,
  PIXELS,
  parseUnitExpr,
  resolveUnitExpr,
  axisUnits,
  formatAxes,
  resolveAxes,
  formatScoped,
  fromRoot,
  resolveScoped,
  resolveScopedLength,
  scopesOf,
  toRoot,
} from '@weasel-js/quantity';
export type { Unit, UnitEntry, UnitScale, UnitSystem, UnitValue } from '@weasel-js/quantity';
export type { PerAxis, PlaneUnits, PlaneValue, UnitExpr, UnitExprContext } from '@weasel-js/quantity';
export type { ScopeTree, UnitScope } from '@weasel-js/quantity';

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
export type { ClaimableGesture } from '@weasel-js/gestures';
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
  evaluate,
  describeRule,
  ALWAYS,
  NEVER,
  buildRuleCtx,
  DEFAULT_ALLOWED_CAPABILITIES,
  defaultVisibilityRules,
  mergeVisibilityRules,
  resolveVisibility,
  useHoverTracking,
} from '../domains/chrome-caps';
export type {
  ChromeId,
  Condition,
  VisibilityRules,
  Rule,
  Selector,
  RuleCtx,
  BuildRuleCtxArgs,
  UseHoverTrackingArgs,
  HoverTracking,
} from '../domains/chrome-caps';
export type { ChromeRulesDep, VisibilityRule } from '../canvas/deps/chromeRules';

// ─── Selection chrome: the overlay slot's option types; the layers that draw it are in @weasel-js/editing ─
export type {
  SelectionAffordancePolicy,
  SelectionChrome,
  SelectionChromeSizes,
  SelectionOutlineLayerOptions,
  SelectionHandlesLayerOptions,
  SelectionOverlayLayerOptions,
  SelectionHandleStyle,
  SelectionLayerCommon,
} from '../canvas/hitTargets/selectionChrome';

// Types the signatures above name from sibling packages, so a consumer names them from core too.
export type { AllowedCapabilities, CapabilityTag, CapabilityVerb, NodeScope } from '@weasel-js/modes';
export type {
  Band, Display, FormatUnitOptions, InfinityText, Quantity, Tagged, Tone, Tones,
} from '@weasel-js/quantity';
export type { RuleOperators } from '@weasel-js/routing';
export type { SelectIntent } from '@weasel-js/select';

export type { KitTargetSettings } from '@weasel-js/react';
export type { SelectionStore as KeySelectionStore } from '@weasel-js/select';
export type { PrefEnumGroup, PrefValuelessBase } from '@weasel-js/prefs-kernel';
export type { PrefColor, PrefFontFamily, PrefFontWeight, PrefPaint, PrefQuantity } from '@weasel-js/prefs-schema';
