# core.canvas.SceneCanvas.part1_1

**SHA** `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`  
**Lens** Defensive correctness and reliability, starting with agreement between user-facing contracts and actual results. All 18 listed files matched the frozen commit. The findings are based on source inspection.

| Pass | New findings | Cumulative findings |
| --- | ---: | ---: |
| 1 | 3 | 3 |

## SCENE-CANVAS-DASH-WIDTH — Changing stroke width loses the named dash style

**Location** `packages/core/src/canvas/SceneCanvas/defaultNodeProperties.ts:173`  
**Severity** Medium

**Behavior.** The Style control promises that a dashed or dotted style holds when the stroke width changes. Choosing Dashed at width 2 and then doubling the width leaves the original dash lengths in place. The panel reads the pattern back as Custom.

**Evidence.** The dash encoding computes the lengths from the current width only when writing the style. The Width field edits `data.stroke.width` independently, and `SelectionPanel/commitLeaf.ts:54` writes the edited field into the node data. The style reader then compares the unchanged dash array against the preset ratios at the new width in `packages/paint/src/paint.ts:369`.

## SCENE-CANVAS-FRAME-HOOK-ARRIVAL — A newly installed frame hook can wait indefinitely on an idle canvas

**Location** `packages/core/src/canvas/SceneCanvas/contributionFrameHooks.ts:74`  
**Severity** Medium

**Behavior.** After the canvas settles, moving a contribution’s existing callback from `beforePaint` to `afterPaint` installs the new phase subscription but leaves the callback waiting for an unrelated redraw.

**Evidence.** Lines 64–67 update the phase subscriptions. Lines 74–77 track both phases in one set keyed only by function identity, so the callback still counts as seen and the arrival logic skips `requestRedraw()`. The surface’s `subscribeFrame` only registers a listener, and its frame loop skips painting when the canvas is clean (`packages/core/src/canvas/useFrameLoop.ts:102` and `:131`).

## SCENE-CANVAS-COORD-TRACE-MAPPING — Coordinate traces attribute custom mappings to the default camera

**Location** `packages/core/src/canvas/SceneCanvas/coordTrace.ts:34`  
**Severity** Low

**Behavior.** An inspector can show a world point produced by a supported `clientToWorld` override alongside a content box and camera that did not produce it. The trace offers no indication that the override supplied the mapping.

**Evidence.** `packages/core/src/canvas/useClientToWorld.ts:21` returns the override’s result before invoking the default content-box and camera conversion. `packages/core/src/canvas/SceneCanvas/useSceneGestureDispatcher.ts:249` forwards the resulting point to the trace without identifying the conversion path. The trace independently measures the box and records it with the current camera as the mapping used.

## Files read

- `packages/core/src/canvas/SceneCanvas/coordTrace.ts`
- `packages/core/src/canvas/SceneCanvas/DepRegistryProviderIfRoot.tsx`
- `packages/core/src/canvas/SceneCanvas/PresetComponents.tsx`
- `packages/core/src/canvas/SceneCanvas/defaultNodeRouting.ts`
- `packages/core/src/canvas/SceneCanvas/SurfaceDeclarations.tsx`
- `packages/core/src/canvas/SceneCanvas/SceneCanvasInput.tsx`
- `packages/core/src/canvas/SceneCanvas/contributionFrameHooks.ts`
- `packages/core/src/canvas/SceneCanvas/devProps.ts`
- `packages/core/src/canvas/SceneCanvas/builtinToolSets.ts`
- `packages/core/src/canvas/SceneCanvas/PointerProviderIfRoot.tsx`
- `packages/core/src/canvas/SceneCanvas/DevHuds.tsx`
- `packages/core/src/canvas/SceneCanvas/actionProps.ts`
- `packages/core/src/canvas/SceneCanvas/CanvasKitProviders.tsx`
- `packages/core/src/canvas/SceneCanvas/brushOverlay.ts`
- `packages/core/src/canvas/SceneCanvas/canvasPassThrough.ts`
- `packages/core/src/canvas/SceneCanvas/ActionsProviderIfRoot.tsx`
- `packages/core/src/canvas/SceneCanvas/describePresets.ts`
- `packages/core/src/canvas/SceneCanvas/defaultNodeProperties.ts`

<!-- done: 3 findings, files read: 18 -->
