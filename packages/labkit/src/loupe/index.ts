export type {
  BandPlacement,
  CanvasSource,
  CanvasSourceOptions,
  LoupeMode,
  LoupePoint,
  LoupeSize,
  PlaceBandArgs,
  SourceCanvas,
  SourceContext,
} from '@weasel-js/loupe';
export { createCanvasSource, loupeExtent, placeBand } from '@weasel-js/loupe';
export type { LoupeKitSettings } from '../kitSettings';
export type { LabBodyMarker } from '../lab/labBody';
export type { BackingScale, LensCamera, SourceRect } from './canvasLens';
export { drawCanvasLens, lensCamera, lensSourceRect, stackSources } from './canvasLens';
export type { CloneSource, CloneSourceOptions } from './lens/cloneSource';
export { createCloneSource } from './lens/cloneSource';
export type { LabLoupeProps, ParkedLens } from './lens/LabLoupe';
export { createLabLoupeSources, LabLoupe, labLoupe } from './lens/LabLoupe';
export type { LensActionsProps } from './lens/LensActions';
export { LensActions } from './lens/LensActions';
export type { LensReadoutProps } from './lens/LensInterior';
export type { LensAttachment, LensOverlayProps } from './lens/LensOverlay';
export { LensOverlay, VIEWPORT_ATTACHMENT } from './lens/LensOverlay';
export { useShownSource } from './lens/LensSlot';
export type { LensActionApi, LensActionId } from './lens/lensActionDefs';
export {
  createLensActions,
  createLoupeKeymap,
  LENS_ACTION_IDS,
  LENS_KEYS,
  LOUPE_LEADER,
  MAX_LENSES,
  openGlass,
  QUICK_KEY,
  QUICK_TAP_MS,
} from './lens/lensActionDefs';
export type { LensApi, LensApiRefs } from './lens/lensApi';
export { createLensApi, lensClient, useLensFocus } from './lens/lensApi';
export {
  addLensOps,
  createLensScene,
  lensClosure,
  lensesOf,
  lensIdsOf,
  reticleAt,
  setAimOps,
  setLensOps,
  settingsOf,
} from './lens/lensScene';
export type {
  LensAim,
  LensBodyData,
  LensIds,
  LensLeaderData,
  LensNodeData,
  LensReadout,
  LensReticleData,
  LensScene,
  LensSettings,
  LensSourceKind,
  LensView,
} from './lens/lensTypes';
export {
  BODY_SIZE,
  GLASS_POSE_KEY,
  LENS_DEFAULTS,
  LENS_REST_MS,
} from './lens/lensTypes';
export { readBitmap } from './lens/pixelGrid';
export { useCaptureDelay } from './lens/useCaptureDelay';
export type { LabBody } from './lens/useLabBody';
export { useLabBody } from './lens/useLabBody';
export { useLensApi } from './lens/useLensApi';
export type { Remeasurable } from './lens/useLensRemeasure';
export { useLensRemeasure } from './lens/useLensRemeasure';
export type { LensCorner, LensCornerRadius } from './lite/insideLens';
export type { LoupeBubbleProps } from './lite/LoupeBubble';
export { LoupeBubble } from './lite/LoupeBubble';
export type { LoupeGesturesProps } from './lite/LoupeGestures';
export { LoupeGestures } from './lite/LoupeGestures';
export type {
  LoupeLens,
  LoupeOptions,
  LoupePlaceArgs,
  LoupePlacement,
  LoupeRenderArgs,
  LoupeShape,
  ResolvedLoupe,
} from './lite/types';
export { LOUPE_DEFAULTS, resolveLoupe } from './lite/types';
export type { LoupeState, UseLoupeOptions } from './lite/useLoupe';
export { useLoupe } from './lite/useLoupe';
export type { Affine, SourcePlacement } from './placement';
export type { LoupePreset } from './presets';
export { createFullLoupe, LOUPE_FULL } from './presets';
export type { LensRegionProps } from './regions/LensRegion';
export { LensRegion } from './regions/LensRegion';
export { LensRegionsContext, useLensRegion } from './regions/lensRegionContext';
export type { LensRegionEntry, LensRegionRelease, LensRegions } from './regions/lensRegions';
export { createLensRegions } from './regions/lensRegions';
export type { LensProbe } from './regions/probeUnderLens';
export { probeUnderLens } from './regions/probeUnderLens';
export { createRoutedSource } from './regions/routedSource';
export type { LoupeSource, LoupeSourceTarget } from './sourceLens';
export { drawSourceLens, resolveLoupeSource, sourceBoxIn, sourcePlacementIn } from './sourceLens';
export type { PerAxis } from './sources/lensAim';
export { lensFactor, lensMirror, mirrorTransform } from './sources/lensAim';
export type {
  LensCapture,
  LensDescribeContext,
  LensResolution,
  LensSampler,
  LensSlotProps,
  LensSource,
  LensSourceBase,
  LensSourceHandle,
  LensSourceRequest,
  LensSourceStatus,
  LensSources,
} from './sources/lensSource';
export { requestsOf, resolveSource, shownSource, unavailableText } from './sources/lensSource';
export type { PixelSourceOptions } from './sources/pixelSource';
export { createPixelSource } from './sources/pixelSource';
export type { DomLensOptions, RenderSource } from './sources/renderSource';
export { createRenderSource, domLensContent, RenderSourcePortals } from './sources/renderSource';
export { sampleOf } from './sources/sampling';
export type { SceneSourceOptions, SceneViewSource } from './sources/sceneSource';
export { createSceneSource, sceneLensView } from './sources/sceneSource';
export type { StackSourceOptions } from './sources/stackSource';
export { createStackSource } from './sources/stackSource';
export { useFrameSchedule } from './sources/useFrameSchedule';

export { watchOpenTree } from './watchOpenTree';
