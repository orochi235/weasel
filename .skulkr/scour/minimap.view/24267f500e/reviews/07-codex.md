## Live fit ignores path overrides on marks without dependencies
- where: packages/minimap/src/minimapMath.ts:96 (sceneLeafBounds)
- scenario: Publish a path-only override on an ordinary path mark using `scene.overrides.set`, as in `packages/core/src/canvas/overridePath.test.ts`, with an outline extending beyond its stored pose box. The minimap repaints the new outline and the live fit recomputes, but the `dependsOn` gate sends the mark through the pose descriptor and the new extent can be clipped. The renderer recognizes path overrides even when the mark has no dependencies.
- evidence: read
- severity: medium
- size: line
- cause: computed path gated only on dependencies
- confidence: sure

## Document fit can use transient paths
- where: packages/minimap/src/minimapMath.ts:92 (sceneLeafBounds)
- scenario: While a path-only preview is active on an operand of a boolean group, resize the minimap with the default scene fit. The resize recomputes the frame using the preview path through the derived-path lookup, so the group can expand or shrink in the fit despite the document remaining unchanged. Passing `node.pose` only selects poses, while the lookup still resolves overridden paths from the original scene.
- evidence: read
- severity: medium
- size: function
- cause: derived-path lookup uses live scene for document fit
- confidence: sure

## Live fit reads stored paint when deciding whether a group contributes its box
- where: packages/minimap/src/minimapMath.ts:95 (sceneLeafBounds)
- scenario: Preview a background on a large group whose only child occupies a small corner, using the scene's data override API. The painter receives the overridden background and draws the full group box, but the live fit tests the stored background, frames only the child, and can clip most of the newly painted box.
- evidence: read
- severity: low
- size: line
- cause: painted-box gate reads stored group data
- confidence: sure

## Files read

packages/minimap/src/index.ts
packages/minimap/src/layers.ts
packages/minimap/src/markers.ts
packages/minimap/src/minimapMath.ts
packages/minimap/src/pbt.fixture.ts
packages/minimap/src/useFitView.ts
packages/minimap/src/useMinimapInput.ts

<!-- done: 3 findings, files read: 7 -->
