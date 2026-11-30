## sceneContentBounds frames a layer-hidden, children-consuming copier's operands through its copies
- where: packages/core/src/canvas/contentBounds.ts:41 (sceneContentBounds)
- scenario: a container with `copiesFromPose` and `consumesChildren: true` (a boolean-style result drawing copies) sits on a hidden layer. `buildSceneTree` paints nothing for it: its own paint has no bucket and it visits no children. The copies loop takes `own = unionAabb(scene.childrenOf(node.id).flatMap(shown))` anyway, ignoring `consumesChildren`, so zoom to fit and the minimap frame its operands' boxes carried through every copy. `shown` itself returns `[]` for the same node (line 32), so the two paths in this one function answer the question differently.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/contentBounds.ts
- size: line
- cause: consumesChildren check missing on the copies path
- confidence: sure

## centersBetween / centersAmong put a group and its own members in one range
- where: packages/core/src/canvas/centersBetween.ts:31 (centersAmong)
- scenario: `pickWalk` runs with the default `includeGroups: true`, and `hits` returns true for every candidate, so a group and each member of it are all candidates. A shift-click range from one node to another that spans a group therefore returns the group id and its children's ids together. In a composing scene, moving that selection moves each child once through the group and once on its own. A range should name either the group or its members, as a press would (`pressTarget`), but not both.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/centersBetween.ts
- size: function
- cause: no ancestor/descendant dedupe of pick candidates
- confidence: likely

## Files read
packages/core/src/canvas/buildSceneTree.ts
packages/core/src/canvas/canvasBackend.ts
packages/core/src/canvas/canvasBackendContext.ts
packages/core/src/canvas/canvasExtension.ts
packages/core/src/canvas/canvasProps.ts
packages/core/src/canvas/canvasRenderer.ts
packages/core/src/canvas/canvasViewProps.ts
packages/core/src/canvas/centersBetween.ts
packages/core/src/canvas/commandRasterizer.ts
packages/core/src/canvas/contentBounds.ts
packages/core/src/canvas/contextAttributes.ts
packages/core/src/canvas/copiesAbove.ts
packages/core/src/canvas/defaultDrawOne.ts
packages/core/src/canvas/derivedPath.ts
packages/core/src/canvas/devtoolsLabel.tsx
packages/core/src/canvas/doubleClickTarget.ts
packages/core/src/canvas/drawEnvelope.ts
packages/core/src/canvas/drawnBounds.ts
packages/core/src/canvas/gestureBounds.ts

<!-- done: 2 findings, files read: 19 -->
