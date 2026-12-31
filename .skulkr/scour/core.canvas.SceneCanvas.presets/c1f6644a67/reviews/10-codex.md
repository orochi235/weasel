## Replacing a preset's build callback retains every previous build for the life of the canvas
- where: packages/core/src/canvas/SceneCanvas/presetBuild.ts:134 (usePresetBuilds)
- scenario: An app declares a custom preset inline with a build callback that closes over the current user configuration. Each configuration change supplies a new callback while toolOptions stays stable. The canvas builds the new tool and keeps the previous callback and its result in the context's Map indefinitely. Superseded callbacks and tools should be collectible once nothing uses them.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: strong keys in the per-context build cache
- confidence: sure

## A painter registration conflict leaves earlier painters installed after teardown
- where: packages/core/src/canvas/SceneCanvas/presetTraits.ts:125 (usePresetShapes)
- scenario: Two canvases share one scene. The first installs painter X. The second enables a preset with painter Y followed by a different painter with X's id. The effect registers Y, then the registry throws on X before the effect can return cleanup. An error boundary can remove the second canvas while the first keeps drawing and picking through the leaked Y painter.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: partial registration without rollback
- confidence: sure

## Cyclic preset includes silently produce an order that violates an inclusion
- where: packages/core/src/canvas/SceneCanvas/presetOrder.ts:38 (orderPresets)
- scenario: Two separately declared presets contain each other through mutable includes arrays, as can happen while wiring feature bundles. resolveFeatures deduplicates them and passes both to orderPresets. The placed guard skips the back edge, so the canvas runs both even though each requires the other to register first. It should reject the impossible ordering.
- evidence: read
- severity: low
- fix:
- size: function
- cause: in-progress placements treated as completed
- confidence: sure

## A sheared copy can miss a press inside the configured screen-pixel tolerance
- where: packages/core/src/canvas/SceneCanvas/scenePointQuery.ts:70 (scenePointQuery)
- scenario: Use the group copiesFromPose callback to draw a diagonal line y=x through the shear x'=x+y, y'=y, with a translation to separate the copy from the original. At unit zoom with shapePicking disabled and a 4 px tolerance, a press at copy-local source coordinates (4,-4) is 3.58 screen pixels from the middle of the drawn line. The query replaces the shear with a diagonal scale and measures 4.62 px, so it misses the copy.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas/poseGeometry.ts, packages/core/src/core/viewport/screenSlop.ts
- size: design
- cause: affine screen metric reduced to two axis lengths
- confidence: sure

## A combined pan and zoom can move outside the configured content margin
- where: packages/core/src/canvas/SceneCanvas/sceneViewBounds.ts:44 (sceneViewBounds)
- scenario: With content covering world x=0 through 1000, a 100 px canvas, and a margin of 20 px, start at x=400 at 0.5× and call setView with x=-35 at 1×. The current view does not already show any blank space left of the content. The clamp permits x=-35 because the bounds were expanded by 40 world units at the previous scale. The new view exposes 35 screen pixels of margin where the configured limit is 20.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/useCanvasView.ts
- size: function
- cause: proposed view clamped with the previous view's scale
- confidence: sure

## The selectTool.pickBest callback can select a node outside the hit set
- where: packages/core/src/canvas/SceneCanvas/selectToolProps.ts:19 (SceneCanvasSelectTool)
- scenario: With the select tool active, a consumer uses a cached candidate id in its Alt-cycle callback. After the candidate moves elsewhere, Alt-pressing a visible overlapping node passes the body route, and returning the stale candidate still selects that node. The documented hit-set restriction implies it cannot.
- evidence: read
- severity: low
- fix: packages/editing/src/tools/select/usePickerSelectTool.ts
- size: function
- cause: callback result used without checking hit membership
- confidence: sure

## SceneCanvas props export SceneCanvasLongPress twice
- where: packages/core/src/canvas/SceneCanvas/props.ts:16 (module exports)
- scenario: Typechecking the SceneCanvas props module encounters two explicit type re-exports of SceneCanvasLongPress from ./longPressProps and reports a duplicate export identifier. A single re-export exposes the type.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: duplicate explicit type re-export
- confidence: likely

## Files read

packages/core/src/canvas/SceneCanvas/poseRegistrars.tsx
packages/core/src/canvas/SceneCanvas/presetBuild.ts
packages/core/src/canvas/SceneCanvas/presetMerge.ts
packages/core/src/canvas/SceneCanvas/presetOrder.ts
packages/core/src/canvas/SceneCanvas/presetTraits.ts
packages/core/src/canvas/SceneCanvas/presets/baseline.ts
packages/core/src/canvas/SceneCanvas/presets/chrome.ts
packages/core/src/canvas/SceneCanvas/presets/index.ts
packages/core/src/canvas/SceneCanvas/presets/toolDriven.ts
packages/core/src/canvas/SceneCanvas/presets/view.ts
packages/core/src/canvas/SceneCanvas/presets/viewTools.ts
packages/core/src/canvas/SceneCanvas/props.ts
packages/core/src/canvas/SceneCanvas/sampleProps.ts
packages/core/src/canvas/SceneCanvas/scenePointQuery.ts
packages/core/src/canvas/SceneCanvas/sceneProps.ts
packages/core/src/canvas/SceneCanvas/sceneProps.typetest.ts
packages/core/src/canvas/SceneCanvas/sceneViewBounds.ts
packages/core/src/canvas/SceneCanvas/selectToolProps.ts
packages/core/src/canvas/SceneCanvas/shapeGeneratorProperties.ts

<!-- done: 7 findings, files read: 19 -->
