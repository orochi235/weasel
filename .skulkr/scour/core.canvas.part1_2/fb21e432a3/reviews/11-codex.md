## A completely clipped range endpoint can still anchor Shift-selection
- where: packages/core/src/canvas/centersBetween.ts:34 (centersAmong)
- scenario: Select a child, then pan its clipping container so that the child is entirely outside the clip. Shift-click a visible node some distance away. The range query records the child's box in hits before pickReach rejects it at the clip. centersAmong finds the stale endpoint in boxes and selects intervening nodes even though an unreachable endpoint should produce an empty range.
- evidence: read
- severity: medium
- size: line
- cause: endpoint validation uses pre-clip hits
- confidence: sure

## Range selection skips nodes visible only in a copy
- where: packages/core/src/canvas/centersBetween.ts:54 (boxQuery)
- scenario: A symmetry group's child sits outside a stationary ancestor's clip as authored, but a translated copy puts the child inside that clip between two visible range endpoints. A point pick can hit the copy. The range query supplies no inCopy hook, so pickReach tests only the authored position and Shift-selection passes over the child.
- evidence: read
- severity: medium
- size: function
- cause: range query omits copy traversal and coordinate conversion
- confidence: sure

## A released renderer lease can still notify subscribers of a device arrival
- where: packages/core/src/canvas/canvasRenderer.ts:211 (createRenderer)
- scenario: Subscribe to restoration, bind a WebGPU surface while requestRendererDevice is pending, and release the lease before the promise resolves. The callback still emits when the device arrives, so a subscriber that repaints on restoration can recreate the renderer after release.
- evidence: read
- severity: low
- size: function
- cause: pending device notification survives release
- confidence: sure

## A refused standalone WebGPU bind can block a valid shared-pane bind
- where: packages/core/src/canvas/canvasRenderer.ts:269 (leaseCanvasRenderer)
- scenario: Ask for explicit webgpu on a canvas when no device is available. Then reuse that same element for a paintInto pane under a provider that still requests webgpu. Shared panes are supposed to ask for WebGL 2, and the element has opened no context. The refusal for the original webgpu request short-circuits the bind before chooseBackend can select WebGL 2.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/canvasRefusals.ts
- size: function
- cause: refusal cache checked before shared backend selection
- confidence: sure

## An outline clip on a derived container inherits its parent's turn twice
- where: packages/core/src/canvas/buildSceneTree.ts:301 (visitBelow)
- scenario: In a scene with composed frames, rotate a group holding a mark that derives an asymmetric outline from a sibling and clips its own children to that outline. The dependency lookup already returns the sibling in the rotated frame. withDerivedPaths cancels the inherited turn before painting the mark, but the clipping path goes straight into ownClipOf, where findShapeSilhouette applies the full folded pose again. The children are clipped at a different position from the visible outline.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/derivedPath.ts, packages/core/src/canvas/sceneSlotWiring.ts, packages/core/src/canvas/sceneSlotWalk.ts
- size: design
- cause: clip lookup and paint consume different path frames
- confidence: sure

## Content bounds measure screen-sized outline clips at the wrong parallax scale
- where: packages/core/src/canvas/contentLevels.ts:91 (ContentLevels.clipBoxOf)
- scenario: Use a screen-sized text outline to clip a child on a parallax plane with zoom: 0, then zoom the root canvas to 4×. buildSceneTree lays out the outline at the plane's 1× scale. ContentLevels lays it out at 4× and only afterward converts the result out of the plane. The content bounds can cut away parts of the child that actually draw through the glyphs.
- evidence: read
- severity: medium
- size: function
- cause: camera scale used for plane-local clip geometry
- confidence: sure

## Derived path bounds mismeasure screen-pixel strokes on turned nodes
- where: packages/core/src/canvas/drawnBounds.ts:142 (derivedBoundsOf)
- scenario: Draw a derived straight line with a 10 px stroke, rotate its own pose 90 degrees, and view it at scale { x: 1, y: 4 }. A horizontal local line becomes vertical on screen, so its normal scales along screen x. The bounds measure its local normal using screen y instead, then rotate that too-thin box. Selection chrome underestimates the line's visible width.
- evidence: read
- severity: medium
- size: line
- cause: stroke measurement omits the derived path's frame
- confidence: sure

## A mark container's label can be covered by its children
- where: packages/core/src/canvas/defaultDrawOne.ts:86 (defaultDrawOne)
- scenario: Use a mark with children, supported by scene.nodes.test.ts, and give it a label. Put an opaque child over the parent's label anchor on the same layer. The default painter emits the mark's label in the under-children pass, so the child covers it. The documented default draws a container's label over its children.
- evidence: read
- severity: low
- size: line
- cause: label overlay limited to structural groups
- confidence: sure

## Shift-selection uses the unturned box for derived geometry
- where: packages/core/src/canvas/centersBetween.ts:49 (boxQuery)
- scenario: A derived line centered at (40, 0) rotates 90 degrees around the node's placeholder at the origin, so it draws near (0, 40). Shift-select between two visible nodes whose span surrounds (0, 40). The line is omitted because boxQuery bounds the raw derived path at (40, 0), even though the pick source provides the pose that turns it.
- evidence: read
- severity: medium
- size: line
- cause: derived path bounds omit the pick pose's turn
- confidence: sure

## Shift-selection tests screen-sized text clips at unit zoom
- where: packages/core/src/canvas/centersBetween.ts:54 (boxQuery)
- scenario: At 4× zoom, enter a container that clips to its screen-sized lettering and Shift-select between visible children. Range selection supplies no scale, so pickWalk resolves the letter outlines at their unit-zoom size. It can include a child behind the clip because the incorrectly enlarged glyph covers its box.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/useScenePickers.ts
- size: function
- cause: range query omits camera scale
- confidence: sure

## An output grid moves a path override only in scenes with composed frames
- where: packages/core/src/canvas/derivedPath.ts:68 (sceneOverridePathAt)
- scenario: In an absolute-pose scene with a drawn quantization rule, animate a rect-posed path with a presentation override carrying both pose and path. When the rule snaps the drawn box to a different position, buildSceneTree passes that box to the painter. The absolute-pose branch discards it and draws the path at its unsnapped position. The same node at the root of a composing scene rebases the path to the snapped box.
- evidence: read
- severity: medium
- size: function
- cause: rebasing to the actual paint pose is conditional on composition
- confidence: sure

## Files read

packages/core/src/canvas/buildSceneTree.ts
packages/core/src/canvas/canvasBackend.ts
packages/core/src/canvas/canvasBackendContext.ts
packages/core/src/canvas/canvasExtension.ts
packages/core/src/canvas/canvasProps.ts
packages/core/src/canvas/canvasRefusals.ts
packages/core/src/canvas/canvasRenderer.ts
packages/core/src/canvas/canvasViewProps.ts
packages/core/src/canvas/centersBetween.ts
packages/core/src/canvas/commandRasterizer.ts
packages/core/src/canvas/contentBounds.ts
packages/core/src/canvas/contentLevels.ts
packages/core/src/canvas/contextAttributes.ts
packages/core/src/canvas/copiesAbove.ts
packages/core/src/canvas/defaultDrawOne.ts
packages/core/src/canvas/derivedPath.ts
packages/core/src/canvas/devtoolsLabel.tsx
packages/core/src/canvas/doubleClickTarget.ts
packages/core/src/canvas/drawEnvelope.ts
packages/core/src/canvas/drawnBounds.ts
packages/core/src/canvas/drawnGhosts.fixture.ts

<!-- done: 11 findings, files read: 21 -->
