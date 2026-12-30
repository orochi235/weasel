# `core.canvas.part1_2`

**SHA** `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`  
**Lens** Option propagation and defaults across public entry points, followed by user-visible correctness and reliability. All 29 reviewed files matched the commit.

| Pass | New | Cumulative |
| --- | ---: | ---: |
| 1 | 4 | 4 |

## CANVAS-SAMPLE-01 — Layer sampling changes image filtering

- **Location** `packages/core/src/canvas/layerSample.ts:90`
- **Severity** Medium
- **Behavior** Sampling a downscaled image can return a different color from the pixel on the canvas. For example, a canvas configured with `imageMinification: 'linear'` can show a different color at a fine image detail than the sampler returns.
- **Evidence** `createLayerSampler` accepts `RasterSessionOptions`, which configures the raster context source. Its `renderCommands` call at line 98 passes only the screen and view matrices. The raster session constructs its renderer with `imageMinification: 'mipmap'`, while the live canvas forwards the caller’s `imageMinification` through `useCanvasPaint`.

## CANVAS-PATH-01 — Selection bounds drop the parent transform from override paths

- **Location** `packages/core/src/canvas/derivedPath.ts:311`
- **Severity** Medium
- **Behavior** A child showing a path override under a rotated or skewed container can have selection handles that sit away from the drawn path.
- **Evidence** `withDerivedPaths` at lines 259–263 preserves the composed frame for an override path by skipping `withoutInheritedFrame`. The bounds adapter resolves that same override path, then calls `derivedFramePose` for every nested node in a composing scene. `drawnBounds.ts:128` uses this reduced frame to position the bounds, dropping the container transform that painting still applies.

## CANVAS-BOUNDS-01 — Derived-path bounds mismeasure screen-pixel strokes in transformed frames

- **Location** `packages/core/src/canvas/drawnBounds.ts:130`
- **Severity** Medium
- **Behavior** Under an anisotropic zoom, a rotated derived path with a fixed-pixel stroke can have selection bounds that cut through its visible stroke or extend past it.
- **Evidence** `derivedBoundsOf` computes the frame used to position the path at line 128, then supplies `inkCtx` with an untransformed zero rectangle. `inkCtx` uses that rectangle’s identity transform when building the screen matrix for per-axis scales. The derived painter measures the stroke with that matrix, so a quarter turn that swaps the screen axes leaves the stroke measured against the wrong axis.

## CANVAS-RANGE-01 — Range selection uses the untransformed box of a computed path

- **Location** `packages/core/src/canvas/centersBetween.ts:48`
- **Severity** Medium
- **Behavior** A range extending to a rotated computed path can include or omit nearby objects incorrectly because the endpoint contributes its pre-rotation box.
- **Evidence** The scene picker supplies both the computed path and its paint pose to `boxQuery`. The computed-path branch records `boundsOfPath(derived)` directly, omitting the pose transform. The range filter at lines 34–39 then uses that box to set the selection limits and calculate candidate centers.

## Files read

- `packages/core/src/canvas/commandRasterizer.ts`
- `packages/core/src/canvas/hud.module.css`
- `packages/core/src/canvas/layerSample.ts`
- `packages/core/src/canvas/drawnBounds.ts`
- `packages/core/src/canvas/inheritedPaints.ts`
- `packages/core/src/canvas/canvasExtension.ts`
- `packages/core/src/canvas/kitRequirements.ts`
- `packages/core/src/canvas/doubleClickTarget.ts`
- `packages/core/src/canvas/canvasRenderer.ts`
- `packages/core/src/canvas/insertPreviewExtent.ts`
- `packages/core/src/canvas/defaultDrawOne.ts`
- `packages/core/src/canvas/canvasBackend.ts`
- `packages/core/src/canvas/buildSceneTree.ts`
- `packages/core/src/canvas/drawEnvelope.ts`
- `packages/core/src/canvas/centersBetween.ts`
- `packages/core/src/canvas/canvasRefusals.ts`
- `packages/core/src/canvas/canvasBackendContext.ts`
- `packages/core/src/canvas/layerOrder.ts`
- `packages/core/src/canvas/canvasProps.ts`
- `packages/core/src/canvas/canvasViewProps.ts`
- `packages/core/src/canvas/gestureBounds.ts`
- `packages/core/src/canvas/copiesAbove.ts`
- `packages/core/src/canvas/layerHover.ts`
- `packages/core/src/canvas/contentBounds.ts`
- `packages/core/src/canvas/inkBoxes.ts`
- `packages/core/src/canvas/derivedPath.ts`
- `packages/core/src/canvas/devtoolsLabel.tsx`
- `packages/core/src/canvas/hostAnchor.ts`
- `packages/core/src/canvas/contextAttributes.ts`

<!-- done: 4 findings, files read: 29 -->
