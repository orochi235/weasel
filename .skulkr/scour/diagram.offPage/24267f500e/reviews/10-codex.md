## Off-page reconciliation leaves tags with no connector dependency behind
- where: packages/diagram/src/offPage/reconcile.ts:29 (indexOffPageTags)
- scenario: Clear a generated tag's dependencies with scene.setDependsOn while leaving its data intact. The index skips it because offPageTagOwner returns null. The pass inserts a replacement at a suffixed ID and leaves the detached text behind, even on subsequent full passes. The detached tag should be removed as a stray.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: detached tags bypass stray classification
- confidence: sure

## A retained tag can sit past the end of a joined connector
- where: packages/diagram/src/offPage/tag.ts:124 (offPageTagDerivePose)
- scenario: Lock the from tag, then drag the far shape back onto the same page. Reconciliation leaves the locked tag alone and joins the edge. stubTip treats an ordinary single-subpath straight edge as the from stub, so the tag moves past the far shape even though the connector draws no stub. The derivation should decline a whole route.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: first subpath accepted without checking for a split
- confidence: sure

## Text marks remain visible when their owning shape is hidden
- where: packages/diagram/src/marks.ts:182 (markSpecs)
- scenario: Build a data node with both a path mark and a text mark, then hide the node. The path mark is a child and disappears. The text mark is a separate root with a pose dependency and stays visible. Both marks should follow the owning node’s visibility.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: text mark omits its scene parent
- confidence: sure

## Port distance overrides facing even when the angles differ
- where: packages/diagram/src/ports.ts:130 (facing)
- scenario: Aim at (1000, 0) from two east-facing ports at (0, 0) and (100, 10). The first has perfect alignment, while the second has alignment about 0.999938. The distance penalty still gives the second the higher score. The contract selects the best alignment and uses distance only for a tie.
- evidence: read
- severity: low
- fix:
- size: function
- cause: additive distance penalty
- confidence: sure

## A label drag can commit against an edge the label no longer follows
- where: packages/diagram/src/moveLabelAction.ts:93 (labelNow)
- scenario: Start dragging a label on edge A, then retarget the label to edge B with scene.setDependsOn before release, leaving A present. labelNow still projects the pointer onto A using the ID captured at press. The commit writes that placement to the label, whose derivation now reads B. The drag should stop when the label changes edges.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: current label dependency is unchecked
- confidence: sure

## Reflected and sheared shapes advertise ports at undrawn positions
- where: packages/diagram/src/ports.ts:177 (placerOf)
- scenario: Give a rectangular diagram node a RectPose transform of [-1, 0, 0, 1] and a named east port. The renderer reflects the node's frame, so its local east side lands on the left. portsOf only reads rotation and returns the original right-hand point and east-facing normal. Port hit regions and connectors should use the transformed point and direction.
- evidence: read
- severity: medium
- fix: packages/diagram/src/layoutFrame.ts
- size: design
- cause: port placement only applies rotation
- confidence: sure

## Following a tag can fit a page the target has already left
- where: packages/diagram/src/offPage/follow.ts:43 (offPageTargetOf)
- scenario: Split a connector between pages 1 and 2, lock the connector, and move its far shape under page 3 with scene.move. The pass preserves the locked connector's old split. The near tag still resolves the far shape, but following it selects that shape and fits page 2. The page should be resolved from the current far shape, or the tag should decline navigation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cached split page is used as the navigation destination
- confidence: sure

## A locked connector's tags can stay visible when its ancestor is hidden
- where: packages/diagram/src/offPage/install.ts:90 (offPageOps)
- scenario: Put a split connector inside a group on the page run. Its generated tags are siblings of that group under the run. Lock the connector, then hide the group. The pass skips the connector before reconciling its unlocked tags, so the stubs disappear and the tags remain visible. The tags should follow the connector's effective visibility.
- evidence: read
- severity: medium
- fix: packages/diagram/src/offPage/reconcile.ts
- size: function
- cause: edge lock bypasses tag synchronization
- confidence: sure

## A controlled selection requested before its node exists is never applied
- where: packages/diagram/src/mirrorSelection.ts:39 (useMirroredSelection)
- scenario: Render DiagramView with selection set to an ID whose specs are still loading, then supply those specs while keeping the ID. Scene selection filters out missing nodes. The hook records the prop as pushed anyway, and adding the node changes neither the prop key nor the selection API identity. The requested node remains unselected after it becomes available.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: a rejected selection write is marked as applied
- confidence: sure

## Page layout can include a connector already split across pages
- where: packages/diagram/src/pageGraphs.ts:36 (pagesOfItems)
- scenario: Place a cluster node under page 2 and give it members on page 1. Connect the cluster to an ordinary shape on page 1. The off-page pass splits the connector using its endpoints' page ancestors. Page graph construction resolves the cluster through its members and puts the connector in page 1's graph, where layout can allocate route and label room for it. The page graph contract excludes cross-page connectors.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: layout partition substitutes the cluster members' page for the connector endpoint's page
- confidence: sure

## An overlay on a turned connector uses the unturned midpoint
- where: packages/diagram/src/overlays.tsx:50 (worldRectOf)
- scenario: Give a root diagram connector a pose rotation about a pivot away from its route midpoint. The renderer applies the node's pose frame to its derived path, but the overlay returns the midpoint of the raw derived path. The overlay stays at the old position while the visible route turns away from it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: derived path midpoint bypasses the paint frame
- confidence: sure

## Renaming a page can discard the tag's original text measurement
- where: packages/diagram/src/offPage/reconcile.ts:79 (keptTagOps)
- scenario: Build a paged diagram with diagramScene's custom measure and then install off-page markers with the documented default options. On renaming the far page, the pass keeps the tag's font and padding, but it sizes the new text using the default per-character estimate. A tag built with a wide font can end up narrower than its text after the rename.
- evidence: read
- severity: medium
- fix: packages/diagram/src/offPage/tag.ts, packages/diagram/src/fromData.ts
- size: design
- cause: tag creation and retagging can use different text metrics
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

<!-- done: 12 findings, files read: 25 -->
