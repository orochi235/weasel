## Retitling an off-page tag resets its authored paint
- where: packages/diagram/src/offPage/install.ts:98 (tagOps)
- scenario: Set an existing tag's solid fill to half opacity, then rename the far page. The retitle rebuilds fill from its color alone, making the tag opaque again. Retitling should retain the authored paint.
- evidence: read
- severity: medium
- size: function
- cause: reconstructing paint from color
- confidence: sure

## Off-page reconciliation can delete an unrelated node at a generated tag ID
- where: packages/diagram/src/offPage/install.ts:81 (tagOps)
- scenario: A connector named road has both ends on the same page and a separately authored scene node has ID road/offpage-from. Reconcile road and the pass deletes the unrelated node. It should only remove a tag belonging to road.
- evidence: read
- severity: medium
- size: function
- cause: tag ownership inferred from ID
- confidence: sure

## Removing an endpoint dependency leaves a stale split and its reference available for reuse
- where: packages/diagram/src/offPage/install.ts:135 (offPageOps)
- scenario: Update a split edge with reference A to clear one endpoint dependency while retaining its data, then add another cross-page edge. The incomplete edge is skipped without clearing its split or tags or reserving A, so the new edge can also claim A. Reconciliation should retire the incomplete edge's split and tags.
- evidence: read
- severity: medium
- size: function
- cause: unresolved endpoints bypass reconciliation and reservation
- confidence: sure

## A custom follow handler is disabled when the host supplies no viewport or selection
- where: packages/diagram/src/offPage/follow.ts:82 (createFollowOffPageAction)
- scenario: A viewer provides a scene, hit testing and a custom follow handler that navigates via the host router. Without canvas selection or view dependencies the dispatcher rejects the action, although the callback replaces the default and requires neither.
- evidence: read
- severity: medium
- size: line
- cause: default-handler dependencies required for custom handlers
- confidence: sure

## Replacing the selection store loses the current controlled selection
- where: packages/diagram/src/mirrorSelection.ts:34 (useMirroredSelection)
- scenario: A host switches its canvas from one selection store to another while keeping selected equal to 'a'. The replacement store starts empty and never receives 'a' because the effect and its guard track only the prop key.
- evidence: read
- severity: medium
- size: function
- cause: controlled push keyed only by selected value
- confidence: sure

## Corner ports attach to vertices removed by rounding or beveling
- where: packages/diagram/src/onOutline.ts:46 (flattenRings)
- scenario: Use a unit-square polygon with a beveled top-left corner from geom's withCorners as the outline and add a northwest port. The ray intersects the original square vertex, outside the rendered bevel. It should intersect the resolved corner geometry.
- evidence: read
- severity: medium
- size: line
- cause: flattening raw corner anchors
- confidence: sure

## A legal polygon's implicit start disappears or shifts when flattening its outline
- where: packages/diagram/src/onOutline.ts:49 (flattenRings)
- scenario: Pass a polygon whose commands start with L, using geom's supported implicit start, as a custom outline in a box away from the origin. An initial line contributes no starting vertex, and an initial curve instead starts at world zero. The resulting rings and port crossings should start at the transformed path origin.
- evidence: read
- severity: low
- size: function
- cause: assuming every ring starts with an explicit move
- confidence: sure

## Ports stay at their old screen positions when a container scrolls
- where: packages/diagram/src/portLayer.ts:80 (sceneParticipants)
- scenario: Paint a child node's ports, then scroll its container without changing the document or an override. The child moves but both the painted ports and hit index reuse positions from before the scroll. The source reads scrolled world poses and must invalidate on the scroll generation.
- evidence: read
- severity: medium
- size: function
- cause: scroll generation missing from participant key
- confidence: sure

## The documented minimal participant scene throws when iterated
- where: packages/diagram/src/portLayer.ts:69 (sceneParticipants)
- scenario: Supply a stand-in implementing ParticipantScene with one root node, an overrides reader, get and childrenOf. Iterating the source calls scenePoseFrame's world method, which dereferences scene.composition.compose even though the stand-in interface does not require composition. The adapter should support the declared stand-in or require the missing input.
- evidence: read
- severity: medium
- size: design
- cause: cast assumes an undeclared composition strategy
- confidence: sure

## Files read

packages/diagram/src/marks.ts
packages/diagram/src/mirrorSelection.ts
packages/diagram/src/moveLabelAction.ts
packages/diagram/src/offPage/endBox.ts
packages/diagram/src/offPage/follow.ts
packages/diagram/src/offPage/install.ts
packages/diagram/src/offPage/pagedFixture.ts
packages/diagram/src/offPage/split.ts
packages/diagram/src/offPage/tag.ts
packages/diagram/src/offPage/trait.ts
packages/diagram/src/offPage/useOffPageMarkers.ts
packages/diagram/src/onOutline.ts
packages/diagram/src/outline.ts
packages/diagram/src/overlays.tsx
packages/diagram/src/passOrder.ts
packages/diagram/src/payload.ts
packages/diagram/src/pbt.fixture.ts
packages/diagram/src/polyline.ts
packages/diagram/src/portAffordance.ts
packages/diagram/src/portLabels.ts
packages/diagram/src/portLayer.ts

<!-- done: 9 findings, files read: 21 -->
