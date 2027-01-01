/**
 * Part of the `@weasel-js/core` barrel. Renderer types and values a consumer of this barrel names.
 *
 * @packageDocumentation
 */

// ─── Trailing type re-exports ────────────────────────────────────────────────
// Types reachable through the public API but previously only importable via
// deep paths. Consolidated here so consumers can name them from the barrel.
export type {
  DrawCommand,
  PathDrawCommand,
  GroupDrawCommand,
  TextDrawCommand,
  TextLayerDrawCommand,
  ImageDrawCommand,
  TileDrawCommand,
  TileTexture,
  SpritesDrawCommand,
  ShaderDrawCommand,
  ShaderProgramHandle,
  ShaderUniform,
  ShaderLanguage,
  ShaderSource,
  Effect,
  EffectProgramSource,
  EffectProgramHandle,
  CompositeOp,
  BlendFactor,
  BlendFactors,
  GlMat3,
  ImageMinification,
  FlattenTolerance,
  SpriteSheet,
  RenderTarget,
} from '@weasel-js/renderer';
// Uniform-grid sprite sheet layout: frame index → `ImageDrawCommand.source`.
export { frameRect } from '@weasel-js/renderer';
// Floats per sprite in a `SpritesDrawCommand.sprites` array — a consumer
// cannot pack one without it.
export { SPRITE_STRIDE } from '@weasel-js/renderer';
// Full-screen effect passes. Here rather than only on the `/renderer` subpath
// because `RenderLayer.effects` is on this barrel, and a consumer typing that
// field should not have to reach past it for the values that go in it.
export { blur, vignette, registerEffect } from '@weasel-js/renderer';
// The view's matrix. On this entry so a custom layer need not reach into the
// renderer subpath for it; which layers apply it themselves is on `RenderLayer.space`.
export { viewToMat3 } from '@weasel-js/renderer';

// Draw-command culling, the scene slot's `cull` option, for a custom layer to
// run over its own output.
export { cullDrawCommands } from '@weasel-js/renderer';

// An id frame's read-back, and the coverage mask of some of its ids — what
// `pickAt` and `RasterSession.renderIds` stand on.
export { idMask, MAX_PICK_ID, type IdBuffer } from '@weasel-js/renderer';

// The renderer's 3x3 matrix namespace, on this entry beside `GlMat3`, the type it works on.
export { mat3 } from '@weasel-js/renderer';

// Baked MSDF font registration: the atlas tier a `TextDrawCommand` draws from.
export { registerFont, warmFonts, type FontVariant, type FontRequest, type RegisterFontOptions } from '@weasel-js/font';

// Canvas-sourced dynamic SDF fonts: the tier for an installed machine font
// with no baked atlas. Which tier serves a variant is on `registerCanvasFont`.
export {
  registerCanvasFont,
  isCanvasFont,
  unregisterCanvasFont,
  refreshCanvasFont,
  subscribeGlyphReady,
} from '@weasel-js/font';

// CSS font-family helpers for setting DOM text beside canvas text. Which face
// each one names is on its own doc.
export { cssFamilyName, cssFontFamily, cssFontFamilyLoading } from '@weasel-js/font';

// Outline text tier: glyphs drawn as real geometry by the path renderer, its
// registries, and access to installed fonts' bytes. When outlines draw is on
// `registerFontOutlines`; what local font access needs is on `enableLocalFontOutlines`.
export {
  registerFontOutlines,
  unregisterFontOutlines,
  hasFontOutlines,
  outlineStatus,
  loadFontOutlines,
  listFontOutlines,
  fontRegistry,
  fontOutlineRegistry,
  enableLocalFontOutlines,
  canQueryLocalFonts,
} from '@weasel-js/font';
export type {
  FontFamilyFaces,
  OutlineFaceInfo,
  OutlineSource,
  OutlineStatus,
  FontStyle,
  LocalFontOutlinesResult,
  FaceMetrics,
  FaceRuleMetrics,
  FaceScriptMetrics,
  FontEntry,
  LocalFontOutlinesOptions,
  RegisterFontOutlinesOptions,
  BmFont,
  OutlineParser,
  BmFontChar,
  BmFontCommon,
  BmFontInfo,
  BmFontKerning,
  OutlineFace,
  FaceEmbedding,
} from '@weasel-js/font';
export type { TextureHandle } from '@weasel-js/paint';

// Custom tool cursors. `Tool.cursor`, `Action.cursor`, `Action.activeCursor`
// and `AffordanceRegion.cursor` all take a `CursorSpec`, so the type and the
// baker reach consumers from here rather than through a second import.
// Named, not `export *` — a star re-export of an external package survives
// typecheck and emits no binding in the bundle.
export {
  cursorFor, cursorCss, resolveCursor, bakeCursor, CURSOR_ANGLE_STEPS, CURSOR_MAX_CSS_PX,
} from '@weasel-js/cursor';
export type {
  CursorSpec,
  CursorGlyphSpec,
  CursorGlyphName,
  CursorGlyphSelection,
  SlottedCursorGlyphName,
  CursorGlyph,
  ResolvedCursor,
  BakeOptions,
  CursorForOptions,
  CursorMarkName,
  CursorMarkSlot,
  CursorPath,
  CursorSizing,
  PaintedOverride,
  CursorGlyphOptions,
} from '@weasel-js/cursor';
export { createCursorSink, createPaintedCursorState } from '@weasel-js/cursor';
export type {
  CursorSink,
  CursorSinkTarget,
  PaintedCursor,
  PaintedCursorFrame,
  PaintedCursorState,
} from '@weasel-js/cursor';
export { createPaintedCursorLayer, PAINTED_CURSOR_LAYER_ID } from '../canvas/layers/paintedCursorLayer';
export type {
  LayersMap,
  CanvasLayers,
  SceneSlotLayers,
  SelectionOverlaySlotConfig,
  PathEditingOverlaySlotConfig,
  DispatcherOverlaySlotConfig,
  LayerSlotValue,
  StandardSlotConfig,
} from '../canvas/layers/layerSlots';
export type { SceneSlotConfig } from '../canvas/sceneSlot/buildSceneLayer';
export type { DispatcherOverlayStyle } from '../canvas/SceneCanvas/useDispatcherOverlayLayer';
export type { BuiltinToolId } from '../canvas/SceneCanvas/SceneCanvas';
export type { FeatureBindingOptions, FeaturePreset, PresetBuild, PresetComponentProps, PresetNodeShape } from '../canvas/SceneCanvas/features';
export type { CanvasPickers, PresetBuildContext } from '../canvas/SceneCanvas/presetBuild';
export type { SceneCanvasToolOptions } from '../canvas/SceneCanvas/toolProps';
export {
  createNodeKindPreset, nodeTraitsOf, type NodeKindPresetSpec, type NodeTraitBase, type NodeTraits,
} from '../canvas/SceneCanvas/nodeTraits';
export { describePresets, isAtom, type PresetDescription } from '../canvas/SceneCanvas/describePresets';
export { rotateAboutAabbCenter, VIEW_TOOLS } from '../canvas/SceneCanvas/SceneCanvas';
export { BASELINE_ACTIONS, BASELINE_ACTION_IDS, PRESET_CHROME, PRESET_OWNED_CHROME } from '../canvas/SceneCanvas/presets';
export { KIT_SHAPE_KINDS, kitShapeKindsOf, SHAPE_KINDS } from '../core/shapeKinds';
export type {
  BuiltinShapeToolId, KitInsertShape, ShapeKind, ShapeKindDescriptor, ShapeKindFlag, ShapeKindsWhere,
} from '../core/shapeKinds';
export type { InsertExtrasByKind, InsertNodeFactory, InsertNodeFactories, InsertedGroup, InsertedNode, KitInsertExtrasByKind, KitInsertKind, PreviewPathsDep } from '../canvas/deps';
export { useTransformFollower } from '../canvas/deps';
export type {
  SceneToAdapterOptions,
  SceneAdapterSelection,
} from '../canvas/sceneAdapter/sceneAdapter';
export type { ContributionRouting, Eligibility, EligibilityState, HeldModifier, HotkeyTrigger, OverlayPosition, ToolPresentation } from '@weasel-js/routing';
export type { Contribution, ContributionChrome } from '../tools/overlayBinding';
export type { ContributionDeps } from '@weasel-js/routing';
export { assembleEntries, liveScope, scopeBindings, createModeShortcutsContribution, createModeMachineShortcuts, modeShortcutSpec } from '@weasel-js/routing';
export type { AssemblyInputs } from '@weasel-js/routing';
export type { ModeMachineShortcutsOptions, ModeShortcutHandlers } from '@weasel-js/routing';
export { captureGesture, captureKey, createKeymapStack, describeKeymap, KEYMAP_HOLD, createKeymapContribution, keymapLeaderBindingId, keymapLeaderId, keymapActionShortcuts, keymapShortcuts } from '@weasel-js/routing';
export { holdPreview, holdPreviewId } from '@weasel-js/routing';
export type { CaptureGestureOptions, CaptureKeyOptions, CaptureKind, CapturedSpec, DescribeKeymapOptions, KeymapDef, KeymapDescription, KeymapRow, KeymapStack, KeymapUnbound, KeymapVerdict, OpenKeymap } from '@weasel-js/routing';
export { bindingSpec, held, key, keySpecRoute, unbound } from '@weasel-js/gestures';
export type { BindingOverrideInput } from '@weasel-js/gestures';
export { mergeContributions } from '../canvas/extension/surfaceContribution';
export type { SurfaceContribution, ContributionDepReader, ContributionFrameCtx } from '../canvas/extension/surfaceContribution';
export { KIT_VERSIONS, checkRequirements, satisfiesRange } from '../canvas/extension/kitRequirements';
export type { KitVersions, KitRequirements, RequirementMismatch } from '../canvas/extension/kitRequirements';
export type { VersionCheck } from '../canvas/SceneCanvas/useContributionRoles';
export type { InsertOverlayStyle } from '../tools/builtin/marquee';
export type { InsertPoint } from '../interactions/gestures/types';
export type {
  AnimateToBoundsOptions,
  ViewAnimationApi,
  ViewAnimationOptions,
  ViewChannel,
} from '../core/viewport/useViewAnimation';
export type { UseHandToolOptions } from '../tools/builtin/hand/useHandTool';
// UseWheelPanToolOptions and WheelPanInertiaConfig removed (useWheelPanTool dissolved).
export type { UseSceneTrivialOptions } from '../core/scene/useScene';
export type { DefaultLayer } from '../core/scene/trivialScene';
export { shapePathOf } from '../canvas/nodeShapes/shapePainter';
export { textCommand, textCommandFromRuns, textCommandFromRunsInto, textCommandFromPose } from '@weasel-js/renderer';
export { laidOutText, type LaidOutText } from '@weasel-js/renderer';
export { paintsGroupBox, type GroupBoxData } from '../canvas/nodeShapes/groupBoxPainter';
export type { Vec2 } from '../core/geometry/vec2';
export type { Rect } from '@weasel-js/geom';

// The read-only surface each kit registry hands out (`paintKindRegistry`,
// `markerRegistry`, `fontRegistry`, …), and the store behind it.
export { createReflectable, createExtensionRegistry, ExtensionConflictError } from '@weasel-js/registry';
export type {
  ExtensionRegistry,
  ExtensionRegistryOptions,
  ExtensionRegisterOptions,
  Reflectable,
  Reflection,
  ReflectedEntry,
  Registrant,
  RegisterOptions,
} from '@weasel-js/registry';

// Types the signatures above name from sibling packages, so a consumer names them from core too.
export type { InterpolatorFactory } from '@weasel-js/animator';
export type { Platform } from '@weasel-js/gestures';
export type { EnterModeArgs, ModeMachine } from '@weasel-js/modes';
export type { OwnedExtensionRegistry, PushOptions, ReflectableOptions } from '@weasel-js/registry';
export type { DeviceScale, ProgramLookup } from '@weasel-js/renderer';
export type { CaptureThresholds, ContributionRoles } from '@weasel-js/routing';

export type { DropShadow, ProgramSourceRegistry, ShaderStage } from '@weasel-js/renderer';
export type {
  FontVariantCaps, InkCells, LaidOutCell, LaidOutLineBox, LaidOutRuns, PlacedGlyph, ResolvedRun, RunSourceMap, ShapedCluster, StyledRun, TextAlign, TextDirection,
  TextFit, TextPaint, TextPose, TextStyle, TextTransform, TextVerticalAlign,
} from '@weasel-js/text';
