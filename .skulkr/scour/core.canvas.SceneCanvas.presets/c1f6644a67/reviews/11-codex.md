## Preset ordering can silently violate an include dependency
- where: packages/core/src/canvas/SceneCanvas/presetOrder.ts:39 (orderPresets)
- scenario: A includes B and refines D, while C includes D and refines B. Passing features [A, C] starts placement at B, descends through C, D and A, then silently skips the still-open B on A's include edge. The result A, D, C, B puts A before its included B. The four constraints form a cycle and resolution should throw.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: in-progress presets count as placed on include edges
- confidence: sure

## Preset builds run against the previous render's canvas values
- where: packages/core/src/canvas/SceneCanvas/presetBuild.ts:137 (usePresetBuilds)
- scenario: A host switches from a preview scene to an editing scene and enables a custom preset in the same render. A build that reads ctx.scene() to construct its contribution sees the preview scene. useLatest updates only in the commit, and the result is cached, so subsequent renders keep the incorrectly constructed contribution. The build should see the canvas being built.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: render-time build reads committed refs
- confidence: sure

## A mounted canvas retains all replaced preset build closures
- where: packages/core/src/canvas/SceneCanvas/presetBuild.ts:90 (buildsMadeIn)
- scenario: A host declares an inline preset build that captures the current document settings, with no toolOptions. Updating settings supplies a new function, and the canvas builds it but also retains every prior function and its output in the context's Map. A long-lived canvas accumulates obsolete settings, tools and contributions.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: strong cache for all historical build functions
- confidence: sure

## Sharing a build function can conceal a conflicting tool offer
- where: packages/core/src/canvas/SceneCanvas/presetBuild.ts:138 (usePresetBuilds)
- scenario: Presets A and B use the same build callback to offer a tool called inspect. C refines only A and supplies a different inspect in its own tools. With features [A, B, C], the build's output is attributed only to A, so C wins silently. C and B disagree and neither refines the other, so the merge should throw. Reordering A and B can expose the conflict.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas/features.ts
- size: function
- cause: deduplicating build execution drops ownership
- confidence: sure

## Failed preset painter installation leaves earlier painters registered
- where: packages/core/src/canvas/SceneCanvas/presetTraits.ts:125 (usePresetShapes)
- scenario: A canvas enables presets containing an ordinary new painter followed by one whose id is already held by a different painter in the scene registry. The second registration throws, so the effect never returns its cleanup. The first painter remains installed after the failed canvas is removed and can paint on another canvas of the same scene. A failed installation should release every registration it acquired.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: batch registration has no rollback on throw
- confidence: sure

## Derived paths are rejected at their drawn location after a pose transform
- where: packages/core/src/canvas/SceneCanvas/scenePointQuery.ts:39 (scenePointQuery)
- scenario: A derived node has a path well away from its placeholder pose and a 90-degree rotation around that pose. The painter draws the path rotated, and the pick source supplies the pose frame used for that drawing. A click well inside the rotated path but away from the unrotated one is rejected by poseContains before shapeCoversPoint can test the framed silhouette. The drawn path should be clickable.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas/poseGeometry.ts
- size: function
- cause: derived-path prefilter skips the pose frame
- confidence: sure

## Sheared copies can be picked beyond the configured screen tolerance
- where: packages/core/src/canvas/SceneCanvas/scenePointQuery.ts:70 (scenePointQuery)
- scenario: At unit camera scale, shear a triangle copy by x' = x + y, y' = y. Its source diagonal x + y = 100 becomes the vertical edge x' = 100. On the outside near that edge's midpoint, a point 5 screen pixels away measures 5 / sqrt(3) in the diagonal metric passed to bareQuery, so a 4 px tolerance admits it. The same screen gap on the drawn edge should miss.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas/poseGeometry.ts, packages/core/src/core/viewport/screenSlop.ts
- size: design
- cause: per-axis scales discard shear cross terms
- confidence: sure

## Content margin uses the old zoom when a camera write changes scale
- where: packages/core/src/canvas/SceneCanvas/sceneViewBounds.ts:44 (sceneViewBounds)
- scenario: A 100 px canvas starts at unit scale showing a 100-world-unit-wide document from x = 0. With a 200 px content margin, an imperative camera write that zooms to 2x and pans to x = -150 is accepted. This puts the viewport edge 300 screen pixels left of the document. The previous view was already inside the content bounds, so the new view should stop at a 200 px margin, x = -100.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/useCanvasView.ts
- size: function
- cause: content padding uses the source scale for a destination constraint
- confidence: sure

## A snapshot from a newer format is mistaken for a live scene
- where: packages/core/src/canvas/SceneCanvas/sceneProps.ts:19 (SceneCanvasSceneProps)
- scenario: A host uses the documented JSON import with systemLayers and nodes from a snapshot stamped version 4. The prop accepts the imported shape, but useBakedScene only recognizes versions 1 through 3 and casts the object to a live scene. Canvas setup then uses scene methods the object lacks instead of reporting the unsupported version through snapshot validation.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/useBakedScene.ts
- size: function
- cause: snapshot dispatch uses the supported version test as a live-scene discriminator
- confidence: sure

## A custom select picker can select a node outside the hit stack
- where: packages/core/src/canvas/SceneCanvas/selectToolProps.ts:17 (SceneCanvasSelectTool)
- scenario: An Alt-cycle picker returns the next id in a saved stack after one of those nodes has moved elsewhere. Pressing a point that still hits another node invokes the callback, and select.pick uses the returned id directly. A visible, unlocked node elsewhere on the canvas becomes selected even though the prop promises to choose among the current hits.
- evidence: read
- severity: low
- fix: packages/editing/src/tools/select/usePickerSelectTool.ts
- size: function
- cause: custom picker result is not checked against current hits
- confidence: sure

## Preset components publish insert dependencies for the previous scene
- where: packages/core/src/canvas/SceneCanvas/presetBuild.ts:105 (usePresetBuilds)
- scenario: Keep the editing insert preset enabled and switch the live scene prop from document A to document B. InsertDeps reads canvas.scene(), canvas.adapter() and canvas.insertNodeFactories() during render, while the build context still points to the last committed render. Its insert dep closes over A and the old adapter even after B is drawn. An insert before the next render can write to A. Changing just insertNodeFactories likewise gives the dep the previous factory.
- evidence: read
- severity: high
- fix: packages/editing/src/deps/presetDeps.tsx, packages/editing/src/deps/insert.ts
- size: design
- cause: preset component render consumes commit-time getters
- confidence: sure

## Inherited drawnNow prop overrides the root view alone
- where: packages/core/src/canvas/SceneCanvas/props.ts:78 (SceneCanvasProps)
- scenario: A consumer supplies the inherited drawnNow prop to report a custom LOD rung for an overlay, in the main view and a CanvasView. The pass-through overwrites the root Canvas's internally supplied drawnNow. CanvasView obtains the canvas's internal reader from its provider and never calls the prop. The same supported declaration gives the two chrome readers different answers about the custom rung.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas.tsx, packages/core/src/canvas/SceneCanvas/canvasPassThrough.ts
- size: design
- cause: internal per-view reader is also exposed as an inherited root override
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
<!-- done: 12 findings, files read: 19 -->
