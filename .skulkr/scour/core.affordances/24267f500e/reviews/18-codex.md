## Custom outline paint gets the bounds of a larger shape after rotation
- where: packages/core/src/affordances/composeAffordanceLayer.ts:272 (worldOf)
- scenario: Give an outline region a diagonal line from (0, 0) to (100, 100), a target rotated by -45 degrees, and a custom paint that draws a box using ctx.world. The line becomes horizontal, but ctx.world.height is about 141 because the code rotates the line's local bounding square. The documented world-axis box around the outline should have zero height.
- evidence: read
- severity: low
- fix:
- size: function
- cause: bounds taken before transforming the path
- confidence: sure

## A fillet press can round a different corner after an edit before drag start
- where: packages/core/src/affordances/pathAnchors.ts:244 (extensionParts)
- scenario: Press a fillet widget, then have another view edit the same path and insert an anchor before that corner while the pointer is still below the drag threshold. When the drag starts, editFilletAction reads the old fillet index against the new path and can round the corner now at that index. Extension-part hits record only the node id. The press should be rejected after the path changes, as an ordinary anchor press is.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/fillet/editFillet.ts
- size: design
- cause: extension part index has no press-time path snapshot or validation
- confidence: sure

## A singular target can paint a stroke for an ungrabbable rotation ring
- where: packages/core/src/affordances/composeAffordanceLayer.ts:71 (composeAffordanceLayer)
- scenario: Compose createRotationAffordance with its documented stroke override for a selected 100×60 target whose transform is [1, 0, 0, 0], the singular frame used in transformedTarget.test.ts. The painter still projects the annulus contours and emits a stroke along the collapsed horizontal line. Hit-testing rejects every press because the frame has no inverse. The ring should be omitted when the frame collapses.
- evidence: read
- severity: low
- fix:
- size: line
- cause: paint skips the inverse-frame validity check used by annulus hit-testing
- confidence: sure

## The custom resize affordance example binds a hit kind its layer never returns
- where: packages/core/src/affordances/composeAffordanceLayer.ts:94 (composeAffordanceLayer)
- scenario: Follow the Custom affordances example in docs/extending.md and press its top-left resize handle. The composed layer forwards the factory's kind handle:top-left. The example's predicate compares it to layer:my-tool-overlay, so the resize binding never matches. The example should match the factory's handle kinds.
- evidence: read
- severity: low
- fix: docs/extending.md
- size: line
- cause: example assumes the fallback layer kind even when the region declares a kind
- confidence: sure

## Files read

packages/core/src/WeaselProvider.tsx
packages/core/src/affordances/annulusPaint.ts
packages/core/src/affordances/composeAffordanceLayer.ts
packages/core/src/affordances/hitAffordanceRegions.ts
packages/core/src/affordances/index.ts
packages/core/src/affordances/pathAnchors.ts
packages/core/src/affordances/types.ts
packages/core/src/icons.gen.ts

<!-- done: 4 findings, files read: 8 -->
