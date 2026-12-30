## A tag survives when its dependency is cleared
- where: packages/diagram/src/offPage/reconcile.ts:30 (indexOffPageTags)
- scenario: Call scene.setDependsOn(tagId, undefined) on the from tag of a cross-page connector. The pass skips the disconnected tag and inserts a replacement, leaving the old tag in the scene at its authored pose. The disconnected tag should be removed as a stray.
- evidence: read
- severity: medium
- fix: packages/diagram/src/offPage/reconcile.ts
- size: function
- cause: missing dependency treated as absence of tag
- confidence: sure

## Unlocking a stale tag after its connector rejoins leaves it in the scene
- where: packages/diagram/src/offPage/install.ts:59 (reached)
- scenario: Lock a tag, move the far endpoint onto the near page, then unlock the tag. The join clears offPage and skips deletion of the locked tag. Unlocking reaches neither the now-whole edge nor its endpoints, and the tag index still assigns the obsolete tag to its live owner. The tag should be removed once it becomes editable.
- evidence: read
- severity: medium
- fix: packages/diagram/src/offPage/install.ts, packages/diagram/src/offPage/reconcile.ts
- size: function
- cause: cleanup requires a reached connector
- confidence: sure

## Distance can make a worse-facing port win
- where: packages/diagram/src/ports.ts:130 (facing)
- scenario: Route toward (100, 0) with ports at (0, 0) and (50, 0), using normals (1, 0) and (cos(0.5°), sin(0.5°)). The second port's 50-unit distance advantage outweighs its alignment deficit, so facing and siteToward choose it. The most directly aligned port should win when the angles differ.
- evidence: read
- severity: low
- fix: packages/diagram/src/ports.ts
- size: function
- cause: distance subtraction changes primary ranking
- confidence: sure

## A diagonal port's wire runs through its label
- where: packages/diagram/src/portLabels.ts:43 (portLabelBox)
- scenario: Give a southeast corner port a 20-by-10 label. Its inferred normal points diagonally down and right. The label starts four units down and right, so the wire enters at the near corner and crosses the label interior. The label should clear the wire as it does for a side port.
- evidence: read
- severity: medium
- fix: packages/diagram/src/portLabels.ts
- size: function
- cause: diagonal placement offsets both axes along the wire
- confidence: sure

## A port ignores the skew or reflection that moves its shape
- where: packages/diagram/src/ports.ts:180 (placerOf)
- scenario: Mirror an ordinary rectangular participant horizontally with a pose transform and attach an edge to its explicit east port. The drawing moves the east anchor and its outward heading to the left. The port resolver still returns the unmirrored right-hand point and right-facing normal, so the edge and port chrome attach to the wrong side.
- evidence: read
- severity: medium
- fix: packages/diagram/src/ports.ts, packages/diagram/src/layoutFrame.ts
- size: design
- cause: placement reads rotation alone from the pose frame
- confidence: sure

## A drag can write the old edge's label placement onto a different edge
- where: packages/diagram/src/moveLabelAction.ts:93 (labelNow)
- scenario: Start moving a label on edge A, then retarget the label with scene.setDependsOn(labelId, [edgeB]) while A still exists. The preview and release continue to project onto A, but commit writes the placement to the label now deriving its position from B. The stale drag should stop when ownership changes.
- evidence: read
- severity: medium
- fix: packages/diagram/src/moveLabelAction.ts
- size: line
- cause: captured edge ownership is never revalidated
- confidence: sure

## Following a locked split connector fits the page its endpoint left
- where: packages/diagram/src/offPage/follow.ts:43 (offPageTargetOf)
- scenario: Split an edge between pages 1 and 2, lock the connector, then move its far shape to page 3. The off-page pass preserves the locked connector's saved page ids. Following its near tag selects the right shape but fits page 2, leaving the selected shape outside the fitted page. Navigation should fit the shape's current page.
- evidence: read
- severity: medium
- fix: packages/diagram/src/offPage/follow.ts
- size: line
- cause: navigation uses cached split pages with live endpoint ids
- confidence: sure

## An edge overlay reads a preview path in its parent's coordinates
- where: packages/diagram/src/overlays.tsx:49 (worldRectOf)
- scenario: Preview an edge's route under a translated container in a scene that composes frames. The painter gets the override path carried into the world box. The overlay asks derivedPathOf without passing a world pose, so core returns the same override path in local coordinates and the overlay appears offset by the container translation.
- evidence: read
- severity: medium
- fix: packages/diagram/src/overlays.tsx
- size: line
- cause: world anchor lookup omits the pose needed to carry a preview path
- confidence: sure

## A controlled selection is never retried when its node arrives
- where: packages/diagram/src/mirrorSelection.ts:38 (useMirroredSelection)
- scenario: Mount DiagramView with selection "a" while its asynchronously loaded specs are empty, then supply the spec for "a" while keeping selection unchanged. The scene refuses the missing id at mount, but the hook already recorded that id as pushed. Once "a" arrives, the same prop and store never trigger another push.
- evidence: read
- severity: medium
- fix: packages/diagram/src/mirrorSelection.ts
- size: function
- cause: a rejected selection write is recorded as delivered
- confidence: sure

## Unlocking a connector's parent does not catch up a missed split
- where: packages/diagram/src/offPage/install.ts:59 (reached)
- scenario: Put a whole connector under a locked group, leaving its endpoints outside that group. Reparent one endpoint to another page. The pass sees that move but skips the locked connector. Unlocking the group changes an ancestor of the connector only, so the pass never retries the split. The editable connector stays whole across two pages.
- evidence: read
- severity: medium
- fix: packages/diagram/src/offPage/install.ts
- size: line
- cause: reachability checks endpoint ancestors but omits connector ancestors
- confidence: sure

## Ports remain interactive on children the renderer consumes
- where: packages/diagram/src/portLayer.ts:73 (sceneParticipants)
- scenario: Place diagram participants under a group with consumesChildren enabled, as the Boolean group action does for its operands. The drawing walk suppresses those children, but sceneParticipants checks hidden(), which excludes consumption. The port layer still paints and hits the children's ports.
- evidence: read
- severity: medium
- fix: packages/diagram/src/portLayer.ts
- size: function
- cause: visibility gate omits the drawn-parts walk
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

<!-- done: 11 findings, files read: 25 -->
