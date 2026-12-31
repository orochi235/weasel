## A rejected anchor edit reports success
- where: packages/core/src/canvas/deps/editAnchors.ts:261 (pathAccess.applyEdit)
- scenario: An anchor command builds an edit for an existing path and the scene adapter refuses the batch by returning false. The dep returns true anyway, so the command helper in packages/path-tools/src/pathEdit/anchorEditing.ts reports success even though the path and anchor selection did not change.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: discarded batch result
- confidence: sure

## An abandoned entered-group store stays subscribed to the scene
- where: packages/core/src/canvas/deps/enteredGroup.ts:74 (createEnteredGroup.syncWatch)
- scenario: Mount a canvas with a separate store from the documented createEnteredGroup(scene) constructor. Enter a group, then unmount the canvas and discard the store while retaining the scene. The last subscriber's cleanup leaves the scene subscription installed because the chain is nonempty. The scene retains the abandoned store and refreshes it on later edits. Repeating the mount sequence accumulates abandoned stores.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: scene watch outlives all store subscribers
- confidence: sure

## A lasso can select a mark whose visible portion lies outside the lasso
- where: packages/core/src/canvas/deps/hitTestArea.ts:176 (regionPickQuery.clipAdmits)
- scenario: A filled 100-by-100 mark is visible only through a clip at x=75–85 and y=75–85. Draw a triangular intersect lasso with vertices (0,0), (100,0), and (0,100). The clip overlaps the lasso's bounding box, and the lasso overlaps the unclipped mark, so both checks pass. The visible clip lies entirely outside the triangle, so the mark should be excluded.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: clip tested against lasso bounds instead of lasso geometry
- confidence: sure

## A held color sampler uses obsolete render options and can reopen a disposed renderer
- where: packages/core/src/canvas/deps/colorAt.ts:48 (useColorAtDepSource)
- scenario: A consumer holds the function returned by registry.get('colorAt'), as the browser test does across samples, then changes flattenTolerance on the mounted canvas. The old function reads the latest layers and view but calls the old sampler, which the effect has disposed. LayerSampler.sample can open a new renderer after disposal, so the held function samples with the old precision and the hook has no cleanup left for that reopened renderer.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: returned callback captures the sampler across option changes
- confidence: sure

## The eyedropper drops the canvas's configured image minification
- where: packages/core/src/canvas/deps/colorAt.ts:37 (useColorAtDepSource)
- scenario: Set the supported SceneCanvas imageMinification prop to 'linear' and use the eyedropper over a whole high-frequency bitmap drawn at one-quarter size on a page-painted canvas. The visible Canvas uses linear filtering. The SceneCanvas sampling source omits the prop, so the dep uses 'auto', which uses mipmaps at that size and can return a different pixel color.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas/SceneCanvasInput.tsx, packages/core/src/canvas/SceneCanvas/useSceneColorAt.ts
- size: function
- cause: image minification omitted from the sampling source
- confidence: sure

## Files read

packages/core/src/canvas/deps/changes.ts
packages/core/src/canvas/deps/chromeRules.ts
packages/core/src/canvas/deps/colorAt.ts
packages/core/src/canvas/deps/debug.ts
packages/core/src/canvas/deps/dispatchSources.ts
packages/core/src/canvas/deps/dispatcher.ts
packages/core/src/canvas/deps/editAnchors.ts
packages/core/src/canvas/deps/enteredGroup.ts
packages/core/src/canvas/deps/geometryProjection.ts
packages/core/src/canvas/deps/hitTestArea.ts
packages/core/src/canvas/deps/index.ts
packages/core/src/canvas/deps/ingestion.ts
packages/core/src/canvas/deps/insertFactories.ts
packages/core/src/canvas/deps/insertParent.ts

<!-- done: 5 findings, files read: 14 -->
