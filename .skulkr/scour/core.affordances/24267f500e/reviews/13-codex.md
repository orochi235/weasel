## A rounded corner claims a segment hit that bend segment cannot start
- where: packages/core/src/affordances/pathAnchors.ts:196 (createPathAnchorAffordances)
- scenario: In anchor edit at 1× zoom, round a square corner at (0, 0) with a 40 px radius and press near the middle of its visible arc at (11.7, 11.7). The outline region hits the expanded corner and reports a segment. The bend action's segmentUnder instead measures against the two straight segments meeting at the authored anchor, both more than its 8 px reach away, so it declines the visible segment. The two queries should agree on whether a bend can start there.
- evidence: read
- severity: medium
- fix: packages/core/src/interactions/actions/defaults/segmentUnder.ts
- size: function
- cause: expanded outline is picked against unexpanded editable segments
- confidence: sure

## A singular target can paint a rotation stroke with no hit target
- where: packages/core/src/affordances/composeAffordanceLayer.ts:226 (paintRegion)
- scenario: Compose a stroked rotation affordance for a target whose transform is [1, 0, 0, 0], the flattened target used in transformedTarget.test.ts. Hit testing rejects the annulus because there is no inverse frame. Paint still maps the contours through that frame and emits a screen-space stroke of positive width along the collapsed ellipse. A collapsed annulus should issue no paint commands.
- evidence: read
- severity: low
- size: line
- cause: paint omits the singular-frame check used by hit testing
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

<!-- done: 2 findings, files read: 8 -->
