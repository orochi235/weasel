## A stand-in's over-children paint lands below the children its rung keeps in a copy
- where: packages/core/src/canvas/buildSceneTree.ts:364 (visit)
- scenario: Give a copying container a skip rung that keeps a child, and have its stand-in painter mark a label with overChildren. In the original, the label paints above the kept child. In each copy, pushUnderCopies emits the entire stand-in, including the label, before visitBelow emits the kept child's copy, so the child can cover the label.
- evidence: read
- severity: medium
- size: function
- cause: copied stand-in bypasses over-children split
- confidence: sure

## A failed shared-tile bind can block later whole-surface WebGPU rendering
- where: packages/core/src/canvas/canvasRenderer.ts:150 (createWebGL)
- scenario: A caller-owned canvas already has a WebGPU context opened by its host, so the kit has no remembered backend for it. Binding a shared tile with backend webgpu tries WebGL 2 and records a permanent refusal under webgpu. Binding the whole surface later with webgpu exits at isRefused, although it can use the existing WebGPU context.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/canvasRefusals.ts
- size: function
- cause: tile failure recorded against the whole-surface backend
- confidence: sure

## Moving a renderer lease can leave its old context-restoration listener attached
- where: packages/core/src/canvas/canvasRenderer.ts:267 (bind)
- scenario: Bind a canvas with an already-lost WebGL context, so renderer construction installs a restoration listener. Then bind a different canvas that is refused or waiting for its WebGPU device. The listener on the old canvas survives the move and its restoration still notifies the lease, which now points elsewhere.
- evidence: read
- severity: low
- size: function
- cause: restoration cleanup depends on successful replacement
- confidence: sure

## Range selection measures computed paths before their final pose transform
- where: packages/core/src/canvas/centersBetween.ts:49 (boxQuery)
- scenario: Rotate a rect-posed node with an asymmetric computed path, then use it as an endpoint of a select range. The range uses the unturned path's box, so it can take nodes beside the old position or miss nodes beside the visible endpoint. The same unturned box is used to reject the node against an ancestor clip.
- evidence: read
- severity: medium
- size: line
- cause: computed path is boxed without its pose frame
- confidence: sure

## Content bounds size outline clips at the camera zoom instead of their layer's zoom
- where: packages/core/src/canvas/contentLevels.ts:96 (ContentLevels.clipBoxOf)
- scenario: Put a container whose outline is screen-sized text on a parallax layer with a different effective zoom, and put content inside the text outline. Zoom-to-fit supplies the camera's scale and plane lookup. The bounds reader lays out the outline at the camera scale before mapping its path out of the plane, while the render walk lays it out at the layer scale. If the bounds reader makes the clip smaller, it can cut visible content out of the fit.
- evidence: read
- severity: medium
- size: function
- cause: outline scale is not converted to the clipping layer
- confidence: sure

## Output-grid snapping moves the pose but leaves an override path at its old position
- where: packages/core/src/canvas/derivedPath.ts:64 (sceneOverridePathAt)
- scenario: In a scene with absolute poses and an output grid, give a rect-posed node a path override positioned at a fractional origin. The render walk passes the snapped pose, but sceneOverridePathAt returns the raw path lookup for this composition. The path painter still receives the fractional coordinates, so the path and its snapped pose can disagree. A composing scene carries the same override into the snapped box.
- evidence: read
- severity: medium
- size: function
- cause: path rebasing incorrectly depends on frame composition
- confidence: sure

## A computed outline clip inherits a container turn that its own paint removes
- where: packages/core/src/canvas/buildSceneTree.ts:301 (visitBelow)
- scenario: In a composing scene, nest a path-derived mark with clip: 'outline' and children inside a rotated container. The derived path is already in painted dependency coordinates. The mark's painter removes the inherited frame before the scene applies the mark's world frame. visitBelow gives that same path and the world pose directly to ownClipOf, so its outline rotates with the ancestor again. The children are clipped away from the visible outline.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/derivedPath.ts
- size: function
- cause: outline clips bypass derived-path frame correction
- confidence: sure

## A reversing level-of-detail fade can make a fading label intercept a click
- where: packages/core/src/canvas/buildSceneTree.ts:370 (visit)
- scenario: Reverse a fade involving a child-skipping rung whose over-children label overlaps a child that the destination rung shows. The old-on-top drawing explicitly carries no pick IDs, but its over paint still overwrites the destination's CPU picking record. A press on the child can therefore rank the parent above it until the fade ends.
- evidence: read
- severity: medium
- size: function
- cause: outgoing fade paint updates the active over-children record
- confidence: sure

## A skewed derived path's screen-pixel stroke is boxed as though its frame were upright
- where: packages/core/src/canvas/drawnBounds.ts:142 (derivedBoundsOf)
- scenario: Give a computed path a screen-pixel stroke and skew or stretch its pose, then ask for its drawn bounds with a per-axis view scale. The derived-path bounds code resolves the stroke using only the view axes before turning the result by the pose. This scales the measured stroke with the pose, although its painted width stays in screen pixels. For an axis compressed by the pose, selection or export bounds can cut off the stroke.
- evidence: read
- severity: medium
- size: line
- cause: derived stroke bounds omit the pose from the screen map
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

<!-- done: 9 findings, files read: 21 -->
