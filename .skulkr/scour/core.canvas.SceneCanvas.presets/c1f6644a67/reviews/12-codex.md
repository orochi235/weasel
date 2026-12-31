## Removed preset builds stay strongly retained for the lifetime of the canvas
- where: packages/core/src/canvas/SceneCanvas/presetBuild.ts:137 (usePresetBuilds)
- scenario: Switch a mounted canvas among dynamically generated feature configurations, each with a new build closure capturing its configuration, while leaving toolOptions unchanged. Every removed build and its tools and contributions stay reachable in the same context's Map, so repeated switches grow memory without bound. Stable builds that callers still hold can be reused without retaining discarded functions and outputs.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: strong keys in a long-lived per-context cache
- confidence: sure

## A painter conflict leaves earlier preset painters installed after the canvas fails
- where: packages/core/src/canvas/SceneCanvas/presetTraits.ts:125 (usePresetShapes)
- scenario: Mount a second canvas on a scene that already has a painter registered. Give the new canvas two preset painters, a new painter followed by a different entry using the existing painter's id. The second registration throws after the first has published, and the effect never returns its cleanup. The existing canvas continues drawing and picking with the leaked painter after an error boundary removes the failed canvas.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: partial registration without rollback
- confidence: sure

## A sheared copy misses points within the configured screen grab distance of a corner
- where: packages/core/src/canvas/SceneCanvas/scenePointQuery.ts:70 (scenePointQuery)
- scenario: Use pose picking at 1× with 4 px of tolerance and copy a 10×10 rect by the shear x' = x + y, y' = y. At screen point (10, -3.5), the nearest copied point is (10, 0), 3.5 px away. The inverse maps the pointer to (13.5, -3.5), and the two computed scales make the corner distance about 4.29 px, so the copy misses a press that is inside its grab band.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas/poseGeometry.ts, packages/core/src/core/viewport/screenSlop.ts, packages/core/src/canvas/NodeShape.ts
- size: design
- cause: diagonal scale approximation discards shear cross terms
- confidence: sure

## The select tool can select an id outside the canvas hit stack
- where: packages/core/src/canvas/SceneCanvas/selectToolProps.ts:19 (SceneCanvasSelectTool.pickBest)
- scenario: Implement Alt-cycling using a remembered overlap stack. After moving to another object, return an existing visible id from that previous stack. The current press passes the body-hit gate, then createPickerSelectTool sends the callback's result directly to select.pick, which can select the off-pointer object. The prop says the callback chooses only among hits under the current pointer.
- evidence: read
- severity: low
- fix: packages/editing/src/tools/select/usePickerSelectTool.ts
- size: function
- cause: override result bypasses hit-stack membership
- confidence: sure

## The features prop describes the view preset as required for navigation even when the hand tool works without it
- where: packages/core/src/canvas/SceneCanvas/props.ts:191 (SceneCanvasProps.features)
- scenario: Mount a canvas with defaultTools={['hand']} and no features. The tool-driven action list registers viewport.dragPan and the hand tool pans, contrary to the features prop's statement that only corePresets.view turns navigation on. The core README documents this configuration.
- evidence: read
- severity: low
- fix:
- size: line
- cause: view preset documentation omits tool-driven navigation
- confidence: sure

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

<!-- done: 5 findings, files read: 19 -->
