## Replacing a preset build retains every previous build and its output
- where: packages/core/src/canvas/SceneCanvas/presetBuild.ts:90 (usePresetBuilds)
- scenario: An app lets users switch a custom preset's configuration and supplies a new build closure capturing each configuration while keeping toolOptions unchanged. Each old build and its tools and contributions stay strongly reachable in the canvas context's Map, even after those entries are disabled or replaced. Retention grows with every change for the lifetime of the mounted canvas.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: strong cache keyed by build functions for the lifetime of the context
- confidence: sure

## A failed painter installation leaves earlier painters registered
- where: packages/core/src/canvas/SceneCanvas/presetTraits.ts:125 (usePresetShapes)
- scenario: A document already has a registered custom painter. Mount a canvas whose presets first add a different painter and then add a distinct painter object with the existing painter's id. The second registry.register throws, so the effect never returns cleanup for the first registration. After an error boundary removes the failed canvas, other canvases on the document still use its first painter.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: installation loop lacks rollback after a later registration throws
- confidence: sure

## Shift-click ranges in a secondary view select layers hidden in that view
- where: packages/core/src/canvas/SceneCanvas/presetBuild.ts:29 (CanvasPickers.between)
- scenario: Enable multiple selection and mount a CanvasView that hides the guides layer while view zero shows it. Click one visible mark and Shift-click another in the secondary view with a guide between their centers. The endpoint picks use the routed view, but the range walks view zero and can select the hidden guide. The range should use the secondary view's layer gate and camera.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas/useScenePickers.ts, packages/editing/src/tools/select/usePickerSelectTool.ts, packages/editing/src/tools/select/selectPick.ts, packages/editing/src/tools/select/selectDeep.ts
- size: design
- cause: the preset's range picker has no routed view parameter
- confidence: sure

## Shape picking uses the wrong screen distance on sheared copies
- where: packages/core/src/canvas/SceneCanvas/scenePointQuery.ts:71 (scenePointQuery.inCopy)
- scenario: At unit zoom, give a container a translated copy with linear map (x, y) → (x + y, y). A filled polygon in it has a long edge along x + y = 0, with ink on the negative side. Click on the positive side at source coordinates (3, 0), well within the polygon's pose box, with pickTolerancePx set to 2. The rendered edge is vertical and 3 CSS px away, but the diagonal substitute scales (1/√2, 1) put it √3 px away. The copy can take a press outside the configured slop.
- evidence: read
- severity: medium
- fix: packages/core/src/core/viewport/screenSlop.ts, packages/core/src/canvas/SceneCanvas/poseGeometry.ts, packages/core/src/canvas/nodeShapes/pickOutline.ts
- size: design
- cause: copy query replaces the full screen transform with independent axis scales
- confidence: sure

## A combined zoom and pan uses the previous zoom to enforce the content margin
- where: packages/core/src/canvas/SceneCanvas/sceneViewBounds.ts:44 (sceneViewBounds)
- scenario: A 100-pixel-wide canvas at 1× shows content spanning x = 0 to 100, with a 20-pixel content margin. Animate or set the camera to x = 80 at 2×. The requested right edge is x = 130, and it clamps to x = 120 using the previous scale. This leaves 40 screen pixels beyond the content. At the new zoom the right edge should be x = 110, which leaves 20 pixels.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/useCanvasView.ts
- size: function
- cause: the reach callback receives only the current camera and converts the margin at its scale
- confidence: sure

## Unsupported imported snapshots are treated as live scenes
- where: packages/core/src/canvas/SceneCanvas/sceneProps.ts:19 (SceneCanvasSceneProps)
- scenario: Import a saved JSON document with systemLayers and nodes from a newer weasel version and pass it to SceneCanvas as the prop documents. Its numeric version satisfies the relaxed type. isSerializedScene rejects the unsupported version before loadScene can diagnose it, so useBakedScene casts the JSON to a live Scene and callers fail on missing scene methods instead of reporting the unsupported snapshot version.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/useBakedScene.ts
- size: function
- cause: snapshot discrimination doubles as version validation
- confidence: sure

## A derived mark with its own rotation misses presses on its painted path
- where: packages/core/src/canvas/SceneCanvas/scenePointQuery.ts:39 (scenePointQuery.hits)
- scenario: A root connector derives a horizontal line from (20, 0) to (100, 0), has a painted stroke, and has a zero-size pose at the origin with its own 90-degree rotation. The renderer applies that frame and paints the line vertically. A press at (0, 60) is rejected against the unrotated derived path before shapeCoversPoint can test the framed silhouette. The derived painter declares NO_OVERFLOW, so the fallback cannot admit it.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas/poseGeometry.ts
- size: function
- cause: the derived-path pre-filter discards the node's own paint frame
- confidence: sure

## An impossible preset refinement is silently accepted when an include closes the cycle
- where: packages/core/src/canvas/SceneCanvas/presetOrder.ts:39 (orderPresets.place)
- scenario: Pass features [P, R], where Q includes P and R includes Q and refines P. The constraints require P before Q, Q before R, and R before P. Traversal starts at P, follows its refiner R, then R's include Q. Q's include P returns early because P is already marked placed. The result is Q, R, P, violating Q's include order. This combination should throw just as it does when traversal closes the cycle through a refinement edge.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the cycle check covers refinement edges only, while unfinished presets are marked placed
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

<!-- done: 8 findings, files read: 19 -->
