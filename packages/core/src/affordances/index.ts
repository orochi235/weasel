export type {
  Affordance,
  AffordanceBinding,
  AffordanceRegion,
  AffordanceRegionBase,
  AnnulusRegionPaint,
  AnnulusRegionShape,
  CommonAffordanceScratch,
  CustomPaintContext,
  CustomRegionPaint,
  LayerHit,
  PointRegionPaint,
  PointRegionShape,
  RegionLook,
  RegionShape,
} from './types';
export { composeAffordanceLayer } from './composeAffordanceLayer';
export {
  hitAffordanceRegions,
  annulusSemiAxes,
  pointRegionFrame,
  type AffordanceRegionHit,
  type TargetTransform,
} from './hitAffordanceRegions';
export {
  createPathAnchorAffordances,
  PATH_ANCHOR_CHROME_ID,
  type AnchorState,
  type AnchorStateBase,
  type AnchorScratch,
  type PathEditScratch,
  type PathAnchorAffordanceOptions,
} from './pathAnchors';
