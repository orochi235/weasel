## Unlocking a tag after its connector rejoins leaves the obsolete tag in the scene
- where: packages/diagram/src/offPage/install.ts:59 (reached)
- scenario: Lock one tag of a split connector, move the far endpoint back onto the near page, then unlock the tag. The join clears the split and leaves the locked tag as intended. Unlocking makes the tag editable, but only the tag's id changed, so its now-whole connector is never reconsidered. The obsolete tag survives subsequent unrelated edits.
- evidence: read
- severity: medium
- size: function
- cause: changed tag owners are absent from the reconciliation set
- confidence: sure

## A tag can send the view to the old page of its current endpoint
- where: packages/diagram/src/offPage/follow.ts:43 (offPageTargetOf)
- scenario: With a three-page split connector, lock the connector node, then move the destination shape from page 2 to page 3. The marker pass skips the locked connector. Following the page 1 tag reads the current endpoint id but fits page 2 from the retained split, leaving the selected shape offscreen instead of taking the user to its page.
- evidence: read
- severity: medium
- size: function
- cause: navigation combines live endpoint identity with stale split page metadata
- confidence: likely

## A detached off-page tag survives when the pass creates its replacement
- where: packages/diagram/src/offPage/reconcile.ts:30 (indexOffPageTags)
- scenario: Clear a split connector's tag dependencies with `scene.setDependsOn(tagId, [])`. The node still carries its off-page tag trait and text, but the index skips it completely. Reconciliation inserts a second tag for that end under a suffixed id and leaves the detached marker in the scene at its authored pose.
- evidence: read
- severity: medium
- size: function
- cause: trait-bearing nodes without a dependency are skipped instead of treated as stray
- confidence: sure

## A label drag commits against the former edge after the label is retargeted
- where: packages/diagram/src/moveLabelAction.ts:95 (labelNow)
- scenario: Start dragging a label on edge A, then retarget it to edge B with `scene.setDependsOn` before releasing while both edges still exist. The action reads A's path using the edge id captured at press and commits that station into the label now attached to B. The preview and completed placement can diverge, and custom commit callbacks receive the obsolete edge id.
- evidence: read
- severity: medium
- size: function
- cause: live label data is read without checking the captured dependency
- confidence: sure

## Hiding a diagram node leaves its text mark visible
- where: packages/diagram/src/marks.ts:181 (markSpecs)
- scenario: Build a node with a text mark, then hide just that node through the scene. The generated text mark has a pose dependency but no structural parent and no visibility linkage to the node. Its text remains painted after the body and its child marks disappear.
- evidence: read
- severity: medium
- size: function
- cause: a root-level text follower inherits pose but no visibility
- confidence: sure

## Ports miss the painted outline on reflected or sheared nodes
- where: packages/diagram/src/ports.ts:179 (placerOf)
- scenario: Horizontally reflect a diagram node using its rect pose transform, with a named port on the left of an asymmetric outline. The painter reflects the outline, but port placement applies only the frame's scalar rotation, so the port keeps its unreflected position and direction. The affordance and edges resolve against the wrong side of the drawn shape.
- evidence: read
- severity: medium
- fix: packages/diagram/src/layoutFrame.ts, packages/diagram/src/ports.ts
- size: design
- cause: port placement discards the linear part of the pose transform
- confidence: likely

## Port selection can prefer a less aligned site without a tie
- where: packages/diagram/src/ports.ts:130 (facing)
- scenario: Compare two right-facing sites toward (300, 0), one at (0, 0) and one at (100, 2). The first points exactly toward the target, but the second wins because the distance penalty exceeds its small loss in alignment. This changes which site an edge takes even though distance is documented as a tiebreaker.
- evidence: read
- severity: low
- size: line
- cause: weighted score replaces ordered comparison
- confidence: sure

## Overlay placement misses changes to padding and borders
- where: packages/diagram/src/overlays.tsx:104 (useOverlayPlacement)
- scenario: With the canvas idle, a focus style or content state changes the padding or border of a centered diagram overlay without changing its content box. Placement measured the overlay's border box through offsetWidth and offsetHeight, but the resize watcher observes the content box, so the overlay stays at the old center until another canvas paint.
- evidence: read
- severity: low
- size: line
- cause: observed size differs from measured size
- confidence: likely

## A text mark's anchor stays on the upright box when its node turns
- where: packages/diagram/src/marks.ts:198 (markSpecs)
- scenario: Put a text mark at the east midpoint of a diagram node with a 90-degree rotation. The text follower uses the generic anchor derivation, which computes that point from the dependency's upright bounds. The mark remains to the right while the east midpoint of the drawn node has turned downward.
- evidence: read
- severity: medium
- fix: packages/diagram/src/marks.ts, packages/diagram/src/clusterBox.ts
- size: function
- cause: the text follower does not carry its anchor through the target pose transform
- confidence: sure

## Files read

packages/diagram/src/marks.ts
packages/diagram/src/mirrorSelection.ts
packages/diagram/src/moveLabelAction.ts
packages/diagram/src/offPage/endBox.ts
packages/diagram/src/offPage/follow.ts
packages/diagram/src/offPage/install.ts
packages/diagram/src/offPage/pagedFixture.ts
packages/diagram/src/offPage/reconcile.ts
packages/diagram/src/offPage/split.ts
packages/diagram/src/offPage/tag.ts
packages/diagram/src/offPage/trait.ts
packages/diagram/src/offPage/useOffPageMarkers.ts
packages/diagram/src/onOutline.ts
packages/diagram/src/outline.ts
packages/diagram/src/overlays.tsx
packages/diagram/src/pageGraphs.ts
packages/diagram/src/passOrder.ts
packages/diagram/src/payload.ts
packages/diagram/src/pbt.fixture.ts
packages/diagram/src/placedChildren.fixture.ts
packages/diagram/src/polyline.ts
packages/diagram/src/portAffordance.ts
packages/diagram/src/portLabels.ts
packages/diagram/src/portLayer.ts
packages/diagram/src/ports.ts

<!-- done: 9 findings, files read: 25 -->
